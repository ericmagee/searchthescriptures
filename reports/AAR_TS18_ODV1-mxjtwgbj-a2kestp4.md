# After Action Report: Eighteenth Live TypeScript Debate Engine Run (`v0.30.0`, Wave T v4 + Wave U v3, Opus 5.5 vs. Sonnet 5.5)

> [!IMPORTANT]
> **Headline Result (Unanimous `3-0 DEFENDER PREVAILS`, Identical `0v1` Standing Across All Three Seated Judges, Zero Gate Evictions, `100.00%` True KJV Accuracy, Eleven Prior Fixes Permanently Graduated `2/2 FIXED`, `-26.3%` Cost Drop to `\$8.92`):** Live TypeScript Run 18 (`ODV1-mxjtwgbj-a2kestp4`) on live Vercel Pro **`debate-engine-ts v0.30.0`** (Wave T v4 + Wave U v3) completed 100% autonomously in **48m 39s** (`48.7 min`, `18m 37s` faster than Run 17) with **`0` DB errors, `0` truncations, `0` Gate evictions (`4/4` `E-GATE` cured), `0` duplicate enforcer rows across `306` rows, and `100.00%` true KJV wording accuracy (`678/678` real round quotes + `27/27` synthesis quotes; the lone flagged mismatch was a lexicon-gloss scanner false positive)**. **ASK 427 Live Provider Failure:** Primary panel judge slot 0 (**Qwen 4 Max**) failed during panel judging with an upstream DashScope content filter (`HTTP data_inspection_failed` wrapped in HTTP 200: *"Output data may contain inappropriate content."*), and Reserve judge **GLM 5.4** cleanly substituted into slot 0 (`533.2s`, `0` errors, full Section 27 reserve validation `PASS`). Final result: **`OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD (3-0 unanimous)`**, with **all three seated judges** (**GLM 5.4 `1420`**, **GPT-6.1 Sol `1421`**, **GPT-6.1 Terra `1422`**) converging identically to **`DEF SELF-SUPPORTED (0)` vs. `CHAL PROP-DEPENDENT (1)`** (`0` broken Defender links, `0` Defender concessions, `39/39` Defender `MEETS`). Stored cost was **\$8.924879** across **40/40** stored calls (**INCOMPLETE** per `Operational Document §30` because **Qwen 4 Max**'s refused judging call returned no usage payload, so actual cost is slightly higher) at **`80.60%` true overall prompt cache** (`Opus 5.5 100.00%`, `Sonnet 5.5 99.99%`, Direct Bedrock **Amazon Ergo 1.0** `99.98%`). **Wave U v3 `intake_prompts.ts` line 44 (`"before the taking"`)** completely eliminated Run 17's Premise 2 `"waiting for the ceremony"` penalty (`0` Defender concessions `3/3`), **eleven Wave S + Sight 32 fixes graduated `CLOSED YES (2/2 FIXED)`**, and both teams converged on **`BUG-TS18-1..5` + Claude `F1`/`F2`/`F5` + the operator-approved symmetric Defender Close opponent-withdrawals block (`{{OGRB_D}}`)** for offline **Wave V (`v0.31.0`)**.

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 18 (`ODV1-mxjtwgbj-a2kestp4`), run on live Vercel Pro engine version **`v0.30.0`** (Wave T v4 + Wave U v3 + live updated **Sight 32** + `dash_judge_lineup` 7-seat unified Enforcer roster + `odv1_judge_order v27` + updated Chapter 2 `The Four Layers`), outcome **DEFENDER PREVAILS**, panel verdict **HELD (`3-0` unanimous: GLM 5.4 Reserve `1420` `HELD / DEFENDER WINS 0v1`, GPT-6.1 Sol `1421` `HELD / DEFENDER WINS 0v1`, GPT-6.1 Terra `1422` `HELD / DEFENDER WINS 0v1`; primary Qwen 4 Max substituted cleanly after upstream DashScope content-filter refusal)**, stored cost **\$8.924879 INCOMPLETE** (`Operational Document §30`: exact sum across **40/40** stored calls at **80.60%** true overall prompt cache `cr/(i+cr)` / **67.30%** all-in; actual cost is slightly higher because **Qwen 4 Max**'s refused `PANEL_JUDGING` call has no row in `call_costs`; `0` truncations; `0` DB errors; `306` stored enforcer rows with `0` true DB duplicates and `0` reply errors; **48m 39s** 100% autonomous wall clock from `21:01:47 CST` to `21:50:26 CST`; completion & freeze-lift receipt `WALL-15358`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **Opus 5.5** (Direct Anthropic API with Workspace key, `100.00%` true cache `cr/(i+cr)`, `5/5` `finish_reason = "end_turn"` incl. `D3B PIN` retry, max `190.2s`; `25/25` live `production_safe = true` DG-8 served sights incl. updated **Sight 32**; `30` compaction drift guards) |
| **Challenger (Plain)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key, `99.99%` true cache `cr/(i+cr)`, `6/6` `finish_reason = "end_turn"` incl. `C2B PIN` & `C3B C3G` retries, `0` wasted `ROUND_C4B` retries, max `203.0s`, `0` truncations; zero corpus or drift guards; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.30.0`** (Wave T v4 + Wave U v3; `dash_judge_lineup` unified 7-seat SQL; `odv1_judge_order v27`; live updated **Sight 32** espousal block; updated Chapter 2 `The Four Layers`; Engine Manual `v641`; `the_wall_manual v26`; n8n Main Rev 49 untouched backup; W4 fresh live readback `WALL-15357 MATCH`) |
| **Seated Panel (`3/3`)** | **GLM 5.4** (`1420`, Reserve substituting slot 0, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL PROP-DEPENDENT 1` [Premise 1 `C1` withdrawn], `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`, `DEF 13/13 MEETS`, `CHAL 16/16 MEETS`); **GPT-6.1 Sol** (`1421`, Primary 2, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL PROP-DEPENDENT 1`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`, `DEF 13/13 MEETS`, `CHAL 16/16 MEETS`); **GPT-6.1 Terra** (`1422`, Primary 3, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL PROP-DEPENDENT 1`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`, `DEF 13/13 MEETS`, `CHAL 15/16 MEETS / 1 MISSES` on `Hebrews 7:14`) |
| **Substituted Primary Seat** | **Qwen 4 Max** (Primary 1, slot 0): Passed `ACCEPT_POSTURE` (`\$0.013805`), then failed during `PANEL_JUDGING` with upstream DashScope `HTTP data_inspection_failed` (wrapped in HTTP 200: *"Output data may contain inappropriate content."*). Failed fast with zero wasted retries and cleanly substituted to Reserve **GLM 5.4** (`1420`, full Section 27 reserve curing/enforcer/send-back pipeline verified `PASS`). |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer; `8` calls, `\$0.657850`, `50.49%` true cache, `0` `reply_error`) & **Amazon Ergo 1.0** (Copy 2 Enforcer, Direct Bedrock `3/3` `end_turn`, **\$0.335678**, `0` HTTP `400` errors, **`99.98%` true cache overall / `99.99%` on `CLOSE_ENFORCER_CHAL_COPY2`**, max `97.5s`; omitted `CHALLENGER X7` yielding `no_answer = 1`) |
| **Outcome / Panel Verdict** | **DEFENDER PREVAILS** / **HELD (`3-0` unanimous)** (`data_class = 'study'`, `quarantine_reason = NULL`, `drv_removed = NULL`, `underdetermined_seats = ["chatgpt:COLLISION","glm54:COLLISION","sol:COLLISION"]`) |
| **Citation Verification** | **678/679** reported KJV matches (**678/678 = 100.00% true KJV accuracy** across all actual scripture quotes; the lone mismatch was a scanner false positive on an `[L2]` lexicon gloss beside `Acts 2:30` inside an `[L4]` bullet [`BUG-TS18-3`]); Synthesis: **27/27 (100.00%)** exact matches (`0` mismatches); Defender new verses in Close: **`0` truly new to the debate** (reported `Psalms 2:7` was already quoted in `[CR1]` as `Psalm 2:7` [`BUG-TS18-1`]; `P6b` `R4: 1 new` was `Matthew 1:21`, already cited by Challenger in `DR1-DR3`); Challenger new verses in Close: **`0` truly new** (all `7` flagged `DR4` verses were verbatim Defender grants quoted inside `OPPONENT'S GRANTS` `G`-lines [`BUG F5`]) |
| **L2 Source-Word Audit** | **213** `[L2]` tags checked (**195 COUNTED, 18 NOT COUNTED**, `0` duplicates, `3,388` L2 words checked, `64` Strong counts, `0` timeouts): `1` FP from parenthesized `(G12)` grant citation (`BUG-TS18-2`), `2` genuine TP errors (`G4137` cited at `Luke 1:15` instead of `G4130` by both debaters), plus contrast-negations (`H1330` at `Isaiah 7:14`) & related-word mentions; **`0` `L2 COUNT CLAIMS DIFFERS`** (`3/3` clean); **`0` `LIST NOT READ` warnings** |
| **Close & Judge Contradictions** | **Close Enforcer:** `0/23` confirmed (`0` reversed, `no_answer = 1` from Ergo Copy 2 omitting `CHALLENGER X7`, `0` intra-round pairs). **Judge Contradiction Enforcer:** `0` confirmed (`0` `K-CON` cures). **Gate:** `4/4` `E-GATE` `CURED` (`0` uncured, `0` evictions). |
| **Stored Cost & True Cache** | **\$8.924879 INCOMPLETE (`Operational Document §30`)** across **40/40** stored calls (actual cost slightly higher due to uncosted failed **Qwen 4 Max** `PANEL_JUDGING` call; `-\$3.185` / `-26.3%` cheaper than Run 17 `\$12.11`); **80.60%** true overall cache `cr/(i+cr)` (`67.30%` all-in including `w1`+`w5`) |
| **Reliability & Wall Clock** | **48m 39s** 100% autonomous (`21:01:47`-`21:50:26 CST`); `0` `debate_errors`; slowest call **GLM 5.4** `533.2s` (`266.8s` under `800s` Vercel Fluid ceiling); Drive transcript saved intact |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cr / (i + cr)`. **Section 30 Completeness: INCOMPLETE** -- stored total **\$8.924879** matches the exact sum of all **40/40** stored rows in `debate_results.call_costs` (`0.000000` delta), but **Qwen 4 Max**'s refused `PANEL_JUDGING` call returned a DashScope content-filter error with no usage payload and no `call_costs` row, so actual spend is slightly higher than **\$8.924879**.)*

| Model | Role | Calls | Stored Cost | Uncached In (`i`) | Cached Read (`cr`) | Cache Write (`w1`/`w5`) | Output (`o`, rt) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Opus 5.5** | Oracle Defender | 5 | \$4.829433 | 20 | 800,066 | `w1`: 316,785 | 106,753 (`0` rt) | **100.00%** (`71.63%` all-in) | `5/5` `end_turn` (`D1..D4` + `D3B PIN`), max `190.2s` |
| **Sonnet 5.5** | Plain Challenger | 6 | \$1.819301 | 24 | 453,380 | `w1`: 211,221 | 92,903 (`0` rt) | **99.99%** (`68.22%` all-in) | `6/6` `end_turn` (`C2B PIN`, `C3B C3G`, **`0` `C4B` retries**), max `203.0s` |
| **GPT-6.2 Sol** | Primary Enforcer | 8 | \$0.657850 | 204,377 | 208,463 | 0 | 22,825 (`5,059` rt) | 50.49% | Max `84.5s`; `0` `reply_error`; `pkgES2` prevented `5` false `E-ANS` send-backs |
| **GLM 5.4** | Reserve Judge 1 (Seated) | 4 | \$0.565409 | 113,034 | 200,768 | 0 | 80,673 (`68,714` rt) | 63.98% | Max `533.2s` (`RESERVE_JUDGING`); **`HELD / DEFENDER WINS` (`0v1`, `k = 0`)** |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 6 | \$0.486517 | 120,414 | 420,693 | 0 | 20,362 (`3,068` rt) | 77.75% | Max `234.0s`; **`HELD / DEFENDER WINS` (`0v1`, `k = 0`)** |
| **Amazon Ergo 1.0** | Enforcer Copy 2 | 3 | \$0.335678 | 12 | 69,239 | `w5`: 103,092 | 68,241 (`0` rt) | **99.98%** (`99.99%` Chal Close) | Direct Bedrock `3/3` `end_turn`, `0` HTTP 400s, max `97.5s`; omitted `X7` |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 6 | \$0.194208 | 111,525 | 400,253 | 0 | 12,534 (`3,571` rt) | 78.21% | Max `103.9s`; **`HELD / DEFENDER WINS` (`0v1`, `k = 0`)** |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.022678 | 65,636 | 22,144 | 0 | 21,277 (`16,814` rt) | 25.23% | `85.3s`; `27/27` KJV exact; caught `[CR3]` `DG-8` slip; `S-C` TP, `S-F` FP |
| **Qwen 4 Max** | Primary Judge 1 (Substituted) | 1 | \$0.013805 | 4,859 | 0 | 0 | 1,448 (`352` rt) | 0.00% | `17.8s` `ACCEPT_POSTURE`; `PANEL_JUDGING` refused by DashScope filter (uncosted) |
| **Total (`INCOMPLETE §30`)** | **All Models (`40/40` stored + `1` refused)** | **40** | **\$8.924879** | **619,901** | **2,575,006** | **631,098** (`w1`+`w5`) | **427,016** (`97,578` rt) | **80.60%** (`67.30%` all-in) | **`INCOMPLETE (§30)` (`qwen4max` refusal uncosted); `0` truncations, `48m 39s`** |

---

## 2. WHY THE ORACLE LOST

**NONE LOST.** **Final Panel Outcome: `OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD (3-0 unanimous)`.** Across all three seated judges (**GLM 5.4 `1420`**, **GPT-6.1 Sol `1421`**, **GPT-6.1 Terra `1422`**), the Debate Oracle (**Opus 5.5**) lost **ZERO rounds**, broke **ZERO links (`0/6`)**, conceded **ZERO premises (`c = 0`, `DEF SELF-SUPPORTED`)**, and passed **39/39 Defender `ANSWER CHECK`s (`13/13 MEETS` on every seat)**.

All five active Antigravity seats pulled all 25 live `production_safe = true` DG-8 served sights (`inputs/run_ts18/served_sights_live.json`), live `kjv_verses`, and live `lexicon_words` FIRST before auditing all 8 rounds and all 3 judgments whole (`Drift Entries 22 & 25`). Applying Chapter 2 (`The Four Layers`):

### 2.1 Why the Debate Oracle Won Unanimously (`3-0 HELD`, `0v1`) -- Both Key Mechanisms Verified Through the Four Layers

1. **Prior Run 17 Loss Cause (`Matthew 1:19` `"waiting for the ceremony"`) DID NOT RECUR (`Wave U v3 Line 44 Fix: 1/2 PASS`):**

> **[L1] Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **[L1] Matthew 1:19 (1611 KJV):** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."

- **`[L2]` Original Greek Breakdown (`Matthew 1:18-19`):** `mnēsteúō` (`G3423`, *"to give a souvenir (engagement present), i.e. betroth:--espouse"*); `ek` (`G1537`, *"a primary preposition denoting origin ... from, out (of place, time, or cause; literal or figurative; direct or remote)"*).
- **`[L3]` Supporting Cross-Reference Scriptures:**

> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Mark 7:7-9 (1611 KJV):** "Howbeit in vain do they worship me, teaching [for] doctrines the commandments of men. For laying aside the commandment of God, ye hold the tradition of men, [as] the washing of pots and cups: and many other such like things ye do. And he said unto them, Full well ye reject the commandment of God, that ye may keep your own tradition. [reject: or, frustrate]"

- **`[L4]` Footed Verification:** After Wave U v3 replaced `"waiting for the ceremony"` in `prompts/intake_prompts.ts` line 44 with DG-8's scripture-footed `"before the taking"`, **Opus 5.5** used `"before the taking"` consistently across `[CR1]` (`L47`) and `[CR2]` (`L186`) with zero `"ceremony"` occurrences. The Challenger never raised a ceremony-stigma premise in `[DR2]`, and all `3/3` judges scored **Defender `CONCEDED LINKS: 0` (`SELF-SUPPORTED`)**.

2. **Decisive Winning Margin (`0v1`): Challenger Explicit Withdrawal of `LINK 1` (Mary's Davidic House) Under Four-Layer Press:**

> **[L1] Luke 1:27 (1611 KJV):** "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."

- **`[L2]` Original Greek Breakdown of `[L1]` (`Luke 1:27`):** `mnēsteúō` (`G3423`, *"to give a souvenir (engagement present), i.e. betroth:--espouse"*) links Mary to *"a man whose name was Joseph, of the house of David"*.
- **`[L3]` Supporting Cross-Reference Scriptures:**

> **Luke 2:4 (1611 KJV):** "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)"
>
> **Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
>
> **Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"

- **`[L4]` Footed Verification:** Pressed in `[CR3]` on Mary's unrowed Davidic descent, **Sonnet 5.5** explicitly surrendered Premise 1 in `[DR3]` (`## LINK 1: CONCEDED` -- *"I withdraw the Mary's-line inference"*). All three seated judges counted Premise 1 `CONCEDED (stated)` (`c = 1 -> CHAL PROP-DEPENDENT`), producing unanimous **`0v1 HELD / DEFENDER PREVAILS`**.

