# Wave M (`debate-engine-ts v0.22.0`) Old-vs-New Served Sentence & Twin-File Manifest

- **Target Engine Version:** `0.22.0` (strictly offline local candidate; zero live deploys, zero live DB/n8n writes, zero git push)
- **Canonical / Vercel Twin Mirror Parity:** `44/44` runtime `.ts` files byte-identical (`manifest_sha256_16 = a31b021932710ace`)
- **Governance Alignment:** Claude `WALL-15092`/`15093`/`15099` Pure Tally (`G2`: `DEFENDER LINK BROKEN` -> `CHALLENGER`, `CHALLENGER LINK BROKEN` -> `DEFENDER`, `UNDERDETERMINED`/`STANDS` -> `SPLIT`, no second award on open collisions; `ANSWER CHECK` visibility-only) + Decision 2 (Option A sole live rule preserving `ASK 586` Keystone Lock & `ASK 488` unanimous `derive_debate_outcome`, unified with `WALL-15080 3b & 4(i)` unbroken `0v0 HELD` rule) + `WALL-15074` / `WALL-15075` / `WALL-15080` / `WALL-15084` / `WALL-15093` (`G1..G6`, `N1`) + `WALL-15099` (`V1` non-ruling tally guard across Cure & Send-Back + `V2` rejected misaligned tally never overrides `0v0 HELD -> DEFENDER WINS` & dead `c > d` prompt clauses removed) + Operator Option 1 Enforcer Mantra (`2026-12-09 15:51 CST`) + `WALL-15067` `P1..P4` & `B7`.
- **Neutrality & Hygiene:** Rulings 382/383 `0` corpus/DG leaks into judge/enforcer/challenger prompts; plain Challenger `csys` 100% byte-identical (`8,866` chars, `sha256_16 = 583d67a691dd35e7`); `04.0 NO REASONING FIELD` (`0` violations); `0` em/en dashes; `0` operator personal names (`operational_doc s0(7)`).

---

## 1. Exact Twin Runtime File Map (16 Modified Runtime Pairs, 44/44 Synced)

Every modified canonical runtime file under `supabase/functions/debate-engine-ts/` is synced byte-for-byte to its twin under `vercel-dashboard/engine/`:

