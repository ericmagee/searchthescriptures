#!/usr/bin/env python3
"""
tools/deploy_n8n.py — Audited n8n REST API workflow deploy & verification runner (Rec 5).

Security:
  - Reads the n8n Public API key ONLY from the N8N_API_KEY environment variable.
  - Never writes, prints, or persists the API key.

Usage:
  # Offline diff (no network, no API key needed):
  python tools/deploy_n8n.py --offline-diff live_snapshots/wf_main_live_draft_90b28664.json candidate/wf_main_phase4_eff_candidate.json

  # Live dry-run diff against n8n Cloud:
  $env:N8N_API_KEY = "<key>"
  python tools/deploy_n8n.py --workflow-id moMxiV4Irg1uRBZN --candidate candidate/wf_main_phase4_eff_candidate.json --dry-run

  # Push draft and verify byte-for-byte readback (does NOT activate unless --publish is passed):
  python tools/deploy_n8n.py --workflow-id moMxiV4Irg1uRBZN --candidate candidate/wf_main_phase4_eff_candidate.json --push
"""

import argparse
import hashlib
import json
import os
import sys
import urllib.error
import urllib.request

DEFAULT_BASE_URL = "https://truthapp.app.n8n.cloud"


def sha16(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def unwrap_workflow(obj: dict) -> dict:
    return obj.get("workflow", obj) if isinstance(obj, dict) else obj


def diff_workflows(live_wf: dict, cand_wf: dict) -> dict:
    ln = {n["name"]: n for n in live_wf.get("nodes", [])}
    cn = {n["name"]: n for n in cand_wf.get("nodes", [])}

    added = sorted(set(cn) - set(ln))
    removed = sorted(set(ln) - set(cn))
    js_changed = []
    non_js_changed = []

    for name in sorted(set(ln) & set(cn)):
        a, b = ln[name], cn[name]
        ja = a.get("parameters", {}).get("jsCode")
        jb = b.get("parameters", {}).get("jsCode")
        if ja != jb:
            js_changed.append({
                "name": name,
                "live_len": len(ja) if ja is not None else 0,
                "cand_len": len(jb) if jb is not None else 0,
                "live_sha": sha16(ja) if ja is not None else None,
                "cand_sha": sha16(jb) if jb is not None else None,
                "cand_u_escapes": jb.count("\\u") if isinstance(jb, str) else 0,
            })
        elif a != b:
            non_js_changed.append(name)

    conn_equal = live_wf.get("connections") == cand_wf.get("connections")
    return {
        "live_node_count": len(ln),
        "cand_node_count": len(cn),
        "added_nodes": added,
        "removed_nodes": removed,
        "js_changed": js_changed,
        "non_js_changed_count": len(non_js_changed),
        "non_js_changed_sample": non_js_changed[:15],
        "connections_equal": conn_equal,
    }


def api_request(method: str, url: str, api_key: str, payload: dict | None = None) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "X-N8N-API-KEY": api_key,
        "Accept": "application/json",
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"HTTP {e.code} {method} {url}: {body}") from None


def build_put_payload(live_wf: dict, cand_wf: dict, allow_conn_change: bool) -> dict:
    # Preserve live workflow metadata/settings; replace nodes (and connections only if allowed or unchanged)
    if not allow_conn_change and live_wf.get("connections") != cand_wf.get("connections"):
        raise RuntimeError(
            "Candidate connections differ from live workflow; re-run with --allow-connection-changes if intentional."
        )
    payload = {
        "name": live_wf["name"],
        "nodes": cand_wf["nodes"],
        "connections": cand_wf["connections"],
        "settings": live_wf.get("settings", {}),
    }
    if live_wf.get("staticData") is not None:
        payload["staticData"] = live_wf["staticData"]
    return payload


