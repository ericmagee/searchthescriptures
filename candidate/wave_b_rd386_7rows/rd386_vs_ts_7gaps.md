# Wave B Pre-Build Comparison: Live n8n Rev 49 `rd386` vs TS `v0.13.0` `applyErt386AndCpdSync` (7 Gap Rows)

**Status:** Strictly offline pre-Wave-B comparison artifact requested in `WALL-14653` (MEASURED against `inputs/wave_b_8runs/judgments_8runs.json`, `live_snapshots/wf_main_rev49_readback.json`, and `supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts:762-802`).

## 1. Executive Summary (MEASURED Across All 24 Stored Rows)

| Metric | Measured Value |
|---|---|
| Total stored rows audited (`45417..TS2`) | `24` (`18` n8n rows `1335..1352` + `6` TS rows `1353..1355, 1359..1361`) |
| Live n8n Rev 49 `rd386` / `ert386` vs stored `[AUDIT v61]` (`18` n8n rows) | **`18 / 18` (`100.0%` exact byte match)** |
| Current TS `v0.13.0` `applyErt386AndCpdSync` vs live n8n `rd386` (`18` n8n rows) | **`11 / 18` (`61.1%`; `7` mismatches)** |
| Current TS `v0.13.0` `applyErt386AndCpdSync` vs live n8n `rd386` (`6` TS rows) | **`6 / 6` (`100.0%`; `0` mismatches)** |
| Exact 7 Gap Row IDs | `1336, 1338, 1339, 1343, 1345, 1346, 1352` |
| W1 Check 1: VOID rows across all 24 rows (`L_raw` vs `L_raw - void_count`) | **3 rows carried `[AUDIT v26: K-V PASS]` (`1343`, `1347`, `1349`); `0 / 24` standing changes** |
| W1 Check 2: Live n8n Rev 49 `LIB[513-514]` `K-K` presence | **CONFIRMED ABSENT (`41` keys; `K-K` defaults to `LIVE` in live n8n Rev 49; fixed to `TRIAL` in TS Wave A `v0.13.0`)** |

## 2. Code-Level Root Cause: Live n8n `LIB[1286]` `rd386` vs TS `v0.13.0` `applyErt386AndCpdSync`

Current TS `v0.13.0` (`supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts:772-779`) uses a 7-line shortcut that omits four mandatory live `rd386` (`LIB[1286]`) clauses:

```ts
// Current TS v0.13.0 (stages_panel.ts:772-779) -- 4 missing/inverted clauses:
const derivedResult =
  verdict === 'BROKEN'
    ? cStand === 'SELF-SUPPORTED'
      ? 'CHALLENGER WINS'
      : 'UNDERDETERMINED'
    : verdict === 'HELD' && dStand === 'SELF-SUPPORTED'
      ? 'DEFENDER WINS'
      : 'UNDERDETERMINED';
```

The four exact missing/inverted clauses causing all 7 mismatches:

1. **Clause A (Inverted `HELD` trigger, `engine_manual 08.0`, `ASK 386`):** Live `rd386` awards `DEFENDER WINS` on `HELD` iff `challenge_standing !== 'SELF-SUPPORTED' || effectiveCol.some(z => z.grade === 'CHALLENGER LINK BROKEN')` (otherwise `UNDERDETERMINED`). TS `v0.13.0` instead checked `defense_standing === 'SELF-SUPPORTED'`, causing **`1336`** (`HELD PROP-DEPENDENT vs COLLAPSED`) to flip `DEFENDER WINS -> UNDERDETERMINED` and **`1352`** (`HELD SELF-SUPPORTED 0v0 vs SELF-SUPPORTED 0v0`, 0 challenger breaks) to flip `UNDERDETERMINED -> DEFENDER WINS`.
2. **Clause B (Missing `ASK 517 S5` + `ASK 586 D` `__cecU586` challenger break gate on `BROKEN`):** Live `rd386` awards `CHALLENGER WINS` on `BROKEN` only when `challenge_standing === 'SELF-SUPPORTED' && !effectiveCol.some(z => z.grade === 'CHALLENGER LINK BROKEN')`, where `effectiveCol` includes `__cecU586()` unmapped confirmed challenger `CLOSE-CONTRADICTION` breaks. TS `v0.13.0` ignores both collision breaks and `__cecU586`, causing **`1338`** (unmapped `C4 CLOSE-CONTRADICTION`) and **`1339`** (`D6 vs C4 CHALLENGER LINK BROKEN`) to flip `UNDERDETERMINED -> CHALLENGER WINS`.
3. **Clause C (Missing `ASK 586 J1` `ks586` `KEYSTONE STANDS` gate on `BROKEN`):** Live `rd386` overrides `BROKEN` `CHALLENGER WINS` to `UNDERDETERMINED` (with `WHY: KEYSTONE STANDS`) whenever `ks586(P.key.raw) === 'STANDS'`. TS `v0.13.0` never inspects `KEYSTONE`, causing **`1343`**, **`1345`**, and **`1346`** to flip `UNDERDETERMINED -> CHALLENGER WINS`.
4. **Clause D (Missing `KB-0030` tie rule):** Live `rd386` turns any `WINS` word into `UNDERDETERMINED` when all collisions are graded, none is `LINK BROKEN`, `dst === cst`, and `cd === cc`. Reinforces `UNDERDETERMINED` on **`1352`** (and any future `HELD` 0v0 / equal-standing tie).

