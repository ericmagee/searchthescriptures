import copy
import hashlib
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

BASE_REL = os.path.join("live_snapshots", "wf_early_alt_rev38_readback.json")
EXPECTED_BASE_CANON_MD5 = "53f7443819b9ed4deffc756070a57306"
EXPECTED_BASE_CANON_BYTES = 41893

TARGET_NODES = [
    "Early Alt Call anthropic",
    "Early Alt Call openai",
    "Early Alt Call gemini",
    "Early Alt Call grok",
    "Early Alt Call mimo",
    "Early Alternate Call openrouter",
    "Early Alt Call deepseek",
    "Early Alt Call qwen",
    "Early Alt Call meta",
]
OLD_TIMEOUT = 900000
NEW_TIMEOUT = 1500000


def canon_info(wf):
    nodes = sorted(
        [
            (n["name"], n.get("type"), n.get("parameters", {}).get("jsCode", ""))
            for n in wf.get("nodes", [])
        ]
    )
    payload = {"nodes": nodes, "connections": wf.get("connections", {})}
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def full_params_canon_info(wf):
    nodes = sorted(
        (
            {
                "name": n["name"],
                "type": n["type"],
                "parameters": n.get("parameters", {}),
            }
            for n in wf["nodes"]
        ),
        key=lambda x: x["name"],
    )
    payload = {"nodes": nodes, "connections": wf.get("connections", {})}
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def write_lf(path, text):
    data = text.replace("\r\n", "\n").encode("utf-8")
    with open(path, "wb") as f:
        f.write(data)
    return len(data), sha256_bytes(data)


def main():
    out_dir = OUT_DIR
    if len(sys.argv) >= 3 and sys.argv[1] == "--out-dir":
        out_dir = os.path.abspath(sys.argv[2])
        os.makedirs(out_dir, exist_ok=True)

    base_path = os.path.join(ROOT, BASE_REL)
    with open(base_path, "r", encoding="utf-8") as f:
        base_wf = json.load(f)

    base_md5, base_bytes = canon_info(base_wf)
    base_full_md5, base_full_bytes = full_params_canon_info(base_wf)
    if base_md5 != EXPECTED_BASE_CANON_MD5 or base_bytes != EXPECTED_BASE_CANON_BYTES:
        raise RuntimeError(
            f"Baseline Early Alt canon mismatch: expected {EXPECTED_BASE_CANON_MD5}/{EXPECTED_BASE_CANON_BYTES}, got {base_md5}/{base_bytes}"
        )

    cand_wf = copy.deepcopy(base_wf)
    fwd_ops = []
    rev_ops = []
    matched = []

    for node in cand_wf["nodes"]:
        name = node["name"]
        if name in TARGET_NODES:
            if node.get("type") != "n8n-nodes-base.httpRequest":
                raise RuntimeError(f"Expected httpRequest on {name}, got {node.get('type')}")
            params = node.get("parameters") or {}
            opts = params.get("options") or {}
            if opts.get("timeout") != OLD_TIMEOUT:
                raise RuntimeError(f"Expected timeout {OLD_TIMEOUT} on {name}, got {opts.get('timeout')}")
            rev_params = copy.deepcopy(params)
            opts["timeout"] = NEW_TIMEOUT
            params["options"] = opts
            node["parameters"] = params
            fwd_params = copy.deepcopy(params)

            fwd_ops.append(
                {
                    "type": "updateNode",
                    "nodeName": name,
                    "updates": {"parameters": fwd_params},
                }
            )
            rev_ops.append(
                {
                    "type": "updateNode",
                    "nodeName": name,
                    "updates": {"parameters": rev_params},
                }
            )
            matched.append(name)

    if set(matched) != set(TARGET_NODES) or len(matched) != len(TARGET_NODES):
        raise RuntimeError(f"Target node mismatch: matched={matched}, expected={TARGET_NODES}")

    cand_md5, cand_bytes = canon_info(cand_wf)
    cand_full_md5, cand_full_bytes = full_params_canon_info(cand_wf)

    wf_out = os.path.join(out_dir, "wf_early_alt_rev40.json")
    ops_out = os.path.join(out_dir, "ops_rev40_early_alt.json")
    rev_out = os.path.join(out_dir, "revert_rev40_early_alt.json")
    manifest_out = os.path.join(out_dir, "manifest.json")

    wf_len, wf_sha = write_lf(wf_out, json.dumps(cand_wf, indent=2, ensure_ascii=False) + "\n")
    ops_len, ops_sha = write_lf(ops_out, json.dumps(fwd_ops, indent=2, ensure_ascii=False) + "\n")
    rev_len, rev_sha = write_lf(rev_out, json.dumps(rev_ops, indent=2, ensure_ascii=False) + "\n")

    manifest = {
        "package": "REVISION 40 PACKAGE 3 (REV40-EARLY-ALT-TIMEOUT)",
        "workflow_id": base_wf["id"],
        "workflow_name": base_wf["name"],
        "base_snapshot": BASE_REL.replace("\\", "/"),
        "base_versionId": base_wf.get("versionId"),
        "base_canon_md5": base_md5,
        "base_canon_bytes": base_bytes,
        "candidate_canon_md5": cand_md5,
        "candidate_canon_bytes": cand_bytes,
        "base_full_params_canon_md5": base_full_md5,
        "base_full_params_canon_bytes": base_full_bytes,
        "candidate_full_params_canon_md5": cand_full_md5,
        "candidate_full_params_canon_bytes": cand_full_bytes,
        "timeout_change_ms": {"from": OLD_TIMEOUT, "to": NEW_TIMEOUT},
        "nodes_modified_count": len(matched),
        "nodes_total": len(cand_wf["nodes"]),
        "nodes_modified": matched,
        "record_early_alternate_timeout_preserved_ms": 30000,
        "files": {
            "wf_early_alt_rev40.json": {"bytes": wf_len, "sha256": wf_sha},
            "ops_rev40_early_alt.json": {"bytes": ops_len, "sha256": ops_sha},
            "revert_rev40_early_alt.json": {"bytes": rev_len, "sha256": rev_sha},
        },
    }
    write_lf(manifest_out, json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")

    print(
        json.dumps(
            {
                "ok": True,
                "workflow_id": base_wf["id"],
                "nodes_modified": len(matched),
                "base_canon_md5": base_md5,
                "candidate_canon_md5": cand_md5,
                "base_full_params_canon_md5": base_full_md5,
                "candidate_full_params_canon_md5": cand_full_md5,
                "candidate_full_params_canon_bytes": cand_full_bytes,
                "wf_early_alt_rev40_bytes": wf_len,
                "wf_early_alt_rev40_sha256": wf_sha,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