| # | Canonical Source Path | Vercel Mirror Twin Path | Wave M Scope |
|---|---|---|---|
| 1 | `supabase/functions/debate-engine-ts/core/contracts.ts` | `vercel-dashboard/engine/core/contracts.ts` | Bump `SERVICE_VERSION`: `'0.21.0'` -> `'0.22.0'` |
| 2 | `supabase/functions/debate-engine-ts/core/cure.ts` | `vercel-dashboard/engine/core/cure.ts` | Register `'K-TALLY': 'LIVE'` in `ENF_STATUS`, add `'K-TALLY'` to `SOFT_CURE_QUESTION_RULES` (non-evicting `G6`), `extractWhichHoldsSide` / `parseRoundTally` / `checkKTally` (strict pure-tally `G2` `GRADE_ALIGNMENT` + `allowMissingForLegacy = false` default `G4`) / `isPureTallyLine` (`V1`) / `mergeRevisedTallyForCureCheck`, and deterministic `checkKTally` re-verification on cure (`G6`) |
| 3 | `supabase/functions/debate-engine-ts/core/enforcer_parse.ts` | `vercel-dashboard/engine/core/enforcer_parse.ts` | Expand `[BVKYHZPRS]` -> `[BVKYHZPRST]` at all 5 sites (`L7, L12, L80, L135, L220`) for `E-TALLY` (`T<seq>.1`) |
| 4 | `supabase/functions/debate-engine-ts/core/panel_cure_audit.ts` | `vercel-dashboard/engine/core/panel_cure_audit.ts` | Add `allowMissingRoundTally?: boolean` legacy replay option (`G4`) + `WALL-15099 V1/N2` tally-isolation guard in `applyCureReplyEdits` (`K-TALLY`-only bypasses Steps 1-3; mixed excludes `K-TALLY` from Steps 1-3; Step 4 persists verified `ROUND TALLY` only) |
| 5 | `supabase/functions/debate-engine-ts/core/panel_pipeline.ts` | `vercel-dashboard/engine/core/panel_pipeline.ts` | Part A (`pkgRCD` Step 4b/5b standing & result sync, `qwen4max 1397` tail markers) + Part B (`E-TALLY` extraction + `WALL-15075` vote-preservation hold + exempt from `ENFORCER_FOUR_LAYER_RULES` `G3`, `K-TALLY` required on live `v0.22.0` `G4`, `V1` `K-TALLY`/`E-TALLY` non-ruling isolation in `runCureEvaluate` & `runRereadAndGate`, `V2` `checkKTally`-gated `rd386` inputs & pure unbroken `0v0 HELD -> DEFENDER WINS` with dormant `tallyOption` removed `G5` + Draft `BAR`) |
| 6 | `supabase/functions/debate-engine-ts/core/prompt_rules.ts` | `vercel-dashboard/engine/core/prompt_rules.ts` | Part A `P1` Matt 1:18/1:25 joined-row lead in `REV49_ORACLE_HARDENING_DIRECTIVE` `(7)` |
| 7 | `supabase/functions/debate-engine-ts/core/sendback.ts` | `vercel-dashboard/engine/core/sendback.ts` | Part A `collapseDuplicateGroundMarkers` (`sol 1398`) + Part B `r === 'E-TALLY'` -> `'SOFT'` in `classifySendBackEvictionTier` + `WALL-15099 V1` `E-TALLY`/`K-TALLY` guard in `sbApply` (blocks non-tally `orig`/`to`, `forced_add`, and misaligned tally replacements) |
| 8 | `supabase/functions/debate-engine-ts/handlers/score_panel.ts` | `vercel-dashboard/engine/handlers/score_panel.ts` | Part B `seatHeldYieldsDefenderWin` aligned with `rd386` (Option A `ASK 586`/`ASK 488` preserved; unbroken `0v0 HELD` -> `DEFENDER WINS`; `HELD` never yields `CHALLENGER WINS`) |
| 9 | `supabase/functions/debate-engine-ts/orchestrator/runner.ts` | `vercel-dashboard/engine/orchestrator/runner.ts` | Part A `BUG-TS11-ENGINE-ATTR` stage-aware `resolveStageErrorEngine` wired into `recordDebateError` |
| 10 | `supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts` | `vercel-dashboard/engine/orchestrator/stages_panel.ts` | Part A `P4` send-back `finish_reason`/`output_tokens` + `RECORD-ONLY` `E-SB-FIN` row |
| 11 | `supabase/functions/debate-engine-ts/orchestrator/stages_persist.ts` | `vercel-dashboard/engine/orchestrator/stages_persist.ts` | Part A `BUG-TS11-RESUME-PERSIST` salvage replacement + `resolveStageErrorEngine`; Part B unified unbroken-chain tie notice (`WALL-15080 3c`) |
| 12 | `supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts` | `vercel-dashboard/engine/orchestrator/stages_rounds.ts` | Part A `BUG-TS9-SI-FP` residual `ch:v:` colon normalization + Grok close-chal settle delay `3_000 -> 15_000` |
| 13 | `supabase/functions/debate-engine-ts/orchestrator/transports.ts` | `vercel-dashboard/engine/orchestrator/transports.ts` | Part A `recordDebateRow` `existing`/`salvage_replaced` + `P4` `finish_reason` on `call_costs` |
| 14 | `supabase/functions/debate-engine-ts/orchestrator/types.ts` | `vercel-dashboard/engine/orchestrator/types.ts` | Part A optional `salvage_replaced`, `CallCostEntry.finish_reason`, `sb_finish_reason`/`sb_output_tokens` |
| 15 | `supabase/functions/debate-engine-ts/prompts/intake_prompts.ts` | `vercel-dashboard/engine/prompts/intake_prompts.ts` | Part A Operator Option 1 mantra (`CLOSE_ENFORCER_SYS`) + `P1` (`REV50_GUARDHOLD`) + `P2` (`D4_USER_TEMPLATE` Oracle-only link-round check) + `B7` (`buildSynthesisUserPrompt` `[CR1]..[DR4]` round labels) |
| 16 | `supabase/functions/debate-engine-ts/prompts/panel_prompts.ts` | `vercel-dashboard/engine/prompts/panel_prompts.ts` | Part A Operator Option 1 mantra (`ENFORCER_FOLLOWUP_SYS` + `buildEnforcerSystemPrefix` + `JUDGE_ENFORCER_USER_ROLE_REMINDER`) + Part B Triple-Copy Mirror Lock (`G2` Pure Tally), `ROUND TALLY`/`TALLY TOTAL`/`FINAL`, Option A Line 2 `RESULT:` & `WHOLE POSITIONS` (grade-changing clauses removed `G1`), `K-TALLY` map, non-vote `RULE E-TALLY` (rules (1)-(2) pure-tally grade alignment only, `E-TALLY` excluded from `RULE FOUR-LAYER PROOF` `G3`), and fail-closed `applyDraftRulebookPatches()` anchor |

