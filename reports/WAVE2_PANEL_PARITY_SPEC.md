# Wave 2 Panel & Post-Panel Parity Specification (n8n Main Rev 49 / Child Rev 27 -> TypeScript `v0.12.0-parity`)

**Author:** `forensics-code` (strictly read-only on `supabase/functions/debate-engine-ts/` and live surfaces)
**Baselines (`MEASURED` from readback JSONs):**
- Main Workflow Rev 49: `live_snapshots/wf_main_rev49_readback.json` (`508` nodes, `3,953` `Shared Library` `LIB` entries, `82` `MAP` entries, `lib_sha16=f5556aace46fd60f`)
- Child Alternate Pass Workflow Rev 27: `live_snapshots/wf_child_rev27_readback.json` (`162` nodes)
- Early Alternate Sub-Workflow Rev 42: `live_snapshots/wf_early_alt_rev42_readback.json` (`18` nodes)
- Companion Panel Prompt Spec: `reports/WAVE2_PANEL_PROMPTS_DIFF.md` (already implemented in Wave 2A for `prompts/panel_prompts.ts` + `core/panel_artifacts.ts`)
- Automated Verifier: `tools/verify_n8n_ts_parity.mjs`

**Governance Locks:**
- `04.0 NO REASONING FIELD`: Never send `reasoning_effort`, `thinkingConfig`, `thinking_budget`, `include_thoughts`, or `reasoning` parameters on any provider call.
- `Rulings 382 & 383`: Zero drift guards, held conclusions, or sights ever enter Judge, Enforcer, or Challenger prompts.
- Hold `Commitment 12` and `Commitment 16(3)` at live n8n Rev 49 text until explicit operator approval of `#1842`.

---

## Subsystem 1: `L2CHK` Injection into `Panel Build` (and `Panel Build` `SYS` vs `user` Placement)

**n8n Source:** `Panel Build` (`504` lines, `167,076` chars): `PB[82930..85876]` (`L2CHK`), `PB[51490..57667]` (`preCheckBlock(F)` + `lxxScan`), `PB[58299..60350]` (`T` transcript + inline annotations), `PB[87759..93474]` (`LEDGER` + `KJVC`), `PB[136941..142001]` (`S.rulebook === 'draft'` patches), `PB[164209..164469]` (`__JFL(j.seat)`).

**Exact Placement (see `reports/WAVE2_PANEL_PROMPTS_DIFF.md` Sections 1-3 for byte anchors):**
1. **`SYS` (`messages[0]` / `systemInstruction`) order:**
   - `__METHOD_TOP` (`1,751`c) + base judge rulebook (`PANEL_JUDGE_SYS_BASE`)
   - `preCheckBlock(F)` (including `lxxScan` / `LXX_RX` / `LXX_REFUSE` / `LXX_DENY`) inserted immediately BEFORE `'COUNTING RULE -- BINDING, read before grading:'`
   - `SERVED LABELS CITED` (`SLC(d_served, d_named, [cr1..cr4])` and `SLC(c_served, c_named, [gr1..dr4])`)
   - `KJVC` (`CITATION CHECK AGAINST THE KJV`, `1,873`c)
   - **`L2CHK`** (`L2 WORD CHECK`, `2,946`c): built from `Quote Report` (`q.l2.tags` filtered `status !== 'IGNORED'`, counts `COUNTED`/`NOT COUNTED`/`UNVERIFIABLE`, plus `q.l2.gloss` `GLOSS TRIMMED`/`PARTIAL`), prefixed with `__RL2` (Rulings 382/383 compliant: reports only tag status and gloss-trim flags, NEVER lexicon gloss definitions to judges).
   - `LEDGER` (`PWL` Pressed-Witness Ledger + `PWL.cList({dr3})` `CHALLENGER LINK NUMBERS` + `__PCL` `PRESS LIST` when Defender is Oracle + `J3GH` Grants Lists) inserted immediately BEFORE `'OUT-OF-ROUND CONCESSIONS'`.
   - Conditional `S.rulebook === 'draft'` 11 fail-closed `rep()` patches (`SUPPLIED WORDS`, `PARTIAL-3`, `BAR`, `CONTESTED EXCLUSIVITY`, `EXCLUSIVITY:`, `LINK ROUND LET STAND`).
2. **Posture exchange (optional middle turns when `S.posture === true`):** `POSTURE_PART2` / `POSTURE_PROMPT`.
3. **`user` (final turn):**
   - `__JFL(j.seat) + 'DEBATE TRANSCRIPT\n\n' + T`
   - Inline transcript annotations on `T`: `__CLN(gr1, gr2)` on `[DR1]`, `LRF.note(cr3,'D')` on `[CR3]`, `LRF.note(dr3,'C')` on `[DR3]`, `C4P.noteD/noteR/noteP` + `C4X.note` + `__CEC` + `__REV` on `[CR4]`/`[DR4]`.
   - **100% EXCLUDE post-debate synthesis (`POST-DEBATE ANALYSIS`)** from both `SYS` and `user`.

**Wave 2 Target Files:**
- `orchestrator/stages_panel.ts` (`L170-220`): pass `l2chkBlock: cp.l2chk_block`, `jflBlock: seatCfg.jfl_block`, `rulebook: cp.rulebook`, and inline-annotated `T` (calling Wave 2A exports `buildL2WordCheckBlock`, `LXX_DENY`, `__CLN`, `LRF.note`, `C4P`/`C4X`/`__REV` from `core/panel_artifacts.ts`).

---

## Subsystem 2: `K-LYR` / `pkgLAY` (`LIB[3497]`, `18,404` chars)

**n8n Source:** `Shared Library` `LIB[3497]` (`const LAY = (() => { ... })()`), wired in:
- `Send Back Build` (`LIB[2912]`, `LIB[2929]`)
- `Send Back Record` (`LIB[2796]`, `LIB[2822]`)
- `Gate Build` (`LIB[3950]` `gbEmit2024` -> `E-LAY`)
- `Gate Record` (`LIB[1921, 1932]` `lyr2024` + `LIB[3952]` `eLayGateCure2024` + `LIB[3951]` `eLayGateCtx2024`)

