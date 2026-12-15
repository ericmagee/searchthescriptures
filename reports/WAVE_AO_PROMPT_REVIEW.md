# Wave AO Prompt Restoration and Challenger-Oracle Review Sheet (`Ruling 77` Line-by-Line Review)

> [!IMPORTANT]
> **STATUS: READY FOR OPERATOR LINE-BY-LINE REVIEW (`Ruling 77`) -- CLAUDE ONE-VOICE `WALL-15746` S1 PASS (with `B1-9..B1-12` completion lines verified against `063078c` and `3e47728`).**
> **ZERO prompt files have been edited.** Every `BEFORE` block below is verified character-for-character against live production commit `063078c317fdc487b1f567eb001b63d9ce5951df` (`v0.50.0` Wave AN v5). No prompt edit will be applied until you approve the lines below.

---

## Quick Review Map

| Section | Scope | File(s) | Items | Status |
|---|---|---|---|---|
| **Part 1, Group 1** | Challenger-Oracle Intake Fixes (strictly `isChalOracle`-scoped) | `prompts/intake_prompts.ts` | `A1`, `2a`, `2b`, `2c`, `3a`, `3b`, `A4` | Ready for Approval |
| **Part 1, Group 2** | Conflict-Free Enforcer and Oversight Anti-Drift Restorations | `prompts/panel_prompts.ts`, `orchestrator/stages_panel.ts`, `orchestrator/stages_rounds.ts`, `handlers/assume_check_build.ts` | `B1-1..B1-12`, `B2`, `B3`, `B4` | Ready for Approval |
| **Part 1, Group 3** | Judge Rulebook Long-Context Footing Anti-Drift Restorations | `prompts/panel_prompts.ts` (`:176`) | `B5-1..B5-5` | Ready for Approval |
| **Part 1, Group 4** | Book Sentence `D1` Restoration (`Follow the Precepts` Ch. 2) | `core/cure.ts`, `orchestrator/stages_rounds.ts` | `D1-1..D1-17` | Ready for Approval |
| **Part 2, Decision 1** | Optional NEW Challenger-Oracle `PROSE GRANT vs FORMAL CONCESSION` Rule | `prompts/intake_prompts.ts` (`isChalOracle` only) | `A1-opt` | **Operator Decision (`KEEP / DROP`)** |
| **Part 2, Decision 2** | 7 Old `3e47728` Content Clauses Flagged Against `[L4]` Field Rule | `prompts/panel_prompts.ts`, `orchestrator/stages_panel.ts`, `orchestrator/stages_rounds.ts` | `B1-1b..B1-5b`, `B1-7b`, `B1-8b` | **Operator Decision (`KEEP / DROP`)** |
| **Part 2, Decision 3** | `D1` Propagation to 4 Additional `L4_LAYER_DEFINITION_RULE` Sites | `prompts/panel_prompts.ts` (`:174, :263, :268, :634`) | `D1` Shared Constant vs. 17-Site Split | **Operator Decision (`KEEP / DROP`)** |
| **Part 3** | Protected, Locked, and Unchanged Surfaces | Locked Plain/Defender prompts, `2d`, `D1-19`, `D2(b)`, `D2(c)` | `0`-byte diff verified | Unchanged |

---

# Part 1: Anti-Drift Restorations and Challenger-Oracle Prompt Fixes (Ready for Approval)

## Group 1: Challenger-Oracle Intake Fixes (`prompts/intake_prompts.ts`)

**Isolation Guarantee (`Rulings 382/383`):** Every change in Group 1 executes strictly inside `isChalOracle` (`buildInitSystemPrompts`, `:389-406`), `ORACLE_CHAL_C3_COACHING` (`:185`, Challenger-Oracle only), or `if (input.isOracle)` inside `case 'C3'` / `case 'C4'` (`:777-779`, `:829-831`). Base constants `REV50_ORACLE9` (`:88`), `REV50_GUARDHOLD` (`:92`), `REV50_CHAL_DD_DISCIPLINE` (`:109`), `C2_USER_TEMPLATE` (`:678`), `C3_USER_TEMPLATE` (`:680`), and `C4_USER_TEMPLATE` (`:682`) remain **`0`-byte diff**, guaranteeing **`0`-byte diff** on locked `Plain Challenger csys` (`9,419 B / 4ca698a297489964`), `Plain Challenger C1..C4`, `Plain Defender dsys/D1..D4`, and `Oracle Defender dsys/D1..D4`.

### `A1`: Re-Attach Untouched `REV50_CHAL_DD_DISCIPLINE` (`DD-1..DD-3`) at Challenger-Oracle `C3` and `C4`
- **Locations:** `prompts/intake_prompts.ts:109` (kept 100% verbatim, `0`-byte diff), `:777-779` (`case 'C3'`), `:829-831` (`case 'C4'`).
- **Why:** In Run 35, `ORACLE DISCIPLINE (DD-1..DD-3)` was served in `csys` and early rounds but dropped before Link Examination (`[DR3]`) and Closing (`[DR4]`), where the Challenger Oracle slipped into in-round prose grants.

**BEFORE (`prompts/intake_prompts.ts:777-779`, `case 'C3'`):**
```ts
      if (input.isOracle) {
        base += ORACLE_CHAL_C3_COACHING + ORACLE_CHAL_R3_NEW_SUPPORT_NOTE;
      }
```

**AFTER (`prompts/intake_prompts.ts:777-779`, `case 'C3'`):**
```ts
      if (input.isOracle) {
        base += ORACLE_CHAL_C3_COACHING + ORACLE_CHAL_R3_NEW_SUPPORT_NOTE + REV50_CHAL_DD_DISCIPLINE;
      }
```

**BEFORE (`prompts/intake_prompts.ts:829-831`, `case 'C4'`):**
```ts
      if (input.isOracle) {
        base += ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE;
      }
```