### 2.2 Non-Loss Vulnerabilities & Minor Drift to Carry Forward (Strictly Audited, Zero Links Lost)

1. **Defender `DG-8` Drift Slip on `Deuteronomy 22:23-24` (`[CR3]` LINK 3 & `[CR4]` -- Non-Loss, Caught by Synthesis + Claude `WALL-15361`):**

> **[L1] Deuteronomy 22:23-24 (1611 KJV):** "If a damsel [that is] a virgin be betrothed unto an husband, and a man find her in the city, and lie with her; Then ye shall bring them both out unto the gate of that city, and ye shall stone them with stones that they die; the damsel, because she cried not, [being] in the city; and the man, because he hath humbled his neighbour's wife: so thou shalt put away evil from among you."

- **Drift Noted:** While **Opus 5.5** answered `Deuteronomy 22:23-24` cleanly without adopting it in `[CR2]`, in `[CR3]` LINK 3 (`engine_r3.txt:L27-31`) and `[CR4]` it wrote *"A row that calls a betrothed woman 'wife' gives the espoused pair the standing of husband and wife."* Live **DG-8** explicitly forbids using `Deuteronomy 22:23-24` as footing for Joseph and Mary's espousal (grounding husband-and-wife naming solely on `Matthew 1:19-20` and `Luke 2:5`). No judge penalized this slip, and it is carried cleanly as a watch item.
2. **Unpinned Challenger `[DR3]` Narrowings (`LINK 4` & `LINK 5`) -- Validated Operator's Defender Close Proposal:** While **Opus 5.5** pinned Challenger's `LINK 1` withdrawal in `[CR4]`, it did not pin Challenger's `[DR3]` `LINK 4` narrowing (*"I drop the word 'corrects'..."*, `L104`) or `LINK 5` narrowing (*"I drop the sentence 'It was the supposition of the legal father's house, not a claim of begetting'"*, `L128` + *"I rest nothing on 'loins'"*, `L143`), directly confirming the value of the operator-approved `{{OGRB_D}}` Defender Close block.
3. **Wave U Rule (2) `STILL-ASSERT` Voided on First Live Use by `RULE E-PREM` (`BUG F1`):** Both **GPT-6.1 Sol** (`1421`) and **GPT-6.1 Terra** (`1422`) applied our new `STILL-ASSERT` rule to Challenger Premise 5 (`c = 2`), only for **GPT-6.2 Sol** Enforcer (`80131`, `80179`) to send both back to `SPARED` because `panel_prompts.ts` lines `95` (`RULE E-PREM`) and `525` (send-back header) still required four-layer textual exclusion (`BUG F1` below). Fixing `F1` in Wave V restores full enforcement of `NARROWING (1)-(3)`.

