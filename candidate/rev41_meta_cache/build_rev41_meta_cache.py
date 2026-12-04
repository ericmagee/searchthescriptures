#!/usr/bin/env python3
"""Offline deterministic builder for REV41-META-CACHE across all 4 Debate Engine sub-workflows.

Adds Meta Model API (api.meta.ai/v1/chat/completions) prompt_cache_key (<=64 chars)
and prompt_cache_retention ('24h') for fam === 'meta' ONLY in:
  1. 4mskYC013vUJARaE (WALL-2024 Direct LLM Caller)       -> Prepare Direct Request
  2. Y1VIsNB6KBrs1znP (WALL-2024 Parallel Panel Judge)    -> Prepare PPJ Request
  3. SX4ZWtgHNs96uBOo (WALL-2024 Early Alternate)         -> Prepare Early Alt Request
  4. c7366RPLb8vdMQg6 (WALL-2024 Cure Parallel Caller)    -> Prepare Cure Request

Strictly offline local staging ONLY. Zero live n8n/Supabase/git writes.
"""
import argparse
import copy
import hashlib
import json
import pathlib

TARGETS = [
    {
        "tag": "direct",
        "workflow_id": "4mskYC013vUJARaE",
        "workflow_name": "WALL-2024 Direct LLM Caller",
        "base_path": "live_snapshots/wf_direct_rev38_readback.json",
        "node_name": "Prepare Direct Request",
    },
    {
        "tag": "ppj",
        "workflow_id": "Y1VIsNB6KBrs1znP",
        "workflow_name": "WALL-2024 Parallel Panel Judge",
        "base_path": "live_snapshots/wf_ppj_rev40_readback.json",
        "node_name": "Prepare PPJ Request",
    },
    {
        "tag": "early_alt",
        "workflow_id": "SX4ZWtgHNs96uBOo",
        "workflow_name": "WALL-2024 Early Alternate",
        "base_path": "live_snapshots/wf_early_alt_rev40_readback.json",
        "node_name": "Prepare Early Alt Request",
    },
    {
        "tag": "cure",
        "workflow_id": "c7366RPLb8vdMQg6",
        "workflow_name": "WALL-2024 Cure Parallel Caller",
        "base_path": "live_snapshots/wf_cure_rev38_readback.json",
        "node_name": "Prepare Cure Request",
    },
]

OLD_SNIPPET = (
    "    if (typeof o.temperature === 'number') req.temperature = o.temperature;\n"
    "    if (o.response_format) req.response_format = o.response_format;\n"
    "    return { fam, model: directModel, req_body: req };\n"
    "  }"
)

NEW_SNIPPET = (
    "    if (typeof o.temperature === 'number') req.temperature = o.temperature;\n"
    "    if (o.response_format) req.response_format = o.response_format;\n"
    "    if (fam === 'meta') {\n"
    "      const rawCk = String(input.cache_key || o.prompt_cache_key || convId || ('odv1:' + (stage || 'call')));\n"
    "      req.prompt_cache_key = rawCk.slice(0, 64);\n"
    "      req.prompt_cache_retention = '24h';\n"
    "    }\n"
    "    return { fam, model: directModel, req_body: req };\n"
    "  }"
)