**AFTER (`prompts/intake_prompts.ts:829-831`, `case 'C4'`):**
```ts
      if (input.isOracle) {
        base += ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE + REV50_CHAL_DD_DISCIPLINE;
      }
```

---

### `2a`: Clean Base Grant-First Line Replacement (Keeps `"with its row"` Verbatim; No `"I grant"` Clause)
- **Location:** `prompts/intake_prompts.ts:401` (`guardHoldText`, chained `.replace(...)` strictly inside `isChalOracle`; `REV50_GUARDHOLD` at `:92` stays `0`-byte diff).
- **Why:** The existing `"Where you agree with a sense the opponent states..."` phrasing nudged the Challenger Oracle toward opening with concessions. The prose `"I grant"` ban is separated cleanly into Part 2 Decision Item 1 (`A1-opt`).

**BEFORE (verbatim inside `REV50_GUARDHOLD`, `prompts/intake_prompts.ts:92`):**
```text
Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.
```

**AFTER (applied strictly inside `isChalOracle` on `guardHoldText` at `:401`):**
```text
Where the opponent presses a word sense or verse against your link, answer from the verse and its layers directly and state what the text establishes for your link, with its row.
```

---

### `2b`: Remove Stock Phrase `"It fits the link"` (Hit 1)
- **Location:** `prompts/intake_prompts.ts:389-394` (`oracle9Text`, chained `.replace(...)` strictly inside `isChalOracle`; `REV50_ORACLE9` at `:88` stays `0`-byte diff).
- **Why:** Removes the canned `"It fits the link"` stock phrase while keeping the `[L4]` placement rule intact.

**BEFORE (verbatim inside `REV50_ORACLE9`, `prompts/intake_prompts.ts:88`):**
```text
Write "It fits the link" only inside the [L4], after the layers.
```

**AFTER (applied strictly inside `isChalOracle` on `oracle9Text` at `:389-394`):**
```text
State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link".
```

---

### `2c`: Remove Stock Phrase `"It fits the link"` (Hit 2)
- **Location:** `prompts/intake_prompts.ts:401` (`guardHoldText`, chained `.replace(...)` strictly inside `isChalOracle`; `REV50_GUARDHOLD` at `:92` stays `0`-byte diff).
- **Why:** Removes the second canned `"It fits the link"` stock phrase inside `ANSWER A PRESS WITH THE FIT (ruling 421)`.

**BEFORE (verbatim inside `REV50_GUARDHOLD`, `prompts/intake_prompts.ts:92`):**
```text
Write "It fits the link" only after the words that show the fit.
```

**AFTER (applied strictly inside `isChalOracle` on `guardHoldText` at `:401`):**
```text
State the fit in your own words from the layers; never use the stock phrase "It fits the link".
```

---

### `3a`: Resolve `[DR3]` Clash Between `USE DEFENDER CR3 GRANTS` and `"No other moves are admissible"`
- **Location:** `prompts/intake_prompts.ts:777-779` (`case 'C3'`, applied via `base = base.replace(...)` strictly inside `if (input.isOracle)`; shared `C3_USER_TEMPLATE` at `:680` stays `0`-byte diff for Plain Challenger).
- **Why:** In Run 35, `C3_USER_TEMPLATE`'s blanket closing line `"No other moves are admissible"` collided with `ORACLE_CHAL_C3_COACHING` telling the Challenger Oracle to press the Defender's `[CR3]` grants and narrowings inside `[DR3]`.

**BEFORE (verbatim tail of `C3_USER_TEMPLATE`, `prompts/intake_prompts.ts:680`):**
```text
No other moves are admissible -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede.
```

**AFTER (applied via `base = base.replace(...)` strictly inside `if (input.isOracle)` at `:777-779`):**
```text
No other moves are admissible for your own links -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede, and inside each relevant LINK block and press answer you also press the defender's [CR3] grants, narrowings, and dropped limbs against the defender's [CR1] declared chain.
```

---

### `3b`: Add Defender Dropped-Limb = `CONCEDED` Rule to `ORACLE_CHAL_C3_COACHING`
- **Location:** `prompts/intake_prompts.ts:185` (`ORACLE_CHAL_C3_COACHING`, Challenger-Oracle ONLY).
- **Why:** States the exact link-round rule in `[DR3]` so the Challenger Oracle quotes the Defender's verbatim `[CR3]` grants, narrowings, and dropped limbs inside the `[DR3]` LINK block and press answer and demonstrates from `[CR1]` why the Defender's declared position cannot stand without the dropped limb (before Ruling 377 bars new D-link charges in `[DR4]`).

**BEFORE (`prompts/intake_prompts.ts:185`):**
```text
USE DEFENDER CR3 GRANTS INSIDE DR3 LINK BLOCKS. Whenever the defender's prior round (CR3) grants that a step of its answer has no row, narrows a link (NARROWED TO:), withdraws or drops a limb ("I drop...", "I withdraw...", "I do not rest..."), or makes any substantive grant on a contested step, quote and lay that verbatim defender grant, narrowing, or withdrawal directly inside the DR3 LINK block answering that press, pressing it against the link that answer defends (never leave a defender grant, narrowing, or withdrawal sitting unused until DR4, where new charges are barred).
```

**AFTER (`prompts/intake_prompts.ts:185`):**
```text
DEFENDER CR3 GRANTS AND DROPPED LIMBS (MANDATORY IN DR3). Under the link-round rule, a limb the defender drops or narrows out in [CR3] is CONCEDED whenever the defender's stated [CR1] position needs that limb (a narrowing is spared only when the kept limb by itself still carries the [CR1] position). For every [CR3] grant, narrowing (NARROWED TO:), or dropped limb ("I drop...", "I withdraw...", "I do not rest...", or a step granted to have no row), quote the defender's exact [CR3] words inside the [DR3] LINK block and press answer covering that link, and show from [CR1] why the defender's stated position needs that dropped limb and cannot stand on the kept limb alone (Ruling 377 bars new D-link charges in [DR4]).
```

