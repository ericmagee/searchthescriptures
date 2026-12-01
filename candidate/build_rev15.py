#!/usr/bin/env python3
"""
candidate/build_rev15.py
Deterministic candidate builder & revert generator for PACKAGE: REV15-43666.
Builds off live Rev 14.1 readback (live_snapshots/wf_main_rev14_1_readback.json).
LOCAL STAGING ONLY -- ZERO LIVE N8N OR SUPABASE WRITES.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / "live_snapshots"
CAND = ROOT / "candidate"
TOOLS = ROOT / "tools"

BASE_PATH = SNAP / "wf_main_rev14_1_readback.json"
PATCH_PATH = CAND / "patch_rev15.json"
OUT_PATH = CAND / "wf_main_rev15_candidate.json"
REVERT_PATH = CAND / "revert_rev15.json"
REPORT_PATH = CAND / "wf_main_rev15_candidate.report.json"

EXPECT_VERSION_ID = "9cef8c8d-127e-4ac0-94e5-2fd81bafcb6b"
EXPECT_LIB_SHA16 = "8abd075858a4b979"


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def sha256_text(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def unwrap_wf(doc: dict) -> tuple[dict | None, dict]:
    if isinstance(doc, dict) and "workflow" in doc and isinstance(doc["workflow"], dict):
        return doc, doc["workflow"]
    return None, doc


def sanitize_json_text(raw: str) -> str:
    return raw.replace("\r\n", "\n").replace("\r", "\n").replace("\u2014", "\\u2014")


def main() -> int:
    base_raw = BASE_PATH.read_text(encoding="utf-8")
    base_doc = json.loads(base_raw)
    _, base_wf = unwrap_wf(base_doc)

    if base_wf.get("versionId") != EXPECT_VERSION_ID:
        raise RuntimeError(
            f"Unexpected baseline versionId: {base_wf.get('versionId')} != {EXPECT_VERSION_ID}"
        )

    cmd = [
        "node",
        str(TOOLS / "repack_lib.js"),
        "--base",
        str(BASE_PATH),
        "--patch",
        str(PATCH_PATH),
        "--out",
        str(OUT_PATH),
    ]
    res = subprocess.run(cmd, cwd=str(ROOT), check=False)
    if res.returncode != 0:
        raise RuntimeError(f"repack_lib.js exited with {res.returncode}")

    cand_raw = OUT_PATH.read_text(encoding="utf-8")
    cand_raw = sanitize_json_text(cand_raw)
    if "\r" in cand_raw or "\u2014" in cand_raw:
        raise RuntimeError("wf_main_rev15_candidate.json failed CR / raw em-dash hygiene")
    OUT_PATH.write_text(cand_raw, encoding="utf-8", newline="\n")

    cand_doc = json.loads(cand_raw)
    cand_wrap, cand_wf = unwrap_wf(cand_doc)
    report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))

    if report.get("base_lib_sha16") != EXPECT_LIB_SHA16:
        raise RuntimeError(
            f"Unexpected base_lib_sha16: {report.get('base_lib_sha16')} != {EXPECT_LIB_SHA16}"
        )
    if report.get("ok") is not True:
        raise RuntimeError("repack_lib.js report.ok is not True")

    base_nodes_by_name = {n["name"]: n for n in base_wf["nodes"]}
    changed_names = []
    for n in cand_wf["nodes"]:
        orig = base_nodes_by_name.get(n["name"])
        if orig is None or orig != n:
            changed_names.append(n["name"])

    expected_changed = ["Assume Check Record", "Shared Library"]
    if sorted(changed_names) != sorted(expected_changed):
        raise RuntimeError(
            f"Expected ONLY {expected_changed} changed, got {changed_names}"
        )
    if base_wf.get("connections") != cand_wf.get("connections"):
        raise RuntimeError("Connections modified unexpectedly!")

    base_snapshot_nodes = [base_nodes_by_name[name] for name in expected_changed]

    revert_obj = {
        "package": "REV15-43666",
        "workflow": base_wf["id"],
        "name": base_wf["name"],
        "versionId": base_wf["versionId"],
        "base_file": "live_snapshots/wf_main_rev14_1_readback.json",
        "base_file_sha256": sha256_text(base_raw),
        "cand_file": "candidate/wf_main_rev15_candidate.json",
        "cand_file_sha256": sha256_text(cand_raw),
        "added_nodes": [],
        "modified_nodes": expected_changed,
        "lib_lines_changed": report.get("lib_lines_changed", []),
        "map_n_changed": report.get("map_n_changed", {}),
        "repack_nodes_changed": report.get("nodes_changed", []),
        "base_snapshot_nodes": base_snapshot_nodes,
        "base_snapshot_connections": base_wf["connections"],
        "note": (
            "Exact surgical revert restoring Assume Check Record and Shared Library from live "
            "Rev 14.1 baseline (9cef8c8d-127e-4ac0-94e5-2fd81bafcb6b). ZERO live writes performed."
        ),
    }

    # Verify revert round-trip restores base_wf 100% identically
    snap_map = {n["name"]: n for n in revert_obj["base_snapshot_nodes"]}
    restored_wf = json.loads(json.dumps(cand_wf))
    restored_wf["nodes"] = [
        snap_map.get(n["name"], n) for n in restored_wf["nodes"]
    ]
    restored_wf["connections"] = revert_obj["base_snapshot_connections"]
    if restored_wf != base_wf:
        raise RuntimeError("Revert round-trip object check failed!")

    # Verify byte-for-byte restoration against serialized base_doc
    restored_doc = (
        {**cand_wrap, "workflow": restored_wf} if cand_wrap is not None else restored_wf
    )
    restored_compact = json.dumps(restored_doc, separators=(",", ":"), ensure_ascii=False)
    base_compact = json.dumps(base_doc, separators=(",", ":"), ensure_ascii=False)
    if sha256_text(restored_compact) != sha256_text(base_compact):
        raise RuntimeError("Revert canonical JSON SHA-256 mismatch vs base!")

    rev_raw = sanitize_json_text(json.dumps(revert_obj, indent=1, ensure_ascii=False) + "\n")
    if "\r" in rev_raw or "\u2014" in rev_raw:
        raise RuntimeError("revert_rev15.json failed CR / raw em-dash hygiene")
    REVERT_PATH.write_text(rev_raw, encoding="utf-8", newline="\n")

    print(
        json.dumps(
            {
                "ok": True,
                "package": "REV15-43666",
                "base_versionId": base_wf["versionId"],
                "base_lib_sha16": report["base_lib_sha16"],
                "new_lib_sha16": report["new_lib_sha16"],
                "changed_nodes": changed_names,
                "ops_count": len(report.get("ops", [])),
                "cand_sha256": revert_obj["cand_file_sha256"],
                "base_sha256": revert_obj["base_file_sha256"],
                "revert_restored_canonical_sha256_match": True,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