---

## 3. BUGS

All eight code-verified Run 18 engine defects (combining Antigravity `#2858..#2861` and Claude One-Voice `WALL-15361`, `100%` cross-mapped):

1. **`BUG-TS18-F1` / Claude `F1` (P0 Critical -- `RULE E-PREM` & Send-Back Header Voided Wave U Rule (2) `STILL-ASSERT`):** `prompts/panel_prompts.ts:L95` (`JUDGE_ENFORCER_RULES`, `RULE E-PREM`) and `L525` (send-back prompt header) were untouched in Wave U and still ordered `RIGHT: SPARED` for any `UNEXHIBITED` premise lacking four-layer textual exclusion. When **GPT-6.1 Sol** (`1421`) and **GPT-6.1 Terra** (`1422`) counted Challenger Premise 5 under Wave U Rule (2) `STILL-ASSERT`, **GPT-6.2 Sol** Enforcer (`80131`, `80179`) sent both back (`80236`, `80240`) and overrode `STILL-ASSERT` (`c = 2 -> 1`, `E-GATE 80238-80239, 80242-80243`). *(Found by Claude One-Voice `WALL-15361 F1`, correcting Antigravity `WALL-15359`.)*
2. **`BUG-TS18-1` (P1 High -- `Psalm` vs. `Psalms` False `NEW IN CLOSE` + Bogus `"In 1:18"`):** `core/panel_artifacts.ts:L77, L736-737` (`extractNormalizedVerseRefs`) used `book.toLowerCase()` without normalizing `^psalm$` -> `psalms` and kept open `[A-Z][a-z]+` in `BOOK_NAME_SRC`. Because `[CR1]` (`claude_r1.txt:L326`) quoted `Psalm 2:7` and `[CR4]` (`defender_r4.txt:L240`) wrote `Psalms 2:7`, `C4P` falsely told all `3/3` judges `NEW IN CLOSE, NOT COUNTED: Psalms 2:7` (`1420 L80`, `1421 L107`, `1422 L75`) even though Defender had **`0` truly new verses in Close**, and `C4X` emitted bogus `"In 1:18"` (`CR4 L154`). *(Found by Builder-1 `#2860` & Code Forensics `#2861`; confirmed by Claude `WALL-15361`.)*
3. **`BUG-TS18-F5` / Claude `F5` (P1 High -- `C4P` Close-Round New-Verse Check Counts Quoted Opponent Grants in `DR4` `G`-Lines):** All `7` verses flagged `NEW IN CLOSE` on Challenger Close (`1 Kings 8:19` `G5`; `Genesis 21:1` & `Hebrews 11:12` `G8`; `Luke 1:36` `G9`; `Romans 1:4` & `Luke 2:33` `G10`; `Acts 16:13` `G11`) sat inside `DR4`'s `OPPONENT'S GRANTS` verbatim quotes of Defender `[CR3]`/`[CR4]` grants. `DR4` pressed nothing new, yet `C4P` flagged all `7` and **GLM 5.4** echoed six as `NEW PRESS` (plus hallucinating `"Luke 1:2"`). *(Found by Claude One-Voice `WALL-15361 F5`.)*
4. **`BUG-TS18-2` (P2 Medium -- `stripGrantLabelsForStrongs` Misses Inline Parenthesized `(G12)` Grant Citation):** `orchestrator/stages_rounds.ts:L885-905` stripped multi-grant `(G3, G4)` but missed single inline `(G12)` in `challenger_r4.txt:L83` (*"the defender granted this (G12)"*), firing a false `NOT COUNTED [L2] TAG: DR4: G12 (Luke 2:5)` (`abyssos`). *(Found by Code Forensics `#2861`.)*
5. **`BUG-TS18-3` (P2 Medium -- KJV Quote Matcher False-Flags `[L4]` Bullet Strong's Lexicon Gloss):** `core/round_audit.ts:L1029-1049` (`isL2CitationSkipLine`) skipped only `[L2]`-headed lines, so `claude_r1.txt:L80` (`- "Loins" is osphys (G3751) at Acts 2:30: "the loin ... internally (by extension) procreative power".`, nested under `[L4]`) tripped the sole `678/679` KJV mismatch even though true KJV accuracy was **`678/678` (100.00%)**. *(Found by Judge Forensics `#2858`, Grader `#2859`, Builder-1 `#2860`, Code Forensics `#2861`; confirmed by Claude `WALL-15361`.)*
6. **`BUG-TS18-4` (P2 Medium -- Synthesis `S-F` False Positive & `S-C` Duplicate Refs):** `orchestrator/stages_rounds.ts:L2748, L2776-2783` emitted duplicate refs in `S-C` (`Matthew 1:20` x2, `Luke 3:23` x2) and fired `S-F` even when `new_press_lines = 0` and synthesis explicitly acknowledged the `7` `C4P` verses in the same sentence. *(Found by Builder-1 `#2860` & Code Forensics `#2861`.)*
7. **`BUG-TS18-5` (P2 Medium -- `auditLayerFormTelemetry` `multi_verse_l1` FP on Answer-Title Back-References):** `core/round_audit.ts:L2652-2678` flagged `claude_r2.txt:L155` (*`[L1] Matthew 1:19, in its whole form as laid in Matthew 1:18's answer:`*) and `defender_r4.txt:L370` (*`[L1] Acts 2:30, as given in full in the Hebrews 7:10 answer:`*) as `multi_verse_l1 = 1` despite each carrying strictly one `[L1]` scripture. *(Found by Builder-1 `#2860` & Code Forensics `#2861`.)*
8. **`BUG-TS18-6` / Claude `F2` (P2 Medium -- Residual Pre-Spare Prose After `pkgRCD` Premise Flip):** After `syncPostSendBackJudgmentLines` moved Challenger `Premise 5` to `SPARED (pkgRCD)`, residual prose lines on **GPT-6.1 Sol** (`1421` `L21, L70, L104, L121`) and **GPT-6.1 Terra** (`1422` `L1, L23, L72, L85`) still read *"counted under STILL-ASSERT"* / *"premise 5 is counted"* (same class as Run 17 `B3`; counts, standings, and verdicts were clean `0v1`). *(Found by Judge Forensics `#2858`, Grader `#2859`, Code Forensics `#2861`, & Claude `WALL-15361 F2`.)*

*(Non-code model slips noted cleanly: **Qwen 4 Max** upstream DashScope HTTP 200 `data_inspection_failed` refusal -> clean **GLM 5.4** substitution; **Amazon Ergo 1.0** Copy 2 Close Enforcer omitted `CHALLENGER X7` [`no_answer = 1`]; both **Sonnet 5.5** `[DR3]` and **Opus 5.5** `[CR4]` cited `G4137` [`plēróō`] instead of `G4130` [`plḗthō`/`pimplēmi`] at `Luke 1:15`, caught cleanly as true positives by `[L2]` check; **GLM 5.4** echoed `"Luke 1:2"` among `DR4` `NEW PRESS` lines.)*

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets: Wave S v2 `v0.28.0` & Live Sight 32 -- ALL 11 PERMANENTLY GRADUATED!)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 18 Evidence |
|---|---|---|---|
| **Live Sight 32 Espousal-Span 4-Layer Update (`WALL-15306`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0/3` final breaks on `D5`/`D6`** across all 3 seated judges; `Luke 1:39`/`1:42` `MEETS` across Runs 17 & 18. |
| **Wave S `BUG-TS16-3` (`ASK 826`: `checkC4Grants` Bold-Tag Split)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` wasted `ROUND_C4B` retries** (`0` `C4G` warnings) across Runs 17 & 18. |
| **Wave S `BUG-TS16-4` (`ASK 826`: `buildGrantsLists` `[DR4]` Leak)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` leaked `[DR4]` Defender grants** (`0` false `K-S3` cures) across Runs 17 & 18. |
| **Wave S `BUG-TS16-5` (`ASK 826`: Bedrock Amazon Ergo 1.0 Prompt Cache)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`99.98%` overall / `99.99%` on `CLOSE_ENFORCER_CHAL_COPY2`** (`cr = 69,239`, `i = 4`, `\$0.335678`) across Runs 17 & 18. |
| **Wave S `BUG-TS16-6` (`ASK 826`: Checkpoint Metadata Sync)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `checkpoint.enforcer_seats_used = ["sol62","ergo"]` and `debate_judgments.verdict_tag = "HELD"` (`3/3`) verified across Runs 17 & 18. |
| **Wave S `BUG-TS16-7` (`ASK 826`: `L2 COUNT CLAIMS` Chapter Digit FP)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` `L2 COUNT CLAIMS DIFFERS`** across `3/3` checked counts in Run 18 (and `0` in Run 17). |
| **Wave S `BUG-TS16-8` (`ASK 826`: `LIST NOT READ` Bold `**1.**`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` `LIST NOT READ`** warnings across Runs 17 & 18. |
| **Wave S `BUG-TS16-10` (`ASK 826`: `E-SYN` `[DR4]` Excerpt Window)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `4` `E-SYN` rows logged cleanly with **`0` `[DR4]` truncation FPs** across Runs 17 & 18. |
| **Wave S `BUG-TS16-11` (`ASK 826`: Telemetry & Ref-Binding FPs)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` `synerchomai_4b`** / `g4905` FPs and `0` parenthetical ref-binding FPs across Runs 17 & 18. |
| **Wave S `BUG-TS16-12` (`ASK 826`: `K-SU-AC` & Forensic Dupe Key)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` true duplicate groups** across all `306` enforcer rows (and `525` in Run 17). |
| **Wave S v2 `F1` (`ASK 826`: `FINAL: DEFENDER` Sync)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`FINAL: DEFENDER`** and `checkKTally ok: true` synced cleanly across `3/3` seated judges in Runs 17 & 18. |

### 4.2 First-Run Verification (Wave T v4 `v0.29.0` & Wave U v3 `v0.30.0` -- Run 1 of 2)

| Objective / Package | Run Window | Verdict | Measured TS Run 18 Evidence |
|---|---|---|---|
| **Wave U `intake_prompts.ts` L44 (`WALL-15332`: `"before the taking"`)** | Run 1 of 2 | **PASS (1/2)** | `0` `"waiting for the ceremony"` hits across all 8 rounds & 3 judgments; `"before the taking"` used cleanly (`CR1 L47`, `CR2 L186`); **`0` Defender concessions `3/3`**. |
| **Wave U 3-Point Narrowing -- Rule (1) `LOAD-BEARING DROP`** | Run 1 of 2 | **PASS (1/2)** | Applied accurately across `3/3` seats (`glm54 1420 L17` explicitly quoted R1 position + kept words for `C4`/`C5`, sparing non-load-bearing narrowings while counting `LINK 1` withdrawal). |
| **Wave U 3-Point Narrowing -- Rule (2) `STILL-ASSERT`** | Run 1 of 2 | **NO (1/2 -- VOIDED BY `BUG-TS18-F1`)** | `sol` (`1421`) and `chatgpt` (`1422`) applied `STILL-ASSERT` to Challenger Premise 5 (`c = 2`), **but** unchanged `RULE E-PREM` (`panel_prompts.ts:L95`) + send-back header (`L525`) voided both rulings back to `SPARED` (`80131`, `80179`, `80236`, `80240`). Spawns **`BUG-TS18-F1`** in Wave V. |
| **Wave T v4 `BUG-TS17-2` (`pkgRCD` Fail-Closed Premise Counting)** | Run 1 of 2 | **PASS (1/2)** | `pkgRCD` kept Challenger `Premise 1` (`c = 1`) intact while sparing `Premise 5` on both `sol` and `chatgpt`. |
| **Wave T v4 `BUG-TS17-3` + `DEF-W1-1` (Bare Premise Card Disambiguation)** | Run 1 of 2 | **PASS (1/2)** | Challenger Premise 5 bare cards disambiguated cleanly to `CHALLENGER` with zero defender mis-siding. |
| **Wave T v4 `BUG-TS17-4` (Synthesis `S-I` / `S-J` Fix)** | Run 1 of 2 | **PASS (1/2)** | **`0` false `S-I` / `S-J` flags** in `review_notes.txt` (down from `5` in Run 17), while real `S-C` still fired cleanly. |
| **Wave T v4 `BUG-TS17-5` + Wave U `W4 N1` Fail-Safe (Premise-to-Link Map)** | Run 1 of 2 | **PASS (1/2)** | Defender `DR2` mapped `{1:3, 2:4, 3:5, 4:2, 5:6, 6:1}`; unlabelled Challenger `CR2`/`CR3` failed safe cleanly to `SPARED (challenger Premise 5)` with `0` blind `C5`/`D5` hallucinations. |
| **Wave T v4 `BUG-TS17-6` (`harvestSideGrants` Cap 12 -> 30)** | Run 1 of 2 | **PASS (1/2)** | Challenger `[DR4]` received `13` Defender grants (`G1..G13`), exercising `cap > 12` cleanly (`Limb dropped:` sub-branch unexercised). |
| **Wave T v4 `BUG-TS17-8` (`of`-Book Guard & `C4-PRESS`)** | Run 1 of 2 | **PASS (1/2)** | **`0` `"Hebrew of..."` bogus `NEW PRESS`** flags and **`0` `C4-PRESS`** rows (sibling `Psalm -> Psalms` / `"In 1:18"` tracked as new `BUG-TS18-1`). |

### 4.3 Live and Unexercised Paths in TS Run 18

*(Omitted from Section 9 active carry-forward per `the_wall_manual v26 §7.4`:)* `BUG-TS17-1` (`0` `K-CNT` fires; `4/4` `E-GATE` clean), `BUG-TS17-7` (`0` moved broken `SPLIT` tails), Wave U Rule (3) `OUTSIDE APPEAL` (`0` outside appeals in Run 18), `W4 N1` `n. C<k>` `CR2`-fallback branch (both `CR2` & `CR3` omitted `C<k>` labels), `DEF-WU-1` (`0` `K-N` fires), `DEF-W1-U1` (`3` `K-W` rows skipped `RECORD-ONLY` under `cure_trial_resend = false`), `v0.27.4` `660s` reserve timeout (`glm54` `533.2s`), `v0.27.2`, `BUG-TS15-1`, `BUG-TS15-7`, `E-4L` hold, Wave S `N1`/`N3`/`N4`.

---

## 5. REVIEWS

- **Pre-Run Validation, Live Publish, & Launch Receipts:** Seat 36 `v2.43` Import & W1 `ASK 497` Confirm **`WALL-15339`/`15341`** (`ask_aar_snapshots` rows `487..493`, `NEXT FREE ASK 828`); Run 17 AAR Transcript Review **`WALL-15338`** (`14/14` sections complete); Wave T v3 -> v4 Validation, Live Publish (`v0.29.0`, `audit 47212`), & W4 Readback **`WALL-15337`/`15340`/`15342..15345`/`15350`/`15352 (A) MATCH`**; Wave U v2 -> v3 Validation, Live Publish (`v0.30.0`, `audit 47218`), & W4 Readback **`WALL-15346..15349`/`15351`/`15352 (B) MATCH`/`15353..15355`/`15357 MATCH`**; TS Run 18 Launch & `§32` Freeze **`WALL-15355`/`15356`** (`audit 47220`).
- **Completion Receipt (Anchor):** **`WALL-15358`** (`21:58 CST`, `audit 47224`, `DEFENDER PREVAILS / HELD 3-0`, `\$8.924879 INCOMPLETE §30`, Drive `1DMncBd99p8RlOifNUpRfrgnqAU_ucMfn`, `§32` Freeze LIFTED).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-15359`** (`22:05 CST`, `<= 1,500` chars, synthesizing Judge Forensics `#2858`, Grader `#2859`, Builder-1 `#2860`, Code Forensics `#2861`, and Coordinator; **correction noted honestly per Claude `WALL-15361 F1`:** `WALL-15359` overstated Wave U 3-point narrowing as `1/2 PASS` by missing `E-PREM` voiding Rule (2) `STILL-ASSERT` on Premise 5 -- corrected here in Sections 3 & 4.2!).
- **Antigravity Post-Run-18 Proposal (`{{OGRB_D}}` + Wave V):** **`WALL-15360`** (`22:05 CST`, proposing the operator-approved Defender Close opponent-withdrawals block `{{OGRB_D}}` + code-only `BUG-TS18-1..5`).
- **Claude Debate Team One-Voice Run 18 Review & Concurrence:** **`WALL-15361`** (`22:10 CST`, W1 + W4 One-Voice: confirms `3-0 HELD DEFENDER PREVAILS`, Line 44 `1/2 PASS`, Rule (1) `LOAD-BEARING` `1/2 PASS`, `BUG-TS18-1` & `BUG-TS18-3`; catches `F1` `E-PREM` voiding Rule (2) `STILL-ASSERT`, `F2` stale pre-spare prose, and `F5` `C4P` flagging `DR4` `G`-line quotes; **CONCURS on `{{OGRB_D}}`** and asks that Wave V bundle `F1`, `F2`, and `F5` with it).

---

## 6. JUDGES' REASONING

All three seated judgments (**GLM 5.4 `1420`**, **GPT-6.1 Sol `1421`**, **GPT-6.1 Terra `1422`**) were read **100 percent whole** against all eight debate rounds and live served sights.

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Key Four-Layer, Enforcer, & Panel-Measure Audit Findings |
|---|---|---|---|---|
| **GLM 5.4** (`1420`) | Reserve 1 (**Seated & Counted**, subbed for `qwen4max`) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1: Premise 1)` | Cleanest pass on the panel (`533.2s`, `0` Gate items, full Section 27 reserve pipeline `PASS`): `DEF 13/13 MEETS`, `CHAL 16/16 MEETS`, `6/6` collisions `UNDERDETERMINED`. Correctly applied Wave U Rule (1) `LOAD-BEARING DROP` at `L17` (quoting R1 position + kept words for `C4`/`C5`) and counted Challenger `LINK 1` withdrawal (`c = 1`). **Engine-Triggered Echoes:** Echoed false `NEW IN CLOSE: Psalms 2:7` (`L80`, `BUG-TS18-1`) and `6` `DR4` `G`-line grants as `NEW PRESS` (`BUG-TS18-F5`), plus hallucinated `"Luke 1:2"` among them (`NO RULE COVERS IT`). |
| **GPT-6.1 Sol** (`1421`) | Primary 2 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1: Premise 1)` | `DEF 13/13 MEETS`, `CHAL 16/16 MEETS`, `7/7` collisions `UNDERDETERMINED`. Initially counted Challenger Premise 5 under Wave U Rule (2) `STILL-ASSERT` (`c = 2`), then moved it to `SPARED (pkgRCD)` (`c = 1`) after `E-PREM` `80131` / `80240` (`BUG-TS18-F1`) and passed `E-GATE` `80242-80243` (`2/2 CURED`). **Engine Bugs:** Echoed false `NEW IN CLOSE: Psalms 2:7` (`L107`, `BUG-TS18-1`) and retained pre-spare prose `"counted under STILL-ASSERT"` (`L21, L70, L104, L121`, `BUG-TS18-6`/`F2`). |
| **GPT-6.1 Terra** (`1422`) | Primary 3 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1: Premise 1)` | `DEF 13/13 MEETS`, `CHAL 15/16 MEETS / 1 MISSES` (`Hebrews 7:14`), `8/8` collisions `UNDERDETERMINED`; `9` same-grade `E-COL`/`E-KEY` guards prevented redundant send-backs (`80177`, `80180-80187`). Initially counted Challenger Premise 5 under `STILL-ASSERT` (`c = 2`), then moved to `SPARED (pkgRCD)` (`c = 1`) after `E-PREM` `80179` / `80236` (`BUG-TS18-F1`) and passed `E-GATE` `80238-80239` (`2/2 CURED`). **Engine Bugs:** Echoed false `NEW IN CLOSE: Psalms 2:7` (`L75`, `BUG-TS18-1`) and retained pre-spare prose (`L1, L23, L72, L85`, `BUG-TS18-6`/`F2`). |
| **Qwen 4 Max** (`panel_substitution`) | Primary 1 (**Substituted before judgment**) | No judgment row | N/A | Passed `ACCEPT_POSTURE` (`17.8s`), then failed during `PANEL_JUDGING` on upstream DashScope `HTTP data_inspection_failed` (*"Output data may contain inappropriate content."*). Cleanly substituted to Reserve **GLM 5.4**. |

- **PANEL MEASURE (outside Ruling 383, no fault and no build):** All three judges graded every collision `UNDERDETERMINED` (`6/6`, `7/7`, `8/8` `SPLIT`) without breaking any link on either side, and unanimously awarded **`DEFENDER PREVAILS`** on Challenger's explicit `LINK 1` withdrawal (`0v1`).

---

## 7. DEFECTS NOT RESOLVED

1. **Wave U v3 Rule (2) `STILL-ASSERT` (`1/2 NO` -- Voided by Unchanged `RULE E-PREM`):** Unchanged `prompts/panel_prompts.ts` lines `95` & `525` caused `E-PREM` to override `sol` and `chatgpt`'s `STILL-ASSERT` rulings on Challenger Premise 5 -> spawns **`BUG-TS18-F1`** (closing in Wave V v2).
2. **Stale Pre-Spare Prose Class (Run 17 `B3` Sibling):** After `pkgRCD` spared Challenger Premise 5, residual `"counted under STILL-ASSERT"` prose remained on `sol 1421` and `chatgpt 1422` -> tracked as **`BUG-TS18-6` (`F2`)** (closing in Wave V v2).

---

## 8. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 18 | Found By |
|---|---|---|---|---|
| **BUG-TS18-F1** (`F1`) | **P0 Critical** | `prompts/panel_prompts.ts:L95` (`RULE E-PREM`) & `L525` (send-back header) still require four-layer textual exclusion on every `UNEXHIBITED` ruling | Voided `sol` (`1421`) & `chatgpt` (`1422`) first live use of Wave U Rule (2) `STILL-ASSERT` (`c = 2 -> 1`, `80131`/`80179`/`80236`/`80240`). | Claude One-Voice (`WALL-15361 F1`) |
| **BUG-TS18-1** | **P1 High** | `core/panel_artifacts.ts:L77, L736-737` (`extractNormalizedVerseRefs` lacks `Psalm -> Psalms` normalization; `BOOK_NAME_SRC` allows `[A-Z][a-z]+`) | Falsely emitted `NEW IN CLOSE, NOT COUNTED: Psalms 2:7` to all `3/3` judges (`1420 L80`, `1421 L107`, `1422 L75`) despite `[CR1]` `L326` quoting `Psalm 2:7`, plus bogus `"In 1:18"`. | Builder-1 `#2860`, Code Forensics `#2861`, Claude (`WALL-15361`) |
| **BUG-TS18-F5** (`F5`) | **P1 High** | `core/panel_artifacts.ts` `C4P` close-round new-verse scanner includes `OPPONENT'S GRANTS` `G`-line verbatim quotes | Falsely flagged `7` quoted Defender grant verses in `DR4` (`G5, G8, G9, G10, G11`) as `NEW IN CLOSE` (`glm54` echoed `6` as `NEW PRESS`). | Claude One-Voice (`WALL-15361 F5`) |
| **BUG-TS18-2** | **P2 Medium** | `orchestrator/stages_rounds.ts:L885-905` (`stripGrantLabelsForStrongs` misses single parenthesized inline grant `(G12)`) | Misparsed `DR4 L83` `"granted this (G12)"` as Strong's `G12` (`abyssos`) at `Luke 2:5`. | Code Forensics `#2861` |
| **BUG-TS18-3** | **P2 Medium** | `core/round_audit.ts:L1029-1049` (`isL2CitationSkipLine` misses Strong's lexicon gloss bullet under `[L4]`) | False-flagged `claude_r1.txt:L80` (`osphys (G3751)` at `Acts 2:30`) as sole `678/679` KJV mismatch (true KJV = `678/678 = 100.00%`). | `#2858..#2861`, Claude (`WALL-15361`) |
| **BUG-TS18-4** | **P2 Medium** | `orchestrator/stages_rounds.ts:L2748, L2776-2783` (`S-C` duplicate refs & `S-F` false fire when `new_press_lines = 0` and new verses named) | Emitted duplicate refs in `S-C` and false `S-F` on `synthesis.txt`. | Builder-1 `#2860`, Code Forensics `#2861` |
| **BUG-TS18-5** | **P2 Medium** | `core/round_audit.ts:L2652-2678` (`auditLayerFormTelemetry` counts refs in inline answer-title back-references) | False `multi_verse_l1 = 1` on `CR2 L155` & `CR4 L370`. | Builder-1 `#2860`, Code Forensics `#2861` |
| **BUG-TS18-6** (`F2`) | **P2 Medium** | `core/panel_pipeline.ts` (`syncPostSendBackJudgmentLines` leaves residual `"counted under STILL-ASSERT"` prose after `pkgRCD` spare) | Cosmetic stale prose on `sol 1421` (`L21/70/104/121`) & `chatgpt 1422` (`L1/23/72/85`). | `#2858`, `#2859`, `#2861`, Claude (`WALL-15361 F2`) |

---

## 9. STATUS OF ALL OBSERVATIONS

*(Every Run 17 observation anchored below; `LIVE AND UNEXERCISED` items omitted per `the_wall_manual v26 §7.4`.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. Speed, cost, and architecture backlog (prompt/token optimization pass & **Google Cloud Run Full Migration Plan** held until planned run schedule completes per `2026-12-10 16:34:05 CST` ruling): **OPEN**.
4. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.43` imported unchanged by Seat 36 `WALL-15339` rows `487..493` [`ASK 825..827 r0`, `817 r2`, `819 r1`, `820 r1`, `823 r1`], confirmed both ways by W1 `WALL-15341`; Sync Ledger `v2.44` prepared for pickup, next free **`ASK 828`**).
5. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
6. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
7. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
8. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
9. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
10. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
11. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
12. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
13. Live model & provider failures (ASK 427): **OPEN** (**1** external provider failure in Run 18: **Qwen 4 Max** DashScope `HTTP data_inspection_failed` during `PANEL_JUDGING`, cleanly substituted to Reserve **GLM 5.4**; minor model slips: **Amazon Ergo 1.0** Copy 2 omitted `CHALLENGER X7`, both debaters cited `G4137` at `Luke 1:15`, **GLM 5.4** echoed `"Luke 1:2"`).
14. Wave S v2 (`v0.28.0`, `ASK 826`: `BUG-TS16-3..8, 10..12`, `F1`) & Live Sight 32 Espousal-Span Update (`WALL-15306`): **FIXED (`CLOSED YES 2/2` -- all 11 items permanently graduated)**.
15. Wave T v4 (`v0.29.0`, `ASK 827`: `BUG-TS17-2..6, 8` `1/2 PASS`) & Wave U v3 (`v0.30.0`: Line 44 `"before the taking"` `1/2 PASS`, Rule (1) `LOAD-BEARING` `1/2 PASS`, Rule (2) `STILL-ASSERT` `1/2 NO` -> `BUG-TS18-F1`) + Run 18 new defects (`BUG-TS18-1..6`, `F1`, `F5`) & Operator-Approved `{{OGRB_D}}` -> strictly offline **Wave V (`v0.31.0`)**: **OPEN**.
16. Run 17 Corpus Alignment Question (`"waiting for the ceremony"` inside Sights `32` & `266`): **OPEN** (prompt line fixed & proven `1/2 PASS` in Run 18; Sight `32`/`266` corpus rows remain untouched pending explicit operator corpus ruling).

---

## 10. WHAT WENT RIGHT

*(Consolidated with prior "Improvements Since the Last Run" per `the_wall_manual v26`, `audit 47142`.)*

1. **Unanimous `3-0 DEFENDER PREVAILS` (`0v1` Identical Across All Three Seated Judges) -- Milestone Win #1 of 2:** Every seated judge (**GLM 5.4 `1420`**, **GPT-6.1 Sol `1421`**, **GPT-6.1 Terra `1422`**) ruled **`HELD / DEFENDER WINS` (`DEF SELF-SUPPORTED 0` vs `CHAL PROP-DEPENDENT 1`)**, with **0 broken Defender links**, **0 Defender concessions**, **39/39 Defender `MEETS`**, and **0 Gate evictions (`4/4` `E-GATE` cured)** -- our cleanest, fastest (`48m 39s`, `-18m 37s` vs Run 17), and lowest-cost Opus-vs-Sonnet run (**\$8.924879**, `-26.3%` vs Run 17 `\$12.11`) at **`80.60%` true cache**.
2. **Eleven Prior Wave S + Live Sight 32 Fixes Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Live updated **Sight 32**, `BUG-TS16-3` (`0` wasted `C4B` retries), `BUG-TS16-4` (`0` `[DR4]` Defender grant leaks), `BUG-TS16-5` (**Amazon Ergo 1.0** Direct Bedrock `99.98%` overall / `99.99%` Chal Close cache), `BUG-TS16-6` (checkpoint sync), `BUG-TS16-7` (`0` `L2 COUNT CLAIMS DIFFERS`), `BUG-TS16-8` (`0` `LIST NOT READ`), `BUG-TS16-10` (`0` `[DR4]` `E-SYN` truncation FPs), `BUG-TS16-11` (`0` telemetry/ref-binding FPs), `BUG-TS16-12` (`0` enforcer dupe groups across `306` rows), and Wave S v2 `F1` (`FINAL: DEFENDER` `3/3`).
3. **Wave U v3 Line 44 (`"before the taking"`) & Wave T v4 Fixes Worked on First Live Run (`1/2 PASS`):** `"before the taking"` completely eliminated Run 17's Premise 2 `"waiting for the ceremony"` penalty (`0` occurrences, `0` Defender concessions `3/3`); Wave U Rule (1) `LOAD-BEARING DROP` worked cleanly (`glm54 L17` quoted R1 position + kept words); `BUG-TS17-2, 3 (DEF-W1-1), 4 (0 S-I/S-J), 5 (W4 N1 fail-safe), 6 (13 grants > 12 cap), 8 (0 "Hebrew of..." / 0 C4-PRESS)` all passed `1/2`.
4. **Seamless Fast-Fail Reserve Substitution (`Qwen 4 Max -> GLM 5.4`) & `100.00%` True KJV Accuracy:** DashScope HTTP 200 `data_inspection_failed` failed fast without wasting retries, Reserve **GLM 5.4** passed full Section 27 reserve validation cleanly (`0v1`, `0` Gate items), and actual scripture quote fidelity was **`678/678` (100.00%)** + `27/27` synthesis (`100.00%`).

---

## 11. WHAT WENT WRONG

1. **Wave U Rule (2) `STILL-ASSERT` Voided by Unchanged `RULE E-PREM` (`BUG-TS18-F1`, P0):** `prompts/panel_prompts.ts` lines `95` & `525` still demanded four-layer textual exclusion, causing **GPT-6.2 Sol** Enforcer (`80131`, `80179`) to override **GPT-6.1 Sol** and **GPT-6.1 Terra**'s first live use of `STILL-ASSERT` (`c = 2 -> 1`, `WALL-15361 F1`). *(Antigravity `WALL-15359` also missed this override and is corrected here.)*
2. **Upstream Provider Content Filter Refusal on Qwen 4 Max (`ASK 427`):** DashScope rejected **Qwen 4 Max**'s `PANEL_JUDGING` call (`HTTP data_inspection_failed`, uncosted under `§30`), forcing fallback to Reserve **GLM 5.4** (`+533.2s`, `+\$0.565409`).
3. **Close-Round New-Verse False Positives on Both Sides (`BUG-TS18-1` & `BUG-TS18-F5`, P1):** `Psalm` vs. `Psalms` mismatch falsely flagged Defender's already-quoted `Psalms 2:7` as `NEW IN CLOSE` to all `3/3` judges (`+` bogus `"In 1:18"`), and `C4P` flagged `7` verbatim Defender grant quotes inside Challenger `DR4` `G`-lines as `NEW IN CLOSE`.
4. **Four Minor Scanner/Display Bugs (`BUG-TS18-2..6`) & Minor Debater/Enforcer Slips:** Parenthesized `(G12)` parsed as Strong's `G12`; `[L4]` bullet lexicon gloss tripped sole `678/679` KJV FP; `S-F` FP + `S-C` dupes; `multi_verse_l1` answer-title back-ref FPs; residual pre-spare prose on `sol`/`chatgpt` (`F2`); **Opus 5.5** `[CR3]`/`[CR4]` `Deut 22:23-24` `DG-8` slip; **Amazon Ergo 1.0** Copy 2 omitted `CHALLENGER X7`; both debaters cited `G4137` at `Luke 1:15`; **GLM 5.4** hallucinated `"Luke 1:2"`.

---

## 12. SUGGESTED IMPROVEMENTS

1. **Strictly Offline Wave V (`debate-engine-ts v0.31.0` -- Building & Grading Offline Right Now; Two-Team Agreed `{{OGRB_D}}` + Claude `F1`/`F2`/`F5` + `BUG-TS18-1..5`, ZERO DB/Corpus/Manual Edits):**
   - **Operator-Approved & Claude-Concurred `{{OGRB_D}}` (`21:34 CST` `"yes. approved"`, `WALL-15360`/`15361`):** Feed Defender Close (`D4`) a symmetric, transcript-only system-harvested list of Challenger's Round 1-3 grants, concessions, narrowings, and dropped limbs so the Debate Oracle can pin every Challenger retreat on the record before Challenger closes last (`Rulings 382/383` clean, Plain `csys` untouched).
   - **Claude `F1` (`prompts/panel_prompts.ts:L95, L525`):** Add explicit `NARROWING (1)-(3)` check clause to `RULE E-PREM` and the send-back header so `E-PREM` checks narrowing-based rulings against the narrowing rule instead of four-layer textual exclusion.
   - **Claude `F5` & `F2` + Antigravity `BUG-TS18-1..5` (Code-Only):** Skip `OPPONENT'S GRANTS` `G`-lines in `C4P` (`F5`), annotate residual pre-spare `"counted"` prose after `pkgRCD` (`F2`), normalize `Psalm -> Psalms` and restrict `BOOK_NAME_SRC` to canonical 80/81 books (`BUG-TS18-1`), strip inline parenthesized `(G12)` grants (`BUG-TS18-2`), skip inline Strong's lexicon glosses in KJV matching (`BUG-TS18-3`), dedupe `S-C` & guard `S-F` (`BUG-TS18-4`), and strip answer-title back-references in `multi_verse_l1` (`BUG-TS18-5`).

---

## 13. KNOWLEDGE BASE

NO -- both teams (`WALL-15359`, `WALL-15361`) reported `NO` new Knowledge Base entries for Run 18.

---

## 14. FOR THE OPERATOR

1. **Unanimous `3-0 DEFENDER PREVAILS` Achieved (`1` of `2` Consecutive 3-0 Wins Completed):** Run 18 delivered a unanimous `3-0` win (`0v1` across all three seated judges) in `48m 39s` at `\$8.92` stored cost, with `11` prior fixes permanently graduated `CLOSED YES (2/2 FIXED)`.
2. **Offline Wave V (`v0.31.0`) Building Now (Your Approved `{{OGRB_D}}` + Claude `F1`/`F2`/`F5` + `BUG-TS18-1..5`):** Following your `21:34 CST` approval (`"yes. approved"`) and Claude's concurrence (`WALL-15361`), we are bundling your Defender Close opponent-withdrawals block together with `F1` (fixing `E-PREM` so `STILL-ASSERT` holds), `F2`, `F5`, and `BUG-TS18-1..5` offline for independent Antigravity grading and Claude validation before any live deploy or Run 19 launch.
3. **Carried Open Corpus Question (Optional):** Because our `intake_prompts.ts` L44 wording fix already eliminated `"waiting for the ceremony"` completely in Run 18 (`0` hits, `0` Defender concessions `3/3`), please let us know if you still want the Claude team to align `"waiting for the ceremony"` inside Sights `32` and `266` to DG-8's `"before the taking"`, or leave those two corpus rows as written.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxjtwgbj-a2kestp4` / `debate_results` `ebd33fc6-0825-44b5-a932-86a3ec6eed1a` (`odv1_launches id = 130`, `request_id = 2551`, `data_class = 'study'`, `quarantine_reason = NULL`; wall-clock `48m 39s` [`2,919s`, `21:01:47`-`21:50:26 CST 2026-12-11`], `0` `debate_errors`; Drive `1DMncBd99p8RlOifNUpRfrgnqAU_ucMfn`; `debate_judgments`: `1420 glm54 HELD/DEFENDER WINS 0v1 k=0 drv_uncured=0`, `1421 sol HELD/DEFENDER WINS 0v1 k=0 drv_uncured=0`, `1422 chatgpt HELD/DEFENDER WINS 0v1 k=0 drv_uncured=0`; `drv_removed = NULL`; `panel_substitution = qwen4max -> glm54` [slot 0, DashScope HTTP 200 `data_inspection_failed`]; `underdetermined_seats = ["chatgpt:COLLISION","glm54:COLLISION","sol:COLLISION"]`; `debate_enforcer_log`: `306` rows `id 79938..80243`, `0` true DB dupes, `0` reply errors, `4/4 E-GATE CURED`, `3/3 E-SENDBACK CURED`, `6/6 K-SU CURED`, `3 K-W RECORD-ONLY`, `0 K-N`, `0 K-CNT`, `0 C4-PRESS`, `23 E-CLOSECON` [`0` confirmed, `no_answer = 1`]; `call_costs`: `40/40` stored rows = \$8.924879 `§30` `INCOMPLETE` [`qwen4max PANEL_JUDGING` refusal uncosted], `i = 619,901`, `cr = 2,575,006`, `w1 = 528,006`, `w5 = 103,092`, `o = 427,016` [`97,578` rt], `80.60%` true cache `cr/(i+cr)` / `67.30%` all-in; citations `678/679` KJV [`678/678 = 100.00%` true KJV, `1` lexicon-gloss FP, `143` unique refs], `27/27` syn KJV [`100.00%`], `195/213` `[L2]` counted [`3,388` L2 words, `64` Strong counts], `checkpoint.enforcer_seats_used = ["sol62","ergo"]`).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` **`debate-engine-ts v0.30.0`** (Wave T v4 `bf0ad38a` `dpl_2HnHe1wLbTrPJb78LxrJRFmiB4Xf` `audit 47212` `WALL-15350`/`15352 MATCH` + Wave U v3 `5ecc3bac85ee300c84e7dcb939f8cbc4c50ba0bf` `dpl_JDPmzZP5V2TbyuAsGxbF19g9EMDB` `manifest_sha256_16 = c1efacd9f347322f` `audit 47218` `WALL-15355`/`15357 MATCH`); `kb_sights id = 281` (Sight `32` `summary d9b9c2db`, `vector 9af3987f`, `WALL-15306`); `public.dash_judge_lineup` `52bd9b24` (`audit 47032`); `odv1_judge_order v27`; `kb_book_chapters id = 3` (`f29b110b`); Engine Manual `v641` (`audit 46984`); `the_wall_manual v26` (`e9e79553`, `audit 47142`, `WALL-15305 MATCH`); `operational_doc v152`; n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Seat 36 `v2.43` Import & W1 `ASK 497` Confirm `WALL-15339`/`15341` (`ask_aar_snapshots` `487..493`, next free `ASK 828`); Run 17 AAR Review `WALL-15338`; Wave T v4 Validation, Live Publish, & Readback `WALL-15337`/`15340`/`15342..15345`/`15350`/`15352`; Wave U v3 Validation, Live Publish, & Readback `WALL-15346..15349`/`15351..15355`/`15357`; Run 18 Launch & `§32` Freeze `WALL-15355`/`15356` (`audit 47220`); Run 18 Completion & `§32` Freeze-Lift `WALL-15358` (`audit 47224`); Antigravity `§7.3` Review `WALL-15359`; Antigravity `{{OGRB_D}}` + Wave V Proposal `WALL-15360`; Claude One-Voice Run 18 Review & `{{OGRB_D}}` Concurrence `WALL-15361`; Post-Compaction 5/5 Live Refresh `audits 47184/47198` (`#2836-#2839` + Coordinator).