---

### `A4`: `[DR4]` Ruling 377 Bar and Full Stage-Content Parity Confirmation
- **Locations:** `prompts/intake_prompts.ts:682` (`C4_USER_TEMPLATE`) and `:198-212` (`ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE`).
- **Verification:** Confirmed 100% intact (`NO NEW PRESS`, zero new verses, zero premise list, zero charges or grades against `D1..Dn` -> `DISREGARDED (ruling 377)`). Zero strategy blocks, served sights/conclusions/DGs, mandatory challenges, Commitment 6/12 guards, or zero-new-verses guards are removed or shortened at any stage (`C1..C4` or `csys`). Only change at `C4` is `A1` appending untouched `REV50_CHAL_DD_DISCIPLINE` inside `if (input.isOracle)` at `:830`. (Per `WALL-15738` Part 2, the earlier `1 Cor 7:5` sense-shift note was retracted as no shift occurred under Sight 1829.)

---

## Group 2: Conflict-Free Enforcer and Oversight Anti-Drift Restorations (`B1-1..B1-12`, `B2`, `B3`, `B4`)

Every restoration in Group 2 brings back an anti-drift guard dropped during Wave AM (`5fb3848`) with **zero conflict** against `L4 field length MAX is 130 char.` (`Ruling 75`), Item 1 (`Ruling 83`), or Option A (`Ruling 85`). (The 7 separate old `3e47728` clauses that ask models to explain why the grade follows inside `[L4]` are split cleanly into Part 2 Decision Item 2.)

### `B1-1`: `ENFORCER_FOLLOWUP_RULES` (`prompts/panel_prompts.ts:245`, `K-S3`)
- **Restores:** Verbatim quote-verification and anti-bare-verdict-jump guard (dropped from `3e47728:231`).

**BEFORE (`prompts/panel_prompts.ts:245`):**
```text
RULE FOUR-LAYER PROOF (binds BOTH AGREE and DISAGREE on every K-S3 line): prove every AGREE and DISAGREE on one line with [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) when a word is at issue> | [L3] <distinct supporting Book Ch:V; [L3] MAX 6 verses.> "<exact KJV words>" (separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. A tension between two texts is not harmonized; it is held. " + BARRED_L4_PHRASES_TEXT + "
```

**AFTER (`prompts/panel_prompts.ts:245`):**
```text
RULE FOUR-LAYER PROOF (binds BOTH AGREE and DISAGREE on every K-S3 line): prove every AGREE and DISAGREE on one line with [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) when a word is at issue> | [L3] <distinct supporting Book Ch:V; [L3] MAX 6 verses.> "<exact KJV words>" (separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. Verify every verse-bound quote stands verbatim in the verse named (never bare bar-restating prose, never dropping 1-2 bare words and jumping straight to a verdict). A tension between two texts is not harmonized; it is held. " + BARRED_L4_PHRASES_TEXT + "
```

---

### `B1-2`: `JUDGE_ENFORCER_USER_ROLE_REMINDER` (`prompts/panel_prompts.ts:262-263`)
- **Restores:** Verbatim quote-verification and anti-bare-verdict-jump guard (dropped from `3e47728:247`).

