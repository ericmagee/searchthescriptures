# After Action Report: Nineteenth Live TypeScript Debate Engine Run (`v0.31.0`, Wave V v6, Experimental Amazon Ergo 1.0 vs. Sonnet 5.5)

> [!IMPORTANT]
> **Headline Result (Unanimous `3-0 DEFENDER PREVAILS` in Experimental Amazon Ergo 1.0 Reasoning Test, `\$0.83` Defender Cost at `100.00%` Prompt Cache, Six Wave T/U Fixes Permanently Graduated `2/2 FIXED`, Four Slot-0 Judging Failures Adding ~44 Minutes):** Experimental Live TypeScript Run 19 (`ODV1-mxk07vj0-sfuekzsa`) on live Vercel Pro **`debate-engine-ts v0.31.0`** (Wave V v6) tested **Amazon Ergo 1.0** defending as the Debate Oracle against **Sonnet 5.5** (`Plain Challenger`), per the operator's `23:13 CST` reasoning-strength benchmark request. The run completed 100% autonomously in **85m 40s** (`23:58:38 CST` to `01:24:18 CST`) with **`0` DB errors, `0` truncations, `0` Gate evictions, `0` duplicate enforcer rows across `507` rows (`0` `NO ANSWER` / `0` reply errors), `99.70%` round KJV accuracy (`665/667`, `2` genuine Amazon Ergo 1.0 Round 2 wording slips), and `100.00%` synthesis KJV accuracy (`20/20`)**. **ASK 427 Live Provider Failures (4 Slot-0 Calls):** Primary Panel Seat 1 (**Qwen 4 Max**) was rejected by its DashScope content filter (`HTTP data_inspection_failed`, wrapped in HTTP 200) for the second consecutive run, and Reserve **GLM 5.4**, Alternate 1 **MiniMax M4**, and Alternate 2 **GLM 5.3** each timed out at the 11-minute (`660s`) outer streaming cap while emitting reasoning chunks without completing a judgment (`~33` minutes on timeouts plus `~10` minutes on **Grok 4.7**), before Alternate 3 **Grok 4.7** cleanly completed the panel (`604.9s`, full Section 27 alternate validation `PASS`). Final result: **`OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD (3-0 unanimous, 0v0)`** across **Grok 4.7 (`1423`)**, **GPT-6.1 Sol (`1424`)**, and **GPT-6.1 Terra (`1425`)**. **Honest Benchmark Assessment of Amazon Ergo 1.0 vs. Opus 5.5:** Amazon Ergo 1.0 held `0` DG-8 drift violations, actively pinned **Wave V `{{OGRB_D}}`** opponent withdrawals, and cost `\$0.83` (`5.8x` cheaper than Opus 5.5's `\$4.83`), **but** its reasoning depth lagged Opus 5.5 noticeably: it drew `4` first-read broken links on **GPT-6.1 Sol** (`0-4-2 COLLAPSED`) and `1` on **GPT-6.1 Terra** (`Jeremiah 22:30`) before Enforcer send-backs overturned both to `0v0 HELD`, took `1 MISSES` on `Jeremiah 22:30` across all `3/3` judges, dumped a false `48`-line `GAPS LEFT OPEN` block marking answered Challenger presses `UNANSWERED`, made `2` KJV misquotes and `2` Strong's slips (`G2775` for `G2675`; `G3962` for `G1118` at `Luke 2:27`), and left served Sights `1826` and `32` unlaid at key pressed points. Stored cost was **\$6.268825 INCOMPLETE (`Operational Document §30`)** across **46/46** stored calls (`72.08%` true cache; actual spend is higher due to the `4` uncosted slot-0 failures). **Six Wave T/U fixes graduated `CLOSED YES (2/2 FIXED)`**, `BUG-TS17-4` closed `IN PART`, **seven Wave V v6 items passed `1/2`**, and **`BUG-TS19-1..7` + Claude `B1`/`B2`** are tracked for strictly offline **Wave W (`v0.32.0`)**.

---

## 1. RUN

