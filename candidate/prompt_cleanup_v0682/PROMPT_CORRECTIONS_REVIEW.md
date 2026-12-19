# Prompt Corrections Review Sheet -- Rev 3 (`candidate/prompt_cleanup_v0682`, Ruling 77 & Ruling 171)

- **Scope:**
  - **Part A (Spots 1-4, including Spot 3F `WALL-15944`):** 4 rule-only Judge/Enforcer prompt fixes in `prompts/panel_prompts.ts` + 2 targeted Enforcer prompt fixes in `orchestrator/stages_panel.ts` (`E-LAY` `RIGHT: RE-EVALUATE` token + `E-ENF-FORMAT-RETRY-2` single `130`-char rule), incorporating `WALL-15953` (#1, #2, #3) and `WALL-15954` (#9, #10).
  - **Part B (Spots 5-8):** 1 symmetric `UNEXHIBITED` precedence rule in `prompts/panel_prompts.ts` (`WALL-15954` #8) + 3 Oracle-only cleanup spots in `prompts/intake_prompts.ts` (`WALL-15954` #5, #6, #7; Spot 8B dropped per `WALL-15953` #4 & `21:15 CST` ruling), mirrored to `vercel-dashboard/engine/` when approved.
- **Standing Anti-Drift Countermeasures (`Ruling 171`, PERMANENT -- 100% UNTOUCHED):** `ORACLE_OPERATOR_ANCHOR`, `JUDGE_ENFORCER_OPERATOR_MANTRA`, `ENFORCER_FOUR_LAYER_CORE`, `EXPLICIT TRAINING-KNOWLEDGE BAN`, `ORACLE_DEF_PHASE_WEAKNESS_CORE`, `ORACLE_DEF_PHASE_TAIL_D1..D3` (zero deletions), `ORACLE_DEF_R23_FAULT_TRACKING_NOTE`, `ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE` (100% verbatim untouched: `FULL OPPONENT FAULT WRAP-UP`, `FOUNDATIONAL ROUND 1 CLOSING STAMP`, and `CLOSING REMINDER TO THE PANEL`), and the 6-verse `[L3]` cap (`K2`) remain **100% verbatim untouched**.
- **Plain Neutrality Locked (`Rulings 382/383`):** Plain `csys` (`9,384 B` / `dccd71ee307d4073`), Plain `dsys` (`9,388 B` / `7f5ad0ecb993c91f`), and all 8 Plain round prompts (`D1..D4`, `C1..C4`) stay **0-byte diff**.
- **Ruling 77 Gate:** `0` `.ts` source files, mirrors, or tests edited yet.
- **Combined Net Runtime Prompt Change:** **`-819` chars** (`5,650 -> 4,831` chars across touched spans; Part A `-1,510` chars, Part B `+691` chars).

## 1. Net Character Delta Summary (MEASURED)

| Part / Spot | File & Line(s) | Constant / Function | Before (chars) | After (chars) | Net Delta |
|---|---|---|---:|---:|---:|
| **Part A -- Spot 1** | `prompts/panel_prompts.ts:175, 177, 253` | `PANEL_JUDGE_SYS_BASE` (`-186`), `POSTURE_PART2` (`-91`), `JUDGE_ENFORCER_JAGR` (`-91`) | 1,516 | 1,148 | **-368** |
| **Part A -- Spot 2** | `prompts/panel_prompts.ts:264` | `JUDGE_ENFORCER_RULES` (`RULE E-ANS`) | 457 | 473 | **+16** |
| **Part A -- Spot 3** | `prompts/panel_prompts.ts:264` + `orchestrator/stages_panel.ts:4094, 5348-5349` | `JUDGE_ENFORCER_RULES` (`-1,266`) + `groundSendBackCandidatesWithEnforcer` (`+115`) + `E-ENF-FORMAT-RETRY-2` (`-83`) | 2,585 | 1,351 | **-1,234** |
| **Part A -- Spot 4** | `prompts/panel_prompts.ts:264` | `JUDGE_ENFORCER_RULES` (`RULE E-COL`, 12-word Commitment 16(3) clause) | 129 | 205 | **+76** |
| *Part A Subtotal* | *2 runtime files* | *Spots 1-4 (incl. `WALL-15953/15954/15944`)* | *4,687* | *3,177* | ***-1,510*** |
| **Part B -- Spot 5** | `prompts/panel_prompts.ts:175` (x2) | `PANEL_JUDGE_SYS_BASE` (`CONCEDED LINKS` + `CHALLENGER CONCEDED LINKS`) | 310 | 594 | **+284** |
| **Part B -- Spot 6** | `prompts/intake_prompts.ts:88, 100, 438-441, 456-459, 741` | `REV50_ORACLE9` (`+159`), `REV50_GUARDHOLD` (`+80`), `buildSide()` (`0` dedup), `D4_USER_TEMPLATE` Oracle-only block (`+77`) | 219 | 535 | **+316** |
| **Part B -- Spot 7** | `prompts/intake_prompts.ts:88, 101, 199` | `REV50_ORACLE9` (`P3 +83`), `REV50_TEXTPROOF` (`P4 +65`), `ORACLE_DEF_PHASE_TAIL_D3` (`P5 +129`) | 248 | 525 | **+277** |
| **Part B -- Spot 8** | `prompts/intake_prompts.ts:200-201` | `ORACLE_DEF_PHASE_TAIL_D4` (`-186`; Spot 8B dropped -- `ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE` untouched) | 186 | 0 | **-186** |
| *Part B Subtotal* | *2 runtime files* | *Spots 5-8 (`Ruling 171` + `WALL-15953/15954`)* | *963* | *1,654* | ***+691*** |
| **GRAND TOTAL** | **3 runtime files (+ 3 mirrors)** | **All 8 spots combined** | **5,650** | **4,831** | **-819** |

Simulated post-edit constant totals (MEASURED in Node):
- `PANEL_JUDGE_SYS_BASE`: `54,383 -> 54,481` chars (`+98` net after Spot 1 `-186` + Spot 5 `+284`; `applyDraftRulebookPatches()` passes all 11 fail-closed anchors, `len=58,028`).
- `POSTURE_PART2`: `20,515 -> 20,424` chars (`-91`; `>= 19,807` floor intact).
- `JUDGE_ENFORCER_JAGR`: `20,819 -> 20,728` chars (`-91`; `JUDGE_ENFORCER_JAGR.endsWith(POSTURE_PART2) === true`, 100% byte-identical 17 Commitments body).
- `JUDGE_ENFORCER_RULES`: `12,688 -> 11,514` chars (`-1,174`).
- `r107Sentence` occurrences across `prompts/panel_prompts.ts`: `8` (`3` in `PANEL_JUDGE_SYS_BASE`, `2` in `POSTURE_PART2`, `2` in `JUDGE_ENFORCER_JAGR`, `1` in `JUDGE_ENFORCER_RULES`).
- Plain `csys`: `9,384 B` / `sha256_16 = dccd71ee307d4073` (**0-byte diff**). Plain `dsys`: `9,388 B` / `sha256_16 = 7f5ad0ecb993c91f` (**0-byte diff**).

## 2. Live Caller, Guard & Plain-Isolation Verification (MEASURED)

| Symbol / Rule | Live Callers / Guards / Plain Isolation Verified | Status |
|---|---|---|
| `PANEL_POSTURE_PROMPT` -> `POSTURE_PART2` (`panel_prompts.ts:177, 186`) | `stages_intake.ts:11, 252` sends `PANEL_POSTURE_PROMPT` (not `intake_prompts.ts:547/569`). | **LIVE** (Spot 1) |
| `PANEL_JUDGE_SYS_BASE` (`panel_prompts.ts:175`) | `panel_prompts.ts:489-490, 530` (`buildPanelJudgeMessages`, `applyDraftRulebookPatches`). | **LIVE** (Spots 1 & 5) |
| `JUDGE_ENFORCER_JAGR` (`panel_prompts.ts:253`) | `panel_prompts.ts:666, 698` (`buildEnforcerSystemPrefix`, `buildEnforcerFollowupMessages`). | **LIVE** (Spot 1) |
| `JUDGE_ENFORCER_RULES` (`panel_prompts.ts:264`) | `panel_prompts.ts:668` (`buildEnforcerSystemPrefix`). | **LIVE** (Spots 2-4) |
| `E-PREM`, Stage-1 `E-HOLD`, `E-RES` | `core/panel_pipeline.ts:1256` `RULING_127_STRIPPED_ENFORCER_RULES = new Set(['E-PREM', 'E-HOLD', 'E-RES'])`. `0` live Stage-1 callers. | **RETIRED** (Spot 3) |
| `E-KEY` & `E-TALLY` | `core/panel_pipeline.ts:1301-1311`; `stages_panel.ts:4557, 4638, 4659, 5085-5086, 6199`. | **LIVE** (kept in Spot 3) |
| `E-LAY` `RIGHT:` token (`stages_panel.ts:3886-3980, 4094`) | `isBlockedPremiseRegradeRight` (`L3886`) blocks `SPARED`/`COUNTED`/`DOES NOT FOLLOW`; `isBlockedElayRegradeRight` (`L3910`) blocks those 3 + `RESULT`/`KEYSTONE` flips; `isZeroDeltaSameGradeElayDisagree` (`L3946`) blocks same-grade `KEYSTONE`/`RESULT`/`ANSWER CHECK`. `RIGHT: RE-EVALUATE` parses via `parseEs2Replies` (`ENF_RIGHT_WORDS`, `core/enforcer_parse.ts:4`) and returns `false` on both guards across all 4 `E-LAY` shapes. | **LIVE** (Spot 3E) |
| `E-ENF-FORMAT-RETRY-2` (`stages_panel.ts:5346-5350`) | Fires inside `stageEnforcers` when `[L4]` tightening retry is triggered (`WALL-15944`). States `120` alongside `<= 130` and `${L4_MAX_CHARS_RULE}`; cleaned to `${L4_MAX_CHARS_RULE}` once. | **LIVE** (Spot 3F) |
| `REV50_ORACLE9` (`L88`), `REV50_GUARDHOLD` (`L100`), `REV50_TEXTPROOF` (`L101`) | Injected strictly inside `if (profile === 'oracle')` in `buildSide()` (`intake_prompts.ts:431-503`); Plain branch (`L505-521`) never references them. | **ORACLE-ONLY** (Spots 6 & 7) |
| `ORACLE_DEF_PHASE_TAIL_D3` (`L199`), `ORACLE_DEF_PHASE_TAIL_D4` (`L200-201`) | Appended strictly inside `if (input.isOracle)` in `buildRoundUserPrompt()` (`D3` `L832-837`, `D4` `L907-913`). Verified in Node: Plain `D3` and Plain `D4` receive `0` bytes from these constants. | **ORACLE-ONLY** (Spots 7C & 8) |
| `D4_USER_TEMPLATE` `ANSWER AT THE PRESSED VERSE.` block (`L741`) | Stripped completely for Plain Defender (`if (!input.isOracle)` slices `\n\nANSWER AT THE PRESSED VERSE.` through `NO NEW VERSES IN CLOSE.` at `L890-896`). Verified in Node: `plainD4` has `0` matches for Spot 6D target (`oracleD4` has `1`). | **ORACLE-ONLY** (Spot 6D) |

## 3. Exact Before vs. After Edits -- Part A (Spots 1-4)

### Spot 1: Commitment 7 & 8 / `ANSWER CHECK` Conflict (`prompts/panel_prompts.ts:175, 177, 253`)

Resolves the contradiction between the old "fact that the quoted rows do not give -> MISSES" phrasing and the approved `Ruling 107` sentence while preserving BOTH `"One verse read alone does not give a contested fact."` and `"Quoting the rows that together give the fact, each step in a row's own words, meets it."` across all 3 sites (`WALL-15953 #1`, `WALL-15954 #9`), keeping `POSTURE_PART2` and `JUDGE_ENFORCER_JAGR` 100% byte-identical.

#### Spot 1A -- `PANEL_JUDGE_SYS_BASE` (`panel_prompts.ts:175`, `ANSWER CHECK`, `-40` chars)

**BEFORE (436 chars):**
```text
An answer whose fit rests on a fact that the quoted 1611 rows, read together line upon line (Isaiah 28:10), do not give does not meet the press. One verse read alone does not give a contested fact. Grade it MISSES and name the fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.
```

**AFTER (396 chars):**
```text
An answer asserting an unfooted factual claim not given by the quoted 1611 rows read together (Isaiah 28:10) grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.
```

#### Spot 1B -- `PANEL_JUDGE_SYS_BASE` (`panel_prompts.ts:175`, `LINK TALLY`, `-146` chars)

**BEFORE (146 chars):**
```text
 (a point that turns on a fact that the quoted rows, read together, do not give stays graded on the collision and answer lines under Commitment 8)
```

**AFTER (0 chars -- deleted):**
```text
(deleted)
```

#### Spot 1C -- `POSTURE_PART2` (`L177`) & `JUDGE_ENFORCER_JAGR` (`L253`) (`Commitment 7`, `-136 x 2 = -272` chars)

**BEFORE (136 chars each, 2 identical sites):**
```text
; Commitment 8's standard of a fact that the quoted rows, read together, do not give stays on the collision and answer grades themselves
```

**AFTER (0 chars each -- deleted):**
```text
(deleted)
```

#### Spot 1D -- `POSTURE_PART2` (`L177`) & `JUDGE_ENFORCER_JAGR` (`L253`) (`Commitment 8`, `+45 x 2 = +90` chars)

**BEFORE (331 chars each, 2 identical sites):**
```text
An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.
```

**AFTER (376 chars each, 2 identical sites):**
```text
An answer asserting an unfooted factual claim not given by the quoted rows read together grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.
```

---

### Spot 2: Enforcer `RULE E-ANS` (`prompts/panel_prompts.ts:264`, `+16` chars)

Adds the exact `Ruling 107` sentence (with trailing period `.`), preserves `"one verse read alone does not give a contested fact"` (`WALL-15953 #1`, `WALL-15954 #9`) and the evidence-quoting requirement `"when you quote in your reason the rows in the item that state or give that fact"` (`WALL-15953 #2`), and removes the rubber-stamp `"if the quoted rows do not give that fact, AGREE with RIGHT: MISSES"` mandate.

**BEFORE (457 chars):**
```text
By Commitment 8 (Isaiah 28:10), an answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press (one verse read alone does not give a contested fact): when a judge grades an answer MISSES and names a fact the quoted rows do not give, DISAGREE with RIGHT: MEETS only if you quote in your reason the rows in the item that state or give that fact; if the quoted rows do not give that fact, AGREE with RIGHT: MISSES.
```

**AFTER (473 chars):**
```text
By Commitment 8 (Isaiah 28:10), an unfooted factual claim not given by the quoted rows read together grades MISSES (one verse read alone does not give a contested fact). A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. DISAGREE with RIGHT: MEETS when a judge grades MISSES by rejecting a footed [L4] inference as unstated, or when you quote in your reason the rows in the item that state or give that fact.
```

---

### Spot 3: Enforcer Stale `Ruling 127` Rules, `E-LAY` Token & `E-ENF-FORMAT-RETRY-2` (`prompts/panel_prompts.ts:264` + `orchestrator/stages_panel.ts:4094, 5348-5349`, `-1,234` chars net)

#### Spot 3A -- `JUDGE_ENFORCER_RULES` (`L264`, retired rule references trimmed, `-108` chars)

| Location | BEFORE | AFTER | Delta |
|---|---|---|---:|
| `RULE ONE VERSE` | `a synthesis sentence, a keystone, a premise ruling)` | `a synthesis sentence, a keystone)` | `-18` |
| `RULE COMMITMENT ENFORCEMENT (1)` | `on every E-COL, E-ANS, E-PREM, E-HOLD, E-RES, and E-KEY item,` | `on every E-COL, E-ANS, E-KEY, and E-DSS item,` | `-16` |
| `RULE COMMITMENT ENFORCEMENT (2)` | `UNEXHIBITED including NARROWING counts, or an adverse WHICH HOLDS, RESULT, or KEYSTONE` | `or an adverse KEYSTONE` | `-64` |
| `RULE COMMITMENT ENFORCEMENT (3)` | `on E-COL, E-PREM, and E-HOLD,` | `on E-COL and E-KEY,` | `-10` |

#### Spot 3B -- `JUDGE_ENFORCER_RULES` (`L264`, delete retired `RULE E-PREM`, `-842` chars)

**BEFORE (842 chars including trailing newline):**
```text
RULE E-PREM (a single listed premise ruling from CONCEDED LINKS or CHALLENGER CONCEDED LINKS). Grade ONLY the single named premise in this item as COUNTED or SPARED under Commitments 1, 4, 5, 6, 13, and 16. Never wipe or alter other premises on the same line. DISAGREE with RIGHT: SPARED when that premise is counted UNEXHIBITED or CONCEDED by importing an outside assumption, failing to validate across all four layers, or applying a stricter [L4] standard to one side than the other. DISAGREE with RIGHT: COUNTED when that premise fails Commitments 4, 5, or 6 (including NARROWING (1) LOAD-BEARING DROP when the kept limb no longer carries the stated position, (2) STILL-ASSERT, or (3) OUTSIDE APPEAL) and is wrongly spared. Every premise ruling requires substantive four-layer proof; there is no narrowing exemption from four-layer proof.
```

**AFTER (0 chars -- deleted):**
```text
(deleted)
```

#### Spot 3C -- `JUDGE_ENFORCER_RULES` (`L264`, replace `RULE E-HOLD, E-RES & E-KEY` with `RULE E-KEY`, preserving textual `[L1]-[L4]` ground and Option 1 clause per `WALL-15953 #3` & `WALL-15954 #10`, `-281` chars)

**BEFORE (1,111 chars):**
```text
RULE E-HOLD, E-RES & E-KEY (WHICH HOLDS, RESULT, and KEYSTONE). Check whether the deciding step FOLLOWS from the graded collision lines and the full collective witness of quoted rows read together across all four layers (Commitments 1, 3, 4, 7, 8, 13, and 16). DISAGREE with RIGHT: DOES NOT FOLLOW (or for E-KEY, RIGHT: STANDS or RIGHT: BROKEN as the record requires) when the line contradicts the graded lines, imports an outside assumption or unquoted restriction, or rests an adverse finding on a narrow passage cluster without weighing the opposing multi-passage chain. Every AGREE or DISAGREE on E-KEY, E-RES, or E-HOLD (including RIGHT: BROKEN, RIGHT: STANDS, or RIGHT: DOES NOT FOLLOW) MUST prove textual [L1]-[L4] ground from the quoted debate record; a counted CONCEDED LINKS premise alone or Commitment 15 alone never authorizes KEYSTONE RIGHT: BROKEN or a rule-only/count-only [L4], while DEFENSE STANDING: COLLAPSED (2 or more counted premises) with a surviving challenger chain (0 or 1 counted premises, 0 CHALLENGER LINK BROKEN) establishes RESULT: CHALLENGER WINS even when KEYSTONE reads STANDS.
```

**AFTER (830 chars):**
```text
RULE E-KEY (KEYSTONE). Check whether KEYSTONE: D<n> matches the graded collision lines and collective witness across [L1]-[L4] (Commitments 1, 3, 4, 7, 8, 13, 15, and 16). DISAGREE with RIGHT: STANDS or RIGHT: BROKEN when KEYSTONE contradicts the graded lines, imports an outside assumption, or ignores an opposing multi-passage chain. Every AGREE or DISAGREE on E-KEY (including RIGHT: BROKEN or RIGHT: STANDS) MUST prove textual [L1]-[L4] ground from the quoted debate record; a counted CONCEDED LINKS premise alone or Commitment 15 alone never authorizes KEYSTONE RIGHT: BROKEN or a rule-only/count-only [L4], while DEFENSE STANDING: COLLAPSED (2 or more counted premises) with a surviving challenger chain (0 or 1 counted premises, 0 CHALLENGER LINK BROKEN) establishes RESULT: CHALLENGER WINS even when KEYSTONE reads STANDS.
```

#### Spot 3D -- `JUDGE_ENFORCER_RULES` (`L264`, `RULE FOUR-LAYER PROOF` & form line, `-35` chars)

| Location | BEFORE | AFTER | Delta |
|---|---|---|---:|
| `RULE FOUR-LAYER PROOF` | `E-ANS, E-COL, E-PREM, E-HOLD, E-RES, E-KEY, E-TALLY` | `E-ANS, E-COL, E-KEY, E-DSS, E-TALLY` | `-16` |
| Final `ENFORCER:` form line | `UNDERDETERMINED \| COUNTED \| SPARED \| FOLLOWS` | `UNDERDETERMINED \| FOLLOWS` | `-19` |

#### Spot 3E -- `groundSendBackCandidatesWithEnforcer` (`orchestrator/stages_panel.ts:4094`, `+115` chars)

**BEFORE (`stages_panel.ts:4094`):**
```text
- To send this line back (four layers from the record back sending it back): ENFORCER: <id> -- DISAGREE -- RIGHT: <grade> -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>
```

**AFTER (`stages_panel.ts:4094-4095`, +1 line):**
```text
- To send this line back (four layers from the record back sending it back): ENFORCER: <id> -- DISAGREE -- RIGHT: <grade> -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong's) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>
- For E-LAY missing-layer items, use RIGHT: RE-EVALUATE (never DOES NOT FOLLOW, SPARED, COUNTED, or a grade flip).
```

#### Spot 3F -- `E-ENF-FORMAT-RETRY-2` (`orchestrator/stages_panel.ts:5348-5349`, `WALL-15944`, `-83` chars runtime)

States `${L4_MAX_CHARS_RULE}` (`L4 field length MAX is 130 char.`) once as `130`, removing `120` and the triple cap repetition.

**BEFORE (`stages_panel.ts:5348-5349`, 310 runtime chars):**
```ts
              'Keep your substantive ruling, [L1], [L2], and [L3] unchanged; tighten ONLY [L4] strictly to 120 characters or fewer ' +
              `(strictly <= 130 chars; ${L4_MAX_CHARS_RULE}) and fix any listed OPEN/quote violation (use single quotes inside double quotes), replying with ONE ENFORCER: <id> line per listed ID:\n\n` +
```

**AFTER (`stages_panel.ts:5348`, 227 runtime chars):**
```ts
              `Keep your substantive ruling, [L1], [L2], and [L3] unchanged; ${L4_MAX_CHARS_RULE} Fix any listed OPEN/quote violation (use single quotes inside double quotes), replying with ONE ENFORCER: <id> line per listed ID:\n\n` +
```

---

### Spot 4: Enforcer `RULE E-COL` Commitment 16(3) Clause (`prompts/panel_prompts.ts:264`, `+76` chars, `12` words)

**BEFORE (129 chars context):**
```text
applies stricter [L4] scrutiny to one side than the other on the same collision, or when, after weighing each verse's own layers,
```

**AFTER (205 chars context; added clause = 12 words, 76 chars):**
```text
applies stricter [L4] scrutiny to one side than the other on the same collision, lets a narrow lexicon gloss override the KJV word range (Commitment 16(3)), or when, after weighing each verse's own layers,
```

## 4. Exact Before vs. After Edits -- Part B (Spots 5-8, `Ruling 171` & `WALL-15953/15954`)

### Spot 5 (P8): Judge `UNEXHIBITED` Precedence Rule (`prompts/panel_prompts.ts:175`, `+142 x 2 = +284` chars, `WALL-15954 #8`)

Symmetric across BOTH Defender `CONCEDED LINKS` and Challenger `CHALLENGER CONCEDED LINKS` in `PANEL_JUDGE_SYS_BASE` (2 identical sites; `applyDraftRulebookPatches()` all 11 anchors verified PASS).

**BEFORE (155 chars each, 2 identical sites):**
```text
A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. Write that ground in its positive form,
```

**AFTER (297 chars each, 2 identical sites):**
```text
A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. An [L4] that states its lower layers is tested by them; UNEXHIBITED applies only when no [L4] with its stated lower layers supplies the fact. Write that ground in its positive form,
```

---

### Spot 6 (P1 + P2): Oracle Complete Sentences & Remove `"It fits the link"` / `"It fits D<n>"` Stock Phrase (`prompts/intake_prompts.ts`, ORACLE-ONLY, Plain 0-byte diff, `+316` chars)

#### Spot 6A -- `REV50_ORACLE9` (`intake_prompts.ts:88`, `+159` chars)

**BEFORE (64 chars):**
```text
Write "It fits the link" only inside the [L4], after the layers.
```

**AFTER (223 chars):**
```text
State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link" or "It fits D<n>". Write complete grammatical sentences throughout (never telegraphic fragments).
```

#### Spot 6B -- `REV50_GUARDHOLD` (`intake_prompts.ts:100`, `+80` chars)

**BEFORE (64 chars):**
```text
Write "It fits the link" only after the words that show the fit.
```

**AFTER (144 chars):**
```text
State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link" or "It fits D<n>".
```

#### Spot 6C -- `buildSide()` (`intake_prompts.ts:438-441, 456-459`, code-only dedup, `0` runtime delta)

Remove the two now-redundant `isChalOracle` `.replace()` calls (both Oracle sides now inherit the exact wording from `REV50_ORACLE9` and `REV50_GUARDHOLD`):
- `L438-441`: delete `.replace('Write "It fits the link" only inside the [L4], after the layers.', ...)`
- `L456-459`: delete `.replace('Write "It fits the link" only after the words that show the fit.', ...)`

#### Spot 6D -- `D4_USER_TEMPLATE` Oracle-Only `ANSWER AT THE PRESSED VERSE.` Block (`intake_prompts.ts:741`, `+77` chars; stripped for Plain Defender at `L890-896`)

**BEFORE (91 chars):**
```text
[L4] the inference from those layers that shows the fit with D<n>, naming the pressed word.
```

**AFTER (168 chars):**
```text
[L4] after stating the [L1]-[L3] layers above, state how the pressed verse agrees with D<n>, naming the pressed word (never write "It fits the link" or "It fits D<n>").
```

---

### Spot 7 (P3 + P4 + P5): 3 One-Line Oracle Rules (`prompts/intake_prompts.ts`, ORACLE-ONLY, Plain 0-byte diff, `+277` chars)

#### Spot 7A (P3) -- `REV50_ORACLE9` (`intake_prompts.ts:88`, `+83` chars)

**BEFORE (81 chars):**
```text
your answer gives an [L2] for that word in the [L1] verse and your [L4] names it.
```

**AFTER (164 chars):**
```text
your answer gives an [L2] for that word in the [L1] verse and your [L4] names it. A pressed word with no row on the [L2] SHEET is written [L2] <word>: NO SHEET ROW.
```

#### Spot 7B (P4) -- `REV50_TEXTPROOF` (`intake_prompts.ts:101`, `+65` chars, `WALL-15954 #5, #6`)

Replaces the bare-word ban with Claude W3's exact sentence (zero conflict with Spot 7A `NO SHEET ROW` and zero collision with KJV words `served`, `substance`, `retained`, `sheet`).

**BEFORE (34 chars):**
```text
or "the record holds" as a ground.
```

**AFTER (99 chars):**
```text
or "the record holds" as a ground. Never name the prompt, the sheets or the served rows in a round.
```

#### Spot 7C (P5) -- `ORACLE_DEF_PHASE_TAIL_D3` (`intake_prompts.ts:199`, `+129` chars, `WALL-15954 #7`; keeps all existing anti-drift text untouched per `Ruling 171`)

**BEFORE (133 chars):**
```text
Lock every unfooted challenger flaw into up to all 6 slots of CHALLENGER'S UNSUPPORTED-L4 PREMISES with full PRESSED WITH: witnesses.
```

**AFTER (262 chars):**
```text
Lock every unfooted challenger flaw into up to all 6 slots of CHALLENGER'S UNSUPPORTED-L4 PREMISES with full PRESSED WITH: witnesses. Every declared link has at least one LINK block; a declared link no premise names is written LINK n: SUPPORTED with its footing.
```

---

### Spot 8 (P6): Oracle Defender Round 4 Conflicting Press Tail (`prompts/intake_prompts.ts:200-201`, ORACLE-DEFENDER-ONLY, Plain 0-byte diff, `-186` chars)

Strictly honors `Ruling 171` and operator `21:15 CST` ruling (`WALL-15953 #4`): **Spot 8B is DROPPED completely** -- `ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE` (`FULL OPPONENT FAULT WRAP-UP`, `FOUNDATIONAL ROUND 1 CLOSING STAMP`, and `CLOSING REMINDER TO THE PANEL`), `ORACLE_DEF_PHASE_WEAKNESS_CORE`, `ORACLE_DEF_PHASE_TAIL_D1..D3`, and `ORACLE_DEF_R23_FAULT_TRACKING_NOTE` all remain **100% verbatim untouched**. Removes ONLY the conflicting defensive-round press tail (`ORACLE_DEF_PHASE_TAIL_D4`).

**BEFORE (`ORACLE_DEF_PHASE_TAIL_D4`, `intake_prompts.ts:200-201`, 186 chars):**
```text
 Press every already-laid [DR1]-[DR4] fault, unfooted [DR3] step, grant, narrowing, dropped limb, and closing contradiction on already-cited verses, with zero new verses or new premises.
```

**AFTER (0 chars -- emptied to `""`):**
```text
(emptied to "")
```

## 5. Existing Unit Test Impact (MEASURED -- All 14 Checked Files)

All 14 test files under `supabase/functions/debate-engine-ts/tests/` asserting touched prompt strings (`11` needing updates + `3` staying PASS; `0` tests reference Spot 3F's `120 characters` / `strictly <= 130`):

| Test File | Lines | Assertion Affected | Impact |
|---|---:|---|---|
| `phase15_wave_i_v0190_enforcer_commitments.test.ts` | 310-313, 557 | Asserts `RULE E-PREM`, `RULE E-HOLD, E-RES & E-KEY`, `RIGHT: DOES NOT FOLLOW` | Needs update (Spot 3) |
| `phase18_wave_l_part_b.test.ts` | 92-93 | Asserts `['E-ANS', 'E-COL', 'E-PREM', 'E-HOLD', 'E-RES', 'E-KEY', 'E-TALLY']` inside `RULE FOUR-LAYER PROOF` | Needs update (Spot 3D) |
| `phase19_wave_m_part_b.test.ts` | 139, 146-147, 272 | Asserts old Commitment 7 `; Commitment 8's standard...` (`L139, 146-147`) and verbatim `RULE FOUR-LAYER PROOF (...E-PREM, E-HOLD, E-RES...)` (`L272`) | Needs update (Spots 1C & 3D) |
| `phase28_wave_v_v0310.test.ts` | 522, 525-526 | Asserts `UNEXHIBITED including NARROWING counts` and `RULE E-PREM` strings | Needs update (Spots 3A & 3B) |
| `phase48_wave_ao_prompts.test.ts` | 148, 150, 161-162, 178-179 | Asserts old `Write "It fits the link"...` on `REV50_ORACLE9`/`REV50_GUARDHOLD`/`dsys` and old `"It fits the link".` on Challenger `csys` | Needs update (Spot 6) |
| `phase49_wave_ap_prompt_reset.test.ts` | 232-243 | Asserts old Run 31 `fact that the quoted ...` wording (`L277` `> 217944` and `L284` stay PASS) | Needs update (Spots 1 & 2) |
| `phase50_wave_aq.test.ts` | 680-684, 694 | Asserts `RULE E-PREM` text AND `JUDGE_ENFORCER_RULES.includes(c8Sentence) === false` | Needs update (Spots 2 & 3B) |
| `phase51_wave_ar.test.ts` | 210 | Asserts `countOccurrences(panelPromptsSrc, r107Sentence) === 7` (becomes `8` with Spot 2) | Needs update (Spot 2) |
| `phase52_wave_as.test.ts` | 829, 831 | `for (const dk of ['D1','D2','D3','D4'])` checks `p.includes(defTails[dk].trim()) === false` (fails when `ORACLE_DEF_PHASE_TAIL_D4 === ""`) | Needs update (Spot 8) |
| `phase53_wave_at.test.ts` | 567 | `L567` asserts `"It fits the link".` without `or "It fits D<n>".` (`L453` now **STAYS PASS** via Rev 3 Spot 3C!) | Needs update (Spot 6A only) |
| `phase6d_v010_parity.ts` | 779 | Checks `jeSysSent.includes('RULE E-HOLD, E-RES & E-KEY') \|\| jePromptSent.includes('RULE E-KEY')` | Update to `jeSysSent.includes('RULE E-KEY')` (Spot 3C) |
| `phase39_wave_ag.test.ts` | 679-681, 703 | `ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE` untouched (Spot 8B dropped) | **STAYS PASS** |
| `phase58_wave_ay.test.ts` | 744-756 | Checks `jagr.endsWith(posture)`, `E-DSS`, `RE-EVALUATE`, and `countInPanel + countInPosture + countInJagr === 7` | **STAYS PASS** |
| `phase6_live_cutover.ts` | 128-130 | Checks `PANEL_JUDGE_SYS_BASE.length > 45000` (`54,481`) & `POSTURE_PART2.length >= 19807` (`20,424`) | **STAYS PASS** |

## Appendix: Companion Offline Engine Code Fixes (P9 -- Code-Only, Zero Prompt Text)

Tracked separately from this `Ruling 77` prompt review sheet (zero prompt edits; code-only fixes in `orchestrator/` and `core/`):
1. **`BUG-TS54-1` Oversight Failover & Failed-Call Telemetry (`orchestrator/stages_panel.ts` `resolveOversightEnforcerSeat` / `runErgoOversightGate`):** Add failover across the remaining enforcer chain when the primary Oversight seat returns HTTP 429/5xx, and always append failed-call rows to `call_costs` (`operational_doc s30`).
2. **`BUG-TS53-2` Mid-Debate Grants `max_tokens` Cap (`orchestrator/stages_rounds.ts` `stageMidDebateGrants`):** Cap `max_tokens` to the seat/provider API ceiling (`16384` / `32768` for OpenAI direct instead of raw `128000`) so `MID_DEBATE_GRANTS_R2/R3` never fails HTTP 400.
3. **`K4` Same-Round `PROVEN IN` Self-Reference Fix (`orchestrator/stages_rounds.ts:1479-1522` `runPinCheck`, callsite `L2571`):** When `rk === currentMapKey` (e.g., `PROVEN IN [CR3]` while `D3` is being written, or `[DR2]` in `C2`, or `[DR3]` in `C3`), fall back to `raw` instead of reading only `priorRounds[rk]` (at `L1493` and `L1503`), since `cp.rounds` does not yet contain `currentMapKey` at `L2571` and currently emits false-positive `"no such round"` despite `D3_USER_TEMPLATE` / `C2_USER_TEMPLATE` permitting `"not later than this one"`.

## Non-Authorization Notice (`the_wall_manual v26 s7.1`, `Ruling 77`, `Ruling 170`)

This Rev 3 review sheet is strictly an offline Before vs. After prompt proposal. Zero `.ts` files, zero mirrors, zero tests, zero database rows, zero live deployments, and zero Wall posts were executed. No prompt edit will be applied until approved directly by the operator.