**Exact Behavior (`LAY = { scan, rule, cure, l1, LBL, lyr4, rulCards, gMap }`):**
1. **`LAY.scan(text, ctx)`** scans every judge ruling line against `ECL` (`Cited Verses`, `L2 Words`, `L2 Lexicon`) and emits items across 9 kinds:
   - **LIVE kinds (`trial: false`, sent back and counted in `drv_uncured` if uncured):**
     1. `STANDS-L1`: `STANDS` / `UNDERDETERMINED` line lacking a counted `[L1]` KJV verse quote.
     2. `ADVERSE-COL`: `DEFENDER LINK BROKEN`, `CHALLENGER LINK BROKEN`, `BROKEN`, or `FORCED` collision line (skips `UNANS`/`ECBF` unanswered-witness breaks) lacking all four layers `[L1]+[L2]+[L3]+[L4]` checked by `lyr4`.
     3. `ADVERSE-AC`: `ANSWER CHECK ... MISSES|FAILS` (skips `ANSWER: NONE` and `UNPROVEN press`) lacking all four layers `[L1]+[L2]+[L3]+[L4]`.
     4. `ADVERSE-PREM`: `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` counting a premise `UNEXHIBITED` without all four layers (checks both the conceded line and `rulCards` body).
     5. `KEYSTONE`: adverse (`BROKEN`/`WITHDRAWN`) requires collision label + all 4 layers (with `[L3]` in `GROUND` of named collision lines); non-adverse (`STANDS`) requires collision label + counted `[L1]`.
     6. `RESULT`: adverse (`DEFENDER WINS` / `CHALLENGER WINS`) requires collision label + all 4 layers; non-adverse (`UNDERDETERMINED`) requires collision label + counted `[L1]`.
   - **TRIAL kinds (`trial: true`, recorded only in Gate Record / Send Back Record, never moves `drv_uncured`):**
     7. `STANDS-FIT`: `STANDS` ground lacks >=6 consecutive words of a fitting round answer.
     8. `UND-SIDES`: `UNDERDETERMINED` ground lacks >=6 consecutive words from both sides.
     9. `LINK STATE STANDS` (`ls397: true`, `ASK 397`): recorded in `__l397`, never sent to judge.
2. **`LAY.cure(it, a, ctx, RD)` (`Send Back Record` `LIB[2796]`):**
   - `KEEP` NEVER cures a LIVE `pkgLAY` item.
   - `CHANGE TO` re-runs `lyr4` / `l1` on the replacement line; for `ADVERSE-AC` downgraded to `MEETS`, requires a counted KJV verse quote + >=6 consecutive words of the round answer.
   - If Option A (same grade/count) was applied on another send-back item (`it.lay_gate`), `gbEmit2024` (`LIB[3950]`) emits a Gate `E-LAY` item (`live: true`), evaluated by `eLayGateCure2024` (`LIB[3952]`).

**Wave 2 Target Files:**
- Create `core/pkg_lay.ts` (or add section to `core/panel_cure_audit.ts`) exporting `LAY` (`scanLayItems`, `cureLayItem`, `emitELayGateItems`, `evaluateELayGateCure`) and wire into `core/panel_pipeline.ts`, `core/gate.ts`, and `orchestrator/stages_panel.ts`.

---

## Subsystem 3: `K-SU` / `K-SU-AC` `sentenceUnits` (`LIB[2277]`, `16,442` chars)

**n8n Source:** `Shared Library` `LIB[2277]` (`pkgMLS`, `ASK 351` + Rev 46 promotion): `mlsUnit`, `mlsLines2024`, `mlsCure`, plus `rudLines2024` (`K-RUD`) and `K-ML` (`mlsAdded`/`mlsCarried`). Called in `Cure Build` (`LIB[2173]`) and `Cure Check` (`LIB[1263]`).

**Exact Algorithm:**
1. **`mlsUnit(I, b, c, v1, v2)`** builds the enclosing KJV grammatical sentence from live `Cited Verses` index `I` (`book|chapter|verse -> text`):
   - Walk backward up to `3` verses (`a = v1`) while `I[b|c|(a-1)]` exists and ends with `[:;,]` (strip trailing footnotes/brackets first).
   - Walk forward up to `3` verses (`z = v2`) while `I[b|c|z]` does NOT end with `[.?!]` and `I[b|c|(z+1)]` exists.
   - Return `{ a, z, v1, v2, ref: b + ' ' + c + ':' + a + '-' + z, text: joinedVerses }` ONLY when `a < v1 || z > v2` (i.e., the cited verse(s) lie inside a multi-verse KJV sentence).
2. **`K-SU` (LIVE, Rev 46):** fires on `WHICH HOLDS` and `D<i> vs C<j>` `LINK BROKEN`/`FORCED` lines when the judge quotes only a sub-clause of a multi-verse sentence unit without quoting the completing clause.
3. **`K-SU-AC` (TRIAL):** fires on `ANSWER CHECK`, `RESULT`, and `KEYSTONE` lines; skips units where `(z - a + 1) - (v2 - v1 + 1) > 2`.
4. **`K-ML` (TRIAL, `mlsLines2024`):** checks whether a judge's `MEANS` / `GROUND` line added words not carried by the quoted verse (`mlsAdded` / `mlsCarried`).
5. **`K-RUD` (TRIAL, `rudLines2024`):** detects reused/duplicated verdict grounds across distinct links.
6. **Current TS Bug (`stages_panel.ts:115-147`):** `buildAuditOptsForCheckpoint` NEVER constructs or passes `sentenceUnits` to `auditPanelJudgment`, leaving `core/panel_cure_audit.ts:849-877` 100% dead!