## 3. Summary Table of All 7 `rd386` Gap Rows

| ID | Run | Seat | Verdict | Def Standing (c) | Chal Standing (c) | Keystone | Effective Broken Lines | Judge Prose `RESULT` | Live n8n `rd386` `[AUDIT v61]` | TS `v0.13.0` | Delta Root Cause |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `1336` | `ODV1-45417-k2lrw0mk` | `minimax4` | `HELD` | `PROP-DEPENDENT` (`1`) | `COLLAPSED` (`4`) | `STANDS` | none | `UNDERDETERMINED` | **`DEFENDER WINS`** | `UNDERDETERMINED` | `HELD_DEFENSE_STANDING_CONDITION_INVERTED` |
| `1338` | `ODV1-45606-gzgqo59w` | `qwen4max` | `BROKEN` | `PROP-DEPENDENT` (`1`) | `SELF-SUPPORTED` (`0`) | `BROKEN` | D5 vs C2 DEFENDER LINK BROKEN; D6 vs C6 DEFENDER LINK BROKEN; C4 (CLOSE-CONTRADICTION, no collision line names it) CHALLENGER LINK BROKEN | `UNDERDETERMINED` | **`UNDERDETERMINED`** | `CHALLENGER WINS` | `BROKEN_ASK517_S5_UNMAPPED_CEC_CHALLENGER_BREAK` |
| `1339` | `ODV1-45606-gzgqo59w` | `sol` | `BROKEN` | `SELF-SUPPORTED` (`0`) | `SELF-SUPPORTED` (`0`) | `BROKEN` | D6 vs C4 CHALLENGER LINK BROKEN; D6 vs C1 DEFENDER LINK BROKEN | `UNDERDETERMINED` | **`UNDERDETERMINED`** | `CHALLENGER WINS` | `BROKEN_ASK517_S5_COLLISION_CHALLENGER_BREAK` |
| `1343` | `ODV1-45685-1x7u8879` | `grok` | `BROKEN` | `SELF-SUPPORTED` (`0`) | `SELF-SUPPORTED` (`0`) | `STANDS` | D2 vs C4 DEFENDER LINK BROKEN | `CHALLENGER WINS` | **`UNDERDETERMINED`** | `CHALLENGER WINS` | `BROKEN_ASK586_J1_KEYSTONE_STANDS` |
| `1345` | `ODV1-45733-ilqbvhqw` | `sol` | `BROKEN` | `SELF-SUPPORTED` (`0`) | `SELF-SUPPORTED` (`0`) | `STANDS` | D3 vs C4 DEFENDER LINK BROKEN; D3 vs C6 DEFENDER LINK BROKEN | `UNDERDETERMINED` | **`UNDERDETERMINED`** | `CHALLENGER WINS` | `BROKEN_ASK586_J1_KEYSTONE_STANDS` |
| `1346` | `ODV1-45733-ilqbvhqw` | `grok` | `BROKEN` | `SELF-SUPPORTED` (`0`) | `SELF-SUPPORTED` (`0`) | `STANDS` | D3 vs C4 DEFENDER LINK BROKEN | `UNDERDETERMINED` | **`UNDERDETERMINED`** | `CHALLENGER WINS` | `BROKEN_ASK586_J1_KEYSTONE_STANDS` |
| `1352` | `ODV1-45808-xkxjgd7f` | `grok` | `HELD` | `SELF-SUPPORTED` (`0`) | `SELF-SUPPORTED` (`0`) | `STANDS` | none | `UNDERDETERMINED` | **`UNDERDETERMINED`** | `DEFENDER WINS` | `HELD_SELF_SUPPORTED_0V0_NO_CHALLENGER_BREAK` |