**BEFORE (`prompts/panel_prompts.ts:262-263`):**
```ts
`ENFORCER ROLE REMINDER (Commitments 1-17, Isaiah 28:10): You are the debate-panel enforcer checking the judges' written grades strictly against the quoted 1611 KJV debate record above -- never import outside doctrine, training defaults, or unquoted assumptions. Apply one equal four-layer standard ([L1] one primary KJV scripture | [L2] Hebrew/Greek of that single [L1] verse & full gloss | [L3] supporting scriptures across the record separated by ; ${L3_MAX_VERSES_RULE} | ${L4_LAYER_DEFINITION_RULE}) to both sides alike. ${BARRED_L4_PHRASES_TEXT} A tension between two texts is not harmonized; it is held. On EVERY AGREE and EVERY DISAGREE, prove the right grade on one line with counted [L1] | [L2 when a word is at issue] | [L3] | [L4] from the record.`
```

**AFTER (`prompts/panel_prompts.ts:262-263`):**
```ts
`ENFORCER ROLE REMINDER (Commitments 1-17, Isaiah 28:10): You are the debate-panel enforcer checking the judges' written grades strictly against the quoted 1611 KJV debate record above -- never import outside doctrine, training defaults, or unquoted assumptions. Apply one equal four-layer standard ([L1] one primary KJV scripture | [L2] Hebrew/Greek of that single [L1] verse & full gloss | [L3] supporting scriptures across the record separated by ; ${L3_MAX_VERSES_RULE} | ${L4_LAYER_DEFINITION_RULE}) to both sides alike. Never bare bar-restating prose or bare-word verdict jumps, and every verse-bound quote must stand verbatim in the verse named. ${BARRED_L4_PHRASES_TEXT} A tension between two texts is not harmonized; it is held. On EVERY AGREE and EVERY DISAGREE, prove the right grade on one line with counted [L1] | [L2 when a word is at issue] | [L3] | [L4] from the record.`
```

---

### `B1-3`: `JUDGE_ENFORCER_RULES` (`prompts/panel_prompts.ts:265`, `RULE FOUR-LAYER PROOF`)
- **Restores:** Verbatim quote-verification, anti-bare-verdict-jump, and anti-bar-restatement guard (dropped from `3e47728:249`).

**BEFORE (`prompts/panel_prompts.ts:265`):**
```text
Put only ONE scripture in [L1]; place every additional supporting verse (same chapter or other passages) in [L3]. Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. A tension between two texts is not harmonized; it is held. " + BARRED_L4_PHRASES_TEXT + "
```

**AFTER (`prompts/panel_prompts.ts:265`):**
```text
Put only ONE scripture in [L1]; place every additional supporting verse (same chapter or other passages) in [L3]. Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. Verify every verse-bound quote stands verbatim in the verse named -- NEVER drop 1-2 bare words and jump straight to a verdict, and NEVER restate the evidentiary bar. A tension between two texts is not harmonized; it is held. " + BARRED_L4_PHRASES_TEXT + "
```

---

### `B1-4`: `REREAD_HEAD` (`prompts/panel_prompts.ts:267-268`, Second Reading)
- **Restores:** Verbatim quote-verification and anti-bare-verdict-jump guard (dropped from `3e47728:252`).

**BEFORE (`prompts/panel_prompts.ts:267-268`):**
```ts
BOTH AGREE and DISAGREE carry the substantive RULE FOUR-LAYER PROOF on their line ([L1] one primary verse with quoted KJV words | [L2] Hebrew/Greek of that [L1] verse when a word is at issue | [L3] distinct supporting verse(s) with quoted KJV words; ${L3_MAX_VERSES_RULE} | ${L4_LAYER_DEFINITION_RULE}), for either side alike. ${BARRED_L4_PHRASES_TEXT} A tension between two texts is not harmonized; it is held.
```

**AFTER (`prompts/panel_prompts.ts:267-268`):**
```ts
BOTH AGREE and DISAGREE carry the substantive RULE FOUR-LAYER PROOF on their line ([L1] one primary verse with quoted KJV words | [L2] Hebrew/Greek of that [L1] verse when a word is at issue | [L3] distinct supporting verse(s) with quoted KJV words; ${L3_MAX_VERSES_RULE} | ${L4_LAYER_DEFINITION_RULE}), for either side alike. Verify every verse-bound quote stands verbatim in the verse named -- never bare bar-restating prose or bare-word verdict jumps. ${BARRED_L4_PHRASES_TEXT} A tension between two texts is not harmonized; it is held.
```

---

### `B1-5`: `runErgoOversightGate` `APPROVE` Template (`orchestrator/stages_panel.ts:3446` at `063078c`)
- **Restores:** Anti-boilerplate `"limits hold"` guard (dropped from `3e47728:3249`; content clause `"state what [L1]-[L3] establish from the record"` is split cleanly into Part 2 Decision Item 2 as `B1-5b`).

**BEFORE (`orchestrator/stages_panel.ts:3446`):**
```ts
`- If the Primary Enforcer override passes all three checks: OVERSIGHT: <id> -- APPROVE -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V; ${L3_MAX_VERSES_RULE}> "<exact KJV words>" | [L4] <${L4_MAX_CHARS_RULE}>\n`
```

**AFTER (`orchestrator/stages_panel.ts:3446`):**
```ts
`- If the Primary Enforcer override passes all three checks: OVERSIGHT: <id> -- APPROVE -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V; ${L3_MAX_VERSES_RULE}> "<exact KJV words>" | [L4] <${L4_MAX_CHARS_RULE} Never boilerplate like "limits hold".>\n`
```

---

### `B1-6`: `runErgoOversightGate` `VETO` Template (`orchestrator/stages_panel.ts:3447` at `063078c`)
- **Restores:** Concise VETO failure-reason requirement (dropped from `3e47728:3250`).

**BEFORE (`orchestrator/stages_panel.ts:3447`):**
```ts
`- If the Primary Enforcer override fails ANY check: OVERSIGHT: <id> -- VETO -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V; ${L3_MAX_VERSES_RULE}> "<exact KJV words>" | [L4] <${L4_MAX_CHARS_RULE}>\n\n`
```

**AFTER (`orchestrator/stages_panel.ts:3447`):**
```ts
`- If the Primary Enforcer override fails ANY check: OVERSIGHT: <id> -- VETO -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V; ${L3_MAX_VERSES_RULE}> "<exact KJV words>" | [L4] <${L4_MAX_CHARS_RULE} State why the primary override fails.>\n\n`
```

---

### `B1-7` and `B1-8`: `E_SYN_RULES` and `CLOSE_ENFORCER_FOUR_LAYER_APPENDIX` (`orchestrator/stages_rounds.ts:7355` and `:7363` at `063078c`)
- **Restores:** Verbatim quote-verification and anti-bare-verdict-jump guard at both identical literal copies (dropped from `3e47728:7354` and `:7364`; `D1` combined view is also shown below under Group 4 `D1-16`/`D1-17`).

**BEFORE (identical line at `orchestrator/stages_rounds.ts:7355` and `:7363`):**
```ts
'[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim ([L3] MAX 6 verses.; separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. '
```

**AFTER (`B1-7` / `B1-8` conflict-free ONLY, without `D1`):**
```ts
'[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim ([L3] MAX 6 verses.; separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. Verify every verse-bound quote stands verbatim in the verse named (never bare bar-restating prose or bare-word verdict jumps). '
```

**AFTER (combined `D1 + B1-7` / `D1 + B1-8`, if both Group 2 and Group 4 `D1` are approved):**
```ts
'[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim ([L3] MAX 6 verses.; separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. Verify every verse-bound quote stands verbatim in the verse named (never bare bar-restating prose or bare-word verdict jumps). '
```

---

### `B1-9`: `ASSUME_CHECK_PROMPT` (`handlers/assume_check_build.ts:331-334` at `063078c`, `3e47728:322`)
- **Restores:** Exact `3e47728` anti-restatement clause `"never merely restating the evidentiary bar"` directly beside `BARRED_L4_PHRASES_TEXT` (per `WALL-15746` S1 completion).

**BEFORE (`handlers/assume_check_build.ts:331-334`):**
```ts
  L4_LAYER_DEFINITION_RULE +
  ' ' +
  BARRED_L4_PHRASES_TEXT +
  ' A tension between two texts is not harmonized; it is held.\nRead only the words given to you. Bring no doctrine, no training knowledge and no verse that side did not quote. The side\'s own sentences are not scripture; only quoted verse words count.\nReply with one line per fact and nothing else:\n'