**Wave 2 Target Files:**
- `core/panel_cure_audit.ts`: export `buildSentenceUnitsFromKjvRows(kjvRows)` implementing exact `mlsUnit` backward/forward walk (`<=3` verses), distinguish `K-SU` (LIVE on `WHICH HOLDS`/`COLLISION`) vs `K-SU-AC` (TRIAL on `ANSWER CHECK`/`RESULT`/`KEYSTONE` with span delta `<=2`), and add `K-ML` + `K-RUD` trial emitters + `mlsCure` / `rudCure`.
- `orchestrator/stages_panel.ts` (`buildAuditOptsForCheckpoint`): populate `sentenceUnits: buildSentenceUnitsFromKjvRows(cp.kjv_verses || [])` and pass into EVERY cure audit call (panel + alternate passes).

---

## Subsystem 4: `K-N`, `K-S`, `K-S2`, `K-S3`, `K-G3`, `pkgKG7`

**n8n Source:** `Shared Library` `LIB[514..517]` (`ENF_STATUS` / `enfSilent`), `LIB[711]` (`knLines`), `LIB[739..746]` (`ks2Hit`/`ks2Keeps`), `LIB[790]` (`K-G3` retired), `LIB[792, 907, 1202, 1651, 1700, 1846]` (`K-S3`), `LIB[959, 1065, 1112, 1126-1127, 1659]` (`pkgKG7`).

**Exact Rules:**
1. **`K-N` (LIVE, `LIB[711]` `knLines`):** fires when a `CONCEDED (stated)` count item in `cntItems(text)` rests on limb-narrowing language (`knNarrow(it)`) rather than an actual concession of the premise. Must be cured by withdrawing the count or quoting explicit concession words.
2. **`K-S` (LIVE, `LIB[720..738]`):** fires when a `STANDS` or `UNDERDETERMINED` ruling rests on single-verse non-stating ground ("verse does not state...") without naming the answering round and its quoted words.
3. **`K-S2` (TRIAL, `LIB[739..746]`):** retired single-verse ground detector (`ks2Hit`, `ks2Grounds`, `ks2Keeps`, `netMask`); recorded as TRIAL only, never moves `drv_uncured`.
4. **`K-S3` (LIVE, `LIB[792]` `1,633`c + `LIB[907]` `__ks3Cont` + `LIB[1202]` `6,706`c):**
   - Scans `orcLines(text)` (`OUT-OF-ROUND CONCESSIONS` in `CR4`/`DR4`) and checks whether a counted close-round concession actually occurred verbatim in `CR4`/`DR4` vs being a prose restatement.
   - `pkgKSL` (`LIB[1651]`): joins continuation prose lines directly under the judge's `K-S3` `RESPONSE` line via `__ks3Cont(o, rp)`.
   - `LIB[1202]` evaluates `COUNTED` vs `WITHDRAWN` vs `NOT COUNTED` + `CORRECTED COUNT` + `pkgFCD` (`LIB[1846]` flags when a follow-up corrected count was not kept).
   - TS currently has only a 20-line stub (`core/panel_cure_audit.ts:806-826`).
5. **`K-G3` (RETIRED by `ASK 517`, `LIB[790]`):** do NOT emit new `K-G3` audit items; retain `'K-G3'` in `ENF_STATUS` and `BB-7417` count/nc maps solely for historical/replay compatibility.
6. **`pkgKG7` (`LIB[959, 1065, 1112, 1126-1127, 1659]`):**
   - Applies the `K-G4` answered-witness test to `K-G7` broken-link lines: when a link's pressed witness WAS answered in a later round, a `CORRECTED COUNT` does **NOT** cure `K-G7`.
   - Valid cures: (a) `k7cc2024(x)`: link is broken by an engine-confirmed closing contradiction (`CURED`, `pkgK7C`), (b) a `FORCED` line for `x.link` (ruling 421, `CURED`, premise not counted), or (c) `RETRACTED` + `CORRECTED RESULT`. Otherwise `UNCURED`.

**Wave 2 Target Files:**
- `core/panel_cure_audit.ts`: implement `knLines` (`K-N`), `ksLines` (`K-S`), `ks2Lines` (`K-S2` TRIAL), full `orcLines`/`K-S3` (`LIB[792]`), and `pkgKG7` answered-witness detection.
- `core/panel_pipeline.ts`: wire full `K-S3` (`LIB[1202]` + `__ks3Cont`) and `pkgKG7` (`LIB[1065, 1126-1127]`) into `cureVerdicts`.

---

## Subsystem 5: Full ~600-Line `Cure Check` (`LIB[701..1311]` + `MAP[Panel Cure Check]`)

**n8n Source:** `Shared Library` `LIB[701..1311]` (`MAP[Panel Cure Check]` `333,921`c, `MAP[Cure Check]` `334,751`c), plus `LIB[1536]` (`cpdSync`), `LIB[1548]` (`cureRewrite`), `LIB[613]` (`rechk2024`).

**Critical Current TS Gap (`core/panel_pipeline.ts:316-352`):**
`runCureEvaluate` uses a single naive regex (`/\bCURED\b|\bRETRACT|\bCHANGE TO/i`) and completely skips per-rule cure verification, recomputation, judgment rewriting, and `cpdSync`!