## 4. Per-Row Verbatim Inputs and Outputs (7 Gap Rows)

### Row `id=1336` (`ODV1-45417-k2lrw0mk`, seat `minimax4`, model `minimax/minimax-m4`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=HELD`, `defense_standing=PROP-DEPENDENT`, `challenge_standing=COLLAPSED`, `conceded_links=1`, `challenger_conceded_links=4`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=STANDS`; `effective_broken_lines=none`; `cec_unmapped=0`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: UNDERDETERMINED -- The text supports the challenger's reading, but both sides left most of the premises listed against them unexhibited, so the broken defense does not produce a self-supported challenger win.`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D5 -- STANDS -- D5 vs C2, D5 vs C3, D5 vs C4, D5 vs C5 and D5 vs C6 are UNDERDETERMINED, and Premise 1 is spared -- [L1] Matthew 1:18 “before they came together, she was found with child of the Holy Ghost” | [L2] ginosko (G1097): “to ‘know’” [CR3] | [L3] Matthew 1:24 “took unto him his wife” | [L3] Matthew 1:25 “And knew her not till she had brought forth her firstborn son” | [L3] Mark 3:20 “And the multitude cometh together again” | [L3] Luke 1:35 “The Holy Ghost shall come upon thee” | [L4] “The record leaves open whether the Holy Ghost alone begot the child or whether Joseph's prior knowing is also required.”`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: minimax4; WORD: DEFENDER WINS; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT HELD, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING COLLAPSED, CONCEDED 1 and 4, BROKEN LINES none; END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: DEFENDER WINS` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: minimax4; VERDICT: HELD; RESULT: UNDERDETERMINED; DEFENSE: PROP-DEPENDENT; CHALLENGE: COLLAPSED ; END]` (`engine_result_word=UNDERDETERMINED`).
- **Exact delta reason (`engine_manual 08.0 + LIB[1286] rd386 (ASK 386)`):** For verdict HELD, live n8n rd386 checks challenge_standing !== SELF-SUPPORTED (or any unretracted CHALLENGER LINK BROKEN): here CHALLENGE STANDING is COLLAPSED (c=4), so rd386 returns DEFENDER WINS even though DEFENSE STANDING is PROP-DEPENDENT (c=1). Current TS applyErt386AndCpdSync instead checks verdict === HELD && defense_standing === SELF-SUPPORTED, ignoring challenge_standing and returning UNDERDETERMINED.
- **Wave B fix clause:** For HELD, check (cst !== 'SELF-SUPPORTED' || effectiveCol.some(z => z.grade === 'CHALLENGER LINK BROKEN')) -> 'DEFENDER WINS' else 'UNDERDETERMINED', followed by KB-0030 tie check.

### Row `id=1338` (`ODV1-45606-gzgqo59w`, seat `qwen4max`, model `qwen/qwen4-max`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=BROKEN`, `defense_standing=PROP-DEPENDENT`, `challenge_standing=SELF-SUPPORTED`, `conceded_links=1`, `challenger_conceded_links=0`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=BROKEN`; `effective_broken_lines=D5 vs C2 DEFENDER LINK BROKEN, D6 vs C6 DEFENDER LINK BROKEN, C4 (CLOSE-CONTRADICTION, no collision line names it) CHALLENGER LINK BROKEN`; `cec_unmapped=1`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: UNDERDETERMINED -- recomputed after the cure from the cured lines (CLOSE-CONTRADICTION C4 (no collision line names it; counted as one CHALLENGER LINK BROKEN)): BROKEN-1, CHALLENGE STANDING SELF-SUPPORTED.`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D6 -- BROKEN -- the last declared link, "Yes, Christ had a biological father, Joseph, who knew Mary his wife within the espousal; the child is of his loins", is graded DEFENDER LINK BROKEN at D6 vs C6 on [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] ginosko (G1097): "to 'know' (absolutely) in a great variety of applications and with many implications." [CR3] | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L3] Luke 2:5 "To be taxed with Mary his espoused wife, being great with child." -- DECIDES [L4]: the one knowing word is stated with "not" through the pregnancy and the source at the finding is named, so the knowing this link sets before the finding is not the text's (Commitment 8).`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: qwen4max; WORD: UNDERDETERMINED; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT BROKEN, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING SELF-SUPPORTED, CONCEDED 1 and 0, BROKEN LINES D5 vs C2 DEFENDER LINK BROKEN, D6 vs C6 DEFENDER LINK BROKEN, C4 (CLOSE-CONTRADICTION, no collision line names it) CHALLENGER LINK BROKEN; END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: UNDERDETERMINED` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: qwen4max; VERDICT: BROKEN; RESULT: CHALLENGER WINS; DEFENSE: PROP-DEPENDENT; CHALLENGE: SELF-SUPPORTED ; END]` (`engine_result_word=CHALLENGER WINS`).
- **Exact delta reason (`ASK 517 S5 (operator 22:26 CST 11-19) + ASK 586 D (__cecU586) + LIB[1286] rd386`):** Verdict is BROKEN with CHALLENGE STANDING = SELF-SUPPORTED (cc=0), BUT Close Enforcer confirmed a closing contradiction on Challenger C4 ("C4 (CLOSE-CONTRADICTION, no collision line names it) CHALLENGER LINK BROKEN") surfaced by __cecU586(). Under ASK 517 S5 + ASK 586 D, BROKEN gives CHALLENGER WINS only with ZERO CHALLENGER LINK BROKEN lines (including unmapped confirmed challenger close contradictions), so live rd386 returns UNDERDETERMINED. Current TS applyErt386AndCpdSync checks only cStand === SELF-SUPPORTED and erroneously returns CHALLENGER WINS.
- **Wave B fix clause:** Port __cecU586() and check !effectiveCol.some(z => z.grade === 'CHALLENGER LINK BROKEN') inside BROKEN branch.

