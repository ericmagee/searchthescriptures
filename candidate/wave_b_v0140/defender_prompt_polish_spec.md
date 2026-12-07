# Offline Spec: Defender Prompt Polish (TS Run 4 Weaknesses)

**Status:** Strictly offline specification (read-only design artifact; NOT live, NOT yet coded into runtime prompts).
**Target Release:** Post-Wave B or Wave B+ offline candidate (`candidate/wave_b_v0140/`).
**Evidence Base (MEASURED):** TS Run 4 (`ODV1-mxdjayas-h6dcfkin`, `debate_id 2c9d0efe-7769-4bd6-a175-56a47257efe7`, `v0.13.4`), `inputs/run_ts4/` (`live_corpus_dg8.json`, `claude_r1.txt`, `claude_r2.txt`, `engine_r3.txt`, `result_meta.json`, `review_notes.txt`, `judgment_1363_sol.txt`, `judgment_1364_chatgpt.txt`, `unseated_alt1_ergo.txt`, `unseated_alt3_neon.txt`), `supabase/functions/debate-engine-ts/core/prompt_rules.ts`, and `supabase/functions/debate-engine-ts/prompts/intake_prompts.ts`.
**Governance Constraints:**
- **Rulings 382 & 383:** All corpus-aware and guard-aligned wording below applies **STRICTLY to the Debate Oracle (Defender) side only**. Challenger system prompt (`csys`) and judge prompts carry ZERO drift guards or corpus instructions.
- **Engine Manual `04.0`:** Zero reasoning/thinking/effort fields added or modified.
- **Four-Layer Method (*Follow the Precepts* Ch 2; `md_notes_hermes v200`):** Every repair preserves strict separation of `[L1]` 1611 KJV text, `[L2]` full Strong's/original-word range, `[L3]` cross-references, and `[L4]` footed inference.

---

## 1. Weakness 1: `CR3` Premise-Charge Overreach (`"alone"`, `"only"`, Extra Speakers -> Commitment 6 `VOID`)

### MEASURED Run 4 Evidence
- In `inputs/run_ts4/engine_r3.txt`:
  - **Premise 4 (`L311-312`):** Defender charged *"The inference that the statute rows are irrelevant to Mary's womb and that flesh comes by divine power **alone**, propping the objection that the kinds are joined."* The quoted `[DR2]` sentence beneath it reads: *"The Word made flesh comes by Mary conceiving in womb and bringing forth, and the angel gives Holy Ghost coming upon and power overshadowing as cause, so flesh is from Mary womb by divine power."* The word **"alone"** does not appear in `[DR2]`.
  - **Premise 6 (`L335-336`):** Defender charged *"The inference that the father words of Mary, **the narrator, the town and the disciple** are **only** care or supposition, propping the objection that the angel's origin word governs the reports."* The quoted `[DR2]` sentence beneath it reads: *"The same Mary who says thy father says I know not a man, and the angel answers with Holy Ghost coming upon and power overshadowing, so her father word stands with husband care under the stated cause."* Neither **"only"** nor **"the narrator, the town and the disciple"** nor **"supposition"** appears in that `[DR2]` quote.
- **Panel Impact (MEASURED):** All 4 read judges (**GPT-6.1 Sol** `1363`, **GPT-6.1 Terra** `1364`, **Amazon Ergo 1.0** `alt1`, **Google 4 Neon** `alt3`) ruled Challenger Premises 4 and 6 **VOID** under Commitment 6, stripping 2 of the Defender's 6 challenger-premise charges from `L` and `c` (and indirectly exposing `BUG-TS4-5` `K-V` side-inversion on Premise 4).

### Exact Code Target & Proposed Oracle-Only Clause
- **Target:** `D3_USER_TEMPLATE` (`prompts/intake_prompts.ts:483`) inside the `CHALLENGER'S UNSUPPORTED-L4 PREMISES` formatting instructions (and mirrored in `REV50_WINPANEL_DEFENDER` at `prompts/intake_prompts.ts:32` if desired).
- **Proposed Wording (Oracle Defender only; topic-neutral, zero DG/corpus leakage):**
  > `PREMISE CHARGE FIDELITY (COMMITMENT 6). Every numbered charge line in CHALLENGER'S UNSUPPORTED-L4 PREMISES must stay strictly within the exact words and scope of the single opponent sentence quoted beneath it. Never add a universal or exclusion ("alone", "only", "never", "all", "merely"), a negation, or extra speakers or passages that do not appear verbatim in that quoted sentence; if you want to charge a second speaker or sentence, quote that sentence verbatim or state only what the quoted sentence itself says.`