**Required Wave 2 Port (exact pipeline order):**
1. **`cureLines(replyText)` (`LIB[860..920]`):** parses judge cure reply into structured buckets: `response[]` (with `pkgKSL` continuation lines `cont[]`), `count[]` (`CORRECTED COUNT` per side), `forced[]` (`FORCED` lines), `retracted[]` (`RETRACTED`), `restated[]` (`RESTATED`), `result[]` (`CORRECTED RESULT`), `keystone[]` (`CORRECTED KEYSTONE`), `standing[]` (`CORRECTED DEFENSE/CHALLENGE STANDING`), `statements[]` (`STATEMENT`), `answerChecks[]` (`ANSWER CHECK`).
2. **`cureVerdicts(items, reply, broken, rounds)` (`LIB[1036..1269]`):** rule-specific evaluators:
   - `K-W`, `K-B`, `K-C` (wiring `checkKcRestatedResultRequirement`!), `K-N`, `K-S`, `K-S2`, `K-S3` (`LIB[1202]`), `K-V` (`parseVoidPremiseEntry`!), `K-G1`, `K-G4` (answered-witness check + `FORCED` + `RETRACTED`), `K-G6`, `K-G7` (`pkgKG7` + `k7cc2024`), `K-G8..K-G11`, `K-F`, `K-FC`, `K-FCR3`, `K-LB`, `K-LXX`, `K-P`, `K-UNX`, `K-UNX-A` (`LIB[1224..1226]`), `K-KJV` (`kkjvCure`), `K-ML`/`K-SU`/`K-SU-AC` (`mlsCure`), `K-RUD` (`rudCure`), `K-RUL` (`krulCure`), `K-AG` (`kagCure`), `K-RECHK` (`rechk2024`).
   - Post-pass `kcmf2024` (`LIB[1052]`): cross-checks `CORRECTED COUNT` + `CORRECTED RESULT` consistency across all items of the same side.
   - `enfSilent` (`LIB[517]`): classifies silent/uncured items (excluding TRIAL/list-only rules `K-ML`, `K-SU-AC`, `K-FCR3`, `K-S2`, `K-RUD`, etc.).
3. **`cureForcedAdd2024` & `cureRecompute(seat, text, F, items, v, reply)` (`LIB[1310..1380]`):**
   - Applies confirmed `RETRACTED`, `RESTATED`, `FORCED`, `CORRECTED COUNT`, `CORRECTED RESULT`, `CORRECTED KEYSTONE`, and `cecBroken2024()` (confirmed closing contradictions from `Close Enforcer` + `Judge Contradiction`) to recompute `verdict_tag`, `defense_standing`, `conceded_links`, `challenge_standing`, `challenger_conceded_links`, `drv_uncured`.
   - Enforces `isTrialOnlyCollisionRetraction` & `hasLiveRuleOnPair` so TRIAL rules never strip a live collision break.
4. **`cureRewrite(raw, panel, R, seat, F0)` (`LIB[1548]`):** rewrites `verdict_raw` with applied cure updates and calls `rewriteVerdictSummary` (`core/cure.ts`) so downstream Enforcers, Send-Backs, and Gate read the updated judgment.
5. **`cpdSync(j, pre, seat)` (`LIB[1536]`, `ASK 526`):** synchronizes structured payload fields (`verdict_tag`, `conceded_links`, `challenger_conceded_links`, `defense_standing`, `challenge_standing`) with rewritten `reasoning` text; also run at `Alternate Merge CPD`.

**Wave 2 Target Files:**
- `core/panel_pipeline.ts`: replace naive `runCureEvaluate` with full `cureLines`, `cureVerdicts`, `cureRecompute`, `cureRewrite`, `cpdSync`, wiring all currently dead exports in `core/cure.ts`.

---

## Subsystem 6: `Judge Contradiction` (`NODE_Judge_Contradiction_Build.js` + `NODE_Judge_Contradiction_Record.js`)

**n8n Source:**
- `Judge Contradiction Build` (`12,830` chars)
- `Judge Contradiction Record` (`28,707` chars)

**CRITICAL PIPELINE ORDERING BUG IN TS:**
In Main Rev 49, `Judge Contradiction` runs **immediately after `Panel Payloads` and BEFORE `Panel Cure`, `Judge Enforcer`, `Send-Back`, and `Gate`** on **EVERY live run** (NOT only `regrade`!). Its confirmed contradictions feed directly into `cecBroken2024()` inside `cureRecompute` and `Panel Cure Check`!

**Exact Algorithm:**
1. **Extraction (`Judge Contradiction Build`):**
   - Scans all 3 panel judgments + single independent verdict (if present) + `QR Merge` `AGREE` pairs (`qa`) for lines matching `CONTRADICTION -- (DEFENDER|CHALLENGER) -- EARLIER (...) -- LATER ([CD]R4, ...)`.
   - Deduplicates against pairs already checked by `Close Enforcer Record` (same side + normalized quote overlap).
   - Builds dual-reader verification prompts for `enforcer` (primary, `sol62`) AND `enforcer2` (secondary, `grok`/`neon`, or temperature `t2=0.6` second sample if `enforcer2` unavailable).
2. **Adjudication (`Judge Contradiction Record`):**
   - Applies `__occ` (`__OSW_FLOOR = 40` word overlap / exact round-presence verification on both `EARLIER` and `LATER` quotes).
   - **Check A (`cecIsOpp`):** rejects if the quoted words are the opponent's words echoed rather than the side's own commitment.
   - **Check B (cross-link mismatch + `cecIsOppDecl`):** rejects if `EARLIER` and `LATER` belong to different declared links or quote an opponent's declared link.
   - **Check C (already stood in R2/R3):** rejects if the alleged closing shift already stood in `[CR2]`/`[CR3]`/`[DR2]`/`[DR3]`.
   - **`__two` 2-of-2 consensus:** confirms a closing contradiction ONLY when BOTH readers confirm (`CONFIRMED`) and Checks A/B/C pass.
   - Stores confirmed contradictions on checkpoint (`cp.confirmed_contradictions`) and records rows in `debate_enforcer_log` (`kind='judge_contradiction'`).

**Wave 2 Target Files:**
- `orchestrator/runner.ts`: insert `JUDGE_CONTRADICTION` stage immediately after `PANEL_JUDGING` and BEFORE `PANEL_CURING` & `JUDGE_ENFORCER`.
- `orchestrator/stages_panel.ts`: implement `runJudgeContradictionStage(cp, deps)` and pass `cp.confirmed_contradictions` into `cureRecompute` (`cecBroken2024`).