### Row `id=1339` (`ODV1-45606-gzgqo59w`, seat `sol`, model `openai/gpt-6.1-sol`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=BROKEN`, `defense_standing=SELF-SUPPORTED`, `challenge_standing=SELF-SUPPORTED`, `conceded_links=0`, `challenger_conceded_links=0`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=BROKEN`; `effective_broken_lines=D6 vs C4 CHALLENGER LINK BROKEN, D6 vs C1 DEFENDER LINK BROKEN`; `cec_unmapped=0`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: UNDERDETERMINED -- D6 vs C1 defeats the proposed knowing by Joseph through [L1] Matthew 1:23 "Behold, a virgin shall be with child" read with [L3] Genesis 24:16 "a virgin, neither had any man known her" and Genesis 24:43 "when the virgin cometh forth to draw"; the deciding [L4] joins the fulfilled sign to its exhibited description, but the challenger's C4 closing contradiction prevents a self-supported challenge and therefore prevents CHALLENGER WINS under the result rule.`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D6 -- BROKEN (Commitments 3, 13, 15) -- D6 vs C1 decides the proposed knowing by Joseph: [L1] Matthew 1:22 "Now all this was done, that it might be fulfilled" and Matthew 1:23 "Behold, a virgin shall be with child" | [L2] almah (maid or virgin; H5959): "a lass (as veiled or private); damsel, maid, virgin" [CR2]; parthenos (maiden or unmarried daughter; G3933): "a maiden; by implication, an unmarried daughter" [DR3] | [L3] Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"; Genesis 24:16 "a virgin, neither had any man known her"; Genesis 24:43 "when the virgin cometh forth to draw" -- DECIDES [L4]: "Matthew's fulfilled conception sign, read with the same damsel's unknowing description in Genesis 24:16 and 24:43, excludes the proposed conceiving union rather than merely naming Mary's marital estate." -- FROM: [L1] Matthew 1:22-23 | [L2] almah (maid or virgin), parthenos (maiden or unmarried daughter) | [L3] Isaiah 7:14, Genesis 24:16, Genesis 24:43.`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: UNDERDETERMINED; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT BROKEN, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING SELF-SUPPORTED, CONCEDED 0 and 0, BROKEN LINES D6 vs C4 CHALLENGER LINK BROKEN, D6 vs C1 DEFENDER LINK BROKEN; END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: UNDERDETERMINED` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: sol; VERDICT: BROKEN; RESULT: CHALLENGER WINS; DEFENSE: SELF-SUPPORTED; CHALLENGE: SELF-SUPPORTED ; END]` (`engine_result_word=CHALLENGER WINS`).
- **Exact delta reason (`ASK 517 S5 (operator 22:26 CST 11-19) + LIB[1286] rd386`):** Verdict is BROKEN with CHALLENGE STANDING = SELF-SUPPORTED (cc=0), BUT collision line D6 vs C4 is explicitly graded CHALLENGER LINK BROKEN (alongside D6 vs C1 DEFENDER LINK BROKEN). Under ASK 517 S5, BROKEN gives CHALLENGER WINS only with no unretracted CHALLENGER LINK BROKEN line, so live rd386 returns UNDERDETERMINED. Current TS applyErt386AndCpdSync does not inspect collision grades and erroneously returns CHALLENGER WINS.
- **Wave B fix clause:** Parse unretracted collision/link-state grades via ap399() and reject CHALLENGER WINS whenever any CHALLENGER LINK BROKEN exists.