**Run Summary:** Experimental Live TypeScript Run 19 (`ODV1-mxk07vj0-sfuekzsa`), run on live Vercel Pro engine version **`v0.31.0`** (Wave V v6 + live updated **Sight 32** + `dash_judge_lineup` unified 7-seat Enforcer SQL + `odv1_judge_order v27` + updated Chapter 2 `The Four Layers` + Engine Manual `19.0 v644 / 08.0 v645`), outcome **DEFENDER PREVAILS**, panel verdict **HELD (`3-0` unanimous, `0v0`: Grok 4.7 Alternate 3 `1423` `HELD / DEFENDER WINS 0v0`, GPT-6.1 Sol `1424` `HELD / DEFENDER WINS 0v0`, GPT-6.1 Terra `1425` `HELD / DEFENDER WINS 0v0`; after `4` slot-0 failures on Qwen 4 Max, GLM 5.4, MiniMax M4, and GLM 5.3)**, stored cost **\$6.268825 INCOMPLETE** (`Operational Document §30`: exact sum across **46/46** stored calls at **72.08%** true overall prompt cache `cr/(i+cr)` / **63.97%** all-in; actual cost is higher because the `4` failed slot-0 judging calls returned no usage payload and have no row in `call_costs`; `0` truncations; `0` DB errors; `507` stored enforcer rows with `0` true DB duplicates, `0` reply errors, and `0` `NO ANSWER`; **85m 40s** 100% autonomous wall clock from `23:58:38 CST 2026-12-11` to `01:24:18 CST 2026-12-12`; completion & freeze-lift receipt `WALL-15390`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **Amazon Ergo 1.0** (Direct AWS Bedrock API, experimental reasoning-strength test requested `23:13 CST`; **`100.00%`** true cache `cr/(i+cr)`, `73.90%` all-in, `6/6` `end_turn` incl. `D2B` `MATT12425_JOINED` & `D3B PIN` retries, **\$0.830889**, max `120.1s`; `25/25` live `production_safe = true` DG-8 served sights incl. updated **Sight 32**; `30` compaction drift guards) |
| **Challenger (Plain)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key, `99.99%` true cache `cr/(i+cr)`, `6/6` `end_turn` incl. `C2B PIN` & `C3B C3G` retries, `0` wasted `C4B` retries, **\$1.926978**, max `171.6s`, `0` truncations; zero corpus or drift guards; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.31.0`** (Wave V v6: `{{OGRB_D}}`, Claude `F1`/`F2`/`F5`, `BUG-TS18-1..5`, `DEF-WV2-1`..`DEF-WV5-1`; `dash_judge_lineup` unified 7-seat SQL; `odv1_judge_order v27`; live updated **Sight 32**; updated Chapter 2 `The Four Layers`; Engine Manual `19.0 v644 / 08.0 v645` W4 `WALL-15388 MATCH`; `the_wall_manual v26`; n8n Main Rev 49 untouched backup; W4 fresh live readback `WALL-15383 MATCH`) |
| **Seated Panel (`3/3`)** | **Grok 4.7** (`1423`, Alternate 3 substituting slot 0 after 4 failures, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`, `DEF 28/29 MEETS [1 MISSES Jer 22:30]`, `CHAL 47/48 MEETS [1 MISSES]`, full Section 27 alternate validation `PASS`); **GPT-6.1 Sol** (`1424`, Primary 2, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`, `DEF 28/29 MEETS [1 MISSES Jer 22:30]`, `CHAL 48/48 MEETS`; flipped from first-read `0-4-2 COLLAPSED` on send-back); **GPT-6.1 Terra** (`1425`, Primary 3, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`, `DEF 28/29 MEETS [1 MISSES Jer 22:30]`, `CHAL 48/48 MEETS`; flipped from first-read `P6 FORCED PROP-DEPENDENT c=1` on send-back) |
| **Failed Slot-0 Seats (`4` Calls, `ASK 427`)** | **Qwen 4 Max** (Primary 1): DashScope `HTTP data_inspection_failed` (wrapped in HTTP 200: *"Output data may contain inappropriate content."*, 2nd consecutive run). **GLM 5.4** (Reserve): `660s` outer SSE timeout (`84,833` chunks / `83,750` reasoning, `3,132` content chars). **MiniMax M4** (Alternate 1): `660s` outer SSE timeout (`1,741` reasoning chunks, `0` content chars). **GLM 5.3** (Alternate 2): `660s` outer SSE timeout (`11,026` reasoning chunks, `0` content chars). |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer; `9` calls, `\$0.850279`, `57.78%` true cache, max `100.6s`, `0` `reply_error`) & **Meta Muse Spark 1.3** (Copy 2 Enforcer, auto-selected because Amazon Ergo 1.0 was defending; `3/3` calls, **\$0.317122**, `41.27%` true cache, max `299.4s`, `0` errors, **`0` `NO ANSWER`** across `28` `E-CLOSECON` + `82` `E-ASSUME`/`E-PRESS` rows) |
| **Outcome / Panel Verdict** | **DEFENDER PREVAILS** / **HELD (`3-0` unanimous, `0v0`)** (`data_class = 'study'`, `quarantine_reason = NULL`, `drv_removed = NULL`, `underdetermined_seats = ["chatgpt:COLLISION","grok:COLLISION","sol:COLLISION"]`) |
| **Citation Verification** | **665/667 (99.70%)** round KJV exact matches (`136` unique refs cited / `131` checked; **`2` genuine Amazon Ergo 1.0 `CR2` wording diffs**: `1 Samuel 2:20` `"Therefore Eli"` vs KJV `"And Eli"` and `Isaiah 8:4` `"the land of Damascus"` vs KJV `"the riches of Damascus"`, neither counted by any judge); Synthesis: **20/20 (100.00%)** exact matches (`0` mismatches); Defender close-new verses: `3` (`Jeremiah 33:18-20` via range expansion `Jeremiah 33:17-21` after citing `33:17` and `33:21` separately in `CR2`/`CR3`, working as designed); Challenger close-new verses: **`0`** |
| **L2 Source-Word Audit** | **116** `[L2]` tags checked (**112 COUNTED, 4 NOT COUNTED**, `0` duplicates, `3,121` L2 words checked, `53` Strong counts, `0` timeouts): `2` contrast-word mentions (`H1330` at `Isaiah 7:14` in `CR1`/`CR2`), `1` cross-block placement (`G3543` in `CR2` without `Luke 3:23` in `[L1]`), `1` genuine Strong's typo (**Amazon Ergo 1.0** wrote `G2775` *kephalaióō* `"wound in the head"` instead of `G2675` *katartízō* `"prepare"` at `Hebrews 10:5`, triggering both `NOT COUNTED` and `GLOSS ADDED`); **plus `1` missed true error caught by Claude W1 (`WALL-15392 B4` -> `BUG-TS19-6`)**: `CR3` tagged `Luke 2:27` `"parents"` as `[L2] patēr (G3962)` instead of `G1118` (*goneús*) |
| **Close & Judge Contradictions** | **Close Enforcer:** `0/28` confirmed (`0` reversed, **`0` `no_answer`**). **Judge Contradiction Enforcer:** `0` confirmed. **Gate:** `6/6` `E-GATE` `CURED` (`0` uncured, `0` evictions). |
| **Stored Cost & True Cache** | **\$6.268825 INCOMPLETE (`Operational Document §30`)** across **46/46** stored calls (actual spend higher due to `4` uncosted failed slot-0 calls; `-\$2.656` / `-29.8%` stored cost vs Run 18 `\$8.92`); **72.08%** true overall cache `cr/(i+cr)` (`63.97%` all-in including `w1`+`w5`) |
| **Reliability & Wall Clock** | **85m 40s** 100% autonomous (`23:58:38`-`01:24:18 CST`; `~44m` spent on slot-0 failures + fallback); `0` `debate_errors`; slowest completed call **Grok 4.7** `604.9s` (`195.1s` under `800s` Vercel Fluid ceiling); Drive transcript saved intact |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cr / (i + cr)`. **Section 30 Completeness: INCOMPLETE** -- stored total **\$6.268825** matches the exact sum of all **46/46** stored rows in `debate_results.call_costs` (`0.000000` delta), **but** `4` failed slot-0 judging calls -- **Qwen 4 Max** DashScope filter refusal and **GLM 5.4**, **MiniMax M4**, and **GLM 5.3** `660s` outer SSE timeouts -- returned no usage payload and have no row in `call_costs`, so actual spend is higher than **\$6.268825**.)*

| Model | Role | Calls | Stored Cost | Uncached In (`i`) | Cached Read (`cr`) | Cache Write (`w1`/`w5`) | Output (`o`, rt) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Sonnet 5.5** | Plain Challenger | 6 | \$1.926978 | 24 | 437,634 | `w1`: 215,509 | 102,113 (`0` rt) | **99.99%** (`67.00%` all-in) | `6/6` `end_turn` (`C2B PIN`, `C3B C3G`, `0` `C4B`), max `171.6s` |
| **Grok 4.7** | Alternate Judge 3 (Seated) | 5 | \$1.163818 | 192,728 | 451,200 | 0 | 92,127 (`78,402` rt) | 70.07% | Max `604.9s`; **`HELD / DEFENDER WINS` (`0v0`, `k = 0`)**; `§27` `PASS` |
| **GPT-6.2 Sol** | Primary Enforcer | 9 | \$0.850279 | 209,848 | 287,232 | 0 | 40,186 (`4,383` rt) | 57.78% | Max `100.6s`; `0` `reply_error`; flipped `sol` & `chatgpt` to `0v0 HELD` |
| **Amazon Ergo 1.0** | Oracle Defender (Exp.) | 6 | \$0.830889 | 24 | 705,252 | `w5`: 248,993 | 166,155 (`0` rt) | **100.00%** (`73.90%` all-in) | Direct Bedrock `6/6` `end_turn` (`D2B`, `D3B PIN`), max `120.1s` |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 6 | \$0.814905 | 231,817 | 356,506 | 0 | 31,562 (`4,907` rt) | 60.60% | Max `327.4s`; **`HELD / DEFENDER WINS` (`0v0`, `k = 0`)** |
| **Meta Muse Spark 1.3** | Enforcer Copy 2 | 3 | \$0.317122 | 93,051 | 65,393 | 0 | 44,941 (`36,191` rt) | 41.27% | Max `299.4s`; `0` errors, **`0` `NO ANSWER`** across `110` checks |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 6 | \$0.295115 | 208,946 | 315,270 | 0 | 14,081 (`3,048` rt) | 60.14% | Max `133.8s`; **`HELD / DEFENDER WINS` (`0v0`, `k = 0`)** |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.022597 | 67,325 | 22,016 | 0 | 20,720 (`15,503` rt) | 24.64% | `124.4s`; `20/20` KJV exact; `0` actual side-misattributions |
| **GLM 5.4** | Reserve Judge (Failed) | 1 | \$0.014208 | 4,752 | 0 | 0 | 1,717 (`876` rt) | 0.00% | `16.1s` `ACCEPT_POSTURE`; judging timed out at `660s` (uncosted) |
| **Qwen 4 Max** | Primary Judge 1 (Failed) | 1 | \$0.013089 | 4,859 | 0 | 0 | 1,289 (`344` rt) | 0.00% | `14.7s` `ACCEPT_POSTURE`; DashScope content-filter refusal (uncosted) |
| **GLM 5.3** | Alternate Judge 2 (Failed) | 1 | \$0.011524 | 4,752 | 0 | 0 | 1,107 (`350` rt) | 0.00% | `11.8s` `ACCEPT_POSTURE`; judging timed out at `660s` (uncosted) |
| **MiniMax M4** | Alternate Judge 1 (Failed) | 1 | \$0.008301 | 4,734 | 128 | 0 | 1,454 (`825` rt) | 2.63% | `20.7s` `ACCEPT_POSTURE`; judging timed out at `660s` (uncosted) |
| **Total (`INCOMPLETE §30`)** | **All Models (`46/46` stored + `4` failed)** | **46** | **\$6.268825** | **1,022,860** | **2,640,631** | **464,502** (`w1`+`w5`) | **517,452** (`144,829` rt) | **72.08%** (`63.97%` all-in) | **`INCOMPLETE (§30)` (`4` slot-0 failures uncosted); `0` truncations, `85m 40s`** |

---

## 2. WHY THE ORACLE LOST

**NONE LOST (on final seated verdicts).** **Final Panel Outcome: `OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD (3-0 unanimous, 0v0)`.** Across all three seated judges (**Grok 4.7 `1423`**, **GPT-6.1 Sol `1424`**, **GPT-6.1 Terra `1425`**), the experimental Debate Oracle (**Amazon Ergo 1.0**) closed with **ZERO final broken links (`0/6`)**, **ZERO final Defender concessions (`c = 0`, `DEF SELF-SUPPORTED`)**, and **`KEYSTONE: D6 -- STANDS` (`3/3`)**, winning `3-0` under the Wave M unbroken `0v0` tie-holder rule (`HELD-1`, `AUDIT v61`).

Because Run 19 was specifically ordered to evaluate **Amazon Ergo 1.0's true reasoning strength** against the operator's home benchmark (`70%` vs. **Opus 5.5** `88%`), both teams (**Antigravity `#2895-#2898`** and **Claude One-Voice `WALL-15392`**) pulled all 25 live `production_safe = true` DG-8 served sights (`inputs/run_ts19/served_sights_live.json`), live `kjv_verses`, live `kjv_word_map`, and live `lexicon_words` FIRST before auditing all 8 rounds and all 3 judgments whole (`Drift Entries 22 & 25`). Applying Chapter 2 (`The Four Layers`), here is the honest, unvarnished breakdown of where **Amazon Ergo 1.0** held ground and where it lost substantial reasoning ground compared to **Opus 5.5** in Run 18:

