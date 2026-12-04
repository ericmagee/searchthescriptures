import copy
import hashlib
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

BASE_REL = os.path.join("live_snapshots", "wf_early_alt_rev38_readback.json")
EXPECTED_BASE_CANON_MD5 = "53f7443819b9ed4deffc756070a57306"
TARGET_NODES = {
    "Early Alt Call anthropic",
    "Early Alt Call openai",
    "Early Alt Call gemini",
    "Early Alt Call grok",
    "Early Alt Call mimo",
    "Early Alternate Call openrouter",
    "Early Alt Call deepseek",
    "Early Alt Call qwen",
    "Early Alt Call meta",
}
FORBIDDEN_04_KEYS = {"reasoning", "reasoning_effort", "thinking", "thinkingConfig", "effort"}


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


def apply_ops(wf, ops):
    out = copy.deepcopy(wf)
    by_name = {n["name"]: n for n in out["nodes"]}
    for op in ops:
        assert op.get("type") == "updateNode", f"Unexpected op type: {op.get('type')}"
        name = op["nodeName"]
        assert name in by_name, f"Node not found: {name}"
        upd = op["updates"]
        assert list(upd.keys()) == ["parameters"], f"Unexpected updates keys on {name}: {list(upd.keys())}"
        assert "parameters" not in upd["parameters"], f"Nested parameters.parameters artifact on {name}"
        by_name[name]["parameters"] = copy.deepcopy(upd["parameters"])
    return out


def sha256_file(path):
    with open(path, "rb") as f:
        data = f.read()
    return len(data), hashlib.sha256(data).hexdigest(), data