def main() -> int:
    ap = argparse.ArgumentParser(description="Audited n8n REST API workflow deploy & verify tool.")
    ap.add_argument("--base-url", default=DEFAULT_BASE_URL, help="n8n instance base URL")
    ap.add_argument("--workflow-id", help="Target n8n workflow ID")
    ap.add_argument("--candidate", help="Path to candidate workflow JSON")
    ap.add_argument("--offline-diff", nargs=2, metavar=("LIVE_JSON", "CAND_JSON"), help="Compare two local workflow JSONs")
    ap.add_argument("--dry-run", action="store_true", help="Fetch live workflow and print diff without writing")
    ap.add_argument("--push", action="store_true", help="PUT candidate to n8n and verify byte-for-byte readback")
    ap.add_argument("--publish", action="store_true", help="Activate workflow after verified --push")
    ap.add_argument("--allow-connection-changes", action="store_true", help="Permit connection graph changes")
    ap.add_argument("--save-readback", help="Optional path to save post-push GET readback JSON")
    args = ap.parse_args()

    if args.offline_diff:
        live_wf = unwrap_workflow(json.load(open(args.offline_diff[0], encoding="utf-8")))
        cand_wf = unwrap_workflow(json.load(open(args.offline_diff[1], encoding="utf-8")))
        print(json.dumps(diff_workflows(live_wf, cand_wf), indent=2))
        return 0

    if not args.workflow_id or not args.candidate:
        ap.error("--workflow-id and --candidate are required unless using --offline-diff")
    if args.publish and not args.push:
        ap.error("--publish requires --push (and readback verification)")
    if not args.dry_run and not args.push:
        ap.error("Specify --dry-run or --push")

    api_key = os.environ.get("N8N_API_KEY", "").strip()
    if not api_key:
        print("ERROR: N8N_API_KEY environment variable is not set.", file=sys.stderr)
        return 2

    cand_wf = unwrap_workflow(json.load(open(args.candidate, encoding="utf-8")))
    wf_url = f"{args.base_url.rstrip('/')}/api/v1/workflows/{args.workflow_id}"

    live_wf = unwrap_workflow(api_request("GET", wf_url, api_key))
    pre_diff = diff_workflows(live_wf, cand_wf)
    print("=== PRE-PUSH DIFF (live vs candidate) ===")
    print(json.dumps({
        "workflowId": args.workflow_id,
        "name": live_wf.get("name"),
        "live_versionId": live_wf.get("versionId"),
        "live_active": live_wf.get("active"),
        "live_node_count": pre_diff["live_node_count"],
        "cand_node_count": pre_diff["cand_node_count"],
        "added_nodes": pre_diff["added_nodes"],
        "removed_nodes": pre_diff["removed_nodes"],
        "js_changed_count": len(pre_diff["js_changed"]),
        "js_changed_sample": pre_diff["js_changed"][:8],
        "connections_equal": pre_diff["connections_equal"],
    }, indent=2))

    if args.dry_run and not args.push:
        return 0

    payload = build_put_payload(live_wf, cand_wf, args.allow_connection_changes)
    api_request("PUT", wf_url, api_key, payload)

    # Mandatory byte-for-byte readback verification (DG-26 / BB-4530)
    after_wf = unwrap_workflow(api_request("GET", wf_url, api_key))
    if args.save_readback:
        with open(args.save_readback, "w", encoding="utf-8") as f:
            json.dump(after_wf, f)

    post_diff = diff_workflows(after_wf, cand_wf)
    verify_ok = (
        len(post_diff["added_nodes"]) == 0
        and len(post_diff["removed_nodes"]) == 0
        and len(post_diff["js_changed"]) == 0
        and post_diff["connections_equal"]
    )
    print("=== POST-PUSH READBACK VERIFICATION ===")
    print(json.dumps({
        "verify_ok": verify_ok,
        "new_versionId": after_wf.get("versionId"),
        "active": after_wf.get("active"),
        "js_diffs_after_push": len(post_diff["js_changed"]),
        "connections_equal": post_diff["connections_equal"],
    }, indent=2))

    if not verify_ok:
        print("ERROR: Post-push readback did not match candidate byte-for-byte! Refusing to publish.", file=sys.stderr)
        print(json.dumps(post_diff, indent=2), file=sys.stderr)
        return 1

    if args.publish:
        act_url = f"{wf_url}/activate"
        act_res = api_request("POST", act_url, api_key, {})
        print("=== ACTIVATED ===")
        print(json.dumps({
            "workflowId": args.workflow_id,
            "active": act_res.get("active"),
            "versionId": act_res.get("versionId"),
        }, indent=2))

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