```

**AFTER (`handlers/assume_check_build.ts:331-334`):**
```ts
  L4_LAYER_DEFINITION_RULE +
  ' ' +
  BARRED_L4_PHRASES_TEXT +
  ' ([L4]: never merely restating the evidentiary bar.) A tension between two texts is not harmonized; it is held.\nRead only the words given to you. Bring no doctrine, no training knowledge and no verse that side did not quote. The side\'s own sentences are not scripture; only quoted verse words count.\nReply with one line per fact and nothing else:\n'
```

---

### `B1-10`: `TASK 2, PRESS-CHECK` / `PFT` (`handlers/assume_check_build.ts:550-553` at `063078c`, `3e47728:532`)
- **Restores:** Exact `3e47728` anti-restatement clause `"never restating the evidentiary bar"` directly beside `BARRED_L4_PHRASES_TEXT` (per `WALL-15746` S1 completion).

**BEFORE (`handlers/assume_check_build.ts:550-553`):**
```ts
        L4_LAYER_DEFINITION_RULE +
        ' ' +
        BARRED_L4_PHRASES_TEXT +
        ' A tension between two texts is not harmonized; it is held.\nPRESS-CHECK reply, one line per press:\n'
```

**AFTER (`handlers/assume_check_build.ts:550-553`):**
```ts
        L4_LAYER_DEFINITION_RULE +
        ' ' +
        BARRED_L4_PHRASES_TEXT +
        ' ([L4]: never restating the evidentiary bar.) A tension between two texts is not harmonized; it is held.\nPRESS-CHECK reply, one line per press:\n'
```

---

### `B1-11`: `groundSendBackCandidatesWithEnforcer` (`orchestrator/stages_panel.ts:3815` at `063078c`, `3e47728:3619`)
- **Restores:** Exact `3e47728` anti-restatement clause `"never restating the evidentiary bar"` directly beside `BARRED_L4_PHRASES_TEXT` (per `WALL-15746` S1 completion).

**BEFORE (`orchestrator/stages_panel.ts:3815`):**
```ts
    `${BARRED_L4_PHRASES_TEXT}\n` +
```

**AFTER (`orchestrator/stages_panel.ts:3815`):**
```ts
    `${BARRED_L4_PHRASES_TEXT} ([L4]: never restating the evidentiary bar.)\n` +
```

---

### `B1-12`: `JCC_FOUR_LAYER_APPENDIX` in `stageJudgeContradiction` (`orchestrator/stages_panel.ts:7686` at `063078c`, `3e47728:7462`)
- **Restores:** Exact `3e47728` anti-restatement clause `"never restating the evidentiary bar"` directly beside `BARRED_L4_PHRASES_TEXT` (per `WALL-15746` S1 completion).

**BEFORE (`orchestrator/stages_panel.ts:7686`):**
```ts
    `${BARRED_L4_PHRASES_TEXT} A tension between two texts is not harmonized; it is held.`;
```

**AFTER (`orchestrator/stages_panel.ts:7686`):**
```ts
    `${BARRED_L4_PHRASES_TEXT} ([L4]: never restating the evidentiary bar.) A tension between two texts is not harmonized; it is held.`;
```

---

### `B2`: `buildSendBackUserPrompt` (`prompts/panel_prompts.ts:724`, `WALL-15738 D2(a)`)
- **Restores:** Unauthorized drop `"Nor does a bare burden-survival or both-readings restatement."` (was `3e47728:703`; code validator `L4_BAR_RESTATEMENT_RES` still enforces both).

**BEFORE (`prompts/panel_prompts.ts:724`):**
```ts
'Keeping or revising ANY substantive grade or CHANGE TO rewrite in EITHER direction (DEFENDER or CHALLENGER: LINK BROKEN, UNDERDETERMINED, STANDS, FORCED, ANSWER CHECK MEETS or MISSES, CONCEDED LINKS: 0 or >=1, UNEXHIBITED including NARROWING counts, WHICH HOLDS, RESULT: DEFENDER WINS or CHALLENGER WINS or UNDERDETERMINED, STANDING, KEYSTONE: STANDS or BROKEN, FINAL, TALLY TOTAL, RULING/PREMISE SPARED, or VERDICT) MUST prove the grade from the quoted debate record across all four layers ([L1]+[L2]+[L3]+[L4]) under Commitments 1, 2, 3, 4, 7, 8, 13, and 16; merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation. '
```

**AFTER (`prompts/panel_prompts.ts:724`):**
```ts
'Keeping or revising ANY substantive grade or CHANGE TO rewrite in EITHER direction (DEFENDER or CHALLENGER: LINK BROKEN, UNDERDETERMINED, STANDS, FORCED, ANSWER CHECK MEETS or MISSES, CONCEDED LINKS: 0 or >=1, UNEXHIBITED including NARROWING counts, WHICH HOLDS, RESULT: DEFENDER WINS or CHALLENGER WINS or UNDERDETERMINED, STANDING, KEYSTONE: STANDS or BROKEN, FINAL, TALLY TOTAL, RULING/PREMISE SPARED, or VERDICT) MUST prove the grade from the quoted debate record across all four layers ([L1]+[L2]+[L3]+[L4]) under Commitments 1, 2, 3, 4, 7, 8, 13, and 16; merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation. Nor does a bare burden-survival or both-readings restatement. '
```

---

### `B3`: `runErgoOversightGate` Retry Prompt (`orchestrator/stages_panel.ts:3556` at `063078c`, `WALL-15738 Ergo VETO`)
- **Restores:** Unauthorized drop `"that fails to reach the override grade"` (was `3e47728:3358`).

**BEFORE (`orchestrator/stages_panel.ts:3556`):**
```ts
        ? `Where your OVERSIGHT APPROVE [L4] used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings"), either prove the override grade directly from [L1]-[L3] (${L4_MAX_CHARS_RULE}) OR switch your decision to VETO. `
