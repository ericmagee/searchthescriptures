#!/usr/bin/env python3
"""
Deterministic Offline Builder for REV46-BUGFIXES-OFFLINE-CANDIDATE.

Applies 7 cumulative packages (Run 45606 bug fixes 1..4 + WALL-14431 Rev 46 v2 repairs) on top of live Main Rev 45 v2 (bd392e5a):
  - BUG-45606-1: pkgECW AT ISSUE quote-source support (LIB[3496], LIB[3457])
  - BUG-45606-2: pkgRCD 6.4e-1b explicit (LINK k) mapping before Premise <p> (LIB[1477])
  - BUG-45606-3: Close Enforcer Record & Judge Contradiction Record Check C prior R2/R3 guard
  - BUG-45606-4: Build Save Body L192 __scAgr baseline agreement filter & LIB[2266] kkjvPairs cleanup
  - WALL-14431-PROMPTS: Repair 1a/2a/3a + #1436 Oracle prompts (F2 item 3 cut) + Gen 24 Verse Sheet
  - WALL-14431-PRESS-LAYERS: Repair 1b PRESSL R3 resend + Repair 2c/3c LIST-ONLY req_list/req_list_count + PLY HEAD
  - WALL-14431-KSU-FCR3: K-SU deciding lines LIVE, K-SU-AC TRIAL, attribution hardening, K-FCR3 TRIAL

Generates cumulative stages to emit atomic per-package ASK 445 reverts (7->1),
cumulative revert_rev46_bugfixes.json, forward ops_rev46_bugfixes.json, wf_main_rev46_bugfixes.json,
wf_main_rev46_bugfixes.report.json, and manifest.json, and proves 7->1 stacked rollback
as well as Main V1..V5 and Child V4b/V5 compatibility.

Strictly offline: ZERO live n8n edits, ZERO Supabase writes, ZERO git ops.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev45_readback.json")
CHILD_SNAP = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")
PATCH_SPEC = os.path.join(OUT_DIR, "patch_rev46_bugfixes.json")

CAND_FINAL = os.path.join(OUT_DIR, "wf_main_rev46_bugfixes.json")
CAND_REPORT = os.path.join(OUT_DIR, "wf_main_rev46_bugfixes.report.json")
OPS_FINAL = os.path.join(OUT_DIR, "ops_rev46_bugfixes.json")
REVERT_FINAL = os.path.join(OUT_DIR, "revert_rev46_bugfixes.json")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

SCRATCH_DIR = os.path.join(
    os.path.expanduser("~"),
    ".gemini", "antigravity", "brain", "9588eee5-f429-4b94-8f43-48e676f8b8e0", "scratch"
)
STAGE_TMP_DIR = os.path.join(SCRATCH_DIR, "rev46_stage_tmp")
UNPACK_BASE_DIR = os.path.join(SCRATCH_DIR, "rev45_live_unpacked")
UNPACK_MAIN_DIR = os.path.join(SCRATCH_DIR, "rev46_unpacked")
UNPACK_CHILD_DIR = os.path.join(SCRATCH_DIR, "rev46_child_unpacked")

BUG_ORDER = [
    "BUG-45606-1",
    "BUG-45606-2",
    "BUG-45606-3",
    "BUG-45606-4",
    "WALL-14431-PROMPTS",
    "WALL-14431-PRESS-LAYERS",
    "WALL-14431-KSU-FCR3",
]
REVERT_NAMES = {
    "BUG-45606-1": "revert_bug_1.json",
    "BUG-45606-2": "revert_bug_2.json",
    "BUG-45606-3": "revert_bug_3.json",
    "BUG-45606-4": "revert_bug_4.json",
    "WALL-14431-PROMPTS": "revert_wall_prompts.json",
    "WALL-14431-PRESS-LAYERS": "revert_wall_press_layers.json",
    "WALL-14431-KSU-FCR3": "revert_wall_ksu_fcr3.json",
}


def load_json(path: str):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json_lf(path: str, data) -> bytes:
    raw = (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    with open(path, "wb") as f:
        f.write(raw)
    return raw


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def run_cmd(cmd: list[str], cwd: str = ROOT) -> str:
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8")
    if p.returncode != 0:
        raise RuntimeError(
            f"Command failed ({p.returncode}): {' '.join(cmd)}\nSTDOUT:\n{p.stdout}\nSTDERR:\n{p.stderr}"
        )
    return p.stdout


def canon_md5_info(wf_obj: dict) -> dict:
    wf = wf_obj.get("workflow", wf_obj)
    nodes_js = sorted([
        (n["name"], n.get("type"), (n.get("parameters") or {}).get("jsCode", ""))
        for n in wf.get("nodes", [])
    ])
    raw_canon = json.dumps({"nodes": nodes_js, "connections": wf.get("connections", {})}, sort_keys=True, ensure_ascii=False).encode("utf-8")

    nodes_full = sorted([
        (n["name"], n.get("type"), n.get("parameters", {}))
        for n in wf.get("nodes", [])
    ])
    raw_full = json.dumps({"nodes": nodes_full, "connections": wf.get("connections", {})}, sort_keys=True, ensure_ascii=False).encode("utf-8")

    return {
        "canon_md5": hashlib.md5(raw_canon).hexdigest(),
        "canon_bytes": len(raw_canon),
        "full_params_canon_md5": hashlib.md5(raw_full).hexdigest(),
        "full_params_canon_bytes": len(raw_full),
    }


def apply_revert_nodes(wf: dict, revert_doc: dict) -> dict:
    out = json.loads(json.dumps(wf))
    target_wf = out.get("workflow", out)
    by_name = {n["name"]: n for n in target_wf["nodes"]}
    for item in revert_doc["main"]["nodes"]:
        n = by_name[item["node"]]
        n.setdefault("parameters", {})["jsCode"] = item["base_jsCode"]
    return out


def parse_canon_tool(path: str) -> dict:
    s = run_cmd([sys.executable, os.path.join("tools", "verify_canon_md5.py"), path])
    m = re.search(r"canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)", s)
    assert m, f"Unexpected verify_canon_md5 output: {s}"
    return {"canon_md5": m.group(1), "canon_bytes": int(m.group(2))}


def repack_stage(base_path: str, patch_obj: dict, out_path: str, scratch_patch_path: str) -> dict:
    write_json_lf(scratch_patch_path, patch_obj)
    stdout = run_cmd([
        "node", os.path.join("tools", "repack_lib.js"),
        "--base", base_path,
        "--patch", scratch_patch_path,
        "--out", out_path,
    ])
    res = json.loads(stdout)
    assert res.get("ok") is True, f"repack_lib failed on {out_path}: {stdout}"
    temp_unpack = os.path.join(os.path.dirname(out_path), "unpacked_" + os.path.splitext(os.path.basename(out_path))[0])
    if os.path.isdir(temp_unpack):
        shutil.rmtree(temp_unpack)
    return res


def main() -> None:
    os.makedirs(STAGE_TMP_DIR, exist_ok=True)

    base = load_json(BASE_MAIN)
    base_wf = base.get("workflow", base)
    assert base_wf.get("versionId") == "bd392e5a-020b-4783-9f6b-0ea3fc7a06d6", f"Unexpected base versionId: {base_wf.get('versionId')}"
    assert len(base_wf["nodes"]) == 508, f"Expected 508 nodes, got {len(base_wf['nodes'])}"

    patch = load_json(PATCH_SPEC)
    assert patch.get("expect_base_versionId") == base_wf.get("versionId")
    all_ops = patch["ops"]
    assert set(op.get("bug") for op in all_ops) == set(BUG_ORDER), "Ops must cleanly partition BUG-45606-1..4"

    # Build cumulative stages 1 -> 2 -> 3 -> 4 cleanly so stacked reverts 4->3->2->1 align byte-for-byte
    stage_paths = [BASE_MAIN]
    stage_canons = [canon_md5_info(base)]

    prev_wf_path = BASE_MAIN
    for idx, bug_id in enumerate(BUG_ORDER, start=1):
        prev_wf = load_json(prev_wf_path)
        prev_inner = prev_wf.get("workflow", prev_wf)
        prev_lib_sha = json.loads(run_cmd([
            "node", os.path.join("tools", "unpack_lib.js"),
            prev_wf_path, os.path.join(STAGE_TMP_DIR, f"unpacked_prev_{idx}"),
        ]))["lib_sha16"] if idx > 1 else patch["expect_base_lib_sha16"]

        bug_ops = [op for op in all_ops if op.get("bug") == bug_id]
        sub_patch = {
            "name": f"REV46-{bug_id}",
            "expect_base_versionId": prev_inner["versionId"],
            "expect_base_lib_sha16": prev_lib_sha,
            "ops": bug_ops,
        }
        is_last = idx == len(BUG_ORDER)
        stage_out = CAND_FINAL if is_last else os.path.join(STAGE_TMP_DIR, f"wf_stage_{idx}.json")
        scratch_patch = os.path.join(STAGE_TMP_DIR, f"patch_stage_{idx}.json")
        repack_stage(prev_wf_path, sub_patch, stage_out, scratch_patch)

        stage_wf = load_json(stage_out)
        stage_canons.append(canon_md5_info(stage_wf))

        rev_file = os.path.join(OUT_DIR, REVERT_NAMES[bug_id])
        run_cmd([
            "node", os.path.join("tools", "make_revert.js"),
            "--package", f"REV46-REVERT-{bug_id}",
            "--base", prev_wf_path,
            "--cand", stage_out,
            "--out", rev_file,
        ])
        prev_wf_path = stage_out

    # Also build direct single-shot from BASE_MAIN to confirm exact parity with cumulative stage 4!
    direct_out = os.path.join(STAGE_TMP_DIR, "wf_direct_all.json")
    repack_stage(BASE_MAIN, patch, direct_out, os.path.join(STAGE_TMP_DIR, "patch_direct_all.json"))
    direct_wf = load_json(direct_out)
    cand = load_json(CAND_FINAL)
    assert canon_md5_info(direct_wf) == canon_md5_info(cand), "Direct patch and cumulative stage 4 diverged!"
    assert direct_wf == cand, "Direct JSON != staged JSON!"

    # Copy direct report to CAND_REPORT
    direct_rep = load_json(direct_out.replace(".json", ".report.json"))
    direct_rep["out"] = os.path.abspath(CAND_FINAL)
    write_json_lf(CAND_REPORT, direct_rep)

    # Full forward ops and full revert
    run_cmd([
        "node", os.path.join("tools", "make_revert.js"),
        "--package", "REV46-BUGFIXES-REVERT-ALL",
        "--base", BASE_MAIN,
        "--cand", CAND_FINAL,
        "--out", REVERT_FINAL,
    ])
    run_cmd([
        "node", os.path.join("tools", "make_revert.js"),
        "--package", "REV46-BUGFIXES-FORWARD-OPS",
        "--base", CAND_FINAL,
        "--cand", BASE_MAIN,
        "--out", OPS_FINAL,
    ])

    # Prove single-step forward & single-step revert round-trip + stacked 4 -> 3 -> 2 -> 1 rollback
    rev_all_doc = load_json(REVERT_FINAL)
    ops_all_doc = load_json(OPS_FINAL)
    assert canon_md5_info(apply_revert_nodes(cand, rev_all_doc)) == stage_canons[0], "Single-step revert failed!"
    assert canon_md5_info(apply_revert_nodes(base, ops_all_doc)) == stage_canons[-1], "Single-step forward ops failed!"

    cur = json.loads(json.dumps(cand))
    stacked_checks = []
    for k in range(len(BUG_ORDER), 0, -1):
        bug_id = BUG_ORDER[k - 1]
        rdoc = load_json(os.path.join(OUT_DIR, REVERT_NAMES[bug_id]))
        cur = apply_revert_nodes(cur, rdoc)
        cur_canon = canon_md5_info(cur)
        assert cur_canon == stage_canons[k - 1], f"Stacked revert failed at {bug_id} -> stage {k - 1}"
        stacked_checks.append({
            "reverted_bug": bug_id,
            "revert_file": REVERT_NAMES[bug_id],
            "target_stage": k - 1,
            "canon_md5": cur_canon["canon_md5"],
            "full_params_canon_md5": cur_canon["full_params_canon_md5"],
            "matched_exact": True,
        })

    # Hygiene, Node Count, Connections, CRLF, Dash checks across candidate nodes
    cand_wf = cand.get("workflow", cand)
    assert len(cand_wf["nodes"]) == len(base_wf["nodes"]) == 508
    assert [n["name"] for n in cand_wf["nodes"]] == [n["name"] for n in base_wf["nodes"]]
    assert cand_wf["connections"] == base_wf["connections"], "Workflow connections must be 100% untouched!"

    base_by_name = {n["name"]: n for n in base_wf["nodes"]}
    cand_by_name = {n["name"]: n for n in cand_wf["nodes"]}
    changed_nodes = []
    for nm, bn in base_by_name.items():
        cn = cand_by_name[nm]
        if cn != bn:
            changed_nodes.append(nm)
            cjs = (cn.get("parameters") or {}).get("jsCode", "")
            bjs = (bn.get("parameters") or {}).get("jsCode", "")
            assert "\r\n" not in cjs, f"CRLF inside {nm}"
            assert cjs.count("\u2014") <= bjs.count("\u2014"), f"Added raw em-dash in {nm}"
            assert cjs.count("\u2013") <= bjs.count("\u2013"), f"Added raw en-dash in {nm}"

    # Unpack V1..V5 on Base, Candidate Main, and Child against Candidate Main
    unpack_base = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), BASE_MAIN, UNPACK_BASE_DIR]))
    unpack_main = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), CAND_FINAL, UNPACK_MAIN_DIR]))
    assert unpack_main.get("ok") is True and all(unpack_main["checks"].values()) and not unpack_main.get("failures"), unpack_main

    unpack_child = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), CHILD_SNAP, UNPACK_CHILD_DIR, "--lib", CAND_FINAL]))
    assert unpack_child.get("ok") is True and all(unpack_child["checks"].values()) and not unpack_child.get("failures"), unpack_child

    base_lines = load_json(os.path.join(UNPACK_BASE_DIR, "library", "lines.json"))
    cand_lines = load_json(os.path.join(UNPACK_MAIN_DIR, "library", "lines.json"))
    assert len(base_lines) == len(cand_lines) == 3953
    expected_lib_lines = sorted({op["lib_index"] for op in all_ops if op.get("target") == "lib"})
    lib_lines_changed = [i for i in range(len(base_lines)) if base_lines[i] != cand_lines[i]]
    assert lib_lines_changed == expected_lib_lines, f"Unexpected LIB lines changed: {lib_lines_changed} != {expected_lib_lines}"

    # Official tools/verify_canon_md5.py output
    canon_base_out = parse_canon_tool(BASE_MAIN)
    canon_cand_out = parse_canon_tool(CAND_FINAL)
    canon_child_out = parse_canon_tool(CHILD_SNAP)

    # Check author files hygiene (em=0, en=0, crlf=0)
    hygiene = {}
    for fn in sorted(os.listdir(OUT_DIR)):
        fp = os.path.join(OUT_DIR, fn)
        if not os.path.isfile(fp) or fn in ("wf_main_rev46_bugfixes.json", "ops_rev46_bugfixes.json", "revert_rev46_bugfixes.json") or fn.startswith("revert_"):
            continue
        raw = open(fp, "rb").read()
        txt = raw.decode("utf-8")
        assert b"\r\n" not in raw, f"CRLF in {fn}"
        if fn != "fixtures":
            em = txt.count("\u2014")
            en = txt.count("\u2013")
            assert em == 0 and en == 0, f"Forbidden em/en dash in {fn}: em={em} en={en}"
            hygiene[fn] = {"bytes": len(raw), "crlf": 0, "em": em, "en": en, "sha256_16": sha256_file(fp)[:16]}

    # Cleanup scratch temp staging dirs
    if os.path.isdir(STAGE_TMP_DIR):
        shutil.rmtree(STAGE_TMP_DIR)

    manifest = {
        "package": "REV46-BUGFIXES-OFFLINE-CANDIDATE",
        "strictly_offline": True,
        "base": {
            "path": "live_snapshots/wf_main_rev45_readback.json",
            "workflow_id": base_wf.get("id"),
            "workflow_name": base_wf.get("name"),
            "versionId": base_wf.get("versionId"),
            "nodes_count": len(base_wf["nodes"]),
            "lib_lines": unpack_base["lib_lines"],
            "lib_sha16": unpack_base["lib_sha16"],
            "map_sha16_engine": unpack_base["map_sha16_engine"],
            "canon_md5": canon_base_out["canon_md5"],
            "canon_bytes": canon_base_out["canon_bytes"],
            "full_params_canon_md5": stage_canons[0]["full_params_canon_md5"],
        },
        "candidate": {
            "path": "candidate/rev46_bugfixes/wf_main_rev46_bugfixes.json",
            "sha256": sha256_file(CAND_FINAL),
            "bytes": os.path.getsize(CAND_FINAL),
            "nodes_count": len(cand_wf["nodes"]),
            "connections_untouched": True,
            "lib_lines": unpack_main["lib_lines"],
            "lib_sha16": unpack_main["lib_sha16"],
            "map_sha16_engine": unpack_main["map_sha16_engine"],
            "map_sha16_all": unpack_main["map_sha16_all"],
            "canon_md5": canon_cand_out["canon_md5"],
            "canon_bytes": canon_cand_out["canon_bytes"],
            "full_params_canon_md5": stage_canons[-1]["full_params_canon_md5"],
            "lib_lines_changed": lib_lines_changed,
            "nodes_changed": changed_nodes,
            "nodes_changed_count": len(changed_nodes),
            "unpack_V1_V5": unpack_main["checks"],
            "map_n_changed": direct_rep.get("map_n_changed", {}),
        },
        "child_workflow_checked": {
            "path": "live_snapshots/wf_child_rev27_readback.json",
            "workflow_id": "MqQHRl7mQQ0z8QdT",
            "versionId": "5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8",
            "edits_required": 0,
            "canon_md5": canon_child_out["canon_md5"],
            "unpack_against_cand_main": unpack_child["checks"],
        },
        "ops_and_reverts": {
            "ops_all": {
                "path": "candidate/rev46_bugfixes/ops_rev46_bugfixes.json",
                "sha256": sha256_file(OPS_FINAL),
                "nodes_count": len(ops_all_doc["main"]["nodes"]),
                "roundtrip_cand_canon_match": True,
            },
            "revert_all": {
                "path": "candidate/rev46_bugfixes/revert_rev46_bugfixes.json",
                "sha256": sha256_file(REVERT_FINAL),
                "nodes_count": len(rev_all_doc["main"]["nodes"]),
                "roundtrip_base_canon_match": True,
            },
            "stacked_per_bug_reverts": stacked_checks,
        },
    }
    write_json_lf(MANIFEST_PATH, manifest)

    print(json.dumps({
        "ok": True,
        "lib_lines_changed": lib_lines_changed,
        "nodes_changed": changed_nodes,
        "base_canon_md5": canon_base_out["canon_md5"],
        "cand_canon_md5": canon_cand_out["canon_md5"],
        "cand_full_params_canon_md5": stage_canons[-1]["full_params_canon_md5"],
        "cand_lib_sha16": unpack_main["lib_sha16"],
        "cand_map_sha16_engine": unpack_main["map_sha16_engine"],
        "main_V1_V5": unpack_main["checks"],
        "child_V4b_V5": unpack_child["checks"],
        "stacked_4_to_1_ok": all(x["matched_exact"] for x in stacked_checks),
    }, indent=2))


if __name__ == "__main__":
    main()