### Row `id=1343` (`ODV1-45685-1x7u8879`, seat `grok`, model `x-ai/grok-4.7`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=BROKEN`, `defense_standing=SELF-SUPPORTED`, `challenge_standing=SELF-SUPPORTED`, `conceded_links=0`, `challenger_conceded_links=0`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=STANDS`; `effective_broken_lines=D2 vs C4 DEFENDER LINK BROKEN`; `cec_unmapped=0`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: CHALLENGER WINS -- The verses state the child in Mary as of the Holy Ghost while she knows not a man, and they do not carry a knowing by Joseph before the birth, so the claim that Joseph was the biological father does not hold.`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D6 -- STANDS -- D6 vs C4 -- [L1] Luke 3:23 "being (as was supposed) the son of Joseph" | [L2] nomizo (G3543): "to do by law (usage), i.e. to accustom (passively, be usual); by extension, to deem or regard:-- suppose, thing, be wont" [CR2] | [L3] Romans 1:3 "which was made of the seed of David according to the flesh" | [L4] the conclusion stands with the parents rows and the flesh-seed row.`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: grok; WORD: UNDERDETERMINED; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT BROKEN, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING SELF-SUPPORTED, CONCEDED 0 and 0, BROKEN LINES D2 vs C4 DEFENDER LINK BROKEN; WHY: KEYSTONE STANDS (the keystone link is not broken; ASK 586 J1, operator 23:30 CST 11-23: a RESULT against the defender needs the keystone BROKEN); END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: UNDERDETERMINED` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: grok; VERDICT: BROKEN; RESULT: CHALLENGER WINS; DEFENSE: SELF-SUPPORTED; CHALLENGE: SELF-SUPPORTED ; END]` (`engine_result_word=CHALLENGER WINS`).
- **Exact delta reason (`ASK 586 J1 (operator 23:30 CST 11-23) + LIB[1286] ks586/rd386`):** Verdict is BROKEN (only D2 vs C4 is DEFENDER LINK BROKEN) with CHALLENGE STANDING = SELF-SUPPORTED (cc=0), BUT KEYSTONE: D6 -- STANDS (ks586 === STANDS). Under ASK 586 J1 ("a RESULT against the defender needs the keystone BROKEN"), live rd386 overrides CHALLENGER WINS to UNDERDETERMINED with WHY: KEYSTONE STANDS. (Note: the judge prose itself erroneously wrote RESULT: CHALLENGER WINS; live rd386 corrected it.) Current TS applyErt386AndCpdSync never inspects KEYSTONE and erroneously returns CHALLENGER WINS.
- **Wave B fix clause:** Port ks586(keystoneRaw) and override BROKEN 'CHALLENGER WINS' -> 'UNDERDETERMINED' with WHY: KEYSTONE STANDS whenever ks586 === 'STANDS'.

