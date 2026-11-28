# PHASE4-EFFICIENCY (Package A: 2A + 2B + 2C) — LOCAL STAGING ONLY

Zero live n8n edits and zero Supabase writes. Built on published live baseline `live_snapshots/wf_main_live_draft_90b28664.json` (`activeVersionId = 90b28664-7de4-4ada-9172-3c652bb761ab`, lib sha `05af59128eb40a64`, 3910 lines, 76 MAP entries) and `live_snapshots/wf_child_live_draft_90938225.json` (`activeVersionId = 90938225-0054-4316-8a0c-aa6a8ebedb06`). Candidate targets: `candidate/wf_main_phase4_eff_candidate.json` (lib sha `29d1bcf0f80f102c`, 3946 lines, 82 MAP entries, engine MAP sha `218b849e8b3eb4eb`) and `candidate/wf_child_phase4_eff_candidate.json`. Zero prompt, model, `reasoning`, or behavioral changes; Rulings 382/383 strictly preserved.

## 1. OBJECTIVE
Reduce per-execution CPU/JSON-parse memory overhead and duplicate maintenance without altering any debate, judge, enforcer, reread, or prompt output:
- **`2A` (`Shared Library` `/*MIDX*/` + `/*LIDX*/` selective byte-offset slicing):** Eliminate repeated 1.3 MB `JSON.parse(/*LIB*/)` + `JSON.parse(/*MAP*/)` calls across all 130 pre-existing main loader sites (`91` nodes) + `14` child loader sites (plus the `6` new `2B` stubs = `150` sites total). Cuts parsed JSON bytes on main by **94.86%** (`169,815,880 B -> 8,730,457 B`) and combined by **93.76%** (`188,103,744 B -> 11,737,976 B`). Zero cross-node `globalThis` assumptions; every stub runs in a fresh isolated `new Function` scope. `Library Check`, `Library Sha (ASK 422a)`, child `Library Check (ASK 422a)` (`same: true`), ASK 578 (`pass.lib`), and ASK 661 headers remain intact.
- **`2B` (Consolidate 6 standalone `Reread Build`/`Record` nodes into `Shared Library` `/*MAP*/` stubs):** Move shared `Reread Build` (20 shared lines, `LIB[3910..3929]`) and `Reread Record` (16 shared lines, `LIB[3930..3945]`) logic into `Shared Library` (keeping `LIB[0..3909]` unchanged), add 6 `/*MAP*/` entries (`Reread Build`, `Alt Reread Build`, `R2 Alt Reread Build`, `Reread Record`, `Alt Reread Record`, `R2 Alt Reread Record`), and convert the 6 standalone nodes (4 main, 2 child) into Form-3 indexed stubs with full ASK 456 `if(false){...}` `$()` declarations. Child non-target `Reread Record` (`pass.h["Reread Record"]`) is untouched. `__MAPEXTRA422` (`["REFP","Alternate Merge CPD"]`) is unchanged.
- **`2C` (`Assume Check Build` single-pass transcript parsing):** Extract cached per-round parser `vp4Round(t)` shared by `vp4All` and `vp4List` (and eliminate `.slice(0)` in `vp4G1`), reducing `UNSUPPORTED-L4 PREMISES` transcript parses across the 5 stored runs from `24` (`4-5`/run) to `15` (`3`/run, once per `gr1`, `gr2`, `cr3`), while leaving `vp525R2` `STEP:` parsing (`cr2`) untouched and guaranteeing 100% byte-identical output.