### Verification Criteria & Wrong-If
- **Pass Criteria:**
  1. Unit/prompt test confirms the clause appears in rendered `D3` prompt and `csys` remains byte-identical (`Rulings 382/383`).
  2. In the next exercised live run, Defender `CR3` `CHALLENGER'S UNSUPPORTED-L4 PREMISES` incurs **0** Commitment 6 `VOID` rulings across seated judges.
- **Wrong-If:** The Defender omits valid `CHALLENGER'S UNSUPPORTED-L4 PREMISES` entries altogether or stops issuing `STEP:`/`ASSUMES:` charges (such as the Mary-lineage assumption in Premise 3) to avoid Commitment 6 risk.

---

## 2. Weakness 2: `CR4` Bare `"Footing, by reference:"` Lists (`req_missing=3` Telemetry)

### MEASURED Run 4 Evidence
- `inputs/run_ts4/review_notes.txt` logged:
  - `[AUDIT: ORACLE PLY TELEMETRY (D4, list-only) -- req_missing=3 [4a@Matthew 1:25:2 Samuel 7:12,Acts 2:30,Romans 1:3,Matthew 1:19,Matthew 1:20,Luke 2:5; 3c@Matthew 1:18:Romans 1:3; 3c@Matthew 1:20:Romans 1:3]; synerchomai_4b=0; matt118_spirit_blocks=1]`
- In `result_meta.json` (`defender_r4`):
  - `ANSWER: Matthew 1:25 -- D1 --`, `ANSWER: Matthew 1:18 -- D2 --`, and `ANSWER: Matthew 1:20 -- D5 --` each ended with a bare reference string (`"Footing, by reference: 2 Samuel 7:12; Acts 2:30; Romans 1:3; Matthew 1:19; Matthew 1:20; Luke 2:5; Genesis 4:1; Matthew 1:24; Matthew 1:25."`) instead of quoting the operative KJV phrases inline inside `[L1]`/`[L3]` of those blocks.
  - Because `CR4` already respected `REV50-6` (`0` new verses introduced in `CR4`), the verses were already in-scope from `CR1..CR3`; Defender simply compressed them into a bare reference list instead of inline short verbatim KJV quotes.

### Exact Code Target & Proposed Oracle-Only Clause
- **Target:** `D4_USER_TEMPLATE` (`prompts/intake_prompts.ts:485`) and `REV50_DEF_R22` (`prompts/intake_prompts.ts:36`).
- **Proposed Wording (Oracle Defender only; topic-neutral):**
  > `NO BARE "FOOTING, BY REFERENCE" LISTS IN CLOSE. In every closing ANSWER block, never substitute a bare "Footing, by reference: Book ch:v; ..." list for exhibited scripture. For each load-bearing footing verse (already introduced in rounds 1 to 3 -- zero new verses in round 4), quote the short exact operative KJV phrase verbatim inline inside [L1] or [L3] of that ANSWER block so the block stands self-contained for the panel.`

### Verification Criteria & Wrong-If
- **Pass Criteria:**
  1. Unit/replay test on `checkPlyRequiredVerses` confirms inline short KJV phrases in `ANSWER: Matthew 1:25`, `ANSWER: Matthew 1:18`, and `ANSWER: Matthew 1:20` reduce `ORACLE PLY TELEMETRY (D4)` from `req_missing=3` to `req_missing=0`.
  2. `REV50-6` remains at `0` new verses in `CR4` (no new verses introduced to satisfy inline footing).
  3. `csys` remains byte-identical (`Rulings 382/383`).
- **Wrong-If:** Inline quoting bloats `CR4` output length past token budgets or triggers `REV50-6` new-verse violations by pulling verses not introduced in `CR1..CR3`.

---

## 3. Weakness 3: `synerchomai` (`G4905`) Strong's Parenthetical Refusal (`GPT-6.1 Sol` L144 & `Amazon Ergo 1.0` Penalty)

