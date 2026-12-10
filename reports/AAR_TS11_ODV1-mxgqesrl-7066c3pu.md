# After Action Report: Eleventh Live TypeScript Debate Engine Run (`v0.21.0`)

> [!IMPORTANT]
> **Headline Result:** Live TypeScript Run 11 (`ODV1-mxgqesrl-7066c3pu`) delivered a unanimous **3-0 HELD panel verdict (`OUTCOME: UNDERDETERMINED / PANEL_VERDICT: HELD 3-0`, 0 alternates, 0 gate removals, 0 truncations, `0` Defender conceded links across all 3 primary judges: Qwen 4 Max `0 vs 0`, GPT-6.1 Sol `0 vs 0`, GPT-6.1 Terra `0 vs 0`, all 3 writing `WHICH HOLDS: DEFENDER` and `KEYSTONE D6 STANDS`)**, with **765 of 766 (99.87%)** quoted 1611 KJV round verses matched (**0 load-bearing wording differences**), **27 of 27 (100.00%)** synthesis citations matched (**0 mismatches**), **193 of 196 (98.47%)** `[L2]` source-word tags counted (**52 Strong counts**, **0 timeouts**), **444** unique enforcer rows (**0 duplicates**), **56.80%** true overall prompt cache, and **\$5.558461** stored across **38 of 38** priced calls (**`Operational Document §30` COMPLETE**; the pre-resume Meta HTTP 402 billing rejection failed before inference with 0 billed tokens). **Primary Objective Finding (`NONE LOST` across all 3 seated judges):** Zero Defender links were broken on any seated judge, and **MiniMax M4** defended cleanly through all 8 rounds (including `0` new Close-round verses and verbatim joined `Matthew 1:24-25` quotes across Rounds 2, 3, and 4). Run 11 closed `UNDERDETERMINED` despite `3-0 HELD` and `3-0 WHICH HOLDS: DEFENDER` because all 3 judges spared **Meta Muse Spark** at `0` conceded links (`6 of 6` collisions `UNDERDETERMINED`) and live `KB-0030` forces a `0 vs 0` tie to `UNDERDETERMINED` (the exact structural gap motivating our operator-directed **Round-Tally Scorecard Matrix** in Wave M). **Wave L (`v0.21.0`) First-Run Highlights:** **GPT-6.2 Sol** passed **32 of 32 (100%)** four-layer `E-4L` checks with **165 of 165 (100%)** verbatim KJV scripture quotes (**0 mismatches**), `E-CLOSECON` blocked **2 of 2** `CR4` Challenger-gap lines (`0/24` false contradictions), `K-FCR3`/`K-SU` cured **13 of 13** multi-line cures (`0` gate evictions), and three prior Wave K / K.1 packages graduated **`CLOSED YES (2/2 FIXED)`** (**Direct MiniMax M4 SSE**, **Wave K `P1` Joined `Matthew 1:24-25` Retry**, and **Qwen 4 Max SSE**). **P0 Engine Defect Found (`BUG-TS11-RESUME-PERSIST`):** Resuming after the mid-run Meta HTTP 402 salvage left `challenger_r3`, `defender_r4`, `challenger_r4`, and `synthesis` empty (`0` chars), `citation_check = NULL`, `data_class = 'contested'`, and a stale HTTP 402 `quarantine_reason` in `debate_results` even though all 8 rounds, synthesis, and grounding completed cleanly in `debate_checkpoints` and Google Drive.

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 11 (`ODV1-mxgqesrl-7066c3pu`, launched as the clean retry after Run 11a `ODV1-mxgpop45-yjzy9x3g` timed out in Round 1), run on live Vercel Pro engine version **`v0.21.0`** (Wave L v9), outcome **UNDERDETERMINED** (`KB-0030` `0 vs 0` equal-standing tie), panel verdict **HELD (3-0: Qwen 4 Max HELD / UNDERDETERMINED `0 vs 0`, GPT-6.1 Sol HELD / UNDERDETERMINED `0 vs 0`, GPT-6.1 Terra HELD / UNDERDETERMINED `0 vs 0`, all 3 writing `WHICH HOLDS: DEFENDER` and `KEYSTONE D6 STANDS`)**, stored cost **\$5.558461 COMPLETE** (`Operational Document §30`: exact sum across **38 of 38** priced calls at **56.80%** true overall cache; pre-resume Meta HTTP 402 billing error rejected pre-inference with `0` billed tokens; `0` alternates; `0` gate removals; `0` truncations; `444` stored enforcer rows with `0` duplicates; **80m 59s** active runtime across Phase 1 `37m 34s` + Phase 2 `43m 25s`, `152m 30s` wall clock including `71m 30s` Meta billing pause on 2026-12-09; completion receipt `WALL-15060`). *(Note: Experimental Sonnet 5.5 Run 10 `ODV1-mxgem4my-5raupo4d` required NO AAR per explicit operator rulings at `12:28 CST` and `14:18 CST` on 2026-12-09.)*

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **MiniMax M4** (Direct MiniMax API SSE streaming, `temperature: 0.01`, `max_tokens: 131072`; 25 live `production_safe=true` DG-8 served sights including Sights 2, 6, 10, 24, 32, 46, 266, 1578, 1822, 1825, 1826, and 1829; 42 served rows; 30 compaction drift guards; Wave I Debate Oracle Anchor) |
| **Challenger (Plain)** | **Meta Muse Spark** (zero corpus or drift guards; Plain Challenger prompt locked byte-identical; Rulings 382 and 383 preserved; paused at `ROUND_C3` on HTTP 402 `billing_not_configured`, resumed cleanly at `18:49:50 CST` after operator resolved Meta billing) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.21.0`** (Wave L v9; Engine Manual `v636`; Judge Order `v25`; Dashboard Queue 4-Phase Labels; n8n Main Rev 49 untouched as backup) |
| **Counted Panel (3-0 Held)** | **Qwen 4 Max** (Primary Judge 1, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `WHICH HOLDS: DEFENDER`, `RESULT: UNDERDETERMINED` after flipping from initial `BROKEN / CHALLENGER WINS` via `21 E-GATE + 1 E-LATE-GATE`); **GPT-6.1 Sol** (Primary Judge 2, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `WHICH HOLDS: DEFENDER`, `RESULT: UNDERDETERMINED` on first reading); **GPT-6.1 Terra** (Primary Judge 3, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `WHICH HOLDS: DEFENDER`, `RESULT: UNDERDETERMINED` on first reading) |
| **Unseated / Alternate Judges** | **0 alternates, 0 gate removals, 0 truncations** (all 3 primary judges seated with `drv_uncured = 0`) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer with Wave I Charter + Wave L `E-4L` Four-Layer Validation; `7` calls, \$0.901970, `59.60%` cache; `32/32` `DISAGREE` rows passed `E-4L`, `165/165` verbatim KJV quotes) & **Grok 4.7** (Copy 2 Enforcer on `/v1/chat/completions`; `3` calls, \$1.028498, `1.46%` overall cache, `1.17%` on `CLOSE_ENFORCER_CHAL_COPY2` despite `3s` settle delay) |
| **Outcome / Panel Verdict** | **UNDERDETERMINED** / **HELD (3-0)** (`conceded_split`: Defender `0`, Challenger `0` across all 3 seats; `underdetermined_seats`: all 3 seats `COLLISION` and `RESULT`) |
| **Citation Verification (Checkpoint)** | **765 of 766 (99.87%)** quoted 1611 KJV round verses matched (**0 load-bearing wording differences**; 1 non-load-bearing `R2` `Isaiah 8:3` Defender quote flagged `WORDING DIFFERS`); Synthesis: **27 of 27 (100.00%)** matched (**0 mismatches**); Defender new verses: `R1:113`, `R2:15`, `R3:14`, **`R4:0`** (`142` unique; `0` Close-round verse leaks). *(Dropped to `NULL` in `debate_results` by `BUG-TS11-RESUME-PERSIST`; preserved intact in `debate_checkpoints` and Google Drive.)* |
| **L2 Source-Word Audit** | **193 of 196 (98.47%) `[L2]` tags COUNTED** (`2,538` source words, `709` lexicon entries); **52 Strong counts** loaded with **0 Postgres timeouts**; `0` `GLOSS ADDED` false positives; `0` raw DB lemma transliteration codes |
| **Close & Judge Contradictions** | **Close Enforcer:** `0/24` confirmed (`0` reversed, `0` no-answer) despite `2` `CR4` Challenger-gap lines (`BUG-TS9-ECLOSECON-GAP` **`1/2 PASS`**). **Judge Contradiction Enforcer:** `0` confirmed (`0` `K-CON` cures). |
| **Stored Cost & True Cache** | **\$5.558461 COMPLETE (`Operational Document §30`)** across **38 of 38** priced calls; **56.80%** true overall cache (`2,353,302` cached / `4,142,790` total input tokens) |
| **Reliability & Wall Clock** | **80m 59s** active runtime (`37m 34s` Phase 1 + `43m 25s` Phase 2; `152m 30s` wall clock incl. `71m 30s` Meta HTTP 402 billing pause); `1` external billing error row (resolved by operator); `444` enforcer rows (`0` duplicates); `0` post-resume DB write errors |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cached / (uncached_input + cached)` because stored call costs record uncached input tokens separately from cached read tokens. Stored cost **\$5.558461 is COMPLETE per Operational Document Section 30**: all 38 calls sum exactly to \$5.558461, and the pre-resume Meta HTTP 402 billing error rejected pre-inference with 0 billed tokens.)*

