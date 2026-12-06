#!/usr/bin/env python3
"""
Deterministic Offline Builder for Revision 49 (REV49-1..REV49-7).

Bases:
  - Main:   live_snapshots/wf_main_rev48_1_readback.json
            (moMxiV4Irg1uRBZN, versionId 7056bdb0-1ad6-422b-b934-09745ce28ef5,
             508 nodes, 3,953 LIB lines, lib_sha16 742433acd88451fc)
  - Direct: live_snapshots/wf_direct_rev42_readback.json
            (4mskYC013vUJARaE, versionId cd797882-68ff-4e76-8a56-c6e300bb6724,
             16 nodes)
  - Child:  live_snapshots/wf_child_rev27_readback.json
            (MqQHRl7mQQ0z8QdT, versionId 5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8,
             0 edits required; verified V4b/V5 against candidate main Shared Library)

Outputs (all inside candidate/rev49_fixes/, strictly offline):
  - wf_main_rev49_fixes.json + wf_main_rev49_fixes.report.json
  - wf_direct_rev49_fixes.json
  - ops_rev49_fixes.json + revert_rev49_fixes.json
  - ops_direct_rev49.json + revert_direct_rev49.json
  - Atomic per-package revert manifests:
      revert_pkg1_kc.json
      revert_pkg2_transport.json
      revert_pkg3_l2c.json
      revert_pkg4_eans.json
      revert_pkg5_oracle_prompt.json
      revert_pkg6_ask517_rcd.json
  - manifest.json

Strictly offline: ZERO live n8n edits/publishes, ZERO Supabase writes,
ZERO git operations, ZERO live runs.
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

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev48_1_readback.json")
BASE_DIRECT = os.path.join(ROOT, "live_snapshots", "wf_direct_rev42_readback.json")
CHILD_SNAP = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")

PATCH_MAIN = os.path.join(OUT_DIR, "patch_rev49_fixes.json")
PATCH_DIRECT = os.path.join(OUT_DIR, "direct_patch_rev49.json")

CAND_MAIN = os.path.join(OUT_DIR, "wf_main_rev49_fixes.json")
CAND_MAIN_REPORT = os.path.join(OUT_DIR, "wf_main_rev49_fixes.report.json")
OPS_MAIN = os.path.join(OUT_DIR, "ops_rev49_fixes.json")
REVERT_MAIN = os.path.join(OUT_DIR, "revert_rev49_fixes.json")

CAND_DIRECT = os.path.join(OUT_DIR, "wf_direct_rev49_fixes.json")
OPS_DIRECT = os.path.join(OUT_DIR, "ops_direct_rev49.json")
REVERT_DIRECT = os.path.join(OUT_DIR, "revert_direct_rev49.json")

MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

EXPECTED_MAIN_NODES_CHANGED = [
    "Build Independent Verdict",
    "D4 Build",
    "Init with Guards",
    "Panel Build",
    "Shared Library",
]

ATOMIC_PACKAGES = [
    ("pkg1_kc", "REV49-1-KC-REVERT", "revert_pkg1_kc.json"),
    ("pkg2_transport", "REV49-2-TRANSPORT-REVERT", "revert_pkg2_transport.json"),
    ("pkg3_l2c", "REV49-3-L2C-REVERT", "revert_pkg3_l2c.json"),
    ("pkg4_eans", "REV49-4-EANS-REVERT", "revert_pkg4_eans.json"),
    ("pkg5_oracle_prompt", "REV49-5-ORACLE-PROMPT-REVERT", "revert_pkg5_oracle_prompt.json"),
    ("pkg6_ask517_rcd", "REV49-6-ASK517-RCD-REVERT", "revert_pkg6_ask517_rcd.json"),
]


def load_json(path: str):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json_lf(path: str, data, compact: bool = False) -> bytes:
    if compact:
        raw = (json.dumps(data, ensure_ascii=False) + "\n").encode("utf-8")
    else:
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
        (
            n["name"],
            n.get("type"),
            n.get("onError"),
            n.get("retryOnFail"),
            n.get("maxTries"),
            n.get("waitBetweenTries"),
            n.get("parameters", {}),
        )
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


def apply_direct_props(wf: dict, doc: dict, mode: str) -> dict:
    out = json.loads(json.dumps(wf))
    target_wf = out.get("workflow", out)
    by_name = {n["name"]: n for n in target_wf["nodes"]}
    for item in doc["direct"]["nodes"]:
        n = by_name[item["node"]]
        props = item["base_props"] if mode == "revert" else item["cand_props"]
        for k in ("retryOnFail", "maxTries", "waitBetweenTries"):
            if props.get(k) is None:
                n.pop(k, None)
            else:
                n[k] = props[k]
    return out


def parse_canon_tool(path: str) -> dict:
    s = run_cmd([sys.executable, os.path.join("tools", "verify_canon_md5.py"), path])
    m = re.search(r"canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)", s)
    assert m, f"Unexpected verify_canon_md5 output: {s}"
    return {"canon_md5": m.group(1), "canon_bytes": int(m.group(2))}


def ensure_lf(path: str) -> None:
    raw = open(path, "rb").read()
    if b"\r\n" in raw:
        open(path, "wb").write(raw.replace(b"\r\n", b"\n"))


def main() -> None:
    tmp_dir = tempfile.mkdtemp(prefix="rev49_fixes_")
    try:
        # 1. Validate base snapshots
        base_main = load_json(BASE_MAIN)
        base_wf = base_main.get("workflow", base_main)
        assert base_wf.get("id") == "moMxiV4Irg1uRBZN"
        assert base_wf.get("versionId") == "7056bdb0-1ad6-422b-b934-09745ce28ef5"
        assert len(base_wf["nodes"]) == 508

        base_direct = load_json(BASE_DIRECT)
        base_dwf = base_direct.get("workflow", base_direct)
        assert base_dwf.get("id") == "4mskYC013vUJARaE"
        assert base_dwf.get("versionId") == "cd797882-68ff-4e76-8a56-c6e300bb6724"
        assert len(base_dwf["nodes"]) == 16

        patch_main = load_json(PATCH_MAIN)
        assert patch_main["expect_base_versionId"] == base_wf["versionId"]
        patch_direct = load_json(PATCH_DIRECT)
        assert patch_direct["expect_base_versionId"] == base_dwf["versionId"]

        # 2. Repack main workflow candidate via tools/repack_lib.js
        repack_stdout = run_cmd([
            "node", os.path.join("tools", "repack_lib.js"),
            "--base", BASE_MAIN,
            "--patch", PATCH_MAIN,
            "--out", CAND_MAIN,
        ])
        repack_res = json.loads(repack_stdout)
        assert repack_res.get("ok") is True, f"repack_lib failed: {repack_stdout}"

        temp_unpack = os.path.join(OUT_DIR, "unpacked_wf_main_rev49_fixes")
        if os.path.isdir(temp_unpack):
            shutil.rmtree(temp_unpack)

        rep = load_json(CAND_MAIN_REPORT)
        rep["base"] = "live_snapshots/wf_main_rev48_1_readback.json"
        rep["patch"] = "candidate/rev49_fixes/patch_rev49_fixes.json"
        rep["out"] = "candidate/rev49_fixes/wf_main_rev49_fixes.json"
        write_json_lf(CAND_MAIN_REPORT, rep)
        ensure_lf(CAND_MAIN)

        # 3. Combined main forward ops & revert manifests
        run_cmd([
            "node", os.path.join("tools", "make_revert.js"),
            "--package", "REV49-FIXES-REVERT",
            "--base", BASE_MAIN,
            "--cand", CAND_MAIN,
            "--out", REVERT_MAIN,
        ])
        run_cmd([
            "node", os.path.join("tools", "make_revert.js"),
            "--package", "REV49-FIXES-FORWARD-OPS",
            "--base", CAND_MAIN,
            "--cand", BASE_MAIN,
            "--out", OPS_MAIN,
        ])
        for p in (REVERT_MAIN, OPS_MAIN):
            doc = load_json(p)
            doc["main"]["base_file"] = "live_snapshots/wf_main_rev48_1_readback.json" if p == REVERT_MAIN else "candidate/rev49_fixes/wf_main_rev49_fixes.json"
            doc["main"]["cand_file"] = "candidate/rev49_fixes/wf_main_rev49_fixes.json" if p == REVERT_MAIN else "live_snapshots/wf_main_rev48_1_readback.json"
            write_json_lf(p, doc)

        cand_main = load_json(CAND_MAIN)
        cand_wf = cand_main.get("workflow", cand_main)
        base_main_canon = canon_md5_info(base_main)
        cand_main_canon = canon_md5_info(cand_main)

        rev_main_doc = load_json(REVERT_MAIN)
        ops_main_doc = load_json(OPS_MAIN)
        assert canon_md5_info(apply_node_ops(cand_main, rev_main_doc)) == base_main_canon, "Combined main revert mismatch"
        assert canon_md5_info(apply_node_ops(base_main, ops_main_doc)) == cand_main_canon, "Combined main forward ops mismatch"

        # 4. Verify exact main changed nodes, connections untouched, zero added em/en dashes, zero reasoning/cache_control drift
        assert len(cand_wf["nodes"]) == len(base_wf["nodes"]) == 508
        assert [n["name"] for n in cand_wf["nodes"]] == [n["name"] for n in base_wf["nodes"]]
        assert cand_wf["connections"] == base_wf["connections"], "Main connections changed!"

        base_by_name = {n["name"]: n for n in base_wf["nodes"]}
        cand_by_name = {n["name"]: n for n in cand_wf["nodes"]}
        changed_main_nodes = []
        for nm, bn in base_by_name.items():
            cn = cand_by_name[nm]
            if cn != bn:
                changed_main_nodes.append(nm)
                cjs = (cn.get("parameters") or {}).get("jsCode", "")
                bjs = (bn.get("parameters") or {}).get("jsCode", "")
                assert "\r\n" not in cjs, f"CRLF in {nm}"
                assert cjs.count("\u2014") <= bjs.count("\u2014"), f"Added raw em-dash in {nm}"
                assert cjs.count("\u2013") <= bjs.count("\u2013"), f"Added raw en-dash in {nm}"
                assert cjs.count("reasoning") == bjs.count("reasoning"), f"04.0 reasoning delta in {nm}"
                assert cjs.count("cache_control") == bjs.count("cache_control"), f"cache_control delta in {nm}"

        assert sorted(changed_main_nodes) == EXPECTED_MAIN_NODES_CHANGED, (
            f"Unexpected changed main nodes: {sorted(changed_main_nodes)} != {EXPECTED_MAIN_NODES_CHANGED}"
        )

        # 5. Build & verify atomic per-package revert manifests (REV49-1..REV49-6)
        atomic_reverts = {}
        for pkg_key, pkg_label, rev_filename in ATOMIC_PACKAGES:
            pkg_ops = [o for o in patch_main["ops"] if o.get("pkg") == pkg_key]
            assert pkg_ops, f"No ops found for {pkg_key}"
            sub_patch_path = os.path.join(tmp_dir, f"patch_{pkg_key}.json")
            sub_cand_path = os.path.join(tmp_dir, f"cand_{pkg_key}.json")
            sub_rev_path = os.path.join(OUT_DIR, rev_filename)

            sub_patch = {
                "package": pkg_label,
                "expect_base_versionId": base_wf["versionId"],
                "expect_lib_sha16": patch_main["expect_lib_sha16"],
                "ops": pkg_ops,
            }
            write_json_lf(sub_patch_path, sub_patch)
            sub_res = json.loads(run_cmd([
                "node", os.path.join("tools", "repack_lib.js"),
                "--base", BASE_MAIN,
                "--patch", sub_patch_path,
                "--out", sub_cand_path,
            ]))
            assert sub_res.get("ok") is True, f"Atomic repack failed for {pkg_key}: {sub_res}"

            run_cmd([
                "node", os.path.join("tools", "make_revert.js"),
                "--package", pkg_label,
                "--base", BASE_MAIN,
                "--cand", sub_cand_path,
                "--out", sub_rev_path,
            ])
            sub_rev_doc = load_json(sub_rev_path)
            sub_rev_doc["main"]["base_file"] = "live_snapshots/wf_main_rev48_1_readback.json"
            sub_rev_doc["main"]["cand_file"] = f"<isolated single-package build: {pkg_key}>"
            sub_rev_doc["atomic_ops"] = [o["id"] for o in pkg_ops]
            write_json_lf(sub_rev_path, sub_rev_doc)

            sub_cand_obj = load_json(sub_cand_path)
            assert canon_md5_info(apply_node_ops(sub_cand_obj, sub_rev_doc)) == base_main_canon, (
                f"Atomic revert round-trip failed for {pkg_key}"
            )
            atomic_reverts[pkg_key] = {
                "path": f"candidate/rev49_fixes/{rev_filename}",
                "sha256": sha256_file(sub_rev_path),
                "ops": [o["id"] for o in pkg_ops],
                "nodes": [n["node"] for n in sub_rev_doc["main"]["nodes"]],
                "lib_lines_changed": sub_res["lib_lines_changed"],
                "isolated_repack_ok": True,
                "roundtrip_base_canon_match": True,
            }

        # 6. Build Direct LLM Call candidate (REV49-2 retry hardening on all 9 Direct Call * HTTP nodes)
        cand_direct = json.loads(json.dumps(base_direct))
        cand_dwf = cand_direct.get("workflow", cand_direct)
        direct_by_name = {n["name"]: n for n in cand_dwf["nodes"]}
        base_d_by_name = {n["name"]: n for n in base_dwf["nodes"]}
        retry_cfg = patch_direct["retry_settings"]
        direct_node_records = []
        for nm in patch_direct["http_retry_nodes"]:
            n = direct_by_name[nm]
            bn = base_d_by_name[nm]
            assert n["type"] == "n8n-nodes-base.httpRequest"
            assert n.get("onError") == "continueRegularOutput"
            base_props = {k: bn.get(k) for k in ("retryOnFail", "maxTries", "waitBetweenTries")}
            for k, v in retry_cfg.items():
                n[k] = v
            cand_props = {k: n.get(k) for k in ("retryOnFail", "maxTries", "waitBetweenTries")}
            direct_node_records.append({
                "node": nm,
                "id": n["id"],
                "type": n["type"],
                "onError": n.get("onError"),
                "base_props": base_props,
                "cand_props": cand_props,
            })

        # Verify zero unintended drift on Direct LLM Call
        assert len(cand_dwf["nodes"]) == len(base_dwf["nodes"]) == 16
        assert cand_dwf["connections"] == base_dwf["connections"]
        for bn, cn in zip(base_dwf["nodes"], cand_dwf["nodes"]):
            assert bn["name"] == cn["name"]
            assert bn["parameters"] == cn["parameters"], f"Direct parameters drifted on {bn['name']}"
            assert bn.get("credentials") == cn.get("credentials"), f"Direct credentials drifted on {bn['name']}"
            assert bn.get("onError") == cn.get("onError"), f"Direct onError drifted on {bn['name']}"
            if bn["name"] not in patch_direct["http_retry_nodes"]:
                assert bn == cn, f"Unlisted Direct node changed: {bn['name']}"

        write_json_lf(CAND_DIRECT, cand_direct)
        direct_ops_doc = {
            "package": "REV49-DIRECT-LLM-FORWARD-OPS",
            "note": "Sets top-level retryOnFail=true, maxTries=3, waitBetweenTries=5000 on all 9 Direct Call * HTTP Request nodes of 4mskYC013vUJARaE. Zero changes to parameters, credentials, timeouts, Code nodes, or connections.",
            "direct": {
                "workflow": base_dwf["id"],
                "name": base_dwf["name"],
                "versionId": base_dwf["versionId"],
                "base_file": "live_snapshots/wf_direct_rev42_readback.json",
                "cand_file": "candidate/rev49_fixes/wf_direct_rev49_fixes.json",
                "nodes": direct_node_records,
            },
        }
        direct_rev_doc = {
            "package": "REV49-DIRECT-LLM-REVERT",
            "note": "Removes retryOnFail, maxTries, waitBetweenTries from all 9 Direct Call * HTTP Request nodes of 4mskYC013vUJARaE, restoring exact base Revision 42 JSON.",
            "direct": {
                "workflow": base_dwf["id"],
                "name": base_dwf["name"],
                "versionId": base_dwf["versionId"],
                "base_file": "live_snapshots/wf_direct_rev42_readback.json",
                "cand_file": "candidate/rev49_fixes/wf_direct_rev49_fixes.json",
                "nodes": direct_node_records,
            },
        }
        write_json_lf(OPS_DIRECT, direct_ops_doc)
        write_json_lf(REVERT_DIRECT, direct_rev_doc)

        base_direct_canon = canon_md5_info(base_direct)
        cand_direct_canon = canon_md5_info(cand_direct)
        assert apply_direct_props(cand_direct, direct_rev_doc, "revert") == base_direct, "Direct revert JSON mismatch!"
        assert apply_direct_props(base_direct, direct_ops_doc, "forward") == cand_direct, "Direct forward JSON mismatch!"
        assert canon_md5_info(apply_direct_props(cand_direct, direct_rev_doc, "revert")) == base_direct_canon
        assert canon_md5_info(apply_direct_props(base_direct, direct_ops_doc, "forward")) == cand_direct_canon

        # 7. Unpack V1..V5 on main + V4b/V5 on child against candidate main
        unpack_base = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), BASE_MAIN, os.path.join(tmp_dir, "ub")]))
        unpack_main = json.loads(run_cmd(["node", os.path.join("tools", "unpack_lib.js"), CAND_MAIN, os.path.join(tmp_dir, "um")]))
        assert unpack_main.get("ok") is True and all(unpack_main["checks"].values()) and not unpack_main.get("failures"), unpack_main
        assert unpack_main["lib_lines"] == unpack_base["lib_lines"] == 3953

        unpack_child = json.loads(run_cmd([
            "node", os.path.join("tools", "unpack_lib.js"), CHILD_SNAP, os.path.join(tmp_dir, "uc"), "--lib", CAND_MAIN,
        ]))
        assert unpack_child.get("ok") is True and all(unpack_child["checks"].values()) and not unpack_child.get("failures"), unpack_child

        canon_base_main = parse_canon_tool(BASE_MAIN)
        canon_cand_main = parse_canon_tool(CAND_MAIN)
        canon_base_direct = parse_canon_tool(BASE_DIRECT)
        canon_cand_direct = parse_canon_tool(CAND_DIRECT)
        canon_child = parse_canon_tool(CHILD_SNAP)

        # 8. Hygiene audit across authored files in candidate/rev49_fixes/
        skip_raw_dash_files = {
            "wf_main_rev49_fixes.json",
            "wf_direct_rev49_fixes.json",
            "ops_rev49_fixes.json",
            "revert_rev49_fixes.json",
            "manifest.json",
        } | {fn for _, _, fn in ATOMIC_PACKAGES}
        hygiene = {}
        for fn in sorted(os.listdir(OUT_DIR)):
            fp = os.path.join(OUT_DIR, fn)
            if not os.path.isfile(fp):
                continue
            raw = open(fp, "rb").read()
            assert b"\r\n" not in raw, f"CRLF detected in {fn}"
            if fn in skip_raw_dash_files:
                continue
            txt = raw.decode("utf-8")
            em = txt.count("\u2014")
            en = txt.count("\u2013")
            assert em == 0 and en == 0, f"Forbidden em/en dash in {fn}: em={em} en={en}"
            hygiene[fn] = {"bytes": len(raw), "crlf": 0, "em": em, "en": en, "sha256_16": sha256_file(fp)[:16]}

        # 9. Emit manifest.json
        manifest = {
            "package": "REV49-FIXES-CANDIDATE",
            "revision": "v1",
            "strictly_offline": True,
            "main": {
                "base": {
                    "path": "live_snapshots/wf_main_rev48_1_readback.json",
                    "workflow_id": base_wf["id"],
                    "workflow_name": base_wf["name"],
                    "versionId": base_wf["versionId"],
                    "nodes_count": len(base_wf["nodes"]),
                    "lib_lines": unpack_base["lib_lines"],
                    "lib_sha16": unpack_base["lib_sha16"],
                    "map_sha16_engine": unpack_base["map_sha16_engine"],
                    "canon_md5": canon_base_main["canon_md5"],
                    "canon_bytes": canon_base_main["canon_bytes"],
                    "full_params_canon_md5": base_main_canon["full_params_canon_md5"],
                },
                "candidate": {
                    "path": "candidate/rev49_fixes/wf_main_rev49_fixes.json",
                    "sha256": sha256_file(CAND_MAIN),
                    "bytes": os.path.getsize(CAND_MAIN),
                    "nodes_count": len(cand_wf["nodes"]),
                    "connections_untouched": True,
                    "lib_lines": unpack_main["lib_lines"],
                    "lib_sha16": unpack_main["lib_sha16"],
                    "map_sha16_engine": unpack_main["map_sha16_engine"],
                    "map_sha16_all": unpack_main["map_sha16_all"],
                    "canon_md5": canon_cand_main["canon_md5"],
                    "canon_bytes": canon_cand_main["canon_bytes"],
                    "full_params_canon_md5": cand_main_canon["full_params_canon_md5"],
                    "lib_lines_changed": [x["lib_index"] for x in rep["lib_lines_changed"]],
                    "map_sources_changed_count": len(rep["map_sources_changed"]),
                    "nodes_changed": sorted(changed_main_nodes),
                    "nodes_changed_count": len(changed_main_nodes),
                    "unpack_V1_V5": unpack_main["checks"],
                    "no_new_computed_dollar": rep["verify_no_new_computed_dollar"],
                    "rest_of_json_identical": rep["verify_rest_of_json_identical"],
                },
                "ops": {
                    "path": "candidate/rev49_fixes/ops_rev49_fixes.json",
                    "sha256": sha256_file(OPS_MAIN),
                    "nodes_count": len(ops_main_doc["main"]["nodes"]),
                    "roundtrip_cand_canon_match": True,
                },
                "revert": {
                    "path": "candidate/rev49_fixes/revert_rev49_fixes.json",
                    "sha256": sha256_file(REVERT_MAIN),
                    "nodes_count": len(rev_main_doc["main"]["nodes"]),
                    "roundtrip_base_canon_match": True,
                },
                "atomic_package_reverts": atomic_reverts,
            },
            "direct_llm_call": {
                "base": {
                    "path": "live_snapshots/wf_direct_rev42_readback.json",
                    "workflow_id": base_dwf["id"],
                    "workflow_name": base_dwf["name"],
                    "versionId": base_dwf["versionId"],
                    "nodes_count": len(base_dwf["nodes"]),
                    "canon_md5": canon_base_direct["canon_md5"],
                    "full_params_canon_md5": base_direct_canon["full_params_canon_md5"],
                },
                "candidate": {
                    "path": "candidate/rev49_fixes/wf_direct_rev49_fixes.json",
                    "sha256": sha256_file(CAND_DIRECT),
                    "bytes": os.path.getsize(CAND_DIRECT),
                    "nodes_count": len(cand_dwf["nodes"]),
                    "connections_untouched": True,
                    "parameters_and_credentials_untouched": True,
                    "retry_nodes_updated": patch_direct["http_retry_nodes"],
                    "retry_settings": retry_cfg,
                    "canon_md5": canon_cand_direct["canon_md5"],
                    "full_params_canon_md5": cand_direct_canon["full_params_canon_md5"],
                },
                "ops": {
                    "path": "candidate/rev49_fixes/ops_direct_rev49.json",
                    "sha256": sha256_file(OPS_DIRECT),
                    "roundtrip_cand_exact_match": True,
                },
                "revert": {
                    "path": "candidate/rev49_fixes/revert_direct_rev49.json",
                    "sha256": sha256_file(REVERT_DIRECT),
                    "roundtrip_base_exact_match": True,
                },
            },
            "child_workflow_checked": {
                "path": "live_snapshots/wf_child_rev27_readback.json",
                "workflow_id": "MqQHRl7mQQ0z8QdT",
                "versionId": "5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8",
                "edits_required": 0,
                "canon_md5": canon_child["canon_md5"],
                "unpack_against_cand_main": unpack_child["checks"],
            },
            "rev49_7_gemini_cache_audit": {
                "status": "AUDITED_AND_DEFERRED_PER_CONTINGENCY",
                "finding": "Prepare Direct Request (L204-221) and Alternate Build / Alternate Cure Build / Alt Send Back Build / Alt Gate Build already send byte-identical systemInstruction and contents prefixes across all multi-turn gemini-4-argon calls, yet Run 45685 (118k->152k->163k tokens) and Run 45763 (113k->138k tokens) both recorded cachedContentTokenCount=0. Enabling explicit Gemini /v1beta/cachedContents caching requires adding 3-4 new nodes (HTTP Request bound to httpHeaderAuth Gemini API Key 81PQ7Yd7S5c2ezLr, cross-execution cache store across stateless Direct LLM Call sub-workflow invocations, systemInstruction/prefix slicing on cache hit, and fail-open fallback on 4xx/5xx/TTL expiry). Per #1605 contingency guidance, Direct LLM Call stays strictly at 16 nodes with zero topology/connection changes in Rev 49.",
            },
            "hygiene": hygiene,
        }
        write_json_lf(MANIFEST_PATH, manifest)

        print(json.dumps({
            "ok": True,
            "main_nodes_changed": sorted(changed_main_nodes),
            "main_lib_lines_changed": [x["lib_index"] for x in rep["lib_lines_changed"]],
            "main_map_sources_changed": len(rep["map_sources_changed"]),
            "main_base_canon_md5": canon_base_main["canon_md5"],
            "main_cand_canon_md5": canon_cand_main["canon_md5"],
            "main_base_lib_sha16": unpack_base["lib_sha16"],
            "main_cand_lib_sha16": unpack_main["lib_sha16"],
            "main_V1_V5": unpack_main["checks"],
            "child_V4b_V5": unpack_child["checks"],
            "direct_base_full_md5": base_direct_canon["full_params_canon_md5"],
            "direct_cand_full_md5": cand_direct_canon["full_params_canon_md5"],
            "direct_retry_nodes": len(patch_direct["http_retry_nodes"]),
            "atomic_reverts_verified": list(atomic_reverts.keys()),
        }, indent=2))
    finally:
        if os.path.isdir(tmp_dir):
            shutil.rmtree(tmp_dir)


if __name__ == "__main__":
    main()