---

## Subsystem 7: `Late Gate` (`MAP[Late Gate Build]` + `Gate Record`)

**n8n Source:** `MAP[Late Gate Build]` (`422,889`c), `MAP[Gate Build]` (`332,483`c), `MAP[Gate Record]` (`446,474`c).

**Exact Behavior:**
1. After primary `Gate Record` evaluates Gate replies (`gateEvaluateReply` in `core/gate.ts`), `core/gate.ts:638` ALREADY detects and returns `late[]` whenever a judge's Gate `CHANGE TO` introduces a **NEW** `E-GATE B7` (self-contradiction between `UNEXHIBITED` count and `ANSWER CHECK MEETS` on the same verse) or **NEW** `E-SCK` (`SCK624` disagreement).
2. Currently `orchestrator/stages_panel.ts` **COMPLETELY IGNORES `evalRes.late`**!
3. When `evalRes.late.length > 0` for any judge:
   - Build a single follow-up `Late Gate` prompt containing ONLY the newly created `late[]` items (using the exact `GATE:` format, with `KEEP` = `UNCURED` on `E-SCK`/`E-GATE B7`).
   - Send to the judge (`Late Gate Call` via direct/OpenRouter transport), parse replies via `gateEvaluateReply`, apply valid `CHANGE TO` edits via `sbApply`, increment `drv_uncured` for any uncured late item, append `[AUDIT v59/v60]` markers, and log `debate_enforcer_log` rows (`kind='late_gate'`).

**Wave 2 Target Files:**
- `orchestrator/runner.ts`: add `LATE_GATE` stage directly after `GATE` (no-op fast path when `cp.late_gate_items` is empty).
- `orchestrator/stages_panel.ts`: collect `evalRes.late` during `GATE`, store on checkpoint, and execute `runLateGateStage(cp, deps)`.

---

## Subsystem 8: `Judge Enforcer` Batch Split / Primer / Retry / Resend (`pkgES2`) / Failover (`enforcer2`)

**n8n Source:**
- `MAP[Judge Enforcer Build]` (`145,983`c)
- `NODE_Enforcer_Batch_Split.js` (`1,434`c) + `NODE_Enforcer_Batch_Rest_Prep.js` (`4,496`c)
- `MAP[Judge Enforcer Retry Build]` (`4,300`c)
- `NODE_Judge_Enforcer_Resend_Build.js` (`6,225`c)
- `Resolve Seats` (`ASK 608` backup `enforcer2`)

**Exact Behavior:**
1. **Full `Judge Enforcer Build` Rule Suite & Deterministic `code_rows`:**
   - LLM-checked items: `E-ANS` (`B`), `E-VOID` (`V`), `E-COL` (`K`, with `efgCheck` + `__wldFor` Witness Ledger + `failsNote`), `E-HOLD` (`H`, with `eahLine` full answer in round), `E-KEY` (`Z`), `E-PREM` (`P`, with `listNums` + `void372` + `blocksOf`), `E-RES` (`R`), `E-SYN` (`S`), `E-B7` (ruling 421).
   - Deterministic code-checked rows (`cv4` `LIB[3160..3174]`): `E-OOR` (`LIB[3166..3169]`), `E-CHAIN` (`LIB[3174]`), `E-RES` arithmetic.
   - Weighted batching: `CALL_CHARS = 40000`, `ESR_CAP = 40000`, `MAX_CALLS = 25`, per-rule weight table `ESR_W`.
2. **Cache-Warming Batch Primer + Parallel Rest (`Enforcer Batch Split` + `Rest Prep`):**
   - Execute batch `#0` FIRST (`Enforcer Batch Primer`) so Anthropic/OpenRouter/OpenAI prompt cache warms on the shared `RULES + THE ROUNDS IN FULL` prefix (`LIB[3191]` `pkgREC`), THEN fire batches `#1..N-1` concurrently (`Promise.all`), wiring `routeBatchRestItem` (`core/r398.ts`) and reassembling in exact original index order.
3. **Retry (`Judge Enforcer Retry Build`):**
   - For any batch returning empty, transport error, or missing item IDs (`NO ANSWER` / truncated), split oversized batches in half and execute 1 retry pass before marking items unread.
4. **Second-Sample Resend (`pkgES2`, `Judge Enforcer Resend Build`):**
   - Every `E-ANS` `DISAGREE` that flips `MEETS <-> MISSES` (a high-impact answer-check reversal) is sent for a 2nd independent check (`pkgES2`); only flips confirmed by both samples stand as `DISAGREE` (otherwise downgraded to `AGREE` with audit note).
5. **Backup Enforcer Failover (`ASK 608`, `enforcer2`):**
   - Resolve `enforcer` (`sol62`) + `enforcer2` (`grok` / `neon` from `dash_judge_lineup` / `Resolve Seats`).
   - If primary `enforcer` fails with HTTP/transport error or empty reply after retry, automatically fail over to `enforcer2` (and use `enforcer2` as the second independent reader in `Close Enforcer` and `Judge Contradiction`).

**Wave 2 Target Files:**
- `core/panel_pipeline.ts` + `orchestrator/stages_panel.ts`: implement cache-primer batch execution, 1x split-retry, `pkgES2` `E-ANS` resend, and `enforcer2` failover; wire `routeBatchRestItem` (`core/r398.ts`) and `extractChoiceText` (`core/enforcer_parse.ts`).

---

## Subsystem 9: Specialized Enforcer & Send-Back Rules (`pkgACX`, `SCK624`, `E-HOLD-UNA`, `E-HOLD-UND`, `E-OOR`, `ECW`, `E-CHAIN`, `K-RECHK`, `K-UNX-A`)

