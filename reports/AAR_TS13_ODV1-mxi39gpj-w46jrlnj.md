# After Action Report: Thirteenth Live TypeScript Debate Engine Run (`v0.24.0`, Combined Wave N v4 + Wave O v2)

> [!IMPORTANT]
> **Headline Result:** Live TypeScript Run 13 (`ODV1-mxi39gpj-w46jrlnj`) on combined **Wave N v4 + Wave O v2 (`debate-engine-ts v0.24.0`)** completed 100% autonomously in **83m 26s** with **`OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD (3-0 unanimous)`**, **all 3 primary judges seated (`Qwen 4 Max`, `GPT-6.1 Sol`, `GPT-6.1 Terra`), 0 alternates, 0 gate removals, 0 truncations, 0 DB errors, and 0 Defender conceded links across all 3 seats**. Per the operator's `2026-12-10 17:20:21 CST` ruling (*two consecutive 3-0 wins required; Run 12's 2-1 Held does not count toward the streak*), **Run 13 is consecutive 3-0 Win #1 of 2**. Stored cost was **\$5.256855 COMPLETE (`Operational Document §30`: exact across 38 of 38 priced calls, 0 unpriced calls, `38/38` `finish_reason = "stop"`)** at **64.02% true overall prompt caching** (`2,891,926 / 4,517,353` input tokens). **Five Prior Wave M Fixes Permanently Graduated `CLOSED YES (2/2 FIXED)`:** **Phase-Level Enforcer Role Reminders** (`95.65%` warm **GPT-6.2 Sol** prefix cache, `0` drift), **Claude `P1` Joined `Matthew 1:24-25` First** (`100%` across `D2`/`D3`/`D4`), **Claude `P4` `finish_reason` Persistence** (`38/38` calls, `3/3` judgments), **Wave M `BUG-TS11-ROUND-TALLY-DEADLOCK`** (Pure Tally + Option A `3(b)` + `V2`, `19/19` `E-TALLY AGREE`, `3-0 HELD`), and **Claude `B7` Synthesis `[CR3]`/`[DR3]` Tags** (`0` swaps across Runs 12 & 13). **Major Wave N v4 & Wave O v2 First-Run Wins (`1/2 PASS`):** Wave N Step `5c` synced `ROUND TALLY` / `TALLY TOTAL` / `FINAL` cleanly on all `3/3` seats (`BUG-TS12-1` PASS), `BUG-TS12-5` cleared `NEW IN CLOSE` (`R4: 0 new`), `BUG-TS12-6` restored Synthesis Section 3 and `[CR3]` `MEANS` tags, and Wave O moved **MiniMax M4** to lay fresh served witnesses in Rounds 2-3 (`Numbers 1:2, 1:18`, `Luke 2:27`, `Psalm 8:4`; `Sight 266` `0 -> 20`, `Genesis 38:24-25` `0 -> 20`, `1 Corinthians 15`/`Hebrews 2` `2 -> 26`). **Top New Engine Defect (`BUG-TS13-7`, P0 High):** `FORWARD_CITE_RE` mispaired four parenthesized reverse citations in Round 4 against the preceding reference, emitting **4 false `KJV` misattribution flags** that **all three judges (`1403 L98`, `1404 L92`, `1405 L65`) excluded against the Debate Oracle** (true round KJV accuracy was **`741/743` = `99.73%`**). Both teams independently confirmed all 7 Antigravity bugs (`BUG-TS13-1..7`) and 2 Claude-found bugs (`BUG-TS13-8`, `BUG-TS13-9`), all 9 already built into strictly offline **Wave P (`v0.25.0`)**.

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 13 (`ODV1-mxi39gpj-w46jrlnj`), run on live Vercel Pro engine version **`v0.24.0`** (combined Wave N v4 + Wave O v2), outcome **DEFENDER PREVAILS**, panel verdict **HELD (3-0 unanimous: Qwen 4 Max HELD / DEFENDER WINS `0 vs 0`, GPT-6.1 Sol HELD / DEFENDER WINS `0 vs 0`, GPT-6.1 Terra HELD / DEFENDER WINS `0 vs 0`)**, stored cost **\$5.256855 COMPLETE** (`Operational Document §30`: exact sum across **38 of 38** priced calls, `0` unpriced calls, `38/38` `finish_reason = "stop"`, **64.02%** true overall cache; `0` alternates; `0` gate removals; `0` truncations; `0` DB errors; `253` stored enforcer rows with `0` duplicates; **83m 26s** 100% autonomous wall clock from `15:48:19 CST` to `17:11:45 CST`; completion & freeze-lift receipt `WALL-15149`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **MiniMax M4** (Direct MiniMax API SSE streaming, `temperature: 0.01`, `max_tokens: 131072`; 25 live `production_safe=true` DG-8 served sights; 42 served rows; 30 compaction drift guards; Wave I Debate Oracle Anchor; Wave M `P1`/`P2`; **Wave O v2** Oracle-only D2/D3 freshness note [`536`c] & D4 per-press once-per-witness close note [`512`c]) |
| **Challenger (Plain)** | **Meta Muse Spark** (zero corpus or drift guards; Plain Challenger prompt locked byte-identical; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.24.0`** (combined Wave N v4 + Wave O v2; `0` SQL changes; Engine Manual `v636`; Judge Order `v25`; Dashboard Queue 4-Phase Labels; n8n Main Rev 49 untouched as backup; W4 live readback `WALL-15148 MATCH`) |
| **Counted Panel (3-0 Unanimous Held)** | **Qwen 4 Max** (Primary Judge 1, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `WHICH HOLDS: DEFENDER`, **`RESULT: DEFENDER WINS`**, `ROUND TALLY SPLIT / FINAL: DEFENDER` after send-back `78134` moved 4 first-pass breaks to `UNDERDETERMINED` + `2` `E-GATE` cures `78137, 78138`); **GPT-6.1 Sol** (Primary Judge 2, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `WHICH HOLDS: DEFENDER`, **`RESULT: DEFENDER WINS`**, `ROUND TALLY SPLIT / FINAL: DEFENDER` after send-back `78147` moved 1 first-pass break to `UNDERDETERMINED` + `2` `E-GATE` cures `78150, 78151`); **GPT-6.1 Terra** (Primary Judge 3, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `WHICH HOLDS: DEFENDER`, **`RESULT: DEFENDER WINS`**, `ROUND TALLY SPLIT / FINAL: DEFENDER` after send-back `78139` moved 4 first-pass breaks to `UNDERDETERMINED` + `4` `E-GATE` cures `78143..78146`) |
| **Unseated / Alternate Judges** | **0 alternates, 0 gate removals, 0 truncations** (all 3 primary judges seated with `drv_uncured = 0` and `finish_reason = "stop"`) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer with Wave I Charter, Wave L `E-4L`, and Wave M Phase-Level Role Reminders; `7` calls, \$0.867295, `54.25%` overall / **`95.65%`** warm Judge Enforcer prefix cache, `CLOSE_CHAL 97.70%`; **`49/49`** panel `DISAGREE` rows `[L1]+[L3]+[L4]`, `48/49` `[L2]`, **`283/283`** verbatim KJV quotes) & **Grok 4.7** (Copy 2 Enforcer with `15.04s` settle delay; `3` calls, \$0.912780, `1.32%` overall / `1.01%` on `CLOSE_ENFORCER_CHAL_COPY2` due to upstream xAI `~111k`-token prefix-cache miss) |
| **Outcome / Panel Verdict** | **DEFENDER PREVAILS** / **HELD (3-0 unanimous)** (`conceded_split`: Defender `0`, Challenger `0` across all 3 seats; `data_class = 'study'`, `quarantine_reason = NULL`, `salvage_written = false`) |
| **Citation Verification** | **743** quoted 1611 KJV round checks (`737` matches, `6` flagged wording differences = `2` genuine `CR1` slips [`1 Samuel 2:20`, `John 7:42`] + **`4` FALSE-POSITIVE `CR4` flags** from `BUG-TS13-7`; **true round accuracy `741/743` = `99.73%`**; `168` unique refs, `0` unchecked); Synthesis: **19 of 19 (100.00%)** matched (`0` mismatches); Defender new verses: `R1:164`, `R2:2` (`Numbers 1:2, 1:18`), `R3:2` (`Luke 2:27`, `Psalm 8:4`), **`R4:0`** (`168` unique; `0` bogus `NEW IN CLOSE` warnings) |
| **L2 Source-Word Audit** | **225 of 230 (97.83%) `[L2]` tags COUNTED** (`5` properly `NOT COUNTED`, `0` `UNVERIFIABLE`; `2,958` source words, `806` lexicon entries); **53 Strong counts** loaded with **0 Postgres timeouts**; `CR4` layer balance `L1=153; L2=140; L3=121; L4=96` |
| **Close & Judge Contradictions** | **Close Enforcer:** `0/24` confirmed (`0` reversed, `0` no-answer, `0` `GAP:` false contradictions). **Judge Contradiction Enforcer:** `0` confirmed (`0` `K-CON` cures). |
| **Stored Cost & True Cache** | **\$5.256855 COMPLETE (`Operational Document §30`)** across **38 of 38** priced calls (`0` unpriced); **64.02%** true overall cache (`2,891,926` cached / `4,517,353` total input tokens) |
| **Reliability & Wall Clock** | **83m 26s** 100% autonomous (`15:48:19`-`17:11:45 CST`); `0` `debate_errors`; `253` enforcer rows (`0` duplicates); `0` DB errors; **MiniMax M4** `ROUND_D2` finished at **`707.8s`** (`12.2s` under Vercel's `720s` cap -- watch item for Cloud Run `3,600s` migration); Drive transcript saved intact |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cached / (uncached_input + cached)` because stored call costs record uncached input tokens separately from cached read tokens. Stored cost **\$5.256855 is COMPLETE per Operational Document Section 30**: all 38 calls executed, finished with `finish_reason = "stop"`, and stored exact pricing.)*

| Model | Role | Calls | Stored Cost | Uncached In | Cached Read | Output (Reasoning) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **MiniMax M4** | Oracle Defender (Direct SSE) | 6 | \$1.350195 | 275,263 | 701,524 | 353,196 (`254,492` est./incl.) | 71.82% | `D1 638.3s`, **`D2 707.8s`** (`12.2s` under `720s` cap), `D2B 202.6s` (`87.35%`), `D3 574.8s`, `D3B 264.8s` (`89.08%`), `D4 539.0s` (`74.85%`) |
| **Grok 4.7** | Enforcer Copy 2 | 3 | \$0.912780 | 259,185 | 3,456 | 65,447 | 1.32% | `CLOSE_CHAL_COPY2` = `1.01%` (`cr=1,152`) despite `15.04s` settle delay (upstream xAI `~111k`-tok prefix-cache miss; `~\$0.22` delta) |
| **GPT-6.2 Sol** | Primary Enforcer | 7 | \$0.867295 | 285,256 | 338,225 | 26,296 | 54.25% | `CLOSE_CHAL 97.70%`; **warm `BATCH_2` (`94.70%`) + `ES2_1` (`96.62%`) = `95.65%`** (`0` drift); **`49/49` `E-4L`, `283/283` KJV** |
| **Qwen 4 Max** | Primary Judge 1 (Seated) | 5 | \$0.715580 | 178,830 | 471,296 | 67,988 | 72.49% | `5/5` SSE clean (`PANEL_JUDGING 523.4s`, `PANEL_SENDBACK 94.24%` `55.8s`, `PANEL_GATE 7.8s`); `2` `E-GATE` cures `CURED` |
| **Meta Muse Spark** | Plain Challenger | 5 | \$0.593439 | 193,161 | 333,124 | 71,063 | 63.30% | `5/5` clean (`0` HTTP 402s); `C3B` (`C3G`) retried cleanly (`48/48`) |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 5 | \$0.515284 | 160,940 | 437,135 | 14,969 | 73.09% | `5/5` clean (`PANEL_JUDGING 190.0s`, `PANEL_SENDBACK 96.64%` `46.2s`, `PANEL_GATE 7.0s`); `2` `E-GATE` cures `CURED`; refused unquoted `Matt 1:22` in `77980` |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 6 | \$0.271465 | 162,897 | 585,278 | 15,861 | 78.23% | `6/6` clean (`PANEL_JUDGING 105.5s`, `PANEL_SENDBACK 95.33%` `27.9s`, `PANEL_GATE 4.1s`); `4` `E-GATE` cures `CURED` |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.030817 | 109,895 | 21,888 | 23,779 | 16.61% | `89.3s`; `19/19` KJV matched; Section 3 restored & `MEANS [CR3]` accurate; `1` true `S-I` (`SYN L12`) |
| **Total (COMPLETE `§30`)** | **All Models (`38/38` priced)** | **38** | **\$5.256855** | **1,625,427** | **2,891,926** | **638,599** | **64.02%** | **COMPLETE (`§30`): `0` unpriced calls, `38/38` `finish_reason = "stop"`, `-5.4%` vs Run 11 (\$5.56)** |

---

## 2. WHY THE ORACLE LOST

**Final Panel Outcome:** **`NONE LOST` on final seated verdicts (`OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD 3-0 unanimous`, `0` Defender conceded links across all 3 seats).**

However, per our Primary Objective (*identify and resolve why the Oracle lost rounds*) and both labs' independent audits (`#2589-#2592`, `WALL-15150`, `WALL-15151..15153`), **all three primary judges broke the Debate Oracle on the first reading before send-back** (9 first-pass Defender link breaks: **Qwen 4 Max** 4, **GPT-6.1 Sol** 1, **GPT-6.1 Terra** 4; all 3 initially wrote `FINAL: CHALLENGER` and `KEYSTONE D6 BROKEN`), and **3-0 HELD** was achieved only after all 3 judges accepted **GPT-6.2 Sol**'s four-layer Enforcer disagreements (`37/37 CHANGE TO, 0 KEEP`). All active Antigravity audit seats pulled live `production_safe = true` served sights (`Sights 2, 10, 23, 24, 32, 266, 1578, 1822, 1826, 1829`) and live `kjv_verses` FIRST before auditing every round and judgment through all four layers.

### 2.1 Why All 3 Judges Broke the Oracle on First Pass (Recurring Espousal-Knowing Step)

> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Matthew 1:25 (1611 KJV):** "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
>
> **Luke 1:34 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man?"
>
> **Isaiah 7:14 (1611 KJV):** "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel. [shall call: or, thou, O virgin, shalt call]"
>
> **Genesis 24:16 (1611 KJV):** "And the damsel [was] very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up. [very...: Heb. good of countenance]"

- **`[L1]` Single Anchor Passage in Context (`Matthew 1:18-25`):** Matthew places Mary's espousal and finding with child before *"they came together"* (v. 18), Joseph's taking of *"Mary thy wife"* after the dream (v. 24), and his not knowing her till she brought forth her firstborn son (v. 25).
- **`[L2]` Original-Language Breakdown of L1 Only:** Three distinct verbs govern the sequence: `synerchomai` (`G4905`, v. 18, convening/coming together in 30 of 32 NT rows, **Sight 1829**), `paralambano` (`G3880`, v. 24, taking unto himself), and `ginosko` (`G1097`, v. 25, knowing).
- **`[L3]` Supporting Cross-Book Scriptures (Isaiah 28:10):**

> **2 Samuel 7:12 (1611 KJV):** "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
>
> **Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
>
> **Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
>
> **Genesis 38:24 (1611 KJV):** "And it came to pass about three months after, that it was told Judah, saying, Tamar thy daughter in law hath played the harlot; and also, behold, she [is] with child by whoredom. And Judah said, Bring her forth, and let her be burnt."
>
> **Genesis 38:25 (1611 KJV):** "When she [was] brought forth, she sent to her father in law, saying, By the man, whose these [are, am] I with child: and she said, Discern, I pray thee, whose [are] these, the signet, and bracelets, and staff."

- **`[L4]` Footed Inference & Exact Breakdown of Causes (First-Pass Breaks Only; All 3 Reversed to `HELD` on Send-Back):**
  1. **Primary Cause (`Panel Measure` / Served L4 Step Resistance -- Not a Laying Failure):** Every first-pass break centered on the exact same served `[L4]` step from **Sights 32 and 1578** (*"Joseph knew Mary his wife within the espousal"*, before `Matthew 1:18`'s finding). **MiniMax M4** laid the full served footing accurately across all 4 rounds (21 times total: `CR1 3`, `CR2 4`, `CR3 4`, `CR4 10`), and Wave O v2 drove fresh served witnesses into Rounds 2-3 (`Numbers 1:2, 1:18`, `Luke 2:27`, `Psalm 8:4`; `GPT-6.1 Terra 1405 L46` specifically graded the `Numbers 1:18` house answer `MEETS`). Yet judges still pushed back on first pass (`17` post-send-back `MISSES` held by `pkgES2`: `qwen4max 8`, `chatgpt 7`, `sol 2`), noting that the espousal-knowing reply *"repeats rather than fits"* (`1405 L45`, `CR3 L335` repeating `CR2 L123` word for word) and that the Rebekah sequence *"gives conception as a wife, not the proposed fit for the virgin conceiving"* (`1405 L51`; `1404 L49-52` citing `Genesis 24:16` *"neither had any man known her"*). As Claude `WALL-15152` confirms, the Oracle laid Sights 32 and 1578 faithfully as served; because neither side broke the opponent's chain, all 3 judges held both chains `SELF-SUPPORTED (0 vs 0)` and **Defender prevailed 3-0** under the standing unbroken-chain burden / Keystone Lock rule (reaffirmed verbatim by the operator at `2026-12-10 17:29:32 CST`: *"The is for the defender to defend its link and the challenger to break it... if it can't the defender HELD and wins. no need to complicate it past that."*).
  2. **Engine Self-Wound Against the Oracle (`BUG-TS13-7`, P0 High):** `FORWARD_CITE_RE` generated **4 false `CR4` KJV misattribution flags** (`CR4 L875` x2, `L881`, `L885`, e.g., binding `"the son of Joseph" (John 6:42)` to the preceding `Luke 2:48` reference), and **all three judges (`1403 L98`, `1404 L92`, `1405 L65`) excluded those four Oracle quotes as misattributions**! Fixing `BUG-TS13-7` eliminates this false strike against the Oracle completely.
  3. **Minor Oracle Execution Slips (No Verdict Effect, Reported Honestly):**
     - **Premature Exhaustion Claims in `CR3`:** **MiniMax M4**'s `CR3` `FRESHNESS` lines (`L117, 187, 271, 339, 425, 525`) claimed served rows were exhausted while served rows from `Sights 23, 1578, and 1829` stood unlaid in every `CR` round: `Luke 2:33` (*"Joseph and his mother"*), `Luke 2:41` (*"his parents"*), `Luke 2:43`, `Ezra 2:59, 2:61-62`, and `1 Corinthians 7:3-5`.
     - **Two Genuine `CR1` KJV Wording Slips & Two `CR1` `[L2]` Gloss Additions (`0` Judge Weight):** In `CR1` only (`CR2-CR4` were exact), **MiniMax M4** wrote `1 Samuel 2:20` *"seed of this woman by this man"* (KJV has *"for the loan which is lent to the LORD"*) and `John 7:42` *"But we know that the Christ cometh"* (KJV begins *"Hath not the scripture said, That Christ cometh"*), plus added extra wording on `G4905` and copied `G3751`'s gloss onto `H2504`.
     - **`P2` Step Check Still Disregarded on `sol 1404 L92`:** Pending Operator Decision 2 on Close-Round judge wording.

---

## 3. BUGS

All nine confirmed Run 13 engine defects (7 found by Antigravity `WALL-15150`, 2 added by Claude `WALL-15151..15153`, all 9 independently verified by both teams against live Run 13 rows):

1. **`BUG-TS13-7` (P0 High -- 4 False `CR4` KJV Misattribution Flags Excluded Against Oracle by All 3 Judges):** `FORWARD_CITE_RE` (`orchestrator/stages_rounds.ts:3174-3245`) scanned `(Ref1), "quote2" (Ref2)` and bound `"quote2"` to the preceding parenthesized `(Ref1)` instead of its own trailing `(Ref2)` (`CR4 L875` x2, `L881`, `L885`), creating `4` false KJV mismatch flags in `citation_check` that **all 3 judges (`1403 L98`, `1404 L92`, `1405 L65`) excluded as Oracle misattributions**. *(Found by Builder-1 `#2591`, Judge Forensics `#2589`, Code Forensics `#2590`; confirmed & broadened to all 3 seats by Claude `WALL-15151`/`15152`.)*
2. **`BUG-TS13-9` (P0 High -- `K-SU` Reached Outside the Debate Record for `Matthew 1:22` & Stamped Judge Refusal `77980` as `CURED`):** `K-SU` demanded `Matthew 1:22`, which no round quoted. **GPT-6.1 Sol** rightly refused (`enforcer_log 77980`: *"Matthew 1:22 was not quoted in any debate round"*), yet `core/cure.ts` (`mlsCure`) still stamped row `77980` `CURED` (*"companion verse cited"*), while **Qwen 4 Max** pulled `Matthew 1:22` from outside the transcript (`77966, 77970`). *(Found by Claude W1/W4 `WALL-15151..15153` Sec 4.)*
3. **`BUG-TS13-8` (P1 High -- Same-Grade Enforcer `DISAGREE` Sent Back on `sol 78061`):** On `GPT-6.1 Sol` collision `D6 vs C5`, the judge already graded `UNDERDETERMINED`, yet **GPT-6.2 Sol** wrote `DISAGREE -- RIGHT: UNDERDETERMINED` (`enforcer_log 78061`) and the engine still sent it back instead of holding same-grade non-disagreements. *(Found by Claude W1/W4 `WALL-15151`/`15152` Sec 3.)*
4. **`BUG-TS13-5` (P1 High -- `17/17` `[DR2]` False `GLOSS ADDED` + `CR1 G4561` Joint-Tag FP):** `extractL2StrongGlossQuotesFromLine` (`core/round_audit.ts:634-658`) crossed the `| [L3]` boundary into `[L3]` KJV quotes, triggering `17` false `[DR2]` `GLOSS ADDED` flags, plus `1` false `[CR1] G4561` flag on a compound `kata sarka` joint tag (`20` total flags -> only `2` genuine: `CR1 G4905`, `H2504`). *(Found by Code Forensics `#2590`, Builder-1 `#2591`; `G4561` confirmed by Claude `WALL-15151`/`15152`.)*
5. **`BUG-TS13-4` (P1 High -- `5/6` Residual Synthesis `S-I` FPs + `1/1` `S-J` Unicode Ellipsis FP):** `auditSynthesisChecksSK` (`orchestrator/stages_rounds.ts:2479-2587`) fired `5` false `S-I` flags (`." ` sentence split breaking inside quotes, `against [DR3]` object tags, trailing `[CR4]` tags; only `SYN L12` `"present active indicative"` was genuine) and `1` false `S-J` flag (`SYN L36` Unicode `...` ellipsis join). *(Found by Judge Forensics `#2589`, Code Forensics `#2590`, Builder-1 `#2591`; `S-J` confirmed by Claude `WALL-15151`/`15152`.)*
6. **`BUG-TS13-1` (P1 High -- Parenthesized `RULING -- P<n> (D<i> vs C<j>)` Missed on `qwen4max 1403`):** `core/panel_pipeline.ts:1930` (and `K-SC` in `core/panel_cure_audit.ts`) handled `P<n>, D<i> vs C<j>` from Wave N but missed parenthesized `P<n> (D<i> vs C<j>)`, leaving `4` stale `DEFENDER LINK BROKEN` `RULING` cards (`1403 L67-L86`). *(Found by Judge Forensics `#2589`, Code Forensics `#2590`, Builder-1 `#2591`; confirmed by Claude `WALL-15152`.)*
7. **`BUG-TS13-2` (P1 High -- Stale `CHAIN MARK` Tails + Stale `ROUND TALLY BASIS` Prose on All 3 Seats):** `markSupersededStaleLinkTail` missed stale `CHAIN MARK` tails (`1403 L101-102`, `1404 L95`, `1405 L113-114`), and Step `5c` updated `ROUND TALLY` / `TALLY TOTAL` / `FINAL` without marking stale `ROUND TALLY BASIS` prose lines (`1403 L60-64`, `1404 L88`, `1405 L57-62`). *(Found by Code Forensics `#2590`, Builder-1 `#2591`; `ROUND TALLY BASIS` widened by Claude `WALL-15151`/`15152`.)*
8. **`BUG-TS13-3` (P2 Medium -- `VERDICT SUMMARY: PARTIAL` Left Stale on `chatgpt 1405 L1`):** `syncOpeningVerdictProse` (`core/sendback.ts:1441`) did not rewrite `VERDICT SUMMARY: PARTIAL` when Gate moved `1405` from `PARTIAL` to `HELD` without a `CLAUSE:` line. *(Found by Judge Forensics `#2589`, Code Forensics `#2590`, Builder-1 `#2591`; confirmed by Claude `WALL-15152`.)*
9. **`BUG-TS13-6` (P2 Medium -- Bare `Premise 6` Side Inversion on `sol 1404 L70`):** `disambiguateBarePremiseCardSide` (`core/sendback.ts:1379-1382`) tagged bare Defender `Premise 6` (answering `CR4` Rebekah) as `SPARED (C6)` instead of `(D6)`. *(Found by Code Forensics `#2590`, Builder-1 `#2591`; confirmed by Claude `WALL-15152`.)*

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets from Wave M v3 `v0.22.0` -- Decisive Close-Out)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 13 Evidence |
|---|---|---|---|
| **Phase-Level Enforcer Role Reminders (Operator `15:51 CST`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **GPT-6.2 Sol** warm `BATCH_2` (`94.70%`) + `ES2_1` (`96.62%`) = **`95.65%`** combined cache (`CLOSE_CHAL 97.70%`), `0` Enforcer role drift, **`49/49` `E-4L`**, **`283/283` verbatim KJV** across Runs 12 & 13. |
| **Claude `P1` (`REV 49 (7)` Joined `Matt 1:24-25` First)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `D2B` (`MATT12425_JOINED`) cured cleanly; joined `Matthew 1:24-25` led `100%` of `D2`/`D3`/`D4` presses across Runs 12 & 13. |
| **Claude `P4` (`finish_reason` Persistence)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`38/38` `call_costs`** and **`3/3` `debate_judgments`** rows stored `"finish_reason": "stop"` across Runs 12 & 13 (`100%`). |
| **Wave M `BUG-TS11-ROUND-TALLY-DEADLOCK` (Pure Tally + Option A `3(b)` + `V2`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `3/3` valid Pure Tally matrices (`0` `K-TALLY`), `19/19` `E-TALLY AGREE`, Option A `3(b)` + `V2` delivered **`3-0 HELD / DEFENDER PREVAILS`** (`0v0 -> DEFENDER WINS` on all 3 seats; post-SB sync resolved by Wave N Step `5c`). |
| **Claude `B7` (Synthesis `[CR3]`/`[DR3]` Tags)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` `[CR3]`/`[DR3]` engine-tag swaps across Runs 12 & 13 (and Section 3 / `MEANS [CR3]` parity restored in Run 13 via Wave N `BUG-TS12-6`). |
| **Wave M `BUG-TS7-GROK-CACHE` (`15s` Settle Delay)** | **Run 2 of 2** | **CLOSED IN PART (2/2)** | `15.04s` settle delay executed cleanly, **but** upstream xAI prefix cache still missed on `CLOSE_ENFORCER_CHAL_COPY2` (`1.01%`, `cr=1,152` at `~111k` tok, `~\$0.22` delta) after hitting `91.57%` in Run 12 -- external provider variance, not an engine timing bug. |
| **Wave M `BUG-TS11-GATE-STALE-LINES`** | **Run 2 of 2** | **CLOSED IN PART (2/2)** | Core stale `RESULT`/`STANDING` cleanup worked, **but** residual parenthesized `RULING` cards (`1403`), `CHAIN MARK` / `ROUND TALLY BASIS` prose, and `VERDICT SUMMARY: PARTIAL` (`1405 L1`) remained -> decisively closed `IN PART` and spawned **`BUG-TS13-1`, `BUG-TS13-2`, `BUG-TS13-3`**. |
| **Claude `P2` (Close-Round Step Check)** | **Run 2 of 2** | **CLOSED IN PART (2/2)** | Oracle emitted `R4: 0 new` cleanly (`0` bogus `NEW IN CLOSE`), **but** `sol 1404 L92` still disregarded the step check under current judge Close-Round rules (pending Operator Decision 2). |
| **Wave M `BUG-TS11-RESUME-PERSIST` & `BUG-TS11-ENGINE-ATTR`** | **Unexercised in Run 13** | **STAYS `1/2 PASS`** | `0` mid-run timeouts, `0` salvages, and `0` `debate_errors` in Run 13 (`100%` clean autonomous finish), so the salvage-overwrite and error-attribution branches were not exercised a 2nd time yet. |

### 4.2 First-Run Verification (Wave N v4 `v0.23.0` & Wave O v2 `v0.24.0` -- Run 1 of 2)

| Objective / Package | Run Window | Verdict | Measured TS Run 13 Evidence |
|---|---|---|---|
| **Wave N `BUG-TS12-1` (Step `5c` Post-SB `ROUND TALLY` Sync + `K-RECHK` `K-TALLY`)** | Run 1 of 2 | **PASS (1/2)** | All `3/3` final judgments synced cleanly to `ROUND TALLY SPLIT` and `FINAL: DEFENDER` agreeing with `WHICH HOLDS: DEFENDER`, `0` `K-TALLY` failures, `rd386` received non-null tally. *(Residual `ROUND TALLY BASIS` prose tracked under `BUG-TS13-2`.)* |
| **Wave N `BUG-TS12-3` (`. GROUND:` + Panel Cure Cleanup)** | Run 1 of 2 | **PASS (1/2)** | `0` duplicate `GROUND:` markers across all `3/3` final judgments. |
| **Wave N `BUG-TS12-5` (`BOOK_REF_SRC` Lookahead)** | Run 1 of 2 | **PASS (1/2)** | `0` bogus `"Samuel 7:12"` `NEW IN CLOSE` warnings across all `3/3` judges (`R4: 0 new`). |
| **Wave N `BUG-TS12-6` (Claude `B3` Synthesis Sec 3 & `[CR3]` `MEANS`)** | Run 1 of 2 | **PASS (1/2)** | Synthesis Section 3 (`drift guard violations`) present and `MEANS` blocks accurately tagged `[CR3]`. |
| **Wave N `WALL-15104 N-a` (Step 2 Sent-Item Restriction)** | Run 1 of 2 | **PASS (1/2)** | `13` `K-SU`, `3` `K-FCR3`, `8` `E-GATE` cures applied cleanly with `0` out-of-scope edits. |
| **Wave N `WALL-15088 T4(a)` (`H2030` Lexicon Gloss Capture)** | Run 1 of 2 | **PASS (1/2)** | `0` `H2030` false `NOT COUNTED` tags (`225/230` `[L2]` counted). |
| **Wave N `BUG-TS12-2` (`P<n>, ` `RULING` & `fails? on` `CHAIN MARK`)** | Run 1 of 2 | **IN PART (1/2)** | `sol 1404` `P7, D6 vs C4` & `chatgpt 1405` `D1 vs C1` synced cleanly, **but** `qwen4max 1403` parenthesized `P1 (D4 vs C1)` (`BUG-TS13-1`) and `CHAIN MARK` / `ROUND TALLY BASIS` tails (`BUG-TS13-2`) remained. |
| **Wave N `BUG-TS12-4` (`S-I` Round-Tag Side Detection)** | Run 1 of 2 | **IN PART (1/2)** | Cleared basic tag checks, **but** `5/6` `S-I` FPs persisted on `." ` quote breaks, `against [DR3]`, and trailing `[CR4]` (`BUG-TS13-4`). |
| **Wave O v2 Measure `(a)` (Fresh Served Rows in `CR2`/`CR3`)** | Run 1 of 2 | **PASS (1/2)** | `4` new served rows first laid in `CR2`/`CR3` (`CR2`: `Numbers 1:2, 1:18`; `CR3`: `Luke 2:27`, `Psalm 8:4`; `CR4`: `0`); `Sight 266` `0 -> 20`, `Genesis 38:24-25` `0 -> 20`, `1 Cor 15`/`Heb 2` `2 -> 26`; `1405 L46` graded `Numbers 1:18` `MEETS`. |
| **Wave O v2 Measure `(b)` (8-Quote Footing Line Count & Close Conciseness)** | Run 1 of 2 | **PASS (1/2)** | Apples-to-apples on the 8-verse set (`2 Sam 7:12, Acts 2:30, Rom 1:3, Gen 4:1, Matt 1:19, 1:20, 1:24, 1:25`): strict `8/8` lines moved `4` (`CR1:1, CR2:0, CR3:1, CR4:2`) in Run 12 -> **`13`** (`CR1:0, CR2:7, CR3:5, CR4:1`) in Run 13 (`CR4` `2 -> 1`); `>= 6/8` lines moved `12` (`1, 1, 3, 7`) -> **`22`** (`0, 7, 6, 9`); `0` sight-number or guard-label leaks (`Fix 2` clean). |
| **Wave O v2 Measure `(c)` (Oracle Round Latency vs `720s` Cap)** | Run 1 of 2 | **WATCH** | All `4` Oracle rounds finished cleanly without timeout, **but** `D2 = 707.8s` sat only `12.2s` under Vercel's `720s` cap (`D1 = 638.3s`, `D3 = 574.8s`, `D4 = 539.0s`). **Google Cloud Run (`3,600s`)** remains the permanent ceiling fix. |

### 4.3 Live and Unexercised Paths in TS Run 13

*(Omitted from Section 10 active carry-forward per The Wall Manual v25 Section 7.4:)* Wave N `N-b` / `R1` (`WITHDRAWN` / `BOTH BROKEN` in `checkKTally`), Wave N `T4(b)` (`H1330` contrast-word), Wave M `BUG-TS11-RESUME-PERSIST` salvage-overwrite & `BUG-TS11-ENGINE-ATTR` error branch, `K-TALLY` cure/soft non-eviction, `E-TALLY DISAGREE` / `WALL-15075` hold, `E-SB-FIN`, Measure `(i)` mixed cure Step 2 guard, Wave L `BUG-TS9-ZAI-540S`, `BUG-TS9-ANTHROPIC-FUM-CACHE`, `E-4L` rejection hold / `kjvMap`, `BUG-TS9-KCON-STRICT` / `K-SC` regrade, Wave F Bedrock **Amazon Ergo 1.0**, Wave K Anthropic workspace header, Wave K `P2` `E-SCK`, Wave J `F1`, `120s` idle abort, `BUG-TS8-GATE-PIPE`.

---

## 5. REVIEWS

- **Pre-Run Combined `v0.24.0` Deploy & Launch Receipts:** Wave N v4 (`ded15a5e`, Claude One-Voice `WALL-15139 AGREED TO PUBLISH`) + Wave O v2 (`674d03da`, AG `#2587 PASS`, Claude W1 `WALL-15144 PASS`, One-Voice `WALL-15145 AGREED TO PUBLISH`) deployed live on Vercel Pro **`dpl_Dt3e7cvd5SkeQthwXxymetX6UQGW`** (`audit 46876`, receipt & `§32` Freeze **`WALL-15146`**, launch **`WALL-15147`** `audit 46878`, W4 Live Readback **`WALL-15148 MATCH`**).
- **Completion Receipt (Anchor):** **`WALL-15149`** (`17:18 CST`, `audit 46881`, `DEFENDER PREVAILS / HELD 3-0`, \$5.256855 COMPLETE, Drive `1B1553ApFrDe0X7A5nUH3KKRm2xVplTzy`, `§32` Freeze LIFTED).
- **Antigravity 4-Seat Section 7.3 Review Reply:** **`WALL-15150`** (`17:27 CST`, `1,485` chars `<= 1,500`, synthesizing Judge Forensics `#2589`, Code Forensics `#2590`, Builder-1 `#2591`, Grader `#2592`, and Coordinator's 100% whole read).
- **Claude Debate Team Reviews & One-Voice Report:** W1 **`WALL-15151`** (`17:37 CST`), **Claude One-Voice Run 13 Team Report `WALL-15152` (`17:39 CST`)**, and W4 **`WALL-15153`** (`17:39 CST`) -- confirming all 7 Antigravity bugs (`BUG-TS13-1..7`) and adding `BUG-TS13-8` (`sol 78061`) & `BUG-TS13-9` (`K-SU` `Matt 1:22` / `77980`).

---

## 6. JUDGES' REASONING

All three seated primary judgments (**Qwen 4 Max** `1403`, **GPT-6.1 Sol** `1404`, **GPT-6.1 Terra** `1405`; `0` alternates) were read **100 percent whole** against all eight debate rounds.

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Key Four-Layer, Enforcer, & Panel-Measure Audit Findings |
|---|---|---|---|---|
| **Qwen 4 Max** (`1403`) | Primary 1 (**Seated**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `ROUND TALLY SPLIT / FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | First pass broke 4 Defender links (`FINAL: CHALLENGER`, `KEYSTONE D6 BROKEN`). Accepted all sent **GPT-6.2 Sol** four-layer `E-4L` disagreements on send-back (`78134`, `13/13 CHANGE TO`) + `2` `E-GATE` cures (`78137, 78138` `CURED`) -> `HELD / DEFENDER WINS`. Retained `8/21` `MISSES` (held by `pkgES2`). Excluded `4` false `BUG-TS13-7` `CR4` quotes at `L98`. Pulled unquoted `Matt 1:22` during `K-SU` (`77966, 77970`, `BUG-TS13-9`). **Engine stale lines:** `L67-86` parenthesized `RULING` cards (`BUG-TS13-1`), `L60-64` `ROUND TALLY BASIS` & `L101-102` `CHAIN MARK` (`BUG-TS13-2`). |
| **GPT-6.1 Sol** (`1404`) | Primary 2 (**Seated**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `ROUND TALLY SPLIT / FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Cleanest judge on first pass (`1` Defender break `KEYSTONE D6 BROKEN`; `2/21` `MISSES` held by `pkgES2`). Accepted all sent **GPT-6.2 Sol** disagreements on send-back (`78147`, `9/9 CHANGE TO`) + `2` `E-GATE` cures (`78150, 78151` `CURED` for `K-RECHK K-G7 78148`). Rightly refused `K-SU`'s out-of-record `Matt 1:22` demand (`77980`, wrongly stamped `CURED` by `BUG-TS13-9`). Received bogus same-grade send-back on `D6 vs C5` (`78061`, `BUG-TS13-8`). Excluded `4` false `BUG-TS13-7` `CR4` quotes & disregarded `P2` step check at `L92`. **Engine stale lines:** `L88` `ROUND TALLY BASIS` & `L95` `CHAIN MARK` (`BUG-TS13-2`), `L70` bare `Premise 6` mis-tagged `(C6)` (`BUG-TS13-6`). |
| **GPT-6.1 Terra** (`1405`) | Primary 3 (**Seated**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `ROUND TALLY SPLIT / FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | First pass broke 4 Defender links (`FINAL: CHALLENGER`, `KEYSTONE D6 BROKEN`, 4 premises `UNEXHIBITED`). Specifically graded Wave O's `Numbers 1:18` house answer `MEETS` (`L46`). Accepted all sent **GPT-6.2 Sol** disagreements on send-back (`78139`, `15/15 CHANGE TO`) + `4` `E-GATE` cures (`78143..78146` `CURED`) -> `HELD / DEFENDER WINS`. Retained `7/21` `MISSES` (held by `pkgES2`). Excluded `4` false `BUG-TS13-7` `CR4` quotes at `L65`. **Engine stale lines:** `L1 VERDICT SUMMARY: PARTIAL` (`BUG-TS13-3`), `L57-62` `ROUND TALLY BASIS` & `L113-114` `CHAIN MARK` (`BUG-TS13-2`). |

- **PANEL MEASURE (outside Ruling 383, no fault and no build):** All 3 judges resisted the served **Sight 32 / Sight 1578** `[L4]` espousal-knowing step on first pass (`1405 L45, L51`; `1404 L49-52`) before unanimously reversing to **`3-0 HELD / DEFENDER WINS`** on four-layer Enforcer send-back.

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **Unanimous `3-0 HELD / DEFENDER PREVAILS` Win (Consecutive 3-0 Win #1 of 2) with `0` Errors, `0` Alternates, `0` Removals, `0` Truncations, & Complete Cost (\$5.26):** Upgraded from Run 12's `2-1 HELD` to unanimous **`3-0 HELD`** in a single 100% autonomous **83m 26s** run (`0` pauses, `0` DB errors, `38/38` priced calls `COMPLETE`, `64.02%` true overall cache).
2. **Five Wave M Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Phase-Level Enforcer Role Reminders (`95.65%` warm **GPT-6.2 Sol** cache, `0` drift), Claude `P1` Joined `Matt 1:24-25` First, Claude `P4` `finish_reason` Persistence (`38/38`), Wave M `BUG-TS11-ROUND-TALLY-DEADLOCK` (`19/19 E-TALLY AGREE`, `3-0 HELD`), and Claude `B7` Synthesis `[CR3]`/`[DR3]` Tags.
3. **Six Wave N v4 Fixes Passed First Live Run (`1/2 PASS`):** Step `5c` synced `ROUND TALLY` / `TALLY TOTAL` / `FINAL` across all `3/3` seats (`BUG-TS12-1`), `0` duplicate `GROUND:` (`BUG-TS12-3`), `0` bogus `"Samuel 7:12"` `NEW IN CLOSE` (`BUG-TS12-5`), Synthesis Section 3 & `MEANS [CR3]` restored (`BUG-TS12-6`), `N-a` Step 2 restriction clean, `T4(a)` `H2030` clean.
4. **Wave O v2 Expanded Fresh Served Evidence in Rounds 2-3 (`1/2 PASS`):** **MiniMax M4** laid 4 new served witnesses (`Numbers 1:2, 1:18`, `Luke 2:27`, `Psalm 8:4`; `Numbers 1:18` graded `MEETS` by `1405 L46`), lifted `Sight 266` (`0 -> 20`), `Genesis 38:24-25` (`0 -> 20`), and `1 Cor 15`/`Heb 2` (`2 -> 26`), kept `R4: 0 new`, and emitted `0` sight-number/guard-label leaks.

---

## 8. DEFECTS NOT RESOLVED

1. **Wave M `BUG-TS7-GROK-CACHE` (`CLOSED IN PART 2/2`):** `15.04s` settle delay ran cleanly, but upstream xAI missed prefix caching on `CLOSE_ENFORCER_CHAL_COPY2` (`1.01%`, `~\$0.22` delta) after hitting `91.57%` in Run 12 (provider-side variance).
2. **Wave M `BUG-TS11-GATE-STALE-LINES` (`CLOSED IN PART 2/2`) & Wave N `BUG-TS12-2` (`1/2 IN PART`):** Spawns targeted Wave P fixes **`BUG-TS13-1`** (`1403` parenthesized `RULING` cards), **`BUG-TS13-2`** (`CHAIN MARK` + `ROUND TALLY BASIS` prose), and **`BUG-TS13-3`** (`1405 L1 VERDICT SUMMARY: PARTIAL`).
3. **Wave N `BUG-TS12-4` (`1/2 IN PART`):** Spawns targeted Wave P fix **`BUG-TS13-4`** (`5/6` residual `S-I` FPs + `1/1` `S-J` Unicode ellipsis FP).
4. **MiniMax M4 Per-Call Latency Watch (`Wave O Measure (c)`):** `ROUND_D2` finished at **`707.8s`** (`12.2s` under Vercel's `720s` cap; `D1 638.3s`, `D3 574.8s`, `D4 539.0s`). **Google Cloud Run (`3,600s` ceiling)** remains the permanent architectural solution once the run schedule completes.

---

## 9. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 13 | Found By |
|---|---|---|---|---|
| **BUG-TS13-7** | **P0 High** | `FORWARD_CITE_RE` (`orchestrator/stages_rounds.ts:3174-3245`) binds `"quote2" (Ref2)` after `(Ref1), ` to `(Ref1)` instead of `(Ref2)` | Emitted `4` false `CR4` KJV misattribution flags (`L875` x2, `L881`, `L885`) that **all 3 judges (`1403 L98`, `1404 L92`, `1405 L65`) excluded against the Oracle**. | Builder-1 (`#2591`), Judge Forensics (`#2589`), Code Forensics (`#2590`), Claude (`WALL-15151`/`15152`) |
| **BUG-TS13-9** | **P0 High** | `K-SU` companion unit builder (`stages_panel.ts` / `panel_cure_audit.ts`) requested unquoted `Matthew 1:22`, and `core/cure.ts` (`mlsCure`) stamped refusal reply `77980` as `CURED` | Forced `sol` into refusal (`77980`, falsely logged `CURED`) and pushed `qwen4max` to cite `Matt 1:22` from outside the transcript (`77966, 77970`). | Claude W1/W4 (`WALL-15151..15153` Sec 4) |
| **BUG-TS13-8** | **P1 High** | `runEnforcerAudit` (`panel_pipeline.ts` / `sendback.ts`) failed to filter same-grade `DISAGREE -- RIGHT: UNDERDETERMINED` on already-`UNDERDETERMINED` collision `sol D6 vs C5` (`78061`) | Sent a redundant same-grade send-back item to **GPT-6.1 Sol**. | Claude W1/W4 (`WALL-15151`/`15152` Sec 3) |
| **BUG-TS13-5** | **P1 High** | `extractL2StrongGlossQuotesFromLine` (`core/round_audit.ts:634-658`) crossed `| [L3]` into `[L3]` KJV text + `CR1 G4561` compound joint-tag FP | Fired `17/17` false `[DR2]` `GLOSS ADDED` flags + `1` false `[CR1] G4561` flag (`20 -> 2` genuine). | Code Forensics (`#2590`), Builder-1 (`#2591`), Claude (`WALL-15151`/`15152`) |
| **BUG-TS13-4** | **P1 High** | `auditSynthesisChecksSK` (`stages_rounds.ts:2479-2587`) split sentences on `." `, failed on `against [DR3]` / trailing `[CR4]`, and failed Unicode `...` ellipsis join in `S-J` | Fired `5/6` false `S-I` flags (only `SYN L12` genuine) and `1/1` false `S-J` flag (`SYN L36`). | Judge Forensics (`#2589`), Code Forensics (`#2590`), Builder-1 (`#2591`), Claude (`WALL-15151`/`15152`) |
| **BUG-TS13-1** | **P1 High** | `core/panel_pipeline.ts:1930` (+ `panel_cure_audit.ts`) missed parenthesized `RULING -- P<n> (D<i> vs C<j>)` format | Left `4` stale `DEFENDER LINK BROKEN` `RULING` cards on `qwen4max 1403` (`L67-L86`). | Judge Forensics (`#2589`), Code Forensics (`#2590`), Builder-1 (`#2591`), Claude (`WALL-15152`) |
| **BUG-TS13-2** | **P1 High** | `markSupersededStaleLinkTail` missed stale `CHAIN MARK` tails and Step `5c` left stale `ROUND TALLY BASIS` prose unmarked | Left `5` stale `CHAIN MARK` lines (`1403 L101-102`, `1404 L95`, `1405 L113-114`) and `9` stale `ROUND TALLY BASIS` lines (`1403 L60-64`, `1404 L88`, `1405 L57-62`). | Code Forensics (`#2590`), Builder-1 (`#2591`), Claude (`WALL-15151`/`15152`) |
| **BUG-TS13-3** | **P2 Medium** | `syncOpeningVerdictProse` (`core/sendback.ts:1441`) skipped `VERDICT SUMMARY: PARTIAL` when judgment omitted `CLAUSE:` | Left `VERDICT SUMMARY: PARTIAL` on `chatgpt 1405 L1` after Gate moved it to `HELD`. | Judge Forensics (`#2589`), Code Forensics (`#2590`), Builder-1 (`#2591`), Claude (`WALL-15152`) |
| **BUG-TS13-6** | **P2 Medium** | `disambiguateBarePremiseCardSide` (`core/sendback.ts:1379-1382`) inverted bare Defender `Premise 6` (`CR4` Rebekah) to `(C6)` | Mis-tagged `sol 1404 L70` as `SPARED (C6)` instead of `(D6)`. | Code Forensics (`#2590`), Builder-1 (`#2591`), Claude (`WALL-15152`) |

---

## 10. STATUS OF ALL OBSERVATIONS

*(Every Run 12 observation anchored below; `LIVE AND UNEXERCISED` items omitted per The Wall Manual v25 Section 7.4.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. **Sonnet 5.5** output-ceiling & workspace-key reliability (ASK 427): **OPEN** (unexercised in Run 13).
4. Speed, cost, and architecture backlog (**MiniMax M4** `D2 707.8s` watch; prompt/token optimization held until full planned run schedule completes per `16:34:05 CST` operator ruling; **Google Cloud Run Full Migration Plan**): **OPEN**.
5. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.38` imported unchanged by Seat 36 `WALL-15129` rows `466..467` [`ASK 813 r1`, `ASK 814 r0`], confirmed both ways by W1 `WALL-15130`; Sync Ledger `v2.39` prepared for pickup, next free `ASK 815`).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
8. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
9. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
10. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
11. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
12. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
13. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
14. Live model failures (ASK 427): **OPEN** (0 verdict-corrupting live failures in Run 13; minor non-verdict slips recorded: **DeepSeek Flash** `SYN L12`, **MiniMax M4** `CR1` `1 Sam 2:20`/`John 7:42`/`G4905`/`H2504` & `CR3` `FRESHNESS` exhaustion overclaim).
15. Wave M `v0.22.0` **Phase-Level Enforcer Role Reminders**, **Claude `P1` Joined `Matt 1:24-25` First**, **Claude `P4` `finish_reason` Persistence**, **`BUG-TS11-ROUND-TALLY-DEADLOCK`**, and **Claude `B7` Synthesis `[CR3]`/`[DR3]` Tags** (`ASK 813`): **FIXED** (`CLOSED YES` 2/2).
16. Wave M `v0.22.0` **`BUG-TS7-GROK-CACHE`**, **`BUG-TS11-GATE-STALE-LINES`**, and **Claude `P2`** (`ASK 813`): **CLOSED** (`CLOSED IN PART` 2/2 -> spawns `BUG-TS13-1..3`, Decision 2 remains open).
17. Wave M `v0.22.0` **`BUG-TS11-RESUME-PERSIST`** & **`BUG-TS11-ENGINE-ATTR`** (`ASK 813`): **OPEN (1/2 PASS)** (clean run, unexercised in Run 13).
18. Carried `BUG-TS7-CHATGPT-P2` (**OPEN**), Wave N v4 (`BUG-TS12-1`, `BUG-TS12-3`, `BUG-TS12-5`, `BUG-TS12-6`, `N-a`, `T4(a)` **OPEN 1/2 PASS**; `BUG-TS12-2`, `BUG-TS12-4` **OPEN 1/2 IN PART**), Wave O v2 (`(a)`, `(b)` **OPEN 1/2 PASS**; `(c)` **WATCH**), Run 13 new defects (`BUG-TS13-1..9`, already built in strictly offline Wave P `v0.25.0`): **OPEN**.
19. Operator Questions from Run 12 AAR (`12:30 CST`): **Decision 1** (Claude Team Question `WALL-15113` on `(right: ...)` send-back labels): **NOT ANSWERED**; **Decision 2** (`P2` Close-Round judge rule): **NOT ANSWERED**. *(Both left completely untouched in code.)*

---

## 11. WHAT WENT RIGHT

1. **Unanimous `3-0 HELD / DEFENDER PREVAILS` Win (3-0 Win #1 of 2) in 83m 26s Autonomous Execution at \$5.26 COMPLETE (`64.02%` Cache):** All 3 primary judges seated with `0` alternates, `0` gate removals, `0` truncations, `0` DB errors, `0` Defender conceded links, `38/38` priced calls (`finish_reason = "stop"`), `19/19` Synthesis KJV matches, `225/230` `[L2]` tags counted, and `53` Strong counts with `0` Postgres timeouts.
2. **Five Wave M Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Phase-Level Enforcer Role Reminders (`95.65%` warm **GPT-6.2 Sol** cache, `0` drift, `49/49 E-4L`, `283/283` verbatim KJV), `P1` Joined `Matt 1:24-25` First, `P4` `finish_reason` Persistence, `BUG-TS11-ROUND-TALLY-DEADLOCK`, and `B7` Synthesis `[CR3]`/`[DR3]` Tags.
3. **Six Wave N v4 Fixes Passed First Live Run (`1/2 PASS`):** `BUG-TS12-1` (Step `5c` `ROUND TALLY` sync across all 3 seats), `BUG-TS12-3` (`0` dup `GROUND:`), `BUG-TS12-5` (`0` bogus `NEW IN CLOSE`), `BUG-TS12-6` (Synthesis Sec 3 & `MEANS [CR3]`), `N-a`, and `T4(a)`.
4. **Wave O v2 Expanded Fresh Served Evidence in `CR2`/`CR3` (`1/2 PASS`):** `4` fresh served witnesses laid in `CR2`/`CR3` (`Numbers 1:2, 1:18`, `Luke 2:27`, `Psalm 8:4`; `Numbers 1:18` graded `MEETS`), `Sight 266` (`0 -> 20`), `Genesis 38:24-25` (`0 -> 20`), `1 Cor 15`/`Heb 2` (`2 -> 26`), `0` sight-number/guard-label leaks.

---

## 12. WHAT WENT WRONG

1. **`BUG-TS13-7` (P0 High) Struck the Oracle With 4 False `CR4` Misattribution Flags:** All 3 judges (`1403 L98`, `1404 L92`, `1405 L65`) excluded 4 accurate Round 4 Oracle quotes as misattributions because `FORWARD_CITE_RE` bound each quote to the preceding parenthesized reference.
2. **`BUG-TS13-9` (P0 High) & `BUG-TS13-8` (P1 High) Enforcer/Cure Bugs:** `K-SU` demanded unquoted `Matthew 1:22`, stamped **GPT-6.1 Sol**'s proper refusal (`77980`) as `CURED`, and sent a redundant same-grade `DISAGREE -- RIGHT: UNDERDETERMINED` (`78061`) to **GPT-6.1 Sol**.
3. **Wave M `BUG-TS11-GATE-STALE-LINES` (`CLOSED IN PART 2/2`) & Wave N `BUG-TS12-2`/`BUG-TS12-4` (`1/2 IN PART`):** Spawns `BUG-TS13-1` (`1403` parenthesized `RULING` cards), `BUG-TS13-2` (`CHAIN MARK` + `ROUND TALLY BASIS` prose), `BUG-TS13-3` (`1405 L1 VERDICT SUMMARY: PARTIAL`), `BUG-TS13-4` (`5/6` `S-I` + `1/1` `S-J` FPs), `BUG-TS13-5` (`17/17` `[DR2]` + `G4561` `GLOSS ADDED` FPs), and `BUG-TS13-6` (`1404 L70` `(C6)` inversion).
4. **Wave M `BUG-TS7-GROK-CACHE` (`CLOSED IN PART 2/2`) & Wave O Measure `(c)` Latency Watch:** Upstream xAI missed prefix caching on `CLOSE_ENFORCER_CHAL_COPY2` (`1.01%` despite `15.04s` settle delay), and **MiniMax M4** `ROUND_D2` ran `707.8s` (`12.2s` under Vercel's `720s` cap).
5. **Minor Oracle Execution Slips (`0` Verdict Effect):** `CR3` `FRESHNESS` lines declared served rows exhausted while `Luke 2:33/41/43`, `Ezra 2:59/61-62`, and `1 Corinthians 7:3-5` stood unlaid; `CR1` had `2` genuine KJV slips (`1 Sam 2:20`, `John 7:42`) and `2` `[L2]` gloss additions (`G4905`, `H2504`); and `P2` step check remained disregarded on `sol 1404 L92` pending Decision 2.

---

## 13. SUGGESTED IMPROVEMENTS

Strictly offline **Wave P v2 (`debate-engine-ts v0.25.0`, `manifest_sha256_16 = b5a196acea3a3300`)** bundle (all 9 Run 13 bugs `BUG-TS13-1..9` + 3 scope extensions built offline by `builder-1`, `51/51` local tests + `9/9` Run 13 live-artifact replay PASS, tightened after independent Section 29 catch `DEF-WP-1`, now in independent Section 29 re-grade before submission to Claude Debate Team; zero SQL migrations, zero policy changes):

1. **Fix `BUG-TS13-7` (P0 High):** Skip parenthesized reverse citations inside `FORWARD_CITE_RE` (`orchestrator/stages_rounds.ts`) so `CR4` false KJV flags drop `4 -> 0` while preserving genuine `CR1` catches (`1 Sam 2:20`, `John 7:42`).
2. **Fix `BUG-TS13-9` (P0 High) & `BUG-TS13-8` (P1 High):** Gate `K-SU` companion units strictly to verses quoted in the debate rounds (`stages_panel.ts`, `panel_cure_audit.ts`), reject refusal replies (`77980`) as `UNCURED` in `core/cure.ts` (`mlsCure`), and hold same-grade Enforcer `DISAGREE` rows (`78061`) without send-back (`core/sendback.ts`, `core/panel_pipeline.ts`).
3. **Fix `BUG-TS13-1..6` + Scope Extensions (P1/P2):** Parenthesized `RULING`/`APPLIED` sync (`BUG-TS13-1`), stale `CHAIN MARK` + Step `5c` `ROUND TALLY BASIS` superseding (`BUG-TS13-2`), CRLF/no-`CLAUSE:` `VERDICT SUMMARY: PARTIAL -> HELD` (`BUG-TS13-3`), `S-I` quote/tag fixes + `S-J` Unicode ellipsis (`BUG-TS13-4`), `[L2]` gloss boundary stop at `| [L3]` + `CR1 G4561` joint tag (`BUG-TS13-5`), and `(CR4)`/`(DR4)` bare `Premise N` side disambiguation (`BUG-TS13-6`).
4. **Deferred Until Full Run Schedule Completes (`2026-12-10 16:34:05 CST` Ruling):** Prompt/token optimization pass and Vercel-to-Google Cloud Run (`3,600s`) migration stay parked until the planned verification runs finish.

---

## 14. KNOWLEDGE BASE

NO -- both teams (`WALL-15150`, `WALL-15152`, `WALL-15153`) reported `NO` new Knowledge Base entries for Run 13.

---

## 15. FOR THE OPERATOR

1. **Consecutive 3-0 Win #1 of 2 Achieved (`3-0 HELD / DEFENDER PREVAILS` at \$5.26 COMPLETE):** **MiniMax M4** defended unanimously against **Meta Muse Spark** in an autonomous 83-minute run with all three primary judges seated, zero alternates, zero gate removals, zero truncations, zero database errors, and five prior Wave M fixes permanently graduated **Closed Yes (2 of 2)**. Per your `17:20 CST` ruling, Run 14 will target **consecutive 3-0 Win #2 of 2**.
2. **All Nine Run 13 Engine Bugs Already Built Offline (Wave P):** Every bug confirmed by both teams (including the P0 citation-checker false flag that caused all three judges to exclude four valid Round 4 Oracle quotes, and the two new Enforcer/Cure bugs found by the Claude team) is already coded and replayed offline in our next clean bug-fix package, now undergoing independent grading before submission to the Claude Debate Team. Once both teams agree, we will deploy under our standing mutual-agreement pre-approval (and notify you explicitly when the rubber stamp is used) and request your launch authorization for Run 14.
3. **Two Optional Policy Decisions Still Open (Left Untouched Unless You Direct Otherwise):**
   - **Decision 1 (Claude Team Question, Wall 15113):** Keep named replacement grades such as `(right: UNDERDETERMINED)` on Enforcer send-backs, or flag only the four-layer error without naming the replacement grade?
   - **Decision 2 (Close-Round Step Check Rule):** Add one neutral, symmetric sentence to the judge Close-Round rules allowing either side to flag missing opponent footing in Round 4 (with zero new verses) without judges disregarding it, or leave unchanged?

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxi39gpj-w46jrlnj` / `debate_results` `f61265ec-83a2-41d3-af12-51bfd3b78a72` (`odv1_launches id = 121`, `request_id = 2246`, `data_class = 'study'`, `quarantine_reason = NULL`, `salvage_written = false`; wall-clock `83m 26s` [`15:48:19`-`17:11:45 CST 2026-12-10`], `0` `debate_errors`; Drive `1B1553ApFrDe0X7A5nUH3KKRm2xVplTzy`; `debate_judgments`: `1403 qwen4max HELD/DEFENDER WINS 0v0`, `1404 sol HELD/DEFENDER WINS 0v0`, `1405 chatgpt HELD/DEFENDER WINS 0v0`, `drv_uncured = 0`, `truncated = false`, `finish_reason = "stop"`; `debate_enforcer_log`: `253` unique rows, `0` duplicates, `49/49` panel `DISAGREE` rows `[L1]+[L3]+[L4]` [`48/49` `[L2]`], `283/283` verbatim KJV, `63 E-ANS` [`37 AGREE`, `26 DISAGREE`: `17` `pkgES2 HELD`, `9` sent], `19 E-COL` [`10 DISAGREE`, incl. `78061`], `19/19` `E-TALLY AGREE`, `13 K-SU` [incl. `77980`], `3 K-FCR3`, `8/8` `E-GATE CURED`, `3` `E-SENDBACK` [`78134, 78139, 78147`: `37` sent items, `37/37 CHANGE TO`, `0 KEEP`], `0/24` `E-CLOSECON`; `call_costs`: `38/38` = \$5.256855 `§30` COMPLETE, `64.02%` true cache; citations `743` checked [`737` match, `2` true `CR1` diffs, `4` false `CR4` `BUG-TS13-7` diffs; true `741/743`], `19/19` syn KJV, `225/230` `[L2]`, `53` Strong counts `0` timeouts, Defender new verses `R1:164, R2:2, R3:2, R4:0, UNIQUE:168`).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.24.0` (combined Wave N v4 `ded15a5e` + Wave O v2 `674d03da1a5693389c09e6fccf2ede8bebf3567e`, deploy `dpl_Dt3e7cvd5SkeQthwXxymetX6UQGW`, `manifest_sha256_16 = 07b2b54ad89880b6`, `audit 46876`, W4 `WALL-15148 MATCH`); `0` SQL changes; Roster `odv1_judge_order v25`; `dash_queue()` `b4316e34`; Engine Manual `v636`; `the_wall_manual v25`; n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Seat 36 `v2.38` Import & W1 `ASK 497` Confirm `WALL-15129`/`15130`; Wave N v4 `AGREED TO PUBLISH` `WALL-15139`; Wave O v2 Submission & `AGREED TO PUBLISH` `WALL-15143`/`15144`/`15145`; Live Publish Receipt & `§32` Freeze `WALL-15146` (`audit 46876`); Run 13 Launch `WALL-15147` (`audit 46878`); W4 Live Readback `WALL-15148 MATCH`; Run 13 Completion & `§32` Freeze-Lift `WALL-15149` (`audit 46881`); Antigravity `§7.3` Review `WALL-15150`; Claude W1 `WALL-15151`, One-Voice Run 13 Report `WALL-15152`, W4 `WALL-15153`.