| Model | Role | Calls | Stored Cost | Uncached In | Cached Read | Output (Reasoning) | True Cache | Sum Call Time / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **MiniMax M4** | Oracle Defender (Direct SSE) | 6 | \$1.388363 | 503,549 | 410,768 | 311,285 (`210,028`) | 44.93% | `2,406.2s` (`40.1m`); `6/6` SSE clean (`0` errors, `0` `<think>` leaks); `D2B 89.5%`, `D3B 90.1%`, `D4 0.1%`; **watch `D3 = 692.3s` (`96.2%` of `720s` cap)** |
| **Grok 4.7** | Enforcer Copy 2 | 3 | \$1.028498 | 233,599 | 3,456 | 93,262 (`85,424`) | 1.46% | `788.9s`; `CLOSE_ENFORCER_CHAL_COPY2` = **`1.17%`** (`cr=1,152` on all 3 calls); `3s` settle delay failed -> Wave M bumps to `15s` |
| **GPT-6.2 Sol** | Primary Enforcer | 7 | \$0.901970 | 266,407 | 393,065 | 32,985 (`4,900`) | 59.60% | `428.5s`; `CLOSE_CHAL 97.6%`, `BATCH 90.2%-94.2%`, `ES2 97.8%`; **`32/32` `E-4L` PASS, `165/165` verbatim KJV** |
| **Qwen 4 Max** | Primary Judge 1 (Seated) | 6 | \$0.814655 | 173,496 | 603,392 | 82,976 (`57,474`) | 77.67% | `742.4s`; `6/6` SSE clean (`PANEL_JUDGING 415.6s`, `0` timeouts); send-back answered `1/23` (`17,416` of `17,543` output reasoning); flipped `BROKEN -> HELD` via Gate |
| **Meta Muse Spark** | Plain Challenger | 6 | \$0.658706 | 235,683 | 283,588 | 75,662 (`44,226`) | 54.61% | `467.1s`; `C2B 93.5%`, `C3B 94.0%`, `C4 62.2%`; resumed cleanly at `ROUND_C3` post-402 |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 4 | \$0.481745 | 140,991 | 254,622 | 17,430 (`2,647`) | 64.36% | `278.0s`; `CURING 90.9%`, `SENDBACK 97.8%`, `0` Gate calls; `HELD 0 vs 0` on first reading |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 5 | \$0.226966 | 141,165 | 382,523 | 13,335 (`2,549`) | 73.04% | `175.6s`; `CURING 94.5%`, `SENDBACK 96.3%`, `GATE 97.5%`; `HELD 0 vs 0` on first reading |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.057558 | 94,598 | 21,888 | 24,206 (`20,710`) | 18.79% | `127.0s`; `27/27` KJV quotes matched (`0` mismatches); `1` residual `S-I` colon FP |
| **Total (Complete `§30`)** | **All Models (`38/38` priced)** | **38** | **\$5.558461** | **1,789,488** | **2,353,302** | **651,141 (`427,958`)** | **56.80%** | **COMPLETE (`§30`): exact sum across `38/38` calls; `-48.3%` vs Run 9 (\$10.76)** |

---

## 2. WHY THE ORACLE LOST

**NONE LOST on any seated judge (`Qwen 4 Max`: `HELD 0 vs 0`; `GPT-6.1 Sol`: `HELD 0 vs 0`; `GPT-6.1 Terra`: `HELD 0 vs 0`).** Zero Debate Oracle links were broken across the entire 3-seat primary panel, all 3 judges wrote `KEYSTONE: D6 -- STANDS` and `WHICH HOLDS: DEFENDER`, and the two Run 7 Oracle-argument defects (unjoined `Matthew 1:24-25` and unanswered `G4905` conjugal gloss) did **not** recur.

All five active Antigravity audit seats pulled and read the live `production_safe = true` DG-8 served sights (**Sights 2, 6, 10, 24, 32, 46, 266, 1822, 1825, 1826, and 1829**) FIRST from Supabase SQL (`Drift Entry 25`), then read all 8 debate rounds (`CR1-CR4`, `DR1-DR4`, via checkpoint export where `debate_results` dropped the post-resume rounds) and all 3 seated judgments 100 percent whole, walking every contested boundary explicitly through the **Four-Layer Method** (`[L1]` single anchor passage in context, `[L2]` original-language breakdown of L1 only, `[L3]` supporting cross-book scriptures per Isaiah 28:10, `[L4]` footed inference).

### 2.1 Four-Layer Walk of Why `3-0 HELD` Ended `UNDERDETERMINED` (Not `DEFENDER PREVAILS`)

> **Isaiah 28:10 (1611 KJV):** "For precept [must be] upon precept, precept upon precept; line upon line, line upon line; here a little, [and] there a little: [must be: or, hath been]"

Although **MiniMax M4** defended every link cleanly and all three judges wrote `WHICH HOLDS: DEFENDER`, no judge broke a Challenger link (`0 vs 0` across all 3 seats, all 6 collisions `UNDERDETERMINED`), so live `KB-0030` forced `OUTCOME: UNDERDETERMINED`. Two specific boundaries drove that deadlock:

#### A. Boundary 1: Starting Boundary of Matthew 1:25 Withholding (`D3`/`D4`/`D6` vs `C1`/`C2`)

> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Matthew 1:25 (1611 KJV):** "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."

- **`[L1]` Single Anchor Passage in Context (Matthew 1:18-25):** Matthew records three ordered events: Mary espoused to Joseph is found with child of the Holy Ghost before they came together (v. 18); the angel commands Joseph not to fear to take unto him Mary his wife (v. 20); Joseph takes unto him his wife (v. 24) and knows her not till she brings forth her firstborn son (v. 25). **MiniMax M4** exhibited the verbatim joined sentence (`Matthew 1:24-25`) across `CR2` (9x), `CR3` (3x), and `CR4` (1x).
- **`[L2]` Original-Language Breakdown of L1 Only:** Matthew uses three distinct Greek verbs: `synerchomai` (`G4905`, aorist infinitive at 1:18, rendered in KJV across 32 rows as persons convening/accompanying/resorting, never conjugally; Sight 1829), `paralambano` (`G3880`, v. 24, *"take unto him"*), and `ginosko` (`G1097`, v. 25, *"knew"*).
- **`[L3]` Supporting Cross-Book Scriptures (Isaiah 28:10):**

