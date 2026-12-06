# Revision 50 Offline Candidate (`candidate/rev50_fixes/`, `v2`)

Strictly offline candidate built on live Main Revision 49 (`live_snapshots/wf_main_rev49_readback.json`, `moMxiV4Irg1uRBZN`, `versionId 3bfffdc6-51dd-4210-9edd-479f6fd8b918`, `lib_sha16 f5556aace46fd60f`, `canon_md5 d8330f4bb6291d8945e005a61a3d377c`). Zero live n8n edits, zero Supabase writes, zero git ops, zero live debate runs.

## Summary (MEASURED)

- **Main Candidate:** `candidate/rev50_fixes/wf_main_rev50_fixes.json`
  - `nodes_count`: `508` (connections 100% untouched)
  - `nodes_changed` (`3`): `Assume Check Build`, `Init with Guards`, `Shared Library`
  - `lib_lines`: `3,953` (`17` lines modified in place: `0`-based indices `[30, 145, 631, 766, 1270, 1282, 1315, 1359, 1477, 1530, 1548, 1677, 1748, 1830, 1921, 2495, 2508]`; `49` MAP sources changed)
  - `lib_sha16`: `f5556aace46fd60f` -> `288d1e26b88d58f6`
  - `canon_md5`: `d8330f4bb6291d8945e005a61a3d377c` -> `c775fcf1dd2dfe57e91c11b67b873b9b` (`canon_bytes`: `3,569,895`; `full_params_canon_md5`: `1ab9c28e0991940194094ef5e0c736f7`)
  - `unpack_lib.js` V1..V5: `ALL PASS` (Main `V1/V1b/V2/V2b/V3/V4a/V4b/V5` + Child `wf_child_rev27_readback.json` `V4b/V5`)
  - **Rulings 382 & 383 Isolation:** Challenger `csys` is 100% byte-identical (`7,552` chars).
- **Direct LLM Call / PPJ / Cure / Child:** `0` edits required (`REV50-7` Grok cache audited in `#1632`: no `x-grok-conv-id` propagation defect).
- **Atomic Per-Package Reverts (`6 -> 0`):** Every package (`pkg1_bns_unquoted` through `pkg6_oracle_residuals`) builds cleanly in isolation and round-trips to exact base `canon_md5 d8330f4bb6291d8945e005a61a3d377c`.
- **Offline VM & Stored-Run Replay (`verify_rev50_fixes.js`):** **`35 PASS, 0 FAIL`** against real Run `45808` and Run `45763` artifacts + negative controls + all 5 `#1640` `v2` adversarial regressions (including full Run `45763` all-seated-judges `L2C.tagWords` sweep: `0` diffs on Judge `1348`).

## Packages

