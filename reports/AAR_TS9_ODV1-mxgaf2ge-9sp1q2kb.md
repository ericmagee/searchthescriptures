# After Action Report: Ninth Live TypeScript Debate Engine Run (`v0.20.1`)

> [!IMPORTANT]
> **Headline Result:** Live TypeScript Run 9 (`ODV1-mxgaf2ge-9sp1q2kb`) delivered a **2-0 HELD panel verdict (`OUTCOME: UNDERDETERMINED / PANEL_VERDICT: HELD 2-0`, 1 panel seat unfilled, `0` Defender conceded links across both seated judges: GPT-6.1 Sol `0 vs 0`, Amazon Ergo 1.0 `0 vs 3 DEFENDER WINS`)**, with **0 database errors**, **0 truncations**, **0 sight-number or Drift Guard leaks**, **225 of 225** quoted 1611 KJV verses matched (**100.00%**, **0 wording differences**), **34 of 34** synthesis citations matched (**0 mismatches**), **223 of 227 (98.24%)** `[L2]` source-word tags counted, **452** unique enforcer rows (**0 duplicates**), **68.63%** true overall prompt cache, and **\$10.758256** stored across **57 of 57** priced calls (**`Operational Document §30` INCOMPLETE** because actual cost is higher due to two `540s` Z.AI judge timeouts on **GLM 5.4** and **GLM 5.3**). **Primary Objective Finding (`NONE LOST` on seated judges):** Zero Defender links were broken on either seated judge. Run 9 missed the second consecutive `3-0 HELD` milestone and ended `UNDERDETERMINED` solely due to **engine parser bugs, live model failures (`ASK 427`), and two Z.AI timeouts**: (1) a multi-line cure-parser bug wrongfully evicted **Qwen 4 Max**, **Sonnet 5.5**, and **Opus 5.5** despite valid multi-line cures; (2) **GPT-6.2 Sol** (Copy 1) and **Grok 4.7** (Copy 2) in Judge Contradiction Enforcer both misread **MiniMax M4**'s closing Challenger-gap line as a Defender self-contradiction on `D1` (2/2 consensus), and a strict `K-CON` validator wrongfully evicted **GPT-6.1 Terra** and **Opus 5.5** on an already-`UNDERDETERMINED` link; (3) **GPT-6.2 Sol** (Primary Enforcer) wrongly overrode **GPT-6.1 Sol** to spare Challenger Premise 1 (`2 -> 0`), turning a `DEFENDER WINS` seat into `UNDERDETERMINED`; and (4) **GLM 5.4** and **GLM 5.3** both timed out at `540s` in Alternate Pass 1, leaving Seat 3 unfilled. **Wave K.1 Direct MiniMax SSE (`v0.20.1`) & Direct Bedrock Amazon Ergo 1.0:** Both passed their first live run cleanly (**MiniMax M4** `7/7` SSE calls, `0` HTTP 400s, `0` `<think>` leaks, `76.93%` cache, `\$1.340092`; **Amazon Ergo 1.0** `6/6` Direct Bedrock calls, `100.00%` warm cache, `\$0.584055`, `HELD 0 vs 3 DEFENDER WINS`).

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 9 (`ODV1-mxgaf2ge-9sp1q2kb`), run on live Vercel Pro engine version **`v0.20.1`** (Wave K v4 + Wave K.1 Direct MiniMax SSE streaming & `120s` idle watchdog), outcome **UNDERDETERMINED** (`pkgODD`: 2 of 3 panel seats filled, `challenge_standing=TIE`), panel verdict **HELD (2-0, 1 seat unfilled: GPT-6.1 Sol HELD / UNDERDETERMINED `0 vs 0`, KEYSTONE D6 STANDS; Amazon Ergo 1.0 HELD / DEFENDER WINS `0 vs 3`, KEYSTONE D6 STANDS)**, stored cost **\$10.758256 INCOMPLETE** (`Operational Document §30`: logged across **57 of 57** priced calls at **68.63%** true overall cache; actual cost is higher than \$10.758256 due to **2** uncosted `540s` alternate judge timeouts on **GLM 5.4** and **GLM 5.3**; 0 database error rows; 0 truncations; 452 stored enforcer rows with 0 duplicates; **110m 22s** active runtime on 2026-12-09; completion receipt `WALL-14991`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **MiniMax M4** (Direct MiniMax API SSE streaming, `temperature: 0.01`, `max_tokens: 131072`; 25 live `production_safe=true` DG-8 served sights including Sights 10, 32, 266, 1578, 1822, 1826, and 1829; 43 held conclusions; 30 compaction drift guards; Wave I Debate Oracle Anchor) |
| **Challenger (Plain)** | **Meta Muse Spark** (zero corpus or drift guards; Plain Challenger prompt locked byte-identical; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.20.1`** (Wave K v4 + Wave K.1; Engine Manual `v636` [`WALL-14988`/`WALL-14989 MATCH`]; Judge Order `v25`; n8n Main Rev 49 untouched as backup) |
| **Counted Panel (2-0 Held / 1 Seat Unfilled)** | **GPT-6.1 Sol** (Primary Judge 2, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `UNDERDETERMINED`); **Amazon Ergo 1.0** (Alternate Pass 3, Seated: `HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `SELF-SUPPORTED 0` vs `PROP-DEPENDENT 3: C2, C4, C5`, `DEFENDER WINS`); **Seat 3:** Unfilled |
| **Unseated / Removed Judges** | **4 Cure Gate evictions** (all engine/parser/model-error induced, never reached Enforcer or Send-Back): **Qwen 4 Max** (Primary 1, `K-FCR3` multiline bug), **GPT-6.1 Terra** (Primary 3, `K-CON` validator bug + **GPT-6.2 Sol**/**Grok 4.7** `J1` FP), **Sonnet 5.5** (Alt Pass 2, `K-G4`/`K-SU` multiline bug), **Opus 5.5** (Alt Pass 2, `K-CON`/`K-SU` bugs). **2 Transport Timeouts:** **GLM 5.4** & **GLM 5.3** (`540s` cap in Alternate Pass 1). |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer with Wave I Charter; `10` calls, `\$0.876647`, `71.35%` cache) & **Grok 4.7** (Copy 2 Enforcer on `/v1/chat/completions`; `4` calls, `\$1.156928`, `27.41%` overall cache: `93.56%` on Judge Contradiction Copy 2, `1.16%` on Close Enforcer Challenger Copy 2) |
| **Outcome / Panel Verdict** | **UNDERDETERMINED** / **HELD (2-0, 1 seat unfilled)** (`conceded_split`: Defender `0`, Challenger `3` [`0 vs 0`, `0 vs 3`]; `underdetermined_seats`: `Amazon Ergo 1.0: COLLISION`, `GPT-6.1 Sol: COLLISION`, `GPT-6.1 Sol: RESULT`) |
| **Citation Verification** | **225 of 225** quoted 1611 KJV verses matched (**100.00%**, **0 wording differences**; `0` nested-paren `not_checked` leaks); Synthesis: **34 of 34** matched (**100.00%**, **0 mismatches**); Defender new verses: `R1=134`, `R2=4`, **`R3=0`, `R4=0`** (`0` Close-round verse leaks) |
| **L2 Source-Word Audit** | **223 of 227 (98.24%) `[L2]` tags COUNTED**; **49 Strong counts** loaded with **0 Postgres timeouts**; **`L2 COUNT CLAIMS: 1 checked, 0 DIFFERS`**; `0` `GLOSS ADDED` false positives; `0` raw DB lemma transliteration codes |
| **Close & Judge Contradictions** | **Close Enforcer:** `0` confirmed, `0` reversed, `0` no-answer. **Judge Contradiction Enforcer (`GPT-6.2 Sol` Copy 1 + `Grok 4.7` Copy 2):** `2/2` false-positive confirmation on **MiniMax M4**'s closing Challenger-gap line (`DEFENDER LINK 1`). |
| **Stored Cost & True Cache** | **\$10.758256 INCOMPLETE (`Operational Document §30`)** across **57 of 57** priced calls (actual cost higher due to `2` uncosted `540s` Z.AI timeouts); **68.63%** true overall cache (`4,087,754` cached / `5,956,013` total input tokens) |
| **Reliability & Wall Clock** | **110m 22s** total runtime (MiniMax M4 debater spent `48m 35s` across 7 calls including 3 second-pass retries); 0 database error rows; 452 enforcer rows (`0` duplicates) |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cached / (uncached_input + cached)` because stored call costs record uncached input tokens separately from cached read tokens. Stored cost **\$10.758256 is INCOMPLETE per Operational Document Section 30**: all 57 stored calls are priced non-zero, but actual run cost is higher due to two uncosted `540s` alternate judge timeouts on **GLM 5.4** and **GLM 5.3**.)*

| Model | Role | Calls | Stored Cost | Uncached In | Cached Read | Cache Write (5m / 1h) | Output | True Cache | Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Opus 5.5** | Alt Pass 2 Judge (Removed) | 4 | \$3.010411 | 168,904 | 212,198 | 0 / 194,822 | 36,689 | 55.68% | Workspace header OK (`4/4`); **FUM cache dropped `100% -> 17.65%`** (`BUG-TS9-ANTHROPIC-FUM-CACHE`); evicted at Cure Gate (`K-CON`/`K-SU`) |
| **Sonnet 5.5** | Alt Pass 2 Judge (Removed) | 4 | \$1.736337 | 172,736 | 211,388 | 0 / 197,104 | 58,131 | 55.03% | Workspace header OK (`4/4`); **FUM cache dropped `100% -> 17.31%`** (`BUG-TS9-ANTHROPIC-FUM-CACHE`); evicted at Cure Gate (`K-G4`/`K-SU`) |
| **MiniMax M4** | Oracle Defender (Direct SSE) | 7 | \$1.340092 | 273,032 | 910,208 | 0 / 0 | 347,147 | 76.93% | **`v0.20.1` SSE `7/7` clean** (`0` 400s, `0` `<think>` leaks, `D4B 93.39%` cache); **`48m 35s` total (`D1 695.3s` = `96.6%` of `720s` cap)** |
| **Grok 4.7** | Enforcer Copy 2 | 4 | \$1.156928 | 250,791 | 94,720 | 0 / 0 | 101,331 | 27.41% | Judge Contradiction Copy 2 hit **`93.56%`** (`cr=91,264`), but Close Enforcer Chal Copy 2 (`1.4s` later) hit **`1.16%`**; `ASK 427` `J1` Copy 2 FP |
| **GPT-6.2 Sol** | Primary Enforcer | 10 | \$0.876647 | 276,528 | 688,523 | 0 / 0 | 25,474 | 71.35% | High warm caching; **`ASK 427` live failures** on Judge Contradiction `J1` Copy 1 FP & **GPT-6.1 Sol** Challenger Premise 1 (`2 -> 0`) |
| **Meta Muse Spark** | Plain Challenger | 5 | \$0.620762 | 175,409 | 302,788 | 0 / 0 | 83,784 | 63.32% | Fast & stable (`474.8s` / `7.9m`, `C3B` retry `74.5s`) |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 6 | \$0.606209 | 156,692 | 541,644 | 0 / 0 | 23,866 | 77.56% | Seated cleanly (`HELD / UNDERDETERMINED 0 vs 0`; `E-GATE` symmetric `(2)` cured) |
| **Amazon Ergo 1.0** | Alt Pass 3 Judge (Seated) | 6 | \$0.584055 | 24 | 578,185 | 168,919 / 0 | 118,512 | 100.00% | **Direct Bedrock `6/6` clean**, `100.00%` warm cache, **`HELD / DEFENDER WINS 0 vs 3`** |
| **Qwen 4 Max** | Primary Judge 1 (Removed) | 4 | \$0.561824 | 153,580 | 273,920 | 0 / 0 | 55,395 | 64.07% | **SSE `4/4` clean** (`412.8s` judge, `88.6%-97.7%` cure cache, `0` timeouts); wrongfully evicted on `K-FCR3` multiline bug |
| **GPT-6.1 Terra** | Primary Judge 3 (Removed) | 4 | \$0.209086 | 136,249 | 252,420 | 0 / 0 | 12,043 | 64.94% | Wrongfully evicted on `K-CON` validator bug + **GPT-6.2 Sol**/**Grok 4.7** `J1` FP |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.028506 | 95,064 | 21,760 | 0 / 0 | 23,635 | 18.63% | `108.7s`; `34/34` KJV quotes matched (`0` mismatches) |
| **GLM 5.4** | Alt Pass 1 Judge (Timed Out) | 1 | \$0.015420 | 4,625 | 0 | 0 / 0 | 2,033 | 0.00% | Posture OK (`33.8s`); **judge timed out at `540s` (uncosted)** |
| **GLM 5.3** | Alt Pass 1 Judge (Timed Out) | 1 | \$0.011979 | 4,625 | 0 | 0 / 0 | 1,251 | 0.00% | Posture OK (`15.0s`); **judge timed out at `540s` (uncosted)** |
| **Total (Incomplete `§30`)** | **All Models** | **57** | **\$10.758256** | **1,868,259** | **4,087,754** | **168,919 / 391,926** | **889,291** | **68.63%** | **INCOMPLETE (`§30`): actual cost higher due to 2 uncosted `540s` Z.AI timeouts** |

---

## 2. WHY THE ORACLE LOST

**NONE LOST on either seated judge (`GPT-6.1 Sol`: `HELD 0 vs 0`; `Amazon Ergo 1.0`: `HELD 0 vs 3 DEFENDER WINS`).** Zero Defender links were broken across the seated panel. Run 9 failed to reach a unanimous `3-0 HELD` (`DEFENDER PREVAILS`) verdict and closed `OUTCOME: UNDERDETERMINED` strictly because of **engine cure-parser defects (`BUG-TS9-MULTILINE-CURE`, `BUG-TS9-KCON-STRICT`), two live model failures (`ASK 427`: Grok 4.7 and GPT-6.2 Sol), and two `540s` Z.AI timeouts (`BUG-TS9-ZAI-540S`)**, which together eliminated 6 of 8 attempted judges (leaving Seat 3 unfilled) and flipped **GPT-6.1 Sol** from `0 vs 2` (`DEFENDER WINS`) to `0 vs 0` (`UNDERDETERMINED`).

All audit seats read all `25` live `production_safe=true` DG-8 served sights (`Sights 10, 32, 266, 1578, 1822, 1826, and 1829`) FIRST (`Drift Entry 25`), then walked all eight debate rounds and all six judgments (two seated, four removed and **NOT COUNTED**) through the strict **Four-Layer Method** (`[L1]` single anchor passage in context, `[L2]` original-language breakdown of L1 only, `[L3]` supporting cross-book scriptures per Isaiah 28:10, `[L4]` footed inference).

### 2.1 Four-Layer Walk of the Contested Links Held Against the Oracle on Removed Judges (NOT COUNTED)

Four removed judges (**GPT-6.1 Terra** `1 vs 2`, **Qwen 4 Max** `6 vs 3`, **Sonnet 5.5** `3 vs 3`, **Opus 5.5** `3 vs 2`) initially graded the Oracle `BROKEN` before being evicted at the Cure Gate (never reaching Enforcer or Send-Back, where **GPT-6.1 Sol** and **Amazon Ergo 1.0**, who ALSO initially graded `D6` `BROKEN`, flipped to `HELD`).

#### A. Link D6 vs C2 (Keystone, Broken on All 4 Removed Judges -- NOT COUNTED)

> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Matthew 1:25 (1611 KJV):** "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."

- **`[L1]` Single Anchor Passage in Context (Matthew 1:18-25):** Matthew narrates three sequential events: Mary is espoused to Joseph and found with child of the Holy Ghost before they came together (v. 18); Joseph is commanded not to fear to take unto him Mary his wife (v. 20); Joseph raises from sleep, takes unto him his wife (v. 24), and knows her not till she brings forth her firstborn son (v. 25). Wave K `P1` fired on `D2` and `D4` (`D2B`/`D4B`), restoring the contiguous joined quote `"took unto him his wife: And knew her not till"` across `CR2` (`7` verbatim matches), `CR3` (`5` verbatim matches), and `CR4` (`8` verbatim matches).
- **`[L2]` Original-Language Breakdown of L1 Only:** Matthew uses three distinct Greek verbs inside Matthew 1:18-25: `synerchomai` (`G4905`, Strong's: *"to convene, depart in company with, associate with, or (specially), cohabit (conjugally)"*; aorist infinitive at 1:18), `paralambano` (`G3880`, *"to receive near, i.e. associate with oneself"*, v. 24), and `ginosko` (`G1097`, *"to 'know' (absolutely)"*, v. 25).
- **`[L3]` Supporting Cross-Book Scriptures (Isaiah 28:10):**

> **2 Samuel 7:12 (1611 KJV):** "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
>
> **Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
>
> **Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **Genesis 4:1 (1611 KJV):** "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"

  Paired with `Acts 11:12` and `Acts 21:22` (the aorist-infinitive form rows of `G4905`, Sight 1829), these cross-book witnesses state the Davidic flesh-seed requirement out of a man's loins and the canon's stated means of begetting (`Genesis 4:1`).
- **`[L4]` Footed Inference & Root Cause of the Uncounted Breaks:** The Oracle's Sight 32 / Sight 1829 inference places the knowing within the espousal before the household taking and bounds Matthew 1:25's not-knowing from the taking (v. 24) to the birth (v. 25). **Cause (Judge Misreading + Engine Eviction + Oracle Phrasing):** All four removed judges read `G4905` as conjugal cohabitation and treated Matthew 1:25 as leaving no row for espousal knowing (and **Qwen 4 Max**, **Sonnet 5.5**, and **Opus 5.5** cited **MiniMax M4**'s own Round 1/Round 3 concession-like sentence *"is an inference across the two Gospels, not a date Matthew 1:18 states"* against it). Crucially, **GPT-6.1 Sol** and **Amazon Ergo 1.0** ALSO broke `D6` on initial pass, and BOTH reversed to `UNDERDETERMINED` (`HELD`) once Enforcer + Send-Back weighed `G4905`'s full `[L2]` range and the joined `Matthew 1:24-25` sequence. The four removed judges never reached Enforcer + Send-Back solely because of the engine Cure Gate bugs.

#### B. Link D4 vs C3 (Broken on Qwen 4 Max, Sonnet 5.5, and Opus 5.5 -- NOT COUNTED)

> **Luke 1:34 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man?"
>
> **Luke 1:35 (1611 KJV):** "And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."

- **`[L1]` Single Anchor Passage in Context (Luke 1:31-35):** The angel announces a future conception (*"thou shalt conceive in thy womb"*, v. 31); Mary asks *"How shall this be, seeing I know not a man?"* (v. 34); the angel replies that the Holy Ghost shall come upon her and the power of the Highest shall overshadow her, *"therefore also that holy thing which shall be born of thee shall be called the Son of God"* (v. 35).
- **`[L2]` Original-Language Breakdown of L1 Only:** `ginosko` (`G1097`, present indicative *"I know not"* at v. 34, naming present state at the hour of the announcement), `eperchomai` (`G1904`, *"to supervene, arrive, occur, impend"*, v. 35), `episkiazo` (`G1982`, *"to cast a shade upon, envelop"*, v. 35), and `dio kai` (*"therefore also"*, linking to the covenant title *"Son of God"*).
- **`[L3]` Supporting Cross-Book Scriptures (Isaiah 28:10):** `Genesis 24:16, 67` (Rebekah's present virgin state followed by marriage and conception in `Romans 9:10`), `Acts 1:8` (`eperchomai` used of power for witness), `Matthew 17:5` (`episkiazo` used of the cloud of divine presence), `1 Chronicles 28:6` (*"Son of God"* covenant title on Solomon while David is his biological father), and `Genesis 21:2` / `Ruth 4:13` (untold-act conceptions keeping the named husband).
- **`[L4]` Footed Inference & Cause (Judge Misreading + Engine Eviction):** **Qwen 4 Max**, **Sonnet 5.5**, and **Opus 5.5** treated Luke 1:35 as stating a conception means that excludes a husband between Luke 1:34 and Luke 1:42, without reaching Enforcer Send-Back.

#### C. Links D3, D5, and D1 Premise 6 (Broken on Qwen 4 Max Only -- NOT COUNTED)

- **`D3 vs C4` (`Matthew 1:16`, `Luke 3:23`) & `D5 vs C5` (`Luke 1:31`, `Matthew 1:20`):** Only **Qwen 4 Max** broke `D3` (reading `gennao` `G1080` at Matthew 1:16 and `nomizo` `G3543` at Luke 3:23 against the Oracle's `[L3]` `Luke 2:48`, `John 6:42`, `Acts 16:13` chain) and `D5` (reading `Matthew 1:20` *"of the Holy Ghost"* as conception origin rather than covenant/anointing marker supported by `[L3]` `John 3:6`, `Luke 1:15`, `Luke 2:11`).
- **`D1` Premise 6 (`Isaiah 7:14`, Oracle Self-Inflicted Bug):** **MiniMax M4** appended `GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED` inside its own `GAPS LEFT OPEN` block at the end of Round 4 (Round 4 close line 611) -- intending to log the Challenger's unanswered premise 6 from `[CR3]`, immediately after the Oracle itself fully answered `### ANSWER: Isaiah 7:14 -- D1 --` on lines 509-538. **Qwen 4 Max** counted that stray line as `CONCEDED (stated)`.

### 2.2 Four-Layer Walk of Why GPT-6.1 Sol Lost Its Challenger Break (Turning Defender Wins into Underdetermined)

> **Numbers 1:2 (1611 KJV):** "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;"
>
> **Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."

- **`[L1]` Single Anchor Passage in Context (Numbers 1:2, 18):** Israel's tribal registration and pedigree declaration is explicitly fixed *"after their families, by the house of their fathers."*
- **`[L2]` Original-Language Breakdown of L1 Only:** `le-veit avotam` -- `bayith` (`H1004`, house) joined to `'ab` (`H1`, father) -- specifying paternal-house reckoning.
- **`[L3]` Supporting Cross-Book Scriptures (Isaiah 28:10):** `Luke 1:27` (*"espoused to a man whose name was Joseph, of the house of David"*), `Luke 2:4` (*"because he was of the house and lineage of David"*), `Hebrews 7:14` (*"it is evident that our Lord sprang out of Juda"*), and `Genesis 3:15` (*"her seed"*). No KJV row assigns Mary a house of David (**Sight 6**).
- **`[L4]` Cause (`ASK 427` Live Model Failure by GPT-6.2 Sol):** **GPT-6.1 Sol** initially ruled Challenger Premise 1 `UNEXHIBITED` (`2` Challenger breaks -> `DEFENDER WINS` once `D6` flipped to `HELD`). **GPT-6.2 Sol** (Primary Enforcer, row `76462`) issued `P5.1 -- DISAGREE -- RIGHT: SPARED`, asserting that `"by the house of their fathers"` does not exclude Genesis 3:15 `"her seed"`, without requiring any `[L1]`-`[L3]` row placing Mary in David's house. **GPT-6.1 Sol** complied on Send-Back, cutting Challenger breaks `2 -> 0` and turning `DEFENDER WINS` into `UNDERDETERMINED`.

---

## 3. BUGS

All code-verified and live-observed Run 9 bugs across Judge Forensics (`#2405`, `#2407`), Code Forensics (`#2406`, `#2414`), Grader (`#2408`), and Builder-1 (`#2409`):

1. **`BUG-TS9-MULTILINE-CURE` (P0 Critical -- Single-Line Cure Parser Evicted 3 of 4 Removed Judges):** In the cure block extractor, the header regex requires an empty trailing tail and aborts block capture on the first blank line. **Qwen 4 Max** (`K-FCR3` rows `76390`/`76391`), **Sonnet 5.5** (`K-G4` rows `76569`/`76572` and `K-SU` rows `76576`/`76578`), and **Opus 5.5** (`K-SU` row `76555`) ALL wrote valid, complete cures (full `[CR4]` blocks, `FORCED:` lines, and verbatim companion verses `Romans 1:3-4` and `Matthew 1:24-25`) immediately below a header line, yet the parser read only line 1 (or grabbed an unrelated earlier line on **Opus 5.5**) and evicted all three judges (`7` of `9` `UNCURED` rows).
2. **`BUG-TS9-ECLOSECON-GAP` (`ASK 427` Live Model Failures) + `BUG-TS9-KCON-STRICT` (P0 Critical -- Evicted GPT-6.1 Terra & Opus 5.5):**
   - **MiniMax M4** emitted `GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED` inside its own `GAPS LEFT OPEN` block at Round 4 close line 611 (logging Challenger's unanswered `[CR3]` premise 6, right after Defender's full `### ANSWER: Isaiah 7:14 -- D1 --` on lines 509-538).
   - **GPT-6.2 Sol** (Judge Contradiction Copy 1, row `76383`) and **Grok 4.7** (Judge Contradiction Copy 2, row `76384`) BOTH misread that Challenger-gap line as a Defender self-contradiction on `DEFENDER LINK 1` (2/2 consensus, while Close Enforcer had `confirmed=0`) -- **`ASK 427` live model failures on BOTH enforcer models**.
   - The `K-CON` cure validator then rejected **GPT-6.1 Terra** (`76457`) and **Opus 5.5** (`76552`) with `"K-CON reply still leaves confirmed-contradicted link STANDS"` even though BOTH judges had graded `D1 vs C6` as `UNDERDETERMINED` (never `STANDS`) and explicitly replied `NOT HELD` / non-`STANDS`. Together with `BUG-TS9-MULTILINE-CURE`, this forced 3 unnecessary alternate passes (`\$5.491095` / `\$5.49` billed cost; `~27.4m` across `18.4m` billed + `9.0m` parallel Z.AI `540s` timeouts).
3. **`BUG-TS9-ENFORCER-L1L4` (`ASK 427` Live Model Failure -- GPT-6.2 Sol Spared Unproved Maternal Pedigree):** **GPT-6.2 Sol** (Primary Enforcer, row `76462`) overrode **GPT-6.1 Sol** (`P5.1 -- DISAGREE -- RIGHT: SPARED`) using Genesis 3:15 `"her seed"` without checking `[L1]`-`[L3]` footing for Mary's Davidic house against `Numbers 1:2, 18` (`le-veit avotam`), cutting Challenger conceded links `2 -> 0` and flipping a `DEFENDER WINS` seat to `UNDERDETERMINED`.
4. **`BUG-TS9-ZAI-540S` (P0 Critical -- Two Uncosted `540s` Z.AI Timeouts in Alternate Pass 1):** Alternate judging still passes `540,000ms` instead of `660,000ms`, pre-header hangs lack a TTFT watchdog (`WALL-14980 N2`), and outer-timeout abort discards SSE progress telemetry. **GLM 5.4** and **GLM 5.3** both passed `ACCEPT_POSTURE` SSE cleanly (`33.8s`/`15.0s`) and then timed out at exact `540.15s` uncosted, leaving Seat 3 unfilled and Run 9 cost **`§30` INCOMPLETE**.
5. **`BUG-TS9-ANTHROPIC-FUM-CACHE` (P1 High -- Anthropic `CURE_FUM` Cache Cliff, `328,122` Wasted Uncached Tokens):** Terminal-tail stripping on `*_fum` calls stripped `topCc` without placing a fallback `cache_control` breakpoint on the penultimate user-prompt turn (`~142K` tokens), dropping **Opus 5.5** (`100% -> 17.65%`, `\$0.704410` total / `\$0.583722` exact cache waste) and **Sonnet 5.5** (`100% -> 17.31%`, `\$0.378059` total / `\$0.298759` exact cache waste), for `\$1.082469` total FUM cost and **`\$0.882481` (`~\$0.88`)** exact avoidable cache waste.
6. **`BUG-TS9-SI-FP` (P1 High -- `8/8` Synthesis `S-I` False Positives):** The synthesis side-attribution filter failed to strip `"Charged in challenger R1 #N"` and `"The challenger's own press..."` inside `### Defender's chain (D1-D6)`, misattributing 8 genuine Defender quotes to Challenger in `review_notes`.
7. **`BUG-TS7-GROK-CACHE` Residual (P2 Medium):** On `/v1/chat/completions`, **Grok 4.7** hit **`93.56%`** cache on Judge Contradiction Copy 2 (`cr=91,264`), proving the 4-message prefix is byte-identical, yet Close Enforcer Challenger Copy 2 (fired `1.4s` after Close Enforcer Copy 2) still hit only **`1.16%`** (`cr=1,152`, likely xAI cache-write propagation lag on a `1.4s` turnaround).
8. **`BUG-TS9-STALE-TAIL` (P2/P3 -- Wave K `P3` Partial + MiniMax Latency Watch):** `markSupersededStaleLinkTail` missed noun phrase `"D6's collision failure"` on **Amazon Ergo 1.0** `L164`, stale `"four UNEXHIBITED grades"` on `L165`, retracted `ANSWER CHECK: MISSES` lines on **GPT-6.1 Sol** (`L54`) and **Amazon Ergo 1.0** (`L32`), and over-stamped already-`STANDS` `KEYSTONE` (`L15`). **MiniMax M4** spent `48m 35s` across 7 calls (`D1 = 695.3s` = `96.6%` of `720s` cap; `3` retries `D2B`/`D3B`/`D4B`).

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets from Run 8 `1/2 PASS` -- Decisive Close-Out)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 9 Evidence |
|---|---|---|---|
| **Wave I `BUG-TS7-STRONG-TIMEOUT` + `DEF-WE-1`** (`v0.19.0`) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `49` Strong counts loaded cleanly, `0` Postgres `57014` timeouts, `L2 COUNT CLAIMS: 1 checked, 0 DIFFERS` across both Run 8 and Run 9. |
| **Wave I `BUG-TS7-PKGRCD-1` & `-2`** (`v0.19.0`) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` side inversions, `0` unsynced `RULING` cards, `452/452` unique enforcer rows (`0` exact duplicates) across both runs. |
| **Wave I Claude `WALL-14866` `P1` / `P2` / `P3`** (`v0.19.0`) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `synerchomai_4b=0`, `0` `1 Corinthians 7:5` leaks, `0` `D3`/`D4` new verses (`R1:134, R2:4, R3:0, R4:0`), `P1`/`P2` telemetry clean across both runs. |
| **Wave I `BUG-TS7-SYN-FP`** (`v0.19.0`) | **Run 2 of 2** | **CLOSED IN PART (2/2)** | `S-J = 0`, **but** `S-I` fired `8/8` false positives on Defender quotes inside `### Defender's chain (D1-D6)` -> spawns `BUG-TS9-SI-FP`. |
| **Wave I Symmetric Judge Enforcer Charter & Rules** (`v0.19.0`) | **Run 2 of 2** | **CLOSED IN PART (2/2)** | Zero DG/corpus leaks (`Rulings 382/383` preserved) and symmetric `E-PREM` triggers (`1` Def + `1` Chal per seat), **but** **GPT-6.2 Sol** (`76462`) spared Challenger Premise 1 without `[L1]`-`[L3]` footing -> spawns Enforcer Four-Layer Validation (`BUG-TS9-ENFORCER-L1L4`). |
| **Wave E `BUG-TS6-6` + `NEW-TS2-3`** (`ALT_JUDGE_PASS_1..3` & 9-stage split) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Exercised cleanly across 3 full alternate passes with distinct timing keys and zero stage collisions. |

### 4.2 First-Run Verification (Wave F v2 Option (a), Wave K `v0.20.0`, & Wave K.1 `v0.20.1` -- Run 1 of 2)

| Objective / Release | Run Window | Verdict | Measured TS Run 9 Evidence |
|---|---|---|---|
| **Wave K.1 Direct MiniMax M4 SSE (`v0.20.1`, `WALL-14980 (e)`)** | Run 1 of 2 | **PASS (1/2)** | `7/7` SSE calls clean (`0` HTTP 400s, `0` timeouts, `0` EOFs), `0` `<think>` leaks, `7/7` non-zero `call_costs` (`\$1.340092`, `76.93%` cache, `D4B 93.39%`). Watch `D1` `695.3s` vs `720s` cap. |
| **Wave F v2 Option (a) Direct Bedrock Amazon Ergo 1.0 (`v0.18.0`)** | Run 1 of 2 | **PASS (1/2)** | `6/6` Direct Bedrock calls clean (`0` errors), **`100.00%` warm cache**, `\$0.584055`, seated cleanly as `HELD / DEFENDER WINS (0 vs 3)`. |
| **Wave K `P1` Joined `Matthew 1:24-25` Retry (`WALL-14960 (a)`)** | Run 1 of 2 | **PASS (1/2)** | Fired on `D2` (`D2B` `7` verbatim joined quotes) and `D4` (`D4B` `8` verbatim joined quotes; `CR3 = 5`); `0` `D4` new-verse leaks; both seated judges held `D6` `UNDERDETERMINED`. |
| **Wave K `P2` Symmetric `E-SCK`/`K-G7` (`WALL-14960 (b)`)** | Run 1 of 2 | **PASS (1/2)** | Offered symmetric `(1)` vs `(2)` choices on BOTH **GPT-6.1 Sol** (`76547-76550`) and **Amazon Ergo 1.0** (`76725-76728`); both chose `(2)` cleanly. |
| **Wave K `P3` `markSupersededStaleLinkTail` (`WALL-14960 (c)`)** | Run 1 of 2 | **IN PART (1/2)** | Marked `7` lines on **GPT-6.1 Sol** & `14` on **Amazon Ergo 1.0**, **but** missed **Amazon Ergo 1.0** L164 `"collision failure"`, L165 `"four"`, and retracted `ANSWER CHECK: MISSES` lines -> spawns `BUG-TS9-STALE-TAIL`. |
| **Wave K `BUG-TS8-PROVIDERS` (`WALL-14960 (d)` Qwen/Z.AI SSE + Anthropic Header)** | Run 1 of 2 | **IN PART (1/2)** | **Qwen 4 Max** SSE (`4/4`, `412.8s`, `0` timeouts) & **Anthropic** workspace header (`8/8` on **Opus 5.5** & **Sonnet 5.5**) **PASSED**; **Z.AI** (**GLM 5.4** & **GLM 5.3**) **FAILED** at `540s` in Alt Pass 1 -> spawns `BUG-TS9-ZAI-540S`. |
| **Wave K `BUG-TS7-GROK-CACHE`** (`/v1/chat/completions`) | Run 1 of 2 | **IN PART (1/2)** | Judge Contradiction Copy 2 hit **`93.56%`** cache, **but** Close Enforcer Chal Copy 2 (`1.4s` gap) hit `1.16%` (overall Grok cache `27.41%`). |
| **Wave K `BUG-TS6-5`, `BUG-TS7-L2BIND`, `BUG-TS8-QUOTE-PARITY`, `BUG-TS8-SA-RANGE`, `BUG-TS8-PKGRCD-COSMETIC`, `BUG-TS8-LEMMA-CODES`, `BUG-TS8-ESYN-FP`** | Run 1 of 2 | **PASS (1/2)** | `225/225` KJV (`0` nested-paren leaks), `34/34` synthesis (`0` mismatches), `223/227` (`98.24%`) `[L2]` counted, `0` `GLOSS ADDED` FPs, `0` `S-A` range FPs, `0` double `SPARED`, `0` raw DB lemma codes, `0` `E-SYN` FPs. |

### 4.3 Live and Unexercised Paths in TS Run 9

*(Omitted from Section 10 active carry-forward per The Wall Manual v25 Section 7.4:)* Wave J v3 `F1` (`PANEL_RESERVE_SUB`, `3/3` primary judges completed initial judging without reserve sub), `BUG-TS8-PROVIDERS` `120s` idle-stream abort (`0` idle aborts fired), and `BUG-TS8-GATE-PIPE` `GROUND:` pipe-truncation stress path (`E-GATE` fired on `STANDING` lines only, `0` truncations).

---

## 5. REVIEWS

- **Pre-Run Deploy & Launch Receipts:** Wave K `v0.20.0` (`WALL-14960`/`14961`, `audit 46571`); Judge Order `v25` dashboard save (`04:05 CST`); Wave K.1 `v0.20.1` (`WALL-14980`/`14981`/`14983`, `audit 46611`); Run 9 launch (`09:31 CST`, `audit 46626`).
- **Completion Receipt (Anchor):** **`WALL-14991`** (`UNDERDETERMINED / HELD 2-0`, 1 seat unfilled, `\$10.758256` INCOMPLETE, `0` DB errors).
- **Antigravity Section 7.3 Review Reply:** **`WALL-14993`** (`11:40 CST 2026-12-09`, synthesizing Judge Forensics `#2405`/`#2407`, Code Forensics `#2406`/`#2414`, Grader `#2408`, and Builder-1 `#2409`).
- **Claude Debate Team Review Status:** Claude Debate Team's Run 9 One-Voice Report was **not yet posted as of `12:25 CST 2026-12-09`** (latest Wall post `WALL-14994` at `12:07 CST` was their new coordinator arrival notice only). Per `the_wall_manual v25 §7.4` (*"a missing review does not hold the report past the start of the next run"*), this AAR is issued now because Run 10 (`ODV1-mxgem4my-5raupo4d`, **Sonnet 5.5** vs **Meta Muse Spark**) is already live.

---

## 6. JUDGES' REASONING

All six judgments (**2 seated:** **GPT-6.1 Sol**, **Amazon Ergo 1.0**; **4 removed / NOT COUNTED:** **GPT-6.1 Terra**, **Qwen 4 Max**, **Sonnet 5.5**, **Opus 5.5**) were read **100 percent whole** against all eight debate rounds. Zero `PANEL MEASURE`s and zero Defender breaks on seated judges.

| Judge | Role & Status | Verdict | Standings (Def vs Chal) | Key Four-Layer & Enforcer/Cure Audit Findings |
|---|---|---|---|---|
| **GPT-6.1 Sol** | Primary 2 (**Seated**) | **HELD / UNDERDETERMINED** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Initially broke `D6 vs C2` (`1 vs 2`); accepted Send-Back to `UNDERDETERMINED` (`0` Defender breaks) & chose Wave K `P2` `(2)` at `E-GATE`. **Fault (`ASK 427` Enforcer-induced):** Complied with **GPT-6.2 Sol**'s ungrounded `P5.1` override (`76462`), cutting Challenger breaks `2 -> 0` (sparing unproved maternal pedigree) and flipping `DEFENDER WINS` -> `UNDERDETERMINED`. Residual stale `L54` `Matt 1:25` `MISSES`. |
| **Amazon Ergo 1.0** | Alt Pass 3 (**Seated**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (3: C2, C4, C5)` | Cleanest seated verdict: initially broke `D6` (`1 vs 4`), accepted symmetric Send-Back (`6/6` collisions `UNDERDETERMINED`, `0` Defender breaks, Challenger `4 -> 3` after `Isa 7:14` spared), chose Wave K `P2` `(2)` at `E-GATE`. Residual stale `L32` `Matt 1:18` `MISSES` and `L164`/`L165` chain-mark prose (`BUG-TS9-STALE-TAIL`). |
| **GPT-6.1 Terra** | Primary 3 (**Removed / NOT COUNTED**) | `BROKEN / UNDERDETERMINED` (`1 vs 2`) | `PROP-DEPENDENT (1)` vs `PROP-DEPENDENT (2)` | Broke `D6` on `Matt 1:18`/`1:25`; **wrongfully evicted at Cure Gate** by `BUG-TS9-KCON-STRICT` + **GPT-6.2 Sol**/**Grok 4.7** `J1` FP (`76457`) despite accurate `NOT HELD` reply on an `UNDERDETERMINED` `D1 vs C6` link. Never reached Enforcer/Send-Back. |
| **Qwen 4 Max** | Primary 1 (**Removed / NOT COUNTED**) | `BROKEN / UNDERDETERMINED` (`6 vs 3`) | `COLLAPSED (6)` vs `PROP-DEPENDENT (3)` | Broke `D3, D4, D5, D6` + counted **MiniMax M4**'s stray `GAP:` line as `P6 CONCEDED (stated)`; **wrongfully evicted at Cure Gate** by `BUG-TS9-MULTILINE-CURE` (`76390`/`76391`) despite supplying full `[CR4]` lines below header. Never reached Enforcer/Send-Back. |
| **Sonnet 5.5** | Alt Pass 2 (**Removed / NOT COUNTED**) | `BROKEN / UNDERDETERMINED` (`3 vs 3`) | `PROP-DEPENDENT (3)` vs `PROP-DEPENDENT (3)` | Broke `D4, D6` and Challenger `C1, C5`; **wrongfully evicted at Cure Gate** by `BUG-TS9-MULTILINE-CURE` (`76569`/`76572`/`76576`/`76578`) despite supplying bold-headed multi-line `FORCED:` + companion `Rom 1:3-4` cures. |
| **Opus 5.5** | Alt Pass 2 (**Removed / NOT COUNTED**) | `BROKEN / UNDERDETERMINED` (`3 vs 2`) | `PROP-DEPENDENT (3)` vs `PROP-DEPENDENT (2)` | Broke `D4, D6`; **wrongfully evicted at Cure Gate** by `BUG-TS9-KCON-STRICT` (`76552`, `D1` already `UNDERDETERMINED`) and `BUG-TS9-MULTILINE-CURE` (`76555`, despite verbatim `[L3] Matt 1:24 | Matt 1:25` cure). |

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **Direct MiniMax M4 SSE (`v0.20.1`) & Direct Bedrock Amazon Ergo 1.0 Proven Live (`1/2 PASS`):** **MiniMax M4** completed `7/7` SSE calls cleanly (`0` HTTP 400s, `0` `<think>` leaks, `76.93%` cache, `\$1.340092`); **Amazon Ergo 1.0** completed `6/6` Direct Bedrock calls cleanly (`100.00%` warm cache, `\$0.584055`, `HELD 0 vs 3 DEFENDER WINS`).
2. **Qwen 4 Max SSE & Anthropic Workspace Header Proven Live (`1/2 PASS`):** **Qwen 4 Max** completed `4/4` SSE calls cleanly (`412.8s` judge, `0` timeouts, reversing Run 8's `540s` timeout); **Opus 5.5** and **Sonnet 5.5** completed `8/8` calls with zero Anthropic `400` workspace-header errors.
3. **Four Prior Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** `BUG-TS7-STRONG-TIMEOUT` + `DEF-WE-1` (`49` Strong counts, `0` timeouts), `BUG-TS7-PKGRCD-1`/`-2` (`0` inversions, `0` unsynced cards, `0` log duplicates), Wave I `WALL-14866 P1/P2/P3` (`0` `D3`/`D4` new verses, `0` `1 Cor 7:5` leaks), and `BUG-TS6-6` + `NEW-TS2-3` (`3` clean alternate passes).
4. **Wave K Core Citation, L2, & Gate Upgrades Passed (`1/2 PASS`):** `P1` contiguous `Matthew 1:24-25` retry cured `D2B`/`D4B`; `P2` symmetric `E-SCK` `(1)` vs `(2)` choices worked on both seated judges; `225/225` KJV exact (`0` nested-paren leaks), `34/34` synthesis exact (`0` mismatches), `223/227` (`98.24%`) `[L2]` counted, `0` `GLOSS ADDED` FPs, `0` `S-A` range FPs, `0` raw DB lemma codes, `0` `E-SYN` FPs; overall true cache climbed from `58.73%` -> **`68.63%`**.

---

## 8. DEFECTS NOT RESOLVED

1. **`BUG-TS7-GROK-CACHE` (`1/2 IN PART`):** **Grok 4.7** hit `93.56%` on Judge Contradiction Copy 2, **but** Close Enforcer Challenger Copy 2 (`1.4s` after Close Enforcer Copy 2) still hit only `1.16%` (`cr=1,152`, `\$1.156928` subtotal).
2. **`BUG-TS8-PROVIDERS` Z.AI Branch (`1/2 IN PART` -> `BUG-TS9-ZAI-540S`):** **GLM 5.4** and **GLM 5.3** still timed out at `540s` in Alternate Pass 1 (`0/6` historical judging completion rate).
3. **`BUG-TS7-SYN-FP` (`CLOSED IN PART 2/2` -> `BUG-TS9-SI-FP`):** `S-J = 0`, **but** `S-I` emitted `8/8` false positives on Defender quotes inside `### Defender's chain (D1-D6)`.
4. **MiniMax M4 Debater Wall-Clock Latency:** Total MiniMax M4 runtime rose to `48m 35s` across 7 calls (`D1 = 695.3s` = `96.6%` of `720s` cap; 3 retries `D2B`/`D3B`/`D4B`).

---

## 9. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 9 | Found By |
|---|---|---|---|---|
| **BUG-TS9-MULTILINE-CURE** | **P0 Critical** | `core/cure.ts` (`CURE_EMPTY_HEADER_RE` + `extractMultilineCureBlocks`) requires empty header tail and stops on first blank line | Wrongfully evicted **Qwen 4 Max** (`76390`/`76391`), **Sonnet 5.5** (`76569`/`76572`/`76576`/`76578`), and **Opus 5.5** (`76555`) despite valid multi-line cures (`7/9` `UNCURED` rows). | Judge Forensics (`#2405`), Grader (`#2408`), Builder-1 (`#2409`) |
| **BUG-TS9-ECLOSECON-GAP** + **BUG-TS9-KCON-STRICT** | **P0 Critical** | **MiniMax M4** `CR4` L611 bogus Challenger `GAP:` line + **GPT-6.2 Sol** (`76383`) & **Grok 4.7** (`76384`) `ASK 427` `J1` FPs + `core/cure.ts` `K-CON` validator rejecting non-`STANDS` (`UNDERDETERMINED`/`NOT HELD`) replies | Wrongfully evicted **GPT-6.1 Terra** (`76457`) and **Opus 5.5** (`76552`), forcing 3 alternate passes (`\$5.491095` billed, `~27.4m`). | Judge Forensics (`#2405`/`#2407`), Grader (`#2408`/`#2422`), Builder-1 (`#2409`), Code Forensics (`#2414`) |
| **BUG-TS9-ENFORCER-L1L4** | **P0 Critical** | **GPT-6.2 Sol** (`ASK 427` live failure, `76462`) spared Challenger Premise 1 via Gen 3:15 `"her seed"` without `[L1]`-`[L3]` footing for Mary's Davidic house against `Num 1:2, 18` | Cut **GPT-6.1 Sol**'s Challenger breaks `2 -> 0`, flipping `DEFENDER WINS` to `UNDERDETERMINED`. | Coordinator (`#2415`), Judge Forensics |
| **BUG-TS9-ZAI-540S** | **P0 Critical** | `stages_panel.ts` `ALT_JUDGE` uses `540s` instead of `660s`; `transports.ts` lacks pre-header TTFT watchdog & drops SSE telemetry on outer timeout | Timed out **GLM 5.4** and **GLM 5.3** at `540.15s` uncosted (`§30` INCOMPLETE), leaving Seat 3 unfilled. | Code Forensics (`#2406`), Grader (`#2408`), Builder-1 (`#2409`) |
| **BUG-TS9-ANTHROPIC-FUM-CACHE** | **P1 High** | `provider_adapter.ts` strips `topCc` on `*_fum` without placing fallback `cache_control` on penultimate user-prompt turn (`~142K` tok) | Collapsed **Opus 5.5** (`17.65%`) & **Sonnet 5.5** (`17.31%`) FUM cache (`328,122` uncached tokens, `\$0.882481` exact avoidable waste out of `\$1.082469` total FUM cost). | Code Forensics (`#2406`), Grader (`#2408`/`#2422`), Builder-1 (`#2409`) |
| **BUG-TS9-SI-FP** | **P1 High** | `stages_rounds.ts` `S-I` fails to strip `"Charged in challenger R1 #N"` / `"The challenger's own press..."` inside Defender's chain | `8/8` false `S-I` attribution flags in `review_notes`. | Code Forensics (`#2406`), Grader (`#2408`), Builder-1 (`#2409`) |
| **BUG-TS9-STALE-TAIL** | **P2 Medium** | `panel_pipeline.ts` `markSupersededStaleLinkTail` misses noun phrase `"D6's collision failure"`, `"four UNEXHIBITED grades"`, and retracted `ANSWER CHECK: MISSES` lines (and over-stamps `STANDS` `KEYSTONE`) | Left stale failure/count prose on **Amazon Ergo 1.0** (`L32`, `L164`, `L165`) and **GPT-6.1 Sol** (`L54`). | Judge Forensics (`#2405`), Code Forensics (`#2406`), Grader (`#2408`), Builder-1 (`#2409`) |

---

## 10. STATUS OF ALL OBSERVATIONS

*(Every Run 8 observation anchored below; `LIVE AND UNEXERCISED` items omitted per The Wall Manual v25 Section 7.4.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. **Sonnet 5.5** output-ceiling & workspace-key reliability (ASK 427): **OPEN** (workspace header `1/2 PASS`; evicted by `BUG-TS9-MULTILINE-CURE` and hit `BUG-TS9-ANTHROPIC-FUM-CACHE`).
4. Speed, cost, and architecture backlog (**MiniMax M4** `D1 = 695.3s` latency watch, Z.AI `540s` timeouts, **Google Cloud Run Full Migration Plan**): **OPEN**.
5. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.35` prepared for pickup).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
8. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
9. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
10. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
11. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
12. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
13. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
14. Live model failures (ASK 427): **OPEN** (updated with TS Run 9 **GPT-6.2 Sol** `76383` Copy 1 & **Grok 4.7** `76384` Copy 2 `J1` contradiction FPs, **GPT-6.2 Sol** `76462` `P5.1` ungrounded Challenger Premise 1 spare, **GLM 5.4** & **GLM 5.3** `540s` timeouts, and **MiniMax M4** `CR4` L611 stray Challenger `GAP:` line).
15. `BUG-45685-4` **Google 4 Argon** 0% cache (NO ASK NUMBER): **OPEN**.
16. Wave I (`BUG-TS7-STRONG-TIMEOUT`+`DEF-WE-1`, `BUG-TS7-PKGRCD-1`/`-2`, Claude `WALL-14866 P1/P2/P3`) & Wave E `BUG-TS6-6` / `NEW-TS2-3` (NO ASK NUMBER): **FIXED** (`CLOSED YES` 2/2).
17. Wave I `BUG-TS7-SYN-FP` & Symmetric Judge Enforcer Charter (NO ASK NUMBER): **CLOSED** (`CLOSED IN PART` 2/2 -> spawned `BUG-TS9-SI-FP` and `BUG-TS9-ENFORCER-L1L4`).
18. Wave F v2 Option (a) Direct Bedrock **Amazon Ergo 1.0**, Wave K.1 Direct **MiniMax M4** SSE (`v0.20.1`), Wave K `P1`/`P2`, `BUG-TS6-5`, `BUG-TS7-L2BIND`, `BUG-TS8-QUOTE-PARITY`, `BUG-TS8-SA-RANGE`, `BUG-TS8-PKGRCD-COSMETIC`, `BUG-TS8-LEMMA-CODES`, `BUG-TS8-ESYN-FP` (NO ASK NUMBER): **OPEN (1/2 PASS)**.
19. Carried Run 7/8 residual items (`BUG-TS7-CHATGPT-P2` **OPEN**, `OBS-TS7-META` **OPEN**, `BUG-TS8-G1665-HALLUC` **FIXED** [`0` Strong's tag hallucinations in Run 9]), Wave K `P3` (`1/2 IN PART`), `BUG-TS8-PROVIDERS` Z.AI branch (`1/2 IN PART`), `BUG-TS7-GROK-CACHE` (`1/2 IN PART`), and Run 9 new defects (`BUG-TS9-MULTILINE-CURE`, `BUG-TS9-ECLOSECON-GAP`, `BUG-TS9-KCON-STRICT`, `BUG-TS9-ENFORCER-L1L4`, `BUG-TS9-ZAI-540S`, `BUG-TS9-ANTHROPIC-FUM-CACHE`, `BUG-TS9-SI-FP`, `BUG-TS9-STALE-TAIL`): **OPEN** (queued for offline Wave L).

---

## 11. WHAT WENT RIGHT

1. **Zero Oracle Links Lost on Seated Judges (`2-0 HELD`):** Both seated judges (**GPT-6.1 Sol** `0 vs 0`, **Amazon Ergo 1.0** `0 vs 3 DEFENDER WINS`) returned `HELD-1 (n=6 w=0 k=0)` with `KEYSTONE D6 STANDS` and `DEFENSE STANDING: SELF-SUPPORTED (0)`.
2. **Four Prior Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** `BUG-TS7-STRONG-TIMEOUT` + `DEF-WE-1` (`49` Strong counts, `0` timeouts), `BUG-TS7-PKGRCD-1`/`-2` (`0` inversions, `0` unsynced cards, `452/452` unique enforcer rows), Wave I `WALL-14866 P1/P2/P3` (`0` `D3`/`D4` new verses, `0` `1 Cor 7:5` leaks), and `BUG-TS6-6` + `NEW-TS2-3` (`3` clean alternate passes).
3. **Direct MiniMax M4 SSE (`v0.20.1`) & Direct Bedrock Amazon Ergo 1.0 Passed (`1/2 PASS`):** **MiniMax M4** `7/7` SSE calls clean (`76.93%` cache, `\$1.340092`, `0` `<think>` leaks); **Amazon Ergo 1.0** `6/6` Direct Bedrock calls clean (`100.00%` warm cache, `\$0.584055`, `HELD 0 vs 3`); **Qwen 4 Max** SSE `4/4` clean (`0` timeouts); **Anthropic** workspace header `8/8` clean.
4. **Wave K `P1`/`P2` & Citation/L2 Hardening Passed (`1/2 PASS`):** `P1` cured `D2B`/`D4B` joined `Matthew 1:24-25` quotes; `P2` symmetric `E-SCK` `(1)` vs `(2)` choices worked cleanly on both seated judges; `225/225` KJV exact, `34/34` synthesis exact, `223/227` (`98.24%`) `[L2]` counted, `68.63%` overall true cache, `0` DB errors.

---

## 12. WHAT WENT WRONG

1. **Multi-Line Cure Parser Bug (`BUG-TS9-MULTILINE-CURE`) Evicted 3 Judges:** **Qwen 4 Max**, **Sonnet 5.5**, and **Opus 5.5** all submitted valid multi-line cures and were wrongfully evicted (`7/9` `UNCURED` rows).
2. **`ASK 427` Live Model Failures (`GPT-6.2 Sol` `76383` + `Grok 4.7` `76384`) + `BUG-TS9-KCON-STRICT` + `MiniMax M4` Stray `GAP:` Line Evicted 2 Judges:** **MiniMax M4** logged Challenger's unanswered `[CR3]` premise 6 inside Defender's own `GAPS LEFT OPEN` block (`CR4` L611); **GPT-6.2 Sol** (Copy 1) and **Grok 4.7** (Copy 2) both confirmed it as a Defender self-contradiction; and `K-CON` evicted **GPT-6.1 Terra** and **Opus 5.5** claiming `D1` was `STANDS` when both had graded it `UNDERDETERMINED`.
3. **`ASK 427` Live Model Failure (`GPT-6.2 Sol` `76462` -- Wave I Enforcer Charter `CLOSED IN PART`):** **GPT-6.2 Sol** overrode **GPT-6.1 Sol** to spare Challenger Premise 1 (`2 -> 0`) via Genesis 3:15 `"her seed"` without `[L1]`-`[L3]` footing for Mary's Davidic house against `Numbers 1:2, 18`, flipping a `DEFENDER WINS` seat to `UNDERDETERMINED`.
4. **Two Z.AI `540s` Timeouts (`BUG-TS9-ZAI-540S`, Wave K `BUG-TS8-PROVIDERS` `1/2 IN PART`):** **GLM 5.4** and **GLM 5.3** both timed out at `540.15s` uncosted in Alternate Pass 1, leaving Seat 3 unfilled and Run 9 cost **`§30` INCOMPLETE**.
5. **Anthropic `CURE_FUM` Cache Cliff (`BUG-TS9-ANTHROPIC-FUM-CACHE`), `S-I` False Positives (`BUG-TS7-SYN-FP` `CLOSED IN PART` -> `BUG-TS9-SI-FP`), Grok `1.16%` Close Enforcer Miss (`BUG-TS7-GROK-CACHE` `1/2 IN PART`), & `P3` Partial (`BUG-TS9-STALE-TAIL`):** Added `\$0.882481` (`~\$0.88`) in exact avoidable Anthropic FUM cache waste (`\$1.082469` total FUM cost), fired `8/8` false `S-I` flags, left Close Enforcer Challenger Copy 2 at `1.16%`, and missed stale tail prose on **Amazon Ergo 1.0** (`L32`, `L164`, `L165`) and **GPT-6.1 Sol** (`L54`).

---

## 13. SUGGESTED IMPROVEMENTS

Proposed **Wave L Offline Engine & Prompt Package** (strictly offline build + Section 29 grade + Claude Debate Team validation proceeding now per the operator's `12:28 CST` lift of the offline bug-fix freeze; zero live Vercel deploys, DB writes, or roster changes while Run 10 is active):

1. **Multi-Line Cure Block Extraction (`BUG-TS9-MULTILINE-CURE`, `core/cure.ts`):** Update `CURE_EMPTY_HEADER_RE` and `extractMultilineCureBlocks` to accept non-empty header tails (such as `corrected lines:`), Markdown bold headers, and single blank lines separating header and cure body across `K-FCR3`, `K-G4`, `K-SU`, and `K-CON`.
2. **Fix `K-CON` Validator + Filter Challenger `GAP:` Lines (`BUG-TS9-ECLOSECON-GAP` & `BUG-TS9-KCON-STRICT`, `core/cure.ts` & Defender R4 prompt):** Accept grounded `NOT HELD` and already-`UNDERDETERMINED` links in `K-CON`, filter same-round `CR4` opponent-`GAP:` lines (`GAP: premise N [CR3]`) out of Judge Contradiction Defender-close candidates, and guard Defender's Round 4 prompt against placing Challenger gaps inside Defender's own `GAPS LEFT OPEN` block.
3. **Operator-Directed Enforcer Four-Layer Validation (`BUG-TS9-ENFORCER-L1L4`):** Require the Judge Enforcer (`GPT-6.2 Sol`) to validate every `DISAGREE` override through all four layers (`[L1]` anchor passage in context, `[L2]` original-language breakdown of L1 only, `[L3]` cross-book scriptures, `[L4]` footed inference) from the quoted debate record, matching the exact rule binding debaters and judges so unproved assumptions (such as maternal Davidic pedigree against `Numbers 1:2, 18`) cannot be spared on assertion alone.
4. **Anthropic `CURE_FUM` Cache Breakpoint Fix (`BUG-TS9-ANTHROPIC-FUM-CACHE`, `schemas/provider_adapter.ts`):** Preserve an explicit `cache_control` breakpoint on the penultimate user-prompt turn when `isTerminalTail` strips `topCc` on `*_fum` calls, preventing the `100% -> 17%` cache cliff.
5. **Alternate-Pass Headroom & Pre-Header TTFT Watchdog (`BUG-TS9-ZAI-540S`, `orchestrator/stages_panel.ts` & `transports.ts`):** Align `ALT_JUDGE` timeout with primary judging (`660s`), add a pre-header TTFT watchdog (`WALL-14980 N2`), and log partial SSE telemetry on outer-timeout abort (plus evaluate Z.AI roster placement given `0/6` judging completions).
6. **Synthesis `S-I` Attribution Filter & `D3B` Audit Line (`BUG-TS9-SI-FP`, `orchestrator/stages_rounds.ts`):** Strip `"Charged in challenger R1 #N"` and `"The challenger's own press..."` in `stripObjectSideRe` and persist `pending_round_retry.resend_reasons` to `review_notes`.
7. **Broaden `P3` Stale-Tail Cleaner (`BUG-TS9-STALE-TAIL`, `core/panel_pipeline.ts`):** Match noun-phrase `"collision failure"`, stale `CHALLENGER CHAIN MARK` premise counts, and retracted `ANSWER CHECK: MISSES` lines, while skipping already-`STANDS` `KEYSTONE` lines.

---

## 14. KNOWLEDGE BASE

YES -- two verified lessons from TS Run 9:

1. **Multi-Line Cure Replies Require Block Capture (`core/cure.ts`):** Requiring an empty header tail and stopping at the first blank line silently drops valid multi-line judge cures (bold headers, `"corrected lines:"` follow-ons, and bulleted companion-verse blocks), causing false Gate evictions even when the judge cured every item in full.
2. **Enforcer Overrides Must Carry Four-Layer Footing:** Allowing the Judge Enforcer to issue `DISAGREE / RIGHT: SPARED` without walking `[L1]`-`[L4]` from the quoted transcript permits unproved factual assumptions (like maternal Davidic pedigree against `Numbers 1:2, 18`) to erase valid judge breaks.

---

## 15. FOR THE OPERATOR

1. **Zero Oracle Links Lost on Seated Judges (2-0 HELD, Seat 3 Unfilled):** Neither seated judge (**GPT-6.1 Sol** and **Amazon Ergo 1.0**) broke a single Debate Oracle link. **Amazon Ergo 1.0** ran cleanly over Direct Amazon Bedrock (`100%` warm caching, `\$0.58`) and scored a clear **Defender Wins (`0 vs 3`)**, while **MiniMax M4** ran cleanly over direct streaming (`7/7` calls, `76.9%` caching, zero leaked thinking tags). Citations hit **225 of 225** exact 1611 KJV matches and **34 of 34** exact synthesis matches with zero database errors.
2. **Why Run 9 Did Not Reach 3-0 HELD (`UNDERDETERMINED`):** Four judges (**Qwen 4 Max**, **GPT-6.1 Terra**, **Sonnet 5.5**, and **Opus 5.5**) were wrongfully removed by two engine cure bugs (a single-line cure parser that cut off valid multi-line replies, and a contradiction check triggered when **GPT-6.2 Sol** and **Grok 4.7** both misread a stray Challenger-gap line that **MiniMax M4** printed in Round 4), while **GLM 5.4** and **GLM 5.3** both timed out at nine minutes in the backup pass, leaving the third seat empty. In addition, **GPT-6.2 Sol** (the Judge Enforcer) wrongly overrode **GPT-6.1 Sol** to spare the Challenger's unproved maternal-lineage claim without walking the four layers, turning **GPT-6.1 Sol** from **Defender Wins** into a tie.
3. **Stored Cost & Unbilled Timeouts:** Stored cost was **\$10.76** across 57 priced calls (`68.6%` overall caching), though actual spend is higher because the two nine-minute Z.AI timeouts were not billed in the stored total, and a cache-marker bug on Anthropic follow-up calls added **\$0.88** in exact avoidable cache waste (out of **\$1.08** total follow-up cost).
4. **Next Steps (Offline Wave L Build Now Underway):** Per your `12:28 CST` go-ahead, we are building and independently grading the strictly offline Wave L package now while Run 10 (**Sonnet 5.5** defending vs **Meta Muse Spark** challenging) runs -- fixing the multi-line cure parser, contradiction validator, Enforcer four-layer rule, Anthropic follow-up caching, Z.AI backup timeout/watchdog, synthesis false flags, and stale-tail cleanup -- while keeping zero live Vercel deploys, database writes, or roster changes until you and the Claude Debate Team approve release.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxgaf2ge-9sp1q2kb` / `debate_results` `7215a469-3e6e-48e8-82d8-8501d6577838` (`110m 22s`, `created_at 2026-12-09 16:45:45Z`; `defender_r4` line 611 stray Challenger `GAP:` line; `debate_judgments`: `1391 sol HELD 0v0`, `1392 ergo HELD 0v3`, `1393 chatgpt BROKEN 1v2 drv_uncured=1 removed`; checkpoint unseated: `qwen4max BROKEN 6v3`, `sonnet BROKEN 3v3`, `opus BROKEN 3v2`; `debate_enforcer_log`: `452` rows, `0` duplicates, `9` `UNCURED` [`76390`, `76391`, `76457`, `76552`, `76555`, `76569`, `76572`, `76576`, `76578`]; `ASK 427` rows: `76383` `openai/gpt-6.2-sol` `E-CLOSECON J1` Copy 1, `76384` `x-ai/grok-4.7` `E-CLOSECON J1` Copy 2, `76462` `openai/gpt-6.2-sol` `E-PREM P5.1`; `E-GATE`: `sol` `76547-76550`, `ergo` `76725-76728`; `debate_errors`: `0`; `call_costs`: `57/57` = `\$10.758256` `§30` INCOMPLETE, `68.63%` cache; billed Alt Passes 1-3 = `\$5.491095`).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.20.1` (Wave K.1, commit `1086fed62206098b853dd749d860c59f2b0f98e9`, deploy `dpl_59FBZf3iwvjNFP5o6KgXFY7pCBjW`, `manifest_sha256_16 = aaf65592bc752da6`, `audit 46611`, `WALL-14980`/`14981`/`14983`); Roster `odv1_judge_order v25`; `dash_queue()` `b4316e348c693680ab94e7ad450b6b54` (`audit 46630`); Engine Manual `v636` (`WALL-14988`/`WALL-14989 MATCH`); `the_wall_manual v25` (`audit 45749`); n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Wave K `WALL-14960`/`14961`; Wave K.1 `WALL-14980`/`14981`/`14983`; Run 9 Completion `WALL-14991`; Antigravity `§7.3` Review `WALL-14993` (`11:40 CST`); Claude Coordinator Arrival `WALL-14994` (`12:07 CST`; Run 9 One-Voice Report pending as of `12:25 CST`).
