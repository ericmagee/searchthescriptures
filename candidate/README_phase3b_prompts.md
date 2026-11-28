# PHASE3B-PROMPTS (Package B: 1A + 1B + Bidirectional 1C) — LOCAL STAGING ONLY

Zero live n8n edits and zero Supabase writes. Cleanly stacked on graded Package A (`candidate/wf_main_phase4_eff_candidate.json` sha256 `4c0bdef96616288b`, lib sha `29d1bcf0f80f102c`, 3946 lines, 82 MAP entries, engine MAP sha `218b849e8b3eb4eb` + `candidate/wf_child_phase4_eff_candidate.json` sha256 `21bc7010140e22aa`). Package B targets: `candidate/wf_main_phase4_3b_candidate.json` (lib sha `79bfc276fca02551`, 3946 lines, 82 MAP entries, engine MAP sha `5e2da81c9097eebd`) and `candidate/wf_child_phase4_3b_candidate.json`. Strictly symmetric across Defender and Challenger; zero `DG-*`/corpus/doctrine/`reasoning` edits (Rulings 382/383).

> [!IMPORTANT]
> **§27 DEPLOYMENT HOLD:** `1A`, `1B`, and `1C` modify model-facing prompts or LLM enforcer dispatch. All three are **`REQUIRES §27 DRY REGRADE BEFORE LIVE DEPLOYMENT`** and **`LIVE AND UNEXERCISED`** until dry regrades verify real-model behavior post-staging.

## 1. OBJECTIVE
Fix the remaining prompt, second-reading, and single-sample `E-ANS` noise bugs (`#42`, `#43`, `#44`, `#46`) cleanly atop Package A:
- **`1A` (`RULE E-ANS` Commitment 8 Fact Test):** Append the symmetric 458-char Commitment 8 (Isaiah 28:10) fact test to `RULE E-ANS` (`LIB[3192]`) and update `ESR_BASE` `8834 -> 9292` (`LIB[3206]`) across `Judge Enforcer Build`, `Alt Judge Enforcer Build`, and child `R2 Alt Judge Enforcer Build`. Requires quoting item rows that state/give a contested fact before disagreeing with `MEETS` when a judge grades `MISSES` on an ungiven fact. Zero Defender/Challenger asymmetry; ASK 516b placeholder untouched.
- **`1B` (`Reread Build` Prompt Hygiene on Package A `2B` Unified Stubs):** Update `LIB[3916, 3917, 3918, 3923, 3928, 3929]` serving `Reread Build`, `Alt Reread Build`, and child `R2 Alt Reread Build`:
  - Strip any `THE JUDGES' OWN POINTS AT ISSUE ENTRIES...` tail out of `JB[0]` (`LIB[3916]`) so unrelated call-0 collision points never bleed into later Reread calls.
  - Harvest `POINTS AT ISSUE` entries across all `JB` calls keyed by item `id` (`LIB[3917]`) and attach deduped entries only for the item IDs actually present in each Reread call `c` (`LIB[3928..3929]`), leaving ASK 516b `[THE ROUNDS IN FULL: ...]` valid whether `PS` is empty or non-empty.
  - Update `HEAD` (`LIB[3918]`) and display each item's non-empty send-back reason `x.reason` under `THE FIRST READING OF <id> (sent to the judge at the send-back):` right above `THE REPLACED LINE of <id>` (`LIB[3923]`), while omitting cleanly when `x.reason` is null/empty/whitespace.