### Companion Offline SQL Drafts & Self-Contained Replay Fixtures (`N1`)

- `candidate/wave_m_v0220/fix_record_debate_row_salvage.sql` (`BUG-TS11-RESUME-PERSIST`, asserts `prosrc_md5 = 'b6e8e6385ad467181170b187e7b2a39e'`, preserves `ASK 494 A2` grants)
- `candidate/wave_m_v0220/backfill_run11_from_checkpoint.sql` (`WALL-15067 P3` Run 11 `daf1d925-6df5-4ac0-92b4-0c02b28e8265` checkpoint backfill)
- `candidate/wave_m_v0220/fixtures/run_ts6_judgments.json` .. `run_ts11_judgments.json` (`N1` `operational_doc s29 INPUTS IN GIT`: 6 self-contained uniform-schema JSON fixtures carrying all 18 stored rows `1382..1399` with full embedded `verdict_raw`, consumed directly by `tests/phase19_wave_m_part_b.test.ts` `WM-B6` with zero `inputs/` dependency)

---

## 2. Exact Old-vs-New Served Prompt Sentences (Wave M Part B -- `prompts/panel_prompts.ts` & `orchestrator/stages_persist.ts`)

### 2.1 Commitment 8 (`How the case is judged`) -- TRIPLE-COPY MIRROR LOCK (`PANEL_METHOD_TOP`, `POSTURE_PART2`, `JUDGE_ENFORCER_JAGR`)

- **OLD (all 3 copies):**
  > `How the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links.`
- **NEW (byte-identical across all 3 copies, `WALL-15093 G2`):**
  > `How the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links. When neither chain breaks and both standings and conceded counts are equal, the defender's unbroken chain stands under this chain-breaking burden, and ROUND TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).`

### 2.2 Commitment 7 -- MIRROR LOCK (`POSTURE_PART2` & `JUDGE_ENFORCER_JAGR`)

- **OLD (both copies):**
  > `A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with.`
- **NEW (byte-identical across both copies, `WALL-15092`/`15093 G2` Pure Tally):**
  > `A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with. In my ROUND TALLY, each contested point P1..Pn strictly records my own collision grade for that point (DEFENDER LINK BROKEN tallies CHALLENGER, CHALLENGER LINK BROKEN tallies DEFENDER, and UNDERDETERMINED or STANDS tallies SPLIT, with no second award on open collisions; Commitment 8's standard of a fact that the quoted rows, read together, do not give stays on the collision and answer grades themselves). ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point.`

### 2.3 Commitment 17 -- MIRROR LOCK (`POSTURE_PART2` & `JUDGE_ENFORCER_JAGR`)

- **OLD (both copies):**
  > `At the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades agree with it.`
- **NEW (byte-identical across both copies):**
  > `At the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades and ROUND TALLY FINAL line agree with it, and on an unbroken tied seat my WHICH HOLDS line is my deciding vote.`

### 2.4 `PANEL_JUDGE_SYS_BASE` JSON `"reasoning"` Field List + Fail-Closed Draft Anchor (`applyDraftRulebookPatches`)

- **OLD:**
  > `COLLISION POINTS, the citation check, OUT-OF-ROUND CONCESSIONS`
- **NEW:**
  > `COLLISION POINTS, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check, OUT-OF-ROUND CONCESSIONS`
- **Draft Rulebook Patch (`applyDraftRulebookPatches`):**
  > Injects `EXCLUSIVITY,` directly after `COLLISION POINTS,` yielding `COLLISION POINTS, EXCLUSIVITY, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check,` while preserving the fail-closed `BAR` anchor `'UNDERDETERMINED when, read together, they leave the topic open.'` (`count === 1`).

### 2.5 `PANEL_JUDGE_SYS_BASE` Line 2 `RESULT:` (Option A + `WALL-15080 3b/3c & 4(i)`)

