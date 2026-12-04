#!/usr/bin/env python3
"""
Build unified offline Revision 41 candidate (REV41-HYGIENE) in candidate/rev41_hygiene/.
Strictly offline: zero live n8n writes, zero Supabase writes, zero git mutations.

Combines all 5 approved packages on live_snapshots/wf_main_rev40_readback.json:
  1. bug45081_1  : Option 1B Grok-only monotonic append in __ZH (D3/C3/D4/C4 Build)
  2. bug45081_2  : Assume Check Build L23 CR2 91..96 filter when CR3 exists
  3. bug45081_3  : Shared Library cureRewrite non-destructive stale BROKEN prose cleanup
  4. bug45081_5  : Shared Library AC/__AC/__AC2/__RL UNPROVEN prefix + E-ANS exclusion + pkgR398 Ruling 398 guard
  5. wall14161   : Oracle-only 3a-3d (+4e) prompt discipline in Init with Guards + D3 Build + D4 Build
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_PATH = os.path.join(ROOT, "live_snapshots", "wf_main_rev40_readback.json")
PATCH_PATH = os.path.join(OUT_DIR, "patch_rev41_hygiene.json")
CAND_PATH = os.path.join(OUT_DIR, "wf_main_rev41_candidate.json")
REPORT_PATH = CAND_PATH[:-5] + ".report.json" if CAND_PATH.endswith(".json") else CAND_PATH + ".report.json"
OPS_PATH = os.path.join(OUT_DIR, "ops_rev41.json")
REVERT_ALL_PATH = os.path.join(OUT_DIR, "revert_rev41_all.json")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

PACKAGES = [
    ("bug45081_1", "BUG-45081-1 (Grok D3/D4 KV monotonic append)"),
    ("bug45081_2", "BUG-45081-2 (Assume Check CR2 91..96 filter)"),
    ("bug45081_3", "BUG-45081-3 (cureRewrite stale BROKEN summary cleanup)"),
    ("bug45081_5", "BUG-45081-5 (AC UNPROVEN prefix + E-R398 Ruling 398 guard)"),
    ("wall14161",  "WALL-14161 (Oracle-only 3a-3d + 4e prompt discipline)"),
]


def run(cmd):
    res = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(cmd)}\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}")
    return res.stdout


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def md5_bytes(b: bytes) -> str:
    return hashlib.md5(b).hexdigest()


def canon_md5(path: str):
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    import verify_canon_md5 as vcm
    return vcm.canon_md5(path)


def lint_hygiene(patch_obj: dict, cand_wf: dict, base_wf: dict):
    # Check 0 raw Em Dashes (U+2014) in any new text, and 0 forbidden tokens
    patch_raw = json.dumps(patch_obj, ensure_ascii=False)
    if "\u2014" in patch_raw:
        raise AssertionError("Raw Unicode Em Dash U+2014 found in patch")
    for op in patch_obj["ops"]:
        if "\u2014" in op.get("replace", ""):
            raise AssertionError(f"U+2014 in op {op['id']}")

    # Verify changed nodes only have clean diff and zero CRLF in patched jsCode
    base_nodes = {n["name"]: n for n in base_wf["nodes"]}
    for n in cand_wf["nodes"]:
        nm = n["name"]
        cj = (n.get("parameters") or {}).get("jsCode")
        bj = (base_nodes[nm].get("parameters") or {}).get("jsCode")
        if cj != bj:
            if isinstance(cj, str) and "\r\n" in cj:
                raise AssertionError(f"CRLF line endings found in changed node {nm}")
            # Ensure no newly introduced raw U+2014 in node diff
            if isinstance(cj, str) and isinstance(bj, str):
                if cj.count("\u2014") > bj.count("\u2014"):
                    raise AssertionError(f"Added raw U+2014 in {nm}")
                if cj.count("\u2013") > bj.count("\u2013"):
                    raise AssertionError(f"Added raw U+2013 in {nm}")


def main():
    base_bytes = open(BASE_PATH, "rb").read()
    base_wf = json.loads(base_bytes.decode("utf-8"))
    if isinstance(base_wf, dict) and "workflow" in base_wf:
        base_wf = base_wf["workflow"]
    patch_obj = json.load(open(PATCH_PATH, encoding="utf-8"))

    # 1. Build unified candidate via tools/repack_lib.js
    out_log = run([
        "node", "tools/repack_lib.js",
        "--base", BASE_PATH,
        "--patch", PATCH_PATH,
        "--out", CAND_PATH,
    ])
    repack_summary = json.loads(out_log)
    assert repack_summary["ok"] is True, f"repack_lib.js returned ok!=True: {out_log}"
    assert repack_summary["verify_rest_of_json_identical"] is True
    assert repack_summary["verify_no_new_computed_dollar"] is True

    cand_bytes = open(CAND_PATH, "rb").read()
    cand_wf = json.loads(cand_bytes.decode("utf-8"))
    if isinstance(cand_wf, dict) and "workflow" in cand_wf:
        cand_wf = cand_wf["workflow"]

    lint_hygiene(patch_obj, cand_wf, base_wf)

    # 2. Verify full unpack_lib.js directly on final candidate + canon_md5
    unpack_tmp = tempfile.mkdtemp(prefix="rev41_unpack_")
    try:
        run(["node", "tools/unpack_lib.js", CAND_PATH, unpack_tmp])
        unpack_rep = json.load(open(os.path.join(unpack_tmp, "unpack_report.json"), encoding="utf-8"))
        assert unpack_rep["ok"] is True, f"unpack_lib failed: {unpack_rep['failures']}"
    finally:
        shutil.rmtree(unpack_tmp, ignore_errors=True)
    extra_unpack = os.path.join(OUT_DIR, "unpacked_wf_main_rev41_candidate")
    if os.path.exists(extra_unpack):
        shutil.rmtree(extra_unpack, ignore_errors=True)

    base_cmd5, base_cbytes = canon_md5(BASE_PATH)
    cand_cmd5, cand_cbytes = canon_md5(CAND_PATH)

    # 3. Generate combined revert + exact n8n update_workflow operations
    run([
        "node", "tools/make_revert.js",
        "--package", "REV41-HYGIENE",
        "--base", BASE_PATH,
        "--cand", CAND_PATH,
        "--out", REVERT_ALL_PATH,
    ])
    rev_all = json.load(open(REVERT_ALL_PATH, encoding="utf-8"))
    changed_names = [x["node"] for x in rev_all["main"]["nodes"]]

    base_by_name = {n["name"]: n for n in base_wf["nodes"]}
    cand_by_name = {n["name"]: n for n in cand_wf["nodes"]}
    update_ops = []
    revert_ops = []
    for nm in changed_names:
        bn, cn = base_by_name[nm], cand_by_name[nm]
        update_ops.append({
            "type": "updateNode",
            "nodeId": cn["id"],
            "nodeName": nm,
            "updates": {"parameters": cn["parameters"]},
        })
        revert_ops.append({
            "type": "updateNode",
            "nodeId": bn["id"],
            "nodeName": nm,
            "updates": {"parameters": bn["parameters"]},
        })

    ops_payload = {
        "workflowId": cand_wf["id"],
        "package": "REV41-HYGIENE",
        "base_version_id": base_wf["versionId"],
        "operations": update_ops,
        "revert_operations": revert_ops,
    }
    open(OPS_PATH, "w", encoding="utf-8", newline="\n").write(json.dumps(ops_payload, indent=2, ensure_ascii=False) + "\n")

    # 4. Generate per-package ASK 445 stacked revert files (each un-applies only that 1 package from Rev41 candidate)
    pkg_reverts = {}
    tmp_dir = tempfile.mkdtemp(prefix="rev41_pkg_rev_")
    try:
        for pkg_id, pkg_label in PACKAGES:
            sub_ops = [op for op in patch_obj["ops"] if not op["id"].startswith(pkg_id + "_")]
            assert len(sub_ops) < len(patch_obj["ops"]), f"No ops matched package prefix {pkg_id}_"
            sub_patch = dict(patch_obj)
            sub_patch["name"] = f"REV41-MINUS-{pkg_id.upper()}"
            sub_patch["ops"] = sub_ops
            sp_path = os.path.join(tmp_dir, f"patch_minus_{pkg_id}.json")
            wf_minus_path = os.path.join(tmp_dir, f"wf_minus_{pkg_id}.json")
            open(sp_path, "w", encoding="utf-8", newline="\n").write(json.dumps(sub_patch, indent=2, ensure_ascii=False) + "\n")
            run(["node", "tools/repack_lib.js", "--base", BASE_PATH, "--patch", sp_path, "--out", wf_minus_path])
            rev_pkg_path = os.path.join(OUT_DIR, f"revert_pkg_{pkg_id}.json")
            run([
                "node", "tools/make_revert.js",
                "--package", f"REVERT-{pkg_id.upper()}-FROM-REV41",
                "--base", wf_minus_path,
                "--cand", CAND_PATH,
                "--out", rev_pkg_path,
            ])
            rj = json.load(open(rev_pkg_path, encoding="utf-8"))
            pkg_reverts[pkg_id] = {
                "label": pkg_label,
                "file": os.path.relpath(rev_pkg_path, ROOT).replace("\\", "/"),
                "nodes_touched": [x["node"] for x in rj["main"]["nodes"]],
            }
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    # Clean up redundant report if generated inside OUT_DIR by repack_lib.js
    report_obj = json.load(open(REPORT_PATH, encoding="utf-8"))

    manifest = {
        "package": "REV41-HYGIENE",
        "strictly_offline": True,
        "base": {
            "path": os.path.relpath(BASE_PATH, ROOT).replace("\\", "/"),
            "workflow_id": base_wf["id"],
            "versionId": base_wf["versionId"],
            "nodes_count": len(base_wf["nodes"]),
            "lib_lines": 3953,
            "lib_sha16": repack_summary["base_lib_sha16"],
            "map_sha16_engine": repack_summary["base_map_sha16_engine"],
            "canon_md5": base_cmd5,
            "canon_bytes": base_cbytes,
            "bytes": len(base_bytes),
            "sha256": sha256_bytes(base_bytes),
        },
        "candidate": {
            "path": os.path.relpath(CAND_PATH, ROOT).replace("\\", "/"),
            "nodes_count": len(cand_wf["nodes"]),
            "lib_lines": unpack_rep["lib_lines"],
            "lib_sha16": unpack_rep["lib_sha16"],
            "map_sha16_engine": unpack_rep["map_sha16_engine"],
            "canon_md5": cand_cmd5,
            "canon_bytes": cand_cbytes,
            "bytes": len(cand_bytes),
            "sha256": sha256_bytes(cand_bytes),
            "nodes_changed": changed_names,
            "lib_lines_changed": [x["lib_index"] for x in report_obj["lib_lines_changed"]],
            "ops_count": len(patch_obj["ops"]),
            "update_ops_count": len(update_ops),
            "unpack_checks": unpack_rep["checks"],
            "verify_rest_of_json_identical": repack_summary["verify_rest_of_json_identical"],
            "verify_no_new_computed_dollar": repack_summary["verify_no_new_computed_dollar"],
        },
        "packages": pkg_reverts,
        "artifacts": {
            "patch": os.path.relpath(PATCH_PATH, ROOT).replace("\\", "/"),
            "ops": os.path.relpath(OPS_PATH, ROOT).replace("\\", "/"),
            "revert_all": os.path.relpath(REVERT_ALL_PATH, ROOT).replace("\\", "/"),
            "report": os.path.relpath(REPORT_PATH, ROOT).replace("\\", "/"),
        },
    }
    open(MANIFEST_PATH, "w", encoding="utf-8", newline="\n").write(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(manifest, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
