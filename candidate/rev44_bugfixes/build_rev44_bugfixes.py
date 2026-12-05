#!/usr/bin/env python3
"""
Deterministic Offline Builder for REV44-BUGFIXES-OFFLINE-CANDIDATE.

Layers:
  1. BUG-45417-1..4, BUG-45417-6, and WALL-14329 6b via tools/repack_lib.js
     onto live Main Rev 43 v3 (884f3e42). Zero runtime/statement trims (BUG-45417-5
     Main canvas wiring constraints documented in README.md).
  2. Orthogonal REV43-BUG45137-3 (Close Enforcer Record & Judge Contradiction Record)
     imported directly from candidate/rev43_bug45137_3/build_rev43_bug45137_3.py
     so those two nodes match the graded Rev 43 BUG45137-3 cut byte-for-byte.

Strictly offline: ZERO live n8n updates, ZERO Supabase writes, ZERO git ops.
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

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev43_readback.json")
CHILD_SNAP = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")
PATCH_SPEC = os.path.join(OUT_DIR, "patch_rev44_bugfixes.json")
CAND_CORE = os.path.join(OUT_DIR, "_tmp_wf_main_rev44_core.json")
CAND_FINAL = os.path.join(OUT_DIR, "wf_main_rev44_bugfixes.json")
CAND_REPORT = os.path.join(OUT_DIR, "wf_main_rev44_bugfixes.report.json")
BUG45137_BUILDER = os.path.join(ROOT, "candidate", "rev43_bug45137_3", "build_rev43_bug45137_3.py")
BUG45137_CAND = os.path.join(ROOT, "candidate", "rev43_bug45137_3", "wf_main_rev43_bug45137_3_candidate.json")

SCRATCH_DIR = os.path.join(
    os.path.expanduser("~"),
    ".gemini", "antigravity", "brain", "9588eee5-f429-4b94-8f43-48e676f8b8e0", "scratch"
)
UNPACK_MAIN_DIR = os.path.join(SCRATCH_DIR, "rev44_unpacked")
UNPACK_CHILD_DIR = os.path.join(SCRATCH_DIR, "rev44_child_unpacked")

TOPIC_FORBIDDEN_WORDS = [
    "matthew", "luke", "isaiah", "hebrews", "deuteronomy", "galatians",
    "romans", "samuel", "genesis", "exodus", "john", "mark",
    "joseph", "mary", "david", "holy ghost", "jesus", "christ",
    "virgin", "conceived", "espoused", "almah", "parthenos", "ginosko",
    "gennao", "sperma", "begotten", "betrothed", "juda",
]


def load_json(path: str) -> dict:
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
        raise RuntimeError(f"Command failed ({p.returncode}): {' '.join(cmd)}\nSTDOUT:\n{p.stdout}\nSTDERR:\n{p.stderr}")
    return p.stdout


def load_bug45137_module():
    spec = importlib.util.spec_from_file_location("build_rev43_bug45137_3", BUG45137_BUILDER)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def check_ruling_383(added_text: str, label: str) -> None:
    low = added_text.lower()
    hits = [w for w in TOPIC_FORBIDDEN_WORDS if re.search(r"\b" + re.escape(w) + r"\b", low)]
    if hits:
        raise AssertionError(f"Ruling 383 violation in {label}: {hits}\nText: {added_text}")


def apply_revert_nodes(wf: dict, revert_doc: dict) -> dict:
    out = json.loads(json.dumps(wf))
    by_name = {n["name"]: n for n in out["nodes"]}
    for item in revert_doc["main"]["nodes"]:
        n = by_name[item["node"]]
        n.setdefault("parameters", {})["jsCode"] = item["base_jsCode"]
    return out


def main() -> None:
    base = load_json(BASE_MAIN)
    assert base.get("versionId") == "884f3e42-d3ff-4b35-9a4b-70a0ba9fa001", f"Unexpected base versionId: {base.get('versionId')}"
    assert len(base["nodes"]) == 508, f"Expected 508 base nodes, got {len(base['nodes'])}"

    # 1. Run repack_lib.js for core Rev 44 patches -> _tmp_wf_main_rev44_core.json
    repack_out = run_cmd([
        "node", os.path.join("tools", "repack_lib.js"),
        "--base", BASE_MAIN,
        "--patch", PATCH_SPEC,
        "--out", CAND_CORE,
    ])
    rep_json = json.loads(repack_out)
    assert rep_json.get("ok") is True, f"repack_lib failed: {repack_out}"
    core_rep_path = re.sub(r"\.json$", ".report.json", CAND_CORE)
    if os.path.exists(core_rep_path):
        core_rep = load_json(core_rep_path)
        os.remove(core_rep_path)
    else:
        core_rep = rep_json

    core_wf = load_json(CAND_CORE)
    core_by_name = {n["name"]: n for n in core_wf["nodes"]}
    base_by_name = {n["name"]: n for n in base["nodes"]}

    # 2. Cleanly layer orthogonal REV43-BUG45137-3 (Close Enforcer Record & Judge Contradiction Record)
    mod45137 = load_bug45137_module()
    cer_node = core_by_name["Close Enforcer Record"]
    jcr_node = core_by_name["Judge Contradiction Record"]
    assert cer_node["parameters"]["jsCode"] == base_by_name["Close Enforcer Record"]["parameters"]["jsCode"]
    assert jcr_node["parameters"]["jsCode"] == base_by_name["Judge Contradiction Record"]["parameters"]["jsCode"]

    cer_new, pkgosw_block = mod45137.patch_close_enforcer_record(cer_node["parameters"]["jsCode"])
    jcr_new = mod45137.patch_judge_contradiction_record(jcr_node["parameters"]["jsCode"], pkgosw_block)
    cer_node["parameters"]["jsCode"] = cer_new
    jcr_node["parameters"]["jsCode"] = jcr_new

    if os.path.exists(BUG45137_CAND):
        ref45137 = load_json(BUG45137_CAND)
        ref_by = {n["name"]: n for n in ref45137["nodes"]}
        assert cer_new == ref_by["Close Enforcer Record"]["parameters"]["jsCode"], "CER mismatch vs graded rev43_bug45137_3!"
        assert jcr_new == ref_by["Judge Contradiction Record"]["parameters"]["jsCode"], "JCR mismatch vs graded rev43_bug45137_3!"

    write_json_lf(CAND_FINAL, core_wf)

    # Generate clean combined report
    core_rep["bundled_orthogonal_packages"] = {
        "rev43_bug45137_3": {
            "nodes": ["Close Enforcer Record", "Judge Contradiction Record"],
            "verified_byte_identical_to_graded": os.path.exists(BUG45137_CAND),
        }
    }
    write_json_lf(CAND_REPORT, core_rep)

    # 3. Hygiene, Node Count, Connections, CRLF, Dash, and Ruling 383 checks
    cand = load_json(CAND_FINAL)
    assert len(cand["nodes"]) == len(base["nodes"]) == 508
    assert [n["name"] for n in cand["nodes"]] == [n["name"] for n in base["nodes"]]
    assert cand["connections"] == base["connections"], "Workflow connections must be 100% untouched!"

    cand_by_name = {n["name"]: n for n in cand["nodes"]}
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

    # Verify Ruling 383 on added prompt/guard substrings in Init with Guards, D2 Build, D3 Build
    check_ruling_383(
        "Do not project a lexical sense onto a verse addressee outside the served rows. "
        "When citing a parallel witness, account for every clause in that verse. "
        "Do not rest a clause carrying one preposition (\"of\") on a parallel verse carrying a different preposition (\"with\").",
        "Init with Guards __ORACLE_R41 (WALL-14329 6b)",
    )
    check_ruling_383(
        "ROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; "
        "[DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. "
        "You are the defender: your own round 1 is [CR1], and this round is [CR2].",
        "D2 Build ROUND LABELS (BUG-45417-4)",
    )
    check_ruling_383(
        "ROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; "
        "[DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. "
        "You are the defender: your own rounds 1 and 2 are [CR1] and [CR2], this round is [CR3], "
        "and the challenger's rounds 1 and 2 are [DR1] and [DR2].",
        "D3 Build ROUND LABELS (BUG-45417-4)",
    )

    # 4. Run unpack_lib V1..V5 on Main candidate AND Child snapshot against Candidate Main
    unpack_main = json.loads(run_cmd([
        "node", os.path.join("tools", "unpack_lib.js"),
        CAND_FINAL, UNPACK_MAIN_DIR,
    ]))
    assert unpack_main.get("ok") is True and all(unpack_main["checks"].values()), f"Main unpack V1..V5 failed: {unpack_main}"
    assert unpack_main.get("failures") == [], f"Main unpack failures: {unpack_main.get('failures')}"

    unpack_child = json.loads(run_cmd([
        "node", os.path.join("tools", "unpack_lib.js"),
        CHILD_SNAP, UNPACK_CHILD_DIR, "--lib", CAND_FINAL,
    ]))
    assert unpack_child.get("ok") is True and all(unpack_child["checks"].values()), f"Child unpack V1..V5 failed: {unpack_child}"
    assert unpack_child.get("failures") == [], f"Child unpack failures: {unpack_child.get('failures')}"

    # 5. Generate revert / forward ops + per-package revert files via tools/make_revert.js
    rev_all_path = os.path.join(OUT_DIR, "revert_rev44_bugfixes.json")
    ops_all_path = os.path.join(OUT_DIR, "ops_rev44_bugfixes.json")
    rev_core_path = os.path.join(OUT_DIR, "revert_pkg_rev44_core.json")
    rev_45137_path = os.path.join(OUT_DIR, "revert_pkg_rev43_bug45137_3.json")

    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV44-BUGFIXES-REVERT-ALL", "--base", BASE_MAIN, "--cand", CAND_FINAL, "--out", rev_all_path])
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV44-BUGFIXES-FORWARD-OPS", "--base", CAND_FINAL, "--cand", BASE_MAIN, "--out", ops_all_path])
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV44-CORE-REVERT", "--base", BASE_MAIN, "--cand", CAND_CORE, "--out", rev_core_path])
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV43-BUG45137-3-REVERT", "--base", CAND_CORE, "--cand", CAND_FINAL, "--out", rev_45137_path])

    # Remove temp core workflow
    if os.path.exists(CAND_CORE):
        os.remove(CAND_CORE)

    # Verify round-trip identity of ops & reverts using canonical MD5
    base_canon, _ = mod45137.full_params_canon_md5(BASE_MAIN)
    cand_canon, _ = mod45137.full_params_canon_md5(CAND_FINAL)

    tmp_rt = os.path.join(OUT_DIR, "_tmp_rt.json")
    rev_doc = load_json(rev_all_path)
    fwd_doc = load_json(ops_all_path)

    write_json_lf(tmp_rt, apply_revert_nodes(cand, rev_doc))
    rt_base_canon, _ = mod45137.full_params_canon_md5(tmp_rt)
    assert rt_base_canon == base_canon, "Revert round-trip failed to match BASE full_params_canon_md5!"

    write_json_lf(tmp_rt, apply_revert_nodes(base, fwd_doc))
    rt_cand_canon, _ = mod45137.full_params_canon_md5(tmp_rt)
    assert rt_cand_canon == cand_canon, "Forward ops round-trip failed to match CAND full_params_canon_md5!"
    os.remove(tmp_rt)

    # Compute official verify_canon_md5.py output
    def parse_canon(path: str) -> dict:
        s = run_cmd([sys.executable, os.path.join("tools", "verify_canon_md5.py"), path])
        m = re.search(r"canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)", s)
        assert m, f"Unexpected verify_canon_md5 output: {s}"
        return {"canon_md5": m.group(1), "canon_bytes": int(m.group(2))}

    canon_base_out = parse_canon(BASE_MAIN)
    canon_cand_out = parse_canon(CAND_FINAL)
    canon_child_out = parse_canon(CHILD_SNAP)

    # Compare LIB lines changed
    base_lines = json.loads(open(os.path.join(SCRATCH_DIR, "rev43_unpacked", "library", "lines.json"), encoding="utf-8").read())
    cand_lines = json.loads(open(os.path.join(UNPACK_MAIN_DIR, "library", "lines.json"), encoding="utf-8").read())
    assert len(base_lines) == len(cand_lines) == 3953
    lib_lines_changed = [i for i in range(len(base_lines)) if base_lines[i] != cand_lines[i]]
    assert lib_lines_changed == [1366, 1477, 1562], f"Unexpected LIB lines changed: {lib_lines_changed}"

    manifest = {
        "package": "REV44-BUGFIXES-OFFLINE-CANDIDATE",
        "strictly_offline": True,
        "base": {
            "path": "live_snapshots/wf_main_rev43_readback.json",
            "workflow_id": base.get("id"),
            "workflow_name": base.get("name"),
            "versionId": base.get("versionId"),
            "nodes_count": len(base["nodes"]),
            "lib_lines": 3953,
            "lib_sha16": "352802114373d50e",
            "map_sha16_engine": "791dd9928264404e",
            "canon_md5": canon_base_out["canon_md5"],
            "canon_bytes": canon_base_out["canon_bytes"],
            "full_params_canon_md5": base_canon,
        },
        "candidate": {
            "path": "candidate/rev44_bugfixes/wf_main_rev44_bugfixes.json",
            "sha256": sha256_file(CAND_FINAL),
            "bytes": os.path.getsize(CAND_FINAL),
            "nodes_count": len(cand["nodes"]),
            "connections_untouched": True,
            "lib_lines": unpack_main["lib_lines"],
            "lib_sha16": unpack_main["lib_sha16"],
            "map_sha16_engine": unpack_main["map_sha16_engine"],
            "map_sha16_all": unpack_main["map_sha16_all"],
            "canon_md5": canon_cand_out["canon_md5"],
            "canon_bytes": canon_cand_out["canon_bytes"],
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
            "canon_md5": canon_child_out["canon_md5"],
            "unpack_against_cand_main": unpack_child["checks"],
        },
        "ops_and_reverts": {
            "ops_all": {
                "path": "candidate/rev44_bugfixes/ops_rev44_bugfixes.json",
                "sha256": sha256_file(ops_all_path),
                "nodes_count": len(fwd_doc["main"]["nodes"]),
                "roundtrip_cand_canon_match": True,
            },
            "revert_all": {
                "path": "candidate/rev44_bugfixes/revert_rev44_bugfixes.json",
                "sha256": sha256_file(rev_all_path),
                "nodes_count": len(rev_doc["main"]["nodes"]),
                "roundtrip_base_canon_match": True,
            },
            "revert_pkg_rev44_core": {
                "path": "candidate/rev44_bugfixes/revert_pkg_rev44_core.json",
                "sha256": sha256_file(rev_core_path),
                "nodes_count": len(load_json(rev_core_path)["main"]["nodes"]),
            },
            "revert_pkg_rev43_bug45137_3": {
                "path": "candidate/rev44_bugfixes/revert_pkg_rev43_bug45137_3.json",
                "sha256": sha256_file(rev_45137_path),
                "nodes_count": len(load_json(rev_45137_path)["main"]["nodes"]),
            },
        },
        "runtime_trims_included": False,
        "bug45417_5_panel_cure_wiring": "Not modified in this cut; 508-node canvas has zero Merge nodes and three sequential Panel Cure/FUM loops; constraints documented in README.md.",
    }
    write_json_lf(os.path.join(OUT_DIR, "manifest.json"), manifest)

    print(json.dumps({
        "ok": True,
        "lib_lines_changed": lib_lines_changed,
        "nodes_changed_count": len(changed_nodes),
        "nodes_changed": changed_nodes,
        "cand_canon_md5": canon_cand_out["canon_md5"],
        "cand_full_params_canon_md5": cand_canon,
        "cand_lib_sha16": unpack_main["lib_sha16"],
        "main_V1_V5": unpack_main["checks"],
        "child_V1_V5": unpack_child["checks"],
    }, indent=2))


if __name__ == "__main__":
    main()
