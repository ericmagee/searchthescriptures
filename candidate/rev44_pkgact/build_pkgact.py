#!/usr/bin/env python3
"""
Standalone Optional Package Builder for BUG-45417-2 (candidate/rev44_pkgact/).

Split out from candidate/rev44_bugfixes/ per Claude team WALL-14339 (B2/C2, #1355).
Builds standalone wf_main_rev44_pkgact.json on live Main Rev 43 v3 (884f3e42) AND verifies
that patch_pkgact.json is cleanly stackable (0 conflicts) on candidate/rev44_bugfixes/.

Strictly offline: ZERO live n8n edits, ZERO Supabase writes, ZERO git ops.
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
REV44_CORE = os.path.join(ROOT, "candidate", "rev44_bugfixes", "wf_main_rev44_bugfixes.json")
PATCH_SPEC = os.path.join(OUT_DIR, "patch_pkgact.json")
CAND_FINAL = os.path.join(OUT_DIR, "wf_main_rev44_pkgact.json")
BUG45137_BUILDER = os.path.join(ROOT, "candidate", "rev43_bug45137_3", "build_rev43_bug45137_3.py")

SCRATCH_DIR = os.path.join(
    os.path.expanduser("~"),
    ".gemini", "antigravity", "brain", "9588eee5-f429-4b94-8f43-48e676f8b8e0", "scratch"
)
UNPACK_PKGACT_DIR = os.path.join(SCRATCH_DIR, "rev44_pkgact_unpacked")
UNPACK_CHILD_DIR = os.path.join(SCRATCH_DIR, "rev44_pkgact_child_unpacked")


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


def main() -> None:
    base = load_json(BASE_MAIN)
    assert base.get("versionId") == "884f3e42-d3ff-4b35-9a4b-70a0ba9fa001"

    rep = json.loads(run_cmd([
        "node", os.path.join("tools", "repack_lib.js"),
        "--base", BASE_MAIN,
        "--patch", PATCH_SPEC,
        "--out", CAND_FINAL,
    ]))
    assert rep.get("ok") is True

    # Normalize output with LF newlines cleanly
    cand = load_json(CAND_FINAL)
    write_json_lf(CAND_FINAL, cand)

    unpack_main = json.loads(run_cmd([
        "node", os.path.join("tools", "unpack_lib.js"),
        CAND_FINAL, UNPACK_PKGACT_DIR,
    ]))
    assert unpack_main.get("ok") is True and all(unpack_main["checks"].values()) and unpack_main["failures"] == []

    unpack_child = json.loads(run_cmd([
        "node", os.path.join("tools", "unpack_lib.js"),
        CHILD_SNAP, UNPACK_CHILD_DIR, "--lib", CAND_FINAL,
    ]))
    assert unpack_child.get("ok") is True and all(unpack_child["checks"].values()) and unpack_child["failures"] == []

    ops_path = os.path.join(OUT_DIR, "ops_pkgact.json")
    rev_path = os.path.join(OUT_DIR, "revert_pkgact.json")
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV44-PKGACT-REVERT", "--base", BASE_MAIN, "--cand", CAND_FINAL, "--out", rev_path])
    run_cmd(["node", os.path.join("tools", "make_revert.js"), "--package", "REV44-PKGACT-FORWARD-OPS", "--base", CAND_FINAL, "--cand", BASE_MAIN, "--out", ops_path])

    # Verify stacked compatibility onto candidate/rev44_bugfixes/ if built
    stacked_ok = False
    if os.path.exists(REV44_CORE):
        tmp_stacked = os.path.join(OUT_DIR, "_tmp_stacked.json")
        # Pass patched spec with expect_base_versionId cleared or same versionId
        stack_rep = json.loads(run_cmd([
            "node", os.path.join("tools", "repack_lib.js"),
            "--base", REV44_CORE,
            "--patch", PATCH_SPEC,
            "--out", tmp_stacked,
        ]))
        stacked_ok = bool(stack_rep.get("ok"))
        for f in (tmp_stacked, re.sub(r"\.json$", ".report.json", tmp_stacked)):
            if os.path.exists(f):
                os.remove(f)

    spec = importlib.util.spec_from_file_location("build_rev43_bug45137_3", BUG45137_BUILDER)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    base_fp, _ = mod.full_params_canon_md5(BASE_MAIN)
    cand_fp, _ = mod.full_params_canon_md5(CAND_FINAL)
    s_canon = run_cmd([sys.executable, os.path.join("tools", "verify_canon_md5.py"), CAND_FINAL])
    m_canon = re.search(r"canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)", s_canon)
    assert m_canon, f"Unexpected verify_canon_md5 output: {s_canon}"
    canon_cand = {"canon_md5": m_canon.group(1), "canon_bytes": int(m_canon.group(2))}

    base_lines = json.loads(open(os.path.join(SCRATCH_DIR, "rev43_unpacked", "library", "lines.json"), encoding="utf-8").read())
    cand_lines = json.loads(open(os.path.join(UNPACK_PKGACT_DIR, "library", "lines.json"), encoding="utf-8").read())
    lib_changed = [i for i in range(len(base_lines)) if base_lines[i] != cand_lines[i]]
    assert lib_changed == [1477], f"Expected only LIB[1477] changed, got {lib_changed}"

    base_by = {n["name"]: n for n in base["nodes"]}
    cand_by = {n["name"]: n for n in cand["nodes"]}
    nodes_changed = [nm for nm in base_by if cand_by[nm] != base_by[nm]]

    manifest = {
        "package": "REV44-PKGACT-STANDALONE-OPTIONAL",
        "strictly_offline": True,
        "split_reason": "Claude team WALL-14339 (B2/C2, #1355): design choice on whether cured ANSWER CHECK MEETS overrides UNEXHIBITED RULING card when ASK 274 K-RECHK would leave UNEXHIBITED in place.",
        "stackable_cleanly_on_rev44_bugfixes": stacked_ok,
        "base_versionId": base["versionId"],
        "candidate_sha256": sha256_file(CAND_FINAL),
        "candidate_bytes": os.path.getsize(CAND_FINAL),
        "canon_md5": canon_cand["canon_md5"],
        "full_params_canon_md5": cand_fp,
        "base_full_params_canon_md5": base_fp,
        "lib_sha16": unpack_main["lib_sha16"],
        "lib_lines_changed": lib_changed,
        "nodes_changed": nodes_changed,
        "main_V1_V5": unpack_main["checks"],
        "child_V1_V5": unpack_child["checks"],
        "ops_sha256": sha256_file(ops_path),
        "revert_sha256": sha256_file(rev_path),
    }
    write_json_lf(os.path.join(OUT_DIR, "manifest.json"), manifest)
    print(json.dumps({"ok": True, "stacked_ok": stacked_ok, "nodes_changed": nodes_changed, "canon_md5": canon_cand["canon_md5"], "lib_sha16": unpack_main["lib_sha16"]}, indent=2))


if __name__ == "__main__":
    main()
