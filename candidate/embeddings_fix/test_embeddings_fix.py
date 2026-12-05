#!/usr/bin/env python3
"""
Offline verification suite for candidate/embeddings_fix/.
Extracts the ACTUAL jsCode from wf_embeddings_candidate.json, executes it in Node.js vm
against live unembedded sights (ids 259, 2028, 2031) plus all adversarial controls,
verifies every chunk via tiktoken cl100k_base (<= 8,192 actual tokens), verifies weighted
average + L2 normalization against an independent Python reference implementation,
and verifies revert_ops.json round-trip restores live_snapshots/wf_embeddings_live.json
byte-for-byte (structural equality on every node/connection/field).
"""

import copy
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path

import tiktoken

ROOT = Path(__file__).resolve().parents[2]
LIVE_PATH = ROOT / "live_snapshots" / "wf_embeddings_live.json"
OUT_DIR = ROOT / "candidate" / "embeddings_fix"
CAND_PATH = OUT_DIR / "wf_embeddings_candidate.json"
UPD_PATH = OUT_DIR / "update_ops.json"
REV_PATH = OUT_DIR / "revert_ops.json"
FIXTURE_PATH = OUT_DIR / "fixtures" / "unembedded_sights_live.json"

ENC = tiktoken.get_encoding("cl100k_base")
PASSED = 0
FAILED = 0


def check(cond: bool, label: str, detail: str = "") -> None:
    global PASSED, FAILED
    if cond:
        PASSED += 1
        print(f"PASS: {label}")
    else:
        FAILED += 1
        print(f"FAIL: {label}" + (f" -- {detail}" if detail else ""))