- **`1C` (Bidirectional Two-Sample Enforcer Check on `E-ANS` `MISSES <-> MEETS`, `pkgES2`):** Reuse existing `* Judge Enforcer Retry Needed?` Branch 1 (`Judge Enforcer Record` -> `* Judge Enforcer Resend Build` -> `* Judge Enforcer Resend Needed?` -> `* Judge Enforcer Resend Call openrouter` -> `* Judge Enforcer Record`) across main panel, main Alt, and child R2 Alt (`0` new nodes, `3` connection edits):
  - **`* Judge Enforcer Resend Build` (`3` standalone Code nodes):** Preserve existing failed-retry half resend (`ers_k`), parse Sample 1 (`V1`) with identical `__eplSame`/`__sk` logic (independently guarding `Retry Call openrouter.isExecuted`), collect ALL bidirectional `E-ANS` `DISAGREE`s where `(grade === 'MEETS' && right === 'MISSES') || (grade === 'MISSES' && right === 'MEETS')` (`FAILS` normalized to `MISSES`), strip `POINTS AT ISSUE` from `hdr0`, group by `ITEM B<n>` (`CALL_CHARS=40000`), keep ASK 516b placeholder intact, and emit `ers_resend: true, ers_s2: true` payloads (and declare every `$()` call on line 1 per ASK 456).
  - **`* Judge Enforcer Record` (`MAP[...].p[7]` ×3 + `LIB[3456]` + `LIB[3458]`):** Load `__s2B`/`__s2R` independently of `Retry Call openrouter.isExecuted` (and filter `ers_resend && !ers_s2` for retry resends so Sample 2 never overwrites `RR`), parse Sample 2 replies via `__V2` (respecting `__eplOK` and `__sk` and prior `pkgETC`/`pkgEAW`/`pkgEAX` holds), preserve & tag on confirmation (`v2.v === 'DISAGREE' && v2.right === r1Right`), suppress to `ENFORCER HELD (pkgES2, RECORD-ONLY, not sent: ...)` (`cure_status: null` via `Send Back Build` L813 filter -> `0` send-backs, `0` `drv_uncured`) on Sample 2 disagreement, fall back safely to Sample 1 on Sample 2 HTTP error/timeout/`finish:length`/null/`NO VERDICT`, and expose `es2` metrics in `enf428` (`LIB[3458]`).

## 2. ROLES
- Planners / Audits: `@forensics-judges` (`#42`, `#44`) & `@coordinator` (`#43`, `#46`)
- Pre-build rubric: `@grader` (`#40`)
- Builder: `@builder`
- Independent Grader: `@grader`
- Coordinator / live deploy owner: `@coordinator` (only after formal `PASS`, §27 dry regrades, and explicit operator approval)

## 3. SCOPE and SEARCH
- **Main `moMxiV4Irg1uRBZN` (`426` nodes, `0` new):** `Shared Library` (`LIB[3192, 3206, 3456, 3458, 3916..3918, 3923, 3928..3929]`, `MAP[Judge Enforcer Record].p[7]`, `MAP[Alt Judge Enforcer Record].p[7]`), `Judge Enforcer Resend Build`, `Alt Judge Enforcer Resend Build`; connections `Judge Enforcer Retry Needed?[1]` -> `Judge Enforcer Resend Build`, `Alt Judge Enforcer Retry Needed?[1]` -> `Alt Judge Enforcer Resend Build`.
- **Child `MqQHRl7mQQ0z8QdT` (`155` nodes, `0` new):** `R2 Alt Judge Enforcer Resend Build` (`MAP[R2 Alt Judge Enforcer Record].p[7]` updated via `Shared Library`); connection `R2 Alt Judge Enforcer Retry Needed?[1]` -> `R2 Alt Judge Enforcer Resend Build`.
- **NOT SEARCHED:** Child workflows `SX4ZWtgHNs96uBOo` and `c7366RPLb8vdMQg6` (MCP access disabled in n8n UI; zero assumptions made).

