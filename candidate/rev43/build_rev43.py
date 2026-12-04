#!/usr/bin/env python3
"""
Deterministic Offline Builder for Revision 43 v3 (Path A, 7 packages, WALL-14289 Option B, candidate/rev43/).
Strictly offline: ZERO live n8n edits, ZERO Supabase writes, ZERO git pushes,
ZERO live debate runs (the_wall_manual v23 §7.1).

Stacks 7 packages cleanly onto live Rev 42 v3 Main (moMxiV4Irg1uRBZN, 34a54d7c)
and verifies Child Rev 27 (MqQHRl7mQQ0z8QdT, 5e17ecd9) compatibility & sync:
  1. bug45270_1       - Send Back Build 60-item cap priority sort
  2. bug45270_2       - LIB[3260] + standalone meta/ only cache_control addition
  3. bug45270_3       - pkgRCD LIB[1477] 6.4e-1b + 6.4e-6 keystone link ID sync
  4. bug45270_4       - L2C LIB[3574] & LIB[126] unified case-sensitive (**|#{1,4}) (MEANS|ANSWER)(:|--) + Build Save Body L150
  5. bug45270_5       - LIB[2788] pkgACX label + LIB[2946]/LIB[2508]/LIB[1831] E-GATE B7 multi-verse
  6. bug45270_6       - Citation Scan [L2] header skip carryover
  7. wall14265_4a_4d  - Init with Guards __ORACLE_R41 source/connective/bar/guard rules
Excluded (Path A per WALL-14278): bug45137_3 (Close Enforcer Record & Judge Contradiction Record remain byte-identical to Rev 42 34a54d7c).
"""
import copy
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

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev42_readback.json")
BASE_CHILD = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")

PATCH_PATH = os.path.join(OUT_DIR, "patch_rev43.json")
CAND_MAIN = os.path.join(OUT_DIR, "wf_main_rev43_candidate.json")
REPORT_MAIN = os.path.join(OUT_DIR, "wf_main_rev43_candidate.report.json")
CAND_CHILD = os.path.join(OUT_DIR, "wf_child_rev43_candidate.json")
OPS_MAIN = os.path.join(OUT_DIR, "ops_main_rev43.json")
REV_MAIN_ALL = os.path.join(OUT_DIR, "revert_main_rev43_all.json")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

sys.path.insert(0, os.path.join(ROOT, "tools"))
import verify_canon_md5 as vcm  # noqa: E402


def run(cmd, stdin_text=None):
    res = subprocess.run(cmd, cwd=ROOT, input=stdin_text, capture_output=True, text=True, encoding="utf-8")
    if res.returncode != 0:
        raise RuntimeError(
            f"Command failed ({res.returncode}): {' '.join(cmd)}\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}"
        )
    return res.stdout


def load_wf(path):
    raw = open(path, "rb").read()
    obj = json.loads(raw.decode("utf-8"))
    if isinstance(obj, dict) and "workflow" in obj:
        return obj, obj["workflow"], raw
    return None, obj, raw


def write_json_lf(path, obj, indent=2):
    txt = json.dumps(obj, indent=indent, ensure_ascii=False) + "\n"
    data = txt.encode("utf-8")
    assert b"\r" not in data, f"CRLF detected in {path}"
    open(path, "wb").write(data)
    return len(data), hashlib.sha256(data).hexdigest()


