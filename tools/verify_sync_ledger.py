#!/usr/bin/env python3
"""
Executable Level-2 pre-push validator for reports/CLAUDE_LAB_SYNC_LEDGER.md
and completed reports/AAR_*.md files (Journal 2208, md_notes_hermes v83 Entry 16).

Checks the recurring failure classes caught by Claude Lab across WALL-12873,
WALL-12884, WALL-13054, WALL-13353, WALL-13604, and WALL-13632 before any
ledger push to GitHub.
"""
import argparse
import glob
import hashlib
import json
import pathlib
import re
import subprocess
import sys


def check(cond, name, detail, failures):
    status = "PASS" if cond else "FAIL"
    print(f"[{status}] {name}: {detail}")
    if not cond:
        failures.append(f"{name}: {detail}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ledger", default="reports/CLAUDE_LAB_SYNC_LEDGER.md")
    ap.add_argument("--reports-dir", default="reports")
    ap.add_argument("--snapshots-dir", default="live_snapshots")
    args = ap.parse_args()

    ledger_path = pathlib.Path(args.ledger)
    if not ledger_path.exists():
        print(f"[FAIL] ledger_exists: {ledger_path} not found")
        return 1

    text = ledger_path.read_text(encoding="utf-8")
    lines = text.splitlines()
    failures = []

    # 1. Header version & timestamp
    m_ver = re.search(r"^\-\s+\*\*Document Version:\*\*\s+(\d+\.\d+)", text, re.M)
    m_ts = re.search(r"^\-\s+\*\*Last Updated:\*\*\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+C[SD]T)", text, re.M)
    hdr_ver = m_ver.group(1) if m_ver else None
    hdr_ts = m_ts.group(1) if m_ts else None
    check(hdr_ver is not None, "header_version_present", f"hdr_ver={hdr_ver}", failures)
    check(hdr_ts is not None, "header_timestamp_present", f"hdr_ts={hdr_ts}", failures)

    # 2. Incremental Change Log last row matches header version & timestamp
    cl_rows = re.findall(r"^\|\s*\**`v(\d+\.\d+)`\**\s*\|\s*\**(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\**\s*\|", text, re.M)
    last_cl_ver, last_cl_ts = (cl_rows[-1] if cl_rows else (None, None))
    check(last_cl_ver == hdr_ver, "changelog_version_matches_header", f"header={hdr_ver} changelog_last={last_cl_ver}", failures)
    check(hdr_ts is not None and last_cl_ts is not None and hdr_ts.startswith(last_cl_ts),
          "changelog_timestamp_matches_header", f"header={hdr_ts} changelog_last={last_cl_ts}", failures)

    # 3. Latest Addendum section header matches header version & timestamp
    add_rows = re.findall(r"^##\s+\d+\.\s+Sync Ledger v(\d+\.\d+)\s+Addendum\s+\((\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+C[SD]T)\)", text, re.M)
    last_add_ver, last_add_ts = (add_rows[-1] if add_rows else (None, None))
    check(last_add_ver == hdr_ver, "addendum_version_matches_header", f"header={hdr_ver} addendum={last_add_ver}", failures)
    check(last_add_ts == hdr_ts, "addendum_timestamp_matches_header", f"header={hdr_ts} addendum={last_add_ts}", failures)

    # 4. Top Section 1.1 Live Stack references the newest live Main readback versionId
    snaps = sorted(pathlib.Path(args.snapshots_dir).glob("wf_main_rev*_readback.json"),
                   key=lambda p: [int(x) for x in re.findall(r"\d+", p.name)])
    if snaps:
        newest = snaps[-1]
        wf = json.loads(newest.read_text(encoding="utf-8"))
        live_vid = wf.get("versionId") or wf.get("activeVersionId") or ""
        short_vid = live_vid[:8]
        sec1 = text[: text.find("## 2.")] if "## 2." in text else text[:4000]
        check(bool(short_vid) and short_vid in sec1, "section_1_1_has_latest_live_main_version",
              f"newest_snapshot={newest.name} versionId={short_vid} in_sec1={short_vid in sec1}", failures)

    # 5. Every completed AAR run id in reports/AAR_<id>_*.md appears in Section 5.1 & Section 5.2
    sec51_start = text.find("### 5.1")
    sec52_start = text.find("### 5.2")
    sec53_start = text.find("### 5.3")
    if sec53_start < 0:
        sec53_start = text.find("## 5.6")
    sec51 = text[sec51_start:sec52_start] if (sec51_start >= 0 and sec52_start > sec51_start) else ""
    sec52 = text[sec52_start:sec53_start] if (sec52_start >= 0 and sec53_start > sec52_start) else ""
    aar_files = sorted(pathlib.Path(args.reports_dir).glob("AAR_[0-9]*_*.md"))
    for af in aar_files:
        m = re.match(r"AAR_(\d+)_", af.name)
        if not m:
            continue
        rid = m.group(1)
        check(rid in sec51, f"run_{rid}_in_table_5_1", f"file={af.name}", failures)
        check(rid in sec52, f"run_{rid}_in_digest_5_2", f"file={af.name}", failures)

    # 6. Stale/retracted/forbidden patterns check
    forbidden = [
        ("retracted_44365_timeout", r"timed out after 985"),
        ("stale_policy_43390_1b_open", r"POLICY-43390-1\(b\).*awaiting operator ruling"),
        ("dropped_obj18a_lines", r"LIB\[1687,\s*1690"),
        ("operator_name_forbidden_s0_7", r"\bEric\b"),
    ]
    for fname, pat in forbidden:
        hits = [i + 1 for i, ln in enumerate(lines) if re.search(pat, ln)]
        check(len(hits) == 0, f"forbidden_{fname}", f"hits={hits}", failures)

    # 7. Ensure reports/AAR_UPCOMING_prep.md is NOT staged in git
    try:
        staged = subprocess.check_output(["git", "diff", "--cached", "--name-only"], text=True, stderr=subprocess.DEVNULL).splitlines()
        check("reports/AAR_UPCOMING_prep.md" not in staged, "prep_aar_not_staged", f"staged_count={len(staged)}", failures)
    except Exception as e:
        print(f"[INFO] git_staged_check skipped: {e}")

    md5 = hashlib.md5(ledger_path.read_bytes()).hexdigest()
    print(f"SUMMARY: ledger={ledger_path} bytes={ledger_path.stat().st_size} md5={md5} failures={len(failures)}")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