```

**AFTER (`orchestrator/stages_panel.ts:3556`):**
```ts
        ? `Where your OVERSIGHT APPROVE [L4] used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings") that fails to reach the override grade, either prove the override grade directly from [L1]-[L3] (${L4_MAX_CHARS_RULE}) OR switch your decision to VETO. `
```

---

### `B4`: `runErgoOversightGate` Check 1 (`orchestrator/stages_panel.ts:3442` at `063078c`, `WALL-15738 D1` Oversight Check 1)
- **Restores:** Item-1-safe link test `", each linked to the inference,"` directly inside Oversight Check 1 (dropped from `3e47728:3245`).

**BEFORE (`orchestrator/stages_panel.ts:3442`):**
```ts
    '1. Does the Primary Enforcer [L4] step stand on at least two lower layers shown on the line strictly from the DEBATE ROUNDS record without importing any unstated scope or reading?\n'
```

**AFTER (`orchestrator/stages_panel.ts:3442`):**
```ts
    '1. Does the Primary Enforcer [L4] step stand on at least two lower layers shown on the line, each linked to the inference, strictly from the DEBATE ROUNDS record without importing any unstated scope or reading?\n'
```

---

## Group 3: Judge Rulebook Long-Context Footing Anti-Drift Restorations (`B5-1..B5-5`, `prompts/panel_prompts.ts:176`)

All 5 sites live inside `PANEL_JUDGE_SYS_BASE` (`prompts/panel_prompts.ts:176`), where Wave AM (`5fb3848`) shortened long-context footing reminders near the bottom of the judge prompt.

### `B5-1`: Second `FOOTING LAYERS` Anti-Drift Anchor at `DEBATE RULE VIOLATION`
- **Restores:** Full second copy of `FOOTING LAYERS` directly at the `DEBATE RULE VIOLATION` grading rule (was `3e47728:163`, minus retired `judge_fix8` tag per `Ruling 83` Item 7) instead of pointing 35 KB upward to `"FOOTING LAYERS above"`.

**BEFORE (`prompts/panel_prompts.ts:176`):**
```text
On every COLLISION POINTS line you grade DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN, exhibit on that line itself at least two lower layers of DIFFERENT kinds, read by FOOTING LAYERS above (md_notes_rulings 400). A BROKEN line without them is a DEBATE RULE VIOLATION.
```

**AFTER (`prompts/panel_prompts.ts:176`):**
```text
On every COLLISION POINTS line you grade DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN, exhibit on that line itself at least two lower layers of DIFFERENT kinds, read by FOOTING LAYERS (md_notes_rulings 400). FOOTING LAYERS (md_notes_rulings 400: L3 is supporting verse(s) for L1): ONE single quoted KJV verse given with its book, chapter and verse is [L1] (never multiple verses stacked under [L1]); a named Hebrew or Greek word standing in that [L1] verse given with its meaning is [L2]; every further supporting KJV verse quoted with its book, chapter and verse after that [L1] verse (same chapter or other passages) is [L3], whether or not it is tagged. A reference with no quotation adds no layer. A tag alone makes no layer, and relabelling a verse in a judgment does not change what the block shows. A BROKEN line without them is a DEBATE RULE VIOLATION.
```

---

### `B5-2` and `B5-3`: Defender and Challenger `CONCEDED LINKS` Burden-Rule Parentheticals (`2` Identical Sites on `prompts/panel_prompts.ts:176`)
- **Restores:** Item-1-safe `", each linked to the inference"` link-check requirement in both burden-rule parentheticals.

**BEFORE (`2` identical occurrences on `prompts/panel_prompts.ts:176`):**
```text
(the burden rule, the same in every round: a load-bearing [L4] counts only when it exhibits at least two prior layers shown on the line; fewer floats and carries zero weight)
```

**AFTER (`2` identical occurrences on `prompts/panel_prompts.ts:176`):**
```text
(the burden rule, the same in every round: a load-bearing [L4] counts only when it exhibits at least two prior layers shown on the line, each linked to the inference; fewer floats and carries zero weight)
```

---

### `B5-4` and `B5-5`: Defender and Challenger `CONCEDED LINKS` `SUPPORTED`-Link Sentences (`2` Identical Sites on `prompts/panel_prompts.ts:176`)
- **Restores:** Item-1-safe `", each linked to the inference"` link-check requirement in both `SUPPORTED`-link sentences.

**BEFORE (`2` identical occurrences on `prompts/panel_prompts.ts:176`):**
```text
A link whose block exhibits at least two prior layers of footing, with no borrowed step, is SUPPORTED and is not counted, even when no cited verse states the link's conclusion in words: an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test, which is never applied.
```

**AFTER (`2` identical occurrences on `prompts/panel_prompts.ts:176`):**
```text
A link whose block exhibits at least two prior layers of footing, each linked to the inference, with no borrowed step, is SUPPORTED and is not counted, even when no cited verse states the link's conclusion in words: an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test, which is never applied.
```

---

## Group 4: Book Sentence `D1` Restoration (`D1-1..D1-17`)

Places the verbatim `Follow the Precepts` Chapter 2 sentence (`"A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference."`) directly ahead of the untouched operator-approved `[L4]` block (`Ruling 83` Item 1), restoring all `17` full-sentence sites from `3e47728`:

- **Sites `D1-1..D1-15` (all `15` interpolate `L4_LAYER_DEFINITION_RULE` from `core/cure.ts:1119-1120`):**
  1. `core/qr_and_contradiction.ts:94` (`JUDGE_CONTRADICTION_PROMPT`)
  2. `handlers/assume_check_build.ts:331` (`ASSUME_CHECK_PROMPT`)
  3. `handlers/assume_check_build.ts:550` (`TASK 2, PRESS-CHECK` / `PFT`)
  4. `orchestrator/stages_panel.ts:3437` (`runErgoOversightGate` header)
  5. `orchestrator/stages_panel.ts:3554` (`runErgoOversightGate` `E-ERGO-OVERSIGHT-RETRY`)
  6. `orchestrator/stages_panel.ts:3812` (`groundSendBackCandidatesWithEnforcer`)
  7. `orchestrator/stages_panel.ts:7685` (`JCC_FOUR_LAYER_APPENDIX`, `stageJudgeContradiction`)
  8. `prompts/panel_prompts.ts:44` (`ENFORCER_FOUR_LAYER_CORE`)
  9. `prompts/panel_prompts.ts:51` (`normalizeCloseEnforcerFourLayerPrompt`)
  10. `prompts/panel_prompts.ts:111` (`ENFORCER_POSTURE_PROMPT` Commitment E3)
  11. `prompts/panel_prompts.ts:236` (`CURE_RULE_GENERAL`)
  12. `prompts/panel_prompts.ts:243` (`ENFORCER_FOLLOWUP_SYS`)
  13. `prompts/panel_prompts.ts:252` (`JUDGE_ENFORCER_SYS`)
  14. `prompts/panel_prompts.ts:725` (`buildSendBackUserPrompt`)
  15. `prompts/panel_prompts.ts:783` (`buildGateUserPrompt`)
  *(Propagation note: `L4_LAYER_DEFINITION_RULE` is also interpolated at `4` additional sites that did not hold `D1` at `3e47728` -- see **Part 2, Decision Item 3** below for your `KEEP / DROP` call on whether those 4 sites share the constant or stay untouched.)*

**BEFORE (`core/cure.ts:1119-1120`, `L4_LAYER_DEFINITION_RULE`, covering `D1-1..D1-15`):**
```ts
export const L4_LAYER_DEFINITION_RULE =
  'Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';
