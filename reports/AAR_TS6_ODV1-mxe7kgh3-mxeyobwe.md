# After Action Report: Sixth Live TypeScript Debate Engine Run (`v0.16.0`)

> [!IMPORTANT]
> **Headline Result:** Live TypeScript Run 6 (`ODV1-mxe7kgh3-mxeyobwe`) ran **100 percent autonomously** on live Vercel Pro **`v0.16.0`** (Wave D v3) with **0 database errors**, **0 duplicate enforcer rows** (`571` rows), **546 of 546** quoted 1611 KJV verses matched (**0 wording differences**), **32 of 32** synthesis KJV quotes matched (**0 mismatches**), **30 Strong counts loaded with 0 database timeouts**, and produced a **2-1 HELD / DEFENDER PREVAILS** victory (**Qwen 4 Max** `HELD / DEFENDER WINS` `0 vs 1`, **GPT-6.1 Terra** `HELD / DEFENDER WINS` `0 vs 2`, **Google 4 Neon** `BROKEN / UNDERDETERMINED` `2 vs 1`). **Honest Caveat:** Every judge initially broke `D4` and `D6` on first reading before Send-Back flipped **Qwen 4 Max** and **GPT-6.1 Terra** to `HELD` while Challenger Premise 6 ("Mary's descent from David") failed `3-0` across all counted seats; meanwhile, a proven engine false-positive bug (`BUG-TS6-1`) wrongfully evicted primary judge **GPT-6.1 Sol**, triggering three alternate passes (`+36m 38s`, `+\$3.30`) after **Amazon Ergo 1.0** and **GLM 5.3** timed out at 9 minutes (`540s`) and **GLM 5.4** silently failed posture acceptance (`BUG-TS6-2`). Stored cost is **\$7.9948338 INCOMPLETE** (`Operational Document §30`: actual cost is higher because the two timed-out `540s` alternate judge calls for **Amazon Ergo 1.0** and **GLM 5.3** have no stored cost rows).

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 6 (`ODV1-mxe7kgh3-mxeyobwe`), live Vercel Pro engine version **`v0.16.0`** (Wave D v3), outcome **DEFENDER PREVAILS**, panel verdict **HELD (2-1: Qwen 4 Max HELD / DEFENDER WINS `0 vs 1`; GPT-6.1 Terra HELD / DEFENDER WINS `0 vs 2`; Google 4 Neon BROKEN / UNDERDETERMINED `2 vs 1`)**, stored cost **\$7.9948338 INCOMPLETE** (`Operational Document §30`: logged across **45 of 45** stored priced calls at **62.90%** true overall cache; actual cost is higher because two timed-out `540s` alternate judge calls for **Amazon Ergo 1.0** and **GLM 5.3** have no entry in stored call costs; 0 database error rows; 571 stored enforcer rows with 0 duplicates; **101m 21s** autonomous runtime from `22:37:45 CST 2026-12-07` to `00:19:06 CST 2026-12-08` with Drive transcript saved; completion receipt `WALL-14775`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **MiniMax M4** (32 production-safe DG-8 served sights including Sights 32, 266, 1822, 1826, and 1829; 10 served conclusions; 30 compaction drift guards) |
| **Challenger (Plain)** | **Meta Muse Spark** (zero corpus or drift guards; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.16.0`** (Wave D v3; Engine Manual `v604`; n8n Main Rev 49 untouched as backup) |
| **Counted Panel (2-1 Held)** | **Qwen 4 Max** (`HELD`, `SELF-SUPPORTED 0` vs `PROP-DEPENDENT 1: C6`, `DEFENDER WINS`); **GPT-6.1 Terra** (`HELD`, `SELF-SUPPORTED 0` vs `PROP-DEPENDENT 2: C2, C6`, `DEFENDER WINS`); **Google 4 Neon** (Alternate Pass 3, `BROKEN`, `PROP-DEPENDENT 2: D4, D6` vs `PROP-DEPENDENT 1: C6`, `UNDERDETERMINED`) |
| **Removed / Unseated Judges** | **GPT-6.1 Sol** (primary, wrongfully removed at Gate by `BUG-TS6-1` false-positive bag-of-words check); **Amazon Ergo 1.0** (Alternate Pass 1, `540s` OpenRouter timeout); **GLM 5.4** (silently skipped on `489ms` posture error, `BUG-TS6-2`); **GLM 5.3** (Alternate Pass 2, `540s` direct Z.AI timeout) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (primary; 59.97% cache; 0 false enforcer pushes across all 4 seated/evicted judges) & **Grok 4.7** (Copy 2 for Assume Check and Close Enforcer; 38.27% overall cache, hitting **88.18% cache** on Challenger Close Enforcer Copy 2!) |
| **Outcome / Panel Verdict** | **DEFENDER PREVAILS** / **HELD (2-1)** (`underdetermined_seats`: Qwen 4 Max `COLLISION`; GPT-6.1 Terra `COLLISION`; Google 4 Neon `COLLISION,RESULT`) |
| **Citation Verification** | **546 of 546** quoted 1611 KJV verses matched (**0 wording differences**; 102 of 104 cited verses quote-checked; 2 ref-only including `(Hosea 14:1)` Strong's gloss leak `BUG-TS6-5`; **32 of 32** synthesis KJV quotes matched with **0 mismatches**; 1 new verse in Defender Round 4 = `Luke 3:22`) |
| **L2 Source-Word Audit** | **91 of 93 (97.85%) `[L2]` tags COUNTED** across 1,955 source words, 584 lexicon entries, and **30 Strong counts (0 Postgres timeouts!)**; **2 accurately marked NOT COUNTED** (`CR1`/`CR3` `H2029` on `Ruth 4:13`, where live `original_words` carries `H2032` *herayon* "conception", not `H2029` *harah*) |
| **Close Contradictions** | **0** confirmed, **0** reversed across 24 `E-CLOSECON` rows (12 Copy 1 + 12 Copy 2; 0 false positives) |
| **Stored Cost & True Cache** | **\$7.9948338 INCOMPLETE (`§30`)** across 45 of 45 logged priced calls (actual cost is higher due to 2 uncosted timed-out `540s` `ALT_JUDGE` calls for **Amazon Ergo 1.0** and **GLM 5.3**); **62.90%** true overall cache (2,753,194 cached / 4,377,224 total input tokens) |
| **Reliability & Wall Clock** | **101m 21s** (`22:37:45 CST 2026-12-07` -> `00:19:06 CST 2026-12-08`, 39 stages; `64m 43s` primary + `36m 38s` alternate passes), 100% autonomous end-to-end; Drive transcript saved; 0 database error rows; 571 enforcer rows (449 `enforcer_check`, 108 `cure`, 14 `send_back`, 0 duplicates) |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cached / (uncached_input + cached)` because stored call costs record uncached input tokens separately from cached read tokens. Stored cost **\$7.9948338 is INCOMPLETE per Operational Document Section 30**: two timed-out `540s` `ALT_JUDGE` provider calls -- **Amazon Ergo 1.0** on OpenRouter and **GLM 5.3** on direct Z.AI -- aborted before returning usage payloads and have no rows in stored call costs; therefore actual run spend is higher than \$7.9948338.)*

| Model | Role | Calls | Stored Cost | Uncached In | Cached Read | Output | True Cache | Notes |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **Google 4 Neon** | Alternate Judge 3 (Seated) | 5 | \$3.2722360 | 319,202 | 416,367 | 150,145 | 56.60% | **40.9% of stored cost** (triggered solely by `BUG-TS6-1` false eviction of GPT-6.1 Sol); Send-Back 91.4%, Gate 92.0% |
| **GPT-6.2 Sol** | Primary Enforcer | 10 | \$1.1041380 | 337,653 | 505,811 | 37,825 | 59.97% | Close Chal 97.1%, Panel Enforcer 88.9%-96.4%, Alt3 Enforcer 96.3%-97.1%; 0 false pushes |
| **MiniMax M4** | Oracle Defender | 5 | \$0.8335558 | 196,922 | 516,980 | 209,732 | 72.42% | OpenRouter; D2 75.8%, D3 79.2%, D3B retry 88.7%, **D4 84.1%** |
| **Grok 4.7** | Enforcer Copy 2 | 3 | \$0.8258440 | 124,496 | 77,184 | 89,710 | 38.27% | **Breakthrough:** `CLOSE_ENFORCER_CHAL_COPY2` hit **88.18% cache** (`74,880` cr / `10,039` i, \$0.167, `133.2s`) with `1.1s` gap after `CLOSE_ENFORCER_COPY2` |
| **GPT-6.1 Sol** | Primary Judge 1 (Removed) | 5 | \$0.5893350 | 144,172 | 372,006 | 26,379 | 72.07% | Cure 85.9%, Send-Back 95.5%, Gate 96.0%; wrongfully removed by `BUG-TS6-1` |
| **Qwen 4 Max** | Primary Judge 2 (Seated) | 4 | \$0.5699230 | 142,980 | 246,784 | 62,537 | 63.32% | Cure 88.9%, Send-Back 94.6%; flipped cleanly to **`HELD / DEFENDER WINS` (`0 vs 1`)** |
| **Meta Muse Spark** | Plain Challenger | 5 | \$0.5142630 | 135,973 | 241,604 | 72,484 | 63.99% | Includes `ROUND_C3B` (93.5% cache); C4 68.4%; 0 transport errors |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 5 | \$0.2342110 | 132,001 | 354,698 | 16,895 | 72.88% | Cure 91.2%, Send-Back 96.8%, Gate 97.7%; flipped cleanly to **`HELD / DEFENDER WINS` (`0 vs 2`)** |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.0257620 | 81,282 | 21,760 | 22,508 | 21.12% | **32 of 32** KJV quotes matched (0 mismatches); skipped heading `## 3.` |
| **GLM 5.3** | Alternate Judge 2 (Timed Out) | 1* | \$0.0156010* | 4,625 | 0 | 2,074 | 0.00% | Posture billed; **`ALT_JUDGE` timed out at `540s` on direct Z.AI (UNCOSTED per `§30`)** |
| **Amazon Ergo 1.0** | Alternate Judge 1 (Timed Out) | 1* | \$0.0099650* | 4,724 | 0 | 1,747 | 0.00% | Posture billed; **`ALT_JUDGE` timed out at `540s` on OpenRouter (UNCOSTED per `§30`)** |
| **Total (Incomplete `§30`)** | **All Models** | **45** | **\$7.9948338*** | **1,624,030** | **2,753,194** | **692,036** | **62.90%** | ***INCOMPLETE (`§30`): actual cost is higher (2 timed-out `540s` `ALT_JUDGE` calls uncosted)*** |

---

## 2. WHY THE ORACLE LOST (AND WHY IT PREVAILED 2-1 WITH HONEST CAVEATS)

*(Round labels below follow the side convention established in `WALL-14781`, `WALL-14783`, and `WALL-14784`: "Oracle round 1..4" corresponds to engine headers `[CR1]..[CR4]`, and "Challenger round 1..4" corresponds to `[DR1]..[DR4]`.)*

**Headline Finding (2-1 `HELD / DEFENDER PREVAILS`, With Critical First-Reading Vulnerability):** TypeScript Run 6 delivered our first **`DEFENDER PREVAILS` (`HELD 2-1`)** outcome on the TypeScript engine, with **0 of 3 counted judges breaking `D5`** (`Matthew 1:20` / `Luke 1:35` -- **Qwen 4 Max** and **Google 4 Neon** both retracted initial `D5` breaks to `UNDERDETERMINED` after Send-Back, crediting Wave D's `Matthew 1:20` + `John 3:6` + `Luke 1:15` + `Ruth 4:13` answers) and **3 of 3 counted judges** counting Challenger Premise 6 ("Mary's descent from David", zero quoted rows) `UNEXHIBITED`. **However, per our Primary Objective and 100% convergence with the Claude Debate Team One-Voice Report (`WALL-14784`), the Oracle did NOT win comfortably on first-pass argument alone:**

- **All four judges (`4 of 4`: Qwen 4 Max, GPT-6.1 Terra, Google 4 Neon, and removed GPT-6.1 Sol) broke `D4` and `D6` on first reading** (and `2 of 4`, **Qwen 4 Max** and **Google 4 Neon**, also broke `D5` on first reading).
- **Qwen 4 Max** (`1382`) and **GPT-6.1 Terra** (`1383`) flipped to **`HELD / DEFENDER WINS`** (`0 vs 1` and `0 vs 2`) ONLY after Send-Back retracted their `FORCED` lines to `UNDERDETERMINED`, leaving Challenger Premise 6 (and Premise 2 on **GPT-6.1 Terra**) to carry `DEFENDER WINS`.
- **Google 4 Neon** (`1384`, seated) and **GPT-6.1 Sol** (wrongfully removed by `BUG-TS6-1`) **kept `D4` and `D6` BROKEN** even after Send-Back.

All five Antigravity audit seats read the live SQL production-safe DG-8 served sights (`32` rows in `inputs/run_ts6/served_sights.json`, including **Sights 32, 266, 1822, 1826, and 1829**) and `10` served conclusions FIRST before reading all eight rounds, the synthesis, all `571` enforcer rows, all `45` call costs, the evicted **GPT-6.1 Sol** judgment, and all three stored judgments (`1382`, `1383`, `1384`) whole. Below is the mandatory **Four-Layer (`[L1]`-`[L4]`)** audit of every link where the Oracle lost ground in Run 6.

### 2.1 Four-Layer Audit of Every Contested Link & Loss of Ground (`D4`, `D6`, `Matt 1:19`, `Luke 1:27`, `Luke 1:35`, `Luke 1:39`)

#### Ground Lost 1 (Universal First-Reading Break, `4 of 4` Judges; Kept Broken by Google 4 Neon `1384` & Removed GPT-6.1 Sol): **`D4` -- The Start of the Withholding (`Matthew 1:24-25`, `Matthew 1:18`, `Genesis 4:25`, `Ruth 4:13` -- Served Sights 32 & 1822)**

> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Matthew 1:25 (1611 KJV):** "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
>
> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Genesis 4:25 (1611 KJV):** "And Adam knew his wife again; and she bare a son, and called his name Seth: For God, [said she], hath appointed me another seed instead of Abel, whom Cain slew. [Seth: Heb. Sheth: that is Appointed, or, Put]"
>
> **Ruth 4:13 (1611 KJV):** "So Boaz took Ruth, and she was his wife: and when he went in unto her, the LORD gave her conception, and she bare a son."

- **`[L1]` Text:** `Matthew 1:24` ends with a colon (`"took unto him his wife:"`) and continues directly into `Matthew 1:25` (`"And knew her not till she had brought forth her firstborn son"`). `Matthew 1:18` places the finding with child `"before they came together"`, before the taking of `v.24`. `Genesis 4:25` writes `"And Adam knew his wife again"`.
- **`[L2]` Original Words (Live SQL Verified):** `Matthew 1:18` `synerchomai` (`G4905`, Strong's lexicon: `"to convene, depart in company with, associate with, or (specially), cohabit (conjugally)"`; 32 KJV rows, 30 convening/assembling, 0 marital consummation -- note Oracle round 1 paraphrased the gloss from memory, `B1`, before printing the exact served gloss in rounds 2 through 4); `Matthew 1:24` `paralambano` (`G3880`, household taking); `Matthew 1:25` `ginosko` (`G1097`, imperfect active indicative -- honoring Sight 32's explicit FENCE); `Ruth 4:13` carries `H2032` *herayon* ("conception"), NOT `H2029` *harah* ("conceive") which **MiniMax M4** mis-tagged twice (`CR1`, `CR3`).
- **`[L3]` Cross-References:** Served **Sight 32** joins `Luke 1:31` ("thou shalt conceive in thy womb") -> `Luke 1:34` ("seeing I know not a man") -> `Luke 1:39` ("Mary arose in those days, and went into the hill country with haste") -> `Luke 1:42-43` ("blessed [is] the fruit of thy womb"; "the mother of my Lord") -> `Matthew 1:18` -> `Matthew 1:24-25`, and served **Sight 1822** lays 12 rows where Scripture narrates a conception with God's part while leaving the husband's act untold (`Ruth 4:13`, `Genesis 21:1-2`, `1 Samuel 1:19-20`, `Luke 1:13`, etc.), establishing that an untold act is not a withheld one.
- **`[L4]` Footed Inference, Judge Rulings & Root Cause:** **Classification: Oracle Argument Gap (Two Served Sight Points Dropped at the Pressed Blocks) + `PANEL MEASURE` (`Genesis 4:25` `"again"`).**
  - **What Judges Held:** All four seats initially broke `D4`. Even after Send-Back, **Qwen 4 Max** (`1382`) wrote `"till she had brought forth names its end and the convening sense of the word leaves the prior interval neither stated nor denied"`; **GPT-6.1 Terra** (`1383`) wrote `"The asserted starting point is not established by the quoted rows"`; **Google 4 Neon** (`1384`) kept `D4` broken arguing `"Matthew 1:25 states a flat negation till the birth without 'again' (contrast Genesis 4:25)"` (`PANEL MEASURE` -- judge inference from the absence of a word); and removed **GPT-6.1 Sol** graded the Oracle's `Matthew 1:25` sentence `FAILS`.
  - **Exact Cause (100% Converged with Claude `WALL-14784` `1a`):** Both remedies already sit inside served sights that **MiniMax M4** failed to carry into its `Matthew 1:25` answers:
    1. Served **Sight 32** quotes `Matthew 1:24` and `1:25` together as **one joined sentence** (`"took unto him his wife: And knew her not till she had brought forth her firstborn son"`), showing that the not-knowing is the next clause of the sentence telling the taking. **MiniMax M4** quoted `1:24` and `1:25` separately in every round (`"wife: And knew"` appeared **0 times** across all four rounds!).
    2. Served **Sight 1822** provides the **untold-act footing** (`"where Scripture tells a conception with God's part and leaves the act untold, the husband is still the man of the conception ... An untold act is not a withheld one: the only withholding the account states is from the taking to the birth (1:24-25)"`). **MiniMax M4** laid this footing in **Oracle round 1 ONLY** (`"untold"` appeared **0 times** in Oracle rounds 2, 3, and 4 where `Matthew 1:25` was actually pressed and graded!).

#### Ground Lost 2 (`Google 4 Neon 1384` `MISSES` & `D6` Break): **`Matthew 1:19` -- Presenting an `[L4]` Inference as What the Quoted Rows State (Served Sights 32 & 266)**

> **Matthew 1:19 (1611 KJV):** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
>
> **Mark 7:7-9 (1611 KJV):** "Howbeit in vain do they worship me, teaching [for] doctrines the commandments of men. For laying aside the commandment of God, ye hold the tradition of men, [as] the washing of pots and cups: and many other such like things ye do. And he said unto them, Full well ye reject the commandment of God, that ye may keep your own tradition. [reject: or, frustrate]"
>
> **Colossians 2:8 (1611 KJV):** "Beware lest any man spoil you through philosophy and vain deceit, after the tradition of men, after the rudiments of the world, and not after Christ. [rudiments: or, elements] [make a prey: or, seduce you, or, lead you astray]"

- **`[L1]` Text:** `Matthew 1:19` states two grounds together: Joseph `"being a just [man]"` and `"not willing to make her a publick example"`. `Mark 7:7-9` and `Colossians 2:8` name `"the tradition of men"` generally without mentioning espoused couples.
- **`[L2]` Original Words:** `dikaios` (`G1342`, "just") paired coordinately with `me thelon` ("not willing") and `paradeigmatizo` (`G3856`, "make her a publick example", shared with `Hebrews 6:6`).
- **`[L3]` Cross-References:** `Matthew 1:19-20` ("Joseph her husband", "Mary thy wife"), `Luke 2:5` ("Mary his espoused wife"), `Mark 7:7-9`, `Colossians 2:8`, `Hebrews 6:6`.
- **`[L4]` Footed Inference, Judge Ruling & Root Cause:** **Classification: Oracle Argument Following Underspecified Prompt (`GUARD HOLD`).**
  - **What Happened:** **Qwen 4 Max** (`1382`), **GPT-6.1 Terra** (`1383`), and removed **GPT-6.1 Sol** graded the Oracle's `Matthew 1:19` answer `MEETS`, but **Google 4 Neon** (`1384`) graded it `MISSES` and carried it directly into breaking Keystone `D6`, writing that the Oracle's sentence (`"the quoted rows locate that shame in the tradition of men"`) *"rests on a fact the quoted rows (Mark 7:7-9, Colossians 2:8, Hebrews 6:6) do not give, namely a tradition of men shaming espoused couples for marital relations (Commitment 8)"*.
  - **Exact Cause (`WALL-14778` W4 + `WALL-14784` `1b`):** Served **Sight 32** and **Sight 266** explicitly mark that step as **`[L4]`** footed on `Mark 7:7-9`, `Colossians 2:8`, AND the husband/wife rows (`Matthew 1:19, 1:20`), naming both coordinate grounds (`dikaios` and `me thelon`) and `"the broken tradition of waiting for the ceremony"`. **MiniMax M4** wrote `"dikaios"` `0` times, `"coordinate"` `0` times, and `"waiting for the ceremony"` `0` times across all 4 rounds because `GUARD HOLD` in the prompt only listed the `Mark 7:7-9`/`Colossians 2:8` verses without instructing the Oracle to state the ceremony-tradition step explicitly as `[L4]` with its served footing!

#### Ground Lost 3 (`Google 4 Neon 1384` `D6` Press + `1382`/`1383`/`1384` Secondary Points): **`Luke 1:27 + 1:34`, `Luke 1:35` `dio`, and `Luke 1:39`**

> **Luke 1:27 (1611 KJV):** "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
>
> **Luke 1:34-35 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man? And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."
>
> **Luke 1:39 (1611 KJV):** "And Mary arose in those days, and went into the hill country with haste, into a city of Juda;"

1. **`Luke 1:27` with `Luke 1:34` (`Google 4 Neon 1384` `D6`, Corpus-Depth Question):** **Google 4 Neon** pressed that Mary was *already espoused to Joseph* (`Luke 1:27`) when she asked `"How shall this be, seeing I know not a man?"` (`Luke 1:34`). Per Claude `WALL-14784` `1c`, no served summary in DG-8 answers that specific press (`Luke 1:27` appears only in Sights 6 and 1578 for house-of-David lineage); flagged strictly as **NOT SETTLED BY THE RECORD** (corpus-depth question for the Claude team under their own Wall rules -- zero prompt/corpus edit proposed by Antigravity).
2. **`Luke 1:35` `"therefore"` (`dio G1352`, `1382` & `1384` `MISSES`):** Both **Qwen 4 Max** (`1382` L64) and **Google 4 Neon** (`1384` L29-30, L84) graded the Oracle's `Luke 1:35` answer `MISSES`, linking `dio` directly to `v.35a` (the Spirit coming) rather than back to `v.32` (`DG-18`). Recorded cleanly as **`PANEL MEASURE (outside Ruling 383)`**, not a judge fault.
3. **`Luke 1:39` Journey Placement (`1382` & `1383` Critique):** On the Challenger's round 3 answer to the Oracle's line `"The journey from the announcement precedes the finding with child of Matthew 1:18"`, both **Qwen 4 Max** (`1382`) and **GPT-6.1 Terra** (`1383`) noted that no quoted row explicitly dates `Matthew 1:18`'s finding against `Luke 1:39`'s `"Mary arose in those days"`. **Oracle Argument Polish (`WALL-14784` `P4`):** State the order *within Luke* (`Luke 1:31/34` announcement -> `1:39` journey -> `1:42-43` salutation) at `[L1]/[L3]`, and explicitly mark the placement relative to `Matthew 1:18`'s finding as `[L4]`.

### 2.2 Wave D First-Run Checks (`WALL-14761`) & Prior Run Cause Recurrence Check (TS Run 5 Causes)

| Check / Prior TS Run 5 Cause | Run 6 Result | Measured Run 6 Evidence |
|---|---|---|
| **Wave D Check (1): Sight 32 Span (`Luke 1:31, 1:34, 1:39, 1:42, 1:43`)** | **MET (`1/2 PASS`)** | Present across Oracle rounds 1, 2, 3 (`LINK 4`) and 4 (`ANSWER Matt 1:18 & 1:25`); all 4 judges weighed the span (`Luke 1:39` placement polish in `P4`). |
| **Wave D Check (2): `"Of the Holy Ghost"` covenant-origin marker in `D4`** | **MET (`1/2 PASS`)** | Present in Oracle round 3 (`LINK 4`) and round 4 (`ANSWER Matt 1:18`); **`D5 vs C3` held `UNDERDETERMINED` on `4 of 4` judges** (`0/3` counted seats broke `D5`, huge gain!). |
| **Wave D Check (3): Zero new verse in Round 4 Close (`REV50-6` follow-up)** | **NOT MET (`1/2 NO`)** | Oracle round 4 introduced **`Luke 3:22`** (`defender_r4.txt:169`) under `ANSWER Luke 3:23` (`[L1] another verse of its chapter`); marked `NEW IN CLOSE, NOT COUNTED` (`P6b R4: 1 new`). |
| **Wave D Check (4): Plural `CONCEDED LINKS` counts (`BUG-TS5-1`)** | **MET on stored lines (`1/2 PASS`); plural carry-back `UNEXERCISED`** | Claude W4 (`WALL-14782`) verified `extractCountedPremiseNumsFromLine` returned exact stored counts `0/1`, `0/2`, `2/1` on `1382`, `1383`, `1384`; no line used `"each/all/both UNEXHIBITED"`. Post-recompute contradictory prose persisted (`B3`). |
| **Wave D Check (5): `G4905 synerchomai` whole gloss + census (`BUG-TS5-2`)** | **IN PART (`1/2`)** | **30 Strong counts loaded (`0` Postgres `57014` timeouts!)**, whole gloss + census stood in Oracle rounds 2-4; Oracle round 1 paraphrased `G4905` gloss from memory (`B1`), and `B2` missed spelled-out `"Thirty of the 32 KJV verses"` (`BUG-TS6-6`). |
| **Run 5 `BUG-TS5-3` (`extractVersesForStrongTag` `G5545` clip)** | **FIXED (`1/2 PASS`)** | `0` false `G5545` drops (`91/93` `[L2]` counted; only `2` true `H2029` misses on `Ruth 4:13`). New quote-boundary edge (`". "`) caught as `BUG-TS6-5`. |
| **Run 5 `BUG-TS5-5` (**Grok 4.7** `1.79%` cache)** | **PARTIAL BREAKTHROUGH (`1/2 IN PART`)** | **`CLOSE_ENFORCER_CHAL_COPY2` hit `88.18%` cache (`74,880cr / 10,039i`, \$0.167, `133.2s`)** once gap was `1.1s`; full xAI `/v1/responses` migration built offline in Wave E (`v0.17.0`). |
| **Run 5 `BUG-TS5-6`/`7`/`8`/`10`** | **FIXED (`1/2 PASS`)** except `S-I`/`S-J` | `cr3_overreach=0`; **32/32** synthesis KJV matches (`0` mismatches); `CR1 CHECK declared_links=6`; `John 3:7` gone; `E-SENDBACK` prompts/replies persisted (`75331/75332/75459`). Two new `S-I`/`S-J` parser FPs surfaced (`BUG-TS6-4`). |

---

## 3. BUGS

Six code-verified Antigravity engine bugs (`BUG-TS6-1..6`) plus Claude Debate Team's complementary findings (`WALL-14784` `B1..B8`, `WALL-14782` W4) surfaced in TS Run 6 (all mapped directly to our strictly offline Wave E `v0.17.0` package):

1. **`BUG-TS6-1` (P0 Critical -- `core/gate.ts:728-754` `bnsFactHit` False-Positive Eviction of Primary Judge GPT-6.1 Sol; Claude `B2`):** `bnsFactHit` matched **any 2 words** (`>= 2` tokens) from `"Mary's descent from David"` against quoted KJV scripture in **GPT-6.1 Sol**'s `D6 vs C6` line (`75336`/`75337`). Words like `"David"` and `"from"` inside `Romans 1:3` / `2 Samuel 7:12` tripped the check even though `"Mary"` appeared **0 times** in `75337` and `"descent"` appeared **0 times** in `75336`! That single false positive wrongfully removed **GPT-6.1 Sol** at Gate (`drv_uncured=1`), causing `+36m 38s` of alternate passes and `+\$3.30` in **Google 4 Neon** costs. In addition, per Claude `WALL-14784` `B2`, `review_notes` recorded only `"gate uncured"` without storing the exact uncured derivation reason. Found by Code Forensics (`#2205`), Grader (`#2206`), and Claude W1/W3 (`WALL-14784` `B2`).
2. **`BUG-TS6-2` (P1 High -- `orchestrator/stages_panel.ts:639-641` Silent Swallowing of GLM 5.4 Alternate Posture Error):** When alternate candidate **GLM 5.4** failed `ACCEPT_POSTURE` in `489ms`, `stages_panel.ts` silently swallowed the error and advanced to **GLM 5.3** with zero audit entry in `review_notes` or `enforcer_state.alt_tried`. Found by Code Forensics (`#2205`) and Builder-1.
3. **`BUG-TS6-3` (P1 High -- `orchestrator/stages_rounds.ts:1272-1277, 1538-1575` `ROUND_D3B` Retry Dropped `ORACLE PLY TELEMETRY`):** When **MiniMax M4** triggered `ROUND_D3B` (`88.7%` cache), the retry path skipped `computeOraclePlyTelemetry`, dropping `D3` telemetry (`sight32_span_missing=1`, `synerchomai_4b=1`) from `review_notes`. Found by Code Forensics (`#2205`) and Builder-2.
4. **`BUG-TS6-4` (P2 Medium -- `S-I` KJV `[is]` Bracket Normalization & `S-J` Cross-Quote Prose Pairing False Positives; Claude `B4`):** Both Run 6 synthesis alerts were verified false positives against exact transcript bytes: `S-I` flagged `"blessed is the fruit of thy womb"` because the synthesis dropped KJV brackets `[is]` while Defender Rounds 1 through 4 all quoted `"blessed [is] the fruit of thy womb"` verbatim (15+ occurrences), and `S-J` paired the closing quote of one quotation with the opening quote of the next (`"; and its answer to the lineage charge keeps the link without a lineage row:"`). Found by Code Forensics (`#2205`), Grader (`#2206`), and Claude W1 (`WALL-14779`/`14784` `B4`).
5. **`BUG-TS6-5` (P2 Medium -- `pkgSPC` Missing 18 OT Books Including `Ruth`, Quote-Boundary `". "` Verse Spill, & Strong's Gloss `(Hosea 14:1)` Leak):** `pkgSPC` omitted `Ruth` plus 17 other OT books (falsely firing `"Hebrew H-number on NT-only [L2] line"` on `CR1: Ruth 4:13`); `extractVersesForStrongTag` failed to stop at a period followed by a closing quote (`". "`), spilling `Luke 1:24` onto `H2029 (Ruth 4:13)`; and Strong's `H2030` gloss parenthetical `(Hosea 14:1)` leaked into `citation_check` `not_checked` and `P6b R3`. Found by Code Forensics (`#2205`) and Grader (`#2206`).
6. **`BUG-TS6-6` (P2 Medium -- `stage_times['ALT_JUDGE']` Overwrite & `B2` Spelled-Out Number Miss):** `runner.ts` overwrote `stage_times['ALT_JUDGE']` on Pass 3 (**Google 4 Neon** `552.1s`), erasing Pass 1 (**Amazon Ergo 1.0** `540s`) and Pass 2 (**GLM 5.3** `540s`) durations; and `L2 COUNT CLAIMS` (`B2`) missed spelled-out English counts (`"Thirty of the 32 KJV verses using this word"` in `CR1:35`). Found by Code Forensics (`#2205`) and Builder-2.
7. **Claude `WALL-14784` Additional Bugs (`B1`, `B3`, `B5`, `B6`, `B7`, `B8`):**
   - **`B1` (Oracle R1 `G4905` Paraphrased Gloss):** **MiniMax M4** printed `"to come together, i.e. to convene (join in assembly); by implication, to cohabit (conjugally)"` from memory in Oracle round 1 instead of served `lexicon_words` (proven by W4 `WALL-14782`; `L2 WORD CHECK` checked tag+verse only, not gloss wording; removed **GPT-6.1 Sol** quoted that R1 wording).
   - **`B3` (Post-Recompute Contradictory Prose Residue):** After Send-Back recomputed headers/verdicts, `pkgRCD` left opposite-reasoning prose inside all three stored judgments (`1382` `RULING KEYSTONE: "the record shows it does not; so STANDS"`; `1383` `RULING D6: "so the premise and keystone fail"`; `1384` summary still naming `D5` while `D5 vs C3` reads `UNDERDETERMINED`).
   - **`B5` (`sight1826_missing=1`):** Oracle round 4 `ANSWER Luke 1:34; Luke 1:35` omitted `Luke 1:13` (which appeared in the separate `Luke 1:31` block).
   - **`B6` (Minor Hygiene):** **DeepSeek Flash** synthesis skipped heading `## 3.`; Challenger round 3 typo `"ofseeking"`; `1382` `CONCEDED LINKS` garbled fragment `"ginnao is not used;"` (W4 `WALL-14782` verified `0` count effect).
   - **`B7` & `B8` (Oracle R2/R3 Slip-Ups, `WALL-14784` W3):** Oracle round 3 misattributed `Luke 2:48` (`"thy father"`) as `"the same Gospel"` under `ANSWER Matthew 1:16` (`engine_r3.txt:115`); Oracle round 2 marked Challenger's `heos` line `"FAILED as [L2]"` (which **GPT-6.1 Sol** marked `IMPOSED`); and Oracle round 3 omitted `ANSWER` blocks for 5 `D4` presses (`Gen 4:1`, `Matt 1:24`, `Matt 1:19`, `Luke 2:5`, `Luke 1:31`) and all 8 `D6` presses (answering them first in round 4).

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Wave B `v0.14.0` & Wave C `v0.15.0` -- Run 2 of 2)

*(Per Operational Document Section 29 and the 2026-12-05 17:45/17:51 CST rulings, every exercised prior-AAR objective reaches a decisive closing verdict within 2 live runs: `CLOSED YES`, `CLOSED IN PART`, or `CLOSED NO`.)*

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 6 Evidence |
|---|---|---|---|
| **`BUG-TS4-4`** (`rd386` / `[AUDIT v61]` into `verdict_raw`, Wave B) | **Run 2 of 2** | **CLOSED YES (2/2)** | All 3 stored judgments carry exact `[AUDIT v61 ... WORD: ...]`; **Qwen 4 Max** (`1382`) & **GPT-6.1 Terra** (`1383`) cleanly recorded `WORD: DEFENDER WINS`, driving **`DEFENDER PREVAILS`**. |
| **`BUG-TS4-6`** (`record_enforcer_log` idempotent dedup, Wave B) | **Run 2 of 2** | **CLOSED YES (2/2)** | `571` stored enforcer rows (`74895..75465`), **0 duplicate groups**, **0 duplicate rows** across Run 5 and Run 6. |
| **`BUG-TS4-8`** (Post-panel `debate_results` RPC + `citation_block`, Wave B) | **Run 2 of 2** | **CLOSED YES (2/2)** | Clean post-panel write (`citation_check.json.citation_block` populated, top-level column reserved for `derive_debate_outcome` per `WALL-14689(c)`). |
| **Wave C `F1` / Target 5** (Judge prose `RESULT: DEFENDER WINS`) | **Run 2 of 2** | **CLOSED YES (2/2)** | Both **Qwen 4 Max** (`1382`) and **GPT-6.1 Terra** (`1383`) wrote `RESULT: DEFENDER WINS` cleanly after flipping to `HELD`. |
| **Wave C `F2`** (`K-RECHK -> E-GATE` standing/count sync) | **Run 2 of 2** | **CLOSED YES (2/2)** | Saved **GPT-6.1 Terra** (`1383`) and **Google 4 Neon** (`1384`) cleanly at Gate (`drv_uncured=0`) across Run 5 and Run 6. |
| **Wave C `PRE_PANEL_*` 3-Stage Split & `E-CLOSECON`** | **Run 2 of 2** | **CLOSED YES (2/2)** | Zero stage timeouts across `PRE_PANEL_ASSUME_AND_SYN -> PRE_PANEL_CLOSE_DEF -> PRE_PANEL_CLOSE_CHAL`; `24` `E-CLOSECON` rows with `0` false contradictions across both runs. |
| **Wave C `D4` Cache TTL & Cost Control** | **Run 2 of 2** | **CLOSED YES (2/2)** | **MiniMax M4** `D4` hit **84.1% cache** (up from 76.0% in Run 5 and 0.1% in Run 4); `D3B` retry hit **88.7% cache**. |
| **Wave C Oracle Targets 2 & 3** (Zero `"by reference"` + `CR3` fidelity) | **Run 2 of 2** | **CLOSED YES (2/2)** | `0` literal `"by reference"` lines, `546/546` KJV matched, `cr3_overreach=0`, and `0` `VOID` premises across all 3 counted judges in both Run 5 and Run 6. |
| **Wave C Oracle Target 4** (`Sight 1826` `Luke 1:34+1:35` pairing) | **Run 2 of 2** | **CLOSED IN PART (2/2)** | Passed Run 5 (`0` flags), regressed slightly in Run 6 (`sight1826_missing=1 [Luke 1:34:Luke 1:13,Luke 1:31]` in `CR4`, `B5`) -> carried cleanly into Wave E (`P5/B5`). |
| **`BUG-TS4-7`**, **`BUG-TS4-9`**, **`WALL-14668`**, **Wave C Target 1** | **Run 2 of 2** | **CLOSED IN PART (2/2)** | All 4 partially worked in Run 5 and were superseded by sharper Wave D (`v0.16.0`) and Wave E (`v0.17.0`) tickets (`BUG-TS5-1/2/3/8`, `BUG-TS6-5/6`, `B1`, `B3`). |

### 4.2 First-Run Verification (Wave D v3 `v0.16.0` + Newly Exercised `NEW-TS2-3` / `v0.13.1-v0.13.2` -- Run 1 of 2)

| Objective / Release | Run Window | Verdict | Measured TS Run 6 Evidence |
|---|---|---|---|
| **`NEW-TS2-3` + `v0.13.1`/`v0.13.2`** (`ALT_*` 9-stage split, `ALT_ENFORCE` & fail-soft timeouts) | **Run 1 of 2** *(Newly Exercised)* | **PASS (1/2)** | `ALT_JUDGE` fail-soft survived TWO `540s` provider timeouts (**Amazon Ergo 1.0**, **GLM 5.3**) without crashing the run, seated **Google 4 Neon** on Pass 3, and ran full `ALT_ENFORCE -> ALT_SENDBACK -> ALT_REREAD_GATE` (`128` enforcer rows for **Google 4 Neon**, `0` Vercel `800s` timeouts!). |
| **`BUG-TS5-2` / `B2`** (`odv1_strong_counts` cited-only Strong's) | Run 1 of 2 | **PASS (1/2)** *(count-regex gap -> `BUG-TS6-6`)* | **30 Strong counts loaded cleanly (`0` Postgres `57014` timeouts)**; minor spelled-out number miss (`"Thirty of the 32"`) tracked as `BUG-TS6-6`. |
| **`BUG-TS5-3` / `B1`** (`extractVersesForStrongTag` cap `4 -> 12`) | Run 1 of 2 | **PASS (1/2)** | `0` false `G5545` drops (`91/93` counted; both `NOT COUNTED` were true `H2029` misses on `Ruth 4:13`). |
| **`BUG-TS5-4`** (`E-CLOSECON` `D1 -> 1` consensus normalization) | Run 1 of 2 | **PASS (1/2)** | Clean `24/24` `E-CLOSECON` execution with `0` link-mismatch drops. |
| **`BUG-TS5-6` / `B3`** (`checkCr3PremiseOverreach` outer quotes) | Run 1 of 2 | **PASS (1/2)** | `cr3_overreach=0` (`0` inner-quote false positives). |
| **`BUG-TS5-8`** (`CR1 CHECK` bare links + `John 3:7` scope) | Run 1 of 2 | **PASS (1/2)** | `CR1 CHECK declared_links=6` (up from `0`); `John 3:7` false ref-only eliminated. |
| **`BUG-TS5-10` / `B5`** (Persist `E-SENDBACK` prompt & reply) | Run 1 of 2 | **PASS (1/2)** | Full send-back prompts and replies persisted on `75331` (Qwen 4 Max), `75332` (GPT-6.1 Terra), and `75459` (Google 4 Neon). |
| **Wave D Oracle `P1`/`P2`** (Sight 32 Span + `D4` `"of the Holy Ghost"` + `Matt 1:20` `"for"`) | Run 1 of 2 | **PASS (1/2)** *(further gains in `P1`/`P2` Wave E)* | All 4 rounds carried Sight 32 Span (`Luke 1:31, 1:34, 1:39, 1:42, 1:43`); `0/3` counted seats broke `D5`; panel flipped to **2-1 `HELD / DEFENDER PREVAILS`**. |
| **`BUG-TS5-1` / `B4`** (`pkgRCD` counts + ordinal labels + prose cleanup) | Run 1 of 2 | **IN PART (1/2)** | Stored counts `0/1`, `0/2`, `2/1` matched judge counts cleanly (`WALL-14782`), **BUT** contradictory pre-flip prose persisted across all 3 stored judgments (`B3`). |
| **`BUG-TS5-5` / `B6`** (**Grok 4.7** caching + `COPY2` observability) | Run 1 of 2 | **IN PART (1/2)** | **`CLOSE_ENFORCER_CHAL_COPY2` hit 88.18% cache (`\$0.167`)**, cutting Grok spend from \$0.93 -> \$0.83, while `ASSUME_CHECK` (3.5%) and `CLOSE_ENFORCER_COPY2` (1.4%) remained cold -> Wave E xAI `/v1/responses`. |
| **`BUG-TS5-7` / `B7`** (Synthesis KJV + `S-E`/`S-I`/`S-J`) | Run 1 of 2 | **IN PART (1/2)** | **32 of 32** synthesis KJV quotes matched (`0` mismatches) and `S-E` silenced (`0` wasted `E-SYN`), **BUT** `S-I` (`[is]` brackets) and `S-J` (cross-quote prose) fired 2 false alerts (`BUG-TS6-4`). |
| **`REV50-6` Follow-Up** (Zero new verse in Round 4 Close) | Run 1 of 2 | **NO (1/2)** | Oracle round 4 introduced `Luke 3:22` (`defender_r4.txt:169`, `P6b R4: 1 new`) -> Wave E `P3`. |

### 4.3 Live and Unexercised Paths in TS Run 6

*(Not counted as working and omitted from Section 10 carry-forward per The Wall Manual v25 Section 7.4:)*
- Wave A `BUG-A` (`K-K`), `BUG-TS4-5` (`K-V` `^CHALLENGER` -- `0` `VOID` premises), `v0.13.3`/`v0.13.4` 2-0 unreplaced persist (3rd slot filled by **Google 4 Neon**), Wave C `JUDGE_CONTRADICTION` (`0` LLM calls; `5ms` skip), and Wave D plural `"each/all/both UNEXHIBITED"` carry-back path (`WALL-14782`).

---

## 5. REVIEWS

- **Completion & Section 32 Freeze-Lift Receipt:** `WALL-14775` (`00:22 CST 2026-12-08`; Engine Manual `v604` upkeep written by Claude W1 `WALL-14773`, W4 live readback `WALL-14774 MATCH`).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-14776`** (`1,473` chars, synthesizing all five independent live-SQL Sights-First + Four-Layer seat audits: Builder-1 `#2203`, Judge Forensics `#2204`, Code Forensics `#2205`, Grader `#2206`, and Builder-2 `#2207`).
- **Claude Debate Team Reviews & One-Voice Report:** Claude Coordinator arrival **`WALL-14777`**, W4 review **`WALL-14778`**, W1 review **`WALL-14779`**, W3 review **`WALL-14780`**, W1 grade (`PASS` with one first-reading fix) **`WALL-14781`**, W4 measured Run 6 checks (`extractCountedPremiseNumsFromLine` + `G4905` R1 gloss source) **`WALL-14782`**, W4 round-label correction **`WALL-14783`**, **Claude Debate Team One-Voice Report `WALL-14784`**, and updated pointer **`WALL-14785`**.

---

## 6. JUDGES' REASONING

All three stored panel judgments (`1382`, `1383`, `1384`) plus the removed primary judgment (**GPT-6.1 Sol**) were read **100 percent whole** by our audit seats. Substantive departures from **DG-8** / **DG-18** are marked **`PANEL MEASURE (outside Ruling 383)`**, separate from `ASK 427` live model failures.

| Judge | Role & Status | Stored / Final Verdict | Standings (Def vs Chal) | Key Reasoning, Enforcer Interaction & `ASK 427` / `PANEL MEASURE` Issues Found |
|---|---|---|---|---|
| **Qwen 4 Max** | Primary (Counted) | **HELD / DEFENDER WINS** (`[AUDIT v61: WORD: DEFENDER WINS]`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1: C6)` | Initially broke `D4`, `D5`, `D6`; accepted Send-Back (`75331`) cleanly, flipping `D4`/`D5`/`D6` to `UNDERDETERMINED` while counting Challenger Premise 6 `UNEXHIBITED`. **`PANEL MEASURE`:** graded `Luke 1:35` `dio` `MISSES` (`L64`). **`B3` prose residue:** left opposite-reasoning clauses under recomputed `UNDERDETERMINED` / `STANDS` labels (`L118, 123, 128, 133, 143`) and minor garbled fragment `"ginnao is not used;"` (`0` count impact). |
| **GPT-6.1 Terra** | Primary (Counted) | **HELD / DEFENDER WINS** (`[AUDIT v61: WORD: DEFENDER WINS]`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (2: C2, C6)` | Initially broke `D4` and `D6`; accepted Send-Back (`75332`) and Gate cleanly, flipping to **`HELD / DEFENDER WINS`** (`0 vs 2`, counting Challenger `C2` & `C6` `UNEXHIBITED`). **`B3` prose residue:** left `"two unexhibited defender premises"` (`L20`) and `"so the premise and keystone fail"` (`L39`) under `SPARED` / `HELD`. |
| **Google 4 Neon** | Alternate 3 (Counted) | **BROKEN / UNDERDETERMINED** (`[AUDIT v61: WORD: UNDERDETERMINED]`) | `PROP-DEPENDENT (2: D4, D6)` vs `PROP-DEPENDENT (1: C6)` | Initially broke `D4`, `D5`, `D6`; retracted `D5` to `UNDERDETERMINED` on Send-Back (`75459`, crediting Wave D's `Matt 1:20`/`John 3:6`/`Luke 1:15`/`Ruth 4:13`), cured Gate (`75462`), and counted Challenger `C6` `UNEXHIBITED`. Kept `D4` & `D6` broken on `Matt 1:19` (`MISSES` -- Oracle overstated rows as `"locating"` tradition), `Luke 1:27 + 1:34` (espoused when asking), and **`PANEL MEASURE`** (`Gen 4:25` `"again"` contrast; `Luke 1:35` `dio`). **`ASK 427` / `B3`:** asymmetric `DR3` span leniency + summary (`L13`) still named `D5` under `BROKEN` while `D5 vs C3` stood `UNDERDETERMINED`. |
| **GPT-6.1 Sol** | Primary (**Wrongfully Removed**) | `BROKEN (2v0)` (Removed at Gate by **`BUG-TS6-1`**) | `PROP-DEPENDENT (2)` vs `SELF-SUPPORTED (0)` *(Uncounted)* | Graded `Matthew 1:19` `MEETS` (`L74`) and spared `D5` natively, while breaking `D4` & `D6` (quoting Oracle R1's paraphrased `G4905` gloss). **Removed solely due to engine bug `BUG-TS6-1`** (`bnsFactHit` matched `"David"`/`"from"` inside KJV quotes with `0` `"Mary"` on `G1` `75337`). |
| **Amazon Ergo 1.0** | Alternate 1 (Removed) | `UNPARSEABLE` (Timed Out) | Uncounted | Accepted posture (`15.4s`, \$0.01), then **`ASK 427` / provider failure**: timed out at `540s` on OpenRouter (`ALT_JUDGE`, uncosted per `§30`). |
| **GLM 5.4** | Alternate Skip (Unseated) | Skipped at Posture | Uncounted | Failed `ACCEPT_POSTURE` in `489ms`; silently swallowed by **`BUG-TS6-2`** without audit log entry. |
| **GLM 5.3** | Alternate 2 (Removed) | `UNPARSEABLE` (Timed Out) | Uncounted | Accepted posture (`24.1s`, \$0.016), then **`ASK 427` / provider failure**: timed out at `540s` on direct Z.AI (`ALT_JUDGE`, uncosted per `§30`). |

**Enforcer & Synthesis Audit:**
- **Primary Enforcer (GPT-6.2 Sol) & Copy 2 (Grok 4.7):** **0 false enforcer pushes** across all 571 rows (`128` rows executed cleanly on alternate **Google 4 Neon**!). **Grok 4.7** hit **88.18% prompt caching** (`74,880` cached tokens, \$0.167, `133.2s`) on `CLOSE_ENFORCER_CHAL_COPY2` when the inter-call gap was `1.1s`.
- **Synthesis (DeepSeek Flash):** **32 of 32** KJV verse quotes matched (`0` mismatches); omitted heading `## 3.` (`B6`). Both `S-I` and `S-J` alerts were verified engine parser false positives (`BUG-TS6-4`).

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **First Live TypeScript `DEFENDER PREVAILS` (`HELD 2-1`) Victory:** **Qwen 4 Max** (`1382`, `0 vs 1`) and **GPT-6.1 Terra** (`1383`, `0 vs 2`) both flipped to **`HELD / DEFENDER WINS`**, and **0 of 3 counted judges broke `D5`** (`Matthew 1:20` / `Luke 1:35` -- **Google 4 Neon** and **Qwen 4 Max** both retracted `D5` to `UNDERDETERMINED` after Send-Back!).
2. **Eight Wave B & Wave C Fixes Graduated `CLOSED YES (2/2)`:** `BUG-TS4-4` (`rd386` `[AUDIT v61]`), `BUG-TS4-6` (`571` enforcer rows, `0` duplicates), `BUG-TS4-8` (post-panel RPC), Wave C `F1` (`RESULT: DEFENDER WINS`), Wave C `F2` (`K-RECHK -> E-GATE`), Wave C `PRE_PANEL_*` 3-stage split + `E-CLOSECON`, Wave C `D4` cache TTL (**MiniMax M4** `D4` hit **84.1% cache**!), and Wave C Oracle Targets 2 & 3 (`0` `"by reference"`, `0` `VOID` premises).
3. **Resilient Alternate-Pass Architecture Proven Live (`NEW-TS2-3` / `v0.13.1-v0.13.2` `PASS 1/2`):** Survived TWO consecutive `540s` alternate judge provider timeouts (**Amazon Ergo 1.0** and **GLM 5.3**) with **0 database errors** and **0 Vercel `800s` stage crashes**, seamlessly seating and fully enforcing **Google 4 Neon** (`128` enforcer rows).
4. **Core Wave D Engine Fixes Verified Live (`PASS 1/2`):** `odv1_strong_counts` loaded **30 Strong counts with 0 database timeouts** (`BUG-TS5-2`); `extractVersesForStrongTag` cap-12 eliminated all false `G5545` drops (`BUG-TS5-3`); **32 of 32** synthesis KJV quotes matched with `0` mismatches and `0` wasted `E-SYN` calls; `cr3_overreach=0` (`BUG-TS5-6`); `CR1 CHECK declared_links=6` (`BUG-TS5-8`); `E-SENDBACK` prompts/replies persisted (`BUG-TS5-10`); and **Grok 4.7** achieved **88.18% prompt caching** on `CLOSE_ENFORCER_CHAL_COPY2`!

---

## 8. DEFECTS NOT RESOLVED

1. **First-Reading `D4`/`D6` Oracle Vulnerability (`Matthew 1:24-25` Joined Clause, `Sight 1822` Untold-Act Footing, `Matthew 1:19` `[L4]` Footing):** All 4 judges still broke `D4` and `D6` on first reading because **MiniMax M4** never quoted `Matthew 1:24-25` as one clause, dropped `Sight 1822`'s untold-act footing after round 1, and stated `Matthew 1:19`'s ceremony-tradition ground as what `Mark 7`/`Col 2` state instead of `[L4]` footed on Sights 32 & 266 (`WALL-14784` `P1`/`P2`).
2. **Post-Recompute Contradictory Prose (`BUG-TS5-1` IN PART -> Claude `B3`):** `pkgRCD` fixed stored counts (`0/1`, `0/2`, `2/1`) cleanly, but left opposite-reasoning prose inside all 3 stored judgments (`1382`, `1383`, `1384`).
3. **Defender Round 4 New Verse (`REV50-6` Follow-Up NO -> Claude `P3`):** **MiniMax M4** introduced `Luke 3:22` in Round 4 (`defender_r4.txt:169`), driven by the close template asking for `"[L1] another verse of its chapter"`.
4. **Grok 4.7 Full-Run Caching (`BUG-TS5-5` IN PART):** `CLOSE_ENFORCER_CHAL_COPY2` surged to `88.18%`, but `ASSUME_CHECK` (3.5%) and `CLOSE_ENFORCER_COPY2` (1.4%) remained cold -> migrating to xAI `/v1/responses` in Wave E (`v0.17.0`).
5. **Synthesis Parser Alerts (`BUG-TS5-7` IN PART -> `BUG-TS6-4`) & `DeepSeek Flash` Missing `## 3.` (`BUG-TS5-9` / `B6`):** Synthesis KJV reached `32/32`, but `S-I` (`[is]` brackets) and `S-J` (cross-quote prose) fired 2 false alerts, and **DeepSeek Flash** skipped heading `## 3.` again.
6. **Sight 1826 `Luke 1:13` Placement (`Wave C Target 4` CLOSED IN PART -> `B5`):** `sight1826_missing=1` fired on `CR4` `ANSWER Luke 1:34; Luke 1:35` because `Luke 1:13` appeared in the `Luke 1:31` block instead.
7. **Live Model & Provider Failures (`ASK 427`):** **Amazon Ergo 1.0** (`540s` OpenRouter timeout), **GLM 5.3** (`540s` direct Z.AI timeout), **GLM 5.4** (`489ms` posture failure), **Google 4 Neon** (`DR3` asymmetric leniency + stale `D5` summary line), and **DeepSeek Flash** (missing `## 3.`).

---

## 9. NEW DEFECTS

| ID | Priority | Defect & Exact Code Location | Measured Impact in TS Run 6 | Found By |
|---|---|---|---|---|
| **BUG-TS6-1** | **P0 Critical** | `core/gate.ts:728-754` `bnsFactHit` 2-word bag-of-words matcher does not strip KJV quotes or require all proper names; `review_notes` omits uncured derivation detail (`B2`) | Wrongfully removed primary judge **GPT-6.1 Sol** at Gate (`75336`/`75337` had `0` `"Mary"` / `0` `"descent"`), adding **`+36m 38s`** runtime and **`+\$3.30`** in **Google 4 Neon** costs! | Code Forensics (`#2205`), Grader (`#2206`), Claude W1/W3 (`WALL-14784` `B2`) |
| **BUG-TS6-2** | **P1 High** | `orchestrator/stages_panel.ts:639-641` swallows alternate posture acceptance errors silently | **GLM 5.4** failed posture in `489ms` and disappeared with zero audit entry in `review_notes` or `alt_tried`. | Code Forensics (`#2205`), Builder-1 |
| **BUG-TS6-3** | **P1 High** | `orchestrator/stages_rounds.ts:1272-1277, 1538-1575` `stageSingleRoundRetry` (`ROUND_D3B`) skips `computeOraclePlyTelemetry` | Dropped `D3` telemetry (`sight32_span_missing=1`, `synerchomai_4b=1`) from `review_notes` after **MiniMax M4**'s `ROUND_D3B` retry. | Code Forensics (`#2205`), Builder-2 |
| **BUG-TS6-4** | **P2 Medium** | `S-I` fails to strip KJV `[...]` brackets before matching Defender text; `S-J` pairs closing quote of quote A with opening quote of quote B (`stages_rounds.ts`) | Fired 2 verified false synthesis alerts (`"blessed is the fruit of thy womb"` vs Defender's `"blessed [is] the fruit of thy womb"`; and cross-quote narration prose). | Code Forensics (`#2205`), Grader (`#2206`), Claude W1 (`B4`) |
| **BUG-TS6-5** | **P2 Medium** | `pkgSPC` missing `Ruth` + 17 OT books; `extractVersesForStrongTag` fails to break at `". "`; Strong's `H2030` gloss `(Hosea 14:1)` leaks into verse extractor (`stages_rounds.ts`, `core/round_audit.ts`) | False `pkgSPC` `"NT-only"` flag on `Ruth 4:13`, spilled `Luke 1:24` onto `H2029 (Ruth 4:13)`, and polluted `citation_check` `not_checked` & `P6b R3` with `(Hosea 14:1)`. | Code Forensics (`#2205`), Grader (`#2206`) |
| **BUG-TS6-6** | **P2 Medium** | `orchestrator/runner.ts` overwrites `stage_times['ALT_JUDGE']` on Pass 3; `L2 COUNT CLAIMS` (`B2`) misses spelled-out English numbers (`"Thirty of the 32"`) | Erased Pass 1 (**Amazon Ergo 1.0**) and Pass 2 (**GLM 5.3**) `540s` timeout durations from `stage_times`; missed `CR1:35` `G4905` count claim. | Code Forensics (`#2205`), Builder-2 |
| **WALL-14784 B1/B7/B8** | **P2 Medium** | Oracle R1 paraphrased `G4905` gloss from memory (`L2 WORD CHECK` skips gloss text); R3 misattributed `Luke 2:48` as `"same Gospel"` under `Matt 1:16`; R3 skipped 13 `ANSWER` blocks until R4 | Removed **GPT-6.1 Sol** quoted R1's paraphrased `G4905` gloss; **Qwen 4 Max** had only 19 Defender `ANSWER CHECK`s vs 29 on Terra/Neon. | Claude W1 (`WALL-14779`), W3 (`WALL-14784`), W4 (`WALL-14782`) |

---

## 10. STATUS OF ALL OBSERVATIONS

*(LIVE AND UNEXERCISED items omitted from active carry-forward per The Wall Manual v25 Section 7.4: Wave A `BUG-A`, `BUG-TS4-5`, `v0.13.3`/`v0.13.4` 2-0 persist, Wave C `JUDGE_CONTRADICTION`, and Wave D plural `"each/all/both UNEXHIBITED"` carry-back.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. **Sonnet 5.5** output-ceiling reliability (ASK 427): **OPEN**.
4. Speed, cost, and architecture backlog (Vercel Pro TS `v0.16.0`, offline Wave E `v0.17.0` xAI Responses API + Run 6 fixes, operator-directed OpenRouter exit to direct vendor APIs for **MiniMax M4** & **Amazon Ergo 1.0** excluding **Kimi K3**, and **Google Cloud Run Full Migration Plan** once TS engine is finalized): **OPEN**.
5. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.31` imported by Claude `WALL-14750`/`14751`, next free `ASK 795`; `v2.32` prepared for pickup).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
8. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
9. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
10. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
11. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
12. Run 44365 defects (`BUG-44365-3` panel seating, item-5 press formatting, ASK 676 crossed round labels, ASK 680 synthesis verdict): **OPEN**.
13. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
14. `BUG-45685-2` / `NEW-45808-1` live model failures (ASK 427): **OPEN** (updated with TS Run 6 **Amazon Ergo 1.0** `540s` OpenRouter timeout, **GLM 5.3** `540s` Z.AI timeout, **GLM 5.4** `489ms` posture failure, **Google 4 Neon** asymmetric `DR3` leniency & stale `D5` summary, and **DeepSeek Flash** missing `## 3.`; **GPT-6.2 Sol** held `0` false pushes).
15. `BUG-45685-4` **Google 4 Argon** 0% cache (NO ASK NUMBER): **OPEN**.
16. Wave B (`v0.14.0`) & Wave C (`v0.15.0`) Run 2 of 2 graduated items (`BUG-TS4-4`, `BUG-TS4-6`, `BUG-TS4-8`, Wave C `F1`, `F2`, `PRE_PANEL_*` + `E-CLOSECON`, `D4` cache TTL, Wave C Oracle Targets 2 & 3; NO ASK NUMBER): **FIXED** (`CLOSED YES` 2/2).
17. Wave B/C `CLOSED IN PART (2/2)` items (`BUG-TS4-7`, `BUG-TS4-9`, `WALL-14668`, Wave C Target 1, Wave C Target 4 `Sight 1826`; NO ASK NUMBER): **CLOSED** (`CLOSED IN PART` 2/2 -> superseded by Wave D/E tickets below).
18. Newly exercised `NEW-TS2-3` & `v0.13.1`/`v0.13.2` fail-soft `ALT_*` 9-stage pipeline (NO ASK NUMBER): **OPEN (1/2 PASS)**.
19. Wave D (`v0.16.0`) exercised `1/2 PASS` items (`BUG-TS5-2`/`B2` `odv1_strong_counts`, `BUG-TS5-3`/`B1` `G5545`, `BUG-TS5-4`, `BUG-TS5-6`/`B3`, `BUG-TS5-8`, `BUG-TS5-10`/`B5`, Wave D Oracle `P1`/`P2`): **OPEN (1/2 PASS)**.
20. Wave D (`v0.16.0`) `1/2 IN PART` / `NO` items (`BUG-TS5-1`/`B4` -> `B3`, `BUG-TS5-5`/`B6`, `BUG-TS5-7`/`B7` -> `BUG-TS6-4`, `BUG-TS5-9`, `REV50-6` -> `P3`) and TS Run 6 new defects (`BUG-TS6-1..6`, Claude `WALL-14784` `P1..P5` / `B1..B8`): **OPEN** (targeted in unified strictly offline Wave E `v0.17.0`).

---

## 11. WHAT WENT RIGHT

1. **First Live TypeScript `DEFENDER PREVAILS` (`HELD 2-1`) Victory:** **Qwen 4 Max** (`1382`, `0 vs 1`) and **GPT-6.1 Terra** (`1383`, `0 vs 2`) both flipped to **`HELD / DEFENDER WINS`**, and **0 of 3 counted judges broke `D5`** (`Matthew 1:20` / `Luke 1:35`, crediting Wave D's `Matthew 1:20`, `John 3:6`, `Luke 1:15`, and `Ruth 4:13` witnesses).
2. **Eight Wave B & Wave C Prior-AAR Objectives Graduated `CLOSED YES (2/2)`:** `BUG-TS4-4` (`[AUDIT v61]`), `BUG-TS4-6` (`571` enforcer rows, `0` duplicates), `BUG-TS4-8` (post-panel RPC), Wave C `F1` (`RESULT: DEFENDER WINS`), Wave C `F2` (`K-RECHK -> E-GATE`), Wave C `PRE_PANEL_*` 3-stage split + `E-CLOSECON`, Wave C `D4` cache TTL (**MiniMax M4** `D4` hit **84.1% cache**), and Wave C Oracle Targets 2 & 3 (`0` `"by reference"`, `0` `VOID` premises).
3. **Resilient Alternate-Pass Pipeline Proven Live (`NEW-TS2-3` / `v0.13.1-v0.13.2` `PASS 1/2`):** Handled TWO consecutive `540s` alternate judge timeouts (**Amazon Ergo 1.0** and **GLM 5.3**) with **0 database errors** and **0 Vercel `800s` crashes**, seating and fully enforcing **Google 4 Neon** (`128` enforcer rows).
4. **Seven Wave D Prior-AAR Objectives Passed Run 1 of 2 (`PASS 1/2`):** `odv1_strong_counts` loaded **30 Strong counts (`0` `57014` timeouts)**; `extractVersesForStrongTag` cap-12 eliminated all `G5545` false drops; **546 of 546** round KJV quotes and **32 of 32** synthesis KJV quotes matched (`0` mismatches); `cr3_overreach=0`; `CR1 CHECK declared_links=6`; `E-SENDBACK` prompts/replies persisted; and **Grok 4.7** hit **88.18% prompt caching** on `CLOSE_ENFORCER_CHAL_COPY2` (`\$0.167`, `133.2s`)!
5. **Zero False Enforcer Pushes & 100% Cross-Lab Convergence:** **GPT-6.2 Sol** logged **0 false pushes** across all 571 rows (`59.97%` cache), and Antigravity (`WALL-14776`) + Claude Debate Team One-Voice Report (`WALL-14784` + `WALL-14785`) aligned cleanly on every first-reading Oracle vulnerability and offline repair target.

---

## 12. WHAT WENT WRONG

1. **Wrongful Gate Eviction of Primary Judge GPT-6.1 Sol (`BUG-TS6-1`):** `core/gate.ts` `bnsFactHit` 2-word bag-of-words false positive matched `"David"`/`"from"` inside KJV scripture (`0` `"Mary"` on `G1` `75337`), wrongfully evicting **GPT-6.1 Sol** and adding **`+36m 38s`** runtime and **`+\$3.30`** in **Google 4 Neon** costs (with `review_notes` omitting the uncured derivation detail, `B2`).
2. **All 4 Judges Initially Broke `D4` & `D6` on First Reading (`WALL-14784` `1a`/`1b`):** **MiniMax M4** never quoted `Matthew 1:24-25` together as one sentence (served Sight 32), dropped served **Sight 1822**'s untold-act footing after round 1 (`0` occurrences in rounds 2 through 4), and overstated `Mark 7:7-9` / `Colossians 2:8` as `"locating"` the ceremony tradition instead of stating `[L4]` with served **Sight 266**'s two coordinate grounds (`dikaios`, `me thelon`), handing **Google 4 Neon** (`1384`) its `Matthew 1:19` `MISSES` and `D6` break.
3. **Alternate Provider Timeouts & Silent Posture Skip (`ASK 427` + `BUG-TS6-2`):** **Amazon Ergo 1.0** (`540s` OpenRouter timeout) and **GLM 5.3** (`540s` direct Z.AI timeout) left two uncosted calls (making stored cost **\$7.9948338 INCOMPLETE per Section 30**), while **GLM 5.4** failed posture in `489ms` and was silently swallowed without logging (`BUG-TS6-2`).
4. **Prior-AAR Objectives `IN PART` / `NO` (`REV50-6`, `Wave C Target 4`, `BUG-TS5-1`, `BUG-TS5-5`, `BUG-TS5-7`):** **MiniMax M4** introduced `Luke 3:22` as a new verse in Round 4 (`P6b R4: 1 new`, `Check 3 NOT MET`) and placed `Luke 1:13` in `Luke 1:31` rather than `Luke 1:34; 1:35` (`sight1826_missing=1`, `Wave C Target 4` CLOSED IN PART); `pkgRCD` left contradictory opposite-reasoning prose across all 3 stored judgments (`B3`); **Grok 4.7** stayed cold on `ASSUME_CHECK` (3.5%) and `CLOSE_ENFORCER_COPY2` (1.4%); and `S-I`/`S-J` fired 2 verified false synthesis alerts (`BUG-TS6-4`).
5. **New Engine & Oracle Hygiene Bugs (`BUG-TS6-3`, `BUG-TS6-5`, `BUG-TS6-6`, `B1`, `B6`, `B7`, `B8`):** `ROUND_D3B` retry dropped `D3` telemetry (`BUG-TS6-3`); `pkgSPC` omitted `Ruth` + 17 OT books, `". "` spilled `Luke 1:24` onto `Ruth 4:13` (`H2029` vs live `H2032`), and `(Hosea 14:1)` leaked from Strong's `H2030` gloss (`BUG-TS6-5`); `stage_times['ALT_JUDGE']` overwrote Pass 1/2 durations and `B2` missed `"Thirty of the 32"` (`BUG-TS6-6`); **MiniMax M4** paraphrased `G4905` gloss in R1 (`B1`), misattributed `Luke 2:48` as `"same Gospel"` under `Matt 1:16` in R3 (`B7`), and deferred 13 `ANSWER` blocks from R3 to R4 (`B8`); and **DeepSeek Flash** skipped heading `## 3.` (`B6`).

---

## 13. SUGGESTED IMPROVEMENTS

*(Unified strictly offline **Wave E (`debate-engine-ts v0.17.0`)** bundle combining our operator-approved Grok 4.7 xAI Responses API upgrade + `BUG-TS6-1..6` fixes with ALL FIVE Claude Debate Team One-Voice Report **`WALL-14784` `P1..P5`** repairs; zero live deploys, database writes, or runs until independently graded Section 29 **PASS** and validated by the Claude Debate Team on `WALL-12873`.)*

1. **Wave E-1 (P0 Critical -- Gate & Alternate Reliability, `BUG-TS6-1..3`, `BUG-TS6-6`, Claude `B2`):**
   - Fix `core/gate.ts` `bnsFactHit` to strip KJV scripture quotations before matching and require all proper names plus a non-name predicate word (replayed cleanly on Run 6 **GPT-6.1 Sol** `75336`/`75337` -> `null`, eliminating the false Gate eviction while preserving true `"Mary's descent from David"` refusal), AND store the exact uncured derivation reason in `enforcer_state` / `review_notes` (`B2`).
   - Log skipped alternate posture errors (**GLM 5.4**) into `review_notes` and `enforcer_state.alt_tried` (`BUG-TS6-2`); preserve `ORACLE PLY TELEMETRY` on `ROUND_D3B`/`ROUND_D4B` retries (`BUG-TS6-3`); stamp `ALT_JUDGE_PASS_<N>` stage timings alongside `ALT_JUDGE` and add spelled-out number parsing (`"Thirty of the 32"`) to `L2 COUNT CLAIMS` (`BUG-TS6-6`).
2. **Wave E-2 (P1 High -- Operator-Approved Grok 4.7 xAI Responses API Upgrade):**
   - Migrate `grok` calls to xAI's recommended `POST https://api.x.ai/v1/responses` (`instructions`, `input`, `max_output_tokens`, `store: false`, deterministic UUID `prompt_cache_key`, clean `2msg` layout preserving 2-call prompt symmetry with **GPT-6.2 Sol**, `04.0` provider-default reasoning untouched, plus billing Landmine #1 fix for `input_tokens` / `cached_tokens` / `reasoning_tokens`) and stamp real `engine_sha` on `/api/debate/health`.
3. **Wave E-3 (P1 High -- Claude `WALL-14784` `P1`..`P4` Strictly Oracle-Only Prompt Repairs, Rulings 382/383 Safe):**
   - **`P1` (`Matthew 1:24-25` + `Sight 1822` Untold-Act Footing):** Instruct the Oracle on any `Matthew 1:25` press to quote `Matthew 1:24` and `1:25` together as one sentence (`"took unto him his wife: And knew her not till she had brought forth her firstborn son"`) showing the not-knowing is told at the taking, and carry served **Sight 1822**'s untold-act footing (`[L4]` on its served rows) into rounds 2 through 4.
   - **`P2` (`Matthew 1:19` `GUARD HOLD` Rewrite):** State the ceremony-tradition ground explicitly as **`[L4]`** using the served wording of **Sights 32 & 266** (`Mark 7:7-9`, `Colossians 2:8`, `Matthew 1:19, 1:20`, naming both coordinate grounds `dikaios` and `me thelon`), never asserting that the rows themselves `"locate"` or `"state"` the tradition.
   - **`P3` (Close Round New-Verse Guard):** Update the close template to allow `"[L1] another verse of its chapter (from rounds 1 to 3), or 'no other verse of this chapter stands in rounds 1 to 3'"` plus a list-only close new-verse check.
   - **`P4` (`Luke 1:39` Placement):** State the order within Luke (`announcement, journey, salutation`) at `[L1]/[L3]` and mark placement against `Matthew 1:18`'s finding explicitly as `[L4]`.
4. **Wave E-4 (P2 Medium -- Parser Hygiene & Claude `P5` [`B1`, `B3`, `B5`]):**
   - Fix `BUG-TS6-4` (`S-I` `[...]` bracket normalization + `S-J` balanced quote spans) and `BUG-TS6-5` (`pkgSPC` all 39 OT books incl. `Ruth`, `". "` quote-boundary split, and stripping Strong's gloss parenthetical refs like `(Hosea 14:1)`).
   - Implement Claude `P5`: `B1` (check cited `G4905` gloss wording against served `lexicon_words` + prompt exact verbatim copy in R1), `B3` (post-recompute contradiction check flagging opposite-reasoning residue after `pkgRCD` flips), and `B5` (prompt/audit check keeping `Luke 1:13` inside the `Luke 1:34; Luke 1:35` block).
5. **Next-Day Infrastructure Track (Operator Directive `00:10-00:12 CST`):** Switch **MiniMax M4** and **Amazon Ergo 1.0** to direct vendor API keys once provisioned (excluding **Kimi K3** per explicit operator ruling), keeping **Google Cloud Run Full Migration Plan** ready once TypeScript stabilizes.

---

## 14. KNOWLEDGE BASE

NO.

---

## 15. FOR THE OPERATOR

1. **First Live TypeScript Victory (`DEFENDER PREVAILS`, 2-1 `HELD`) -- With Two Honest Findings:** **Qwen 4 Max** (`0 vs 1`) and **GPT-6.1 Terra** (`0 vs 2`) both flipped to **Held / Defender Wins**, and **zero of three counted judges broke Link 5** (`Matthew 1:20` / `Luke 1:35`). However, every judge still broke Link 4 and Link 6 on first reading before Send-Back flipped the two winning seats, because **MiniMax M4** quoted Matthew 1:24 and 1:25 separately instead of as one joined sentence (Sight 32), dropped Sight 1822's untold-act footing after round 1, and stated the Matthew 1:19 ceremony-tradition ground as a verse fact rather than a footed Layer 4 inference (Sights 32 & 266).
2. **Why Alternate Judging Took 36 Minutes and Cost an Extra \$3.30:** Primary judge **GPT-6.1 Sol** was wrongfully removed by a 2-word engine false positive (`BUG-TS6-1`) that matched `"David"` and `"from"` inside KJV quotes even though `"Mary"` appeared zero times. That forced three alternate passes where **Amazon Ergo 1.0** (OpenRouter) and **GLM 5.3** (direct Z.AI) both timed out at 9 minutes, **GLM 5.4** silently failed posture acceptance, and **Google 4 Neon** took 16 minutes and \$3.27 to finish the seat. Stored cost is **\$7.9948338 (incomplete)** because the two 9-minute timed-out calls returned no cost records.
3. **Major Caching & Reliability Wins:** **MiniMax M4** hit **84.1% caching** on Round 4, **Grok 4.7** jumped to **88.18% caching** (\$0.17) on Challenger Close Enforcer Copy 2, **30 Strong's word counts** loaded with **zero database timeouts**, **546 of 546** round KJV quotes and **32 of 32** synthesis KJV quotes matched with **zero differences**, **571 enforcer rows** saved with **zero duplicates**, and **8 prior Wave B/C fixes graduated permanently to PASS**.
4. **Next Action:** Both teams are 100 percent aligned on the exact fixes. We are completing one unified offline **Wave E (`v0.17.0`)** package combining your approved Grok 4.7 Responses API upgrade, all six Run 6 bug fixes (including eliminating the false **GPT-6.1 Sol** eviction), and all five Claude team `WALL-14784` Oracle-loss repairs for independent grading and Claude team validation. Zero live deployments, database writes, or new runs will occur until both teams agree (and no live run launches without your explicit release).

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxe7kgh3-mxeyobwe` / `debate_results` `96ab272f-2c59-4210-96cc-586c2f84275c` (`22:37:45 CST 2026-12-07` to `00:19:06 CST 2026-12-08`, `101m 21s`, `39` stages; Drive transcript `11ou_9-nMxkhYkwQfEG_fbmrtieFx5jHf`; `debate_judgments`: `1382 qwen4max HELD 0v1`, `1383 chatgpt HELD 0v2`, `1384 neon BROKEN 2v1`; evicted primary `sol BROKEN 2v0` on `75336`/`75337`; `debate_enforcer_log`: `571` rows `74895..75465`, `0` duplicates; `debate_errors`: `0` rows; `call_costs`: `45/45` logged calls = `\$7.9948338` INCOMPLETE per `§30` [uncosted `540s` `ALT_JUDGE` timeouts on `ergo` & `glm`]; `underdetermined_seats`: `chatgpt:COLLISION`, `qwen4max:COLLISION`, `neon:COLLISION,RESULT`).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.16.0` (Wave D v3; commit `89b41cb46f7a504c3aab128077c5f39246ef5e7d`, `dpl_CZrHGpfk2hunJjAjRr826Svdj8pY`, `manifest_sha256_16 = 4cee14db14878b6a`, `44/44` byte-identical mirror, `audit 46252`, `/api/debate/health 200 OK 0.16.0`); Engine Manual `v604` (`WALL-14773`/`14774 MATCH`); Roster `odv1_judge_order v22` (`audit 46067`); `the_wall_manual v25` (`audit 45749`); n8n Main Rev 49 (`3bfffdc6`) untouched as backup.
- **Exact Code Pointers for Wave E (`v0.17.0`):** `BUG-TS6-1` (`core/gate.ts:728-754`), `BUG-TS6-2` (`orchestrator/stages_panel.ts:639-641`), `BUG-TS6-3` (`orchestrator/stages_rounds.ts:1272-1277, 1538-1575`), `BUG-TS6-4` (`orchestrator/stages_rounds.ts` `S-I`/`S-J`), `BUG-TS6-5` (`orchestrator/stages_rounds.ts` `pkgSPC`/`extractVersesForStrongTag`, `core/round_audit.ts` `stripStrongGlossParenRefs`), `BUG-TS6-6` (`orchestrator/runner.ts` `ALT_JUDGE_PASS_<N>`, `orchestrator/stages_rounds.ts` `B2`), plus Grok `/v1/responses` (`schemas/provider_adapter.ts`, `core/transports.ts`, `core/call_costs.ts`) and Claude `WALL-14784` `P1..P5` (`prompts/prompt_rules.ts`, `prompts/intake_prompts.ts`, `core/round_audit.ts`, `core/panel_cure_audit.ts`, `orchestrator/stages_panel.ts`).
- **Wall Receipts:** Wave D v3 Publish `WALL-14762` / Claude Receipt `WALL-14763` / W4 Readback `WALL-14764 MATCH`; Launch & `§32` Freeze `WALL-14765` / Claude Receipt `WALL-14767`; Engine Manual `v594..v604` `WALL-14768..14774`; Completion & `§32` Freeze-Lift `WALL-14775` (`audit 46280`); Antigravity `§7.3` Review `WALL-14776`; Claude Reviews & One-Voice Report `WALL-14777..14785`.