## 2. ROLES
- Planner: `@forensics-code` (#41)
- Pre-build rubric: `@grader` (#40)
- Builder: `@builder`
- Independent Grader: `@grader` (not the builder)
- Coordinator / live deploy owner: `@coordinator` (after formal `PASS` and explicit operator approval)

## 3. SCOPE and SEARCH
- **Main `moMxiV4Irg1uRBZN` (`426` Code+non-Code nodes, `97` Code nodes updated in `revert_phase4_efficiency.json`):** `Shared Library`, `Assume Check Build`, `Reread Build`, `Alt Reread Build`, `Reread Record`, `Alt Reread Record`, plus all `91` existing loader nodes (`130` pre-existing sites). `Library Check` and `Library Sha (ASK 422a)` untouched.
- **Child `MqQHRl7mQQ0z8QdT` (`155` nodes, `16` Code nodes updated in `revert_phase4_efficiency.json`):** `R2 Alt Reread Build`, `R2 Alt Reread Record`, plus all `14` existing child stubs. Child `Reread Record` (`pass.h["Reread Record"]`) and `Library Check (ASK 422a)` untouched.
- **NOT SEARCHED:** Child workflows `SX4ZWtgHNs96uBOo` and `c7366RPLb8vdMQg6` (MCP access disabled in n8n UI; zero assumptions made).

## 4. CRITERIA and DONE (each can fail; result)
1. **Live baseline & ASK 445 stack:** Base is `wf_main_live_draft_90b28664.json` + `wf_child_live_draft_90938225.json`; `revert_phase4_efficiency.json` proven byte-for-byte on all `97` main and `16` child changed nodes; `61/61` `headerParameters` preserved; zero new computed `$()`; zero DG/corpus/doctrine/prompt/model/`reasoning` edits. **Met.**
2. **Unpack & structural integrity (`V1`, `V1b`, `V2`, `V2b`, `V3`, `V4a`, `V4b`, `V5`):** Round-trip identity, exact `/*MIDX*/`/`/*LIDX*/` byte-offset verification (`V1b`), ASK 661 header SHA & line count (`3946`), `82/82` MAP entries rebuild to exact `n`, all `82` MAP sources + `195` main + `60` child Code nodes compile, all `95` main + `16` child stubs rebuild identically via `/*MIDX*/`/`/*LIDX*/`. **Met.**
3. **`2A` isolation, tamper fail-closed & benchmark:** All `150` loader sites execute in fresh isolated `new Function` scope with identical source rebuild; `Library Check`, `Library Sha (ASK 422a)`, and child `Library Check (ASK 422a)` (`same: true`) pass; 1-byte tamper in `/*LIB*/` fails closed (`pkgLIB2` main / `pkgLIB1` child), 1-byte tamper in header fails (`pkgLIB2`), 1-byte tamper in used `/*LIDX*/` slice fails (`pkgLIB:`), missing `/*MIDX*/` fails (`pkgLIB:`). Benchmark: `188,103,744 B -> 11,737,976 B` (`93.76%` overall; `94.86%` main), wall ms `241.43 ms -> 158.47 ms`. **Met.**
4. **`2B` consolidation & ASK 456 Read-Line Gate:** All 6 consolidated Reread nodes are stubs whose rebuilt sources match live byte-for-byte, `if(false){...}` declares every `$()` node read (plus `Alternate Pass In` in child), `101/101` `E-REREAD` rows + `Reread Build` synthetic prompts give zero diffs. **Met.**
5. **`2C` single-pass parsing:** 100% byte-identical `Assume Check Build` outputs across all 5 stored runs + NULL/empty/missing-heading/duplicate-heading/`STEP:` edge cases; parse calls reduced `24 -> 15` (`<= 3`/run). **Met.**
6. **Non-regression:** `tools/replay_phase2.js` against candidate exits `0` (`61/61` controls, `29/29` gates, identical sections to graded Phase 2 rev 2); Phase 3A `Panel Check` & `LIB[3562]` `dlu523RR` unchanged. **`18/18` controls passed, `7/7` gates held.** **Met.**

## 5. WRONG-IF
Package A is wrong if any rebuilt MAP/stub source differs by even 1 byte from live baseline, any isolated stub execution fails, any tamper fails to fail closed, any ASK 456 declaration is missing, or any Phase 2 / Phase 3A / `Assume Check Build` / `Reread` output changes:
- **Known-good (`ODV1-42373-tg0w4edj`):** Assume Check (`15` premises, `60` presses, `prompt_sha256 = ff7e92d22372c935`) and all `7` reread rows preserved with zero diffs.
- **Known-bad (`ODV1-43103-gkg7el4e`, `ODV1-41822-nnfywk74`):** Phase 2 `29/29` gates + `101/101` E-REREAD parity identical.
- **NULL / Edge:** NULL Final Output, empty rounds, missing/duplicate headings match live byte-for-byte.
- **Negative check (harness can fail):** `node tools/replay_phase4_efficiency.js --cand live_snapshots/wf_main_live_draft_90b28664.json --cand-child live_snapshots/wf_child_live_draft_90938225.json --out replay/phase4_eff_negative_check` exits **`1`** (`4/7` gates fail, `8/18` controls fail).

## 6. RUN EVIDENCE
Not yet deployed live. Note: `2A`/`2B`/`2C` are 100% deterministic pure-JS optimizations verified across all `150` isolated loader sites, `101` stored `E-REREAD` rows, all `5` stored runs, and `61` Phase 2 controls. Still **`LIVE AND UNEXERCISED`** in live n8n executions until two post-deploy runs verify `Library Check`, `Library Sha (ASK 422a)`, `Library Check (ASK 422a)`, `Assume Check Build`, `Reread Build`, and `Reread Record`.

## 7. INPUTS & DELIVERABLES
- Inputs (read-only): `live_snapshots/wf_main_live_draft_90b28664.json`, `live_snapshots/wf_child_live_draft_90938225.json`, `inputs/*`.
- Tooling updated: `tools/libcore.js`, `tools/unpack_lib.js`, `tools/repack_lib.js`.
- New Package A files: `candidate/build_patch_phase4_eff.js`, `candidate/patch_phase4_efficiency.json`, `candidate/wf_main_phase4_eff_candidate.json`, `candidate/wf_child_phase4_eff_candidate.json`, `candidate/revert_phase4_efficiency.json`, `candidate/shared_library_phase4_eff_candidate.js`, `candidate/DIFF_phase4_efficiency.md`, `candidate/README_phase4_efficiency.md`, `tools/replay_phase4_efficiency.js`, `replay/phase4_eff_replay_report.{json,md}`, `replay/phase4_eff_negative_check.{json,md}`.

## 8. STEPS (reproduce locally)
```powershell
node candidate/build_patch_phase4_eff.js
node tools/repack_lib.js --base live_snapshots/wf_main_live_draft_90b28664.json --patch candidate/patch_phase4_efficiency.json --out candidate/wf_main_phase4_eff_candidate.json --child live_snapshots/wf_child_live_draft_90938225.json --child-out candidate/wf_child_phase4_eff_candidate.json
node tools/export_lib.js candidate/wf_main_phase4_eff_candidate.json candidate/shared_library_phase4_eff_candidate.js
node tools/make_revert.js --package PHASE4-EFFICIENCY --base live_snapshots/wf_main_live_draft_90b28664.json --cand candidate/wf_main_phase4_eff_candidate.json --base-child live_snapshots/wf_child_live_draft_90938225.json --cand-child candidate/wf_child_phase4_eff_candidate.json --out candidate/revert_phase4_efficiency.json
node tools/diff_package.js --title "PHASE4-EFFICIENCY (Package A: 2A + 2B + 2C) exact diff" --report candidate/wf_main_phase4_eff_candidate.report.json --revert candidate/revert_phase4_efficiency.json --out candidate/DIFF_phase4_efficiency.md --files candidate/build_patch_phase4_eff.js,candidate/patch_phase4_efficiency.json,candidate/wf_main_phase4_eff_candidate.json,candidate/wf_child_phase4_eff_candidate.json,candidate/revert_phase4_efficiency.json
node tools/replay_phase4_efficiency.js
node tools/replay_phase4_efficiency.js --cand live_snapshots/wf_main_live_draft_90b28664.json --cand-child live_snapshots/wf_child_live_draft_90938225.json --out replay/phase4_eff_negative_check
```

## 9. RULES READ
`operational_doc` v148 (§0, §2, §12, §27, §29, §30); 30 `compaction_read` drift guards (Rulings 382/383 intact); `engine_manual_parts` `11.1`, `15.0`.