def canon_info(wf):
    """Exact parity with tools/verify_canon_md5.py."""
    canon = {
        "nodes": sorted(
            [
                (n["name"], n.get("type"), n.get("parameters", {}).get("jsCode", ""))
                for n in wf.get("nodes", [])
            ]
        ),
        "connections": wf.get("connections", {}),
    }
    raw = json.dumps(canon, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def full_params_canon_info(wf):
    canon = {
        "nodes": sorted(
            [(n["name"], n.get("type"), n.get("parameters", {})) for n in wf.get("nodes", [])],
            key=lambda x: x[0],
        ),
        "connections": wf.get("connections", {}),
    }
    raw = json.dumps(canon, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def write_json_lf(path: pathlib.Path, obj):
    text = json.dumps(obj, indent=2, ensure_ascii=False) + "\n"
    data = text.encode("utf-8")
    assert b"\r" not in data, f"CR found in {path}"
    path.write_bytes(data)
    return len(data), hashlib.sha256(data).hexdigest()


def build_one(t, out_dir: pathlib.Path):
    base_path = pathlib.Path(t["base_path"])
    base_wf = json.loads(base_path.read_text(encoding="utf-8"))
    assert base_wf.get("id") == t["workflow_id"], f"ID mismatch for {t['tag']}"

    cand_wf = copy.deepcopy(base_wf)
    matches = [n for n in cand_wf["nodes"] if n["name"] == t["node_name"]]
    assert len(matches) == 1, f"Expected 1 node named {t['node_name']}, got {len(matches)}"
    node = matches[0]
    base_node = [n for n in base_wf["nodes"] if n["name"] == t["node_name"]][0]

    old_js = node["parameters"]["jsCode"]
    occ = old_js.count(OLD_SNIPPET)
    assert occ == 1, f"Expected 1 occurrence of OLD_SNIPPET in {t['tag']}/{t['node_name']}, got {occ}"
    new_js = old_js.replace(OLD_SNIPPET, NEW_SNIPPET, 1)
    assert new_js != old_js
    assert "\r" not in new_js
    assert "\u2014" not in NEW_SNIPPET and "\u2013" not in NEW_SNIPPET
    node["parameters"]["jsCode"] = new_js

    base_cm, base_cb = canon_info(base_wf)
    cand_cm, cand_cb = canon_info(cand_wf)
    base_fm, base_fb = full_params_canon_info(base_wf)
    cand_fm, cand_fb = full_params_canon_info(cand_wf)
    assert cand_cm != base_cm, "canon_md5 did not change!"
    assert cand_fm != base_fm, "full_params_canon_md5 did not change!"

    tag = t["tag"]
    cand_file = f"wf_{tag}_rev41_meta_cache.json"
    ops_file = f"ops_{tag}_rev41_meta_cache.json"
    rev_file = f"revert_{tag}_rev41_meta_cache.json"

    cand_bytes, cand_sha = write_json_lf(out_dir / cand_file, cand_wf)

    fwd_ops = {
        "workflow_id": t["workflow_id"],
        "workflow_name": t["workflow_name"],
        "base_version_id": base_wf.get("versionId"),
        "operations": [
            {
                "type": "updateNode",
                "nodeName": t["node_name"],
                "updates": {"parameters": copy.deepcopy(node["parameters"])},
            }
        ],
    }
    rev_ops = {
        "workflow_id": t["workflow_id"],
        "workflow_name": t["workflow_name"],
        "restore_version_id": base_wf.get("versionId"),
        "operations": [
            {
                "type": "updateNode",
                "nodeName": t["node_name"],
                "updates": {"parameters": copy.deepcopy(base_node["parameters"])},
            }
        ],
    }
    ops_bytes, ops_sha = write_json_lf(out_dir / ops_file, fwd_ops)
    rev_bytes, rev_sha = write_json_lf(out_dir / rev_file, rev_ops)

    return {
        "tag": tag,
        "workflow_id": t["workflow_id"],
        "workflow_name": t["workflow_name"],
        "base_path": t["base_path"],
        "base_version_id": base_wf.get("versionId"),
        "node_name": t["node_name"],
        "node_count": len(cand_wf["nodes"]),
        "js_len_before": len(old_js),
        "js_len_after": len(new_js),
        "js_delta": len(new_js) - len(old_js),
        "base_canon_md5": base_cm,
        "base_canon_bytes": base_cb,
        "candidate_canon_md5": cand_cm,
        "candidate_canon_bytes": cand_cb,
        "base_full_params_canon_md5": base_fm,
        "candidate_full_params_canon_md5": cand_fm,
        "artifacts": {
            cand_file: {"bytes": cand_bytes, "sha256": cand_sha},
            ops_file: {"bytes": ops_bytes, "sha256": ops_sha},
            rev_file: {"bytes": rev_bytes, "sha256": rev_sha},
        },
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default="candidate/rev41_meta_cache")
    args = ap.parse_args()
    out_dir = pathlib.Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    entries = [build_one(t, out_dir) for t in TARGETS]
    manifest = {
        "package": "REV41-META-CACHE",
        "scope": "fam === 'meta' prompt_cache_key (<=64 chars) + prompt_cache_retention ('24h') across all 4 sub-workflows; ZERO Main workflow touch",
        "workflows": entries,
    }
    m_bytes, m_sha = write_json_lf(out_dir / "manifest.json", manifest)
    print(
        json.dumps(
            {
                "ok": True,
                "workflows_built": len(entries),
                "manifest_bytes": m_bytes,
                "manifest_sha256": m_sha,
                "summary": [
                    {
                        "tag": e["tag"],
                        "id": e["workflow_id"],
                        "base_canon_md5": e["base_canon_md5"],
                        "cand_canon_md5": e["candidate_canon_md5"],
                        "js_delta": e["js_delta"],
                    }
                    for e in entries
                ],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
