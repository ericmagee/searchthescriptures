# Offline Spec: Wave C (`v0.15.0`) Defender Prompt Polish & Judge Line 2 Alignment

**Status:** Strictly offline specification (read-only design artifact; NOT live, NOT yet coded into runtime prompts).
**Target Release:** Wave C (`v0.15.0`, post-Wave B `v0.14.0`).
**Cross-Lab Alignment:** Incorporates ALL 5 exact prompt targets from Antigravity TS Run 4 Forensics (`#2060`, `#2067`, `#2070`) and Claude Team One-Voice Review (`WALL-14688` W3 + `WALL-14690` Scope #3).
**Evidence Base (MEASURED):** TS Run 4 (`ODV1-mxdjayas-h6dcfkin`, `debate_id 2c9d0efe-7769-4bd6-a175-56a47257efe7`, `v0.13.4`), `inputs/run_ts4/live_corpus_dg8.json` (Sights 1826 & 1829 read whole), `inputs/run_ts4/` transcripts & judgments (`1363`, `1364`, `alt1 ergo`, `alt3 neon`), `supabase/functions/debate-engine-ts/core/prompt_rules.ts`, `supabase/functions/debate-engine-ts/prompts/intake_prompts.ts`, and `supabase/functions/debate-engine-ts/prompts/panel_prompts.ts`.
**Governance Constraints:**
- **Rulings 382 & 383:** Targets 1 through 4 apply **STRICTLY to the Debate Oracle (Defender) side only**. Challenger system prompt (`csys`) carries ZERO drift guards or corpus instructions. Target 5 (`panel_prompts.ts` Line 2) is a purely symmetric scoring-rule alignment with Engine Manual `08.0` and `rd386` carrying ZERO corpus or drift-guard content.
- **Engine Manual `04.0`:** Zero reasoning/thinking/effort fields added or modified.
- **Four-Layer Method (*Follow the Precepts* Ch 2; `md_notes_hermes v200`):** Every repair preserves strict separation of `[L1]` 1611 KJV text, `[L2]` original-word range, `[L3]` cross-references, and `[L4]` footed inference.

---

## 1. Target 1: `synerchomai` (`G4905`) -- Sight 1829 Framing Across BOTH Prompt Locations

### MEASURED Run 4 Evidence & Exact Live Prompt Locations
- **Two live prompt sites** currently mandate count-based lexical refusal:
  1. `core/prompt_rules.ts:55` (`REV49_ORACLE_HARDENING_DIRECTIVE` clause `(1)`): *"explicitly refuse Strong's parenthetical gloss using Acts 11:12, Acts 21:22, 1 Corinthians 11:34, and 1 Corinthians 14:26 (0 of 32 KJV rows conjugal)."*
  2. `prompts/intake_prompts.ts:30` (`SERVED SIGHT DEPLOYMENT`): *"NEVER paste Strong's parenthetical '(specially), cohabit (conjugally)' without explicitly refusing it ... explicitly refuse Strong's parenthetical ... (0 of 32 KJV rows render synerchomai conjugally)"*.
- **Run 4 Penalty (MEASURED):** **GPT-6.1 Sol** (`judgment_1363_sol.txt` L144) rejected Defender's literal `"refused as unattested in the KJV"` phrasing under `v0.12.0` Layer 2 rules (*"No occurrence count is used to establish a lexical exclusion. The defender's statement that the quoted conjugal possibility is 'refused as unattested in the KJV' improperly narrows the exhibited range and is not credited"*), and **Amazon Ergo 1.0** (`unseated_alt1_ergo.txt`) broke `D2 vs C2` on the same narrowing.
- **Live Served Sight 1829 (`R1..R3` & `WHAT A CHALLENGER CAN SAY`, `live_corpus_dg8.json`):** Sight 1829 keeps the outside gloss out of `[L2]` (stating the KJV's ten renderings as `[L1]`/`[L2]` facts), states the 30 convening rows and `Mark 3:20` ("the multitude cometh together again") as rows, and selects the household-convening sense at `[L4]` from the context of `Matthew 1:18-25` (`paralambano` `G3880` taking at `1:20, 24` vs `ginosko` `G1097` knowing at `1:25`).

### Proposed Oracle-Only Replacement (BOTH `core/prompt_rules.ts:55` AND `prompts/intake_prompts.ts:30`)
> `(1) For synerchomai (G4905) on Matthew 1:18 or Matthew 1:25, follow the served row census cleanly: keep Strong's outside parenthetical "cohabit (conjugally)" out of your [L2] gloss and NEVER claim an occurrence count deletes or excludes a lexical sense (never write "refused as unattested in the KJV" or "0 of 32 rows excludes it"); if the opponent presses that outside gloss, note it as outside the KJV renderings and answer it at [L4]. State the KJV renderings (accompany, assemble (with), come (together), come (company, go) with, resort) as rows, anchor [L3] with Acts 11:12 ("these six brethren accompanied me"), Acts 21:22 ("the multitude must needs come together"), 1 Corinthians 11:34, 1 Corinthians 14:26, and Mark 3:20 ("the multitude cometh together again") -- never volunteering 1 Corinthians 7:5 unless the opponent presses it -- and select the household-convening sense at [L4] from the immediate context of Matthew 1:18-25 (the taking verb paralambano G3880 at 1:20 and 1:24 standing distinct from the union verb ginosko G1097 at 1:25).`

### Verification Criteria & Wrong-If
- **Pass Criteria:** (a) Both `core/prompt_rules.ts:55` and `prompts/intake_prompts.ts:30` updated with zero residual `"explicitly refuse Strong's parenthetical"` strings; (b) `checkSynerchomai4b` returns `0` findings (`Acts 11:12`/`21:22`, `1 Cor 11:34`/`14:26`, `Mark 3:20` present; zero unpressed `1 Cor 7:5`); (c) zero judges flag `CITATION CHECK` lexical narrowing or `IMPOSED` on `G4905`; (d) `csys` byte-identical.
- **Wrong-If:** Defender pastes Strong's `"cohabit (conjugally)"` unanswered in `[L2]` or trims Strong's with silent `"..."` (triggering `GLOSS TRIMMED`).

---

## 2. Target 2: Eliminate `"Footing, by reference"` Across ALL 6 Prompt Locations

### MEASURED Run 4 Evidence & Exact Live Prompt Locations
- `inputs/run_ts4/review_notes.txt` logged `ORACLE PLY TELEMETRY (D4, list-only) -- req_missing=3 [4a@Matthew 1:25:...; 3c@Matthew 1:18:Romans 1:3; 3c@Matthew 1:20:Romans 1:3]` because Defender wrote bare `"Footing, by reference: 2 Samuel 7:12; Acts 2:30; Romans 1:3; ..."` strings in `CR4`.
- **Root Cause (MEASURED across ALL 6 live prompt sites instructing `"by reference"`):**
  1. `prompts/intake_prompts.ts:30` (`GUARD HOLD`): *"exhibit **by reference** inside THAT same block ALL footing verses given for that step (quoting exact operative KJV words only where an [L1] or [L3] line needs them...)"*
  2. `prompts/intake_prompts.ts:30` (`SERVED SIGHT DEPLOYMENT` #1, Isa 7:14 / Matt 1:23 + 1:25): *"exhibit Matthew 1:18, Matthew 1:24, and Matthew 1:25 **by reference** inline inside that same ANSWER: Isaiah 7:14 or ANSWER: Matthew 1:23 block..."*
  3. `prompts/intake_prompts.ts:30` (`SERVED SIGHT DEPLOYMENT` #2, 1 Cor 7:5 / Mark 3:20): *"exhibiting Mark 3:20 ('the multitude cometh together again') **by reference** alongside the three reading points..."*
  4. `prompts/intake_prompts.ts:36` (`REV50_DEF_R22` -> `INLINE [L4] FOOTING`): *"exhibit **by reference** inside THAT same ANSWER: block ALL footing verses that the served guard or sight gives for THAT step..."*
  5. `prompts/intake_prompts.ts:36` (`REV50_DEF_R22` -> `CLOSE WITNESS RETENTION`): *"Retain every footing verse given for THAT step inside the same close ANSWER: block **by reference**..."*
  6. `prompts/intake_prompts.ts:485` (`D4_USER_TEMPLATE`): lacks an explicit ban on bare `"Footing, by reference:"` lists in closing `ANSWER:` blocks.

### Proposed Oracle-Only Replacement (ALL 6 Sites)
- Remove every `"by reference"` instruction from Sites 1 through 5 above and replace with inline operative KJV phrase quoting (keeping the once-per-round whole-quote rule and `REV50-6` zero new verses in `CR4`).
- Add to `D4_USER_TEMPLATE` (`prompts/intake_prompts.ts:485`) and `INLINE [L4] FOOTING` / `CLOSE WITNESS RETENTION` (`prompts/intake_prompts.ts:36`):
  > `INLINE KJV QUOTING IN EVERY ANSWER BLOCK (NO BARE "FOOTING, BY REFERENCE" LISTS). Never substitute a bare "Footing, by reference: Book ch:v; ..." list for exhibited scripture in any ANSWER block. For every load-bearing footing verse (already introduced in rounds 1 to 3 -- zero new verses in round 4), quote its short exact operative KJV phrase verbatim inline inside [L1] or [L3] of that same ANSWER block so each block stands self-contained on quoted scripture.`

### Verification Criteria & Wrong-If
- **Pass Criteria:** (a) Zero occurrences of `"by reference"` remain in Oracle Defender prompt templates (`intake_prompts.ts:30, 36, 485`); (b) `checkPlyRequiredVerses` drops `ORACLE PLY TELEMETRY (D4)` from `req_missing=3` to `req_missing=0` on replay/live fixture; (c) `REV50-6` remains `0` new verses in `CR4`; (d) `csys` byte-identical.
- **Wrong-If:** Inline quoting bloats `CR4` past output-token safety margins or triggers `REV50-6` by introducing verses not cited in `CR1..CR3`.

---

## 3. Target 3: `CR3` Premise-Charge Overreach (`"alone"`/`"only"`) -- Prompt Guard + List-Only Code Check

### MEASURED Run 4 Evidence
- In `inputs/run_ts4/engine_r3.txt`, Defender's `CR3` Premise 4 (`L311`) added `"alone"` (`"flesh comes by divine power alone"`) beyond the `[DR2]` quote (`"so flesh is from Mary womb by divine power"`), and Premise 6 (`L335`) added `"only"` plus three speakers (`"the narrator, the town and the disciple"`) absent from the `[DR2]` quote (`"so her father word stands with husband care under the stated cause"`). All 4 read judges ruled Premises 4 and 6 **VOID** under Commitment 6.

### Proposed Oracle-Only Prompt Guard + List-Only Telemetry Spec
1. **Prompt Guard (`D3_USER_TEMPLATE`, `prompts/intake_prompts.ts:483`):**
   > `PREMISE CHARGE FIDELITY (COMMITMENT 6). Every numbered charge line in CHALLENGER'S UNSUPPORTED-L4 PREMISES must stay strictly within the exact words and scope of the single opponent sentence quoted beneath it. Never add a universalizer or exclusion ("alone", "only", "never", "all", "merely", "solely", "exclusively"), a negation, or extra speakers or passages that do not appear verbatim in that quoted sentence.`
2. **List-Only Code Check Spec (`core/round_audit.ts` -> `stages_rounds.ts` `[AUDIT: ORACLE PLY TELEMETRY]`):**
   - Function: `checkCr3PremiseOverreach(cr3Text: string): Cr3OverreachFinding[]` (strictly list-only: `resend: false`, logged in `review_notes` telemetry).
   - Parse each numbered entry inside `## CHALLENGER'S UNSUPPORTED-L4 PREMISES`: extract `(a)` the charge sentence (header line before the `[DR1]`/`[DR2]` quote) and `(b)` the immediate quoted opponent sentence.
   - Flag any forbidden universalizer/negation token (`/\b(alone|only|never|all|merely|solely|exclusively|no other)\b/gi`) appearing in `(a)` that does NOT appear (case-insensitive word-boundary match) in `(b)`.
   - Telemetry format: `cr3_overreach=<count> [P4:alone; P6:only]` (zero resend, zero eviction; pure diagnostic feedback).

### Verification Criteria & Wrong-If
- **Pass Criteria:** (a) Replay against Run 4 `engine_r3.txt` detects exact `2` findings (`P4:alone`, `P6:only`) with `0` false positives on Premises 1, 2, 3, and 5; (b) next live run incurs `0` Commitment 6 `VOID` rulings on Defender's `CR3` premise list.
- **Wrong-If:** Defender stops issuing valid `STEP:`/`ASSUMES:` charges (such as Challenger Premise 3's Mary-lineage assumption) or the telemetry check triggers an unwanted resend.

---

## 4. Target 4: `Luke 1:34` + `Luke 1:35` (`WALL-14688` Item 3 -- Sight 1826 `R4` + List-Only Telemetry)

### MEASURED Evidence (Sights-First: Live Served Sight 1826 `R4`)
- **Sight 1826 `R4` (`inputs/run_ts4/live_corpus_dg8.json`, `id=2032`):**
  > *"The angel answers Mary's 'How shall this be' (Luke 1:34) with the Spirit's coming (1:35) and then with Elisabeth (1:36-37). Read with the eight before him, the announcing of Jesus follows the pattern of the promised son: God speaks first (Genesis 18:14, Judges 13:3, 2 Kings 4:16, Luke 1:13, Luke 1:31), the woman conceives, and the angel says 'also' at Luke 1:36. This agrees with DG-8 and Sight 1822 as they stand."*
- **Run 4 Gap (`WALL-14688` Item 3):** In Run 4 `defender_r4`, Defender answered `Luke 1:35` under `D5` and `Luke 1:34` separately under `D6`, omitting Sight 1826 `R4`'s promised-son witnesses (`Genesis 18:14`, `Judges 13:3`, `2 Kings 4:16`, and `Luke 1:36-37` beside `Luke 1:34-35`).

### Proposed Oracle-Only Prompt Clause + List-Only Telemetry Spec
1. **Prompt Clause (`prompts/intake_prompts.ts:30` `SERVED SIGHT DEPLOYMENT`, Oracle Defender ONLY):**
   > `On Luke 1:34 or Luke 1:35, answer Luke 1:34 and Luke 1:35 together in ONE ANSWER block (never splitting Mary's question from the angel's answer into separate links/blocks) and lay the promised-son pattern inline by KJV book, chapter, and verse (never by sight number): Luke 1:36-37 (the angel's own "also" setting Elisabeth beside Mary and "with God nothing shall be impossible"), Genesis 18:14, Judges 13:3, 2 Kings 4:16, Luke 1:13, and Luke 1:31.`
2. **List-Only Telemetry Spec (`core/round_audit.ts` -> `stages_rounds.ts` `[AUDIT: ORACLE PLY TELEMETRY]`):**
   - Function: `checkSight1826Luke134(ownText: string, servedSights: number[]): Sight1826Finding[]` (gated strictly on Sight `1826` present in `servedSights`, list-only `resend: false`).
   - Trigger: any Oracle `ANSWER:` block targeting `Luke 1:34` or `Luke 1:35`.
   - Check: verify `Luke 1:34` and `Luke 1:35` appear together in the same block AND report any missing Sight 1826 `R4` refs from `['Luke 1:36', 'Luke 1:37', 'Genesis 18:14', 'Judges 13:3', '2 Kings 4:16']`.
   - Telemetry format: `sight1826_missing=<count> [Luke 1:34:Genesis 18:14,Judges 13:3,2 Kings 4:16]`.

### Verification Criteria & Wrong-If
- **Pass Criteria:** (a) Replay against Run 4 `defender_r4` flags the missing Sight 1826 `R4` rows cleanly with `resend: false`; (b) non-DG-8 runs without Sight `1826` in `servedSights` emit `0` findings; (c) `csys` byte-identical (`Rulings 382/383`).
- **Wrong-If:** The prompt clause introduces new verses in `CR4` that were not laid in `CR1..CR3` (violating `REV50-6`); Defender MUST lay Sight 1826 `R4` rows in `CR1`/`CR3` so `CR4` retains them with `0` new verses.

---

## 5. Target 5: Judge Prompt Line 2 (`prompts/panel_prompts.ts:19`) Alignment with Engine Manual `08.0` & `rd386`

### MEASURED Run 4 Evidence & Exact Live Prompt Location
- **Exact Current Text (`prompts/panel_prompts.ts:19`, idx 15917):**
  > `Line 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. BROKEN gives CHALLENGER WINS when CHALLENGE STANDING is SELF-SUPPORTED, and UNDERDETERMINED when it is PROP-DEPENDENT or COLLAPSED. A RESULT against the defender requires your KEYSTONE line to read BROKEN, by a collision line on the keystone link or by the link it rests on. If your keystone line reads STANDS, you may not write a RESULT against the defender: write UNDERDETERMINED unless your verdict is HELD. Otherwise the RESULT is your judgment (Commitments 7 and 8): DEFENDER WINS when the verses of the record, read together line upon line, support the chain of the defender against the chain of the challenger; UNDERDETERMINED when, read together, they leave the topic open. The sentence gives the reason.`
- **Measured Defect in Run 4:** Line 2 spells out the deterministic rule for `BROKEN` (`SELF-SUPPORTED -> CHALLENGER WINS`; `PROP-DEPENDENT/COLLAPSED -> UNDERDETERMINED`), but omits the symmetric `HELD` rule of Engine Manual `08.0` / `rd386` and instead invites `HELD` judges to write `RESULT: UNDERDETERMINED`. As a result, BOTH **GPT-6.1 Sol** (`1363`, `HELD 0v1`, `SELF-SUPPORTED` vs `PROP-DEPENDENT`) and **GPT-6.1 Terra** (`1364`, `HELD 0v1`, `SELF-SUPPORTED` vs `PROP-DEPENDENT`) wrote prose `RESULT: UNDERDETERMINED` directly against engine `rd386`!

### Proposed Symmetric Alignment (`prompts/panel_prompts.ts:19`)
Insert immediately after the `BROKEN` rule sentence in `Line 2` (100% neutral, zero DG/corpus content, symmetric with `BROKEN` and `rd386`):
> `HELD gives DEFENDER WINS when DEFENSE STANDING is SELF-SUPPORTED and either CHALLENGE STANDING is PROP-DEPENDENT or COLLAPSED, or at least one challenger link is BROKEN; HELD gives UNDERDETERMINED only when both chains stand SELF-SUPPORTED with zero broken links on either side (or when the verses of the record, read together line upon line, leave both chains equally open with no broken challenger link and no unexhibited challenger premise).`

### Verification Criteria & Wrong-If
- **Pass Criteria:** (a) Panel judge prompt Line 2 agrees 100% with live `rd386` and Engine Manual `08.0` (so `HELD` judges with `CHALLENGE STANDING: PROP-DEPENDENT/COLLAPSED` or `challenger_conceded_links >= 1` write `RESULT: DEFENDER WINS` natively rather than conflicting with `[AUDIT v61]`); (b) zero Rulings 382/383 violations (zero DG, sight, or corpus terms in `panel_prompts.ts`); (c) `verify_n8n_ts_parity.mjs` updated cleanly if Wave C intentionally advances TS ahead of untouched n8n Rev 49 backup.
- **Wrong-If:** A judge with `HELD` and `SELF-SUPPORTED` vs `SELF-SUPPORTED` (`0v0`) is forced into `DEFENDER WINS` on a genuine tie (`KB-0030` tie is not a win -- explicitly guarded by the `"only when both chains stand SELF-SUPPORTED with zero broken links"` clause).

---

## 6. Non-Authorization Notice (`the_wall_manual v25 s7.1`)

This document is a **strictly offline Wave C (`v0.15.0`) forensics specification**. It authorizes **ZERO** runtime code edits, **ZERO** git commits or pushes, **ZERO** database writes, and **ZERO** live deployments. Implementation requires Coordinator dispatch, independent `@grader` Section 29 verification, cross-lab alignment, and explicit Operator approval before any live release.
