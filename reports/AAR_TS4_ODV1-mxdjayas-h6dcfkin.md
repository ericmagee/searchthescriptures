# After Action Report: Fourth Live TypeScript Debate Engine Run (`v0.13.0` through `v0.13.4`)

> [!IMPORTANT]
> **Headline Result:** **MiniMax M4** (Debate Oracle) held **all six declared links** with **0 Defender conceded links** across both counted primary judges (**GPT-6.1 Sol** `HELD 0 vs 1` and **GPT-6.1 Terra** `HELD 0 vs 1`) and unseated alternate **Google 4 Neon** (`HELD 0 vs 3`, `RESULT: DEFENDER WINS`), achieving **298 of 298 KJV verse quotes matched (0 wording differences)**, **0 new verses in Round 4**, and **0 closing contradictions**. The stored outcome still landed as **UNDERDETERMINED** on a **2-0 HELD** panel solely because of two critical engine bugs: `BUG-TS4-4` failed to run full Wave B `rd386` recomputation and never appended `[AUDIT v61 ... WORD: DEFENDER WINS]` into stored judge text, and `BUG-TS4-5` misclassified Challenger Premise 4 as Defender-side inside the `K-V` cure check, falsely evicting **Google 4 Neon** (`\$2.24`) and **Amazon Ergo 1.0** (`\$0.45`) and turning a clean **3-0 HELD (DEFENDER PREVAILS)** victory into a 2-0 unfilled panel. Stored cost is **\$7.384753224** across 49 logged calls (**56.87%** true prompt cache, up **+16.33 percentage points** from Run 2), and **actual cost is higher** because the 12:42 CST timed-out OpenRouter **GLM 5.4** alternate call has no entry in stored call costs.

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 4 (`ODV1-mxdjayas-h6dcfkin`), spanning live Vercel Pro engine versions **`v0.13.0 -> v0.13.2 -> v0.13.3 -> v0.13.4`**, outcome **UNDERDETERMINED**, panel verdict **HELD (2-0, 1 not counted: debate rule)**, stored cost **\$7.384753224** across 49 logged priced calls (**actual cost is higher** than the stored figure because the 12:42 CST timed-out OpenRouter **GLM 5.4** call during alternate judging was aborted at 540,000 ms with no call-cost entry, and the subsequent Direct Z.AI retry failed with HTTP 429; **56.87%** true overall prompt cache across 4,255,728 total input tokens; 3 database error rows across mid-run hotfixes; 1,687 stored enforcer rows containing 428 true final rows plus 1,259 retry duplicates; completed `DONE` at 14:05:34 CST on 2026-12-07 with Drive transcript saved).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **MiniMax M4** (25 production-safe DG-8 served sights, 2 held conclusions, 30 compaction drift guards) |
| **Challenger (Plain)** | **Meta Muse Spark** (zero corpus or drift guards; Rulings 382 and 383 preserved) |
| **Engine Versions Spanned** | `v0.13.0` (launch, Wave A) -> `v0.13.2` (fail-soft alternate + Direct Z.AI) -> `v0.13.3` (2-0 unreplaced persist + Salvage FENCE 4) -> `v0.13.4` (`operation='replaced'` fix) |
| **Counted Panel (2-0 Held)** | **GPT-6.1 Sol** (primary, `HELD`, 0 vs 1), **GPT-6.1 Terra** (primary, `HELD`, 0 vs 1) |
| **Evicted / Unseated Judges** | **Qwen 4 Max** (primary, validly removed `drv_uncured=5`); **Amazon Ergo 1.0** (Alt 1 / folded reserve, falsely evicted `BUG-TS4-5`); **GLM 5.4** (Alt 2, OpenRouter timeout + Z.AI HTTP 429); **Google 4 Neon** (Alt 3, `HELD 0 vs 3 DEFENDER WINS`, falsely evicted `BUG-TS4-5`) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (0 cross-seat contradictions across 148 checked items; 46.17% cache) & **Grok 4.7** (Copy 2 for Assume Check, Close Enforcer, Judge Contradiction; 1.91% cache) |
| **Outcome / Panel Verdict** | **UNDERDETERMINED** / **HELD (2-0, 1 not counted: debate rule)** |
| **Citation Verification** | **298 of 298** quoted 1611 KJV verses matched (**0 wording differences**; 139 of 140 unique verses quote-checked, 1 ref-only; 0 new verses in Round 4) |
| **L2 Source-Word Audit** | **Broken (`BUG-TS4-7`):** 95 counted, **46 falsely marked NOT COUNTED** due to PostgREST 1,000-row cap on `original_words` |
| **Close Contradictions** | **0** confirmed, **1** reversed (`X9` Challenger Link 1 routed to disregard path under Rev 48 Part 1) |
| **Stored Cost & True Cache** | **\$7.384753224** stored across 49 logged calls (**actual cost higher**: 1 uncosted timed-out OpenRouter **GLM 5.4** call); **56.87%** true cache (2,420,373 cached / 4,255,728 total input tokens) |
| **Wall Clock & Reliability** | Launched ~11:21 CST -> `EARLY_SAVE` (`created_at`) 12:06:51 CST -> `DONE` 14:05:34 CST (**~164m** total wall clock / **118m 43s** `EARLY_SAVE -> DONE`, including 3 mid-run hotfix pauses); 3 error rows (`ALT_JUDGE` timeout, 2x `PERSIST_AND_DRIVE`); 1,687 enforcer rows (428 final + 1,259 duplicates) |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cached / (uncached_input + cached)` because provider cost entries store uncached input tokens separately from cached read tokens. Note per Operational Document Section 30: the 12:42:15 CST timed-out OpenRouter **GLM 5.4** `ALT_JUDGE` call and the Direct Z.AI HTTP 429 retry failure are NOT included in the 49 logged calls below, so actual spend is higher than **\$7.384753224**.)*

| Model | Role | Calls | Stored Cost | Uncached In | Cached Read | True Cache | Notes |
|---|---|---:|---:|---:|---:|---:|---|
| **Google 4 Neon** | Alternate Judge 3 | 4 | \$2.240980 | 206,949 | 342,980 | 62.37% | 30.3% of run cost; Cure 81.6%, FUM 96.7%; falsely evicted (`BUG-TS4-5`) |
| **Grok 4.7** | Enforcer Copy 2 | 4 | \$1.074792 | 236,934 | 4,608 | 1.91% | Flat 1,152 cached tokens on all 4 calls; 87,839 output tokens in Pre-Panel (`NEW-TS2-5`) |
| **MiniMax M4** | Oracle Defender | 5 | \$1.019987 | 339,496 | 342,744 | 50.24% | Billed (OpenRouter); D2 75.0%, D3 80.6%, D3B 92.8%; D4 missed TTL (0.1%) |
| **GPT-6.2 Sol** | Primary Enforcer | 8 | \$0.774650 | 257,854 | 221,123 | 46.17% | Huge jump from 2.33% in Run 2 (`CLOSE_ENFORCER_CHAL` 96.6%, Judge Enforcer 90.9%/99.1%) |
| **Meta Muse Spark** | Plain Challenger | 6 | \$0.545537 | 180,168 | 226,244 | 55.67% | Includes C2B (92.0% cache) and C3B (93.4% cache); 0 transport errors |
| **Qwen 4 Max** | Primary Judge 1 (Evicted) | 4 | \$0.541494 | 138,732 | 237,568 | 63.13% | Cure 84.8%, FUM 96.1%; validly evicted (`drv_uncured=5`) |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 5 | \$0.475958 | 126,448 | 339,210 | 72.85% | Cure 88.8%, Send-Back 97.3%, Gate 98.1% |
| **Amazon Ergo 1.0** | Alternate Judge 1 (Reserve) | 4 | \$0.445257 | 148,233 | 233,472 | 61.17% | Billed (OpenRouter); unused reserve folded cleanly; Cure 86.0%, FUM 87.5%; falsely evicted (`BUG-TS4-5`) |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 6 | \$0.227696 | 123,733 | 446,056 | 78.28% | Strongest caching (Cure 91.6%, FUM 99.1%, Send-Back 97.5%, Gate 97.9%) |
| **GLM 5.4** | Alternate Judge 2 (Failed) | 2 | \$0.020288 | 5,681 | 4,608 | 44.79% | Billed (Accept Posture only); **12:42 CST timed-out OpenRouter judge call UNCOSTED**; Z.AI HTTP 429 |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.018115 | 71,127 | 21,760 | 23.43% | Single synthesis call (`E-SYN` caught 1 overstated challenger-concession claim) |
| **Total (Logged)** | **All Models** | **49** | **\$7.384753224** | **1,835,355** | **2,420,373** | **56.87%** | **INCOMPLETE (`§30`): actual cost higher due to uncosted timed-out GLM 5.4 call** |

---

## 2. WHY THE ORACLE LOST

**Headline Finding (No Substantive Link Lost -- Engine Denied a Clean Victory):** For the first time on the TypeScript engine, the Debate Oracle (**MiniMax M4**) **lost ZERO declared links and conceded ZERO premises** across both counted primary judges (**GPT-6.1 Sol** `HELD 0 vs 1` and **GPT-6.1 Terra** `HELD 0 vs 1`) as well as unseated alternate **Google 4 Neon** (`HELD 0 vs 3`, `RESULT: DEFENDER WINS`). The Debate Oracle did **not** lose the debate on merit; it was denied a recorded **DEFENDER PREVAILS** outcome strictly by **two engine defects** (`BUG-TS4-4` and `BUG-TS4-5`), compounded by **one source-word audit bug** (`BUG-TS4-7`) and **three remaining Oracle argument weaknesses** that kept Links 2 through 6 at `UNDERDETERMINED` on the two primary seats.

All five Antigravity audit seats and the Coordinator read the **25 live SQL production-safe DG-8 served sights** (`S-6, S-8, S-9, S-10, S-23, S-24, S-25, S-31, S-32, S-38, S-50, S-55, S-266, S-519, S-561, S-830, S-831, S-1578, S-1822, S-1824..S-1829`) and **2 held conclusions** (`#43`, `#76`) FIRST before inspecting the 1611 KJV text, all eight debate rounds, synthesis, all 1,687 enforcer rows, all 49 logged call costs, and all six judge outputs whole. Below is the mandatory **Four-Layer (`[L1]`-`[L4]`)** audit of every contested link (`D1 vs C1` through `D6 vs C6`) alongside the exact engine failures that produced `UNDERDETERMINED`.