def main():
    base_wf = json.load(open(os.path.join(ROOT, BASE_REL), "r", encoding="utf-8"))
    cand_wf = json.load(open(os.path.join(OUT_DIR, "wf_early_alt_rev40.json"), "r", encoding="utf-8"))
    fwd_ops = json.load(open(os.path.join(OUT_DIR, "ops_rev40_early_alt.json"), "r", encoding="utf-8"))
    rev_ops = json.load(open(os.path.join(OUT_DIR, "revert_rev40_early_alt.json"), "r", encoding="utf-8"))
    manifest = json.load(open(os.path.join(OUT_DIR, "manifest.json"), "r", encoding="utf-8"))

    passed = 0
    failed = 0

    def run_test(label, fn):
        nonlocal passed, failed
        try:
            fn()
            print(f"[PASS] {label}")
            passed += 1
        except Exception as exc:
            print(f"[FAIL] {label} - {exc}")
            failed += 1

    def t1_baseline_and_manifest():
        b_md5, b_bytes = canon_info(base_wf)
        c_md5, c_bytes = canon_info(cand_wf)
        bf_md5, bf_bytes = full_params_canon_info(base_wf)
        cf_md5, cf_bytes = full_params_canon_info(cand_wf)
        assert b_md5 == EXPECTED_BASE_CANON_MD5, f"base canon_md5 {b_md5} != {EXPECTED_BASE_CANON_MD5}"
        assert c_md5 == EXPECTED_BASE_CANON_MD5, f"cand js/conn canon_md5 {c_md5} drifted from {EXPECTED_BASE_CANON_MD5}"
        assert bf_md5 != cf_md5, "full_params_canon_md5 must change when timeouts change"
        assert manifest["base_canon_md5"] == b_md5
        assert manifest["base_canon_bytes"] == b_bytes
        assert manifest["candidate_canon_md5"] == c_md5
        assert manifest["candidate_canon_bytes"] == c_bytes
        assert manifest["base_full_params_canon_md5"] == bf_md5
        assert manifest["base_full_params_canon_bytes"] == bf_bytes
        assert manifest["candidate_full_params_canon_md5"] == cf_md5
        assert manifest["candidate_full_params_canon_bytes"] == cf_bytes
        for fname, meta in manifest["files"].items():
            sz, digest, raw = sha256_file(os.path.join(OUT_DIR, fname))
            assert sz == meta["bytes"], f"{fname} bytes {sz} != {meta['bytes']}"
            assert digest == meta["sha256"], f"{fname} sha256 mismatch"
            assert b"\r" not in raw, f"CR found in {fname}"

    def t2_exact_node_diffs_and_connections():
        assert len(base_wf["nodes"]) == len(cand_wf["nodes"]) == 18
        assert base_wf.get("connections") == cand_wf.get("connections"), "connections_equal failed"
        assert base_wf.get("settings") == cand_wf.get("settings"), "settings changed"
        b_by = {n["name"]: n for n in base_wf["nodes"]}
        c_by = {n["name"]: n for n in cand_wf["nodes"]}
        assert set(b_by.keys()) == set(c_by.keys())

        changed = set()
        for name in b_by:
            bn = b_by[name]
            cn = c_by[name]
            if bn != cn:
                changed.add(name)
                bn_copy = copy.deepcopy(bn)
                assert bn_copy["parameters"]["options"]["timeout"] == 900000
                assert cn["parameters"]["options"]["timeout"] == 1500000
                bn_copy["parameters"]["options"]["timeout"] = 1500000
                assert bn_copy == cn, f"Unintended diff inside {name}"
                assert "parameters" not in cn["parameters"], f"Nested parameters.parameters on {name}"

        assert changed == TARGET_NODES, f"Changed nodes {changed} != {TARGET_NODES}"
        assert c_by["Record Early Alternate"]["parameters"]["options"]["timeout"] == 30000, (
            "Record Early Alternate timeout altered"
        )

    def t3_040_no_reasoning_and_hygiene():
        b_by = {n["name"]: n for n in base_wf["nodes"]}
        c_by = {n["name"]: n for n in cand_wf["nodes"]}
        for name, cn in c_by.items():
            if cn.get("type") == "n8n-nodes-base.code":
                assert cn == b_by[name], f"Code node {name} changed"
            if name in TARGET_NODES:
                for k in FORBIDDEN_04_KEYS:
                    assert k not in cn["parameters"], f"Forbidden 04.0 key {k} on {name}"
        for fname in ("wf_early_alt_rev40.json", "ops_rev40_early_alt.json", "revert_rev40_early_alt.json", "manifest.json"):
            txt = open(os.path.join(OUT_DIR, fname), "r", encoding="utf-8").read()
            assert "\r" not in txt, f"CR in {fname}"
            if fname != "wf_early_alt_rev40.json":
                assert "\u2014" not in txt, f"Raw em dash in {fname}"

    def t4_ops_apply_and_revert_roundtrip():
        assert len(fwd_ops) == 9
        assert len(rev_ops) == 9
        applied = apply_ops(base_wf, fwd_ops)
        a_md5, a_bytes = canon_info(applied)
        c_md5, c_bytes = canon_info(cand_wf)
        af_md5, af_bytes = full_params_canon_info(applied)
        cf_md5, cf_bytes = full_params_canon_info(cand_wf)
        assert a_md5 == c_md5 and a_bytes == c_bytes, f"Forward ops js/conn mismatch: {a_md5} vs {c_md5}"
        assert af_md5 == cf_md5 and af_bytes == cf_bytes, f"Forward ops full_params mismatch: {af_md5} vs {cf_md5}"

        reverted = apply_ops(applied, rev_ops)
        r_md5, r_bytes = canon_info(reverted)
        b_md5, b_bytes = canon_info(base_wf)
        rf_md5, rf_bytes = full_params_canon_info(reverted)
        bf_md5, bf_bytes = full_params_canon_info(base_wf)
        assert r_md5 == b_md5 == EXPECTED_BASE_CANON_MD5 and r_bytes == b_bytes, (
            f"Revert ops js/conn mismatch: {r_md5} vs {EXPECTED_BASE_CANON_MD5}"
        )
        assert rf_md5 == bf_md5 and rf_bytes == bf_bytes, f"Revert ops full_params mismatch: {rf_md5} vs {bf_md5}"

    run_test("T1: Baseline canon_md5 (53f74438...) & manifest sha256/byte parity", t1_baseline_and_manifest)
    run_test("T2: Exact 9/18 provider HTTP timeout diffs (900000->1500000), Record Early Alternate 30000 untouched, connections_equal=True", t2_exact_node_diffs_and_connections)
    run_test("T3: Zero code-node diffs, 04.0 NO REASONING FIELD untouched, LF/hygiene clean", t3_040_no_reasoning_and_hygiene)
    run_test("T4: Forward ops apply -> candidate & revert ops apply -> live 53f74438... byte-exact round-trip", t4_ops_apply_and_revert_roundtrip)

    print(json.dumps({"pass": passed, "fail": failed, "connections_equal": True}))
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