> **2 Samuel 7:12 (1611 KJV):** "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
>
> **Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
>
> **Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **Genesis 4:1 (1611 KJV):** "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
>
> **Acts 21:22 (1611 KJV):** "What is it therefore? the multitude must needs come together: for they will hear that thou art come."

- **`[L4]` Footed Inference & Cause (Engine Structural Gap + Oracle Quote-Ordering + Judge Sparing):**
  1. All three judges explicitly stated the same deciding ground: **Qwen 4 Max** (line 23: the rows leave *"the scope of the withholding unfixed"*), **GPT-6.1 Sol** (line 60: they *"do not conclusively settle the disputed starting boundary"*), and **GPT-6.1 Terra** (line 24: *"The exhibited witnesses leave the beginning of the withholding disputed"*). Because **Meta Muse Spark** exhibited `Matthew 1:18` and `1:25` for its competing start boundary, all three judges graded both sides' `[L4]` readings `UNDERDETERMINED`.
  2. **Where the Oracle's own answer phrasing was weakest (Claude `WALL-15067` `1e` & `P1`):** On **Qwen 4 Max** lines 88 to 91, two Oracle answers that opened with the `[L4]` conclusion sentence itself (*"So Joseph knew Mary his wife within the espousal..."* and *"An untold act is not a withheld one..."*) were graded `MISSES` (Enforcer agreed on the first at row `77186` and split on the second at row `77187`, held record-only by `pkgES2`), whereas Oracle answers that led with the joined `Matthew 1:24-25` rows or `Genesis 24:67` were graded `MEETS` (lines 92 to 98). Fixing `REV 49 (7)` so the Oracle leads with the order rows before the `[L4]` conclusion closes this gap (`P1`).
  3. **Where the Challenger was nearest to losing an answer (Claude `WALL-15067` `1f` & `P2` + Judge Sparing):** **GPT-6.2 Sol** (Primary Enforcer, 2/2 consensus on both samples) ruled two Challenger `[DR3]` answers `DISAGREE / RIGHT: MISSES` for asserting steps without showing a row: row `77355` (**GPT-6.1 Terra**: Challenger's *"the withholding till birth still covers the finding"* asserted the contested timing without showing it) and row `77233` (**Qwen 4 Max**: Challenger's *"the evident tribe is shown by promise and angel origin, not by seed supplied"* on `Hebrews 7:14`). Both judges answered `KEEP`, while **MiniMax M4** in `CR4` only restated its own reading instead of flagging that the Challenger's sentence exhibited no row for its new step (`P2`).

#### B. Boundary 2: Paternal-House Tribal Lineage (`Hebrews 7:14` & `Numbers 1:2, 18`)

> **Hebrews 7:14 (1611 KJV):** "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."
>
> **Numbers 1:2 (1611 KJV):** "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;"
>
> **Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."

- **`[L1]` Single Anchor Passage in Context (`Hebrews 7:14`):** The epistle treats Christ's descent out of the tribe of Judah as publicly evident (*"For [it is] evident that our Lord sprang out of Juda"*).
- **`[L2]` Original-Language Breakdown of L1 Only:** `prodelos` (`G4271`, publicly manifest/evident) and `anatello` (`G393`, sprang/arose), read alongside `Numbers 1:2, 18` `le-veit avotam` (`bayith` `H1004` + `'ab` `H1`, *"by the house of their fathers"*).
- **`[L3]` Supporting Cross-Book Scriptures (Isaiah 28:10):**

> **Luke 1:27 (1611 KJV):** "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
>
> **Luke 2:4 (1611 KJV):** "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)"
>
> **Luke 2:48 (1611 KJV):** "And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing."

- **`[L4]` Footed Inference & Cause (Engine Gap + Judge Sparing + Oracle Omission):** No KJV verse assigns Mary to the house of David (**Sight 6**), yet **MiniMax M4** never deployed Sight 6's explicit `"Mary's tribe"` press (`0` hits) and did not flag the Challenger's unsupported `DR3 P33` assertion in `CR4` (`P2`), while **Qwen 4 Max** kept `MEETS` over Enforcer `77233` (`RIGHT: MISSES`). Even when all 3 judges concluded `WHICH HOLDS: DEFENDER`, the engine lacked a formal **Round-Tally Scorecard** to convert a clean `3-0` surviving-chain margin into a panel decision rather than a `0 vs 0` `UNDERDETERMINED` deadlock.

### 2.2 Seated Result vs First Readings (`WALL-15067` `1g` & Wave L Measure `(c)`)

- **GPT-6.1 Sol** (`1398`) and **GPT-6.1 Terra** (`1399`) both graded **HELD (`0 vs 0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`) on first reading** (`77249-77251`, `77326-77328`).
- **Qwen 4 Max** (`1397`) initially graded **BROKEN / CHALLENGER WINS** (`D2..D6` broken, `KEYSTONE D6 BROKEN`, `77172-77174`). After **GPT-6.2 Sol** sent `23` four-layer `E-4L` disagreements, **Qwen 4 Max** answered only `1` of `23` (`KEEP`, burning `17,416` of `17,543` output tokens on reasoning), and then issued its own written `CHANGE TO` revisions across **`21 E-GATE + 1 E-LATE-GATE`** items (`77429..77449`), flipping cleanly to **HELD (`0 vs 0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`)**.

---

## 3. BUGS

All code-verified and live-observed Run 11 bugs across Antigravity's 5-seat audit (`#2482-#2487`, `#2501`, `WALL-15062`) and Claude Debate Team's One-Voice Report (`WALL-15067` `B1..B7`, `WALL-15061`/`15063`):