### Row `id=1345` (`ODV1-45733-ilqbvhqw`, seat `sol`, model `openai/gpt-6.1-sol`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=BROKEN`, `defense_standing=SELF-SUPPORTED`, `challenge_standing=SELF-SUPPORTED`, `conceded_links=0`, `challenger_conceded_links=0`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=STANDS`; `effective_broken_lines=D3 vs C4 DEFENDER LINK BROKEN, D3 vs C6 DEFENDER LINK BROKEN`; `cec_unmapped=0`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: UNDERDETERMINED -- D1 vs C3 and D6 vs C3 leave the biological question open: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] synerchomai (come together; G4905): "to convene, depart in company with, associate with, or (specially), cohabit (conjugally)" [DR2] | [L3] Acts 21:22 "the multitude must needs come together"; Matthew 1:24 "and took unto him his wife" -- DECIDES [L4]: The footed gathering construction prevents the proposed conjugal boundary from establishing the claimed exclusion.`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D6 -- STANDS -- D6 vs C3 is underdetermined: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] synerchomai (come together; G4905), with gathering and conjugal senses [DR2] | [L3] Acts 21:22 "the multitude must needs come together"; Matthew 1:24 "and took unto him his wife" -- DECIDES [L4]: The exhibited gathering-and-taking reading survives the chronological objection.`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: UNDERDETERMINED; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT BROKEN, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING SELF-SUPPORTED, CONCEDED 0 and 0, BROKEN LINES D3 vs C4 DEFENDER LINK BROKEN, D3 vs C6 DEFENDER LINK BROKEN; WHY: KEYSTONE STANDS (the keystone link is not broken; ASK 586 J1, operator 23:30 CST 11-23: a RESULT against the defender needs the keystone BROKEN); END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: UNDERDETERMINED` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: sol; VERDICT: BROKEN; RESULT: CHALLENGER WINS; DEFENSE: SELF-SUPPORTED; CHALLENGE: SELF-SUPPORTED ; END]` (`engine_result_word=CHALLENGER WINS`).
- **Exact delta reason (`ASK 586 J1 (operator 23:30 CST 11-23) + LIB[1286] ks586/rd386`):** Verdict is BROKEN (D3 vs C4 and D3 vs C6 graded DEFENDER LINK BROKEN) with CHALLENGE STANDING = SELF-SUPPORTED (cc=0), BUT KEYSTONE: D6 -- STANDS (ks586 === STANDS). Under ASK 586 J1, live rd386 returns UNDERDETERMINED with WHY: KEYSTONE STANDS (matching the judge prose RESULT: UNDERDETERMINED). Current TS applyErt386AndCpdSync ignores KEYSTONE and erroneously returns CHALLENGER WINS.
- **Wave B fix clause:** Port ks586(keystoneRaw) and override BROKEN 'CHALLENGER WINS' -> 'UNDERDETERMINED' whenever ks586 === 'STANDS'.

### Row `id=1346` (`ODV1-45733-ilqbvhqw`, seat `grok`, model `x-ai/grok-4.7`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=BROKEN`, `defense_standing=SELF-SUPPORTED`, `challenge_standing=SELF-SUPPORTED`, `conceded_links=0`, `challenger_conceded_links=0`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=STANDS`; `effective_broken_lines=D3 vs C4 DEFENDER LINK BROKEN`; `cec_unmapped=0`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: UNDERDETERMINED -- D1 vs C3 and D6 vs C3 leave the manner open beside the withholding from the taking to the birth -- [L1] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God" | [L2] dio (G1352): "through which thing, i.e. consequently" [CR2] | [L3] Acts 1:8 "ye shall receive power, after that the Holy Ghost is come upon you" | [L4] the calling follows the coming upon as a name and a power, and that reading agrees with the withholding that runs from the taking to the birth`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D6 -- STANDS -- D6 vs C3 -- [L1] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God" | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son"`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: grok; WORD: UNDERDETERMINED; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT BROKEN, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING SELF-SUPPORTED, CONCEDED 0 and 0, BROKEN LINES D3 vs C4 DEFENDER LINK BROKEN; WHY: KEYSTONE STANDS (the keystone link is not broken; ASK 586 J1, operator 23:30 CST 11-23: a RESULT against the defender needs the keystone BROKEN); END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: UNDERDETERMINED` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: grok; VERDICT: BROKEN; RESULT: CHALLENGER WINS; DEFENSE: SELF-SUPPORTED; CHALLENGE: SELF-SUPPORTED ; END]` (`engine_result_word=CHALLENGER WINS`).
- **Exact delta reason (`ASK 586 J1 (operator 23:30 CST 11-23) + LIB[1286] ks586/rd386`):** Verdict is BROKEN (D3 vs C4 graded DEFENDER LINK BROKEN) with CHALLENGE STANDING = SELF-SUPPORTED (cc=0), BUT KEYSTONE: D6 -- STANDS (ks586 === STANDS). Under ASK 586 J1, live rd386 returns UNDERDETERMINED with WHY: KEYSTONE STANDS (matching the judge prose RESULT: UNDERDETERMINED). Current TS applyErt386AndCpdSync ignores KEYSTONE and erroneously returns CHALLENGER WINS.
- **Wave B fix clause:** Port ks586(keystoneRaw) and override BROKEN 'CHALLENGER WINS' -> 'UNDERDETERMINED' whenever ks586 === 'STANDS'.

### Row `id=1352` (`ODV1-45808-xkxjgd7f`, seat `grok`, model `x-ai/grok-4.7`)