**Exact n8n `LIB` Indices & Rules:**
1. **`pkgACX` (`LIB[3563..3565]`, `ASK 531`, `28,454`c):**
   - `acx531Norm`, `acx531Acx`, `acx531Cure`: verifies `E-ASSUME` send-backs when `assume_enforce === true`. On `KEEP`, wires `verifyAcxKeepQuote` (`handlers/sendback_extract.ts`, currently dead!) to verify the judge's quoted verse/words against `ac.vq` (`vp524Verses` supporting BOTH `Ref "quote"` and `"quote" (Ref)` orders). Respects `ASK 525` `r2: true` record-only premises (never collides with `pkgPS`).
2. **`SCK624` (`LIB[3858]`, `9,035`c; `LIB[3947..3950]` `sckEval2024`, `sckRowsAudit2024`, `sckRecAppend2024`, `gbEmit2024`, `ASK 624.5`):**
   - Four self-consistency checks run after Send-Back / Gate (`sbApply2024`):
     * `whl(t, word)`: `WHICH HOLDS AGREEMENT` (`WHL507.faults` vs recomputed verdict word: `CHALLENGER` <-> `BROKEN`; `DEFENDER` <-> `HELD`/`PARTIAL`).
     * `gca(t)`: `TWO GRADES` (same `D<i> vs C<j>` pair given two conflicting grades).
     * `rtl(t)`: `RETRACTION LEFT STANDING` (`RETRACTED D<i> vs C<j>` still relied on by a pair line, `CONCEDED LINKS`, or `KEYSTONE`; `ruling` lines are record-only `send: false`).
     * `ksc(t, dr2, dl)`: `KEYSTONE CONSISTENCY` (`KEYSTONE: D<n> -- STANDS` while `CONCEDED LINKS` counts `D<n>` or a premise on `LINK n` `UNEXHIBITED`/`CONCEDED`/`WITHDRAWN`).
   - **Rule:** `KEEP` NEVER cures an `E-SCK` item (`A KEEP does not cure this item.`); uncured items increment `drv_uncured` and log `[AUDIT v60: SELF-CHECK (ASK 624.5)]`.
3. **`E-HOLD-UNA` (`LIB[2898-2899, 2944]`, `pkgUNA`):**
   - Flags `UNDERDETERMINED` on a collision pair whose pressed witness was left unanswered; enforces `UND` cure rule on Send-Back.
4. **`E-HOLD-UND` (`LIB[1912, 2883]`, `pkgUND`):**
   - `UND.isUndBroken(x)` flags `E-HOLD` items where a link was marked `UNDERDETERMINED` despite being broken; on Send-Back `CHANGE TO`, requires moving off `UNDERDETERMINED` (cannot stay `UNDERDETERMINED` without resolving `LINK BROKEN`/`FORCED`).
5. **`E-OOR` (`LIB[1431, 2810, 3166..3169]`, `OUT-OF-ROUND CONCESSIONS` deterministic check):**
   - Note: `pkgOOR` does not exist in Main Rev 49; the live rule is **`E-OOR`** (`cv4` `LIB[3166..3169]`):
     * Rejects `OUT-OF-ROUND CONCESSIONS` naming link rounds `[CR3]`/`[DR3]` (`LIB[3166]`).
     * Rejects side/round mismatch (e.g. `DEFENDER` naming `[DR*]`, `LIB[3167]`).
     * Verifies quoted sentence (>=4 words) appears verbatim in `RT[rd]` (`LIB[3168]`).
     * Rejects `COUNTED` on any non-close round (`[CR1..3]`/`[DR1..3]`, `LIB[3169]`).
   - Cured on Send-Back by `STRUCK`/`REMOVED`/`NONE` (`pkgOON`, `LIB[1431]`) or `vp1Oor2024` verified replacement (`LIB[2810]`).
6. **`ECW` (`LIB[3496]`, `17,696`c, `LIVE = true, HOLD = true`, `ASK 345`/`346`):**
   - Requires `E-COL` pushes toward `STANDS` and `E-HOLD` pushes toward `UNDERDETERMINED` to include a `CARRIED BY:` row verified against round text (`ECW.field`, `ECW.gate`, `ECW.pvHeld`, `ECW.apply`, `ECW.show`, `ECW.showHold`, `ECW.keep3`).
   - Wire currently dead `checkEcwQuoteGrounded` (`core/sendback.ts`) or replace with full `ECW` gate + `keep3` verification.
7. **`E-CHAIN` (`LIB[3174]`):**
   - Deterministic `cv4` check: if a `CHAIN MARK` line says `FOOTED` on `LINK n`, verifies `LINK n` exhibits `best >= 2` prior layers (`[L1]`/`[L2]`/`[L3]`); otherwise emits `E-CHAIN` `DISAGREE`.
8. **`K-RECHK` (`LIB[613]` `rechk2024`, `LIB[1560..1566]`):**
   - Re-checks `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` after Cure Check / Send-Back when a judge's response introduces or alters a round/verse citation; flags unverified claims.
9. **`K-UNX-A` (`LIB[452, 1224..1226, 3460]`):**
   - TRIAL check (`unxAcFail`): fires when a premise is counted `UNEXHIBITED` and the same judge's `ANSWER CHECK` failed to cite the block's `[L1]` verse. Cured by a `STATEMENT` quoting the block's `[L1]` and naming the missing layer; recorded only (never increments `drv_uncured`).

**Wave 2 Target Files:**
- `core/sendback.ts`, `core/gate.ts`, `core/panel_cure_audit.ts`, `core/panel_pipeline.ts`, `orchestrator/stages_panel.ts`.

---

## Subsystem 10: `Question Round` (`QR`, 36 Nodes in Main Rev 49)

**n8n Source:** Main Rev 49 nodes `QR Trial?`, `QR Ask Build` (`10,282`c), `QR Ask`, `QR Check` (`9,553`c), `QR Retry Ask`, `QR Final` (`12,004`c), `QR Answer D Build/Done` (`8,112`c / `7,807`c), `QR Answer C Build/Done` (`8,602`c / `7,793`c), `QR Follow Build/Ask/Final` (`16,571`c / `17,131`c), `QR Follow D/C`, `QR Merge` (`15,877`c), `QR Record Build` (`1,072`c), `QR Record` (RPC `odv1_record_question_round`).