1. **`REV50-1` (`pkg1_bns_unquoted`, `revert_pkg1_bns_unquoted.json`) -- `NEW-45808-A`:**
   - `Assume Check Build` L8 (`vp4Quotes`) & L27 (`vp524Verses`): extract unquoted `[L1]`/`[L3]` verse lines (`>=18` chars, `>=4` words, excluding bare refs and meta-prose). Eliminates `0/6` `DR3` blindness (`base=[0,0,0,0,0,0] -> cand=[11,13,10,9,13,9]`, `#71349/#71350 -> POSSIBLY STATED`) while keeping genuine `#71353` (`Mary is of the house or seed of David`) caught (`NAMES SCATTERED`).
   - `LIB[1530]` (`bnsRefuse2024`): checks whether the `CHANGE TO` ruling ground (excluding `-- MEETS:` opponent quotation terminated before ANY field header `WHY IT FAILS|GROUND|POINT|FAILS|RULE|APPLIED|FROM|DECIDES` or end-of-line per `#1640` Defect #2, plus explicit `without/rather than assuming...` disclaimers) still cites the `BOTH NOT STATED` fact (allowing `qwen4max #71581` while blocking lines citing the unstated fact in `-- GROUND:` or `-- POINT:`).
   - `LIB[1748]` (`gateItems2024`): deduplicates same-line `NOT APPLIED` gate items (`argon` `G1/G2` on `D3 vs C3` -> single item `E-APPLY S2, S16`, preserving `bns: true`).
   - `LIB[1830]` (`gateCure2024`): closes the `GATE KEEP` loophole when the retained original line itself still rests on a `BOTH NOT STATED` fact (while preserving `KEEP` when the original line is clean, e.g. `UNDERDETERMINED`).
2. **`REV50-2` (`pkg2_b7_parseac`, `revert_pkg2_b7_parseac.json`) -- `NEW-45808-B`:**
   - `LIB[2495]` (`B7.chkTo`), `LIB[2508]` (`B7.parseAc`), `LIB[1477]` (`__acP`), `LIB[1677]`, `LIB[1921]`: adds negative lookahead `(?!\s*:)` to `-- (MEETS|MISSES|FAILS)\b` so `-- MEETS: [CR3]` 4-part layer labels never trigger false `E-GATE B7` fires (`qwen4max #71561-#71563`: `3 -> 0` false fires; genuine `-- MEETS` still fires).
3. **`REV50-3` (`pkg3_pkgrcd_dual_side`, `revert_pkg3_pkgrcd_dual_side.json`) -- `NEW-45808-C`:**
   - `LIB[1477]` (`pkgRCD` `6.4e-1b`) & `LIB[631]` (`krulMatch`): reads `NAMED BY:` + `CLAIM:` round markers BEFORE `cands.length===1` vs `>1` (per `#1640` Defect #3), rejecting bare `[CR3]` Defender cards on Challenger-only spare (even with no sibling Challenger card) and bare `[DR3]` Challenger cards on Defender-only spare, while sparing `grok 1352` dual-side `Premise 6` (`#71689`).
4. **`REV50-4` (`pkg4_klb_unquoted`, `revert_pkg4_klb_unquoted.json`) -- `NEW-45808-D`:**
   - `LIB[766]` (`lbFoot`) & `LIB[30]` (`PRS.footLocal`): recognizes unquoted `[L1]`/`[L3]` verse lines (`>=18` chars, `>=4` words, case-insensitive verse dedup + `gives|says|states|reads|writes` paraphrase exclusions per `#1640` Minor #4), reducing Run `45808` false `K-LB` blocks from `7/12` (`30` rows across `5` judges) to `0/12` while keeping all floating-block negative controls caught.
   - `LIB[1270]` (`cureSet`) & `LIB[1282]` (`cureCountHeld`, `BB-7417`): guards `K-LB` with `enfLive(x)` so `TRIAL` `K-LB` never blocks `CORRECTED COUNT` (while `LIVE` count items still enforce `BB-7417`).
5. **`REV50-5` (`pkg5_chatgpt_housekeeping`, `revert_pkg5_chatgpt_housekeeping.json`) -- `NEW-45808-E`:**
   - `LIB[1315]` (`cureRecompute`): preserves original `-- POINT: P<n>` on synthetic/restated retraction lines (`PTS506` faults `2 -> 0`, `#71739/#71740`).
   - `LIB[1359]` (`cureRecompute`): syncs `WHICH HOLDS` in full 4-part `WHL507`-compliant form (`MEETS: [CURED] "..."`) on cure verdict flip (`WHL507` faults `1 -> 0`, `SCK624` `0`, `#71741`).
   - `LIB[1548]` (`cureRewrite` `__fixSV`): supersedes stale opening `BROKEN`/`HELD`/`PARTIAL` summary prose even after `cureCorrected` pre-mutated `F0.verdict_tag`, skipping `^CONTRADICTIONS\s*:` header lines when locating the opening line (per `#1640` Minor #5).
   - `LIB[1477]` (`pkgRCD` `6.4e-7`): updates stale `<pair> is <oldGrade>` mentions inside untouched `RULING` `APPLIED:` lines using `sbLabel(c.to)` sid attribution (`chatgpt 1350` `D6 vs C1 is underdetermined` -> `D6 vs C1 is CHALLENGER LINK BROKEN (updated after G2; pkgRCD)`).
   - `LIB[145]` (`L2C.tagWords`): runs existing quoted-word fallback FIRST, then extracts plain-ASCII Greek/Hebrew/Aramaic transliterations requiring an explicit lexical noun (`word|verb|noun|term|root|lemma|...`, per `#1640` Defect #1; `0` diffs across all Run `45763` seated judgments incl. Judge `1348`; `chatgpt #71744/#71745` `synerchomai` -> `COUNTED` / `CURED`; bogus word -> `NOT COUNTED`).
6. **`REV50-6` (`pkg6_oracle_residuals`, `revert_pkg6_oracle_residuals.json`) -- `REV49-5` Minor Residuals:**
   - `Init with Guards` L32 (`GUARDHOLD`, Defender-only): hardens `Matthew 1:20` vocative preservation when echoing opponent snippets in `CR2`, verse-number verification (`Luke 1:41` vs `1:42`), and zero new verses in `CR4` (`Luke 3:27`).

## Rebuild & Verify Commands (Offline)

```powershell
python candidate/rev50_fixes/build_rev50_fixes.py
node candidate/rev50_fixes/verify_rev50_fixes.js
python tools/verify_canon_md5.py candidate/rev50_fixes/wf_main_rev50_fixes.json
```