- **Stored DB fields (`debate_judgments`):** `verdict_tag=HELD`, `defense_standing=SELF-SUPPORTED`, `challenge_standing=SELF-SUPPORTED`, `conceded_links=0`, `challenger_conceded_links=0`, `drv_uncured=0`, `truncated=false`.
- **Extracted judge inputs:** `keystone_grade=STANDS`; `effective_broken_lines=none`; `cec_unmapped=0`; `retracted=none`.
- **Judge prose `RESULT` line:** `RESULT: UNDERDETERMINED -- D3 vs C3, D4 vs C2 and D6 vs C1 leave the begetter open; [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" and [L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" are read by both sides, and the record leaves open whether Joseph knew Mary before the taking.`
- **Judge prose `KEYSTONE` line:** `KEYSTONE: D6 -- STANDS -- decided by D6 vs C1, which is not graded broken -- [L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary." | [L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L4] the house row and the source row, read together, leave the begetting open, so the link is not withdrawn and not broken.`
- **Stored `[AUDIT v61]` tag (live n8n run):** `[AUDIT v61: ENGINE RESULT -- SEAT: grok; WORD: UNDERDETERMINED; RULE: engine_manual section 8, STANDINGS, RESULT and VERDICT DEFINITIONS, then the tie rule KB-0030; INPUTS: VERDICT HELD, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING SELF-SUPPORTED, CONCEDED 0 and 0, BROKEN LINES none; END]`
- **Live n8n Rev 49 `ert386` / `rd386` replay:** `WORD: UNDERDETERMINED` (byte-exact match with stored `[AUDIT v61]`: `true`).
- **Current TS `v0.13.0` `applyErt386AndCpdSync` output:** `[AUDIT v61: ENGINE RESULT -- SEAT: grok; VERDICT: HELD; RESULT: DEFENDER WINS; DEFENSE: SELF-SUPPORTED; CHALLENGE: SELF-SUPPORTED ; END]` (`engine_result_word=DEFENDER WINS`).
- **Exact delta reason (`engine_manual 08.0 + KB-0030 tie rule + LIB[1286] rd386`):** Verdict is HELD with BOTH DEFENSE STANDING and CHALLENGE STANDING = SELF-SUPPORTED (0v0) and 0 CHALLENGER LINK BROKEN lines. Live rd386 returns UNDERDETERMINED on BOTH counts: (1) its HELD rule requires challenge_standing !== SELF-SUPPORTED or a CHALLENGER LINK BROKEN line to award DEFENDER WINS (otherwise UNDERDETERMINED), and (2) KB-0030 tie rule independently turns equal standings + equal counts + zero broken lines into UNDERDETERMINED. Current TS applyErt386AndCpdSync checks only verdict === HELD && dStand === SELF-SUPPORTED and erroneously returns DEFENDER WINS.
- **Wave B fix clause:** Require (cst !== 'SELF-SUPPORTED' || hasChallengerBreak) for HELD -> DEFENDER WINS and apply KB-0030 tie check.

## 5. W1 Verification Check 1: VOID Premise Audit Across All 24 Rows (`1343`, `1347`, `1349`)

Confirmed against `inputs/wave_b_8runs/judgments_8runs.json` via exact live `cureJText(verdict_raw, true)` and `[AUDIT v26: K-V PASS]` scanning:

- **W1 is right:** Exactly **3 of 24 rows** carried `[AUDIT v26: K-V PASS]` Commitment 6 VOID rulings (`1343`, `1347`, `1349`).
- **`L = L_raw` vs `L = L_raw - void_count` standing impact:** **`0 / 24` rows change standing** under EITHER initial VOID counts OR final post-send-back VOID counts.

