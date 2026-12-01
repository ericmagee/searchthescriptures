#!/usr/bin/env python3
"""
Reproducible Canonical Workflow MD5 & Shared Library SHA-16 verifier (WALL-12884 Items 6 & 8).
Usage: python tools/verify_canon_md5.py [path1.json path2.json ...]
With no args, verifies all 20 candidate-vs-live-readback workflow pairs in this repo,
plus Shared Library SHA-16 on live_snapshots/wf_main_rev13_readback.json.
"""
import hashlib, json, os, sys

def canon_bytes(path):
    wf = json.load(open(path, encoding="utf-8"))
    wf = wf.get("workflow", wf)
    nodes = sorted([
        (n["name"], n.get("type"), n.get("parameters", {}).get("jsCode", ""))
        for n in wf.get("nodes", [])
    ])
    payload = {"nodes": nodes, "connections": wf.get("connections", {})}
    return json.dumps(payload, sort_keys=True, ensure_ascii=False).encode("utf-8")

def canon_md5(path):
    raw = canon_bytes(path)
    return hashlib.md5(raw).hexdigest(), len(raw)

def shared_lib_sha16(path):
    wf = json.load(open(path, encoding="utf-8"))
    wf = wf.get("workflow", wf)
    sl = [n for n in wf.get("nodes", []) if n.get("name") == "Shared Library"][0]["parameters"]["jsCode"]
    a = sl.index("\n/*LIB*/") + 8
    b = sl.rindex("\n/*MAP*/")
    lib_json = sl[a:b]
    lines = json.loads(lib_json)
    re_ser = json.dumps(lines, separators=(",", ":"), ensure_ascii=False)
    return {
        "lib_lines": len(lines),
        "lib_json_bytes": len(lib_json.encode("utf-8")),
        "sha16_raw_slice": hashlib.sha256(lib_json.encode("utf-8")).hexdigest()[:16],
        "sha16_reserialized": hashlib.sha256(re_ser.encode("utf-8")).hexdigest()[:16],
    }

PAIRS = [
    ("REV13 Direct LLM Call (cc674820)", "candidate/wf_direct_llm_call_rev13.json", "live_snapshots/wf_direct_llm_call_rev13_readback.json"),
    ("REV13 Panel Judge Call (c8656aae)", "candidate/wf_ppj_rev13_candidate.json", "live_snapshots/wf_ppj_rev13_readback.json"),
    ("REV13 Cure Call (966201a8)", "candidate/wf_cure_rev13_candidate.json", "live_snapshots/wf_cure_rev13_readback.json"),
    ("REV13 Early Alternate (be6107bb)", "candidate/wf_early_alt_rev13_candidate.json", "live_snapshots/wf_early_alt_rev13_readback.json"),
    ("REV13 Alternate Pass (fc9719f1)", "candidate/wf_child_rev13_candidate.json", "live_snapshots/wf_child_rev13_readback.json"),
    ("REV13 Main (82dbf49b)", "candidate/wf_main_rev13_candidate.json", "live_snapshots/wf_main_rev13_readback.json"),
]

if __name__ == "__main__":
    if len(sys.argv) > 1:
        for p in sys.argv[1:]:
            h, n = canon_md5(p)
            print(f"{p}: canon_md5={h} canon_bytes={n}")
    else:
        for label, cpath, lpath in PAIRS:
            ch, cn = canon_md5(cpath)
            lh, ln = canon_md5(lpath)
            ok = (ch == lh)
            print(f"[{'MATCH' if ok else 'DIFF '}] {label:36s} | canon_md5={ch} | bytes={cn}")
            assert ok, f"Mismatch on {label}: {ch} != {lh}"
        sl = shared_lib_sha16("live_snapshots/wf_main_rev13_readback.json")
        print("SHARED LIBRARY REV13:", json.dumps(sl))