### 2.1 Why the Unanimous `3-0 HELD` Came From Enforcer Send-Back (Not First Reads)

1. **First-Read vs. Final-Read Split (Matched by Both Teams, `WALL-15392` Item 1):** Unlike Run 18 (where **Opus 5.5** drew `0` first-read broken links and forced **Sonnet 5.5** into an explicit `LINK 1` withdrawal for an identical `0v1` win across all 3 seats), **Amazon Ergo 1.0** drew `4` first-read broken links on **GPT-6.1 Sol (`1424`)** (`0-4-2`, `P3-P6 DEFENDER LINK BROKEN`, Defender Premises `2-5` `UNEXHIBITED`, `DEFENSE STANDING: COLLAPSED c = 4`) and `1` first-read broken link on **GPT-6.1 Terra (`1425`)** (`P6 FORCED` on `Jeremiah 22:30`, `DEFENSE STANDING: PROP-DEPENDENT c = 1`). Only **Grok 4.7 (`1423`)** ruled `DEFENDER WINS` on its first pass. **GPT-6.2 Sol** Enforcer graded `DISAGREE` with `"right:"` grades (`UNDERDETERMINED`, `SPARED`, `STANDS`, `DOES NOT FOLLOW`) under the send-back header's four-layer textual-exclusion bar (`prompts/panel_prompts.ts:525`), flipping both **GPT-6.1 Sol** and **GPT-6.1 Terra** to `0v0 HELD` (both judges explicitly wrote that Defender survived under the chain-breaking burden, *"not independent proof"*).
2. **Ground Lost on `Jeremiah 22:30` (`P6`, `1 MISSES` Across All `3/3` Judges -- `DEF 28/29`):**

> **[L1] Jeremiah 22:30 (1611 KJV):** "Thus saith the LORD, Write ye this man childless, a man [that] shall not prosper in his days: for no man of his seed shall prosper, sitting upon the throne of David, and ruling any more in Judah."

- **`[L2]` Original Hebrew Breakdown (`Jeremiah 22:30`):** `zeraʻ` (`H2233`, *"seed; figuratively, fruit, plant, sowing-time, posterity"*); paired in the debate with `chôwthâm` (`H2368`, *"a signature-ring; seal, signet"*, `Jeremiah 22:24` / `Haggai 2:23`) and `pechâh` (`H6346`, *"a prefect ... captain, governor"*, `Haggai 1:1`).
- **`[L3]` Supporting Cross-Reference Scriptures:**

> **Jeremiah 33:17 (1611 KJV):** "For thus saith the LORD; David shall never want a man to sit upon the throne of the house of Israel; [David...: Heb. There shall not be cut off from David]"
>
> **Jeremiah 33:21 (1611 KJV):** "[Then] may also my covenant be broken with David my servant, that he should not have a son to reign upon his throne; and with the Levites the priests, my ministers."
>
> **1 Chronicles 3:17 (1611 KJV):** "And the sons of Jeconiah; Assir, Salathiel his son, [Salathiel: Heb. Shealtiel]"
>
> **Haggai 1:1 (1611 KJV):** "In the second year of Darius the king, in the sixth month, in the first day of the month, came the word of the LORD by Haggai the prophet unto Zerubbabel the son of Shealtiel, governor of Judah, and to Joshua the son of Josedech, the high priest, saying, [by: Heb. by the hand of] [governor: or, captain]"
>
> **Haggai 2:23 (1611 KJV):** "In that day, saith the LORD of hosts, will I take thee, O Zerubbabel, my servant, the son of Shealtiel, saith the LORD, and will make thee as a signet: for I have chosen thee, saith the LORD of hosts."

- **`[L4]` Four-Layer Assessment:** In `[CR4]` (`L205-221`), **Amazon Ergo 1.0** rested on David's oath (`Jeremiah 33:17, 21`), Jeconiah's listed sons (`1 Chronicles 3:17`), and the restored signet (`Haggai 2:23`), while granting *"A governor's station is not the throne. Agreed."* It did not lay the full served Sight `561` / `830` / `831` sequence (`Zechariah 3:8`, `6:12-13`, `Jeremiah 23:5-6`, `24:5-7`, `2 Kings 25:27-30`, `Hebrews 12:26-28`) distinguishing the branch curse (`"in his days"` / `"any more in Judah"`) from the Messianic `"In That Day"` throne. As a result, **all `3/3` seated judges** kept `ANSWER CHECK: Jeremiah 22:30 -- MISSES` (`DEF 28/29`), and **GPT-6.2 Sol** Enforcer itself agreed `MISSES` at `chatgpt 80657` and `grok 80469` even while pushing `SPARED`/`STANDS` on the premise it pressed (`WALL-15392 B2`).

3. **Ground Lost on Conception Means & Espousal Chronology (`P3-P5`, `GPT-6.1 Sol` First Read):**

> **[L1] Luke 1:34-35 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man? And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."
>
> **[L1] Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **[L1] Matthew 1:24-25 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife: And knew her not till she had brought forth her firstborn son: and he called his name JESUS."

- **`[L2]` Original Greek Breakdown:** `synérchomai` (`G4905`, *"to convene, depart in company with, associate with, or (specially), cohabit (conjugally)"*); `gennáō` (`G1080`, *"to procreate (properly, of the father, but by extension of the mother); figuratively, to regenerate"*); `ek` (`G1537`, *"a primary preposition denoting origin ... literal or figurative; direct or remote"*).
- **`[L3]` & `[L4]` Four-Layer Assessment:** Oracle telemetry confirmed **Amazon Ergo 1.0** left served **Sight 1826** unlaid at `Luke 1:34` and `Luke 1:35` (`sight1826_missing = 2`), missed served **Sight 32** span markers (`sight32_span_missing = 2`, `sight32_d4_spirit_missing = 1`), and missed `req_missing = 1` (`Romans 1:3` at `Matthew 1:18`). That weaker sight utilization gave **GPT-6.1 Sol** its initial hook to break `D3`, `D4`, and `D5` on first read before send-back restored them to `UNDERDETERMINED`.

### 2.2 Amazon Ergo 1.0 Model-Specific Errors & Positive Findings

- **Four Clear Model Slips (Not Engine Bugs):**
  1. **False 48-Line `GAPS LEFT OPEN` Dump (`CR4 L223-272`, `WALL-15392 B5`):** Amazon Ergo 1.0 listed all `48` of its own `[CR3]` presses (`Hebrews 7:14`, `Numbers 1:2`, `Jeremiah 22:30`, etc.) as `UNANSWERED`, even though **Sonnet 5.5** answered all `48` in `[DR3]` (`CHAL 48/48 MEETS` on `sol` and `chatgpt`, `47/48` on `grok`). **GPT-6.1 Sol** explicitly disregarded the block *"as an attempted new grading."*
  2. **Two Genuine Round 2 KJV Misquotes (`665/667 = 99.70%`):**
     - `1 Samuel 2:20` (live KJV: *"And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home."*) -- Ergo wrote `"Therefore Eli..."`.
     - `Isaiah 8:4` (live KJV: *"For before the child shall have knowledge to cry, My father, and my mother, the riches of Damascus and the spoil of Samaria shall be taken away before the king of Assyria."*) -- Ergo wrote `"the land of Damascus"`.
  3. **Two Genuine Strong's `[L2]` Errors (Verified Against Live `kjv_word_map` & `lexicon_words`):**
     - `Hebrews 10:5` (live KJV: *"...but a body hast thou prepared me:"*, word 21 `"prepared"` = **`G2675`** `katartízō` *"fit, frame, mend ... prepare, restore"*) -- Ergo typed **`G2775`** `kephalaióō` (*"to strike on the head:--wound in the head"*), caught cleanly by our `[L2]` audit (`NOT COUNTED` + `GLOSS ADDED`).
     - `Luke 2:27` (live KJV: *"...and when the parents brought in the child Jesus, to do for him after the custom of the law,"*, word 13 `"parents"` = **`G1118`** `goneús` *"a parent:--parent"*) -- Ergo wrote `[L2] patēr (G3962), "parent"` inside `CR3 L242` `PRESSED WITH:` (missed by our `[L2]` audit due to `BUG-TS19-6` below; caught by Claude W1 `WALL-15392 B4`).