**Exact Pipeline & Rules:**
1. **Trigger (`QR Trial?`):** runs AFTER `C4` (`DR4`) + `Close Enforcer` + `Assume Check` and BEFORE `Panel Build` whenever `qr_enabled` (default on when configured on run).
2. **Question Generation (`QR Ask Build` -> `QR Ask` -> `QR Check` -> `QR Retry Ask` -> `QR Final`):**
   - Uses fixed question forms `MEANING | FIT | AGREE` (ruling 414 item 2, Commitment 9).
   - `QR Check` validates form, target side, non-leading phrasing, and KJV verse grounding; executes 1 retry (`QR Retry Ask`) if invalid; `QR Final` drops malformed/empty (`finish: "length"`) questions.
3. **Debater Answers (`QR Answer D` & `QR Answer C`) + Optional Follow-Up (`QR Follow`):**
   - Each side answers questions addressed to it using its own system prompt (preserving Rulings 382/383: Oracle keeps its guarded prompt; Challenger stays plain).
   - `QR Follow Build` -> `QR Follow Ask` -> `QR Follow Final` issues targeted follow-ups if an answer evaded a pressed point; `QR Follow D/C` collects answers.
4. **Merge & Persistence (`QR Merge` + `QR Record`):**
   - Appends Q&A transcript block into `T` for `Panel Build`.
   - Extracts `AGREE` pairs (`qa`) and passes them to `Judge Contradiction Build`.
   - Persists via Supabase RPC `odv1_record_question_round`.
   - **Fail-open invariant:** any unhandled fault inside QR logs a warning and skips QR cleanly without halting the debate!

**Wave 2 Target Files:**
- Create `orchestrator/stages_qr.ts` implementing `runQuestionRoundStage(cp, deps)` (fail-open) and wire `QUESTION_ROUND` into `orchestrator/runner.ts` between `ASSUME_CHECK` and `PANEL_JUDGING`.

---

## Subsystem 11: `Early Alternate` (`SX4ZWtgHNs96uBOo` Rev 42 + Main Callers)

**n8n Source:** Main Rev 49 `Early Alternate Build`, `Early Alternate Call` (calls `SX4ZWtgHNs96uBOo`, 18 nodes, 1500s timeout), `Get Early Alternate` (RPC `get_early_alternate`); Sub-workflow writes via RPC `record_early_alternate`.

**Exact Behavior:**
1. When `Panel Judging` launches, resolve the `#1` eligible alternate seat from `odv1_judge_order` (respecting family exclusion against debaters except all-Anthropic).
2. Speculatively invoke the `#1` alternate judge (or launch asynchronously in parallel with `Panel Curing` / `Enforcers`) and persist raw verdict via RPC `record_early_alternate` (or directly onto `cp.early_alternate` + DB RPC).
3. Before executing `Alternate Pass 1`, check `cp.early_alternate` / `get_early_alternate`: if a valid non-empty, non-truncated verdict already exists for that alternate seat, reuse it directly instead of re-billing the model!
4. Fail-open: if the speculative early alternate fails or times out, fall through cleanly to standard `Alternate Pass 1`.

**Wave 2 Target Files:**
- `orchestrator/runner.ts` + `orchestrator/stages_panel.ts`: add `EARLY_ALTERNATE` stage (or parallel launch during panel judging/curing with checkpoint persistence) and reuse in `ALTERNATE_PASS`.

---

## Subsystem 12: `Pass 3` (`__CAP = 3`) & Child Workflow Rev 27 (`MqQHRl7mQQ0z8QdT`)

**n8n Source:**
- Main Rev 49 `Second Alternate?` (`2,420`c), `Pass Accumulate` (`4,477`c), `Alternate Merge` (`235,418`c), `Alternate Merge ERT`, `Alternate Merge CPD`.
- Child Rev 27 `MqQHRl7mQQ0z8QdT` (`162` nodes: mirrors the full single-alternate `Panel Build -> Cure -> Judge Enforcer -> Send-Back -> Reread -> Gate -> Late Gate` pipeline).

**Exact Loop & Cap Rules (`Second Alternate?` + `Pass Accumulate`):**
1. **Total Pass Cap (`__CAP = 3`):**
   - Pass 1 runs in Main (`ALTERNATE_PASS_1`).
   - Up to `__CAP = 3` additional passes (`ALTERNATE_PASS_2`, `ALTERNATE_PASS_3`, `ALTERNATE_PASS_4`) run while `seatedCount < 3` and `alternatesSeated < 2` and eligible alternates remain.
2. **Transport/JSON Retry (1x per alternate):**
   - An alternate that fails on HTTP/transport error or JSON parse failure (explicitly EXCLUDING `finish_reason === 'length'` / `max_tokens` truncation) is eligible for **1** retry before advancing to the next seat in `odv1_judge_order`.
3. **Family Exclusion:**
   - Excludes any alternate sharing a provider/model family with either debater (except all-Anthropic matchups), honoring explicit roster priority (`odv1_judge_order`).
4. **Full Alternate Pipeline (Child Rev 27 Parity):**
   - Every alternate pass MUST run the IDENTICAL pipeline as primary judges: `Panel Build` (with `L2CHK`, `SYS` placement, `jflBlock`, inline annotations) -> `Judge Contradiction` check -> `Panel Cure` (full `Cure Check`) -> `Judge Enforcer` (with primer/retry/`pkgES2`) -> `Send-Back` (with `pkgLAY`/`ECW`/`pkgACX`/`E-HOLD-UNA`/`E-HOLD-UND`/`E-OOR`) -> `Reread` -> `Gate` (with `E-LAY`/`SCK624`) -> `Late Gate`.
