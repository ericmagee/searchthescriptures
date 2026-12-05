#!/usr/bin/env python3
"""
Deterministic Offline Builder for REV45-TRIMS-OFFLINE-CANDIDATE (Trims A, B, C, D).

Builds cleanly onto live Main Rev 44 (live_snapshots/wf_main_rev44_readback.json,
versionId=4b6f15e3-eed7-4ec5-a697-61373667453a):
  - Trim A: Strip TRIAL (!enfLive) from Cure prompts across Panel 1/2/3, Alternate,
    R2 Alternate, and Single Judge + LIB[1056] mixed-batch silence/FUM guard.
  - Trim B: Gate Close Enforcer Build LLM call (default OFF, close_enforcer_llm:false).
  - Trim C: Gate pkgLAYB-only re-calls across all 7 *B Build nodes (default OFF, layb_resend:false).
  - Trim D: d1 (K-W, K-CMT -> TRIAL in LIB[514], LIB[2215/2237/2244], Panel Cure Needed?,
    Enforcer Build, Alt/R2 Alt Judge Enforcer Build, LIB[3208/3249]); d2 (E-ASSUME advisory-only
    via Assume Check Record, LIB[3564/2929/2947/2784/2788/2803/3565], assume_enforce:false).

Outputs in candidate/rev45_trims/:
  - wf_main_rev45_trims.json, wf_main_rev45_trims.report.json
  - ops_rev45_trims.json, revert_rev45_trims.json
  - revert_trim_a.json, revert_trim_b.json, revert_trim_c.json, revert_trim_d.json
  - manifest.json

Strictly offline: ZERO live n8n updates, ZERO Supabase writes, ZERO Child edits,
ZERO connection changes, ZERO git operations.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev44_readback.json")
CHILD_SNAP = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")
PATCH_SPEC = os.path.join(OUT_DIR, "patch_rev45_trims.json")
CAND_FINAL = os.path.join(OUT_DIR, "wf_main_rev45_trims.json")
CAND_REPORT = os.path.join(OUT_DIR, "wf_main_rev45_trims.report.json")
BUG45137_BUILDER = os.path.join(ROOT, "candidate", "rev43_bug45137_3", "build_rev43_bug45137_3.py")

SCRATCH_DIR = os.path.join(
    os.path.expanduser("~"),
    ".gemini", "antigravity", "brain", "9588eee5-f429-4b94-8f43-48e676f8b8e0", "scratch"
)
UNPACK_MAIN_DIR = os.path.join(SCRATCH_DIR, "rev45_trims_unpacked")
UNPACK_CHILD_DIR = os.path.join(SCRATCH_DIR, "rev45_trims_child_unpacked")

BASE_PCN_LEFT = (
    "={{ ($('Init Seats').first().json.cure_trial_resend === true) ? "
    "($json.summary||[]).some(s=>(s.drv||[]).length>0) : "
    "($json.summary||[]).some(s=>(s.drv||[]).some(x=>x&&!"
    "[\"K-LB\",\"K-G9\",\"K-G10\",\"K-G11\",\"K-S2\",\"K-LXX\",\"K-P\",\"K-FC\",\"K-FF\",\"K-UNX\",\"K-R\",\"K-L2\",\"C4-RENUM\",\"C4-PRESS\",\"K-CMTL\",\"K-RUL\",\"K-KJV\",\"K-AG\",\"K-ML\",\"K-SU\",\"K-RUD\",\"K-GLS\"].includes(x.rule))) }}"
)
CAND_PCN_LEFT = (
    "={{ ($('Init Seats').first().json.cure_trial_resend === true) ? "
    "($json.summary||[]).some(s=>(s.drv||[]).length>0) : "
    "($json.summary||[]).some(s=>(s.drv||[]).some(x=>x&&!"
    "[\"K-LB\",\"K-G9\",\"K-G10\",\"K-G11\",\"K-S2\",\"K-LXX\",\"K-P\",\"K-FC\",\"K-FF\",\"K-UNX\",\"K-R\",\"K-L2\",\"K-W\",\"C4-RENUM\",\"C4-PRESS\",\"K-CMT\",\"K-CMTL\",\"K-RUL\",\"K-KJV\",\"K-AG\",\"K-ML\",\"K-SU\",\"K-RUD\",\"K-GLS\"].includes(x.rule))) }}"
)


def load_json(path: str) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json_lf(path: str, data) -> bytes:
    raw = (json.dumps(data, indent=1, ensure_ascii=False) + "\n").encode("utf-8")
    with open(path, "wb") as f:
        f.write(raw)
    return raw


def write_json_pretty_lf(path: str, data) -> bytes:
    raw = (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    with open(path, "wb") as f:
        f.write(raw)
    return raw


def sha256_str(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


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


def load_bug45137_module():
    spec = importlib.util.spec_from_file_location("build_rev43_bug45137_3", BUG45137_BUILDER)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def patch_panel_cure_needed_if(wf: dict) -> dict:
    out = json.loads(json.dumps(wf))
    pcn = next((n for n in out["nodes"] if n["name"] == "Panel Cure Needed?"), None)
    assert pcn is not None, "Panel Cure Needed? node not found"
    conds = pcn["parameters"]["conditions"]["conditions"]
    assert len(conds) == 1 and conds[0]["id"] == "panel-cure-needed"
    assert conds[0]["leftValue"] == BASE_PCN_LEFT, (
        f"Unexpected Panel Cure Needed? leftValue:\nGOT: {conds[0]['leftValue']}\nEXP: {BASE_PCN_LEFT}"
    )
    conds[0]["leftValue"] = CAND_PCN_LEFT
    return out


def make_revert_with_params(package_id: str, base_path: str, cand_path: str, out_path: str) -> dict:
    """
    Build ASK 445 revert/ops document supporting both Code nodes (via make_revert schema)
    and non-Code parameter updates (Panel Cure Needed? n8n-nodes-base.if).
    """
    bwf = load_json(base_path)
    cwf = load_json(cand_path)
    assert len(bwf["nodes"]) == len(cwf["nodes"])
    assert [n["name"] for n in bwf["nodes"]] == [n["name"] for n in cwf["nodes"]]
    assert bwf["connections"] == cwf["connections"], "Connections must not differ"

    nodes = []
    for bn, cn in zip(bwf["nodes"], cwf["nodes"]):
        bj = (bn.get("parameters") or {}).get("jsCode")
        cj = (cn.get("parameters") or {}).get("jsCode")
        if bj != cj:
            nodes.append({
                "node": bn["name"],
                "id": bn["id"],
                "base_sha256": sha256_str(bj or ""),
                "cand_sha256": sha256_str(cj or ""),
                "base_len": len(bj or ""),
                "cand_len": len(cj or ""),
                "base_jsCode": bj,
            })
        else:
            bp = json.dumps(bn.get("parameters"), sort_keys=True, ensure_ascii=False)
            cp = json.dumps(cn.get("parameters"), sort_keys=True, ensure_ascii=False)
            if bp != cp:
                nodes.append({
                    "node": bn["name"],
                    "id": bn["id"],
                    "field": "parameters",
                    "base_sha256": sha256_str(bp),
                    "cand_sha256": sha256_str(cp),
                    "base_len": len(bp),
                    "cand_len": len(cp),
                    "base_parameters": bn.get("parameters"),
                })

        # Ensure nothing outside parameters changed
        bn_rest = {k: v for k, v in bn.items() if k != "parameters"}
        cn_rest = {k: v for k, v in cn.items() if k != "parameters"}
        assert bn_rest == cn_rest, f"Non-parameter fields changed in {bn['name']}"

    doc = {
        "package": package_id,
        "note": (
            "Revert = write each base_jsCode (or base_parameters for IF node) back to its node "
            "by name and id in one write per workflow, then fetch back and compare sha256 to base_sha256. "
            "Nothing else differs between base and candidate."
        ),
        "main": {
            "workflow": bwf.get("id"),
            "name": bwf.get("name"),
            "versionId": bwf.get("versionId"),
            "base_file": os.path.abspath(base_path),
            "base_file_sha256": sha256_file(base_path),
            "cand_file": os.path.abspath(cand_path),
            "cand_file_sha256": sha256_file(cand_path),
            "nodes": nodes,
        },
    }
    write_json_lf(out_path, doc)
    return doc


def apply_revert_doc(wf: dict, revert_doc: dict) -> dict:
    out = json.loads(json.dumps(wf))
    by_name = {n["name"]: n for n in out["nodes"]}
    for item in revert_doc["main"]["nodes"]:
        n = by_name[item["node"]]
        if "base_parameters" in item:
            n["parameters"] = json.loads(json.dumps(item["base_parameters"]))
        else:
            n.setdefault("parameters", {})["jsCode"] = item["base_jsCode"]
    return out


def run_repack(base_path: str, patch_obj: dict, tmp_patch: str, out_path: str) -> dict:
    write_json_pretty_lf(tmp_patch, patch_obj)
    stdout = run_cmd([
        "node", os.path.join("tools", "repack_lib.js"),
        "--base", base_path,
        "--patch", tmp_patch,
        "--out", out_path,
    ])
    rep = json.loads(stdout)
    assert rep.get("ok") is True, f"repack_lib failed: {stdout}"
    return rep


def cleanup_temp(paths: list[str]) -> None:
    import shutil
    for p in paths:
        if os.path.isdir(p):
            shutil.rmtree(p, ignore_errors=True)
        elif os.path.exists(p):
            os.remove(p)


def main() -> None:
    base = load_json(BASE_MAIN)
    base_vid = base.get("versionId")
    assert base_vid == "4b6f15e3-eed7-4ec5-a697-61373667453a", f"Unexpected base versionId: {base_vid}"
    assert len(base["nodes"]) == 508, f"Expected 508 base nodes, got {len(base['nodes'])}"

    patch_spec = load_json(PATCH_SPEC)
    patch_spec["expect_base_versionId"] = base_vid
    patch_spec.pop("_note_base", None)
    write_json_pretty_lf(PATCH_SPEC, patch_spec)

    # 1. Direct combined repack + IF-node layer
    tmp_direct = os.path.join(OUT_DIR, "_tmp_wf_main_rev45_direct_core.json")
    tmp_direct_rep = tmp_direct.replace(".json", ".report.json")
    run_repack(BASE_MAIN, patch_spec, os.path.join(OUT_DIR, "_tmp_patch_direct.json"), tmp_direct)
    rep_direct = load_json(tmp_direct_rep)

    cand_direct = patch_panel_cure_needed_if(load_json(tmp_direct))
    write_json_lf(CAND_FINAL, cand_direct)

    # Keep clean report (noting IF node layer too)
    rep_direct["if_nodes_changed"] = [
        {
            "workflow": base.get("id"),
            "node": "Panel Cure Needed?",
            "field": "parameters.conditions.conditions[0].leftValue",
            "added_rules": ["K-W", "K-CMT"],
        }
    ]
    write_json_pretty_lf(CAND_REPORT, rep_direct)

    # 2. Stacked build A -> AB -> ABC -> ABCD to emit ASK 445 per-trim reverts cleanly
    ops = patch_spec["ops"]
    stage_a = os.path.join(OUT_DIR, "_tmp_stage_a.json")
    stage_ab = os.path.join(OUT_DIR, "_tmp_stage_ab.json")
    stage_abc = os.path.join(OUT_DIR, "_tmp_stage_abc.json")
    stage_abcd_core = os.path.join(OUT_DIR, "_tmp_stage_abcd_core.json")
    stage_abcd = os.path.join(OUT_DIR, "_tmp_stage_abcd.json")

    tmp_patches = []
    for label, in_wf, out_wf, trim_key in [
        ("A", BASE_MAIN, stage_a, "A"),
        ("B", stage_a, stage_ab, "B"),
        ("C", stage_ab, stage_abc, "C"),
        ("D", stage_abc, stage_abcd_core, "D"),
    ]:
        p_path = os.path.join(OUT_DIR, f"_tmp_patch_{label.lower()}.json")
        tmp_patches.extend([p_path, out_wf, out_wf.replace(".json", ".report.json"),
                            os.path.join(OUT_DIR, "unpacked_" + os.path.basename(out_wf).replace(".json", ""))])
        sub_patch = {
            "name": f"REV45-TRIM-{label}",
            "expect_base_versionId": base_vid,
            "ops": [o for o in ops if o["trim"] == trim_key],
        }
        run_repack(in_wf, sub_patch, p_path, out_wf)

    write_json_lf(stage_abcd, patch_panel_cure_needed_if(load_json(stage_abcd_core)))
    tmp_patches.extend([stage_abcd, tmp_direct, tmp_direct_rep, os.path.join(OUT_DIR, "_tmp_patch_direct.json"),
                        os.path.join(OUT_DIR, "unpacked_" + os.path.basename(tmp_direct).replace(".json", ""))])

    mod45137 = load_bug45137_module()
    cand_canon, _ = mod45137.full_params_canon_md5(CAND_FINAL)
    stacked_canon, _ = mod45137.full_params_canon_md5(stage_abcd)
    assert cand_canon == stacked_canon, "Stacked A->AB->ABC->ABCD build diverges from direct build!"

    # 3. Emit combined ops/revert + 4 per-trim ASK 445 revert files
    rev_a_path = os.path.join(OUT_DIR, "revert_trim_a.json")
    rev_b_path = os.path.join(OUT_DIR, "revert_trim_b.json")
    rev_c_path = os.path.join(OUT_DIR, "revert_trim_c.json")
    rev_d_path = os.path.join(OUT_DIR, "revert_trim_d.json")
    rev_all_path = os.path.join(OUT_DIR, "revert_rev45_trims.json")
    ops_all_path = os.path.join(OUT_DIR, "ops_rev45_trims.json")

    # Stages A, B, C have zero non-Code diffs -> verify make_revert.js compatibility natively too!
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV45-TRIM-A-REVERT", "--base", BASE_MAIN, "--cand", stage_a, "--out", rev_a_path])
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV45-TRIM-B-REVERT", "--base", stage_a, "--cand", stage_ab, "--out", rev_b_path])
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV45-TRIM-C-REVERT", "--base", stage_ab, "--cand", stage_abc, "--out", rev_c_path])
    # Trim D and combined include Panel Cure Needed? (IF node parameters) cleanly alongside jsCode nodes
    rev_d_doc = make_revert_with_params("REV45-TRIM-D-REVERT", stage_abc, CAND_FINAL, rev_d_path)
    rev_all_doc = make_revert_with_params("REV45-TRIMS-REVERT-ALL", BASE_MAIN, CAND_FINAL, rev_all_path)
    ops_all_doc = make_revert_with_params("REV45-TRIMS-FORWARD-OPS", CAND_FINAL, BASE_MAIN, ops_all_path)

    # 4. Verify BOTH single-step AND 4-step stacked rollback round-trip MD5 identity + forward ops
    base_canon, _ = mod45137.full_params_canon_md5(BASE_MAIN)
    tmp_rt = os.path.join(OUT_DIR, "_tmp_rt.json")
    tmp_patches.append(tmp_rt)

    # Single-step revert
    write_json_lf(tmp_rt, apply_revert_doc(cand_direct, rev_all_doc))
    assert mod45137.full_params_canon_md5(tmp_rt)[0] == base_canon, "Full revert failed to restore Base MD5!"

    # Single-step forward ops
    write_json_lf(tmp_rt, apply_revert_doc(base, ops_all_doc))
    assert mod45137.full_params_canon_md5(tmp_rt)[0] == cand_canon, "Forward ops failed to produce Candidate MD5!"

    # 4-step sequential stack rollback D -> C -> B -> A
    cur = cand_direct
    for rp in [rev_d_path, rev_c_path, rev_b_path, rev_a_path]:
        cur = apply_revert_doc(cur, load_json(rp))
    write_json_lf(tmp_rt, cur)
    assert mod45137.full_params_canon_md5(tmp_rt)[0] == base_canon, "Stacked D->C->B->A revert failed Base MD5!"

    cleanup_temp(tmp_patches)

    # 5. Hygiene, connections, node count, CRLF, em/en dash checks
    cand = load_json(CAND_FINAL)
    assert len(cand["nodes"]) == len(base["nodes"]) == 508
    assert [n["name"] for n in cand["nodes"]] == [n["name"] for n in base["nodes"]]
    assert cand["connections"] == base["connections"], "Connections must stay 100% untouched!"

    base_by_name = {n["name"]: n for n in base["nodes"]}
    cand_by_name = {n["name"]: n for n in cand["nodes"]}
    changed_nodes = []
    for nm, bn in base_by_name.items():
        cn = cand_by_name[nm]
        if cn != bn:
            changed_nodes.append(nm)
            cjs = (cn.get("parameters") or {}).get("jsCode", "")
            bjs = (bn.get("parameters") or {}).get("jsCode", "")
            if isinstance(cjs, str):
                assert "\r\n" not in cjs, f"CRLF in {nm}"
                assert cjs.count("\u2014") <= bjs.count("\u2014"), f"Added raw em-dash in {nm}"
                assert cjs.count("\u2013") <= bjs.count("\u2013"), f"Added raw en-dash in {nm}"

    # 6. Run unpack_lib.js V1..V5 on Main candidate AND Child snapshot against Candidate Main
    unpack_main = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), CAND_FINAL, UNPACK_MAIN_DIR]))
    assert unpack_main.get("ok") is True and all(unpack_main["checks"].values()), f"Main unpack V1..V5 failed: {unpack_main}"
    assert unpack_main.get("failures") == [], f"Main unpack failures: {unpack_main.get('failures')}"

    unpack_child = json.loads(run_cmd([
        "node", os.path.join("tools", "unpack_lib.js"), CHILD_SNAP, UNPACK_CHILD_DIR, "--lib", CAND_FINAL
    ]))
    assert unpack_child.get("ok") is True and all(unpack_child["checks"].values()), f"Child unpack V1..V5 failed: {unpack_child}"
    assert unpack_child.get("failures") == [], f"Child unpack failures: {unpack_child.get('failures')}"

    # 7. Compute official verify_canon_md5.py output & changed LIB indices
    def parse_canon(path: str) -> dict:
        s = run_cmd([sys.executable, os.path.join("tools", "verify_canon_md5.py"), path])
        m = re.search(r"canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)", s)
        assert m, f"Unexpected verify_canon_md5 output: {s}"
        return {"canon_md5": m.group(1), "canon_bytes": int(m.group(2))}

    canon_base = parse_canon(BASE_MAIN)
    canon_cand = parse_canon(CAND_FINAL)
    canon_child = parse_canon(CHILD_SNAP)

    base_lines = json.loads(open(os.path.join(SCRATCH_DIR, "rev44_unpacked", "library", "lines.json"), encoding="utf-8").read())
    cand_lines = json.loads(open(os.path.join(UNPACK_MAIN_DIR, "library", "lines.json"), encoding="utf-8").read())
    assert len(base_lines) == len(cand_lines) == 3953
    lib_lines_changed = [i for i in range(len(base_lines)) if base_lines[i] != cand_lines[i]]

    manifest = {
        "package": "REV45-TRIMS-OFFLINE-CANDIDATE",
        "strictly_offline": True,
        "base": {
            "path": "live_snapshots/wf_main_rev44_readback.json",
            "workflow_id": base.get("id"),
            "workflow_name": base.get("name"),
            "versionId": base_vid,
            "nodes_count": len(base["nodes"]),
            "lib_lines": 3953,
            "lib_sha16": "afbd768212d22e40",
            "canon_md5": canon_base["canon_md5"],
            "canon_bytes": canon_base["canon_bytes"],
            "full_params_canon_md5": base_canon,
        },
        "candidate": {
            "path": "candidate/rev45_trims/wf_main_rev45_trims.json",
            "sha256": sha256_file(CAND_FINAL),
            "bytes": os.path.getsize(CAND_FINAL),
            "nodes_count": len(cand["nodes"]),
            "connections_untouched": True,
            "lib_lines": unpack_main["lib_lines"],
            "lib_sha16": unpack_main["lib_sha16"],
            "map_sha16_engine": unpack_main["map_sha16_engine"],
            "map_sha16_all": unpack_main["map_sha16_all"],
            "canon_md5": canon_cand["canon_md5"],
            "canon_bytes": canon_cand["canon_bytes"],
            "full_params_canon_md5": cand_canon,
            "lib_lines_changed": lib_lines_changed,
            "nodes_changed": changed_nodes,
            "nodes_changed_count": len(changed_nodes),
            "unpack_V1_V5": unpack_main["checks"],
        },
        "child_workflow_checked": {
            "path": "live_snapshots/wf_child_rev27_readback.json",
            "workflow_id": "MqQHRl7mQQ0z8QdT",
            "versionId": "5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8",
            "edits_required": 0,
            "canon_md5": canon_child["canon_md5"],
            "unpack_against_cand_main": unpack_child["checks"],
        },
        "ops_and_reverts": {
            "ops_all": {
                "path": "candidate/rev45_trims/ops_rev45_trims.json",
                "sha256": sha256_file(ops_all_path),
                "nodes_count": len(ops_all_doc["main"]["nodes"]),
                "roundtrip_cand_canon_match": True,
            },
            "revert_all": {
                "path": "candidate/rev45_trims/revert_rev45_trims.json",
                "sha256": sha256_file(rev_all_path),
                "nodes_count": len(rev_all_doc["main"]["nodes"]),
                "roundtrip_base_canon_match": True,
            },
            "revert_trim_a": {
                "path": "candidate/rev45_trims/revert_trim_a.json",
                "sha256": sha256_file(rev_a_path),
                "nodes_count": len(load_json(rev_a_path)["main"]["nodes"]),
            },
            "revert_trim_b": {
                "path": "candidate/rev45_trims/revert_trim_b.json",
                "sha256": sha256_file(rev_b_path),
                "nodes_count": len(load_json(rev_b_path)["main"]["nodes"]),
            },
            "revert_trim_c": {
                "path": "candidate/rev45_trims/revert_trim_c.json",
                "sha256": sha256_file(rev_c_path),
                "nodes_count": len(load_json(rev_c_path)["main"]["nodes"]),
            },
            "revert_trim_d": {
                "path": "candidate/rev45_trims/revert_trim_d.json",
                "sha256": sha256_file(rev_d_path),
                "nodes_count": len(rev_d_doc["main"]["nodes"]),
            },
            "stacked_d_c_b_a_roundtrip_base_match": True,
        },
    }
    write_json_pretty_lf(os.path.join(OUT_DIR, "manifest.json"), manifest)

    print(json.dumps({
        "ok": True,
        "lib_lines_changed": lib_lines_changed,
        "nodes_changed_count": len(changed_nodes),
        "nodes_changed": changed_nodes,
        "cand_canon_md5": canon_cand["canon_md5"],
        "cand_full_params_canon_md5": cand_canon,
        "cand_lib_sha16": unpack_main["lib_sha16"],
        "main_V1_V5": unpack_main["checks"],
        "child_V1_V5": unpack_child["checks"],
    }, indent=2))


if __name__ == "__main__":
    main()