## 4. CRITERIA and DONE (each can fail; result)
1. **Stack, repack/unpack & ASK 445 revert:** Stacked strictly on Package A; `unpack_lib.js` (`V1`–`V5`, `V1b`) `ok: true` on main & child (`lib_sha16 = 79bfc276fca02551`, `map_sha16_engine = 5e2da81c9097eebd`); `Library Check (ASK 422a)` `same: true`; `revert_phase3b_prompts.json` proven byte-for-byte on both `jsCode` and `connections` back to Package A; `61/61` `headerParameters`, `0` new computed `$()`, `0` `reasoning`/param diffs, `0` DG/corpus/doctrine/side asymmetry (Rulings 382/383). **Met (`7/7` gates).**
2. **`1A` fact test:** Exact 458-char symmetric wording + `ESR_BASE=9292` in all 3 Enforcer Build MAP entries; runtime 42373/Alt/R2 Alt parity (`+458` chars only, identical batching/ids/`rounds516`); empty->`je_skip:true`. **Met (`2/2` controls).**
3. **`1B` prompt hygiene:** All 3 Reread paths strip `JB[0]` `POINTS`, attach per-call deduped `POINTS`, show `THE FIRST READING`, update `HEAD`, handle null/`''`/whitespace `x.reason` and zero `POINTS` safely, keep ASK 516b intact. **Met (`1/1` control covering all 3 paths).**
4. **`1C` bidirectional `pkgES2`:** Wiring + ASK 456 + ASK 516b across 3 paths; 5-run stored audit matches `#44` (`101` `DISAGREE`s = `51` `MEETS->MISSES` + `50` `MISSES/FAILS->MEETS`, `64` blocks, `6` calls, `131,172` chars, `0` decoys); 3-way state machine (`skip`, confirm `MEETS<->MISSES`, hold `MEETS<->MISSES` -> `0` send-backs/`RECORD-ONLY`, retry coexistence with failed half-0, `4` fail-safes) passes on panel, Alt, child R2 Alt; `pkgEAW` early hold respected & `Reread Record` `T1` intact; multi-batch (`s2_calls=3`) partial batch-1 timeout fallback + batch-2 bare fanout + batch-3 seat-order verified. **Met (`4/4` controls + wiring gate).**
5. **Non-regression:** `tools/replay_phase2.js` exits `0` (`61/61` controls, `29/29` gates, identical sections to graded Phase 2 rev 2); `Assume Check Build` zero-diff across 5 stored runs; `Reread Record` `101/101` rows + child `R2 Alt` byte-identical to Package A. **`9/9` controls passed, `7/7` gates held.** **Met.**

## 5. WRONG-IF
Package B is wrong if: `1A` names Defender or Challenger asymmetrically or skips `ESR_BASE`; `1B` retains stale `JB[0]` `POINTS` or breaks `RX` ASK 516b regex; `1C` only checks one direction (`MEETS->MISSES` without `MISSES/FAILS->MEETS`), breaks when `Retry Call` is unexecuted or shares calls with failed retry halves, holds `pkgEAW`/`pkgEAX`/`pkgETC` twice, drops Sample 1 on Sample 2 error/timeout, or produces any `0 != send-back` leak on held items; or `revert_phase3b_prompts.json` fails to restore `connections` as well as `jsCode`:
- **Known-good (`42373`, `43103`, `42528`, `42071`, `41822`):** `101/101` `E-ANS` `DISAGREE`s match `#44`; `Assume Check Build` & `Reread Record` show `0` regression.
- **Known-bad / synthetic:** All 4 Sample 2 failure modes fall back safely to Sample 1; all 4 flip-to-hold directions reduce `E-ANS` send-backs to `0` (`RECORD-ONLY`).
- **Negative control (harness can fail):** `node tools/replay_phase3b_prompts.js --cand candidate/wf_main_phase4_eff_candidate.json --cand-child candidate/wf_child_phase4_eff_candidate.json --out replay/phase3b_negative_check` exits **`1`** (`4/7` gates, `2/9` controls pass).

## 6. RUN EVIDENCE
Not yet deployed live. Offline replay passes **`9/9` controls, `7/7` gates** (`POS_EXIT=0`, `NEG_EXIT=1`) + nested `61/61` Phase 2 controls (`29/29` gates). Because `1A`, `1B`, and `1C` alter LLM-facing prompts/dispatch, every live change is **`REQUIRES §27 DRY REGRADE BEFORE LIVE DEPLOYMENT`** and **`LIVE AND UNEXERCISED`** until post-staging §27 dry regrades (e.g., against stored runs including `42373` / `41822`) verify real-model outputs and two live runs confirm zero ASK 516b / Retry / Record regressions.

## 7. INPUTS & DELIVERABLES
- **Inputs (read-only):** `candidate/wf_main_phase4_eff_candidate.json`, `candidate/wf_child_phase4_eff_candidate.json`, `inputs/*`.
- **Upgraded shared tools (extending Package A tools with `map_edit` and `connection` support):**
  - `tools/repack_lib.js` (`16,307` B, sha256 `4859cd6fb8f2c4d66c3ec00479f7f6628cfacc3e0447ca98136ef366eef1d7e5`)
  - `tools/make_revert.js` (`3,503` B, sha256 `9534f33cbed1150f222a6fb1393c80ad60c4e82409c0208cbb07857762bf46a0`)
  - `tools/diff_package.js` (`3,752` B, sha256 `db4ce87c0e42e54a4fb4fae64d9505935137bb94e9cdf6ffb0a8b5f0ae352476`)