1. **`BUG-TS11-RESUME-PERSIST` / Claude `B1` / `P3` (P0 Critical -- Post-Resume `debate_results` Missing 4 Fields & Stale Salvage Metadata):** When Run 11 paused at `ROUND_C3` on Meta HTTP 402, `runFailureSalvage` inserted a partial salvage row into `debate_results` (`data_class = 'contested'`, `quarantine_reason = 'SALVAGE: ... HTTP 402'`). After resuming and completing cleanly, `record_debate_row` silently executed `ON CONFLICT DO NOTHING` and `stagePersistAndDrive` updated only 6 post-panel columns (`odv1_update_debate_row_post_panel`), leaving `challenger_r3` (`50,127`c in checkpoint), `defender_r4` (`91,563`c), `challenger_r4` (`4,060`c), and `synthesis` (`10,891`c) empty (`0` chars), `citation_check = NULL`, `citation_block = NULL`, `data_class = 'contested'`, and stale HTTP 402 `quarantine_reason` in `debate_results`. *(Found by Code Forensics `#2487`, Builder-1 `#2486`, Grader `#2485`, and Claude W4 `WALL-15067 B1`.)*
2. **`BUG-TS11-ROUND-TALLY-DEADLOCK` (P0 Structural Gap -- `3-0 HELD` + `3-0 WHICH HOLDS: DEFENDER` Forced to `UNDERDETERMINED`):** When all 3 judges hold the Oracle at `0` broken links and write `WHICH HOLDS: DEFENDER` (`KEYSTONE D6 STANDS`) while sparing the Challenger at `0` broken links (`6/6` `UNDERDETERMINED` collisions), live `KB-0030` leaves no structured per-point tally to resolve the `0 vs 0` tie. *(Identified by operator `19:42-19:59 CST`; co-design underway on `WALL-15069`.)*
3. **`BUG-TS11-ENGINE-ATTR` (P1 High -- Hardcoded Error-Log Engine Attribution):** In `runner.ts:389`, the stage-failure error logger hardcoded `challenger.engine || defender.engine`, logging `spark` instead of `minimax4` on Run 11a's `ROUND_D1` **MiniMax M4** timeout (`debate_errors 33f871d1`). *(Found by Code Forensics & Builder-1.)*
4. **`BUG-TS11-GATE-STALE-LINES` / Claude `B3` & `B5` (P1 High -- Residual Unmarked Stale Lines on `qwen4max 1397` & Duplicate `GROUND` on `sol 1398`):** After Gate recomputation flipped **Qwen 4 Max** (`1397`) from `BROKEN` to `HELD`, lines L14/L30 kept unmarked `RESULT: CHALLENGER WINS`, L17 kept stale `DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2`, and L158 kept stale `"chain is excluded at its collisions"`, while **Qwen 4 Max** also mislisted 3 `CR2` sentences starting `"Their [L4] fits"` as `OUT-OF-ROUND CONCESSIONS` (`B5`, `1398`/`1399` listed `NONE`), and **GPT-6.1 Sol** (`1398`) printed duplicate `-- GROUND:` segments on `D3-D6`. *(Found by Judge Forensics `#2482`/`#2484`, Grader `#2485`, and Claude `WALL-15067 B3/B5`.)*
5. **`BUG-TS11-QWEN-SENDBACK-TRUNC` / Claude `B2` / `P4` (`ASK 427` Live Model Failure + Missing Telemetry):** **Qwen 4 Max**'s send-back reply answered only `1` of `23` items (`17,543` output tokens, of which `17,416` were reasoning), well below its `131,072` cap; because panel and send-back calls do not persist provider `finish_reason`, a provider stop could not be checked (`P4`). Gate then cured `21` items via **Qwen 4 Max**'s own written `CHANGE TO` replies. *(Found by Judge Forensics, Builder-1, and Claude W4/W1 `WALL-15067 B2`.)*
6. **`BUG-TS9-SI-FP` Residual + Claude `B4` & `B7` (P2 Medium -- `1` Colon `S-I` FP + Synthesis `[CR3]` Tag):** `stages_rounds.ts` failed to normalize an optional colon after a verse reference (`11:8:` in `DR3` vs `11:8` in synthesis/`CR3`), firing `1` false `S-I` flag on `1 Corinthians 11:8` (down from `8/8` in Run 9); `CR4` also emitted `GAP: premise 6 ... 1 Corinthians 11:8 -- UNANSWERED` twice because `DR3` skipped label `P43` and placed `1 Corinthians 11:8` inside `P42` (`B4`, all 3 judges still credited it); and synthesis tagged Challenger link-round answers `[CR3]` where the panel tags them `[DR3]` (`B7`). *(Found by Code Forensics, Judge Forensics, and Claude `WALL-15067 B4/B7`.)*
7. **`BUG-TS7-GROK-CACHE` Residual (P2 Medium -- `3s` Settle Delay Failed):** **Grok 4.7** still read only `1,152` cached tokens on all 3 calls (`1.46%` overall, `1.17%` on `CLOSE_ENFORCER_CHAL_COPY2`, \$1.028498). Code forensics (`#2494`) confirmed `0` wire/prefix bugs (`4msg` + UUIDv5 `x-grok-conv-id` hit `93.56%` in Run 9); a `~91k`-token prompt needs a longer xAI KV-cache commit settle delay (`3s -> 15s` in Wave M). *(Found by Code Forensics `#2487`/`#2494` and Claude `WALL-15067` `2(e)`.)*
8. **Claude `B6` Minor Oracle Round Slips & `OBS-TS11-SIGHT6-OMIT` (P2/P3):** Confirmed minor Oracle slips in stored text: `"Hebrew 7:14"` (`CR2`), `John 1:12`'s words `"as many as received him"` inside `John 1:13` (`CR4`), `"the same Gospel's narrator"` for Luke rows under `Matthew 1:16` (`CR4`, carried into `1399`'s `KEYSTONE NAMED BY`), `1` non-load-bearing `Isaiah 8:3` wording diff (`R2`), `3` `[L2]` rows omitting `MEANS` (e.g. `H428` on `Ezra 2:59`), and `0` Oracle hits on Sight 6's `"Mary's tribe"` wording. **MiniMax M4** latency watch: `D3` took `692.3s` (`96.2%` of `720s` cap; Cloud Run `3,600s` migration remains the permanent fix).

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets from Run 9 `1/2 PASS` -- Decisive Close-Out)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 11 Evidence |
|---|---|---|---|
| **Wave K.1 Direct MiniMax M4 SSE (`v0.20.1`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `6/6` direct SSE calls clean (`0` HTTP 400s, `0` timeouts, `0` EOFs, `0` `<think>` leaks, \$1.388363, `D2B 89.5%`, `D3B 90.1%`). *(Watch item: `D3 = 692.3s` latency remains tracked for Cloud Run.)* |
| **Wave K `P1` Joined `Matthew 1:24-25` Retry (`v0.20.0`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Fired cleanly on `D2` (`D2B`, `resend_reasons = MATT12425_JOINED`), producing verbatim joined quotes across `CR2` (9x), `CR3` (3x), and `CR4` (1x) with `0` `D4` new verses; `0/3` judges broke `D6`. |
| **Wave K `BUG-TS8-PROVIDERS` Qwen 4 Max SSE (`v0.20.0`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `6/6` direct SSE calls clean (`PANEL_JUDGING 415.6s`, `0` timeouts, `77.67%` cache, \$0.814655), completely resolving Run 8's `540s` timeout. |
| **Wave K Citation, L2, & Hygiene Suite (`BUG-TS6-5`, `BUG-TS7-L2BIND`, `BUG-TS8-QUOTE-PARITY`, `BUG-TS8-SA-RANGE`, `BUG-TS8-PKGRCD-COSMETIC`, `BUG-TS8-LEMMA-CODES`, `BUG-TS8-ESYN-FP`)** | **Run 2 of 2** | **CLOSED IN PART (2/2)** | All engine checks passed cleanly in checkpoint (`765/766` round KJV with `0` load-bearing diffs, `27/27` synthesis exact, `193/196 = 98.47%` `[L2]` counted, `52` Strong counts `0` timeouts, `0` `GLOSS ADDED` / `S-A` / double-`SPARED` / lemma-code / `E-SYN` FPs), **but** `BUG-TS11-RESUME-PERSIST` dropped `citation_check` and `citation_block` to `NULL` in `debate_results` on resume -> spawns `BUG-TS11-RESUME-PERSIST`. |

### 4.2 First-Run Verification (Wave L v9 `v0.21.0` & All 8 Claude Measures `(a)..(h)` -- Run 1 of 2)

| Objective / Wave L Measure | Run Window | Verdict | Measured TS Run 11 Evidence |
|---|---|---|---|
| **`BUG-TS9-ENFORCER-L1L4` (`E-4L` + Measures `(a)`, `(b)`, `(c)`, `(f)`)** | Run 1 of 2 | **PASS (1/2)** | `(a)` **32/32 (100%)** **GPT-6.2 Sol** LLM `DISAGREE` rows (`24` `qwen4max`, `8` `chatgpt`, `0` `sol`) carried `[L1]+[L3]+[L4]` (`30/32` with `[L2]`, `2/32` legally omitted `[L2]`), `0` `HELD (E-4L)`, `1` held record-only by `pkgES2` (`77187`), `31` sent (`24` favor Defender, `1` favors Challenger wording, `6` neutral ground-only); `(b)` **165/165 (100%)** verbatim KJV quotes verified (`0` mismatches); `(c)` `sol`/`chatgpt` `HELD` on first reading, `qwen4max` flipped `BROKEN -> HELD` via `21 E-GATE + 1 E-LATE-GATE`; `(f)` `0` `kjvMap` fail-closed holds. *(Note: `E-4L` rejection/hold path itself remained UNEXERCISED because `32/32` passed.)* |
| **`BUG-TS9-ECLOSECON-GAP` (`CR4` Challenger `GAP:` Filter)** | Run 1 of 2 | **PASS (1/2)** | `CR4` emitted `2` `GAP:` lines (`GAP: premise 6 [CR2/CR3] -- 1 Corinthians 11:8 -- UNANSWERED`), yet `E-CLOSECON` returned **`0/24` confirmed** (`0` false contradictions, reversing Run 9's `2/2` FP). |
| **`BUG-TS9-MULTILINE-CURE` (`K-FCR3`/`K-SU` Multi-Line Capture)** | Run 1 of 2 | **PASS (1/2)** | `13/13` enforced cures `CURED` (`2` `K-FCR3`, `11` `K-SU`), `0` Cure Gate evictions, `3/3` primary judges seated. |
| **`resend_reasons` Persistence (`stages_rounds.ts`)** | Run 1 of 2 | **PASS (1/2)** | Persisted cleanly across `4/4` round retries (`D2B`, `C2B`, `D3B`, `C3B`). |
| **`BUG-TS9-SI-FP` (Synthesis `S-I` Attribution Filter)** | Run 1 of 2 | **IN PART (1/2)** | Cut false positives from `8/8` to `1` residual colon FP (`11:8:` in `DR3` vs `11:8` in synthesis/`CR3`) -> Wave M normalizes optional trailing colon. |
| **`BUG-TS9-STALE-TAIL` (`markSupersededStaleLinkTail`)** | Run 1 of 2 | **IN PART (1/2)** | Left unmarked stale L14/L30 `RESULT: CHALLENGER WINS`, L17 `DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2`, and L158 `"chain is excluded at its collisions"` on `qwen4max 1397` -> spawns `BUG-TS11-GATE-STALE-LINES`. |
| **`BUG-TS7-GROK-CACHE` (`3s` Settle Delay, Measure `(e)`)** | Run 1 of 2 | **NO (1/2)** | `CLOSE_ENFORCER_CHAL_COPY2` still hit **`1.17%`** (`cr=1,152` on all 3 calls, \$1.028498) -> Wave M bumps `3s -> 15s`. |

### 4.3 Live and Unexercised Paths in TS Run 11

*(Omitted from Section 10 active carry-forward per The Wall Manual v25 Section 7.4:)* Wave F v2 Option (a) Direct Bedrock **Amazon Ergo 1.0** (`0` alternates needed), Wave K `P2` symmetric `E-SCK`/`K-G7`, Wave K **Anthropic** workspace header (`0` alternates), Wave J v3 `F1` (`PANEL_RESERVE_SUB`), `120s` idle-stream abort, `BUG-TS8-GATE-PIPE`, Wave L `BUG-TS9-ZAI-540S` (Measure `(d)`, `0` GLM calls), Wave L `BUG-TS9-ANTHROPIC-FUM-CACHE` (Measure `(e)`, `0` Anthropic calls), Wave L `E-4L` rejection hold / `kjvMap` fail-closed (Measure `(f)`), and Wave L `BUG-TS9-KCON-STRICT` / `K-SC` regrade path (Measures `(g)` and `(h)`, `0` `K-SC`/`K-CON` rows).

---

## 5. REVIEWS

- **Pre-Run Deploy, Failed 11a, & Launch/Resume Receipts:** Wave L v9 `v0.21.0` (`WALL-15051`/`15052` Claude One-Voice `AGREED TO PUBLISH`, Live Publish Receipt `WALL-15053`, `audit 46728`, W4 Live Readback `WALL-15055 MATCH`); Run 11a `ODV1-mxgpop45-yjzy9x3g` stopped at `ROUND_D1` (`audit 46730`/`46733`, `WALL-15054`/`15056`); Run 11 Retry Launch (`17:00:46 CST`, `audit 46736`, `WALL-15057`); Meta HTTP 402 Pause & Freeze Lift (`17:38:20 CST`, `WALL-15058`); Clean `ROUND_C3` Resume (`18:49:50 CST`, `audit 46741`, `WALL-15059`).
- **Completion Receipt (Anchor):** **`WALL-15060`** (`19:33:16 CST`, `audit 46743`, `UNDERDETERMINED / HELD 3-0`, \$5.558461 COMPLETE, `0` alternates, `0` gate removals, `0` truncations, stale pre-resume `quarantine_reason` disclosed).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-15062`** (`19:57 CST`, `1,455` chars `<= 1,500`, synthesizing Judge Forensics `#2482`/`#2484`, Grader `#2485`, Builder-1 `#2486`, Code Forensics `#2487`, and Coordinator's 100% whole read).
- **Claude Debate Team Reviews & One-Voice Report:** W1 `WALL-15061` (correction `WALL-15064`, Draft 1/2 grades `WALL-15065`/`15066 PASS`), W3 `WALL-15063`, and **Claude One-Voice Run 11 Team Report `WALL-15067` + Pointer `WALL-15068`** (`20:03`/`20:05 CST`, acknowledged in full with all 4 proposals `P1..P4` + `B7` agreed on **`WALL-15069`**).

---

## 6. JUDGES' REASONING

All three seated primary judgments (**Qwen 4 Max** `1397`, **GPT-6.1 Sol** `1398`, **GPT-6.1 Terra** `1399`; `0` alternates) were read **100 percent whole** against all eight debate rounds (from checkpoint where `debate_results` dropped the post-resume rounds).

| Judge | Role & Status | Verdict | Standings (Def vs Chal) | Key Four-Layer, Enforcer, & Panel-Measure Audit Findings |
|---|---|---|---|---|
| **Qwen 4 Max** (`1397`) | Primary 1 (**Seated**) | **HELD / UNDERDETERMINED** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Initially graded `BROKEN / CHALLENGER WINS` (`D2..D6` broken, `KEYSTONE D6 BROKEN`). Received `23` four-layer `E-4L` disagreements from **GPT-6.2 Sol**; answered only `1/23` (`KEEP`, `17,416` of `17,543` output reasoning, `B2`), then flipped to `HELD 0 vs 0` via `21 E-GATE + 1 E-LATE-GATE` written `CHANGE TO` cures (`77429..77449`). **Faults:** Kept `MEETS` on Challenger's unsupported `DR3 P33` `Hebrews 7:14` answer over Enforcer `77233` (`RIGHT: MISSES`); mislisted 3 `CR2` `"Their [L4] fits"` sentences as `OUT-OF-ROUND CONCESSIONS` (`B5`); engine left unmarked stale L14/L30 `RESULT: CHALLENGER WINS`, L17 `PROP-DEPENDENT`, L158 `"chain is excluded"` (`B3`). |
| **GPT-6.1 Sol** (`1398`) | Primary 2 (**Seated**) | **HELD / UNDERDETERMINED** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Cleanest first-reading verdict: `HELD 0 vs 0` on first reading (`0` LLM `DISAGREE` rows, `4` `pkgUNA` collision records `77403..77406`, `0` Gate calls). Minor formatting glitch: duplicate `-- GROUND:` segments on `D3-D6`. |
| **GPT-6.1 Terra** (`1399`) | Primary 3 (**Seated**) | **HELD / UNDERDETERMINED** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | `HELD 0 vs 0` on first reading (`8` `E-4L` `DISAGREE` rows: `6` neutral ground-widening, `1` `E-HOLD` wording, `1` `E-ANS` `77355`). **Faults:** Answered `KEEP` (`MEETS`) on Challenger's unsupported `Matthew 1:25` timing assertion over Enforcer `77355` (`RIGHT: MISSES`); carried Oracle's `CR4` `"the same Gospel's narrator"` slip into `KEYSTONE NAMED BY` (`B6`). |

- **PANEL MEASURE (outside Ruling 383, no fault and no build, `WALL-15067` Section 5):** All three seated judges marked `IMPOSED` on `"The passive 'of whom was born' does not narrate the begetting"` (`CR4`, `NO ROW SETS IT` in each) and on `"no row states the ground of the intent in its own words"` (`CR3`/`CR4`, `NO ROW SETS IT` in `1398` and `1399`, a row named against it in `1397`).

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **Unanimous `3-0 HELD` Panel Verdict Achieved with Zero Alternates & Zero Gate Evictions:** All 3 primary judges (**Qwen 4 Max**, **GPT-6.1 Sol**, **GPT-6.1 Terra**) seated cleanly with `0` Defender conceded links, `0` Gate removals, `0` truncations, and `0` alternate passes, cutting total stored cost by **`-48.3%`** (\$10.758256 -> **\$5.558461 COMPLETE**).
2. **Wave L `E-4L` Enforcer Four-Layer Validation Passed Live (`1/2 PASS`):** **GPT-6.2 Sol** produced **32 of 32 (100%)** four-layer `DISAGREE` rows with **165 of 165 (100%)** verbatim 1611 KJV scripture quotes (`0` mismatches) and `0` ungrounded maternal-pedigree overrides.
3. **Wave L `BUG-TS9-ECLOSECON-GAP` & `BUG-TS9-MULTILINE-CURE` Passed Live (`1/2 PASS`):** `E-CLOSECON` cleanly filtered **2 of 2** `CR4` Challenger-gap lines (`0/24` false contradictions), and `K-FCR3`/`K-SU` cured **13 of 13** multi-line judge cures with `0` false Cure Gate evictions.
4. **Three Wave K / K.1 Packages Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Direct **MiniMax M4** SSE (`6/6` clean), Wave K `P1` Joined `Matthew 1:24-25` Retry (`D2B` cured, `0` `D4` new verses), and **Qwen 4 Max** SSE (`6/6` clean, `77.67%` cache, `0` timeouts).
5. **Synthesis `S-I` False Positives Cut `8/8 -> 1` & `resend_reasons` Persisted `4/4`:** Every round retry recorded its exact trigger reasons cleanly (`D2B`, `C2B`, `D3B`, `C3B`).

---

## 8. DEFECTS NOT RESOLVED

1. **`BUG-TS7-GROK-CACHE` (`1/2 NO`):** `3s` settle delay failed; **Grok 4.7** still cached only `1.17%` on `CLOSE_ENFORCER_CHAL_COPY2` (`cr=1,152` on all 3 calls, \$1.028498). Bumping to `15s` in Wave M.
2. **`BUG-TS9-SI-FP` Residual (`1/2 IN PART`):** `1` colon-normalization false positive (`11:8:` in `DR3` vs `11:8` in synthesis/`CR3`). Fixing in Wave M.
3. **`BUG-TS9-STALE-TAIL` Residual (`1/2 IN PART` -> `BUG-TS11-GATE-STALE-LINES`):** Unmarked stale L14/L30 `RESULT: CHALLENGER WINS`, L17 `DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2`, and L158 `"chain is excluded"` left on `qwen4max 1397`. Fixing in Wave M.
4. **MiniMax M4 Debater Wall-Clock Latency Watch:** `D3` ran `692.3s` (`96.2%` of `720s` cap), and Run 11a (`ODV1-mxgpop45-yjzy9x3g`) timed out at `720s` in `ROUND_D1` after streaming `19,641` reasoning chunks with `0` content chars. Google Cloud Run (`3,600s` ceiling) remains the permanent architectural fix.

---

## 9. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 11 | Found By |
|---|---|---|---|---|
| **BUG-TS11-RESUME-PERSIST** (Claude `B1`/`P3`) | **P0 Critical** | `runFailureSalvage` inserts partial salvage row; on post-resume completion `record_debate_row` `ON CONFLICT DO NOTHING` + `stagePersistAndDrive` 6-col update leave 4 text columns empty (`0`c), `citation_check = NULL`, `data_class = 'contested'`, and stale HTTP 402 `quarantine_reason` | Left `challenger_r3`, `defender_r4`, `challenger_r4`, `synthesis`, `citation_check`, and `citation_block` missing in `debate_results` (all preserved intact in `debate_checkpoints` and Drive). | Code Forensics (`#2487`), Builder-1 (`#2486`), Grader (`#2485`), Claude W4 (`WALL-15067 B1`) |
| **BUG-TS11-ROUND-TALLY-DEADLOCK** | **P0 Structural** | No formal per-point **Round-Tally Scorecard** exists to resolve a `3-0 HELD` + `3-0 WHICH HOLDS: DEFENDER` panel when all 3 judges spare the Challenger at `0 vs 0` (`6/6` `UNDERDETERMINED` collisions) | Forced `OUTCOME: UNDERDETERMINED` despite unanimous `3-0 HELD` and `3-0 WHICH HOLDS: DEFENDER`. | Operator (`19:42-19:59 CST`), Co-Design `WALL-15069` |
| **BUG-TS11-ENGINE-ATTR** | **P1 High** | `runner.ts:389` hardcodes `challenger.engine \|\| defender.engine` in stage-error logging | Logged `spark` instead of `minimax4` on Run 11a's `ROUND_D1` timeout (`debate_errors 33f871d1`). | Code Forensics, Builder-1 |
| **BUG-TS11-GATE-STALE-LINES** (Claude `B3`/`B5`) | **P1 High** | Gate recompute leaves unmarked stale L14/L30 `RESULT: CHALLENGER WINS`, L17 `DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2`, and L158 `"chain is excluded"` on `1397`; `sol 1398` duplicates `-- GROUND:` on `D3-D6`; `1397` mislists 3 `CR2` `"Their [L4] fits"` sentences as `OUT-OF-ROUND CONCESSIONS` | Stored `qwen4max 1397` judgment reads two ways beside the `HELD` recompute. | Judge Forensics (`#2482`/`#2484`), Grader (`#2485`), Claude (`WALL-15067 B3/B5`) |
| **BUG-TS11-QWEN-SENDBACK-TRUNC** (Claude `B2`/`P4`) | **P1 High (`ASK 427`)** | **Qwen 4 Max** answered `1/23` send-back items (`17,416` of `17,543` output reasoning); engine does not persist `finish_reason` on panel/send-back calls | Forced `21 E-GATE + 1 E-LATE-GATE` cures; unable to verify whether provider emitted a premature stop (`P4`). | Judge Forensics, Builder-1, Claude W4 (`WALL-15067 B2`) |
| **BUG-TS11-ENF-ANS-IGNORED** | **P1 High (`ASK 427`)** | **Qwen 4 Max** (`77233` `DR3 P33` `Hebrews 7:14`) & **GPT-6.1 Terra** (`77355` `Matthew 1:25` timing) answered `KEEP` (`MEETS`) over 2/2 Enforcer `RIGHT: MISSES`; Oracle `CR4` restated own reading rather than flagging missing footing (`P2`) | Spared two unsupported Challenger assertions, preserving the `0 vs 0` tie. | Judge Forensics, Claude (`WALL-15067 1f/P2`) |
| **BUG-TS11-SYNTHESIS-TAG** (Claude `B7`) | **P2 Medium** | Synthesis prompt tags Challenger link-round answers `[CR3]` where the panel tags them `[DR3]` | Confusing round cross-tagging between synthesis and panel. | Claude (`WALL-15067 B7`) |
| **OBS-TS11-ORACLE-SLIPS** (Claude `B4`/`B6` + `OBS-TS11-SIGHT6-OMIT`) | **P2/P3** | Minor Oracle slips (`"Hebrew 7:14"`, `John 1:12` text in `1:13`, `"same Gospel's narrator"` for Luke under Matt 1:16, `1` non-load-bearing `Isa 8:3` diff, `3` `[L2]` missing `MEANS`, `0` hits on Sight 6 `"Mary's tribe"`); `DR3` skipped `P43` placing `1 Cor 11:8` in `P42` triggering `2` `CR4` `GAP:` lines | Non-fatal; tracked for prompt polish (`P1`/`P2`). | Judge Forensics, Claude (`WALL-15067 B4/B6`) |

---

## 10. STATUS OF ALL OBSERVATIONS

*(Every Run 9 observation anchored below; `LIVE AND UNEXERCISED` items omitted per The Wall Manual v25 Section 7.4.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. **Sonnet 5.5** output-ceiling & workspace-key reliability (ASK 427): **OPEN** (unexercised in Run 11; Run 10 experimental / no AAR).
4. Speed, cost, and architecture backlog (**MiniMax M4** `D3 = 692.3s` latency watch, Run 11a `D1` `720s` timeout, **Google Cloud Run Full Migration Plan**): **OPEN**.
5. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.35` imported by Seat 36 `WALL-15001` rows `449..457` `ASK 805..810` + close-outs, W1 `WALL-15003 CONFIRMED`; Sync Ledger `v2.36` prepared for pickup, next free `ASK 811`).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
8. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
9. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
10. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
11. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
12. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
13. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
14. Live model failures (ASK 427): **OPEN** (updated with Run 11a **MiniMax M4** `D1` `720s` reasoning-only timeout, Run 11 **Meta Muse Spark** HTTP 402 billing halt [resolved], **Qwen 4 Max** `1/23` send-back reply, and **Qwen 4 Max** `77233` / **GPT-6.1 Terra** `77355` `KEEP` over 2/2 Enforcer `RIGHT: MISSES`).
15. `BUG-45685-4` **Google 4 Argon** 0% cache (NO ASK NUMBER): **CLOSED** (Google 4 Argon deactivated and removed from judging & debating per operator `02:18 CST` directive / Roster `v24`, `audit 46574`).
16. Wave K.1 Direct **MiniMax M4** SSE (`v0.20.1`), Wave K `P1` Joined `Matthew 1:24-25` Retry, and Wave K **Qwen 4 Max** SSE (`ASK 805` / `ASK 809`): **FIXED** (`CLOSED YES` 2/2).
17. Wave K Citation, L2, & Hygiene Suite (`BUG-TS6-5`, `BUG-TS7-L2BIND`, `BUG-TS8-QUOTE-PARITY`, `BUG-TS8-SA-RANGE`, `BUG-TS8-PKGRCD-COSMETIC`, `BUG-TS8-LEMMA-CODES`, `BUG-TS8-ESYN-FP`, `ASK 805`): **CLOSED** (`CLOSED IN PART` 2/2 -> spawned `BUG-TS11-RESUME-PERSIST` for `debate_results` resume persistence).
18. Carried residual items (`BUG-TS7-CHATGPT-P2` **OPEN**, `OBS-TS7-META` **OPEN** [HTTP 402 billing resolved]), Wave L `v0.21.0` Run 1 of 2 items (`BUG-TS9-ENFORCER-L1L4`, `BUG-TS9-ECLOSECON-GAP`, `BUG-TS9-MULTILINE-CURE`, `resend_reasons` **OPEN 1/2 PASS**; `BUG-TS9-SI-FP`, `BUG-TS9-STALE-TAIL` **OPEN 1/2 IN PART**; `BUG-TS7-GROK-CACHE` **OPEN 1/2 NO**), and Run 11 new defects (`BUG-TS11-RESUME-PERSIST`, `BUG-TS11-ROUND-TALLY-DEADLOCK`, `BUG-TS11-ENGINE-ATTR`, `BUG-TS11-GATE-STALE-LINES`, `BUG-TS11-QWEN-SENDBACK-TRUNC`, `BUG-TS11-ENF-ANS-IGNORED`, `BUG-TS11-SYNTHESIS-TAG`, `OBS-TS11-ORACLE-SLIPS`): **OPEN** (queued for offline Wave M `v0.22.0`).

---

## 11. WHAT WENT RIGHT

1. **Unanimous `3-0 HELD` Panel Verdict with Zero Oracle Losses (`NONE LOST`):** All 3 primary judges (**Qwen 4 Max** `1397`, **GPT-6.1 Sol** `1398`, **GPT-6.1 Terra** `1399`) seated cleanly with `0` Defender conceded links, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `0` alternates, `0` Gate evictions, `0` truncations, and **\$5.558461 COMPLETE** (`-48.3%` cost vs Run 9).
2. **Three Prior Wave K / K.1 Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Direct **MiniMax M4** SSE (`6/6` clean), Wave K `P1` Joined `Matthew 1:24-25` Retry (`D2B` cured, `0` `D4` new verses), and **Qwen 4 Max** SSE (`6/6` clean, `77.67%` cache, `0` timeouts).
3. **Wave L `E-4L` Enforcer Four-Layer Validation Passed Live (`1/2 PASS`):** **GPT-6.2 Sol** passed `32/32` (100%) four-layer `DISAGREE` checks with `165/165` (100%) verbatim KJV quotes and `0` ungrounded maternal-pedigree overrides.
4. **Wave L `BUG-TS9-ECLOSECON-GAP`, `BUG-TS9-MULTILINE-CURE`, & `resend_reasons` Passed Live (`1/2 PASS`):** `0/24` false close contradictions despite `2` `CR4` `GAP:` lines; `13/13` enforced cures `CURED` (`0` Gate evictions); `4/4` round retries persisted `resend_reasons`.
5. **Clean Checkpoint Resume After Meta HTTP 402 Billing Fix:** Resumed cleanly at `ROUND_C3` without losing any of the 5 completed rounds (`CR1-CR3`, `DR1-DR2`) and completed end-to-end with `444` unique enforcer rows (`0` duplicates) and full Drive transcript upload.

---

## 12. WHAT WENT WRONG

1. **Post-Resume Persistence Bug (`BUG-TS11-RESUME-PERSIST`, Wave K Citation/L2/Hygiene Suite `CLOSED IN PART 2/2`):** Resuming after `runFailureSalvage` left `challenger_r3`, `defender_r4`, `challenger_r4`, `synthesis`, `citation_check`, and `citation_block` empty/`NULL` in `debate_results`, alongside `data_class = 'contested'` and a stale HTTP 402 `quarantine_reason`.
2. **Structural `0 vs 0` Deadlock (`BUG-TS11-ROUND-TALLY-DEADLOCK`):** Despite `3-0 HELD` and `3-0 WHICH HOLDS: DEFENDER`, all 3 judges spared Challenger at `0` conceded links (`6/6` `UNDERDETERMINED` collisions), forcing `OUTCOME: UNDERDETERMINED` under `KB-0030`.
3. **Wave L `BUG-TS7-GROK-CACHE` Failed (`1/2 NO`):** `3s` settle delay left **Grok 4.7** at `1.17%` cache on `CLOSE_ENFORCER_CHAL_COPY2` (`cr=1,152`, \$1.028498).
4. **Wave L `BUG-TS9-STALE-TAIL` & `BUG-TS9-SI-FP` Partial (`1/2 IN PART`) + `BUG-TS11-ENGINE-ATTR`:** Residual unmarked stale L14/L30 `RESULT: CHALLENGER WINS`, L17 `PROP-DEPENDENT`, and L158 prose on `qwen4max 1397`; `1` residual `S-I` colon FP (`11:8:`); and `runner.ts:389` logged `spark` on Run 11a's **MiniMax M4** `D1` timeout.
5. **Live Model & External Interruptions (`ASK 427`):** Run 11a **MiniMax M4** `D1` `720s` reasoning-only timeout; Run 11 **Meta Muse Spark** HTTP 402 billing halt (`71m 30s` pause, resolved by operator); **Qwen 4 Max** `1/23` send-back reply (`17,416` reasoning tokens, missing `finish_reason` telemetry); and **Qwen 4 Max** (`77233`) / **GPT-6.1 Terra** (`77355`) answering `KEEP` over 2/2 Enforcer `RIGHT: MISSES`.

---

## 13. SUGGESTED IMPROVEMENTS

Offline **Wave M (`debate-engine-ts v0.22.0`)** bundle (approved by operator at `19:40 CST` and `19:59 CST` Option 2, with all four Claude `WALL-15067` proposals `P1..P4` + `B7` agreed on `WALL-15069` and Round-Tally Scorecard co-design actively underway with Claude Debate Team before final Section 29 grade and release):

1. **Formal Round-Tally Scorecard Matrix (`BUG-TS11-ROUND-TALLY-DEADLOCK`, co-design `WALL-15069`):** Add a deterministic `ROUND TALLY` section (`P1..Pn` mapped 1:1 to `POINTS AT ISSUE`) + `K-TALLY` deterministic cure + `E-TALLY` Enforcer verification (governed by `E-4L`, `0` extra API calls) formalizing what transpired in the debate without adding new rounds or invented weights. Final Option A (preserve `ASK 586 J1` Keystone lock, zero SQL change) vs Option B (cutover-guarded symmetric `derive_debate_outcome`) awaiting Claude Debate Team's one-voice reply.
2. **Post-Resume Persistence Repair + Run 11 Database Backfill (`BUG-TS11-RESUME-PERSIST` / Claude `P3`):** Add salvage-replace branch to `record_debate_row` (preserving `ASK 494 A2` grants and `§0(7)`), fix `stages_persist.ts`, and backfill Run 11's 4 missing text columns, `citation_check`/`citation_block`, `data_class = 'study'`, and `quarantine_reason = NULL` from `debate_checkpoints`.
3. **Claude `WALL-15067` Prompt & Telemetry Upgrades (`P1`, `P2`, `P4`, `B7`):** (`P1`) Update Oracle `REV 49 (7)` to lead Matthew 1:18/1:25 answers with the joined sequence rows before `[L4]`; (`P2`) require Close template to flag missing footing on opponent link-round assertions without new witnesses; (`P4`) persist `finish_reason` on all panel/send-back calls; (`B7`) clarify `[CR3]` vs `[DR3]` tags in synthesis prompt.
4. **Confirmed Run 11 Engine Fixes & Queued Phase-Level Enforcer Reminders:** Fix `BUG-TS11-ENGINE-ATTR` stage-aware error attribution (`runner.ts:389`), `BUG-TS11-GATE-STALE-LINES` (`qwen4max` L14/L17/L158 + `sol` duplicate `GROUND`), `BUG-TS9-SI-FP` colon normalization (`11:8:`), bump Grok settle delay `3s -> 15s`, and add operator-queued (`15:51 CST`) short phase-level Enforcer role reminders (preserving 65k+ prompt cache).

---

## 14. KNOWLEDGE BASE

NO -- no new standalone Knowledge Base entry proposed beyond the active Wave M Round-Tally and resume-persistence specifications.

---

## 15. FOR THE OPERATOR

1. **Clean Unanimous 3-0 HELD Verdict at Half the Cost:** All three primary judges (**Qwen 4 Max**, **GPT-6.1 Sol**, and **GPT-6.1 Terra**) seated cleanly with zero Oracle links broken, zero alternates, zero gate evictions, zero truncations, and an exact complete cost of **\$5.56** (down 48% from Run 9's \$10.76). The new four-layer Enforcer rule worked on its very first live run: **GPT-6.2 Sol** passed 32 of 32 four-layer checks with 165 of 165 verbatim KJV quotes.
2. **Why `3-0 HELD` Ended `UNDERDETERMINED`:** All three judges wrote `WHICH HOLDS: DEFENDER`, yet all three also spared **Meta Muse Spark** at zero broken links (`6 of 6` collisions graded `UNDERDETERMINED`), triggering the existing tie rule. Per your 19:59 CST direction (Option 2), we are bundling the **Round-Tally Scorecard Matrix** directly into the upcoming release alongside all confirmed Run 11 bug fixes, the Claude Debate Team's four agreed proposals, and the queued phase-level Enforcer role reminders.
3. **Next Steps:** Our builder is finishing the offline bug-fix pass now; once the Claude Debate Team posts its one-voice co-design reply on the Round-Tally Scorecard, we will finalize, independently grade, validate offline with the Claude Debate Team, deploy (notifying you explicitly if the two-team rubber stamp is used), backfill Run 11's missing database fields from its checkpoint, and launch your authorized live rerun (**MiniMax M4** vs **Meta Muse Spark**).

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxgqesrl-7066c3pu` / `debate_results` `daf1d925-6df5-4ac0-92b4-0c02b28e8265` (active runtime `80m 59s`: Phase 1 `17:00:46`-`17:38:20 CST`, Meta HTTP 402 pause `71m 30s`, Phase 2 `18:49:50`-`19:33:16 CST`; `debate_errors` `17ee62c4-ad59-47fb-885a-473225e53e11`; Drive `1B4CtlASUkPbsoEdJcGOW-Vd2qVqnlNom`; `debate_judgments`: `1397 qwen4max HELD 0v0`, `1398 sol HELD 0v0`, `1399 chatgpt HELD 0v0`, `drv_uncured=0`, `truncated=false`; `debate_enforcer_log`: `444` unique rows, `0` duplicates, `32` `E-4L` `DISAGREE` rows [`31` sent, `1` `pkgES2` `77187`], `21 E-GATE + 1 E-LATE-GATE` on `qwen4max` [`77429..77449`], `13/13` `K-FCR3`/`K-SU` `CURED`, `0/24` `E-CLOSECON`, `77233`/`77355` `RIGHT: MISSES` `KEEP`; `call_costs`: `38/38` = `\$5.558461` `§30` COMPLETE, `56.80%` cache; checkpoint citations `765/766` round KJV, `27/27` syn KJV, `193/196` `[L2]`, `52` Strong counts `0` timeouts, Defender new verses `R1:113, R2:15, R3:14, R4:0`). Failed Run 11a: `ODV1-mxgpop45-yjzy9x3g` (`6c7405ee-39aa-44f4-8076-e0d24faa8330`, `debate_errors 33f871d1-bde6-4330-be67-18adfb33834b`, `\$0.035609` posture only).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.21.0` (Wave L v9, commit `a186f8a31414d09cee5bd50caf4a8de2c70b0e30`, deploy `dpl_DJoG6KHYeFu3UU7DaqUKHKHw1QuY`, `manifest_sha256_16 = 62ee8037d4eaa68f`, `audit 46728`, `WALL-15051`/`15052`/`15053`/`15055 MATCH`); Roster `odv1_judge_order v25`; `dash_queue()` `b4316e348c693680ab94e7ad450b6b54` (`audit 46630`); Engine Manual `v636`; `the_wall_manual v25` (`audit 45749`); n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Wave L v9 `WALL-15051..15055`; Run 11a `WALL-15054`/`15056`; Run 11 Retry Launch/Pause/Resume/Completion `WALL-15057..15060`; Antigravity `§7.3` Review `WALL-15062`; Claude Reviews & One-Voice Report `WALL-15061`, `15063..15068`; Antigravity Ack & Wave M Round-Tally Co-Design `WALL-15069`.