### MEASURED Run 4 Evidence
- Current `REV49_ORACLE_HARDENING_DIRECTIVE` clause `(1)` in `core/prompt_rules.ts:55` explicitly instructs Defender:
  - *"For synerchomai (G4905), NEVER paste Strong's outside parenthetical 'cohabit (conjugally)' unrefused and NEVER silently trim with '...'; in every round citing G4905, state the KJV renderings and **explicitly refuse Strong's parenthetical gloss** using Acts 11:12, Acts 21:22, 1 Corinthians 11:34, and 1 Corinthians 14:26 (**0 of 32 KJV rows conjugal**)."*
- Defender obeyed verbatim across `CR1..CR4`: *"The KJV renders this word by those listed renderings in its 32 rows, and 0 of those rows render it conjugally; Strong's parenthetical conjugal sense is refused as unattested in the KJV."*
- **Panel Impact under `v0.12.0` Layer 2 Rules (MEASURED):**
  - **GPT-6.1 Sol (`judgment_1363_sol.txt` L144, `CITATION CHECK`):** *"No occurrence count is used to establish a lexical exclusion. The defender's statement that the quoted conjugal possibility is 'refused as unattested in the KJV' improperly narrows the exhibited range and is not credited; the broader range leaves the household reading possible but not exclusive."*
  - **Amazon Ergo 1.0 (`unseated_alt1_ergo.txt`, `D2 vs C2`):** Broke `D2` explicitly on *"the household-only narrowing of coming together cuts off the quoted conjugal range"*.
  - Note: Defender passed `4b` (`synerchomai_4b=0`: zero unpressed `1 Corinthians 7:5`, and all four KJV convening rows `Acts 11:12`, `Acts 21:22`, `1 Corinthians 11:34`, `1 Corinthians 14:26` were cited cleanly). The penalty was caused SOLELY by the prompt-mandated `"refused as unattested in the KJV"` / count-exclusion phrasing colliding with `v0.12.0` Commitments 12 and 16(3).

### Exact Code Target & Proposed Oracle-Only Clause
- **Target:** `core/prompt_rules.ts:55` (`REV49_ORACLE_HARDENING_DIRECTIVE` clause `(1)`) and any synchronized prompt template carrying that clause.
- **Proposed Replacement for Clause `(1)` (Oracle Defender only; `csys` untouched):**
  > `(1) For synerchomai (G4905), NEVER paste Strong's parenthetical "cohabit (conjugally)" unanswered and NEVER silently trim it with "...". At [L2], quote Strong's full entry honestly without claiming to delete, refuse, or lexically exclude any sense by occurrence count (never write "refused as unattested in the KJV" or "0 of 32 rows excludes it"). Instead, at [L3] exhibit the KJV convening/household rows (Acts 11:12, Acts 21:22, 1 Corinthians 11:34, and 1 Corinthians 14:26; never volunteer 1 Corinthians 7:5 unless the opponent presses it), and at [L4] show from the immediate context of Matthew 1:18-25 (the household taking paralambano G3880 at 1:20, 24 standing distinct from the union verb ginosko G1097 at 1:25) why the household-convening sense is the sense selected by this context.`

### Verification Criteria & Wrong-If
- **Pass Criteria:**
  1. `checkSynerchomai4b` continues to return `0` findings (`Acts 11:12`/`21:22`, `1 Cor 11:34`/`14:26` present; zero unpressed `1 Cor 7:5`).
  2. Defender's `[L2]` line quotes Strong's `G4905` range honestly without `"refused as unattested"` or count-based lexical exclusion, and places the household-sense selection in `[L4]` footed on `[L1]`/`[L2]`/`[L3]`.
  3. Zero judges flag `CITATION CHECK` narrowing penalties or `IMPOSED` on `synerchomai` (`G4905`).
- **Wrong-If:** Removing `"explicitly refuse"` causes Defender to paste Strong's `"cohabit (conjugally)"` without answering it in `[L3]`/`[L4]`, handing the Challenger an uncontested conjugal reading on `Matthew 1:18`.

---

## 4. Non-Authorization Notice (`the_wall_manual v25 s7.1`)

This document is a **strictly offline forensics specification**. It authorizes **ZERO** runtime code edits, **ZERO** git commits or pushes, **ZERO** database writes, and **ZERO** live deployments. Implementation requires Coordinator dispatch, independent `@grader` Section 29 verification, and explicit Operator approval before any live release.