- **Package B Deliverables (`Debate_Engine/`):**
  - `candidate/build_patch_phase3b.js` (`25,733` B, sha256 `ca26e1eb0f20bbb1ae43ec682e67378e4129200a5f5f85cedbe3a1b8a820e1ed`)
  - `candidate/patch_phase3b_prompts.json` (`39,244` B, sha256 `192e79f88d0b9d7eae3331a8a89dc02853d7817c45a3a4d67963e3fce7867d4b`)
  - `candidate/wf_main_phase4_3b_candidate.json` (`6,647,557` B, sha256 `6a04407bd38c751f4b0efd78cb41706e1a2586dd8f20ed47407109bd5d4ce8b5`)
  - `candidate/wf_child_phase4_3b_candidate.json` (`241,198` B, sha256 `88f8ca0c61f1facb33b81f90363ff5b208e4cd9289835e34c15277f9894aa927`)
  - `candidate/wf_main_phase4_3b_candidate.report.json` (`11,886` B, sha256 `aecee596eef6acc6cf5f98c5cd9d26bcf1bacec234e7e2fafa5c6f1f0203a58d`)
  - `candidate/revert_phase3b_prompts.json` (`1,429,414` B, sha256 `52f646de8c378c379260c2b584234ddf8e2cac2e72b434c068027a6bc8838f4c`)
  - `candidate/shared_library_phase3b_candidate.js` (`1,380,476` B, sha256 `88563a56cfd4ed376838ec877e0ab29fead199e20c1da02b057bb17809358a1d`)
  - `candidate/DIFF_phase3b_prompts.md` (`41,412` B, sha256 `9f9b9209ca38854a222517929d34d29eb15af454d8d125289ff844a1605207b`)
  - `tools/replay_phase3b_prompts.js` (`64,016` B, sha256 `a421b0b23c8ce636736a39817286403a18829419b771cd8c5b2371c1f9594040`)
  - `replay/phase3b_prompts_replay_report.json` (`7,722` B, sha256 `76e96f4df097f3812aa3688d3e8ab4860329a3b27a64d3ff7e2a2146230642bd`)
  - `replay/phase3b_prompts_replay_report.md` (`5,369` B, sha256 `99b110503d74463544875d1a473223fb419f8c21a9f81fa8c3fb9f3b`)

## 8. STEPS (reproduce locally)
```powershell
node candidate/build_patch_phase3b.js
node tools/repack_lib.js --base candidate/wf_main_phase4_eff_candidate.json --patch candidate/patch_phase3b_prompts.json --out candidate/wf_main_phase4_3b_candidate.json --child candidate/wf_child_phase4_eff_candidate.json --child-out candidate/wf_child_phase4_3b_candidate.json
node tools/export_lib.js candidate/wf_main_phase4_3b_candidate.json candidate/shared_library_phase3b_candidate.js
node tools/make_revert.js --package PHASE3B-PROMPTS --base candidate/wf_main_phase4_eff_candidate.json --cand candidate/wf_main_phase4_3b_candidate.json --base-child candidate/wf_child_phase4_eff_candidate.json --cand-child candidate/wf_child_phase4_3b_candidate.json --out candidate/revert_phase3b_prompts.json
node tools/diff_package.js --title "PHASE3B-PROMPTS (Package B: 1A + 1B + 1C on Package A) exact diff" --report candidate/wf_main_phase4_3b_candidate.report.json --revert candidate/revert_phase3b_prompts.json --out candidate/DIFF_phase3b_prompts.md --files candidate/wf_main_phase4_3b_candidate.json,candidate/wf_child_phase4_3b_candidate.json,candidate/patch_phase3b_prompts.json,candidate/revert_phase3b_prompts.json,candidate/shared_library_phase3b_candidate.js
node tools/replay_phase3b_prompts.js
node tools/replay_phase3b_prompts.js --cand candidate/wf_main_phase4_eff_candidate.json --cand-child candidate/wf_child_phase4_eff_candidate.json --out replay/phase3b_negative_check
```

## 9. RULES READ
`operational_doc` v148 (§0, §2, §12, §27, §29, §30); 30 `compaction_read` drift guards (Rulings 382/383 intact); `engine_manual_parts` `11.1`, `11.2`, `15.0`.