- **OLD:**
  > `HELD gives DEFENDER WINS when CHALLENGE STANDING is not SELF-SUPPORTED or at least one collision is graded CHALLENGER LINK BROKEN; every other HELD case gives UNDERDETERMINED; and when at least one collision line is read, every one read is graded, none reads LINK BROKEN, and both standings and both conceded counts are equal, the RESULT is UNDERDETERMINED (a tie is not a HELD).`
- **NEW (`WALL-15099 V2`):**
  > `HELD gives DEFENDER WINS when CHALLENGE STANDING is not SELF-SUPPORTED or at least one collision is graded CHALLENGER LINK BROKEN. When HELD stands on an unbroken tied seat (0 broken links, equal standings and equal conceded counts, KEYSTONE: STANDS, and WHICH HOLDS: DEFENDER), the defender's chain survived the challenger's chain-breaking burden (Commitment 8), so RESULT is DEFENDER WINS (pure ROUND TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). Every other HELD case gives UNDERDETERMINED.`
- **Preserved Verbatim Anchor Immediately Following:**
  > `A RESULT against the defender requires your KEYSTONE line to read BROKEN, by a collision line on the keystone link or by the link it rests on. If your keystone line reads STANDS, you may not write a RESULT against the defender: write UNDERDETERMINED unless your verdict is HELD. Otherwise the RESULT is your judgment (Commitments 7 and 8): DEFENDER WINS when the verses of the record, read together line upon line, support the chain of the defender against the chain of the challenger; UNDERDETERMINED when, read together, they leave the topic open.`

### 2.6 `PANEL_JUDGE_SYS_BASE` `WHOLE POSITIONS` (Commitment 17)

- **OLD:**
  > `Your grades agree with your finding: WHICH HOLDS: CHALLENGER goes with the verdict BROKEN, and WHICH HOLDS: DEFENDER with a verdict that is not BROKEN.`
- **NEW (`WALL-15099 V2`):**
  > `Your grades and ROUND TALLY FINAL line agree with your finding: WHICH HOLDS: CHALLENGER goes with the verdict BROKEN, and WHICH HOLDS: DEFENDER with a verdict that is not BROKEN; on an unbroken tied seat (HELD, 0 broken links, equal standings and conceded counts, KEYSTONE: STANDS), WHICH HOLDS: DEFENDER is that seat's deciding vote.`

### 2.7 `PANEL_JUDGE_SYS_BASE` New `ROUND TALLY` / `TALLY TOTAL` / `FINAL` Specification (`WALL-15092`/`15093 G2` Pure Tally)

- **OLD:** *(no `ROUND TALLY` section)*
- **NEW (appended immediately after `md_notes_rulings 419` in `COLLISION POINTS`):**
  > `ROUND TALLY (after ANSWER CHECK): write the label ROUND TALLY on its own line, followed by one line per contested point P1..Pn matching POINTS AT ISSUE: P<n> (D<i> vs C<j>): DEFENDER | CHALLENGER | SPLIT -- ANSWER CHECKS: DEF <dm>/<dt> MEETS, CHAL <cm>/<ct> MEETS -- LAYERS: [L1..L4] -- BASIS: <one sentence naming the collision grade from the locked record>. Pure tally of your own collision grades (no second award on open collisions): tally every DEFENDER LINK BROKEN collision as CHALLENGER, every CHALLENGER LINK BROKEN collision as DEFENDER, and every UNDERDETERMINED or STANDS collision as SPLIT (a point that turns on a fact that the quoted rows, read together, do not give stays graded on the collision and answer lines under Commitment 8). ANSWER CHECK counts are shown for visibility only and do not mechanically decide the tally. End the block with two summary lines: TALLY TOTAL: DEFENDER <d> | CHALLENGER <c> | SPLIT <s> -- ANSWER CHECKS: DEF <dm>/<dt> MEETS (<dmi> MISSES, <df> FAILS) | CHAL <cm>/<ct> MEETS (<cmi> MISSES, <cf> FAILS) and FINAL: DEFENDER | CHALLENGER (matching WHICH HOLDS).`

### 2.8 `JUDGE_ENFORCER_RULES` (`RULE E-TALLY` & `RULE FOUR-LAYER PROOF`)

- **OLD:**
  - *(no `RULE E-TALLY`)*
  - `RULE FOUR-LAYER PROOF (it binds every DISAGREE you write on E-ANS, E-COL, E-PREM, E-HOLD, E-RES and E-KEY, and on the second reading, for either side alike).`