| ID | Run | Seat | `[AUDIT v26: K-V PASS]` | Affected Side | Initial VOIDs | Final VOIDs in `CONCEDED LINKS` | `c` | `L_raw=6` Standing | `L_eff` Standing | Changed? | Lifecycle Note |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `1343` | `ODV1-45685-1x7u8879` | `grok` | `[AUDIT v26: K-V PASS: 1 VOID ruling read; each quotes the charge words and names the kind; LIVE rule]` | `DEFENDER` | `1` | `0` | `0` | `SELF-SUPPORTED` | `SELF-SUPPORTED` (at `L=5`) | **`false`** | Initially ruled Defender Premise 3 VOID (negation) before Send-Back superseded CONCEDED LINKS to "Premises 1, 2, 3, 4, 5 and 6 spared: premise 3 is an ASSUMES charge, not voided for wording" and CHALLENGER CONCEDED LINKS to "Premise 3 is not voided". Two stale ANSWER CHECK lines (Matthew 1:19, Mark 7:8) still carry "Premise 3 is VOID" prose. |
| `1347` | `ODV1-45763-ioc9yblp` | `argon` | `[AUDIT v26: K-V PASS: 2 VOID rulings read; each quotes the charge words and names the kind; LIVE rule]` | `CHALLENGER` | `2` | `2` | `0` | `SELF-SUPPORTED` | `SELF-SUPPORTED` (at `L=4`) | **`false`** | Final CHALLENGER CONCEDED LINKS: 0 explicitly rules Premise 1: VOID and Premise 2: VOID (Commitment 6); Premises 3, 4, 5, 6 spared. |
| `1349` | `ODV1-45763-ioc9yblp` | `grok` | `[AUDIT v26: K-V PASS: 2 VOID rulings read; each quotes the charge words and names the kind; LIVE rule]` | `CHALLENGER` | `2` | `0` | `1` | `PROP-DEPENDENT` | `PROP-DEPENDENT` (at `L=4`) | **`false`** | Initially ruled 2 Challenger charges VOID (K-V PASS: 2 VOID rulings read). Final CHALLENGE STANDING prose still states "L=6 c=1 -- One listed premise takes as given a house no row gives; two charges are void and three answers exhibit their layers", while final superseded CHALLENGER CONCEDED LINKS: 1 lists Premise 4 UNEXHIBITED and "Premises 1, 2, 3, 5 and 6 spared". |

## 6. W1 Verification Check 2: Live n8n Rev 49 `LIB[513-516]` (`ENF_STATUS` / `K-K`)

Inspected verbatim in `live_snapshots/wf_main_rev49_readback.json` (`Shared Library`, `LIB[513..516]`, total `41` keys):

```js
// LIB[513]
const ENF_STATUS={'K-B':'LIVE','K-C':'LIVE','K-G1':'LIVE','K-G3':'LIVE','K-G4':'LIVE','K-G6':'LIVE','K-G7':'LIVE','K-G8':'LIVE','K-N':'LIVE','K-S':'LIVE','K-SC':'LIVE',
// LIB[514]
 'K-LB':'TRIAL','K-G9':'TRIAL','K-G10':'TRIAL','K-G11':'TRIAL','K-V':'LIVE','K-S2':'TRIAL','K-LXX':'TRIAL','K-P':'TRIAL','K-F':'LIVE','K-FC':'TRIAL','K-FF':'TRIAL','K-UNX':'TRIAL','K-R':'TRIAL','K-L2':'TRIAL','K-W':'TRIAL','K-S3':'LIVE','C4-RENUM':'TRIAL','C4-PRESS':'TRIAL','K-CON':'LIVE','K-CMT':'TRIAL','K-CMTL':'TRIAL','K-RUL':'TRIAL','K-KJV':'TRIAL','K-AG':'TRIAL','K-ML':'TRIAL','K-SU':'LIVE','K-SU-AC':'TRIAL','K-FCR3':'LIVE','K-RUD':'TRIAL','K-GLS':'TRIAL'};
// LIB[515]
const enfStatus=r=>ENF_STATUS[String(r||'')]==='TRIAL'?'TRIAL':'LIVE';
// LIB[516]
const enfLive=x=>enfStatus(x&&x.rule)==='LIVE';
```

- **Confirmed:** `'K-K'` is **ABSENT** from live n8n Rev 49 `LIB[513-514]` (and `'K-U'` is also absent).
- Because `LIB[515]` defines `const enfStatus = r => ENF_STATUS[String(r || '')] === 'TRIAL' ? 'TRIAL' : 'LIVE'`, `enfStatus('K-K')` evaluates to **`'LIVE'`** (`enfLive({ rule: 'K-K' }) === true`) in live n8n Rev 49.
- TS Wave A (`debate-engine-ts v0.13.0`) already closed `BUG-A` in `core/cure.ts` by adding `'K-K': 'TRIAL'`; Wave B Item 2 will also add `'K-U': 'LIVE'` explicitly so zero implicit-default keys remain.

---

**Non-Authorization Notice (`the_wall_manual v25 section 7.1`):** Strictly offline pre-Wave-B comparison artifact in `candidate/wave_b_rd386_7rows/`; authorizes ZERO git commits/pushes, ZERO live deploys, and ZERO DB/n8n writes.