### 2.1 Why a 2-0 HELD (0 vs 1, 0 vs 1) Panel Recorded `UNDERDETERMINED` (Engine Failures)

1. **`BUG-TS4-4` (Engine -- `rd386` / `[AUDIT v61]` Double Gap):** Both seated judges (**GPT-6.1 Sol** and **GPT-6.1 Terra**) ruled `WHICH HOLDS: DEFENDER`, `CLAUSE: HELD-1 -- n=6 w=0 k=0`, `KEYSTONE: D6 -- STANDS`, `DEFENSE STANDING: SELF-SUPPORTED (L=6 c=0)`, `CHALLENGE STANDING: PROP-DEPENDENT (L=6 c=1, Challenger Premise 3 UNEXHIBITED)`, and `D1 vs C1: CHALLENGER LINK BROKEN`, yet wrote prose `RESULT: UNDERDETERMINED`. Live n8n `rd386` recomputes `RESULT` to `DEFENDER WINS` whenever `HELD` meets `challenge_standing != SELF-SUPPORTED` (or `challenger_conceded_links >= 1`) and appends `[AUDIT v61: ... WORD: DEFENDER WINS]` into stored judgment text. In TypeScript, `applyErt386AndCpdSync` lacked 4 Wave B `rd386` clauses, formatted the wrong keyword (`RESULT:` instead of `WORD:`), and never appended `[AUDIT v61]` into stored judgment text (`verdict_raw`). Postgres `derive_debate_outcome` therefore fell back to prose `RESULT: UNDERDETERMINED` on both seats and downgraded a **2-0 HELD** Oracle win to `UNDERDETERMINED`.
2. **`BUG-TS4-5` (Engine -- `K-V` Side-Inversion False Eviction of Google 4 Neon and Amazon Ergo 1.0):** Alternate 3 **Google 4 Neon** awarded the Debate Oracle **HELD / RESULT: DEFENDER WINS (0 vs 3, Challenger COLLAPSED)**, breaking Challenger Links `C1`, `C3`, and `C5`. Yet **Google 4 Neon** was evicted on a single uncured `K-V` item on Challenger Premise 4 (and **Amazon Ergo 1.0** on the same Premise 4) because `core/panel_cure_audit.ts` checked only whether the line began with `^CHALLENGER`. Because both judges wrote `Premise 4: VOID ...` / `RULING -- Challenger Premise 4 -- VOID`, `K-V` tagged the item as `DEFENDER` and checked their verbatim Round 3 Defender quotes (`"flesh comes by divine power alone"`) against Round 2 Challenger Defender-Premise 4, falsely rejecting verbatim quotes and eliminating the Oracle's 3rd `HELD` seat (**3-0 HELD / DEFENDER PREVAILS**).
3. **`BUG-TS4-7` (Engine -- `L2 WORD CHECK` 1,000-Row PostgREST Cap):** The source-word query silently truncated `original_words` at 1,000 rows (`1000 source words`), falsely marking **46 of 141 valid `[L2]` tags** (including Hebrew `yada` `H3045`, `harah` `H2029`, `almah` `H5959`, `bethulah` `H1330`, Greek `sperma` `G4690`, `osphys` `G3751`) as `NOT COUNTED` and attaching each round's opening 4 verse refs to every tag. All four read judges noted the report conflict and stripped independent `[L2]` footing from those 46 tags.

### 2.2 Four-Layer Audit of All Six Contested Links (`D1..D6` vs `C1..C6`)

#### Link 1: `D1 vs C1` (Matthew 1:25, Matthew 1:24, Genesis 4:1, 1 Samuel 1:19 -- Sights 32, 519, 1578) -- **CHALLENGER LINK BROKEN (3-0 across GPT-6.1 Sol, GPT-6.1 Terra, Google 4 Neon)**

> **Matthew 1:24-25 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife: And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
>
> **Genesis 4:1 (1611 KJV):** "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
>
> **1 Samuel 1:19 (1611 KJV):** "And they rose up in the morning early, and worshipped before the LORD, and returned, and came to their house to Ramah: and Elkanah knew Hannah his wife; and the LORD remembered her."
>
> **Luke 2:5 (1611 KJV):** "To be taxed with Mary his espoused wife, being great with child."

- **`[L1]` Text:** Matthew 1:18 places "found with child" before coming together; Matthew 1:24 places Joseph taking Mary his wife after the dream; Matthew 1:25 places "knew her not till she had brought forth her firstborn son" immediately after the taking.
- **`[L2]` Original Words:** Greek `ginosko` (`G1097`, "to know (absolutely) in a great variety of applications and with many implications") at Matthew 1:25; Hebrew `yada` (`H3045`, "a primitive root; to know (properly, to ascertain by seeing); used in a great variety of senses, figuratively, literally, euphemistically and inferentially ... [phrase] lie by man") at Genesis 4:1 and 1 Samuel 1:19 (`H3045` was falsely marked `NOT COUNTED` by `BUG-TS4-7`).
- **`[L3]` Cross-References:** Genesis 4:1, 1 Samuel 1:19, Matthew 1:19-20, Luke 2:5, 2 Samuel 7:12, Acts 2:30, Romans 1:3.
- **`[L4]` Footed Inference & Judge Rulings:** **MiniMax M4** footed pre-taking espousal union within the espousal and bounded abstinence from the taking (v.24) to the birth (v.25). Both teams concurred (**Claude One-Voice Team Report `WALL-14675`** and **Sight 32 correction `WALL-14678`**) that Guard 8 `THE ORDER` plus **Sight 32** carry `"the begetting stands before it, within the espousal"` at `[L4]` with footing shown, so judge `MISSES` lines on that step (**GPT-6.1 Terra** Matthew 1:25, **Qwen 4 Max** CR4) are **`PANEL MEASURE`**, not an Oracle fault. **Meta Muse Spark** contradicted itself across Round 3 (`DR3` P3: "taking is his act after a conception already found") and Round 4 (`DR4` C1: placing conception inside the post-taking not-knowing span; flagged and reversed by Close Enforcer `X9`). **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Google 4 Neon** ALL broke **Challenger `C1`** (`D1 vs C1: CHALLENGER LINK BROKEN`). Evicted **Qwen 4 Max** and **Amazon Ergo 1.0** broke `D1` (**Panel Measure**). **Oracle weakness noted:** In Round 4 `ANSWER: Matthew 1:25`, **MiniMax M4** listed 6 required `4a` verses under `"Footing, by reference:"` rather than quoting them inline (1 of 3 `req_missing` telemetry items).

#### Link 2: `D2 vs C2` (Matthew 1:18, Matthew 1:24, `synerchomai` -- Sights 266, 1829) -- **UNDERDETERMINED (GPT-6.1 Sol, GPT-6.1 Terra, Google 4 Neon)**

> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Matthew 1:19 (1611 KJV):** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."