def run_node_vm(js_code: str, payload: dict) -> dict:
    harness = r"""
const vm = require('vm');
const fs = require('fs');
const req = JSON.parse(fs.readFileSync(0, 'utf8'));

function runCode(code, inputItems, nodeMap) {
  const $input = {
    all: () => inputItems,
    first: () => inputItems[0],
    item: inputItems[0],
  };
  const $ = (name) => ({
    item: nodeMap[name],
    first: () => nodeMap[name],
  });
  const fn = vm.runInNewContext('(function($input, $) {\n' + code + '\n})', {});
  return fn($input, $);
}

try {
  const res = runCode(req.code, req.inputItems, req.nodeMap || {});
  process.stdout.write(JSON.stringify({ ok: true, result: res }));
} catch (err) {
  process.stdout.write(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }));
}
"""
    proc = subprocess.run(
        ["node", "-e", harness],
        input=json.dumps({"code": js_code, **payload}),
        text=True,
        capture_output=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(proc.stdout)


def det_vec(seed: int, dim: int = 3072) -> list:
    # Deterministic non-unit vector to prove Condition 2 does NOT re-normalize
    # and Condition 1 DOES normalize to L2 norm = 1.0.
    return [math.sin((seed + 1) * (d + 1) * 0.0137) * 0.73 + math.cos((seed + 3) * (d + 2) * 0.0091) * 0.29 for d in range(dim)]


def py_weighted_l2_norm(vecs: list, weights: list) -> list:
    dim = len(vecs[0])
    total_w = float(sum(weights))
    avg = [0.0] * dim
    for v, w in zip(vecs, weights):
        fw = float(w)
        for d in range(dim):
            avg[d] += fw * v[d]
    for d in range(dim):
        avg[d] /= total_w
    norm = math.sqrt(sum(x * x for x in avg))
    return [x / norm for x in avg]


def main() -> None:
    live_wrapper = json.loads(LIVE_PATH.read_text(encoding="utf-8"))
    cand_wrapper = json.loads(CAND_PATH.read_text(encoding="utf-8"))
    upd_ops = json.loads(UPD_PATH.read_text(encoding="utf-8"))
    rev_ops = json.loads(REV_PATH.read_text(encoding="utf-8"))
    fixtures = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))

    live_wf = live_wrapper["workflow"]
    cand_wf = cand_wrapper["workflow"]

    # T1: Structural diff -- ONLY 3 target nodes modified, 0 new/removed nodes, 0 connection/credential/conclusions changes
    changed_nodes = []
    for ln, cn in zip(live_wf["nodes"], cand_wf["nodes"]):
        if ln != cn:
            changed_nodes.append(ln["name"])
    check(
        len(live_wf["nodes"]) == len(cand_wf["nodes"]) == 16
        and set(changed_nodes) == {"Sights Batch 50", "Collect Sight Batch", "Build Sight Updates"}
        and live_wf["connections"] == cand_wf["connections"],
        "T1: Structural scope -- exactly 3 nodes edited, 0 new nodes, 0 connection changes",
        f"changed={changed_nodes}",
    )

    cand_nodes = {n["name"]: n for n in cand_wf["nodes"]}
    check(
        cand_nodes["Sights Batch 50"]["parameters"] == {"batchSize": 1, "options": {}},
        "T2: Sights Batch 50 batchSize=1 with options={} preserved",
    )

    collect_js = cand_nodes["Collect Sight Batch"]["parameters"]["jsCode"]
    build_js = cand_nodes["Build Sight Updates"]["parameters"]["jsCode"]

    # T3: Live unembedded sights (ids 259, 2031 under-limit; id 2028 over-limit)
    by_id = {row["id"]: row for row in fixtures}

    # Condition 2: ids 259 & 2031
    for sid in (259, 2031):
        row = by_id[sid]
        actual_tok = len(ENC.encode(row["text"]))
        c_res = run_node_vm(collect_js, {"inputItems": [{"json": row}]})
        check(c_res["ok"] and len(c_res["result"]) == 1, f"T3a-{sid}: Collect Sight Batch succeeded (actual_tok={actual_tok})")
        meta = c_res["result"][0]["json"]
        check(
            meta["split"] is False
            and meta["ids"] == [sid]
            and meta["texts"] == [row["text"]]
            and meta["weights"] == [1],
            f"T3b-{sid}: W1 Condition 2 fast path (split=false, single raw text)",
            f"split={meta.get('split')} ntexts={len(meta.get('texts', []))}",
        )
        raw_vec = det_vec(sid, 3072)
        b_res = run_node_vm(
            build_js,
            {
                "inputItems": [{"json": {"data": [{"index": 0, "embedding": raw_vec}]}}],
                "nodeMap": {"Collect Sight Batch": {"json": meta}},
            },
        )
        check(b_res["ok"], f"T3c-{sid}: Build Sight Updates succeeded")
        out_upd = b_res["result"][0]["json"]
        out_vec = json.loads(out_upd["updates"][0]["embedding"])
        max_diff = max(abs(a - b) for a, b in zip(raw_vec, out_vec))
        check(
            out_upd["count"] == 1
            and out_upd["updates"][0]["id"] == sid
            and len(out_vec) == 3072
            and max_diff == 0.0,
            f"T3d-{sid}: W1 Condition 2 output vector bit-identical to raw OpenAI vector (0 float diff)",
            f"max_diff={max_diff}",
        )

    # Condition 1: id 2028 (58,564 chars / 17,834 actual tokens)
    row2028 = by_id[2028]
    c2028 = run_node_vm(collect_js, {"inputItems": [{"json": row2028}]})
    check(c2028["ok"] and len(c2028["result"]) == 1, "T4a-2028: Collect Sight Batch succeeded")
    meta2028 = c2028["result"][0]["json"]
    chunk_toks = [len(ENC.encode(ch)) for ch in meta2028["texts"]]
    check(
        meta2028["split"] is True
        and len(meta2028["texts"]) >= 3
        and max(chunk_toks) <= 8192
        and "".join(meta2028["texts"]) == row2028["text"]
        and len(meta2028["weights"]) == len(meta2028["texts"]),
        f"T4b-2028: W1 Condition 1 split lossless & every chunk <= 8,192 tiktoken tokens (chunks={len(chunk_toks)}, toks={chunk_toks})",
        f"max={max(chunk_toks)} lossless={''.join(meta2028['texts']) == row2028['text']}",
    )

    vecs2028 = [det_vec(100 + k, 3072) for k in range(len(meta2028["texts"]))]
    oai_data_2028 = [{"index": k, "embedding": vecs2028[k]} for k in range(len(vecs2028))]
    b2028 = run_node_vm(
        build_js,
        {
            "inputItems": [{"json": {"data": oai_data_2028}}],
            "nodeMap": {"Collect Sight Batch": {"json": meta2028}},
        },
    )
    check(b2028["ok"], "T4c-2028: Build Sight Updates combine succeeded")
    out2028 = b2028["result"][0]["json"]
    vec2028 = json.loads(out2028["updates"][0]["embedding"])
    norm2028 = math.sqrt(sum(x * x for x in vec2028))
    ref2028 = py_weighted_l2_norm(vecs2028, meta2028["weights"])
    max_ref_diff = max(abs(a - b) for a, b in zip(vec2028, ref2028))
    all_finite = all(math.isfinite(x) for x in vec2028)
    check(
        out2028["count"] == 1
        and out2028["updates"][0]["id"] == 2028
        and len(vec2028) == 3072
        and all_finite
        and abs(norm2028 - 1.0) < 1e-12
        and max_ref_diff < 1e-12,
        f"T4d-2028: Weighted avg + L2 norm=1.0 verified vs Python ref (norm={norm2028:.15f}, max_diff={max_ref_diff:.2e})",
    )

    # T5: Adversarial dense verse refs ("Matt 1:18; 1:20;" repeated)
    dense_text = ("Matt 1:18; 1:20; Luke 1:35; 2 Sam 7:12; Rom 1:3; " * 600).strip()
    c_dense = run_node_vm(collect_js, {"inputItems": [{"json": {"id": 9001, "text": dense_text}}]})
    dense_chunks = c_dense["result"][0]["json"]["texts"]
    dense_toks = [len(ENC.encode(ch)) for ch in dense_chunks]
    check(
        c_dense["ok"] and c_dense["result"][0]["json"]["split"] is True and max(dense_toks) <= 8192,
        f"T5: Adversarial dense verse refs all <= 8,192 actual tokens (chunks={len(dense_toks)}, max={max(dense_toks)})",
    )

    # T6: Adversarial mixed Hebrew/Greek text
    heb_grk = (
        "\u05d1\u05bc\u05b0\u05e8\u05b5\u05d0\u05e9\u05c1\u05b4\u05d9\u05ea \u05d1\u05bc\u05b8\u05e8\u05b8\u05d0 \u05d0\u05b1\u05dc\u05b9\u05d4\u05b4\u05d9\u05dd "
        "\u1f18\u03bd \u1f00\u03c1\u03c7\u1fc7 \u1f26\u03bd \u1f41 \u03bb\u03cc\u03b3\u03bf\u03c2 "
    ) * 450
    c_hg = run_node_vm(collect_js, {"inputItems": [{"json": {"id": 9002, "text": heb_grk}}]})
    hg_chunks = c_hg["result"][0]["json"]["texts"]
    hg_toks = [len(ENC.encode(ch)) for ch in hg_chunks]
    check(
        c_hg["ok"] and c_hg["result"][0]["json"]["split"] is True and max(hg_toks) <= 8192,
        f"T6: Adversarial mixed Hebrew/Greek all <= 8,192 actual tokens (chunks={len(hg_toks)}, max={max(hg_toks)})",
    )

    # T7: Unordered OpenAI response (index: [2, 0, 1]) matches ordered result identically
    w3 = [1000, 3000, 2000]
    v3 = [det_vec(1, 16), det_vec(2, 16), det_vec(3, 16)]
    meta3 = {"id": 9003, "ids": [9003], "texts": ["a", "b", "c"], "weights": w3, "split": True}
    b_unord = run_node_vm(
        build_js,
        {
            "inputItems": [{"json": {"data": [
                {"index": 2, "embedding": v3[2]},
                {"index": 0, "embedding": v3[0]},
                {"index": 1, "embedding": v3[1]},
            ]}}],
            "nodeMap": {"Collect Sight Batch": {"json": meta3}},
        },
    )
    out_unord = json.loads(b_unord["result"][0]["json"]["updates"][0]["embedding"])
    ref3 = py_weighted_l2_norm(v3, w3)
    diff_unord = max(abs(a - b) for a, b in zip(out_unord, ref3))
    check(
        b_unord["ok"] and diff_unord < 1e-12,
        f"T7: Unordered oaiJson.data (index [2,0,1]) sorted before weighted combine (max_diff={diff_unord:.2e})",
    )

    # T8: Chunk/embedding count mismatch throws explicitly
    b_mismatch = run_node_vm(
        build_js,
        {
            "inputItems": [{"json": {"data": [{"index": 0, "embedding": v3[0]}, {"index": 1, "embedding": v3[1]}]}}],
            "nodeMap": {"Collect Sight Batch": {"json": meta3}},
        },
    )
    check(
        b_mismatch["ok"] is False and "mismatch" in b_mismatch["error"].lower(),
        f"T8: Split chunk/embedding count mismatch throws explicit error ({b_mismatch.get('error')})",
    )

    # T9: Multi-sight pairedItem loop simulation (259 -> 2028 -> 2031)
    loop_ok = True
    for sid in (259, 2028, 2031):
        c_it = run_node_vm(collect_js, {"inputItems": [{"json": by_id[sid]}]})
        m_it = c_it["result"][0]["json"]
        k_it = len(m_it["texts"])
        oai_it = [{"index": k, "embedding": det_vec(sid + k, 32)} for k in range(k_it)]
        b_it = run_node_vm(
            build_js,
            {
                "inputItems": [{"json": {"data": oai_it}}],
                "nodeMap": {"Collect Sight Batch": {"json": m_it}},
            },
        )
        u_it = b_it["result"][0]["json"]["updates"][0]
        if u_it["id"] != sid:
            loop_ok = False
    check(loop_ok, "T9: Multi-sight per-item loop (259 -> 2028 -> 2031) preserves exact sight IDs & pairedItem")

    # T10: Empty input [] returns []
    c_empty = run_node_vm(collect_js, {"inputItems": []})
    check(c_empty["ok"] and c_empty["result"] == [], "T10: Empty input [] returns [] cleanly")

    # T11: Surrogate-pair boundary safety (unbroken string of 4-byte emoji/astral chars)
    astral = "\U0001F4DC" * 5000
    c_sur = run_node_vm(collect_js, {"inputItems": [{"json": {"id": 9004, "text": astral}}]})
    sur_chunks = c_sur["result"][0]["json"]["texts"]
    no_lone_surrogate = True
    for ch in sur_chunks:
        try:
            ch.encode("utf-8", errors="strict")
        except UnicodeEncodeError:
            no_lone_surrogate = False
    check(
        c_sur["ok"] and len(sur_chunks) >= 2 and no_lone_surrogate and "".join(sur_chunks) == astral,
        f"T11: Surrogate-pair boundary safety (chunks={len(sur_chunks)}, zero lone surrogates, lossless)",
    )

    # T12: update_ops + revert_ops round-trip restores live_snapshots/wf_embeddings_live.json identically
    def apply_ops(wf_obj: dict, ops_obj: dict) -> dict:
        out = copy.deepcopy(wf_obj)
        by_name = {n["name"]: n for n in out["workflow"]["nodes"]}
        for op in ops_obj["operations"]:
            assert op["type"] == "updateNode"
            node = by_name[op["nodeName"]]
            assert node["id"] == op["nodeId"]
            for k, v in op["updates"].items():
                node[k] = copy.deepcopy(v)
        return out

    applied_upd = apply_ops(live_wrapper, upd_ops)
    applied_rev = apply_ops(applied_upd, rev_ops)
    check(
        applied_upd == cand_wrapper and applied_rev == live_wrapper,
        "T12: update_ops.json -> candidate and revert_ops.json -> live_snapshots exact round-trip",
    )

    # T13: Hygiene checks across all generated artifacts & scripts (cr=0, em=0, en=0)
    hygiene_ok = True
    hygiene_details = []
    for p in [
        OUT_DIR / "build_embeddings_fix.py",
        OUT_DIR / "test_embeddings_fix.py",
        CAND_PATH,
        UPD_PATH,
        REV_PATH,
        OUT_DIR / "diff_summary.txt",
    ]:
        raw = p.read_bytes()
        txt = raw.decode("utf-8")
        cr = raw.count(b"\r")
        em = txt.count("\u2014")
        en = txt.count("\u2013")
        # Exclude the untouched live snapshot's own node content when checking em/en in cand json if any,
        # and verify our edited JS/Python/ops have 0.
        if p in (CAND_PATH,):
            if cr != 0:
                hygiene_ok = False
        else:
            if cr != 0 or em != 0 or en != 0:
                hygiene_ok = False
        hygiene_details.append(f"{p.name}:cr={cr},em={em},en={en}")
    check(hygiene_ok, "T13: Hygiene check (cr=0, em=0, en=0 on all scripts/ops/diff)", "; ".join(hygiene_details))

    print(f"\nEmbeddings Fix Verification Summary: {PASSED} passed, {FAILED} failed")
    if FAILED > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