- **NEW (`WALL-15093 G2 + G3`):**
  - Added `RULE E-TALLY` (strictly non-vote format, arithmetic, and pure-tally grade-alignment check; item (3) `BASIS` & `SPLIT`-basis checks removed):
    > `RULE E-TALLY (one-time non-vote format, arithmetic, and grade-alignment check; the judge keeps the vote). Check each ROUND TALLY line P1..Pn, TALLY TOTAL, and FINAL ONLY for: (1) collision-grade alignment (DEFENDER LINK BROKEN must tally CHALLENGER; CHALLENGER LINK BROKEN must tally DEFENDER; UNDERDETERMINED or STANDS must tally SPLIT), and (2) completeness, arithmetic, and FINAL alignment with the judge's own lines (d + c + s equals P count, every P1..Pn present, FINAL matches WHICH HOLDS). Never evaluate, contest, or send back the judge's underlying collision grade, WHICH HOLDS vote, or BASIS prose. Use ONLY RIGHT: FOLLOWS (when the tally line obeys rules (1)-(2)) or RIGHT: DOES NOT FOLLOW (when it breaks rules (1)-(2)); NEVER write DEFENDER, CHALLENGER, or SPLIT after RIGHT:.`
  - `RULE FOUR-LAYER PROOF`: **unchanged** (`E-ANS, E-COL, E-PREM, E-HOLD, E-RES and E-KEY`; `E-TALLY` removed from `RULE FOUR-LAYER PROOF` and `ENFORCER_FOUR_LAYER_RULES` since rules (1)-(2) are deterministic format/alignment checks requiring no scripture layers).
  - `RULE COMMITMENT ENFORCEMENT`: **unchanged** (`E-TALLY` deliberately kept OUT of adverse-grade enforcement).

### 2.9 `orchestrator/stages_persist.ts` Tie Notice (`WALL-15080 3c`)

- **OLD:**
  > `*Tie rule (KB-0030): both sides have 0 conceded links; a HELD framework verdict with a 0-0 tie resolves to UNDERDETERMINED unless the judge states a clear winner.*`
- **NEW (`WALL-15099 V2`):**
  > `*Unbroken-chain tie rule (Wave M / Commitment 8): both sides have 0 conceded links and 0 broken links; a HELD seat with KEYSTONE: STANDS and WHICH HOLDS: DEFENDER resolves to DEFENDER WINS (pure ROUND TALLY records 0-0 / all SPLIT; draft EXCLUSIVITY BAR overrides to UNDERDETERMINED when applicable).*`

---

## 3. Summary of Wave M Part A Prompt Additions (Carried in the Same `v0.22.0` Release)

- **`prompts/intake_prompts.ts` + `prompts/panel_prompts.ts` (Operator Option 1 Mantra, `15:51 CST`):** Verbatim `JUDGE_ENFORCER_OPERATOR_MANTRA` prepended to `CLOSE_ENFORCER_SYS`, `ENFORCER_FOLLOWUP_SYS`, and `buildEnforcerSystemPrefix` (shared byte-identically with `buildRereadMessages`); `JUDGE_ENFORCER_USER_ROLE_REMINDER` prepended to `buildJudgeEnforcerMessages` `messages[1]` without altering the cached system prefix. Zero leakage into `PANEL_*`, Send-Back, Gate, or plain `csys`.
- **`core/prompt_rules.ts` (`REV49_ORACLE_HARDENING_DIRECTIVE` `(7)`) & `prompts/intake_prompts.ts` (`REV50_GUARDHOLD`) (`WALL-15067 P1`):** Directs the Oracle Defender to lead Matthew 1:18 / 1:25 answers with joined Matthew 1:24-25 + order rows FIRST and `[L4]` footing second.
- **`prompts/intake_prompts.ts` (`D4_USER_TEMPLATE`, `WALL-15067 P2`):** Adds Oracle-only `CHALLENGER LINK-ROUND STEP CHECK (no new witnesses pressed)` inside the Oracle section (auto-stripped whenever `!input.isOracle`).
- **`prompts/intake_prompts.ts` (`buildSynthesisUserPrompt`, `WALL-15067 B7`):** Adds explicit `ROUND LABELS` mapping (`[CR1]-[CR4]` = Defender, `[DR1]-[DR4]` = Challenger) and `[CR1]..[DR4]` tags on all 8 round headers.
