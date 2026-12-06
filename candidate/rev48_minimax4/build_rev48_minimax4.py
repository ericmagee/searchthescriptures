#!/usr/bin/env python3
"""
Deterministic Offline Builder for REV48-MINIMAX4-DEBATER-CANDIDATE.

Applies a tiny 3-node offline patch on top of live Main Revision 48
(live_snapshots/wf_main_rev48_readback.json, versionId ee769935-71dc-4e63-92ba-65008be9bf88,
canon_md5 2f925f1b05fef7d5e31550dd5aa90aaa, 508 nodes, 3,953 LIB lines, 82 MAP entries):
  1. Init Seats:
     - L13 ENG: add minimax4:{fam:'openrouter',mc:'minimax4'}
     - L19: exempt minimax4 from BB-6997 MiniMax debater block while keeping legacy
       alt_minimax3/alt_minimax31 and generic minimax blocked (and deepseek blocked).
  2. Resolve Seats:
     - L16: exempt mc_seat==='minimax4' from BB-6997 debFam minimax block while still
       blocking any non-minimax4 seat of family minimax in model_config.
  3. Accept Build:
     - L6 ENG_SEAT: add minimax4:'minimax4'.

Zero changes to Shared Library, connections, Child workflow, sub-workflows, or OpenRouter cache_control.
Strictly offline: ZERO live n8n edits, ZERO Supabase writes, ZERO git ops, ZERO live runs.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev48_readback.json")
CHILD_SNAP = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")
PATCH_SPEC = os.path.join(OUT_DIR, "patch_rev48_minimax4.json")

CAND_FINAL = os.path.join(OUT_DIR, "wf_main_rev48_minimax4.json")
CAND_REPORT = os.path.join(OUT_DIR, "wf_main_rev48_minimax4.report.json")
OPS_FINAL = os.path.join(OUT_DIR, "ops_rev48_minimax4.json")
REVERT_FINAL = os.path.join(OUT_DIR, "revert_rev48_minimax4.json")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

EXPECTED_NODES_CHANGED = ["Accept Build", "Init Seats", "Resolve Seats"]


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
    raw_canon = json.dumps(
        {"nodes": nodes_js, "connections": wf.get("connections", {})},
        sort_keys=True,
        ensure_ascii=False,
    ).encode("utf-8")

    nodes_full = sorted([
        (n["name"], n.get("type"), n.get("parameters", {}))
        for n in wf.get("nodes", [])
    ])
    raw_full = json.dumps(
        {"nodes": nodes_full, "connections": wf.get("connections", {})},
        sort_keys=True,
        ensure_ascii=False,
    ).encode("utf-8")

    return {
        "canon_md5": hashlib.md5(raw_canon).hexdigest(),
        "canon_bytes": len(raw_canon),
        "full_params_canon_md5": hashlib.md5(raw_full).hexdigest(),
        "full_params_canon_bytes": len(raw_full),
    }


def apply_node_ops(wf: dict, doc: dict) -> dict:
    out = json.loads(json.dumps(wf))
    target_wf = out.get("workflow", out)
    by_name = {n["name"]: n for n in target_wf["nodes"]}
    for item in doc["main"]["nodes"]:
        n = by_name[item["node"]]
        n.setdefault("parameters", {})["jsCode"] = item["base_jsCode"]
    return out


def parse_canon_tool(path: str) -> dict:
    s = run_cmd([sys.executable, os.path.join("tools", "verify_canon_md5.py"), path])
    m = re.search(r"canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)", s)
    assert m, f"Unexpected verify_canon_md5 output: {s}"
    return {"canon_md5": m.group(1), "canon_bytes": int(m.group(2))}


def main() -> None:
    tmp_dir = tempfile.mkdtemp(prefix="rev48_minimax4_")
    try:
        base = load_json(BASE_MAIN)
        base_wf = base.get("workflow", base)
        assert base_wf.get("versionId") == "ee769935-71dc-4e63-92ba-65008be9bf88", (
            f"Unexpected base versionId: {base_wf.get('versionId')}"
        )
        assert len(base_wf["nodes"]) == 508, f"Expected 508 nodes, got {len(base_wf['nodes'])}"

        patch = load_json(PATCH_SPEC)
        assert patch.get("expect_base_versionId") == base_wf.get("versionId")

        repack_stdout = run_cmd([
            "node", os.path.join("tools", "repack_lib.js"),
            "--base", BASE_MAIN,
            "--patch", PATCH_SPEC,
            "--out", CAND_FINAL,
        ])
        repack_res = json.loads(repack_stdout)
        assert repack_res.get("ok") is True, f"repack_lib failed: {repack_stdout}"

        temp_unpack = os.path.join(OUT_DIR, "unpacked_wf_main_rev48_minimax4")
        if os.path.isdir(temp_unpack):
            shutil.rmtree(temp_unpack)

        rep = load_json(CAND_REPORT)
        rep["base"] = "live_snapshots/wf_main_rev48_readback.json"
        rep["patch"] = "candidate/rev48_minimax4/patch_rev48_minimax4.json"
        rep["out"] = "candidate/rev48_minimax4/wf_main_rev48_minimax4.json"
        write_json_lf(CAND_REPORT, rep)

        run_cmd([
            "node", os.path.join("tools", "make_revert.js"),
            "--package", "REV48-MINIMAX4-REVERT",
            "--base", BASE_MAIN,
            "--cand", CAND_FINAL,
            "--out", REVERT_FINAL,
        ])
        run_cmd([
            "node", os.path.join("tools", "make_revert.js"),
            "--package", "REV48-MINIMAX4-FORWARD-OPS",
            "--base", CAND_FINAL,
            "--cand", BASE_MAIN,
            "--out", OPS_FINAL,
        ])

        cand = load_json(CAND_FINAL)
        cand_wf = cand.get("workflow", cand)
        base_canon = canon_md5_info(base)
        cand_canon = canon_md5_info(cand)

        assert base_canon["canon_md5"] == "2f925f1b05fef7d5e31550dd5aa90aaa", base_canon

        rev_doc = load_json(REVERT_FINAL)
        ops_doc = load_json(OPS_FINAL)
        assert canon_md5_info(apply_node_ops(cand, rev_doc)) == base_canon, "Revert round-trip mismatch!"
        assert canon_md5_info(apply_node_ops(base, ops_doc)) == cand_canon, "Forward ops round-trip mismatch!"

        assert len(cand_wf["nodes"]) == len(base_wf["nodes"]) == 508
        assert [n["name"] for n in cand_wf["nodes"]] == [n["name"] for n in base_wf["nodes"]]
        assert cand_wf["connections"] == base_wf["connections"], "Connections must be 100% untouched!"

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
                assert cjs.count("reasoning") == bjs.count("reasoning"), f"04.0 reasoning delta in {nm}"
                assert cjs.count("cache_control") == bjs.count("cache_control"), f"cache_control delta in {nm}"

        assert sorted(changed_nodes) == EXPECTED_NODES_CHANGED, (
            f"Unexpected changed nodes: {sorted(changed_nodes)} != {EXPECTED_NODES_CHANGED}"
        )

        unpack_base_dir = os.path.join(tmp_dir, "unpack_base")
        unpack_main_dir = os.path.join(tmp_dir, "unpack_main")
        unpack_child_dir = os.path.join(tmp_dir, "unpack_child")

        unpack_base = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), BASE_MAIN, unpack_base_dir]))
        unpack_main = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), CAND_FINAL, unpack_main_dir]))
        assert unpack_main.get("ok") is True and all(unpack_main["checks"].values()) and not unpack_main.get("failures"), unpack_main
        assert unpack_main["lib_sha16"] == unpack_base["lib_sha16"] == "742433acd88451fc"
        assert unpack_main["map_sha16_engine"] == unpack_base["map_sha16_engine"]

        unpack_child = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), CHILD_SNAP, unpack_child_dir, "--lib", CAND_FINAL]))
        assert unpack_child.get("ok") is True and all(unpack_child["checks"].values()) and not unpack_child.get("failures"), unpack_child

        canon_base_out = parse_canon_tool(BASE_MAIN)
        canon_cand_out = parse_canon_tool(CAND_FINAL)
        canon_child_out = parse_canon_tool(CHILD_SNAP)

        hygiene = {}
        for fn in sorted(os.listdir(OUT_DIR)):
            fp = os.path.join(OUT_DIR, fn)
            if not os.path.isfile(fp) or fn in (
                "wf_main_rev48_minimax4.json",
                "ops_rev48_minimax4.json",
                "revert_rev48_minimax4.json",
                "manifest.json",
            ):
                continue
            raw = open(fp, "rb").read()
            txt = raw.decode("utf-8")
            assert b"\r\n" not in raw, f"CRLF in {fn}"
            em = txt.count("\u2014")
            en = txt.count("\u2013")
            assert em == 0 and en == 0, f"Forbidden em/en dash in {fn}: em={em} en={en}"
            hygiene[fn] = {"bytes": len(raw), "crlf": 0, "em": em, "en": en, "sha256_16": sha256_file(fp)[:16]}

        manifest = {
            "package": "REV48-MINIMAX4-DEBATER-CANDIDATE",
            "revision": "v1",
            "strictly_offline": True,
            "base": {
                "path": "live_snapshots/wf_main_rev48_readback.json",
                "workflow_id": base_wf.get("id"),
                "workflow_name": base_wf.get("name"),
                "versionId": base_wf.get("versionId"),
                "nodes_count": len(base_wf["nodes"]),
                "lib_lines": unpack_base["lib_lines"],
                "lib_sha16": unpack_base["lib_sha16"],
                "map_sha16_engine": unpack_base["map_sha16_engine"],
                "canon_md5": canon_base_out["canon_md5"],
                "canon_bytes": canon_base_out["canon_bytes"],
                "full_params_canon_md5": base_canon["full_params_canon_md5"],
            },
            "candidate": {
                "path": "candidate/rev48_minimax4/wf_main_rev48_minimax4.json",
                "sha256": sha256_file(CAND_FINAL),
                "bytes": os.path.getsize(CAND_FINAL),
                "nodes_count": len(cand_wf["nodes"]),
                "connections_untouched": True,
                "shared_library_untouched": True,
                "lib_lines": unpack_main["lib_lines"],
                "lib_sha16": unpack_main["lib_sha16"],
                "map_sha16_engine": unpack_main["map_sha16_engine"],
                "map_sha16_all": unpack_main["map_sha16_all"],
                "canon_md5": canon_cand_out["canon_md5"],
                "canon_bytes": canon_cand_out["canon_bytes"],
                "full_params_canon_md5": cand_canon["full_params_canon_md5"],
                "lib_lines_changed": [],
                "nodes_changed": sorted(changed_nodes),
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
                "ops": {
                    "path": "candidate/rev48_minimax4/ops_rev48_minimax4.json",
                    "sha256": sha256_file(OPS_FINAL),
                    "nodes_count": len(ops_doc["main"]["nodes"]),
                    "roundtrip_cand_canon_match": True,
                },
                "revert": {
                    "path": "candidate/rev48_minimax4/revert_rev48_minimax4.json",
                    "sha256": sha256_file(REVERT_FINAL),
                    "nodes_count": len(rev_doc["main"]["nodes"]),
                    "roundtrip_base_canon_match": True,
                },
            },
            "hygiene": hygiene,
        }
        write_json_lf(MANIFEST_PATH, manifest)

        print(json.dumps({
            "ok": True,
            "nodes_changed": sorted(changed_nodes),
            "lib_lines_changed": [],
            "base_canon_md5": canon_base_out["canon_md5"],
            "cand_canon_md5": canon_cand_out["canon_md5"],
            "cand_full_params_canon_md5": cand_canon["full_params_canon_md5"],
            "cand_lib_sha16": unpack_main["lib_sha16"],
            "cand_sha256": manifest["candidate"]["sha256"],
            "ops_sha256": manifest["ops_and_reverts"]["ops"]["sha256"],
            "revert_sha256": manifest["ops_and_reverts"]["revert"]["sha256"],
            "main_V1_V5": unpack_main["checks"],
            "child_V4b_V5": unpack_child["checks"],
        }, indent=2))
    finally:
        if os.path.isdir(tmp_dir):
            shutil.rmtree(tmp_dir)


if __name__ == "__main__":
    main()