def full_params_canon_md5(wf):
    nodes = sorted(
        (
            {
                "id": n.get("id"),
                "name": n.get("name"),
                "type": n.get("type"),
                "typeVersion": n.get("typeVersion"),
                "parameters": n.get("parameters"),
            }
            for n in wf.get("nodes", [])
        ),
        key=lambda x: (str(x.get("name") or ""), str(x.get("id") or "")),
    )
    payload = {
        "name": wf.get("name"),
        "nodes": nodes,
        "connections": wf.get("connections"),
        "settings": wf.get("settings"),
    }
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def lint_wf(wf, base_wf):
    base_nodes = {n["name"]: n for n in base_wf["nodes"]}
    assert len(wf["nodes"]) == len(base_wf["nodes"]) == 508, f"Expected 508 nodes, got {len(wf['nodes'])}"
    assert wf["connections"] == base_wf["connections"], "Unexpected connection change in Main"
    for n in wf["nodes"]:
        nm = n["name"]
        js = (n.get("parameters") or {}).get("jsCode")
        if not isinstance(js, str):
            continue
        assert "\r\n" not in js, f"CRLF in {nm}"
        bjs = (base_nodes.get(nm, {}).get("parameters") or {}).get("jsCode")
        assert isinstance(bjs, str), f"Missing base jsCode for {nm}"
        assert js.count("\u2014") <= bjs.count("\u2014"), f"Added U+2014 in {nm}"
        assert js.count("\u2013") <= bjs.count("\u2013"), f"Added U+2013 in {nm}"
    # Ruling 383 check on newly appended text inside Init with Guards
    ig_op = [op for op in json.load(open(PATCH_PATH, encoding="utf-8"))["ops"] if op["id"] == "wall14265_4a_4d_oracle_r41"][0]
    added_prompt = ig_op["replace"].split("name both whenever granting a sense of either.")[1]
    forbidden = r"\b(?:mary|joseph|david|jechonias|coniah|zerubbabel|jesus|christ|virgin|signet|matthew|luke|isaiah|jeremiah|haggai|acts|romans|hebrews|galatians|exodus|genesis|psalms|corinthians)\b"
    hits = re.findall(forbidden, added_prompt, re.IGNORECASE)
    assert not hits, f"Ruling 383 violation in WALL-14265 4a-4d prompt addition: {hits}"


def apply_ops_and_check_md5(source_wf, ops_payload, target_wf, label):
    test_wf = copy.deepcopy(source_wf)
    by_id = {n["id"]: n for n in test_wf["nodes"]}
    for op in ops_payload["operations"]:
        assert op["type"] == "updateNode", f"Unexpected op type {op['type']}"
        assert op["nodeId"] in by_id, f"Missing node {op['nodeId']} ({op['nodeName']})"
        by_id[op["nodeId"]]["parameters"]["jsCode"] = op["updates"]["parameters"]["jsCode"]
    target_fm, _ = full_params_canon_md5(target_wf)
    test_fm, _ = full_params_canon_md5(test_wf)
    assert test_fm == target_fm, f"{label}: full_params_canon_md5 mismatch ({test_fm} != {target_fm})"
    with tempfile.TemporaryDirectory() as tmpd:
        p1 = os.path.join(tmpd, "a.json")
        p2 = os.path.join(tmpd, "b.json")
        write_json_lf(p1, test_wf)
        write_json_lf(p2, target_wf)
        assert vcm.canon_md5(p1) == vcm.canon_md5(p2), f"{label}: canon_md5 mismatch"


def apply_revert_file_and_check_md5(cand_wf, rev_obj, expected_wf, label):
    test_wf = copy.deepcopy(cand_wf)
    by_id = {n["id"]: n for n in test_wf["nodes"]}
    for rn in rev_obj["main"]["nodes"]:
        assert rn["id"] in by_id, f"{label}: missing node id {rn['id']}"
        by_id[rn["id"]]["parameters"]["jsCode"] = rn["base_jsCode"]
    target_fm, _ = full_params_canon_md5(expected_wf)
    test_fm, _ = full_params_canon_md5(test_wf)
    assert test_fm == target_fm, f"{label}: revert full_params_canon_md5 mismatch ({test_fm} != {target_fm})"
    with tempfile.TemporaryDirectory() as tmpd:
        p1 = os.path.join(tmpd, "rev.json")
        p2 = os.path.join(tmpd, "exp.json")
        write_json_lf(p1, test_wf)
        write_json_lf(p2, expected_wf)
        assert vcm.canon_md5(p1) == vcm.canon_md5(p2), f"{label}: revert canon_md5 mismatch"