5. **Final Merge (`Alternate Merge`):**
   - Runs `__acl` (`pkgACL`), `__rhd`, `__gca`, `Alternate Merge ERT` (`ert386`), and `Alternate Merge CPD` (`ASK 526` final `cpdSync`) before `SCORE_PANEL`.

**Wave 2 Target Files:**
- `orchestrator/runner.ts`: support loop `ALTERNATE_PASS` with `cp.alt_pass_count <= 3` (`maxAltPasses = 3`, max 2 alternates seated total).
- `orchestrator/stages_panel.ts`: unify alternate execution so every alternate pass invokes the exact same full panel-verification pipeline helper as primary judges, plus `Alternate Merge` (`ert386` + final `cpdSync`).

---

## Subsystem 13: Wave 2 Dead-Export Wiring Checklist (`36` Dead Exports -> Target `0`)

Measured live via `node tools/verify_n8n_ts_parity.mjs` (`249` scanned exports across `core/*` + `handlers/*`: `157` orchestrator-reachable, `56` HTTP-handler-only, **`36` dead with 0 runtime callers**):

| File | Dead Exports (`count`) | Wave 2 Action (Exact Wiring Target) |
|---|---|---|
| `core/contracts.ts` | `DIRECT_CALL_TIMEOUT_MS`, `CURE_CALL_TIMEOUT_MS` (`2`) | Wire into `orchestrator/transports.ts` timeout defaults for direct LLM & cure calls |
| `core/cure.ts` | `parseVoidPremiseEntry`, `rewriteVerdictSummary`, `enfTrialWhy`, `buildKsuAttributionSentence`, `matchCureResponseRule`, `isTrialOnlyCollisionRetraction`, `hasLiveRuleOnPair`, `checkKcRestatedResultRequirement` (`8`) | Wire ALL 8 into `core/panel_pipeline.ts` full `Cure Check` (`cureVerdicts`, `cureRecompute`, `cureRewrite`, `K-SU`/`K-V`/`K-C` evaluators) |
| `core/enforcer_parse.ts` | `extractChoiceText` (`1`) | Wire into `orchestrator/transports.ts` / `core/panel_pipeline.ts` reply extraction |
| `core/factual_appeal.ts` | `listTranscriptRoundKeys` (`1`) | Wire into `core/panel_cure_audit.ts` / `orchestrator/stages_panel.ts` round-key iteration (or un-export if internal-only) |
| `core/panel_artifacts.ts` | `LXX_DENY`, `buildL2WordCheckBlock` (`2`) | Wire into `orchestrator/stages_panel.ts` `Panel Build` (`preCheckBlock` + `L2CHK` into `SYS`) |
| `core/prompt_rules.ts` | `REV50_ORACLE_HARDENING_DIRECTIVE`, `REV50_ORACLE_PROMPT_RULES`, `REV49_ASK517_STANDING_RULE` (`3`) | Audit: if already baked verbatim into `prompts/intake_prompts.ts` & `prompts/panel_prompts.ts`, remove unused duplicate exports or wire into `verify_n8n_ts_parity.mjs`/prompts so 0 dead exports remain |
| `core/r398.ts` | `isR398UnprovenPrefixLine`, `scanR398UnprovenPress`, `routeBatchRestItem` (`3`) | Wire `isR398UnprovenPrefixLine`/`scanR398UnprovenPress` into `core/panel_cure_audit.ts` (`ADVERSE-AC` / `K-G4` unproven-press skip) and `routeBatchRestItem` into `orchestrator/stages_panel.ts` Enforcer Batch Rest |
| `core/sendback.ts` | `sendBackRecordLabel`, `formatB7MultiVerseTarget`, `extractAtIssueLines`, `checkEcwQuoteGrounded`, `resolvePremiseCardLinkId`, `prioritizeSendBackWithCompanions`, `CLOSECON_STAMP_RE`, `isCloseConStampedBreakLine`, `shouldSkipCollisionForCloseCon`, `parseRetractedForcedLine`, `ENFORCED_SENDBACK_RULES`, `evaluateSendBackTransportFailure`, `parseSendBackTransportFailureStamp`, `syncDefenderKeystoneCard` (`14`) | Wire ALL 14 into `core/panel_pipeline.ts` + `orchestrator/stages_panel.ts` Send-Back Build, Send-Back Record, `ECW` gate, Close-Contradiction stamp guards, transport-failure handling, and Keystone card sync |
| `core/text_utils.ts` | `md5Hex` (`1`) | Wire into `orchestrator/stages_persist.ts` / `handlers/persist_payload.ts` manifest/payload hashing (or remove unused export) |
| `handlers/sendback_extract.ts` | `verifyAcxKeepQuote` (`1`) | Wire into `core/panel_pipeline.ts` `pkgACX` (`acx531Cure`) `KEEP` quote verification |

**Wave 2 Acceptance Gate (automated):**
Run `node tools/verify_n8n_ts_parity.mjs --strict` after Wave 2 completes:
- `dead_zero_callers === 0`
- `prompt_constant_drifts === 0` (including resolving the `150`c `REV50_DEF_R22` drift detected in `prompts/intake_prompts.ts`!)
- `panel_placement_fails === 0`
- `unreplaced_placeholders === 0`
- `raw_dashes_in_prompts === 0`
- `pipeline_checks_passed === 20/20`
- `governance_04_0_ok === true` and `governance_382_383_ok === true`
- After Wave 1 + Wave 2 integrate and mirror sync runs (`node tools/sync_vercel_engine.mjs`), `node tools/verify_n8n_ts_parity.mjs --strict --strict-mirror` exits `0`.

---

*Non-Authorization Notice (`the_wall_manual v25 section 7.1`): Strictly offline technical specification; zero runtime files, n8n workflows, or live database rows modified. Nothing in this specification authorizes any live deployment, database write, or live run without explicit operator approval (`operational_doc v152 section 2`).*