```

**AFTER (`core/cure.ts:1119-1120`, `L4_LAYER_DEFINITION_RULE`, covering `D1-1..D1-15`):**
```ts
export const L4_LAYER_DEFINITION_RULE =
  'Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';
```

- **Sites `D1-16` and `D1-17` (`2` literal full-sentence copies in `orchestrator/stages_rounds.ts:7355` `E_SYN_RULES` and `:7363` `CLOSE_ENFORCER_FOUR_LAYER_APPENDIX`):**

**BEFORE (identical literal line at `orchestrator/stages_rounds.ts:7355` and `:7363`):**
```ts
'[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim ([L3] MAX 6 verses.; separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. '
```

**AFTER (`D1-16` / `D1-17` with `D1` restored -- see Group 2 `B1-7`/`B1-8` above for combined `D1 + B1` text):**
```ts
'[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim ([L3] MAX 6 verses.; separate multiple [L3] verses with ;) | Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char. '
```

---

# Part 2: Three Items Flagged Explicitly for Operator Decision (`KEEP / DROP`)

## Decision Item 1 (`A1-opt`): Standalone NEW Challenger-Oracle `PROSE GRANT vs FORMAL CONCESSION` Line
- **Target:** Challenger-Oracle only (`prompts/intake_prompts.ts`, strictly inside `isChalOracle` / `if (input.isOracle)`; leaves operator-ruled `REV50_CHAL_DD_DISCIPLINE` at `:109` 100% untouched and `0`-byte diff on all Plain and Oracle Defender prompts).
- **Why flagged for explicit decision:** This is a **new rule** (not a restoration from `3e47728`). It pairs the prose `"I grant"` ban with the formal `NARROWED TO / CONCEDED` reconciliation in one standalone line so `DD-2` stays word-for-word untouched while preventing the Challenger Oracle from writing prose `"I grant"` concessions in Rounds 3 and 4.

**PROPOSED OPTIONAL LINE (`A1-opt`):**
```text
PROSE GRANT vs FORMAL CONCESSION: Never write "I grant" or concede a verse, word sense, or context-stripped term in prose; formal LINK n: NARROWED TO: or LINK n: CONCEDED of your own link (Rounds 3-4) applies ONLY when that specific link lacks two exhibited lower layers (never to a guard-held reading).
```
- **Decision:** `KEEP` (append strictly to Challenger-Oracle `C3`/`C4`) or `DROP` (ship `A1` with untouched `REV50_CHAL_DD_DISCIPLINE` only).

---

## Decision Item 2 (`B1-1b..B1-5b`, `B1-7b`, `B1-8b`): Seven Old Pre-Wave-AM Content Clauses Flagged Against Your Layer 4 Rule
- **Why flagged for explicit decision:** During `WALL-15744` S1 review, the Claude team flagged these 7 old `3e47728` clauses as a potential conflict with your approved Layer 4 rule (`"The link is shown by the layers; it is not written inside the [L4] field."` + `"L4 field length MAX is 130 char."`), because instructing Enforcers/Oversight to `"state what those layers establish and why the grade follows"` inside `[L4]` can pull models back toward the Run 33 GPT-6.1 Sol length-overrun pattern. All 12 conflict-free quote-verification and anti-bare-verdict-jump guards are already covered in Part 1 Group 2 (`B1-1..B1-12`).

| ID | File and Live `063078c` Line | Exact Old `3e47728` Clause Flagged for `KEEP / DROP` |
|---|---|---|
| **`B1-1b`** | `prompts/panel_prompts.ts:245` (`ENFORCER_FOLLOWUP_RULES`) | `and state what those layers establish and why the grade follows` |
| **`B1-2b`** | `prompts/panel_prompts.ts:262-263` (`JUDGE_ENFORCER_USER_ROLE_REMINDER`) | `state what those layers establish and why the grade follows` |
| **`B1-3b`** | `prompts/panel_prompts.ts:265` (`JUDGE_ENFORCER_RULES`) | `and state what those layers establish and why the right grade follows` |
| **`B1-4b`** | `prompts/panel_prompts.ts:267-268` (`REREAD_HEAD`) | `and state what those layers establish and why the grade follows` |
| **`B1-5b`** | `orchestrator/stages_panel.ts:3446` (`runErgoOversightGate` `APPROVE`) | `state what [L1]-[L3] establish from the record` (`3e47728`: `"stating the grounded link standing on [L1]-[L3] from the record"`) |
| **`B1-7b`** | `orchestrator/stages_rounds.ts:7355` (`E_SYN_RULES`) | `explaining why the grade follows` |
| **`B1-8b`** | `orchestrator/stages_rounds.ts:7363` (`CLOSE_ENFORCER_FOUR_LAYER_APPENDIX`) | `explaining why the contradiction holds or fails` |

- **Decision:** `KEEP` (restore all 7 clauses alongside `B1-1..B1-8`) or `DROP` (keep Part 1 Group 2 strictly to the 12 conflict-free guards `B1-1..B1-12`).

---

## Decision Item 3 (`D1` Propagation Across 4 Additional Sites, per `WALL-15746`)
- **Why flagged for explicit decision:** In `063078c`, the shared constant `L4_LAYER_DEFINITION_RULE` (`core/cure.ts:1119-1120`) is interpolated at the `15` sites that held `D1` at `3e47728` (`D1-1..D1-15`) **plus `4` additional sites that did not hold `D1` at `3e47728`**:
  1. `prompts/panel_prompts.ts:174` (`PANEL_METHOD_TOP`)
  2. `prompts/panel_prompts.ts:263` (`JUDGE_ENFORCER_USER_ROLE_REMINDER` / `B1-2`)
  3. `prompts/panel_prompts.ts:268` (`REREAD_HEAD` / `B1-4`)
  4. `prompts/panel_prompts.ts:634` (`buildCureUserPrompt`)
- *(Note: zero conflict with `B1-2` or `B1-4` because those clauses sit cleanly after `${L4_LAYER_DEFINITION_RULE}`.)*
- **Decision:**
  - **`KEEP` (Single Shared Constant):** Update `L4_LAYER_DEFINITION_RULE` once so all `21` sites (`15` original interpolated + `4` additional interpolated + `2` literal `D1-16..D1-17`) carry one uniform Layer 4 block.
  - **`DROP` (Original 17 Sites Only):** Split into a second constant used strictly at the `15` original interpolated sites (`D1-1..D1-15`) plus the `2` literal sites (`D1-16..D1-17`), leaving those `4` additional sites (`:174`, `:263`, `:268`, `:634`) completely unchanged.

---

# Part 3: Protected, Dropped, and Unchanged Surfaces

The following surfaces remain **100% untouched (`0`-byte diff)** in Wave AO:

1. **Locked `Plain Challenger csys` (`Rulings 382/383`):** `9,419 B` (`sha256_16 = 4ca698a297489964`) and `Plain Challenger C1..C4` (`C2_USER_TEMPLATE`, `C3_USER_TEMPLATE`, `C4_USER_TEMPLATE` untouched).
2. **Locked `Plain Defender dsys` (`Rulings 382/383`):** `9,423 B` (`sha256_16 = f096a873c504f612`) and `Plain Defender D1..D4`.
3. **`Oracle Defender dsys` and `Oracle Defender D1..D4`:** `REV50_ORACLE9` (`:88`) and `REV50_GUARDHOLD` (`:92`) remain `0`-byte diff; all Group 1 fixes apply strictly to `isChalOracle` / `if (input.isOracle)`.
4. **`2d` (`PROVEN IN [<round>]`):** **DROPPED completely** (`0`-byte diff on `C2_USER_TEMPLATE` and `case 'C2'`).
5. **`D1-19` (`core/panel_cure_audit.ts:1491`, `K-L4LEN`):** Remains strictly `"L4 field length MAX is 130 char."` (`Ruling 75`, Run 33 GPT-6.1 Sol eviction fix; NOT restored to old coaching wording).
6. **`D2(c)` (`core/sendback.ts:2141`, `undOk`):** Keeps `OPEN:` + 6-quoted-words-per-side duty (`Ruling 83` Item 7 / `#25`; retired canned stock phrases stay removed).
7. **`D2(b)` (`core/qr_and_contradiction.ts:971-974`, `JUDGE_CONTRADICTION_OVERRIDE_HEADER`):** Remains verbatim as approved in `Ruling 83` Item 4 Row 13 (`0`-byte diff).
8. **Companion Offline Wave AO Code-Only Fixes (`BUG-R35-1..5`, Non-Prompt, Preliminary Code-Only Grade: `PASS (DEFECT_COUNT: 0)`):**
   - `BUG-R35-1` (`core/panel_pipeline.ts`): Prevent synthetic `RETRACTED` stub from overwriting grounded `CHANGE TO / REGRADE` rewrites.
   - `BUG-R35-2` (`core/sendback.ts`): Suppress same-grade `E-PREM` send-backs while refusing to suppress mixed multi-premise or `CONCEDED LINKS: 0` mismatches.
   - `BUG-R35-3` (`orchestrator/stages_panel.ts`): Route direct `K-TALLY` through deterministic tally bypass cleanly.
   - `BUG-R35-4` (`core/panel_cure_audit.ts`): Evaluate `K-LXX` strictly per-line with LXX-targeted refusal and comma-bounded negative-declaration patterns.
   - `BUG-R35-5` (`orchestrator/stages_rounds.ts`): Sanitize synthesis em/en dashes and strip leading/trailing ellipses before `S-J` verbatim substring matching.