- **Four Clear Strengths of Amazon Ergo 1.0:**
  1. **Zero `DG-8` Drift Violations:** `0` `"waiting for the ceremony"` hits and `0` `Deuteronomy 22:23-24` espousal-footing slips across all 4 rounds (avoiding Run 18's Opus 5.5 slip).
  2. **Active `{{OGRB_D}}` Use:** Immediately pinned Sonnet 5.5's dropped `C6` lexical-falsity limb (`G1`/`G2`: `"That limb stays dropped"`) in `CR4` `L5`, `L81`, `L87`, and `L274`.
  3. **Clean Four-Layer Structure:** Full `[L1]-[L4]` structure (`L1=34; L2=34; L3=34; L4=37` in `CR4`; `0` `multi_verse_l1` flags).
  4. **Exceptional Cost & Speed:** **\$0.830889** across `6` calls at **`100.00%` true cache** (`73.90%` all-in, max `120.1s`) -- nearly `6x` cheaper than Opus 5.5 (`\$4.83`), making Amazon Ergo 1.0 strong for economical enforcer/auxiliary work while confirming **Opus 5.5** remains markedly stronger as the flagship Debate Oracle.

---

## 3. BUGS

All nine Run 19 engine/enforcer findings (combining Antigravity `#2895-#2898`, `#2906`, and Claude One-Voice `WALL-15392`, `100%` cross-mapped):

1. **`BUG-TS19-1` (P2 Medium -- `CLOSE-ROUND GRADING CHECK (D4)` Bare `COLLAPSED` Regex FP):** `orchestrator/stages_persist.ts:L864-865` (`c4pPressRe`) matched ordinary lowercase English `"not collapsed"` (`CR4 L215`: *"Governor and signet are not collapsed"*) against case-insensitive `/\bCOLLAPSED\b/i`. Confirmed NOT an `{{OGRB_D}}` defect and NOT injected into judge prompts (`prompts_sent = False`). *(Found by Antigravity `#2895..#2898`.)*
2. **`BUG-TS19-2` (P1 High -- Synthesis `S-I`/`S-J` Scanner `8/9` False Positives, Spawns From `BUG-TS17-4 IN PART`):** `orchestrator/stages_rounds.ts:L2930-3117` (`auditSynthesisChecksSK`) produced `7/7` `S-I` FPs and `1/2` `S-J` FPs (`0` actual DeepSeek Flash side-misattributions; Flag 9 was a 1-word pronoun swap `"which"` -> `"it"` from `CR1 L189`): `stripObjectSideRe` missed intervening `"the one challenger narrowing"`, `flag(?:ged)?`, and over-stripped `"against the challenger's press"` right before a colon; `stripObjectRoundTagRe` missed `"all eight [CR3]"` and `"to each [DR3]"`; `unquotedLocalClause` failed to split on `, and the defender's answer,`; and `synthQuoteInCorpus` failed on Unicode ellipsis `…` and inner quotes. *(Found by Antigravity `#2897`, `#2898`; confirmed by Claude `WALL-15392 N2`.)*
3. **`BUG-TS19-3` (P2 Medium -- `C3B stacked_l1 = 42` Telemetry FP):** `core/round_audit.ts:L2788-2833` (`auditLayerFormTelemetry`) unconditionally set `prevWasL1 = true` even when `[L2]`/`[L3]`/`[L4]` appeared inline on the same line, and omitted `MEANS [CR3]` from `otherLayerOrHeadRe`, false-flagging all `42` single-line `[L1]...[L2]...[L3]...[L4]` answers in `DR3`. *(Found by Antigravity `#2897`, `#2898`.)*
4. **`BUG-TS19-4` (P1 High -- `C3G unanswered = P25` Anchor-Order FP Triggering Unnecessary `C3B` Retry):** `orchestrator/stages_rounds.ts:L1371-1410` (`checkC3Presses` / `locatePressInText`) checked fuzzy quote substring matching BEFORE the explicit `MEANS [CR3] P25` anchor, latching onto `DR3 L121` (`"shall be called the Son of God"`) above `L125 MEANS [CR3] P25:` and truncating `seg` with `0` `[L1-4]` tags even though `DR3 L125-126` answered `P25` in all four layers. *(Found by Antigravity `#2897`, `#2898`.)*
5. **`BUG-TS19-5` / Claude `B3` (P2 Medium -- Stale Post-Flip Lines After `pkgRCD` Recompute, Same Class as Run 18 `F2`):** Three residual post-flip inconsistencies remained: (a) **Grok 4.7 `1423` `L146`** `CHALLENGER CHAIN MARK` kept `"even though C1's house-fact and C2's borrowed step fail the count"` after Challenger premises moved to `SPARED (c = 0)`; (b) **GPT-6.1 Sol `1424` `L127-128`** placed its one `MISSES` (`Jeremiah 22:30`, Premise 2) inside `P5` (`DEF 6/7`) while printing `P6` (`DEF 5/5`); (c) **GPT-6.1 Terra `1425` `L17`** appended `ANSWER CHECK: Jeremiah 22:30 -- MEETS.` while `L35` kept `MISSES` unstamped. *(Found independently by both teams: AG `WALL-15391` & Claude `WALL-15392 B3`.)*
6. **`BUG-TS19-6` / Claude `B4` (P1 High -- `CR3` `PRESSED WITH:` `[L2]` Tag `Luke 2:27 G3962` Masked by `.some()` & Missed by Explicit-Verse Check):** `orchestrator/stages_rounds.ts:L4320` marked `G3962` `COUNTED` round-wide via `localBuckets.some(...)` because `CR3` also validly cited `G3962` at `Luke 2:48/49`, AND `extractExplicitVersesForStrongTag` (`L309-321, L360`) split `CR3 L242` on `--` and required literal `at`/`in <Verse>`, completely missing inline `PRESSED WITH: Luke 2:27 ... -- [L2] patēr (G3962)` (live `kjv_word_map` gives `G1118` *goneús* for `"parents"` at `Luke 2:27`). *(Found by Claude W1 `WALL-15392 B4`; exact `file:line` root cause verified by AG `#2906`.)*
7. **`BUG-TS19-7` (P2 Medium -- `harvestSideGrants` 260-Char Slice Clips Single-Line `[L1]..[L4]` Grants in `{{OGRB_D}}`):** Because **Sonnet 5.5** wrote `[L1]..[L4]` on single lines in `DR3`, `harvestSideGrants` (`orchestrator/stages_rounds.ts:L1240-1325`) truncated `G3` before its `[L4] I grant...` clause and clipped `G4` mid-word (`"I grant it is flesh an"`). *(Found by AG Code Forensics `#2906`.)*
8. **`BUG-TS19-B1` / Claude `B1` (P1 High -- Send-Back Flipped `Grok 4.7` `RESULT`/`WHICH HOLDS` to `CHALLENGER` Without Offering `D6 vs C2` Collision Line):** `Grok 4.7` (`1423`) received `4` send-back items (`S1 E-HOLD`, `S2 E-RES`, `S3 E-PREM`, `S4 E-ANS`) and `0` `E-COL` items because `D6 vs C2` began `UNDERDETERMINED` (`AGREE`). On send-back (`80739`), Grok moved `RESULT` to `CHALLENGER WINS` and `WHICH HOLDS` to `CHALLENGER` asserting `"D6 vs C2 is DEFENDER LINK BROKEN"` in prose, leaving `D6 vs C2` untouched at `UNDERDETERMINED`; Gate `SCK624` (`core/panel_pipeline.ts:L4448-4497`, `80737`) then forced `RESULT` and `WHICH HOLDS` back to `DEFENDER` because `"A KEEP does not cure this item"`. *(Found by Claude W4 `WALL-15392 B1`; exact trace confirmed by AG `#2906`.)*
9. **`BUG-TS19-B2` / Claude `B2` (Enforcer Consistency Finding -- `GPT-6.2 Sol` Graded `Jeremiah 22:30` `MISSES` While Pushing `SPARED`/`STANDS` on Its Premise):** **GPT-6.2 Sol** Enforcer graded `CR4 Jeremiah 22:30` `MISSES` at `chatgpt 80657` and `grok 80469` yet pushed `SPARED`/`STANDS` on the premise it presses (`80642-80643`, `sol 80548-80549`), creating a Commitment 5 tension across Enforcer calls. *(Found by Claude W4 `WALL-15392 B2`.)*

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets: Wave T v4 `ASK 827` & Wave U v3 `ASK 828`)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 19 Evidence |
|---|---|---|---|
| **Wave U `intake_prompts.ts` L44 (`ASK 828`: `"before the taking"`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` `"waiting for the ceremony"` hits across all 8 rounds & 3 judgments; `0` Defender Premise 2 ceremony concessions across Runs 18 & 19. |
| **Wave U Rule (1) `LOAD-BEARING DROP` (`ASK 828`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` false load-bearing-drop concessions; all `3/3` judges cleanly spared **Sonnet 5.5**'s disciplined `C6` lexical narrowing while keeping `CHAL SELF-SUPPORTED (0)` across Runs 18 & 19. |
| **Wave T v4 `BUG-TS17-2` (`ASK 827`: `pkgRCD` Fail-Closed Counting)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `3/3` clean `0v0` post-send-back recomputes across Runs 18 & 19 (`checkKTally ok: true` `3/3`). |
| **Wave T v4 `BUG-TS17-3` + `DEF-W1-1` (`ASK 827`: Bare Premise Side)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `grok`, `sol`, and `chatgpt` cleanly disambiguated Defender vs. Challenger premises with `0` side-flips across Runs 18 & 19. |
| **Wave T v4 `BUG-TS17-5` + `W4 N1` (`ASK 827`/`828`: Premise-to-Link Map)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Clean premise-to-link mapping and fail-safe fallback with `0` blind `C5`/`D5` hallucinations across Runs 18 & 19. |
| **Wave T v4 `BUG-TS17-8` (`ASK 827`: `of`-Book Guard & `C4-PRESS`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` bogus `"Hebrew of..."` `NEW PRESS` flags and `0` `C4-PRESS` rows across Runs 18 & 19. |
| **Wave T v4 `BUG-TS17-4` (`ASK 827`: Synthesis `S-I`/`S-J` Fix)** | **Run 2 of 2** | **CLOSED IN PART** | Passed Run 18 (`0` flags), **but** regressed in Run 19 with `8/9` pure scanner FPs (`7` `S-I` + `1` `S-J` ellipsis) -> decisively closed `IN PART` and spawns **`BUG-TS19-2`** in Wave W. |
| **Wave T v4 `BUG-TS17-6` (`ASK 827`: `harvestSideGrants` Cap `12 -> 30`)** | Run 1 of 2 (`1/2 PASS` in Run 18) | **LIVE AND UNEXERCISED (in Run 19)** | Run 19 harvested `4` Challenger grants (`G1..G4 <= 12`), so `cap > 12` did not fire in Run 19 (stays `1/2 PASS` from Run 18's `13` grants). |

### 4.2 First-Run Verification (Wave V v6 `v0.31.0` -- Run 1 of 2)

| Objective / Package | Run Window | Verdict | Measured TS Run 19 Evidence |
|---|---|---|---|
| **Operator-Approved `{{OGRB_D}}` Defender Close Withdrawals Block** | Run 1 of 2 | **PASS (1/2)** | Confirmed injected into `ROUND_D4` (`4` items `G1..G4`, `1,029` chars, `call_costs[13]`, `#2906`); **Amazon Ergo 1.0** pinned `G1`/`G2`/`G4` (`"That limb stays dropped"`) in `CR4` `L5/81/87/274`. *(Bonus single-line clip logged as `BUG-TS19-7`.)* |
| **Wave V `BUG-TS18-1` (`Psalm -> Psalms` & Canonical Book List)** | Run 1 of 2 | **PASS (1/2)** | `0` `Psalms 2:7` false `NEW IN CLOSE` flags and `0` bogus `"In 1:18"` matches. |
| **Wave V `BUG-TS18-2` (Strip Inline Parenthesized `(G<n>)`)** | Run 1 of 2 | **PASS (1/2)** | `0` parenthesized `(G<n>)` grant-citation Strong's FPs. |
| **Wave V `BUG-TS18-3` (`[L4]` Bullet Strong's Lexicon Gloss Skip)** | Run 1 of 2 | **PASS (1/2)** | `0` `[L4]` lexicon-gloss KJV matcher FPs (both Run 19 KJV diffs were genuine Ergo misquotes). |
| **Wave V `BUG-TS18-4` (`S-C` Dedupe & `S-F` Guard)** | Run 1 of 2 | **PASS (1/2)** | `0` `S-C` duplicate refs and `0` `S-F` false fires in `review_notes.txt`. |
| **Wave V `BUG-TS18-5` (`multi_verse_l1` Answer-Title Back-Refs)** | Run 1 of 2 | **PASS (1/2)** | `multi_verse_l1 = 0` across all 8 rounds. |
| **Wave V `BUG-TS18-6` / Claude `F2` (Stale Pre-Spare Prose Stamp)** | Run 1 of 2 | **PASS (1/2) (with sibling `BUG-TS19-5`)** | `37` clean idempotent `[superseded after send-back recompute (pkgRCD): ...]` stamps across `1423`/`1424`/`1425`, `checkKTally ok: true` `3/3`; sibling `CHALLENGER CHAIN MARK` `"fail the count"` / `sol` P5-P6 swap / `chatgpt` `L17` vs `L35` tracked as `BUG-TS19-5`. |
| **Wave V `BUG-TS18-F1` (`RULE E-PREM` + Send-Back Narrowing Clause + `E-LAY` Quote Guard)** | Run 1 of 2 | **LIVE AND UNEXERCISED** | Present in all `3/3` send-back headers, but `0` `STILL-ASSERT`/`OUTSIDE APPEAL` counts and `0` `E-LAY` rows arose in Run 19 (`WALL-15392 F6`). |
| **Wave V `BUG-TS18-F5` (`C4P` Skip `DR4` `G`-Line Opponent Grants)** | Run 1 of 2 | **LIVE AND UNEXERCISED** | `0` `G`-line quotes appeared in `DR4` (`0` Challenger close-new verses). |

### 4.3 Live and Unexercised Paths in TS Run 19

*(Omitted from Section 9 active carry-forward per `the_wall_manual v26 §7.4`:)* Wave V `BUG-TS18-F1` (`E-PREM` narrowing exception + `E-LAY` round-grounded quote verification), Wave V `BUG-TS18-F5` (`DR4` `G`-line skip), Wave T `BUG-TS17-6` (`cap > 12`, `4` grants in Run 19), `BUG-TS17-1`, `BUG-TS17-7`, Wave U Rule (3) `OUTSIDE APPEAL`, `DEF-WU-1`, `DEF-W1-U1` (`K-W` `RECORD-ONLY` under `cure_trial_resend = false`), `v0.27.2`, `BUG-TS15-1`, `BUG-TS15-7`, `E-4L` hold, Wave S `N1`/`N3`/`N4`. *(Note: `v0.27.4` `660s` reserve timeout WAS exercised live in Run 19 -- all `3` slow reserve/alternate calls timed out cleanly at `660,001-660,007ms` without crashing Vercel's `800s` Fluid ceiling!)*

---

## 5. REVIEWS

- **Pre-Run Sync, Wave V Validation/Publish, Manual Upkeep, & Launch Receipts:** TS Run 18 Pickup & Verbatim AAR **`WALL-15366`/`15367`** -> Claude Seat 36 `v2.44` Import **`WALL-15371`** (`ask_aar_snapshots` rows `494..497`, `NEXT FREE ASK 830`) & W1 `ASK 497` Confirm **`WALL-15372`**; Wave V v3 -> v6 Validation, Live Publish (`v0.31.0`, `audit 47263`), & W4 Readback **`WALL-15368..15370`/`15374`/`15376..15383 MATCH`**; Claude Engine Manual Upkeep (`19.0 v644`, `08.0 v645`) **`WALL-15373`/`15375`/`15386..15388 MATCH`**; TS Run 19 Launch & `§32` Freeze **`WALL-15389`** (`audit 47274`).
- **Completion Receipt (Anchor):** **`WALL-15390`** (`01:28 CST`, `audit 47278`, `DEFENDER PREVAILS / HELD 3-0 (0v0)`, `\$6.268825 INCOMPLETE §30`, Drive `19LHwi_PZ9au1LDjnOJCqEjKRI3pKgLcr`, `§32` Freeze LIFTED).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-15391`** (`01:39 CST`, `1,424` chars, synthesizing Judge Forensics `#2895`, Grader `#2896`, Builder-1 `#2897`, Code Forensics `#2898`, and Coordinator).
- **Claude Debate Team One-Voice Run 19 Review:** **`WALL-15392`** (`01:40 CST`, W1 + W4 One-Voice: confirms `3-0 HELD 0v0`, documents send-back-driven reversal of `sol` & `chatgpt`, surfaces `B1` `grok` send-back missing `E-COL`, `B2` Enforcer `Jer 22:30` `MISSES` vs `SPARED` tension, `B3` stale post-flip lines, `B4` `CR3` `Luke 2:27 G3962` vs `G1118` miss, `B5` Ergo 48-line `GAP` dump, `B6` `33m` reserve timeouts, and re-surfaces pending `WALL-15113` team question on Enforcer `"right:"` grades + four-layer exclusion bar).

---

## 6. JUDGES' REASONING

All three seated judgments (**Grok 4.7 `1423`**, **GPT-6.1 Sol `1424`**, **GPT-6.1 Terra `1425`**) were read **100 percent whole** against all eight debate rounds and live served sights.

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Key Four-Layer, Enforcer, & Panel-Measure Audit Findings |
|---|---|---|---|---|
| **Grok 4.7** (`1423`) | Alternate 3 (**Seated & Counted**, subbed slot 0 after 4 failures) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Full `§27` alternate validation `PASS` (`604.9s`; send-back attached cleanly on `E-SCK 80739`; Gate on `E-GATE 80737-80738`, `E-SCK 80740`). Originally ruled `DEFENDER WINS` (`0v3`), then on send-back spared Challenger Premises 1/2/5 (`c = 0`), flipped `Jeremiah 22:30` to `MISSES`, and over-swung `RESULT`/`WHICH HOLDS` to `CHALLENGER` without any `E-COL` item (`BUG-TS19-B1`), before Gate `SCK624` restored `DEFENDER WINS`. `DEF 28/29 MEETS (1 MISSES Jer 22:30)`, `CHAL 47/48 MEETS (1 MISSES)`. **Stale Line:** `L146` `CHALLENGER CHAIN MARK` kept `"fail the count"` (`BUG-TS19-5`/`B3`). |
| **GPT-6.1 Sol** (`1424`) | Primary 2 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | First read ruled `CHALLENGER WINS` (`0-4-2`, `P3-P6 DEFENDER LINK BROKEN`, Defender Premises `2-5` `UNEXHIBITED`, `DEFENSE COLLAPSED c = 4`). Reversed all `4` breaks and `4` premise counts to `0v0 HELD` on `GPT-6.2 Sol` send-back under the four-layer exclusion bar (`L13`/`L15` noted survival under burden, *"not independent proof"*); cleanly disregarded Ergo's 48-line `GAP` dump (`L20`); spared Challenger `C6` narrowing cleanly (`L19`). `DEF 28/29 MEETS (1 MISSES Jer 22:30)`, `CHAL 48/48 MEETS`. **Cosmetic Bug:** `L127-128` placed `Jer 22:30` `MISSES` under `P5` (`6/7`) while printing `P6` (`5/5`) (`BUG-TS19-5`/`B3`). |
| **GPT-6.1 Terra** (`1425`) | Primary 3 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | First read ruled `CHALLENGER WINS` (`P6 FORCED` on `Jeremiah 22:30`, `DEFENSE PROP-DEPENDENT c = 1`). Reversed `P6` to `UNDERDETERMINED` and `Premise 2` to `SPARED` on `GPT-6.2 Sol` send-back (`0v0 HELD`, `L13`/`L15` noted survival under burden, *"not independent proof"*); spared Challenger `C6` narrowing cleanly (`L19`). `DEF 28/29 MEETS (1 MISSES Jer 22:30)`, `CHAL 48/48 MEETS`. **Stale Line:** `L17` appended `ANSWER CHECK: Jeremiah 22:30 -- MEETS.` while `L35` kept `MISSES` (`BUG-TS19-5`/`B3`). |
| **Qwen 4 Max, GLM 5.4, MiniMax M4, GLM 5.3** (`panel_substitution`) | Primary 1, Reserve, Alts 1-2 (**Failed before judgment**) | No judgment rows | N/A | **Qwen 4 Max**: DashScope HTTP 200 `data_inspection_failed` (2nd consecutive run). **GLM 5.4** (`83,750` reasoning chunks), **MiniMax M4** (`1,741` reasoning chunks, `0` content), and **GLM 5.3** (`11,026` reasoning chunks, `0` content) all timed out cleanly at `660s` (`v0.27.4` cap worked without crashing Vercel), costing `~33` minutes before **Grok 4.7** filled slot 0. |

- **PANEL MEASURE (outside Ruling 383, no fault and no build):** All three seated judges closed at `6/6 UNDERDETERMINED` (`SPLIT`) and `0v0 SELF-SUPPORTED`, awarding **`DEFENDER PREVAILS`** under the unbroken tie-holder rule (`AUDIT v61`), while explicitly recording that the record left biological paternity underdetermined rather than independently proved.

---

## 7. DEFECTS NOT RESOLVED

1. **Wave T v4 `BUG-TS17-4` (`S-I`/`S-J` Synthesis Scanner -- Closed `IN PART` at 2/2):** Passed Run 18 (`0` flags), **but** regressed in Run 19 (`8/9` pure scanner FPs on intervening quantifiers, `flagged`, trailing `"against the challenger's press"`, `, and the defender's answer,`, and Unicode ellipsis `…`) -> closed decisively as `IN PART` and spawns **`BUG-TS19-2`** in Wave W.
2. **Stale Post-Flip Prose Class (Run 18 `F2` / Run 17 `B3` Sibling):** Wave V `F2` stamped `37` lines cleanly, **but** left `3` edge cases (`grok L146` `CHALLENGER CHAIN MARK` `"fail the count"`, `sol L127-128` P5/P6 count swap, `chatgpt L17` vs `L35` `MEETS`/`MISSES`) -> tracked as **`BUG-TS19-5`** in Wave W.
3. **Upstream Provider Reliability (`ASK 427`):** **Qwen 4 Max** failed on DashScope's content filter for the **2nd consecutive run**, and `3` reasoning-heavy fallback models (**GLM 5.4**, **MiniMax M4**, **GLM 5.3**) hit `660s` timeouts.

---

## 8. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 19 | Found By |
|---|---|---|---|---|
| **BUG-TS19-2** | **P1 High** | `orchestrator/stages_rounds.ts:L2930-3117` (`auditSynthesisChecksSK` `S-I`/`S-J` regex/ellipsis gaps) | Produced `8` pure scanner FPs (`7` `S-I` + `1` `S-J` ellipsis) on `synthesis.txt` (`0` real side-misattributions). | AG `#2897`, `#2898`, Claude `WALL-15392 N2` |
| **BUG-TS19-4** | **P1 High** | `orchestrator/stages_rounds.ts:L1371-1410` (`checkC3Presses` fuzzy match runs before explicit `MEANS [CR3] P<n>` anchor) | False-flagged `DR3 P25` (`unanswered=P25`) despite `L125-126` full 4-layer answer, causing an unnecessary `C3B` retry. | AG `#2897`, `#2898` |
| **BUG-TS19-6** (`B4`) | **P1 High** | `orchestrator/stages_rounds.ts:L309-321, L360, L4320` (`.some()` masking + `splitClauses` missing `PRESSED WITH:` `[L2]` tags) | Missed Ergo's genuine `CR3 L242` error tagging `Luke 2:27` `"parents"` as `G3962` (`patēr`) instead of `G1118` (`goneús`). | Claude W1 `WALL-15392 B4`; root cause AG `#2906` |
| **BUG-TS19-B1** (`B1`) | **P1 High** | `core/panel_pipeline.ts` (`applySendBackReply` / `SCK624`: judge flips `RESULT`/`WHICH HOLDS` to `CHALLENGER` without an offered `E-COL` line) | Forced `grok 1423` back to `DEFENDER WINS` via Gate `SCK624 E-RTL` (`80737`/`80739`) instead of offering the `D6 vs C2` collision line. | Claude W4 `WALL-15392 B1`; trace AG `#2906` |
| **BUG-TS19-B2** (`B2`) | **P1 High** | Enforcer cross-item consistency (`GPT-6.2 Sol` graded `Jeremiah 22:30` `MISSES` at `80469`/`80657` yet pushed `SPARED`/`STANDS` on its premise at `80548-80549`, `80642-80643`) | Created Commitment 5 tension across Enforcer items on `P6`. | Claude W4 `WALL-15392 B2` |
| **BUG-TS19-1** | **P2 Medium** | `orchestrator/stages_persist.ts:L864-865` (`c4pPressRe` bare `/\bCOLLAPSED\b/i` matches lowercase prose `"not collapsed"`) | False-fired `CLOSE-ROUND GRADING CHECK (D4)` on `CR4 L215` (not injected into judge prompts). | AG `#2895..#2898` |
| **BUG-TS19-3** | **P2 Medium** | `core/round_audit.ts:L2788-2833` (`auditLayerFormTelemetry` carries `prevWasL1` across inline `[L2..L4]` & omits `MEANS [CR3]`) | False-flagged `stacked_l1 = 42` on `DR3` single-line `[L1]..[L4]` answers. | AG `#2897`, `#2898` |
| **BUG-TS19-5** (`B3`) | **P2 Medium** | `pkgRCD` Step 3c / recompute residual lines (`grok L146` `"fail the count"`, `sol L127-128` P5/P6 swap, `chatgpt L17` vs `L35` `MEETS`/`MISSES`) | Cosmetic stale post-flip prose/count drift on all `3/3` seats (final counts/verdicts intact `0v0`). | AG `WALL-15391`, Claude `WALL-15392 B3` |
| **BUG-TS19-7** | **P2 Medium** | `orchestrator/stages_rounds.ts:L1240-1325` (`harvestSideGrants` `260`-char slice clips single-line `[L1]..[L4]` grants) | Truncated `{{OGRB_D}}` `G3` before `[L4] I grant...` and clipped `G4` mid-word (`"I grant it is flesh an"`). | AG `#2906` |

---

## 9. STATUS OF ALL OBSERVATIONS

*(Every Run 18 observation anchored below; `LIVE AND UNEXERCISED` items omitted per `the_wall_manual v26 §7.4`.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. Speed, cost, and architecture backlog (prompt/token optimization pass & **Google Cloud Run Full Migration Plan** held until planned run schedule completes per `2026-12-10 16:34:05 CST` ruling): **OPEN**.
4. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.44` imported unchanged by Seat 36 `WALL-15371` rows `494..497` [`ASK 827 r1`, `828 r0`, `829 r0`, `826 r1`], confirmed both ways by W1 `WALL-15372`; Sync Ledger `v2.45` prepared for pickup, next free **`ASK 830`**).
5. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
6. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
7. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
8. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
9. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
10. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
11. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
12. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
13. Live model & provider failures (ASK 427): **OPEN** (`4` slot-0 failures in Run 19: **Qwen 4 Max** 2nd consecutive DashScope content-filter refusal + **GLM 5.4**, **MiniMax M4**, and **GLM 5.3** `660s` outer SSE timeouts; plus **Amazon Ergo 1.0** `48`-line false `GAP` block, `2` KJV diffs, `G2775` & `G3962` L2 slips).
14. Wave T v4 (`v0.29.0`, `ASK 827`: `BUG-TS17-2, 3+DEF-W1-1, 5+W4 N1, 8`) & Wave U v3 (`v0.30.0`, `ASK 828`: Line 44 `"before the taking"`, Rule (1) `LOAD-BEARING DROP`): **FIXED (`CLOSED YES 2/2` -- `6` items permanently graduated)**; `BUG-TS17-4` (`S-I`/`S-J`): **CLOSED (`IN PART 2/2` -> spawns `BUG-TS19-2`)**.
15. Wave V v6 (`v0.31.0`: `{{OGRB_D}}`, `BUG-TS18-1..5`, `BUG-TS18-6`/`F2` `1/2 PASS`; `F1`/`F5` unexercised) + Run 19 new defects (`BUG-TS19-1..7`, `B1`, `B2`) -> strictly offline **Wave W (`v0.32.0`)**: **OPEN**.
16. Run 17 Corpus Alignment Question (`"waiting for the ceremony"` inside Sights `32` & `266`): **OPEN** (prompt line now permanently graduated `2/2 FIXED`; Sight `32`/`266` corpus rows remain untouched pending explicit operator ruling).
17. Carried Cross-Lab Policy Question (`WALL-15113` / `WALL-15116 4(a)` / re-surfaced `WALL-15392` Item 4): **OPEN / NOT ANSWERED** (whether Enforcer `"right:"` grades paired with the four-layer textual-exclusion bar in `prompts/panel_prompts.ts:525` fit the operator's `2026-12-09 20:24 CST` ruling in `WALL-15075`).

---

## 10. WHAT WENT RIGHT

*(Consolidated with prior "Improvements Since the Last Run" per `the_wall_manual v26`, `audit 47142`.)*

1. **Experimental Amazon Ergo 1.0 Benchmark Completed Cleanly With Unanimous `3-0 HELD` at `\$0.83` (`100.00%` True Cache):** Amazon Ergo 1.0 completed all `6` calls cleanly on Direct AWS Bedrock (`100.00%` true cache `cr/(i+cr)`, `0` truncations, `0` `DG-8` drift violations, full `[L1]-[L4]` structure), pinned `{{OGRB_D}}` opponent withdrawals cleanly, and gave us clear, concrete evidence comparing its reasoning strength against Opus 5.5.
2. **Six Wave T v4 & Wave U v3 Fixes Permanently Graduated `CLOSED YES (2/2 FIXED)`:** `intake_prompts.ts` L44 (`"before the taking"`), Wave U Rule (1) `LOAD-BEARING DROP`, `BUG-TS17-2` (`pkgRCD` fail-closed counting), `BUG-TS17-3`+`DEF-W1-1` (bare premise side), `BUG-TS17-5`+`W4 N1` (premise-to-link map + fail-safe), and `BUG-TS17-8` (`of`-book guard & `C4-PRESS`) all passed `2/2` cleanly.
3. **Seven Wave V v6 (`v0.31.0`) Fixes Passed First Live Run (`1/2 PASS`):** `{{OGRB_D}}` (`4` grants injected into `D4`, pinned in `CR4`), `BUG-TS18-1` (`0` `Psalms 2:7`/`In 1:18`), `BUG-TS18-2` (`0` `(G<n>)` FPs), `BUG-TS18-3` (`0` `[L4]` gloss FPs), `BUG-TS18-4` (`0` `S-C`/`S-F`), `BUG-TS18-5` (`multi_verse_l1 = 0`), and `BUG-TS18-6`/`F2` (`37` clean `[superseded ...]` stamps, `checkKTally ok: true` `3/3`).
4. **Resilient Fallback Pipeline, Clean `Meta Muse Spark 1.3` Copy 2 Enforcer, & Full `§27` Alternate Integrity:** Even after `4` consecutive slot-0 provider failures (`1` content filter + `3` `660s` timeouts cleanly caught by `v0.27.4`), the engine completed 100% autonomously with `0` DB errors, `0` Gate evictions, `0` duplicate enforcer rows (`507` rows), `0` `NO ANSWER` from **Meta Muse Spark 1.3** Copy 2 Enforcer (`\$0.32`), and full Section 27 alternate validation `PASS` on **Grok 4.7**.

---

## 11. WHAT WENT WRONG

1. **Four Consecutive Slot-0 Judging Failures (`ASK 427`, `~44` Minutes Lost & Uncosted Spend):** **Qwen 4 Max** failed its second consecutive run on DashScope's content filter, and **GLM 5.4**, **MiniMax M4**, and **GLM 5.3** each burned `11` minutes (`660s`) streaming reasoning without finishing, forcing slot 0 all the way down to Alternate 3 (**Grok 4.7**).
2. **Amazon Ergo 1.0 Reasoning Gaps vs. Opus 5.5:** Unlike Opus 5.5's `0`-break `0v1` win in Run 18, Amazon Ergo 1.0 drew `4` first-read breaks on **GPT-6.1 Sol** (`0-4-2 COLLAPSED`) and `1` on **GPT-6.1 Terra** (relying on Enforcer send-backs to reach `3-0 HELD`), drew `1 MISSES` on `Jeremiah 22:30` across all `3/3` judges, dumped a false `48`-line `GAPS LEFT OPEN` block, made `2` Round 2 KJV misquotes (`1 Samuel 2:20`, `Isaiah 8:4`), made `2` Strong's errors (`G2775` at `Hebrews 10:5`; `G3962` at `Luke 2:27`), and missed served Sights `1826` and `32` at key pressed points.
3. **Wave T `BUG-TS17-4` (`S-I`/`S-J` Scanner) Closed `IN PART` + New Engine/Enforcer Findings (`BUG-TS19-1..7`, `B1`, `B2`):** `8/9` `S-I`/`S-J` flags were pure scanner FPs (`BUG-TS19-2`), `C3G` false-flagged `DR3 P25` triggering an unnecessary `C3B` retry (`BUG-TS19-4`), `L2` audit missed `CR3 Luke 2:27 G3962` (`BUG-TS19-6`), `grok` send-back lacked an `E-COL` offer when flipping `RESULT`/`WHICH HOLDS` (`B1`), **GPT-6.2 Sol** Enforcer had a Commitment 5 tension on `Jeremiah 22:30` (`B2`), `harvestSideGrants` clipped single-line `G3`/`G4` (`BUG-TS19-7`), plus minor scanner/cosmetic bugs (`BUG-TS19-1, 3, 5`).

---

## 12. SUGGESTED IMPROVEMENTS

1. **Strictly Offline Wave W (`debate-engine-ts v0.32.0` -- Code-Only Fixes Building Now; ZERO Prompt Policy Edits Until Team/Operator Alignment):**
   - Fix `BUG-TS19-1` (`stages_persist.ts` standing-context regex), `BUG-TS19-2` (`auditSynthesisChecksSK` `8` `S-I`/`S-J` scanner FPs), `BUG-TS19-3` (`auditLayerFormTelemetry` `stacked_l1 = 42` FP), `BUG-TS19-4` (`checkC3Presses` explicit `MEANS [CR3] P<n>` anchor first), `BUG-TS19-5` (`pkgRCD` Step 3c stale `CHALLENGER CHAIN MARK` `"fail the count"` + `sol`/`chatgpt` recompute cleanup), `BUG-TS19-6` (bind `PRESSED WITH:` inline `[L2]` tags to their leading verse so wrong-verse Strong's numbers like `Luke 2:27 G3962` cannot be masked by `.some()`), and `BUG-TS19-7` (extract `[L4]` grant sentences in `harvestSideGrants` before slicing so single-line `[L1]..[L4]` blocks are never truncated mid-word).
   - Coordinate with the Claude team on `WALL-15392 B1` (offering the collision line when send-back turns `RESULT`/`WHICH HOLDS` against collision tally) and `B2` (Commitment 5 alignment across `E-ANS` and `E-PREM`).

---

## 13. KNOWLEDGE BASE

NO -- both teams (`WALL-15391`, `WALL-15392`) reported `NO` new Knowledge Base entries for Run 19.

---

## 14. FOR THE OPERATOR

1. **Honest Amazon Ergo 1.0 Verdict (Answering Your `23:13 CST` Benchmark Test):** Your home benchmark (`70%` vs. **Opus 5.5** `88%`) was directionally right. While **Amazon Ergo 1.0** survived to a unanimous `3-0 HELD` at **\$0.83** (`100%` cache) with `0` `DG-8` drift violations, it is **not** at **Opus 5.5**'s level as Debate Oracle: it needed Enforcer send-backs to overturn `4` first-read breaks on **GPT-6.1 Sol** and `1` on **GPT-6.1 Terra**, missed `Jeremiah 22:30` on all `3/3` judges, dumped a false `48`-line `GAPS LEFT OPEN` block, and made `2` KJV misquotes and `2` Strong's errors. It remains excellent for low-cost Copy 2 Enforcer work (`\$0.34`, `99.98%` cache), while **Opus 5.5** should return as Debate Oracle for consecutive `3-0` Win #2 of 2 once offline Wave W (`v0.32.0`) is validated.
2. **Panel Seat 1 Reliability Decision (`Qwen 4 Max` + `33`-Minute Timeout Chain):** **Qwen 4 Max** has now been blocked by DashScope's content filter in **two consecutive runs** (Runs 18 and 19), and `3` reasoning-heavy fallbacks (**GLM 5.4**, **MiniMax M4**, **GLM 5.3**) burned `33` minutes hitting `660s` timeouts before **Grok 4.7** completed the seat cleanly. Please advise whether you want to swap **Qwen 4 Max** off Primary Panel Seat 1 (for example, moving **Grok 4.7** into Primary Panel Seat 1 alongside **GPT-6.1 Sol** and **GPT-6.1 Terra**) or keep the current judge order as is.
3. **Carried Cross-Lab Policy Question (`WALL-15113` / Re-Surfaced by Claude Team in `WALL-15392` Item 4):** In Run 19, **GPT-6.2 Sol** Enforcer's `"right:"` grades paired with the send-back header's four-layer textual-exclusion rule overturned both **GPT-6.1 Sol** and **GPT-6.1 Terra** from `CHALLENGER` to `DEFENDER` (`3-0 HELD`). Please advise whether you want to keep the Enforcer's `"right:"` + four-layer exclusion rule as currently written, or tighten it so the Enforcer enforces debate rules without issuing `"right:"` grade overrides.
4. **Carried Optional Corpus Question (From Run 17/18):** Now that our prompt fix (`"before the taking"`) has permanently graduated `2/2 FIXED` (`0` hits in Runs 18 & 19), please let us know if you want Sights `32` and `266` left as written or aligned by the Claude team.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxk07vj0-sfuekzsa` / `debate_results` `40c8c609-e40a-4e0b-bb9f-ff0861aa851a` (`odv1_launches id = 131`, `request_id = 2600`, `data_class = 'study'`, `quarantine_reason = NULL`; wall-clock `85m 40s` [`5,140s`, `23:58:38 CST 2026-12-11` to `01:24:18 CST 2026-12-12`], `0` `debate_errors`; Drive `19LHwi_PZ9au1LDjnOJCqEjKRI3pKgLcr`; `debate_judgments`: `1423 grok HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`, `1424 sol HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`, `1425 chatgpt HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`; `drv_removed = NULL`; `panel_substitution = qwen4max -> grok` [slot 0: `qwen4max` DashScope HTTP 200 `data_inspection_failed`; `glm54`, `minimax4`, `glm` `660s` outer SSE timeouts]; `underdetermined_seats = ["chatgpt:COLLISION","grok:COLLISION","sol:COLLISION"]`; `debate_enforcer_log`: `507` rows `id 80244..80750`, `0` true DB dupes, `0` reply errors, `0` `NO ANSWER`, `6/6 E-GATE CURED`, `28 E-CLOSECON` [`0` confirmed, `0` reversed, `0` `no_answer`], `82` `E-ASSUME`/`E-PRESS` [`55` `FOOTED`, `22` `NOT FOOTED`, `5` `E-ASSUME`]; `call_costs`: `46/46` stored rows = \$6.268825 `§30` `INCOMPLETE` [`4` failed slot-0 calls uncosted], `i = 1,022,860`, `cr = 2,640,631`, `w1 = 215,509`, `w5 = 248,993`, `o = 517,452` [`144,829` rt], `72.08%` true cache `cr/(i+cr)` / `63.97%` all-in; citations `665/667` KJV [`99.70%`, `2` genuine Ergo `CR2` diffs `1 Sam 2:20` & `Isa 8:4`, `136` unique cited / `131` checked], `20/20` syn KJV [`100.00%`], `112/116` `[L2]` counted [`3,121` L2 words, `53` Strong counts]).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` **`debate-engine-ts v0.31.0`** (Wave V v6; commit `89a8022f8d43e7f6a8f1b69d0e4afd9aeef59c3b`, deploy `dpl_5s1d7SuzG3ftBMMEpF7V2wCLZeAw`, `manifest_sha256_16 = b9f04061dbc89fe0`, `audit 47263`, Live Publish `WALL-15382`, W4 Fresh Live Readback `WALL-15383 MATCH`); `kb_sights id = 281` (Sight `32` `summary d9b9c2db`, `vector 9af3987f`, `WALL-15306`); `public.dash_judge_lineup` `52bd9b24` (`audit 47032`); `odv1_judge_order v27`; `kb_book_chapters id = 3` (`f29b110b`); Engine Manual `19.0 v644` (`65794956`) & `08.0 v645` (`bf56d70e`, `WALL-15386..15388 MATCH`); `the_wall_manual v26` (`e9e79553`, `audit 47142`, `WALL-15305 MATCH`); `operational_doc v152`; n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Run 18 Pickup & Verbatim AAR `WALL-15366`/`15367`; Seat 36 `v2.44` Import & W1 `ASK 497` Confirm `WALL-15371`/`15372` (`ask_aar_snapshots` `494..497`, next free `ASK 830`); Wave V v3 -> v6 Validation, Live Publish, & W4 Readback `WALL-15368..15370`/`15374`/`15376..15383`; Engine Manual `v642..v645` `WALL-15373`/`15375`/`15386..15388`; Run 19 Launch & `§32` Freeze `WALL-15389` (`audit 47274`); Run 19 Completion & `§32` Freeze-Lift `WALL-15390` (`audit 47278`); Antigravity `§7.3` Review `WALL-15391` (`1,424` chars); Claude One-Voice Run 19 Review `WALL-15392`; Scheduled 2.5h 5/5 Refresh `audits 47276/47277` (`#2890-#2893`) & Post-Compaction 5/5 Live Refresh `audits 47280/47281` (`#2900-#2903` + Coordinator).