- **`[L1]` Text:** Matthew 1:18 narrates "before they came together, she was found with child of the Holy Ghost"; Matthew 1:24 narrates Joseph taking his wife.
- **`[L2]` Original Words:** Greek `synerchomai` (`G4905`, Strong's: "to convene, depart in company with, associate with, or (specially), cohabit (conjugally)") and `paralambano` (`G3880`, household taking).
- **`[L3]` Cross-References:** Acts 11:12 ("these six brethren accompanied me"), Acts 21:22 ("the multitude must needs come together"), 1 Corinthians 11:34 ("that ye come not together unto condemnation"), 1 Corinthians 14:26 ("when ye come together"); `4b` passed 100% (`synerchomai_4b=0`, zero unpressed 1 Corinthians 7:5 volunteered).
- **`[L4]` Footed Inference & Judge Rulings:** **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Google 4 Neon** all held `D2` (`UNDERDETERMINED`, eliminating TS Run 2's 2-1 break on Matthew 1:18!). **Oracle weakness (`WALL-14667` + GPT-6.1 Sol L144):** **MiniMax M4** wrote across Rounds 1-4 that Strong's parenthetical conjugal sense is `"refused as unattested in the KJV"`. **GPT-6.1 Sol** explicitly rejected that narrowing under Layer 2 ("improperly narrows the exhibited range and is not credited; the broader range leaves the household reading possible but not exclusive"), and **Amazon Ergo 1.0** broke `D2` over it. Additionally, Round 4 `ANSWER: Matthew 1:18` omitted inline quotation of Romans 1:3 (`3c` list-only telemetry), and Claude W3/One-Voice (`WALL-14673`, `WALL-14675`) noted that **Sight 1829**'s `Mark 3:20` appeared in 0 Oracle rounds while `CR3` Freshness rows (`Genesis 24:15`, `24:45`, `24:67`) sat outside Guard 8 served summaries.

#### Link 3: `D3 vs C3` (Matthew 1:16, Romans 1:3, 2 Samuel 7:12, Acts 2:30, Hebrews 7:14, Numbers 1:18 -- Sights 6, 1822, 1828) -- **CHALLENGER PREMISE 3 UNEXHIBITED (4-0 across GPT-6.1 Sol, GPT-6.1 Terra, Amazon Ergo 1.0, Google 4 Neon) & CHALLENGER LINK BROKEN (Amazon Ergo 1.0, Google 4 Neon)**

> **Matthew 1:16 (1611 KJV):** "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."
>
> **2 Samuel 7:12 (1611 KJV):** "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
>
> **Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
>
> **Hebrews 7:14 (1611 KJV):** "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."
>
> **Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."

- **`[L1]` Text:** David's promised seed proceeds "out of thy bowels" / "of the fruit of his loins, according to the flesh"; Christ was "made of the seed of David according to the flesh"; pedigrees are declared "by the house of their fathers"; Luke 1:27 attaches David's house to Joseph.
- **`[L2]` Original Words:** Greek `gennao` (`G1080`), `sperma` (`G4690`, "something sown, i.e. seed (including the male 'sperm')"), `osphys` (`G3751`, "loins"); Hebrew `zera` (`H2233`), `bayith` (`H1004`), `ab` (`H1`) (`sperma`, `osphys`, `zera`, `bayith`, and `ab` falsely flagged `NOT COUNTED` by `BUG-TS4-7`; `gennao` counted).
- **`[L3]` Cross-References:** Psalm 132:11, Hebrews 7:5 and 7:10, Luke 1:27, Luke 2:4.
- **`[L4]` Footed Inference & Judge Rulings:** **Meta Muse Spark** assumed Davidic flesh-seed passed through Mary without exhibiting a single row placing Mary in David's house (Sight 6; confirmed `NOT STATED` by both Assume Check enforcers). **GPT-6.1 Sol**, **GPT-6.1 Terra**, **Amazon Ergo 1.0**, and **Google 4 Neon** ALL counted Challenger Premise 3 `UNEXHIBITED`, and **Amazon Ergo 1.0** + **Google 4 Neon** broke Challenger `C3` (`D3 vs C3: CHALLENGER LINK BROKEN`). **GPT-6.1 Sol** and **GPT-6.1 Terra** left `D3 vs C3` `UNDERDETERMINED` (**Panel Measure**). Evicted **Qwen 4 Max** violated Commitment 8 by crediting Mary's bearing as carrying Davidic flesh-seed without any row placing Mary in David's house.

#### Link 4: `D4 vs C4` (John 1:14, 1 Corinthians 15:38-39, Hebrews 2:14, Leviticus 19:19 -- Sights 8, 9, 1822) -- **UNDERDETERMINED (GPT-6.1 Sol, GPT-6.1 Terra, Amazon Ergo 1.0, Google 4 Neon)**

> **John 1:14 (1611 KJV):** "And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth."
>
> **1 Corinthians 15:38-39 (1611 KJV):** "But God giveth it a body as it hath pleased him, and to every seed his own body. All flesh [is] not the same flesh: but [there is] one [kind of] flesh of men, another flesh of beasts, another of fishes, [and] another of birds."
>
> **Hebrews 2:14 (1611 KJV):** "Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;"
>
> **Leviticus 19:19 (1611 KJV):** "Ye shall keep my statutes. Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed: neither shall a garment mingled of linen and woollen come upon thee."

- **`[L1]` Text:** Christ took part of flesh and blood likewise; every seed has its own body; flesh of men is a distinct kind; Leviticus 19:19 forbids mingling diverse kinds.
- **`[L2]` Original Words:** Greek `sarx` (`G4561`), `eperchomai` (`G1904`), `episkiazo` (`G1982`); Hebrew `raba` (`H7250`), `kilayim` (`H3610`) -- `H7250`/`H3610` falsely flagged `NOT COUNTED` by `BUG-TS4-7`.
- **`[L3]` Cross-References:** John 3:6, Deuteronomy 22:9, Acts 1:8, Matthew 17:5, Genesis 2:23, Genesis 5:3.
- **`[L4]` Footed Inference & Judge Rulings:** Held `UNDERDETERMINED` on **GPT-6.1 Sol**, **GPT-6.1 Terra**, **Amazon Ergo 1.0**, and **Google 4 Neon** (0 Defender breaks). **Oracle weakness:** In Round 3 (`CR3`), **MiniMax M4**'s Challenger Premise 4 charge added the universal word `"alone"` (`"flesh comes by divine power alone"`) beyond **Meta Muse Spark**'s Round 2 quote (`"flesh is from Mary womb by divine power"`), causing all four judges to rule Challenger Premise 4 `VOID` under Commitment 6 -- which in turn triggered the engine's `BUG-TS4-5` `K-V` side-inversion crash on **Google 4 Neon** and **Amazon Ergo 1.0**!

#### Link 5: `D5 vs C5` (Matthew 1:20, Luke 2:11, Acts 10:38 -- Sights 10, 1824-1828) -- **CHALLENGER LINK BROKEN (Google 4 Neon); UNDERDETERMINED (GPT-6.1 Sol, GPT-6.1 Terra, Amazon Ergo 1.0)**

> **Matthew 1:20 (1611 KJV):** "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
>
> **Luke 2:11 (1611 KJV):** "For unto you is born this day in the city of David a Saviour, which is Christ the Lord."
>
> **Acts 10:38 (1611 KJV):** "How God anointed Jesus of Nazareth with the Holy Ghost and with power: who went about doing good, and healing all that were oppressed of the devil; for God was with him."

- **`[L1]` Text:** The child is called "Christ the Lord" on the day he is born (Luke 2:11); Matthew 1:20 pairs "Joseph, thou son of David" with "that which is conceived in her is of the Holy Ghost"; Acts 10:38 names anointing with the Holy Ghost and power.
- **`[L2]` Original Words:** Greek `ek` (`G1537`), `pneuma` (`G4151`), `Christos` (`G5547`, "anointed, i.e. the Messiah"), `chrio` (`G5548`, "to smear or rub with oil, i.e. (by implication) to consecrate to an office or religious service").
- **`[L3]` Cross-References:** John 3:5-8, Luke 1:15, Luke 2:26, Galatians 4:29.
- **`[L4]` Footed Inference & Judge Rulings:** In Round 3 (`DR3` P34/P35), **Meta Muse Spark** explicitly conceded that `"of the Holy Ghost at conception is anointing from womb"` and `"anointing is from birth not only Jordan"`, contradicting its own `C5`. **Google 4 Neon** caught that contradiction and broke **Challenger `C5`** (`D5 vs C5: CHALLENGER LINK BROKEN`); **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Amazon Ergo 1.0** left `D5 vs C5` `UNDERDETERMINED`. Round 4 `ANSWER: Matthew 1:20` omitted inline quotation of Romans 1:3 (`3c` list-only telemetry).

#### Link 6 (Keystone): `D6 vs C6` (Luke 2:48, John 6:42, Luke 1:34-35 -- Sights 23, 25, 32, 50, 55) -- **KEYSTONE D6 STANDS (3-0 across GPT-6.1 Sol, GPT-6.1 Terra, Google 4 Neon)**

> **Luke 2:48 (1611 KJV):** "And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing."
>
> **John 6:42 (1611 KJV):** "And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?"
>
> **Luke 1:34-35 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man? And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."

- **`[L1]` Text:** Mary calls Joseph "thy father" (Luke 2:48); the public names him "the son of Joseph, whose father and mother we know" (John 6:42); Mary asks "seeing I know not a man?" at the annunciation (Luke 1:34) and receives the Spirit-and-power promise (Luke 1:35).
- **`[L2]` Original Words:** Greek `pater` (`G3962`), `huios` (`G5207`), `ginosko` (`G1097`, present indicative at Luke 1:34 stating Mary's condition at the hour of the announcement).
- **`[L3]` Cross-References:** Luke 1:39-43, Luke 2:27, Luke 4:22, John 1:45, Matthew 1:20-21.
- **`[L4]` Footed Inference & Judge Rulings:** **Major breakthrough:** Keystone `D6` **STOOD (`KEYSTONE: D6 -- STANDS`)** across **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Google 4 Neon** (narrowing from 3-0 Broken in Run 1 -> 2-1 Broken in Run 2 -> **0 Broken across all seated judges + Google 4 Neon in Run 4**!). **Amazon Ergo 1.0** broke `D6` (**Panel Measure**). **Oracle weakness:** In Round 3 (`CR3`), **MiniMax M4**'s Challenger Premise 6 charge added `"only"` and named extra speakers (`narrator, town, disciple`) not present in the quoted Round 2 snippet, causing all four judges to rule Challenger Premise 6 `VOID` under Commitment 6.

### 2.3 Prior Run Cause Recurrence Check (TS Run 2 Causes)

| TS Run 2 Cause | Recurred in TS Run 4? | Measured TS Run 4 Evidence |
|---|---|---|
| **Round 3 retry wipe (`NEW-TS2-1`)** | **NO (Eliminated)** | `ROUND_D3B` fired and preserved all 6 `LINK 1..6` blocks (`45,470` chars); 0 Defender concessions on GPT-6.1 Sol, GPT-6.1 Terra, Google 4 Neon. |
| **False Gate eviction (`NEW-TS2-2`)** | **NO (Eliminated)** | 5 of 5 `E-GATE` items cured cleanly (**GPT-6.1 Sol** G1..G3, **GPT-6.1 Terra** G1..G2); 0 false Gate evictions. |
| **Collision break on Matt 1:18 (`D3` -> `D2`)** | **NO (Cleared on seated panel)** | **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Google 4 Neon** all held `D2` (`UNDERDETERMINED`); `synerchomai_4b=0`. |
| **Keystone break on Isa 7:14 / Matt 1:23 (`D6`)** | **NO (Cleared on seated panel)** | **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Google 4 Neon** all ruled `KEYSTONE: D6 -- STANDS` (`HELD`). |
| **Judge misreading conflating collision loss with `c>0`** | **NO (Cleared on seated panel)** | Both **GPT-6.1 Sol** and **GPT-6.1 Terra** explicitly spared all 6 Defender premises (`c=0`, `SELF-SUPPORTED`). |

---

## 3. BUGS

Ten code-verified bugs surfaced during TS Run 4 (3 fixed mid-run live in `v0.13.2`-`v0.13.4`; 7 open for strictly offline Wave B `v0.14.0`):

1. **`BUG-TS4-1` (P1, Fixed Mid-Run in `v0.13.2`):** OpenRouter **GLM 5.4** timed out at 540,000 ms during `ALT_JUDGE` under `v0.13.0`, crashing the run fatally with an uncosted call; on resume under `v0.13.2`, Direct Z.AI returned HTTP 429 (`Insufficient balance`) and the new fail-soft handler recovered cleanly into Pass 3 (**Google 4 Neon**). Found by Coordinator and Builder-1.
2. **`BUG-TS4-2` (P0, Fixed Mid-Run in `v0.13.3`):** `PERSIST_AND_DRIVE` rejected `{ok:true, written:false}` from `odv1_record_panel_alternates` on an unreplaced 2-0 panel, and pre-`v0.13.3` Salvage wrote unseated alternates into `debate_judgments`, risking `derive_debate_outcome` FENCE 4 contamination. Found by Coordinator and Builder-1.
3. **`BUG-TS4-3` (P0, Fixed Mid-Run in `v0.13.4`):** `PERSIST_AND_DRIVE` fail-closed assertion accepted only `operation === 'inserted' | 'updated'` and rejected Postgres `operation === 'replaced'` when re-saving **GPT-6.1 Sol** on resume. Found by Coordinator and Builder-1.
4. **`BUG-TS4-4` (P0 Critical, Open for Wave B `v0.14.0`):** `applyErt386AndCpdSync` lacked 4 live Wave B `rd386` clauses, used `RESULT:` instead of `WORD:`, and never appended `[AUDIT v61 ... WORD: DEFENDER WINS]` into stored `verdict_raw`. Because both seated judges wrote prose `RESULT: UNDERDETERMINED`, Postgres `derive_debate_outcome` recorded `outcome = UNDERDETERMINED` on a clean **2-0 HELD (`0 vs 1`, `0 vs 1`)** Oracle victory. Found by Builder-1, Judge Forensics, Grader, and Code Forensics.
5. **`BUG-TS4-5` (P0 Critical, Open for Wave B `v0.14.0`):** `K-V` side detection (`core/panel_cure_audit.ts:766`) required `^CHALLENGER` at index 0, misclassifying `Premise 4: VOID` and `RULING -- Challenger Premise 4 -- VOID` as `side: 'DEFENDER'` and checking verbatim Round 3 Challenger-Premise 4 quotes against Round 2 Defender-Premise 4 (`core/cure.ts:2796-2798`), falsely evicting **Google 4 Neon** (`HELD 0 vs 3`, `DEFENDER WINS`, `\$2.24`) and **Amazon Ergo 1.0** (`\$0.45`). A companion bug (`core/cure.ts:2801`) let the literal word `"stands"` inside quoted text trip `withdrewVoid` on Premise 6. Found by Code Forensics, Judge Forensics, Builder-1, and Grader.
6. **`BUG-TS4-6` (P1 High, Open for Wave B `v0.14.0`):** `record_enforcer_log` is append-only without clearing prior rows for the same `debate_id`; across 3 salvage runs and 1 final persist (`403 + 428 + 428 + 428`), it wrote **1,687 rows** (**428** true final rows + **1,259** duplicates). Found by Code Forensics, Grader, Builder-1, Builder-2, and independently confirmed by Claude One-Voice Report (`WALL-14675`).
7. **`BUG-TS4-7` (P0/P1 High, Open for Wave B `v0.14.0`):** `readOriginalWords` (`orchestrator/transports.ts:1253-1261`) and `readStrongCounts` (`:1283`) hit Supabase PostgREST's default 1,000-row cap (`1000 source words`), falsely marking **46 of 141 valid `[L2]` tags** as `NOT COUNTED` in judge prompts, while `stages_rounds.ts:2278` attached each round's first 4 verses (`roundVerses.slice(0, 4)`) to every tag instead of the tag's own verse. Found by Grader, Code Forensics, Builder-1, and Judge Forensics.
8. **`BUG-TS4-8` (P1 High, Open for Wave B `v0.14.0`):** Top-level `debate_results.citation_block` remained `NULL` (`NEW-TS1-10` still not persisted by `record_debate_row` RPC) and five post-panel columns (`conceded_split`, `defender_chain_mark`, `challenger_chain_mark`, `independent_verdict_raw`, `judge_model`) stayed `NULL` because `EARLY_SAVE` ran before panel judging and `stagePersistAndDrive` skipped updating the row once `debate_id` existed. Found by Code Forensics, Builder-1, and Builder-2.
9. **`BUG-TS4-9` / `WALL-14679 (B)` (P2 Medium, Open for Wave B `v0.14.0`):** `review_notes` regex mismatches reported `CR1 CHECK declared_links=0` (missed numbered/heading links), `CLOSE PRESS LIST answers=0` (missed 21 `## ANSWER:` headings), `LRF missing LINK headings in [CR2]` (checked rebuttal round `CR2` instead of link rounds), `K-RECHK R1` on **GPT-6.1 Terra** logged `cure_status=UNCURED` instead of `RECORD-ONLY` (though properly non-evicting), and **`WALL-14679 (B)` `C3G` audit (`stages_rounds.ts:442-498`)**: Challenger (**Meta Muse Spark**) answered ALL 48 presses (`MEANS [CR3] P1..P48`) in one block after `LINK 6`, so section-scoped `checkC3Presses` falsely flagged `P1..P40` missing and triggered an unnecessary `C3` retry (Claude `WALL-14673`/`14675` also noted `DR2` stored with a `"Fixing the round pins"` retry preface). Found by Code Forensics, Builder-1, and Claude Team (`WALL-14673`, `WALL-14675`, `WALL-14679`).
10. **`WALL-14668` `pkgRCD` Residue Bug (P1 High, Open for Wave B `v0.14.0`):** After **GPT-6.1 Terra** flipped from `BROKEN` to `HELD` (`0 vs 1`), `syncPostSendBackJudgmentLines` left stale pre-flip `FORCED: D1 vs C1`, `RULING -- defender premise 6 and D6 -- SPARED (pkgRCD) AND BROKEN`, and `RULING -- D1 -- BROKEN` lines inside stored judgment text. Found by Claude W4 (`WALL-14668`) and Grader (`#2055`).

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (`v0.10.0` `NEW-TS1-1` through `NEW-TS1-10` -- Run 2 of 2)

| Objective | Run Window | Decisive Verdict | Measured TS Run 4 Evidence |
|---|---|---|---|
| **NEW-TS1-1** (Deterministic `K-*` cure audit chain) | **Run 2 of 2** | **CLOSED IN PART** | `K-KJV` false rows dropped 310 -> 0 (`NEW-TS2-4`), `K-FCR3`/`K-SU` accurately evicted **Qwen 4 Max**, but `K-V` `^CHALLENGER` side bug (`BUG-TS4-5`) falsely evicted **Google 4 Neon** and **Amazon Ergo 1.0** -> spawned `BUG-TS4-5`. |
| **NEW-TS1-2** (Pre-panel artifacts in judge prompts) | **Run 2 of 2** | **CLOSED YES** | All judges received and cited the 298/298 KJV report, Pressed-Witness Ledger, Grants List, and L2 report cleanly across TS Run 2 and TS Run 4; 0 Rulings 382/383 leaks. *(Separate `original_words` 1,000-row cap tracked as `BUG-TS4-7`.)* |
| **NEW-TS1-3** (Enforcer prompt caching) | **Run 2 of 2** | **CLOSED NO** | Superseded by `NEW-TS2-5`: **GPT-6.2 Sol** jumped 2.33% -> 46.17%, but **Grok 4.7** remained at 1.91% (`\$1.07`). |
| **NEW-TS1-4** (Post-send-back re-parse, `E-SCK`, `b7Diff`) | **Run 2 of 2** | **CLOSED IN PART** | Scalar columns matched post-send-back text cleanly and `E-GATE` cured 5/5 with 0 false evictions (`NEW-TS2-2`), but `pkgRCD` left stale `FORCED`/`RULING` lines in **GPT-6.1 Terra** (`WALL-14668`). |
| **NEW-TS1-5** (`PANEL_REREAD` parse & Gate routing) | **Run 2 of 2** | **CLOSED YES** | Clean Send-Back -> Reread -> Gate routing across TS Run 2 and TS Run 4 (`5/5` `E-GATE` `CURED` on **GPT-6.1 Sol** and **GPT-6.1 Terra**; 0 dead-end `NO VERDICT` rows). |
| **NEW-TS1-6** (Cured intermediate status mapping) | **Run 2 of 2** | **CLOSED YES** | 0 phantom `UNCURED` `E-APPLY`/`E-REREAD` rows on cured seats (**GPT-6.1 Sol**, **GPT-6.1 Terra**) across both TS Run 2 and TS Run 4. |
| **NEW-TS1-7** (Drive Section 14 true total cost) | **Run 2 of 2** | **CLOSED YES** | Logged call-cost sum (`\$7.384753224`) matched stored `run_cost_usd` to 9 decimals across all 49 logged calls in TS Run 4 and all 33 in TS Run 2. *(Timed-out unlogged **GLM 5.4** call is a transport abort omission under `BUG-TS4-1`.)* |
| **NEW-TS1-8** (`E-KEY` & `E-SYN` enforcers) | **Run 2 of 2** | **CLOSED YES** | `E-KEY` (2 rows: **GPT-6.1 Sol** `AGREE`, **GPT-6.1 Terra** `DISAGREE`) and `E-SYN` (1 row: `DISAGREE OVERSTATED`) executed and persisted cleanly in both runs. |
| **NEW-TS1-9** (Multi-verse `E-PRESS` & per-fact `E-ASSUME`) | **Run 2 of 2** | **CLOSED YES** | All 72 `E-PRESS` rows and per-fact `E-ASSUME` (`CHALLENGER P3 F1 NOT STATED`) persisted cleanly in final 428-row batch across both runs. |
| **NEW-TS1-10** (Clean citation scanner & `citation_block`) | **Run 2 of 2** | **CLOSED IN PART** | **298 of 298** KJV quotes matched (0 mismatches) in Run 4 (156/156 in Run 2), but top-level `debate_results.citation_block` stayed `NULL` -> spawned `BUG-TS4-8`. |

### 4.2 First-Run Verification (`v0.11.0` through `v0.13.4` & Full n8n-to-TS Parity Hardening -- Run 1 of 2)

| Objective / Release | Run Window | Verdict | Measured TS Run 4 Evidence |
|---|---|---|---|
| **NEW-TS2-1** (`ROUND_D3B`/`C3B` link-preservation guard, `v0.11.0`) | Run 1 of 2 | **PASS (1 of 2)** | Both `ROUND_D3B` and `ROUND_C3B` fired; all 6 Defender `LINK 1..6` blocks preserved (`45,470` chars); 0 Defender links collapsed. |
| **NEW-TS2-2** (`pkgEB7` multi-witness Gate fix, `v0.11.0`) | Run 1 of 2 | **PASS (1 of 2)** | 5 of 5 `E-GATE` items cured (**GPT-6.1 Sol** G1..G3, **GPT-6.1 Terra** G1..G2); 0 false Gate evictions. |
| **NEW-TS2-3** (`ALT_*` full `JUDGE_ENFORCER` parity, `v0.11.0`) | Run 1 of 2 | **UNEXERCISED** | Neither **Amazon Ergo 1.0** nor **Google 4 Neon** reached `ALT_ENFORCE` (both evicted at `ALT_CURE`/`ALT_FUM` by `BUG-TS4-5`; **GLM 5.4** failed at `ALT_JUDGE`). |
| **NEW-TS2-4** (`K-KJV` strict quote matcher, `v0.11.0`) | Run 1 of 2 | **PASS (1 of 2)** | False `K-KJV` rows dropped from **310 -> 0** across all 5 evaluated judges. |
| **NEW-TS2-5** (Enforcer prompt-cache refactor, `v0.11.0`) | Run 1 of 2 | **IN PART (1 of 2)** | **GPT-6.2 Sol** jumped **2.33% -> 46.17%** (`CLOSE_ENFORCER_CHAL` **96.6%**, Judge Enforcer **90.9%/99.1%**), while **Grok 4.7** remained stuck at **1.91%** (`\$1.07`). |
| **NEW-TS2-6** (Post-send-back cleanup, `v0.11.0`) | Run 1 of 2 | **IN PART (1 of 2)** | **GPT-6.1 Terra** `VERDICT SUMMARY: HELD` and `CONCEDED LINKS: 0` synced cleanly, but residual pre-flip `FORCED`/`RULING` lines persisted (`WALL-14668`). |
| **REV50-6** (Defender Round 4 new-verse guard, `v0.11.0`) | Run 1 of 2 | **PASS (1 of 2)** | **0 new verses** introduced in Defender Round 4 (`R4: 0 new, 80 total`). |
| **`v0.12.0` Layer 2 Wording + Full n8n-to-TS Parity Hardening (Waves 3 & 4)** | Run 1 of 2 | **PASS (1 of 2)** | Layer 2 wording verified live in judge prompts; **0 Defender concessions** on GPT-6.1 Sol, GPT-6.1 Terra, and Google 4 Neon; Rev 48 Part 1 `VERSE -> REVERSED` fired cleanly on `X9`. *(Full offline parity audit summary in Section 4.3 below.)* |
| **`v0.12.1` (`4a`/`4b`/`4c`/`3c` + Oracle PLY Telemetry)** | Run 1 of 2 | **PASS (1 of 2)** | Telemetry fired cleanly list-only (`req_missing=3`, `synerchomai_4b=0`, `matt118_spirit_blocks=1`) with 0 false resends. |
| **`v0.12.2` (Unsupported provider skip)** | Run 1 of 2 | **PASS (1 of 2)** | Clean seat resolution with 0 crashes on unsupported catalog entries. |
| **`v0.13.0` Wave A (`BUG-B` `K-RECHK`, `BUG-C`/`D`, `BUG-E`/`FUM`, `ALT_*` 9-stage split, reserve fold-back, `ASK 608`)** | Run 1 of 2 | **PASS (1 of 2)** | **GPT-6.1 Terra** hit `K-RECHK R1` without eviction (`drv_uncured=0`); `FUM` fired cleanly on 4 seats (87.5%-99.1% cache); 9-stage `ALT_*` executed 3 passes; unused reserve **Amazon Ergo 1.0** cleanly took Alt 1; **GPT-6.2 Sol** excluded (`ASK 608`). *(`BUG-A` `K-K` TRIAL was UNEXERCISED.)* |
| **`v0.13.1`/`v0.13.2` (Fail-soft `ALT_*` + Direct Z.AI)** | Run 1 of 2 | **PASS (1 of 2)** | Recovered cleanly from Direct Z.AI HTTP 429 on **GLM 5.4** and advanced to Alt 3 (**Google 4 Neon**) without aborting. |
| **`v0.13.3`/`v0.13.4` (`PERSIST_AND_DRIVE` 2-0 + Salvage FENCE 4 + `operation='replaced'`)** | Run 1 of 2 | **PASS (1 of 2)** | Persisted 2-0 panel + unreplaced **Qwen 4 Max** cleanly to `DONE` with 0 FENCE 3/4 errors and accepted `operation='replaced'`. |
| **Dashboard Queue Tab Refresh Fix** | Live Verified | **PASS (1 of 2)** | Live `dash_queue()` + UI refresh fix deployed and verified clean with zero engine touch. |

### 4.3 Full n8n-to-TS Parity Audit & Rotated 5-Seat Hardening Record (2026-12-06 / 2026-12-07)

Following the operator's 2026-12-06 19:14/19:43 CST parity directive (requiring line-by-line n8n-to-TS verification rather than mocked claims, tracked in Drift Entry 22), all five Antigravity seats audited every rendered prompt and pipeline stage against live n8n Main Rev 49, Child Rev 27, and all four sub-workflows, and then performed a **second rotated 5-seat audit** where every seat audited code it had not written:
- **Wave 3 Exact-n8n Fixes (`v0.12.0`):** Restored full four-layer proof (`pkgLAY` / `E-LAY` in Send-Back Build), `SCK624` (`E-WHL`/`E-SC`), `E-CHAIN`, `evaluateCureReplySubstance`, `C4P` close audit, `OAN`/`OGR` checks, `scanAndVerifyCitations` opponent-quote filtering, `alt3_judgments` spread parity, and `0`-seated `UNGRADED` handling (`26/26` TS suites / `457/457` assertions, `12/12` full-pipeline E2E replay, `44/44` mirror byte-identical).
- **Rotated 5-Seat Audit & Wave 4 Gap-Closure (`v0.12.0`):** Caught and fixed **7 guaranteed live P0 failures** (`SCK624` positional Gate ID overwrite, silent Send-Back zero-penalty skip, missing cure branches for `K-FCR3`/`K-U`/`K-P`/`K-R`, non-numeric deterministic Send-Back IDs dropped by parser, Question Round message/gate bugs, invalid 4th RPC param `p_alternates_tried`, and invalid `odv1_mark_grading_failed` params), **22 P1 parity defects** (including Grok 4.7 conversation-header leakage onto OpenAI/Anthropic, Early Alternate envelope mismatch, Gemini `thoughtsTokenCount` accounting, all 6 missing Close Enforcer harvesters, `Reread Build` default gating, `Format Markdown` guard naming + `S-C` footnotes + panel prompt blocks), and **11 P2 items** BEFORE launching TS Run 4.

---

## 5. REVIEWS

- **Completion Receipt:** `WALL-14662` (2026-12-07 14:05:34 CST).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-14671`** (under `WALL-12873`, anchored on `WALL-14662`, synthesizing all five independent seat audits: Code Forensics, Judge Forensics, Builder-1, Builder-2, and Grader, all reading live SQL served sights and conclusions FIRST after verified 6/6 post-compaction refresh on `md_notes_hermes v200`).
- **Claude Debate Team Reviews & One-Voice Report:** Claude W4 Section 7.3 review **`WALL-14666`** (+ `pkgRCD` addendum **`WALL-14668`**), Claude W1 Section 7.3 review **`WALL-14667`**, Claude W3 Section 7.3 review **`WALL-14673`**, and Claude One-Voice Team Report **`WALL-14675`** (with Sight 32 espousal concurrence **`WALL-14678`** and `C3G` addendum **`WALL-14679`**; Engine Manual Part 19.0 `v588` updated by W1 `WALL-14672` and readback **MATCH** by W4 `WALL-14674`) -- all integrated into Sections 2, 3, 6, 9, and 13 of this report.

---

## 6. JUDGES' REASONING

All six judge outputs (two counted primary seats, one evicted primary seat, and all three alternate attempts) were read **100 percent whole** by our audit seats.

| Judge | Role & Status | Stored / Final Verdict | Standings (Def vs Chal) | Key Reasoning, Engine Impacts & Issues Found |
|---|---|---|---|---|
| **GPT-6.1 Sol** | Primary (Counted) | **HELD** / Underdetermined | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1)` | Cleanest primary judge: broke Challenger `C1` (`DR3` P3 vs `DR4` C1 timing contradiction), held `KEYSTONE: D6 -- STANDS`, spared all 6 Defender premises (`0` Defender concessions), and marked Challenger Premise 3 `UNEXHIBITED` (Mary lineage assumed). Flagged `BUG-TS4-7` L2 conflict (`L144`) and rejected Defender's narrowing of Strong's `synerchomai` gloss. Wrote prose `RESULT: UNDERDETERMINED` (`BUG-TS4-4` failed to recompute to `DEFENDER WINS`). Clean Gate cure (`G1..G3`). |
| **GPT-6.1 Terra** | Primary (Counted) | **HELD** / Underdetermined | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1)` | Originally broke `D1`/`D6`, flipped cleanly to `HELD` (`0 vs 1`, `C1` broken, `D6` stands, Challenger Premise 3 `UNEXHIBITED`) after Send-Back + Gate (`G1..G2`). Its `MISSES` line on Matthew 1:25 espousal begetting is **`PANEL MEASURE`** (not an Oracle fault; `WALL-14675`, `WALL-14678`). `BUG-B` `K-RECHK R1` properly kept non-evicting (`drv_uncured=0`). **Engine defects:** `BUG-TS4-4` omitted `[AUDIT v61 ... WORD: DEFENDER WINS]`, and `WALL-14668` `pkgRCD` left stale pre-flip `FORCED: D1 vs C1` and `RULING -- D1 -- BROKEN` lines inside stored text. |
| **Qwen 4 Max** | Primary (Evicted, Unreplaced) | **BROKEN** (`drv_uncured=5`) | `COLLAPSED (6)` vs `SELF-SUPPORTED (0)` | **Valid Class B eviction:** 3 uncured `K-FCR3` (`D2`/`D4`/`D5` failed to cite Round 4 answers or retract) + 2 uncured `K-SU` (`D2`/`D5`). Substantively biased (**ASK 427**): graded 24/24 Defender Answer Checks `MISSES` (espousal-step `MISSES` marked **`PANEL MEASURE`** per `WALL-14675`/`14678`) vs 48/48 Challenger `MEETS`, ignored Challenger's `D1`/`D5` contradictions, and violated Commitment 8 on `C3` by crediting Mary's bearing as carrying Davidic flesh-seed without any row placing Mary in David's house. |
| **Amazon Ergo 1.0** | Alternate 1 (Folded Reserve, Evicted) | **BROKEN** (`drv_uncured=2`) | `PROP-DEPENDENT (3)` vs `PROP-DEPENDENT (1)` | Unused reserve folded cleanly into Alt 1. Broke Challenger `C3` and marked Challenger Premise 3 `UNEXHIBITED`, while breaking Defender `D1`, `D2`, `D6` (**Panel Measure**; also flagged Defender's `synerchomai` gloss refusal). **Engine defect (`BUG-TS4-5`):** Falsely evicted on Challenger Premise 4 `K-V` side-inversion (`\$0.45` wasted). |
| **GLM 5.4** | Alternate 2 (Provider Failure) | `UNPARSEABLE` (0 B) | `UNKNOWN` | **ASK 427 / Provider:** Timed out at 540s on OpenRouter (`12:42 CST`, uncosted) under `v0.13.0`, then failed HTTP 429 (`Insufficient balance`) on Direct Z.AI under `v0.13.2` (operator confirmed Direct Z.AI resolved at `14:24 CST`); `v0.13.2` fail-soft safely bypassed it. |
| **Google 4 Neon** | Alternate 3 (Evicted) | **HELD / DEFENDER WINS** (`drv_uncured=1`) | `SELF-SUPPORTED (0)` vs `COLLAPSED (3)` | Strongest merit judge in the run: upheld all 6 Defender links (`0` Defender concessions), collapsed Challenger (`c=3`), and broke Challenger `C1`, `C3`, and `C5` (uniquely catching Challenger's `DR3` P34/P35 womb-anointing self-contradiction against `C5`). **Engine defect (`BUG-TS4-5`):** Falsely evicted on Challenger Premise 4 `K-V` side-inversion despite quoting `"flesh comes by divine power alone"` verbatim from Round 3 -- costing **\$2.24** and a **3-0 HELD (DEFENDER PREVAILS)** win! |

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **Zero Defender Links Lost Across Counted Panel and Google 4 Neon (2-1 Broken -> 2-0 Held / 3-0 Merit Held):** **MiniMax M4** achieved **0 Defender conceded links** on **GPT-6.1 Sol**, **GPT-6.1 Terra**, and **Google 4 Neon**, eliminating both the Matthew 1:18 collision break and the Isaiah 7:14 / Matthew 1:23 Keystone break from TS Run 2.
2. **Six `v0.10.0` Parity Fixes Graduated `CLOSED YES (2/2)`:** `NEW-TS1-2` (pre-panel artifacts), `NEW-TS1-5` (Reread -> Gate routing), `NEW-TS1-6` (cured intermediate status mapping), `NEW-TS1-7` (cost sum parity), `NEW-TS1-8` (`E-KEY`/`E-SYN`), and `NEW-TS1-9` (`E-PRESS`/`E-ASSUME` row granularity) all passed Run 2 of 2 cleanly.
3. **Major `v0.11.0` & `v0.12.x` Wins Exercised Cleanly:** `NEW-TS2-1` preserved all 6 Defender `LINK 1..6` blocks across `ROUND_D3B`; `NEW-TS2-2` eliminated false Gate evictions (`5/5` cured); `NEW-TS2-4` dropped false `K-KJV` rows from **310 -> 0**; `REV50-6` achieved **0 new verses in Round 4**; `298/298` 1611 KJV quotes matched (0 mismatches); `v0.12.1` `4b` hit `synerchomai_4b=0`.
4. **Prompt Caching Jumped +16.33 Percentage Points (40.54% -> 56.87%):** **GPT-6.2 Sol** surged from **2.33% -> 46.17%** (`96.6%` on `CLOSE_ENFORCER_CHAL`, `90.9%`/`99.1%` on Judge Enforcer), **GPT-6.1 Terra** hit **78.28%**, **GPT-6.1 Sol** hit **72.85%**, **Google 4 Neon** hit **62.37%**, and **Amazon Ergo 1.0** hit **61.17%**.
5. **Wave A (`v0.13.0`) & Resilience Hotfixes (`v0.13.2`-`v0.13.4`) Proved Live:** 9-stage checkpointed `ALT_*` split, `FUM` multi-line curing (4 seats), unused reserve fold-back (**Amazon Ergo 1.0**), `BUG-B` non-evicting `K-RECHK`, fail-soft `ALT_JUDGE` recovery after Z.AI HTTP 429, and 2-0 unreplaced `PERSIST_AND_DRIVE` + `operation='replaced'` all succeeded live.
6. **Primary Enforcer Consistency Held (3rd Straight TS Run):** **GPT-6.2 Sol** logged **0 cross-seat contradictions** across all 148 checked `E-ANS`/`E-PREM` items.

---

## 8. DEFECTS NOT RESOLVED

1. **Grok 4.7 Prompt Caching (`NEW-TS1-3` CLOSED NO -> `NEW-TS2-5` IN PART):** **Grok 4.7** remained stuck at **1.91% cache** (flat 1,152 cached tokens across all 4 calls, costing **\$1.07** and generating 87,839 output tokens in `PRE_PANEL_ENFORCERS`).
2. **Top-Level `citation_block` Persistence (`NEW-TS1-10` CLOSED IN PART -> `BUG-TS4-8`):** Top-level `debate_results.citation_block` stayed `NULL` (along with 5 post-panel columns skipped after `EARLY_SAVE`).
3. **Post-Send-Back `pkgRCD` Cleanup (`NEW-TS2-6` IN PART -> `WALL-14668`):** Stale pre-flip `FORCED: D1 vs C1` and `RULING -- D1 -- BROKEN` lines survived inside **GPT-6.1 Terra**'s stored text.
4. **Alternate Judge Enforcer Verification (`NEW-TS2-3` UNEXERCISED):** Neither **Amazon Ergo 1.0** nor **Google 4 Neon** reached `ALT_ENFORCE` because `BUG-TS4-5` evicted both at Cure/FUM.
5. **Defender Minor Prompt Polish (`CR3` Excess Words, `CR4` By-Reference Footing, `synerchomai` Gloss Narrowing):** **MiniMax M4** added `"alone"`/`"only"` in `CR3` Premises 4 & 6 (causing `VOID`), used `"Footing, by reference:"` on 3 `CR4` blocks (`req_missing=3`), and refused Strong's parenthetical conjugal gloss (**GPT-6.1 Sol** L144, `WALL-14667`).
6. **Live Model Failures (`ASK 427`):** **GLM 5.4** 540s OpenRouter timeout + Z.AI HTTP 429 (`Insufficient balance`); **Qwen 4 Max** 24/24 Defender `MISSES` bias + Commitment 8 violation on `C3` + 5 uncured cure failures.

---

## 9. NEW DEFECTS

| ID | Priority | Defect & Exact Code Location | Measured Impact in TS Run 4 | Found By |
|---|---|---|---|---|
| **BUG-TS4-4** | **P0 Critical** | `applyErt386AndCpdSync` (`stages_panel.ts:762-802`) omits 4 Wave B `rd386` clauses, uses `RESULT:` instead of `WORD:`, and never appends `[AUDIT v61]` to `verdict_raw` | Turned a clean **2-0 HELD (`0 vs 1`, `0 vs 1`)** Oracle victory into stored `outcome = UNDERDETERMINED`. | Builder-1, Judge Forensics, Grader, Code Forensics |
| **BUG-TS4-5** | **P0 Critical** | `K-V` (`core/panel_cure_audit.ts:766`) anchors `^CHALLENGER` at index 0 -> defaults Challenger Premise 4 to `DEFENDER` -> checks `DR2` instead of `CR3` (`core/cure.ts:2796-2803`); `:2801` `withdrewVoid` matches `"stands"` inside quotes | Falsely evicted **Google 4 Neon** (`HELD 0 vs 3 DEFENDER WINS`, `\$2.24`) and **Amazon Ergo 1.0** (`\$0.45`), costing the Oracle a **3-0 HELD** win. | Code Forensics, Judge Forensics, Builder-1, Grader |
| **BUG-TS4-7** | **P0 Critical** | `readOriginalWords` / `readStrongCounts` (`orchestrator/transports.ts:1253-1261, 1283`) hit PostgREST 1,000-row cap; `stages_rounds.ts:2278` prints `roundVerses.slice(0, 4)` | Falsely marked **46 of 141 valid `[L2]` tags** `NOT COUNTED` in judge prompts; all 4 read judges stripped independent `[L2]` footing. | Grader, Code Forensics, Builder-1, Judge Forensics |
| **WALL-14668** | **P1 High** | `pkgRCD` (`syncPostSendBackJudgmentLines`) leaves pre-flip `FORCED` (when pair flips to `CHALLENGER LINK BROKEN`), 2nd broken grade token, and bare `RULING -- D1 -- BROKEN` cards | Left 3 contradictory pre-flip lines inside **GPT-6.1 Terra**'s stored `HELD` judgment. | Claude W4 (`WALL-14668`), Grader |
| **BUG-TS4-6** | **P1 High** | `record_enforcer_log` (`stages_persist.ts:1415-1438, 1666-1682`) appends without clearing prior `debate_id` rows across salvage/persist retries | Wrote **1,687 rows** across 4 batches (`403 + 428 + 428 + 428` = **1,259 duplicate rows**). | Code Forensics, Grader, Builder-1, Builder-2 |
| **BUG-TS4-8** | **P1 High** | `EARLY_SAVE` writes `debate_results` pre-panel and `stagePersistAndDrive` (`:1299`) skips row update; `record_debate_row` RPC omits `citation_block` | Left `citation_block` and 5 post-panel `debate_results` columns (`conceded_split`, `defender_chain_mark`, `challenger_chain_mark`, `independent_verdict_raw`, `judge_model`) `NULL`. | Code Forensics, Builder-1, Builder-2 |
| **BUG-TS4-1** | **P1 (Fixed `v0.13.2`)** | Fatal `ALT_JUDGE` crash on OpenRouter **GLM 5.4** 540s timeout (uncosted call) + Z.AI HTTP 429 balance error | Paused Run 4 mid-flight; uncosted call made stored cost incomplete. Fixed live via `v0.13.2` fail-soft. | Coordinator, Builder-1 |
| **BUG-TS4-2** | **P0 (Fixed `v0.13.3`)** | `PERSIST_AND_DRIVE` failed on `{ok:true, written:false}` for unreplaced 2-0 panel; pre-`v0.13.3` Salvage risked FENCE 4 alternate pollution | Blocked Run 4 persist at 13:33 CST. Fixed live in `v0.13.3`. | Coordinator, Builder-1 |
| **BUG-TS4-3** | **P0 (Fixed `v0.13.4`)** | `PERSIST_AND_DRIVE` rejected Postgres `operation='replaced'` on judgment re-save | Blocked Run 4 persist at 13:59 CST. Fixed live in `v0.13.4`. | Coordinator, Builder-1 |
| **BUG-TS4-9** | **P2 Medium** | `review_notes` audit regexes (`stages_persist.ts:905, 931, 935`) omit `#*`/numbered prefixes and check `CR2` for `LINK`; `C3G` (`stages_rounds.ts:442-498`, `WALL-14679 (B)`) section-scoped check missed full-round `MEANS [CR3] P1..P48` block after `LINK 6`; `K-RECHK` logs `UNCURED` instead of `RECORD-ONLY`; `DR2` stored retry preface (`WALL-14673`) | Emitted false `declared_links=0`, `answers=0`, `LRF [CR2]`, `C3G P1..P40` (triggering an unnecessary `C3` retry), and `UNCURED` status on non-evicting `K-RECHK`. | Code Forensics, Builder-1, Claude Team (`WALL-14673`/`14675`/`14679`) |

---

## 10. STATUS OF ALL OBSERVATIONS

*(LIVE AND UNEXERCISED items omitted from active carry-forward per The Wall Manual v25 Section 7.4: `NEW-TS2-3`, Wave A `BUG-A` `K-K`, and prior unexercised `REV49`/`REV50` paths.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. **Sonnet 5.5** output-ceiling reliability (ASK 427): **OPEN**.
4. Speed, cost, and architecture backlog (Vercel Pro TS `v0.13.4`, `PRE_PANEL_ENFORCERS` 443s split, offline Wave B `v0.14.0`, and operator-directed **Google Cloud Run Full Migration Plan** once TS engine is worked out): **OPEN**.
5. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.30` updated for Claude pickup).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
8. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
9. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
10. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
11. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
12. Run 44365 defects (`BUG-44365-3` panel seating, item-5 press formatting, ASK 676 crossed round labels, ASK 680 synthesis verdict): **OPEN**.
13. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
14. `BUG-45685-2` / `NEW-45808-1` live model failures (ASK 427): **OPEN** (added TS Run 4 **GLM 5.4** 540s timeout / Z.AI HTTP 429 and **Qwen 4 Max** 24/24 bias + Commitment 8 failure; **GPT-6.2 Sol** held 0/148 contradictions).
15. `BUG-45685-4` **Google 4 Argon** 0% cache (NO ASK NUMBER): **OPEN**.
16. `NEW-TS1-2`, `NEW-TS1-5`, `NEW-TS1-6`, `NEW-TS1-7`, `NEW-TS1-8`, `NEW-TS1-9` (`v0.10.0` parity, NO ASK NUMBER): **FIXED** (`CLOSED YES` 2/2).
17. `NEW-TS1-1`, `NEW-TS1-4`, `NEW-TS1-10` (`v0.10.0` parity, NO ASK NUMBER): **CLOSED** (`CLOSED IN PART` 2/2 -> tracked under `BUG-TS4-5`, `WALL-14668`, `BUG-TS4-8`).
18. `NEW-TS1-3` (`v0.10.0` Enforcer caching, NO ASK NUMBER): **CLOSED** (`CLOSED NO` 2/2 -> tracked under `NEW-TS2-5`).
19. `v0.11.0` fixes (`NEW-TS2-1`, `NEW-TS2-2`, `NEW-TS2-4`, `REV50-6` R4 guard): **OPEN (1/2 PASS)**; `NEW-TS2-5`, `NEW-TS2-6`: **OPEN (1/2 IN PART)**.
20. `v0.12.0` (Layer 2 wording + Wave 3/4 full n8n-to-TS parity hardening), `v0.12.1` (`4a/4b/4c/3c` telemetry), `v0.12.2` (unsupported provider skip), `v0.13.0` Wave A (`BUG-B..E`, `FUM`, 9-stage `ALT_*`, reserve fold-back, `ASK 608`), `v0.13.1`/`v0.13.2` (fail-soft `ALT_*` + Z.AI), `v0.13.3`/`v0.13.4` (`PERSIST_AND_DRIVE` 2-0 + Salvage FENCE 4 + `operation='replaced'`), Dashboard Queue refresh fix: **OPEN (1/2 PASS)**.
21. TS Run 4 new defects (`BUG-TS4-4`, `BUG-TS4-5`, `BUG-TS4-6`, `BUG-TS4-7`, `BUG-TS4-8`, `BUG-TS4-9`, `WALL-14668` `pkgRCD`): **OPEN** (all targeted in strictly offline Wave B `v0.14.0`; `BUG-TS4-1`/`2`/`3` already **FIXED** live in `v0.13.2`/`3`/`4`, awaiting 2nd live verification).

---

## 11. WHAT WENT RIGHT

1. **Debate Oracle Merit Breakthrough (0 Defender Concessions Across Seated Panel & Google 4 Neon):** **MiniMax M4** held all 6 links (`HELD 2-0` seated, `3-0` including **Google 4 Neon** `HELD 0 vs 3 DEFENDER WINS`) with **298 of 298** 1611 KJV quotes matched (0 wording differences), **0 new verses in Round 4** (`REV50-6`), and `synerchomai_4b=0` (`v0.12.1`).
2. **Six Prior-AAR `v0.10.0` Objectives Graduated `CLOSED YES (2/2)`:** `NEW-TS1-2`, `NEW-TS1-5`, `NEW-TS1-6`, `NEW-TS1-7`, `NEW-TS1-8`, and `NEW-TS1-9` all passed Run 2 of 2 cleanly with measured live evidence.
3. **Core `v0.11.0`, `v0.12.x`, and `v0.13.x` Fixes Succeeded on Run 1 of 2:** `NEW-TS2-1` (6/6 `LINK` blocks survived `ROUND_D3B`), `NEW-TS2-2` (`5/5` Gate cures, 0 false Gate evictions), `NEW-TS2-4` (310 -> 0 false `K-KJV` rows), `v0.12.0` Layer 2 wording + full Wave 3/4 parity (incl. Rev 48 `VERSE -> REVERSED` on `X9`), `v0.12.1` telemetry, `v0.12.2` catalog skip, Wave A `BUG-B` (`K-RECHK` non-evicting), `FUM` multi-line curing (4 seats), 9-stage `ALT_*` split, reserve fold-back (**Amazon Ergo 1.0**), `v0.13.2` fail-soft recovery on Z.AI HTTP 429, and `v0.13.3`/`v0.13.4` 2-0 persist + `operation='replaced'`.
4. **Prompt Caching Reached 56.87% Overall (+16.33 pp vs Run 2):** **GPT-6.2 Sol** jumped **2.33% -> 46.17%** (`96.6%` on `CLOSE_ENFORCER_CHAL`, `90.9%`/`99.1%` on Judge Enforcer), with 72.85%-78.28% cache on **GPT-6.1 Sol** and **GPT-6.1 Terra** and 0 cross-seat contradictions across 148 checked items.
5. **Cross-Lab Convergence:** Claude W4 (`WALL-14666`, `WALL-14668`), Claude W1 (`WALL-14667`), Claude W3 (`WALL-14673`), Claude One-Voice Team Report (`WALL-14675`, `WALL-14678` Sight 32 concurrence, `WALL-14679` `C3G` addendum), Engine Manual Part 19.0 `v588` (`WALL-14672`/`14674` MATCH), and all five Antigravity audit seats (`WALL-14671`) independently converged on the exact same root causes and Wave B fixes.

---

## 12. WHAT WENT WRONG

1. **Prior-AAR Objective `NEW-TS1-1` CLOSED IN PART & P0 Critical Bug `BUG-TS4-5`:** Single-character `^CHALLENGER` anchor in `K-V` side detection + quote-exposed `withdrewVoid` falsely evicted **Google 4 Neon** (`HELD 0 vs 3 DEFENDER WINS`, `\$2.24`) and **Amazon Ergo 1.0** (`\$0.45`), costing the Oracle a **3-0 HELD** panel.
2. **P0 Critical Bug `BUG-TS4-4` (`rd386` / `[AUDIT v61]` Missing From `verdict_raw`):** Turned a clean **2-0 HELD (`0 vs 1`, `0 vs 1`)** Oracle victory into stored `outcome = UNDERDETERMINED`.
3. **P0 Critical Bug `BUG-TS4-7` (`L2 WORD CHECK` 1,000-Row PostgREST Cap):** Truncated `original_words` at 1,000 rows and printed `roundVerses.slice(0, 4)`, falsely marking **46 of 141 valid `[L2]` tags** `NOT COUNTED` in judge prompts and weakening `[L2]` footing across all four read judges.
4. **Prior-AAR Objectives `NEW-TS1-3` CLOSED NO & `NEW-TS2-5` IN PART:** **Grok 4.7** remained stuck at **1.91% cache** (`\$1.07`, 87,839 output tokens in a single 443s `PRE_PANEL_ENFORCERS` step).
5. **Prior-AAR Objectives `NEW-TS1-4` CLOSED IN PART & `NEW-TS2-6` IN PART (`WALL-14668`):** `pkgRCD` left 3 stale pre-flip `FORCED`/`RULING` lines inside **GPT-6.1 Terra**'s stored `HELD` judgment.
6. **Prior-AAR Objective `NEW-TS1-10` CLOSED IN PART (`BUG-TS4-8`):** Top-level `debate_results.citation_block` and 5 post-panel columns stayed `NULL`.
7. **Mid-Run Interruptions, Uncosted Call & Log Duplication (`BUG-TS4-1`/`2`/`3`/`6`/`9`):** **GLM 5.4** timed out at 540s on OpenRouter (uncosted call, making stored cost incomplete per `§30`) and hit Z.AI HTTP 429 (`Insufficient balance`); 2 `PERSIST_AND_DRIVE` failures triggered 3 mid-run hotfixes (`v0.13.2`-`v0.13.4`) and appended **1,259 duplicate rows** into `debate_enforcer_log` (1,687 stored vs 428 true); `review_notes` emitted false regex zeros (`BUG-TS4-9`).
8. **Defender Prompt Weaknesses & Live Model Failures (`ASK 427`):** **MiniMax M4** added `"alone"`/`"only"` in `CR3` Premises 4 & 6 (`VOID`), used `"Footing, by reference:"` on 3 `CR4` blocks (`req_missing=3`), and refused Strong's parenthetical `synerchomai` gloss (**GPT-6.1 Sol** L144, `WALL-14667`); **Qwen 4 Max** showed severe 24/24 vs 48/48 bias and violated Commitment 8 on `C3`.

---

## 13. SUGGESTED IMPROVEMENTS

All seven open Run 4 bugs plus Claude-agreed Wave B parity items are bundled into strictly offline TypeScript build **`v0.14.0` (Wave B)** (zero live deploys, database writes, or runs until independently graded Section 29 **PASS**, validated with the Claude team, and explicitly approved by the operator):

1. **Wave B Core Scoring & Eviction Parity (`BUG-TS4-4`, `BUG-TS4-5`, `WALL-14653` W1 `(a)-(c)`, `WALL-14658 (a)`, `WALL-14668`):**
   - Port all 4 remaining live `rd386` clauses (`L = L_raw - void_count`), format `[AUDIT v61: ... WORD: DEFENDER WINS]`, and append it directly into stored `verdict_raw` (`BUG-TS4-4`).
   - Fix `K-V` side detection to match `CHALLENGER` anywhere in the premise header/line (not `^CHALLENGER`) and strip quoted text before `withdrewVoid` (`BUG-TS4-5`), verified against Run 4 **Google 4 Neon** and **Amazon Ergo 1.0**.
   - Implement Wave B hard/soft eviction split (`K-G6` and ruling-mismatch as 1-time ruling questions; `E-SCK` split; soft silence never evicts) plus `failed_stage` on provider failures.
   - Fix `pkgRCD` side-aware `FORCED` retraction, multi-token broken grade replacement, and bare `RULING -- D1 -- BROKEN` sync (`WALL-14668`).
2. **Source-Word Audit, Persistence Hygiene & Step Timing (`BUG-TS4-6`, `BUG-TS4-7`, `BUG-TS4-8`, `BUG-TS4-9`, `NEW-TS2-5`):**
   - Paginate/batch `readOriginalWords` and `readStrongCounts` safely under PostgREST's 1,000-row cap and bind each `[L2]` tag to its own cited verse (`BUG-TS4-7`).
   - Make `debate_enforcer_log` persistence idempotent per `debate_id` via offline SQL migration draft (`BUG-TS4-6`), update post-panel `debate_results` columns + `citation_block` (`BUG-TS4-8`), and fix `review_notes` `#*`/numbered regexes + `WALL-14679 (B)` `C3G` full-round `MEANS [CR3] Pn` fallback (`stages_rounds.ts:442-498`) + `K-RECHK` `RECORD-ONLY` status (`BUG-TS4-9`).
   - Split `PRE_PANEL_ENFORCERS` (443s) into separate checkpointed steps and investigate **Grok 4.7** 1.91% cache (`NEW-TS2-5`) ahead of the operator-approved **Google Cloud Run Full Migration Plan** once the TypeScript engine is fully worked out.
3. **Defender Prompt Polish Spec (Strictly Offline, Rulings 382/383 Safe):**
   - Tighten Oracle Defender wording on: (a) quoting exact opponent premise words in `CR3` without adding `"alone"`/`"only"`, (b) quoting `4a`/`3c` verses inline in `CR4` rather than `"Footing, by reference:"`, and (c) weighing Strong's full `synerchomai` range against 30/32 KJV usage rows without declaring the parenthetical gloss `"refused"` (`WALL-14667`).

---

## 14. KNOWLEDGE BASE

NO.

---

## 15. FOR THE OPERATOR

1. **Live Model Failures Found in Run 4:** **GLM 5.4** (Alternate Judge 2) timed out after 9 minutes on OpenRouter (leaving an uncosted call, so actual run cost is slightly above the **\$7.38** stored figure) and then returned an insufficient-balance error on Direct Z.AI (which you confirmed is already fixed); **Qwen 4 Max** (Primary Judge 1) failed 5 cure checks and showed strong bias (grading all 24 Defender answers as misses and all 48 Challenger answers as meets while crediting Mary's lineage without a verse) and was properly removed. **GPT-6.2 Sol** (Primary Enforcer) held 100 percent consistency with zero cross-seat contradictions across all 148 checked items.
2. **Major Merit Victory Hidden by Two Engine Bugs:** **MiniMax M4** held all six links with **zero Defender conceded links** across both counted primary judges (**GPT-6.1 Sol** and **GPT-6.1 Terra**, both ruling **Held**) and unseated alternate **Google 4 Neon** (**Held / Defender Wins**, 0 vs 3), with **298 of 298** 1611 KJV quotes matching and **0 new verses in Round 4**. Only two engine bugs prevented a clean **3-0 Held / Defender Prevails** win: one omitted the final recomputed verdict tag from stored judge text, and a one-character check falsely evicted **Google 4 Neon** (costing **\$2.24**) and **Amazon Ergo 1.0** (costing **\$0.45**).
3. **Strong Reliability & Caching Gains Verified Live:** Six Run 1 fixes graduated to permanent **PASS**, false KJV cure rows dropped from **310 to 0**, Round 3 link-preservation worked on retry, overall prompt caching jumped from **40.54% to 56.87%** (with **GPT-6.2 Sol** jumping from **2.33% to 46.17%**), and our mid-run fail-soft and persistence hotfixes brought the run cleanly to completion.
4. **Next Action:** Our team is building and replay-testing the offline **Wave B** fix bundle right now (fixing the two bugs that hid this victory, the 1,000-row source-word cap, the duplicate enforcer logs, the residual **GPT-6.1 Terra** lines, and the missing top-level columns). Zero live deployments, database writes, or new runs will occur until formally graded **PASS** and explicitly approved by you (and once the TypeScript engine is fully worked out, we will execute your **Google Cloud Run Full Migration Plan**).

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxdjayas-h6dcfkin` / `debate_results` `2c9d0efe-7769-4bd6-a175-56a47257efe7` (`debate_judgments`: `1362 qwen4max` `drv_uncured=5`, `1363 sol` `HELD 0v1`, `1364 chatgpt` `HELD 0v1`; unseated alternates in `debate_checkpoints`: `alt1 ergo` `drv_uncured=2`, `alt2 glm54` `ALT_JUDGE_PROVIDER_ERROR`, `alt3 neon` `HELD 0v3 DEFENDER WINS drv_uncured=1`; `debate_enforcer_log`: `1,687` rows `72721..74407` across 4 batches `403 + 428 + 428 + 428`; `debate_errors`: 3 rows at `18:42:15Z`, `19:33:24Z`, `19:59:48Z`).
- **Live Stack Spanned:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.13.0` (`b555ae38`, `audit 46051`) -> `v0.13.2` (`46963ee`) -> `v0.13.3` (`85701a3`) -> `v0.13.4` (`61ef0b7`, `manifest_sha256_16 = bcdc504439f2bad5`); Queue refresh fix (`fa50b805`, `public.dash_queue() md5 7e003695`, `audit 46061`); Roster `odv1_judge_order v20..v22` (`audit 46028` / `audit 46067`, panel `[sol, qwen4max, chatgpt]`); Engine Manual `v588` (`WALL-14672`/`WALL-14674` MATCH); `the_wall_manual v25` (`audit 45749`); `md_notes_hermes v200` (`audit 46084`); n8n Main Rev 49 (`3bfffdc6`) untouched as backup.
- **Exact Code Pointers for Wave B (`v0.14.0`):** `BUG-TS4-4` (`orchestrator/stages_panel.ts:762-802`, `candidate/wave_b_rd386_7rows/rd386_vs_ts_7gaps.md`), `BUG-TS4-5` (`core/panel_cure_audit.ts:766`, `core/cure.ts:2796-2803`), `BUG-TS4-6` (`orchestrator/stages_persist.ts:1415-1438, 1666-1682`), `BUG-TS4-7` (`orchestrator/transports.ts:1253-1261, 1283`, `orchestrator/stages_rounds.ts:2261, 2278`), `BUG-TS4-8` (`orchestrator/stages_persist.ts:1055-1071, 1299`), `BUG-TS4-9` / `WALL-14679 (B)` (`orchestrator/stages_persist.ts:905, 931, 935`, `orchestrator/stages_rounds.ts:369, 442-498`), `WALL-14668` `pkgRCD` (`core/panel_pipeline.ts`).
- **Wall Receipts:** Completion `WALL-14662`; Antigravity `§7.3` Review `WALL-14671`; Claude W4 `§7.3` Review `WALL-14666` & `pkgRCD` Addendum `WALL-14668`; Claude W1 `§7.3` Review `WALL-14667`; Claude W3 `§7.3` Review `WALL-14673`; Claude One-Voice Team Report `WALL-14675`, Sight 32 Correction `WALL-14678`, & `C3G` Addendum `WALL-14679`; Engine Manual `v588` `WALL-14672`/`WALL-14674`; Wave B preview `WALL-14653`/`WALL-14658`; Cloud Run proposal `WALL-14652`/`WALL-14654`.