def main():
    patch_obj = json.load(open(PATCH_PATH, encoding="utf-8"))
    raw_patch = json.dumps(patch_obj, ensure_ascii=False)
    assert "\u2014" not in raw_patch and "\u2013" not in raw_patch, "Em/En dash found in patch_rev43.json"

    wrapper_m, base_main_wf, _ = load_wf(BASE_MAIN)
    assert wrapper_m is None
    wrapper_c, base_child_wf, _ = load_wf(BASE_CHILD)
    assert wrapper_c is None

    # 1. Run repack_lib.js on Main
    tmp_repack = os.path.join(OUT_DIR, "_tmp_repack_main.json")
    try:
        rep_out = run(["node", "tools/repack_lib.js", "--base", BASE_MAIN, "--patch", PATCH_PATH, "--out", tmp_repack])
        rep_summary = json.loads(rep_out)
        assert rep_summary["ok"] is True, f"repack_lib failed: {rep_out}"
        tmp_rep_report = os.path.join(OUT_DIR, "_tmp_repack_main.report.json")
        rep_full = json.load(open(tmp_rep_report, encoding="utf-8"))
        shutil.rmtree(os.path.join(OUT_DIR, "unpacked__tmp_repack_main"), ignore_errors=True)
        cand_main_wf = json.loads(open(tmp_repack, encoding="utf-8").read())
        lint_wf(cand_main_wf, base_main_wf)
    finally:
        for f in [tmp_repack, os.path.join(OUT_DIR, "_tmp_repack_main.report.json")]:
            if os.path.exists(f):
                os.remove(f)

    # Verify Close Enforcer Record + Judge Contradiction Record remain byte-identical to Rev 42 34a54d7c (bug45137_3 excluded)
    base_by_name = {n["name"]: n["parameters"]["jsCode"] for n in base_main_wf["nodes"] if isinstance((n.get("parameters") or {}).get("jsCode"), str)}
    cand_by_name = {n["name"]: n for n in cand_main_wf["nodes"]}
    for nm in ["Close Enforcer Record", "Judge Contradiction Record"]:
        assert cand_by_name[nm]["parameters"]["jsCode"] == base_by_name[nm], f"{nm} must equal Rev 42 base when bug45137_3 is cut!"

    cand_bytes_len, cand_sha256 = write_json_lf(CAND_MAIN, cand_main_wf, indent=2)
    cand_child_bytes_len, cand_child_sha256 = write_json_lf(CAND_CHILD, base_child_wf, indent=2)

    # 2. Run full unpack_lib.js checks on Main candidate and Child against Main candidate LIB
    unpack_tmp = tempfile.mkdtemp(prefix="rev43_unpack_")
    child_unpack_tmp = tempfile.mkdtemp(prefix="rev43_child_unpack_")
    try:
        run(["node", "tools/unpack_lib.js", CAND_MAIN, unpack_tmp])
        unpack_rep = json.load(open(os.path.join(unpack_tmp, "unpack_report.json"), encoding="utf-8"))
        assert unpack_rep["ok"] is True, f"Main unpack_lib failed: {unpack_rep['failures']}"
        assert unpack_rep["lib_lines"] == 3953, f"Unexpected LIB line count: {unpack_rep['lib_lines']}"

        run(["node", "tools/unpack_lib.js", CAND_CHILD, child_unpack_tmp, "--lib", CAND_MAIN])
        child_unpack_rep = json.load(open(os.path.join(child_unpack_tmp, "unpack_report.json"), encoding="utf-8"))
        assert child_unpack_rep["ok"] is True, f"Child unpack_lib failed: {child_unpack_rep['failures']}"
    finally:
        shutil.rmtree(unpack_tmp, ignore_errors=True)
        shutil.rmtree(child_unpack_tmp, ignore_errors=True)

    # 2b. Verify bug45270_4 Condition 7a & 7b empirically across Run 45270 and Run 45137
    l2_audit_js = r"""
const fs = require('fs');
const C = require('./tools/libcore');
const baseWf = JSON.parse(fs.readFileSync('live_snapshots/wf_main_rev42_readback.json', 'utf8'));
const candWf = JSON.parse(fs.readFileSync('candidate/rev43/wf_main_rev43_candidate.json', 'utf8'));
const bp = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const cp = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const REFP = new Function(C.rebuild(cp.lines, cp.map['REFP']) + '\nreturn REFP;')();
const mk = (lines, key) => new Function('$', '__RF', "const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n" + C.rebuild(lines, cp.map[key]) + '\nreturn L2C;')(() => ({ all: () => [] }), () => REFP);
const owLex = JSON.parse(fs.readFileSync('candidate/rev43/fixtures/run_45270/ow_lex_live.json', 'utf8'));
const chk = mk(cp.lines, 'L2C Extract');
const kjvSet = { 'Luke 1:35': 'therefore', 'Matthew 1:16': 'begat' };
const applyKjvEng = t => (t.round === 'DR1' && t.status === 'NOT COUNTED' && t.words.length === 1 && !t.words[0].ok && t.verses.some(v => kjvSet[v] === String(t.words[0].w).toLowerCase())) ? { ...t, status: 'COUNTED' } : t;
const runRounds = dir => [
  ['DEFENDER','CR1','C1_claude_r1.txt'],['CHALLENGER','DR1','D1_engine_r1.txt'],
  ['DEFENDER','CR2','C2_claude_r2.txt'],['CHALLENGER','DR2','D2_engine_r2.txt'],
  ['DEFENDER','CR3','D3_engine_r3.txt'],['CHALLENGER','DR3','C3_challenger_r3.txt'],
  ['DEFENDER','CR4','D4_defender_r4.txt'],['CHALLENGER','DR4','C4_challenger_r4.txt'],
].map(([s,r,f]) => [s, r, fs.readFileSync('candidate/rev43/fixtures/' + dir + '/' + f, 'utf8').replace(/\r\n/g, '\n')]);
function evalDir(dir, withEng) {
  const rds = runRounds(dir);
  const sB = mk(bp.lines, 'L2C Citation Scan'), sC = mk(cp.lines, 'L2C Citation Scan');
  let tB = chk.check(sB.tags(rds), owLex.original_words, owLex.lexicon_words, undefined, null);
  let tC = chk.check(sC.tags(rds), owLex.original_words, owLex.lexicon_words, undefined, null);
  if (withEng) { tB = tB.map(applyKjvEng); tC = tC.map(applyKjvEng); }
  const per = {};
  for (const [, rd] of rds) {
    const rb = tB.filter(x => x.round === rd), rc = tC.filter(x => x.round === rd);
    const nb = rb.filter(x => x.status !== 'IGNORED'), nc = rc.filter(x => x.status !== 'IGNORED');
    per[rd] = {
      raw_tags: rb.length, checked_tags: nb.length,
      bound_changed: rb.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(rc[i].verses)).length,
      not_counted_before: nb.filter(x => x.status === 'NOT COUNTED').length,
      not_counted_after: nc.filter(x => x.status === 'NOT COUNTED').length,
    };
  }
  const tot = Object.values(per).reduce((a, x) => ({
    raw_tags: a.raw_tags + x.raw_tags, checked_tags: a.checked_tags + x.checked_tags,
    bound_changed: a.bound_changed + x.bound_changed,
    not_counted_before: a.not_counted_before + x.not_counted_before,
    not_counted_after: a.not_counted_after + x.not_counted_after,
  }), { raw_tags: 0, checked_tags: 0, bound_changed: 0, not_counted_before: 0, not_counted_after: 0 });
  return { per_round: per, total: tot };
}
function evalBoundOnly(rds) {
  const sB = mk(bp.lines, 'L2C Citation Scan'), sC = mk(cp.lines, 'L2C Citation Scan');
  const eB = mk(bp.lines, 'L2C Extract'), eC = mk(cp.lines, 'L2C Extract');
  const sb = sB.tags(rds), sc = sC.tags(rds), eb = eB.tags(rds), ec = eC.tags(rds);
  return {
    total_tags: sb.length,
    bound_changed_scan: sb.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(sc[i].verses)).length,
    bound_changed_extract: eb.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(ec[i].verses)).length,
    scan_vs_extract_split_after: sc.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(ec[i].verses)).length,
  };
}
const r44708 = [
  ['DEFENDER','CR1','01_claude_r1.md'],['CHALLENGER','DR1','02_engine_r1.md'],
  ['DEFENDER','CR2','03_claude_r2.md'],['CHALLENGER','DR2','04_engine_r2.md'],
  ['DEFENDER','CR3','05_engine_r3.md'],['CHALLENGER','DR3','06_challenger_r3.md'],
  ['DEFENDER','CR4','07_defender_r4.md'],['CHALLENGER','DR4','08_challenger_r4.md'],
].map(([s,r,f]) => [s, r, fs.readFileSync('inputs/run_44708/' + f, 'utf8').replace(/\r\n/g, '\n')]);
const r45081 = [
  ['DEFENDER','CR1','def_r1_grok.txt'],['CHALLENGER','DR1','chal_r1_spark.txt'],
  ['DEFENDER','CR2','def_r2_grok.txt'],['CHALLENGER','DR2','chal_r2_spark.txt'],
  ['DEFENDER','CR3','def_r3_grok.txt'],['CHALLENGER','DR3','chal_r3_spark.txt'],
  ['DEFENDER','CR4','def_r4_grok.txt'],['CHALLENGER','DR4','chal_r4_spark.txt'],
].map(([s,r,f]) => [s, r, fs.readFileSync('inputs/run_45081/' + f, 'utf8').replace(/\r\n/g, '\n')]);
console.log(JSON.stringify({
  heading_mode: 'WALL-14289 Option B: BOTH LIB[3574] and LIB[126] use identical case-sensitive /^[ \\t>_-]*(?:\\*\\*\\s*|#{1,4}\\s*)(?:MEANS|ANSWER)\\s*(?::|--)/ alongside existing /i LINK/numbered-item branch (0 split across all 4 runs; 0 changed tags on 44708, 45081, 45137; 59 bound_changed and NOT COUNTED 18->14 on 45270)',
  run_45270_with_l2EnglishPass: evalDir('run_45270', true),
  run_45270_raw_l2c_check: evalDir('run_45270', false),
  run_45137: evalDir('run_45137', false),
  run_44708: evalBoundOnly(r44708),
  run_45081: evalBoundOnly(r45081),
}));
"""
    l2_audit_res = json.loads(run(["node", "-"], stdin_text=l2_audit_js))

    # 3. Build Main forward ops + combined ASK 445 revert & verify exact roundtrip
    changed_nodes = [
        n["name"]
        for n in base_main_wf["nodes"]
        if (n.get("parameters") or {}).get("jsCode") != (cand_by_name[n["name"]].get("parameters") or {}).get("jsCode")
    ]
    fwd_ops = {
        "workflowId": base_main_wf["id"],
        "workflowName": base_main_wf["name"],
        "package": "REV43-OFFLINE-CANDIDATE",
        "base_version_id": base_main_wf["versionId"],
        "operations": [
            {
                "type": "updateNode",
                "nodeId": cand_by_name[nm]["id"],
                "nodeName": nm,
                "updates": {"parameters": {"jsCode": cand_by_name[nm]["parameters"]["jsCode"]}},
            }
            for nm in changed_nodes
        ],
    }
    ops_bytes_len, ops_sha256 = write_json_lf(OPS_MAIN, fwd_ops, indent=2)
    apply_ops_and_check_md5(base_main_wf, fwd_ops, cand_main_wf, "OPS-REV43-APPLY")

    run([
        "node", "tools/make_revert.js",
        "--package", "REVERT-REV43-ALL",
        "--base", BASE_MAIN,
        "--cand", CAND_MAIN,
        "--out", REV_MAIN_ALL,
    ])
    rev_all_obj = json.load(open(REV_MAIN_ALL, encoding="utf-8"))
    apply_revert_file_and_check_md5(cand_main_wf, rev_all_obj, base_main_wf, "REVERT-REV43-ALL")

    # Clean stale revert_pkg_bug45137_3.json if present from v1
    stale_pkg1 = os.path.join(OUT_DIR, "revert_pkg_bug45137_3.json")
    if os.path.exists(stale_pkg1):
        os.remove(stale_pkg1)

    # 4. Build and verify per-package ASK 445 revert files for all 7 packages
    pkg_reverts = {}
    tmp_dir = tempfile.mkdtemp(prefix="rev43_pkg_")
    try:
        for pkg in patch_obj["packages"]:
            pid = pkg["id"]
            sub_ops = [op for op in patch_obj["ops"] if not op["id"].startswith(pid + "_")]
            assert len(sub_ops) < len(patch_obj["ops"]), f"No ops matched package {pid}"
            sp_path = os.path.join(tmp_dir, f"patch_minus_{pid}.json")
            wf_minus_path = os.path.join(tmp_dir, f"wf_minus_{pid}.json")
            write_json_lf(sp_path, {**patch_obj, "name": f"REV43-MINUS-{pid.upper()}", "ops": sub_ops}, indent=2)
            out_m = json.loads(run(["node", "tools/repack_lib.js", "--base", BASE_MAIN, "--patch", sp_path, "--out", wf_minus_path]))
            assert out_m["ok"] is True, f"repack minus {pid} failed"
            shutil.rmtree(os.path.join(tmp_dir, f"unpacked_wf_minus_{pid}"), ignore_errors=True)
            minus_wf = json.loads(open(wf_minus_path, encoding="utf-8").read())

            rev_pkg_path = os.path.join(OUT_DIR, f"revert_pkg_{pid}.json")
            run([
                "node", "tools/make_revert.js",
                "--package", f"REVERT-{pid.upper()}-FROM-REV43",
                "--base", wf_minus_path,
                "--cand", CAND_MAIN,
                "--out", rev_pkg_path,
            ])
            rj = json.load(open(rev_pkg_path, encoding="utf-8"))
            apply_revert_file_and_check_md5(cand_main_wf, rj, minus_wf, f"REVERT-{pid.upper()}")
            pkg_reverts[pid] = {
                "label": pkg["label"],
                "file": f"candidate/rev43/revert_pkg_{pid}.json",
                "bytes": os.path.getsize(rev_pkg_path),
                "sha256": hashlib.sha256(open(rev_pkg_path, "rb").read()).hexdigest(),
                "nodes_reverted": [x["node"] for x in rj["main"]["nodes"]],
                "revert_roundtrip_exact": True,
            }
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    # 5. Canonical MD5s via verify_canon_md5.py
    base_cmd5, base_cbytes = vcm.canon_md5(BASE_MAIN)
    cand_cmd5, cand_cbytes = vcm.canon_md5(CAND_MAIN)
    base_fm, base_fbytes = full_params_canon_md5(base_main_wf)
    cand_fm, cand_fbytes = full_params_canon_md5(cand_main_wf)
    child_base_cmd5, child_base_cbytes = vcm.canon_md5(BASE_CHILD)
    child_cand_cmd5, child_cand_cbytes = vcm.canon_md5(CAND_CHILD)
    assert child_base_cmd5 == child_cand_cmd5

    write_json_lf(REPORT_MAIN, rep_full, indent=1)

    manifest = {
        "package": "REV43-OFFLINE-CANDIDATE",
        "strictly_offline": True,
        "child_workflow_checked": {
            "base_path": os.path.relpath(BASE_CHILD, ROOT).replace("\\", "/"),
            "candidate_path": os.path.relpath(CAND_CHILD, ROOT).replace("\\", "/"),
            "workflow_id": base_child_wf["id"],
            "base_versionId": base_child_wf["versionId"],
            "nodes_count": len(base_child_wf["nodes"]),
            "edits_required": 0,
            "canon_md5": child_cand_cmd5,
            "canon_bytes": child_cand_cbytes,
            "candidate_bytes": cand_child_bytes_len,
            "candidate_sha256": cand_child_sha256,
            "unpack_against_cand_main": child_unpack_rep["checks"],
            "bug45270_2_note": (
                "Live Child Rev 27 (5e17ecd9) already routes R2 Alternate, R2 Alt Send Back, R2 Alt Gate, "
                "R2 Alt Late Gate, R2 Alt Reread, R2 Alt JE, and R2 Lazy Accept through WF_DIRECT (4mskYC013vUJARaE), "
                "while R2 Alternate Cure & FUM invoke WF_CURE (c7366RPLb8vdMQg6) which uses identical direct URLs "
                "and sanitizeRequest() (meta/ already supported in WF_DIRECT/WF_CURE). #1257 had inspected stale "
                "pre-Rev-27 child_MqQHRl7mQQ0z8QdT.json (aad0ad9c). Run 45270 [57] hydrogen Cure cr=0 stemmed "
                "from the 8m59s wall-clock gap across 16 R2 Alt Judge Enforcer calls exceeding Gemini implicit TTL. "
                "Strict meta/-only cache_control regex addition in LIB[3260] (R2 Alternate Build + Alternate Build) "
                "and standalone Build Synthesis/Build Independent Verdict/Build Diagnostic Prompt/Early Alternate Build "
                "is fixed in Main (no anthropic/ or longest-user-message additions per WALL-14278 Condition 6), and "
                "Child inherits LIB[3260] dynamically via pass.lib with 0 wf_child node/hash disruption "
                "(3/3 node_hashes and canon_md5 717b8670b45d14556dbb024ede83a48f preserved)."
            ),
        },
        "main": {
            "base_path": os.path.relpath(BASE_MAIN, ROOT).replace("\\", "/"),
            "workflow_id": base_main_wf["id"],
            "workflow_name": base_main_wf["name"],
            "base_versionId": base_main_wf["versionId"],
            "base_nodes_count": len(base_main_wf["nodes"]),
            "base_lib_lines": 3953,
            "base_lib_sha16": rep_summary["base_lib_sha16"],
            "base_map_sha16_engine": rep_summary["base_map_sha16_engine"],
            "base_canon_md5": base_cmd5,
            "base_canon_bytes": base_cbytes,
            "base_full_params_canon_md5": base_fm,
            "base_full_params_canon_bytes": base_fbytes,
            "candidate_path": os.path.relpath(CAND_MAIN, ROOT).replace("\\", "/"),
            "candidate_nodes_count": len(cand_main_wf["nodes"]),
            "candidate_lib_lines": unpack_rep["lib_lines"],
            "candidate_lib_sha16": unpack_rep["lib_sha16"],
            "candidate_map_sha16_engine": unpack_rep["map_sha16_engine"],
            "candidate_canon_md5": cand_cmd5,
            "candidate_canon_bytes": cand_cbytes,
            "candidate_full_params_canon_md5": cand_fm,
            "candidate_full_params_canon_bytes": cand_fbytes,
            "candidate_bytes": cand_bytes_len,
            "candidate_sha256": cand_sha256,
            "ops_bytes": ops_bytes_len,
            "ops_sha256": ops_sha256,
            "revert_all_bytes": os.path.getsize(REV_MAIN_ALL),
            "revert_all_sha256": hashlib.sha256(open(REV_MAIN_ALL, "rb").read()).hexdigest(),
            "nodes_changed": changed_nodes,
            "lib_lines_changed": [x["lib_index"] for x in rep_full["lib_lines_changed"]],
            "unpack_checks": unpack_rep["checks"],
            "verify_rest_of_json_identical": rep_summary["verify_rest_of_json_identical"],
            "verify_no_new_computed_dollar": rep_summary["verify_no_new_computed_dollar"],
            "ops_apply_roundtrip_exact": True,
            "revert_all_roundtrip_exact": True,
            "bug45137_3_excluded_cer_jcr_byte_identical_rev42": True,
        },
        "bug45270_4_condition7_audit": l2_audit_res,
        "packages": pkg_reverts,
        "artifacts": {
            "patch": "candidate/rev43/patch_rev43.json",
            "candidate_main": "candidate/rev43/wf_main_rev43_candidate.json",
            "candidate_child": "candidate/rev43/wf_child_rev43_candidate.json",
            "ops_main": "candidate/rev43/ops_main_rev43.json",
            "revert_main_all": "candidate/rev43/revert_main_rev43_all.json",
            "report_main": "candidate/rev43/wf_main_rev43_candidate.report.json",
        },
    }
    write_json_lf(MANIFEST_PATH, manifest, indent=2)
    print(json.dumps({
        "ok": True,
        "main_cand_cmd5": cand_cmd5,
        "main_full_params_md5": cand_fm,
        "main_lib_sha16": unpack_rep["lib_sha16"],
        "main_map_sha16_engine": unpack_rep["map_sha16_engine"],
        "child_cmd5": child_cand_cmd5,
        "nodes_changed_count": len(changed_nodes),
        "lib_lines_changed": manifest["main"]["lib_lines_changed"],
        "packages_verified": list(pkg_reverts.keys()),
    }, indent=2))


if __name__ == "__main__":
    main()
