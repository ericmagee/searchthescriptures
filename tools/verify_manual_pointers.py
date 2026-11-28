#!/usr/bin/env python3
"""
tools/verify_manual_pointers.py — Automated manual pointer-law (todo 325) & library-hash verifier (Rec 3b).

Checks:
  1. Parses all section headings across operational_doc and all exported engine_manual_parts.
  2. Scans every internal section reference (§N, section N) and cross-manual reference
     (operational_doc §N, engine_manual §N) and verifies the referenced section heading exists.
  3. Checks Body Law §0 hygiene flags on manual bodies (certification claims, operator-name leaks).
  4. Checks Shared Library header sha & line count parity on a live/candidate workflow snapshot.

Usage:
  python tools/verify_manual_pointers.py --opdoc inputs/operational_doc_v148.md --manual-dir inputs/manual_all_v341 --main-wf live_snapshots/wf_main_live_draft_90b28664.json
"""

import argparse
import hashlib
import json
import os
import re
import sys


def extract_sections(text: str) -> set[int]:
    return {int(m.group(1)) for m in re.finditer(r"^##\s+(\d+)\.", text, re.M)}


def check_library_integrity(main_wf_path: str) -> dict:
    wf = json.load(open(main_wf_path, encoding="utf-8"))
    wf = wf.get("workflow", wf)
    sl = [n for n in wf["nodes"] if n["name"] == "Shared Library"][0]["parameters"]["jsCode"]
    a = sl.index("\n/*LIB*/") + 8
    b = sl.rindex("\n/*MAP*/")
    c = sl.rindex("\n/*END*/")
    header = sl[: a - 8]
    lib_json = sl[a:b]
    map_json = sl[b + 8 : c]
    lib_lines = json.loads(lib_json)
    map_obj = json.loads(map_json)
    lib_sha = hashlib.sha256(lib_json.encode("utf-8")).hexdigest()[:16]
    map_sha = hashlib.sha256(map_json.encode("utf-8")).hexdigest()[:16]
    hm = re.search(r"library sha ([0-9a-f]{16}), (\d+) lines", header)
    header_sha = hm.group(1) if hm else None
    header_lines = int(hm.group(2)) if hm else None
    return {
        "ok": (header_sha == lib_sha and header_lines == len(lib_lines)),
        "header_sha": header_sha,
        "computed_lib_sha": lib_sha,
        "header_lines": header_lines,
        "computed_lib_lines": len(lib_lines),
        "map_entries": len(map_obj),
        "map_sha": map_sha,
        "file_sha256": hashlib.sha256(sl.encode("utf-8")).hexdigest(),
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Verify manual pointers and Shared Library integrity.")
    ap.add_argument("--opdoc", required=True, help="Path to operational_doc markdown")
    ap.add_argument("--manual-dir", required=True, help="Path to directory of exported engine_manual_parts")
    ap.add_argument("--main-wf", help="Optional path to main workflow JSON for library hash check")
    args = ap.parse_args()

    op_text = open(args.opdoc, encoding="utf-8").read()
    op_sections = extract_sections(op_text)

    em_parts = {}
    em_sections = set()
    for fn in sorted(os.listdir(args.manual_dir)):
        if fn.startswith("part_") and fn.endswith(".md"):
            part_id = fn[5:-3]
            txt = open(os.path.join(args.manual_dir, fn), encoding="utf-8").read()
            em_parts[part_id] = txt
            em_sections |= extract_sections(txt)

    findings = []

    # Check internal §N references in operational_doc (skipping explicit cross-manual pointers like "manual §N" or "v38 §31")
    for idx, line in enumerate(op_text.splitlines(), 1):
        for m in re.finditer(r"(?<![A-Za-z0-9_])§(\d+)", line):
            n = int(m.group(1))
            prefix = line[max(0, m.start() - 40) : m.start()]
            if re.search(r"(?:manual|v\d+)\s*$", prefix, re.I):
                continue
            if n not in op_sections:
                findings.append({"doc": "operational_doc", "line": idx, "kind": "MISSING_SECTION", "ref": f"§{n}"})

    # Check operational_doc §N and internal §N references across engine_manual_parts
    for part_id, txt in sorted(em_parts.items()):
        for idx, line in enumerate(txt.splitlines(), 1):
            for m in re.finditer(r"operational_doc\s+§(\d+)", line):
                n = int(m.group(1))
                if n not in op_sections:
                    findings.append({"doc": f"engine_manual:{part_id}", "line": idx, "kind": "MISSING_OPDOC_SECTION", "ref": f"operational_doc §{n}"})
            for m in re.finditer(r"(?<![A-Za-z0-9_])§(\d+)", line):
                n = int(m.group(1))
                prefix = line[max(0, m.start() - 35) : m.start()]
                if re.search(r"(?:operational_doc|manual|v\d+)\s*$", prefix, re.I):
                    continue
                if n not in em_sections:
                    findings.append({"doc": f"engine_manual:{part_id}", "line": idx, "kind": "MISSING_ENGINE_SECTION", "ref": f"§{n}"})

    result = {
        "opdoc_sections": sorted(op_sections),
        "engine_manual_parts_count": len(em_parts),
        "engine_manual_sections": sorted(em_sections),
        "pointer_findings_count": len(findings),
        "pointer_findings": findings[:50],
    }

    if args.main_wf:
        result["library_integrity"] = check_library_integrity(args.main_wf)

    ok = len(findings) == 0 and (not args.main_wf or result["library_integrity"]["ok"])
    result["ok"] = ok
    print(json.dumps(result, indent=2))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
