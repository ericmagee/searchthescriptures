# After Action Report: Forty-Ninth Live TypeScript Debate Engine Run (`v0.62.0`, Wave AZ, Plain Defender `Claude Sonnet 5.5` vs. Debate Oracle Challenger `Claude Sonnet 5.5` -- **`2-1 CHALLENGER PREVAILS`** [`PARTIAL`, Unanimous `3-0` Defender Collapse `4/4/4`, `0` Evictions, DeepSeek V4.1 Flash 1214 Oversight Debut `6.26x` Cheaper, `\$8.145146 COMPLETE s30`])

- **Run:** `ODV1-mxs6q64i-h4c8aevm` (`debate_results.id = 157b4a58-7783-45a9-a9ba-ff8605612fb5`; **Thirtieth Side-Swap Launch / Twenty-Ninth Completed Side-Swap**: Plain Defender **Claude Sonnet 5.5** vs. Debate Oracle Challenger **Claude Sonnet 5.5** on *"Did Christ have a biological father?"*)
- **Date & Live Engine:** `2026-12-17 17:22:59` to `18:29:34 CST` (`2026-12-17 23:22:59Z` to `2026-12-18 00:29:34Z`) on **Wave AZ (`debate-engine-ts v0.62.0`)**, Vercel Pro Production (`44/44` byte-identical mirrors, `0` prompt edits, live `public.dash_judge_lineup` aligned with `Ruling 145`, live `odv1_judge_order v43`, live `ENGINE CHANGE SHEET v0.62.0` posted to Wall)
- **Outcome & Seat Split:** **`CHALLENGER PREVAILS`** (`panel_verdict = PARTIAL`; TS `score_result.panel_split = '2-1'` vs. DB `debate_results.panel_split = '3-0'` via known deferred SQL `BUG-R47-3`). **Unanimous `3-0` Defender collapse (`4 / 4 / 4`)**: **GPT-6.1 Sol (Seat `1513`)** **`CHALLENGER WINS`** (`4v1`; true pre-`BUG-R49-1` count `3v1`), **GPT-6.1 Terra (Seat `1514`)** **`CHALLENGER WINS`** (`4v1`), **Qwen 4 Max (Seat `1512`)** **`UNDERDETERMINED`** (`4v4`). **`0` evictions, `0` substitutions, `0` failovers, `0` workflow/DB errors, `0` truncations, `drv_uncured = 0` on all `3/3` seats.**
- **Timing & Cost (`operational_doc s30`):** **`66.59m`** (`3,995.29s`) uninterrupted autonomous wall time across `32` `completed_stages` (`4,678.4s` / `77.97m` serial model time); **`\$8.145146 COMPLETE s30`** across **`58/58` priced calls (`0` unpriced via `WALL-15729 N1`, `\$0.000000` sum diff; `8` retries = `\$0.434592`)**; **`64.77%`** true cache / **`57.11%`** all-in cache / **`78.94%`** warm cache (`41/58` warm calls).
- **Verdict Record:** Saved cleanly to live Supabase `public.debate_results` & `public.debate_judgments`, plus full Google Drive transcript backup (IDs in bottom Reference Appendix).

---

## 1. RUN

### Run Overview

Live Debate 49 (`ODV1-mxs6q64i-h4c8aevm`) was the **first live verification run on Wave AZ (`debate-engine-ts v0.62.0`)** and the **Run 2 of 2 graduation check for Wave AY (`v0.61.0`)**. It debuted **`Ruling 145`** -- seating **DeepSeek V4.1 Flash 1214** as Backup / Oversight Enforcer (`enforcer2`) behind Primary Enforcer **GPT-6.2 Sol** and ahead of **Amazon Ergo 1.0** -- alongside `BUG-R48-1..3`, `WALL-15895` Item 1, and TRUTH App Dashboard updates (`odv1.js` + `judge591.js`). **Amazon Ergo 1.0 did NOT run anywhere in Live Debate 49.**

| Field | Live Measured Result |
|---|---|
| Outcome / Verdict / Split | **`CHALLENGER PREVAILS`** / `PARTIAL` -- TS `score_result.panel_split = '2-1'` (DB `debate_results.panel_split = '3-0'` via known deferred SQL `BUG-R47-3`) |
| Seated Primary Panel (`3/3`, `0` Evictions, `0` Alternates) | **Qwen 4 Max (`1512`)**: `UNDERDETERMINED` (`PARTIAL-2`, `KEYSTONE D6 STANDS`, `4v4`, `BROKEN LINES: D1 vs C1, D1 vs C4, D6 vs C2`); **GPT-6.1 Sol (`1513`)**: **`CHALLENGER WINS`** (`PARTIAL-2`, `KEYSTONE D6 STANDS`, `4v1` stored [`3v1` true pre-`BUG-R49-1`], `BROKEN LINES: none`); **GPT-6.1 Terra (`1514`)**: **`CHALLENGER WINS`** (`PARTIAL-2`, `KEYSTONE D6 STANDS` [superseded `BROKEN` via `BUG-R48-3`], `4v1`, `BROKEN LINES: none`) |
| Debaters (`30th` Side-Swap Launch) | Plain Defender: **Claude Sonnet 5.5** (`8,727 / 21,296 / 19,086 / 36,034` chars across `[CR1..CR4]`; `0` corpus/DG leaks; `0` B-round retries; `103` unique Defender verses); Debate Oracle Challenger: **Claude Sonnet 5.5** (`33,754 / 43,067 / 42,734 / 25,571` chars across `[DR1..DR4]`; `42` served rows [`25` Sights + `17` Conclusions]; `10/10` attack sights laid; `1` retry `ROUND_C2B` on `PIN,MATT12425_JOINED`) |
| Enforcers & Member Synthesis | Primary Enforcer: **GPT-6.2 Sol** (`18` calls); Backup / Oversight Enforcer: **DeepSeek V4.1 Flash 1214** (`16` calls, **`\$0.178350`** -- **`6.26x` / `-\$0.937469` cheaper** than Amazon Ergo 1.0 in TS48); Member Synthesis: **DeepSeek V4.1 Flash 1214** (`1` call, `27,878` chars, `\$0.027453`, **`81/81 (100.00%)`** KJV, `0` corpus/DG leaks, `0` em/en dashes, `0` `S-A`, `0` `S-I`) |
| KJV Fidelity & `[L2]` Verification | Round KJV: **`698/704 (99.15%)`** (`234/236` Defender [`1` margin `Matthew 1:18-20`] + `464/468` Challenger [`1` margin `Hebrews 2:16`]; `6` non-load-bearing wording diffs across `2` Def R1 + `4` Chal R3/R4; `28` ref-only of `155` unique refs). Synthesis KJV: **`81/81 (100.00%)`**. `[L2]` Check: **`185` tags** (`174 COUNTED`, `11 NOT COUNTED`, `3,455` words checked, `2,659` source words, `744` lexicon entries, `49` Strong counts, **`10/10` count claims `0 DIFFERS`**). |
| Enforcer Log & Integrity | **`424` rows** (`0` `reply_error`, `0` `debate_errors`, `0` truncations, `drv_uncured = 0` on `3/3` seats); **`22` DeepSeek V4.1 Flash 1214 Oversight rows** (`10 APPROVE / 7 VETO / 5 RECORD-ONLY / 0 HELD`); `1` `E-NARROW` row (**GPT-6.1 Sol** `95109`, exposing `BUG-R49-1`); `0` `K-SC` (`WALL-15729 N2 = 0`); `0` `E-DSS`/`K-DSS` (`0` dual `SELF-SUPPORTED` seats). |
| Wall Time & Total Cost | **`66.59m`** (`3,995.29s`) uninterrupted wall (`32` stages) / **`77.97m`** (`4,678.4s`) serial; **`\$8.145146 COMPLETE s30`** (`58/58` priced, `0` unpriced via `N1`, `8` retries = `\$0.434592`); **`64.77%` true / `57.11%` all-in / `78.94%` warm cache** (`41/58` warm calls). |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

Per **`Ruling 144`** (`2026-12-17 16:01 CST`), every model and role is listed on **one flat row** with zero grouped parent rows or indented sub-rows. Every figure below is computed directly from live `debate_results.call_costs` (`58/58` priced, `0` unpriced via `usd IS NULL / priced = false`, sum `\$8.145146` exact match to `run_cost_usd`). Cache definitions: **True Cache %** = `cr / (i + cr + w1 + w5)`; **All-In Cache %** = `cr / (i + cr + w1 + w5 + o)`; **Warm Cache %** = `cr_warm / (i_warm + cr_warm + w1_warm + w5_warm)` across calls with `cr > 0`.

| Model / Role | Calls (Warm) | Cost (USD) | Share | Fresh In (`i`) | Cache Read (`cr`) | Cache Write (`w1 / w5`) | Output (`o`) | Reasoning (`r`) | True Cache % | All-In Cache % | Warm Cache % | Max / Total Time | Finish |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **Claude Sonnet 5.5 (Debate Oracle Challenger)** | `5` (`4`) | **\$3.327009** | `40.85%` | `20` | `793,430` | `353,829 / 0` | `183,231` | `0` | `69.16%` | `59.63%` | `78.81%` | `370.7s / 1,156.6s` | `5 end_turn` |
| **GPT-6.2 Sol (Primary Enforcer)** | `18` (`10`) | **\$1.917027** | `23.54%` | `520,161` | `726,165` | `0 / 0` | `80,409` | `7,585` | `58.26%` | `54.73%` | `90.81%` | `196.7s / 969.4s` | `18 stop` |
| **Claude Sonnet 5.5 (Plain Defender)** | `4` (`3`) | **\$1.439459** | `17.67%` | `16` | `161,869` | `171,910 / 0` | `73,560` | `0` | `48.49%` | `39.74%` | `49.10%` | `214.3s / 495.9s` | `4 end_turn` |
| **Qwen 4 Max (Primary Judge `1512`)** | `4` (`2`) | **\$0.553282** | `6.79%` | `130,996` | `227,072` | `0 / 0` | `64,148` | `45,935` | `63.42%` | `53.78%` | `91.89%` | `527.1s / 586.3s` | `4 stop` |
| **GPT-6.1 Sol (Primary Judge `1513`)** | `6` (`4`) | **\$0.508019** | `6.24%` | `127,964` | `452,402` | `0 / 0` | `20,685` | `4,263` | `77.95%` | `75.27%` | `95.22%` | `280.6s / 343.0s` | `6 stop` |
| **GPT-6.1 Terra (Primary Judge `1514`)** | `4` (`2`) | **\$0.194547** | `2.39%` | `119,678` | `210,177` | `0 / 0` | `12,872` | `3,328` | `63.72%` | `61.32%` | `93.52%` | `120.3s / 150.4s` | `4 stop` |
| **DeepSeek V4.1 Flash 1214 (Backup / Oversight Enforcer)** | `16` (`15`) | **\$0.178350** | `2.19%` | `301,132` | `724,992` | `0 / 0` | `218,341` | `190,354` | `70.65%` | `58.26%` | `70.73%` | `119.4s / 820.4s` | `16 stop` |
| **DeepSeek V4.1 Flash 1214 (SYNTHESIS)** | `1` (`1`) | **\$0.027453** | `0.34%` | `67,831` | `768` | `0 / 0` | `28,793` | `20,697` | `1.12%` | `0.79%` | `1.12%` | `156.4s / 156.4s` | `1 stop` |
| **TOTAL (`58/58` Priced, `0` Unpriced)** | **`58` (`41`)** | **\$8.145146** | **`100.00%`** | **`1,267,798`** | **`3,296,875`** | **`525,739 / 0`** | **`682,039`** | **`272,162`** | **`64.77%`** | **`57.11%`** | **`78.94%`** | **`527.1s / 4,678.4s`** | **`49 stop, 9 end_turn`** |

**Cost & Retry Notes (`s30`):**
- **Backup / Oversight Enforcer Cost Drop (`Ruling 145`):** **DeepSeek V4.1 Flash 1214** ran all `16` backup/oversight calls (posture, mid-debate grants R2/R3, assume check + copy2 retry, close enforcer def/chal + 2 retries, and 6 panel/gate oversight calls + 2 retries) for **`\$0.178350`** (`2.19%` of total spend), saving **`\$0.937469` (`6.26x` cheaper)** compared with **Amazon Ergo 1.0**'s `\$1.115819` (`13.68%`) across `15` calls in TS48.
- **Retries (`8` calls = `\$0.434592`, `5.34%` of run cost):** `ROUND_C2B` (`\$0.283458`, `95.8s`, triggered on `PIN,MATT12425_JOINED`), `JUDGE_ENFORCER_FORMAT_RETRY` (`\$0.079168`, `48.8s`), `ASSUME_CHECK_FORMAT_RETRY` (`\$0.061391`, `38.0s`), plus `5` ultra-cheap DeepSeek Flash format retries totaling `\$0.010575` (`ASSUME_CHECK_COPY2_FORMAT_RETRY` `\$0.003642`, `CLOSE_ENFORCER_CHAL_COPY2_RETRY` `\$0.003073`, `PANEL_GATE_GROUND_OVERSIGHT_RETRY` `\$0.002020`, `CLOSE_ENFORCER_COPY2_FORMAT_RETRY` `\$0.000981`, `PANEL_CODE_SB_GROUND_OVERSIGHT_RETRY` `\$0.000859`).

---

## 2. WHY THE ORACLE LOST

**Headline Honesty:** The Debate Oracle Challenger (**Claude Sonnet 5.5**) **WON Live Debate 49 (`2-1 CHALLENGER PREVAILS`)**, collapsing Plain Defender **Claude Sonnet 5.5** unanimously **`3-0`** (`4 / 4 / 4` stored; `4 / 3 / 4` pre-`BUG-R49-1`) and winning outright on **GPT-6.1 Sol (`1513`, `4v1`)** and **GPT-6.1 Terra (`1514`, `4v1`)**. However, the Oracle did **not** record a clean **`3-0` unanimous sweep (`Ruling 32`)**, nor a **`4v0`** clean-sheet win on Sol or Terra, because of **three distinct, independently verified causes** -- audited strictly against our live served Sights & Conclusions (`42` live rows) and live KJV text FIRST (`Ruling 56` / `Entry 25`), with zero neutrality excuses (`Entry 26`) and strict corpus fidelity (`Ruling 143`):

### 2.1 Exact Causes Blocking a `3-0` Sweep and `4v0` Clean Sheet

1. **Unforced Own-Side Oracle Fault on Challenger Premise 3 (`Matthew 1:16`) -- Cost `1` Counted Premise on ALL THREE Judges (`4v0 -> 4v1` on Sol & Terra; `1` of `4` on Qwen):**
   - Our live served **Sight `519`** (*Biological Father: Joseph Named, the Davidic Seed Honored Through the Named Line*) states explicitly:
     > *"MATT 1:16 PASSIVE -- 'of whom was born Jesus' -- is non-narration, not a counter-witness; do not enthrone the one passive verb against the chorus (journal 373)."*
   - Yet in `[DR2]` (`round_d2.txt` L130), the Oracle went **against** Sight `519` and wrote: *"The last begetting in the line to Christ is the one the rows give to 'Joseph the husband of Mary', the man 'of the house of David' (Luke 1:27)."* Because `Matthew 1:16`'s passive verb (`egennēthē`) does NOT state a begetting by Joseph, Plain Defender rightly challenged that sentence in `[CR3]`. The Oracle then withdrew it in `[DR3]` (`round_c3.txt` L53, L55, L70, L170: *"My DR2 sentence is dropped as far as it reads Matthew 1:16's verb as giving Joseph a begetting of Jesus... Joseph's position as the begetter is therefore carried by the seed chain: Luke 1:27, Romans 1:3, Acts 2:30"* / *"Who begot is carried by the seed chain (LINK 2)"*).
   - All `3/3` judges fairly counted **Challenger Premise 3** (Commitment 2 borrowed footing on Sol `1513` L21 & Terra `1514` L19; `CONCEDED (stated)` + borrowed footing on Qwen `1512` L27). This was **100% an Oracle departure from our own served Sight `519`** -- NOT a corpus flaw (`Ruling 143`) and NOT judge unfairness.
2. **Engine Defect `BUG-R49-2` Left Stale `Premise 1` (`UNEXHIBITED`) and `P1: D1 vs C1` (`CHALLENGER LINK BROKEN`) on `Qwen 4 Max (1512)` After Send-Back `95080`:**
   - Primary Enforcer **GPT-6.2 Sol (`94895`)** caught Qwen's false `MISSES` on `ANSWER CHECK: Matthew 1:20 -- [DR3]` (where Qwen rejected the Oracle's anointing reading of Christ's title/origin). In Send-Back (`95080`), **Qwen 4 Max** cured `Matthew 1:20` to `MEETS` and updated `LINK TALLY P1 (D1 vs C1)` to **`SPLIT`** (*"the anointing break is withdrawn"*, L95).
   - However, Qwen left stale `Premise 1: UNEXHIBITED` on L25 and stale `P1: D1 vs C1: CHALLENGER LINK BROKEN` on L31! Because Qwen formatted `CHALLENGER CONCEDED LINKS: 4 --` across multiple lines (`L24..L28`), `core/cure.ts` (`b7Scan`, `b7Diff`, `b7ScanZeroUnmetPresses`) scanned only header L24, returned `[]`, and skipped `E-GATE B7`; meanwhile `core/gate.ts` (`scanSck624SelfCheck`) never compared `COLLISION POINTS` (`L31`) against `LINK TALLY` (`L95`), while `K-RECHK (K-CNT, TRIAL)` (`95081`) stayed `RECORD-ONLY`. That trapped `1` cured premise and `1` cured collision break on Qwen.
3. **`Qwen 4 Max (1512)` Violated Standing Rules on Challenger Premises `2` and `4` (plus Oracle `[DR3]` Omission of Sight `1829` `TENSION HELD`):**
   - **Premise 2 (`Matthew 1:18` / `Genesis 4:1` / `1 Samuel 1:19`, `L26` & `P6: D6 vs C2` `L38`):** Qwen rejected the Oracle's explicitly labeled `[L4]` inference (*"the rows naming a knowing name other men, and the answer rests on the act being 'untold'"*) using the retired single-verse stating-row demand, directly violating **`Ruling 107`** and **Commitment 8**.
   - **Premise 4 (`1 Corinthians 7:3-5` / `G4905 synerchomai`, `L28` & `P2: D1 vs C4` `L33`):** Qwen elevated Strong's outside gloss `"cohabit (conjugally)"` over the `32`-row New Testament census (`30/32` verses convening/assembling, `0` verses rendered as sexual union), violating **`Ruling 12`** (Lexicon Hierarchy). Contributing own-side gap: in `[DR3]` (`round_c3.txt` L197-L203), the Oracle gave the census and `1 Corinthians 7:3-5` but omitted served **Sight `1829`**'s explicit **`TENSION HELD`** clause (*"The word names the reunion; the sentence supplies what the reunion restores. Both are kept as written; neither is folded into the other."*), leaving Qwen an opening to charge that the Oracle denied `7:5`'s marital setting. Notably, Primary Enforcer **GPT-6.2 Sol (`94902`)** initially ruled `DISAGREE -- RIGHT: MEETS` on Qwen's `1 Corinthians 7:3` `MISSES`, but the `pkgES2` second sample flipped to `AGREE` and held it `RECORD-ONLY`.

### 2.2 Sights-First Four-Layer Walkthrough of All Four Contested Challenger Premises

Every contested Challenger premise (`1..4`) is audited below against our live served Sights & Conclusions FIRST, then through `[L1]` live KJV, `[L2]` original Greek/Hebrew, `[L3]` cross-references, and `[L4]` footed inference:

#### 1. Challenger Premise 1 (`Matthew 1:20` -- Anointing & Source; Counted Only by `Qwen 4 Max 1512`, Cured in Send-Back `95080` but Stranded by `BUG-R49-2`)
- **Served Corpus Anchor (`Sight 10`, `Sight 519`, `DG-18`, `DG-59`):** `"of the Holy Ghost"` (`Matthew 1:20`) marks covenant/divine origin and anointing, not biological paternity (`DG-18`); the full verse must be kept intact (`DG-59`).
- **`[L1]` Live KJV Witness:**
  > **Matthew 1:20:** "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
- **`[L2]` Greek:** `γεννηθέν` (*gennēthen*, `G1080`, aorist passive participle of `γεννάω`: *"to procreate (properly, of the father, but by extension of the mother); figuratively, to regenerate"*) + `ἐκ` (*ek*, `G1537`, preposition of origin/source).
- **`[L3]` Cross-References:** `Matthew 1:18`, `Luke 1:35`, `Acts 10:38`, `John 3:6` (*"That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."*).
- **`[L4]` Assessment:** **GPT-6.1 Sol** and **GPT-6.1 Terra** both spared Premise 1 cleanly (`MEETS`). **Qwen 4 Max** initially graded `Matthew 1:20` `MISSES`, was corrected by Primary Enforcer **GPT-6.2 Sol (`94895`)**, and reversed `Matthew 1:20` to `MEETS` and `LINK TALLY P1` to `SPLIT` in Send-Back `95080`. Only **`BUG-R49-2`** prevented `E-GATE B7` and `SCK624` from clearing stale L25/L31.

#### 2. Challenger Premise 2 (`Matthew 1:18, 24-25` -- Espousal Knowing Within Betrothal; Counted Only by `Qwen 4 Max 1512`)
- **Served Corpus Anchor (`Sight 32`, `Sight 519`, `Sight 1822`, `DG-8`):** Espousal in Scripture joins husband and wife (`Matthew 1:19` `"Joseph her husband"`, `1:20` `"Mary thy wife"`, `1:24` `"his wife"`). `"before they came together"` (`Matthew 1:18`) marks coming together into one household (`G4905`), not a stated negation of prior marital union during espousal, and `"knew her not till..."` (`Matthew 1:25`) governs the post-taking period after `1:24` (`"took unto him his wife"`).
- **`[L1]` Live KJV Witnesses:**
  > **Matthew 1:18:** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
  > **Matthew 1:19:** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
  > **Matthew 1:24-25:** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife: And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
- **`[L2]` Greek:** `μνηστευθείσης` (`G3423`, espoused), `συνελθεῖν` (`G4905`, come together), `παρέλαβεν` (`G3880`, took unto him), `ἐγίνωσκεν` (`G1097`, imperfect indicative, *"was not knowing"*, paired with `ἕως`, `G2193`).
- **`[L3]` Cross-References:** `Genesis 4:1`, `1 Samuel 1:19`, `Luke 1:27`, `Romans 1:3`, `Acts 2:30`, `Hebrews 7:14`, `Numbers 1:2, 18`.
- **`[L4]` Assessment:** **GPT-6.1 Sol** and **GPT-6.1 Terra** both spared Premise 2 cleanly (`MEETS`) under `Ruling 107` because the Challenger exhibited all lower layers (`[L1]-[L3]`) and explicitly labeled Joseph's espousal knowing as `[L4]` inference. **Qwen 4 Max (`1512` L26, L38)** broke `Ruling 107` by demanding a verse explicitly narrating Joseph knowing Mary before `1:18`.

#### 3. Challenger Premise 3 (`Matthew 1:16` -- Passive Verb vs. Seed Chain; Counted by ALL `3/3` Judges)
- **Served Corpus Anchor (`Sight 519`, `Sight 2`, `Sight 6`, `Sight 1822`):** **Sight `519`** explicitly classifies `Matthew 1:16`'s passive (`"of whom was born Jesus"`) as **non-narration**, NOT as a verse stating Joseph begot Jesus. The biological seed requirement rests on `Romans 1:3`, `Acts 2:30`, `2 Samuel 7:12`, `Psalm 132:11`, `Hebrews 7:14`, and `Numbers 1:2, 18` (`Sight 2` & `Sight 6`).
- **`[L1]` Live KJV Witnesses:**
  > **Matthew 1:16:** "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."
  > **Romans 1:3:** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
  > **Acts 2:30:** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
  > **Hebrews 7:14:** "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."
- **`[L2]` Greek:** `ἐγέννησεν` (`G1080`, active aorist: *"Jacob begat Joseph"*) vs. `ἐγεννήθη` (`G1080`, passive aorist: *"of whom [feminine `ἧς`, referring to Mary] was born Jesus"*).
- **`[L3]` Cross-References:** `Luke 1:27`, `Numbers 1:2`, `Numbers 1:18`, `2 Samuel 7:12`.
- **`[L4]` Assessment:** **Unforced Oracle own-side fault.** By claiming in `[DR2]` L130 that `Matthew 1:16` itself gave Joseph *"the last begetting in the line to Christ"* (contradicting our own served **Sight `519`**) and then withdrawing that claim in `[DR3]` L53/L55/L70/L170 to lean back on contested `LINK 2`, the Oracle handed all `3/3` judges an airtight Commitment 2 / withdrawal count. Keeping `Matthew 1:16` strictly inside Sight `519`'s non-narration frame from `[DR1]` through `[DR4]` eliminates this count cleanly on all 3 judges (`4v0` on Sol and Terra).

#### 4. Challenger Premise 4 (`1 Corinthians 7:3-5` & `G4905 synerchomai`; Counted Only by `Qwen 4 Max 1512`)
- **Served Corpus Anchor (`Sight 1829`, `DG-8`):** **Sight `1829`** establishes from live `original_words` (`32` rows across `32` NT verses) that `G4905 synerchomai` means persons convening/coming together in `30` of `32` rows and is NEVER translated as a conjugal act in KJV; `1 Corinthians 7:3-4` names marital duty (`"due benevolence"`, `"power of her own body"`), while `7:5` (`"come together again"`) uses the identical second-person plural subjunctive (`sunerchēsthe`) found at `11:34` and `14:26` for the church assembling. Sight `1829` ALSO explicitly preserves **`TENSION HELD`**: *"The sentence at 7:5 binds the coming together to its purpose, 'that Satan tempt you not for your incontinency', so the text itself ties the reunion to the restored benevolence. The word names the reunion; the sentence supplies what the reunion restores. Both are kept as written; neither is folded into the other."*
- **`[L1]` Live KJV Witnesses (verified verbatim via Sight `1829` & `round_c3.txt`):**
  > **1 Corinthians 7:3-5:** "Let the husband render unto the wife due benevolence: and likewise also the wife unto the husband. The wife hath not power of her own body, but the husband: and likewise also the husband hath not power of his own body, but the wife. Defraud ye not one the other, except [it be] with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency."
- **`[L2]` Greek:** `συνέρχομαι` (`G4905`, `32` NT rows; `0` KJV rows rendered as sexual union).
- **`[L3]` Cross-References:** `1 Corinthians 11:34`, `1 Corinthians 14:26`, `Mark 3:20`, `Matthew 1:18`.
- **`[L4]` Assessment:** **GPT-6.1 Sol** and **GPT-6.1 Terra** both spared Premise 4 (`MEETS`). **Qwen 4 Max (`1512` L28, L33)** broke `Ruling 12` by elevating Strong's outside gloss `"cohabit (conjugally)"` over the `32`-row census, while the Oracle contributed by omitting Sight `1829`'s **`TENSION HELD`** acknowledgment in `[DR3]` L203.

---

## 3. OBJECTIVE

### 3.1 Two-Run Close-Out Verdicts (Wave AY `v0.61.0` -- Run 2 of 2)

| Wave AY (`v0.61.0`) Item | Run 1 of 2 (TS48) | Run 2 of 2 (TS49 Live Evidence) | Final Two-Run Close-Out Verdict |
|---|---|---|---|
| **`Ruling 141` Rev 3 Prompts** (`panel_prompts.ts` Spots `1A-1F` + Oracle `C2` `intake_prompts.ts` Spots `2A-2B`) | `PASS 1/2` (`3-0` Defender collapse `5/5/4`, `5/6` `[CR1]` links pressed) | Plain Defender collapsed **`3-0` again (`4/4/4` stored; `4/3/4` pre-`BUG-R49-1`)**; `10/10` attack sights; `5/6` `D`-links pressed in `[DR2]`; `2-1 CHALLENGER PREVAILS` | **`CLOSED YES (2/2 FIXED)`** |
| **`BUG-R45-1`** (`extractCountedUnexhibitedPremiseNums`) | `PASS 1/2` (`0` spurious `K-UNX`) | `0` spurious `K-UNX` across all `3` primary seats (`424` rows) | **`CLOSED YES (2/2 FIXED)`** |
| **`BUG-R45-3`** (`K-KJV` `CITATION CHECK:` skip) | `PASS 1/2` (`0` false `K-KJV` on `CITATION CHECK:`) | `0` false `K-KJV` hits on `CITATION CHECK:` headers | **`CLOSED YES (2/2 FIXED)`** |
| **`BUG-R45-4(a)`** (`CR1 CHECK declared_links=6`) | `PASS 1/2` (`declared_links=6`) | `review_notes.txt`: `[AUDIT: CR1 CHECK (record-only) -- declared_links=6]` | **`CLOSED YES (2/2 FIXED)`** |
| **`BUG-R45-4(b)`** (`S-A` `Isaiah 28:10` skip) | `PASS 1/2` (`0` `S-A` false fires) | `0` `S-A` rows in `debate_enforcer_log` (Synthesis `27,878c` clean) | **`CLOSED YES (2/2 FIXED)`** |
| **`BUG-R47-1`** (`PANEL_SENDBACK_FORMAT_RETRY` Wave B `SOFT` recovery) | `PASS 1/2` (`0` Wave B `SOFT` drops) | `0` Wave B `SOFT` Send-Back drops; all `3/3` `E-SENDBACK` rows (**Qwen 4 Max** `95080`, **GPT-6.1 Terra** `95082`, **GPT-6.1 Sol** `95091`) `CURED` cleanly | **`CLOSED YES (2/2 FIXED)`** |
| **`Ruling 140` Auxiliary Narrowing Cap** (`extractAuxiliaryNarrowingCapForSeat`, `E-NARROW`, `[AUDIT v63]`) | `PASS 1/2` (`E-NARROW 94685` `1/2` free, `excess=+0`) | **FAILED (`BUG-R49-1`)**: On **GPT-6.1 Sol (`1513`)** (`E-NARROW 95109`), leading-`--` `RULING -- Defender premise <n> --` + space-only `AUX_NARROW_CAP_RULE_CUE_RE` double-counted already-counted `[3, 4, 6]` (`base_c=3 -> eff_c=4`, `excess=+1`) | **`FAIL (1/2 -> BUG-R49-1)`** *(patch spec ready `#4007`)* |

*(Unexercised Wave AY items -- `Ruling 138` `E-DSS`/`K-DSS` [`0` dual `SELF-SUPPORTED` seats] and `BUG-R47-2` JSON-wrapped retry unwrap [`0` JSON-wrapped retries] -- remain `LIVE AND UNEXERCISED (0/2)` and are tracked in `reports/AAR_UPCOMING_prep.md`.)*

### 3.2 Wave AZ (`v0.62.0`) Live Verification (Run 1 of 2)

| Wave AZ (`v0.62.0`) Item | Run 1 of 2 (TS49 Live Evidence) | Status |
|---|---|---|
| **`Ruling 145` DeepSeek V4.1 Flash 1214 as Backup / Oversight Enforcer (`enforcer2`) + `dash_judge_lineup` SQL** | Seated cleanly as Backup / Oversight Enforcer (**DeepSeek V4.1 Flash 1214**) behind Primary Enforcer (**GPT-6.2 Sol**), excluded from panel/reserve/alternates (`ASK 608` clean); `ACCEPT_ENFORCER_POSTURE` (`8192` cap) succeeded (`249` out, `1.5s`); all `4` Backup Enforcer parsers parsed cleanly (`0` dash parse drops); `16` calls completed (`16/16 stop`, `0` errors) at **`\$0.178350`** (`6.26x` cheaper than **Amazon Ergo 1.0**); `22` Oversight rows (`10A / 7V / 5R / 0H`, `15/17 = 88.2%` substantively right: `5/5` surgical vetoes of **GPT-6.2 Sol** zero-delta same-grade `E-LAY` self-contradictions `95060..95067` -> `95073..95077` plus `1/1` approve on `95071 -> 95078` = `6/6` in `PANEL_CODE_SB_GROUND`, clean `PANEL_GATE_GROUND` approvals `95085`/`95096` + VETO `95097`, and `2` non-outcome-changing slips `95086`/`95105`). | **`PASS (1/2)`** *(Run 2 of 2 next)* |
| **`BUG-R48-3`** (Vetoed `K-RECHK` downgrade, post-Gate `K-RECHK K-SC` routing, & stale `KEYSTONE: D6 -- BROKEN` reconciliation) | **All 3 sub-paths verified live:** (a) `0` vetoed `K-RECHK` re-queues into Late Gate (`95100`/`95103` VETO stayed `HELD`); (b) **GPT-6.1 Sol (`1513`)** live post-Gate `K-RECHK (K-SC)` -> `E-RECHK` Late Gate path (`95100..95102`, Oversight `95103` VETO / `95104..95105` APPROVE, `95107..95108` `E-LATE-GATE CURED`); (c) **GPT-6.1 Terra (`1514`)** L15 reconciled stale `KEYSTONE: D6 -- BROKEN` cleanly to `KEYSTONE: D6 -- STANDS -- [superseded original BROKEN after send-back/gate recompute (pkgRCD): 0 textual DEFENDER LINK BROKEN collisions]`. | **`PASS (1/2)`** *(Run 2 of 2 next)* |
| **TRUTH App Dashboard (`odv1.js` + `judge591.js`)** | Deployed live on `dpl_71xKiVR7azJXhN71TEDRunYiYZc6` with `public.dash_judge_lineup` `7c12b34eb840d42b53e95c2741a1ce40`; mirror matchup (**Claude Sonnet 5.5** vs. **Claude Sonnet 5.5**), Primary/Backup Enforcer badges, `[AUDIT v61]` `WORD:` + Step 2 split parsing live (`0` `PARTIAL` badges). | **`PASS (1/2 UI)`** *(verify modal on Run 50)* |
| **`BUG-R48-1` + `WALL-15895` Item 1** (`core/gate.ts` dedup & embedded `RESULT:`/`KEYSTONE:` sync) | `0` unlabelled Gate overwrites or embedded `RESULT:`/`KEYSTONE:` Gate clauses occurred in TS49 (**GPT-6.1 Terra (`1514`)** Gate `95089` cleanly spared Premise 5 directly). | **`LIVE AND UNEXERCISED (0/2)`** *(tracked in prep AAR)* |
| **`BUG-R48-2`** (`isMechanicalValidatorRejection` `E-LAY KEEP` Gate guard) | `0` `PANEL_SENDBACK_FORMAT_RETRY` calls occurred in TS49 (`0` wasted retries). | **`LIVE AND UNEXERCISED (0/2)`** *(tracked in prep AAR)* |

---

## 4. REVIEWS

### Code Forensics Review (`@forensics-code`, `#4005` & `#4007`)
- **Engine Health & Cost:** Live Debate 49 ran **`66.59m`** uninterrupted across all `32` stages with `0` errors, `0` evictions, `0` substitutions, `0` truncations, `58/58` priced calls (`\$8.145146 COMPLETE s30`, `\$0.000000` sum diff, `0` unpriced via `N1`), `64.77%` true / `57.11%` all-in / `78.94%` warm cache, `698/704 (99.15%)` round KJV, `81/81 (100.00%)` Synthesis KJV (`0` leaks, `0` dashes, `0` `S-A`, `0` `S-I`), `185` `[L2]` tags (`174 COUNTED`, `11 NOT COUNTED`, `10/10` counts `0 DIFFERS`), and `424` enforcer rows (`0` `reply_error`).
- **Wave AY Graduation & Wave AZ Live Check:** `6/7` exercised Wave AY items permanently graduate **`CLOSED YES (2/2 FIXED)`** (`Ruling 141`, `BUG-R45-1`, `BUG-R45-3`, `BUG-R45-4(a)`, `BUG-R45-4(b)`, `BUG-R47-1`). **`Ruling 145`** (**DeepSeek V4.1 Flash 1214** Backup / Oversight Enforcer, `\$0.178350` = `6.26x` cheaper than **Amazon Ergo 1.0**) and **`BUG-R48-3`** (**GPT-6.1 Sol (`1513`)** `95100..95108` Late Gate path + **GPT-6.1 Terra (`1514`)** L15 `KEYSTONE: D6 -- STANDS` reconciliation) both passed live `1/2`.
- **Three New Code Bugs Isolated (`#4007` Minimal Patch Spec Ready):** (1) **`BUG-R49-1` (P1 High):** `extractAuxiliaryNarrowingCapForSeat` (`core/panel_pipeline.ts:7675, 7772-7833`) leading-`--` `headChunk = ''` + space-only `AUX_NARROW_CAP_RULE_CUE_RE` double-counted **GPT-6.1 Sol (`1513`)**'s `[3, 4, 6]` (`3 -> 4`, `E-NARROW 95109`); (2) **`BUG-R49-2` (P1 High):** single-line `CONCEDED LINKS:` scan in `core/cure.ts:746, 1034, 1178` skipped multiline **Qwen 4 Max (`1512`)** `CHALLENGER CONCEDED LINKS:` (`L24..L28`) for `E-GATE B7`, and `scanSck624SelfCheck` (`core/gate.ts:1745-1799`) missed `COLLISION POINTS` (`L31`) vs. `LINK TALLY` (`L95`) contradiction after Send-Back `95080`; (3) **`BUG-R49-3` (P2 Medium):** Primary Enforcer **GPT-6.2 Sol** emitted `5` zero-delta same-grade `E-LAY` `DISAGREE` items (`95060..95067`) that `stages_panel.ts:3907-3935` failed to suppress before Oversight.

### Judge Forensics Review (`@forensics-judges`, `#4004`, Primary Enforcer Actor Attribution Verified Against `debate_enforcer_log.json` & `call_costs`)
- **Outcome & Panel Behavior:** Unanimous **`3-0` Defender collapse** (`4 / 4 / 4` stored; `4 / 3 / 4` true pre-`BUG-R49-1`) delivered **`2-1 CHALLENGER PREVAILS`** (`GPT-6.1 Sol 1513` `4v1 CHALLENGER WINS`, `GPT-6.1 Terra 1514` `4v1 CHALLENGER WINS`, `Qwen 4 Max 1512` `4v4 UNDERDETERMINED`).
- **Sights-First Four-Layer Audit:** Every contested Challenger premise was audited against our `42` live served Sights & Conclusions FIRST. Challenger Premise 3 (`Matthew 1:16`) was a **100% own-side Oracle departure from served Sight `519`** (`[DR2]` L130 claimed Joseph's begetting from `Matthew 1:16`, then withdrew it in `[DR3]` to borrow `LINK 2`), costing `4v0 -> 4v1` on Sol and Terra and `1/4` on Qwen. On `Qwen 4 Max (1512)`, Premise 1 (`Matthew 1:20`) was actually cured to `MEETS` / `SPLIT` in Send-Back `95080` after Primary Enforcer **GPT-6.2 Sol (`94895`)** caught it, and remained stale solely due to **`BUG-R49-2`**; Premises 2 (`Matthew 1:18`) and 4 (`1 Corinthians 7:3-5`) failed because **Qwen 4 Max** violated `Ruling 107` (demanding a stating verse for labeled `[L4]`) and `Ruling 12` (elevating Strong's `"cohabit (conjugally)"` gloss over the `32`-row NT census, aided by the Oracle omitting Sight `1829`'s `TENSION HELD` clause in `[DR3]` L203).
- **DeepSeek V4.1 Flash 1214 Oversight Audit (`ASK 427` Check):** Across `17` substantive decisions (`10 APPROVE / 7 VETO`), **DeepSeek V4.1 Flash 1214** was **`15/17 (88.2%)` substantively accurate**, catching `5/5` zero-delta same-grade `E-LAY` self-contradictions by Primary Enforcer **GPT-6.2 Sol (`95060..95067`)** via surgical vetoes (`95073..95077`) while approving legitimate `E-LAY` (`95071 -> 95078`, `6/6` in `PANEL_CODE_SB_GROUND`) and clean `PANEL_GATE_GROUND` `E-GATE B7` interventions (`95085`, `95096`) plus vetoing `95097` (with only `2` non-outcome-changing slips: `95086` approving `RIGHT: SPARED` on **GPT-6.1 Terra** Challenger Premise 3 opposite its own `95097` VETO on **GPT-6.1 Sol**'s identical Premise 3, and `95105` on **GPT-6.1 Sol** `Hebrews 7:14`).

---

## 5. JUDGES' REASONING

- **GPT-6.1 Sol (Primary Judge `1513` -- **`CHALLENGER WINS`**, `PARTIAL-2`, `KEYSTONE: D6 -- STANDS`, `4v1` stored [`3v1` true pre-`BUG-R49-1`], `BROKEN LINES: none`, `57,424` chars, `stop`, `\$0.508019`):**
  - **Best-calibrated seat on the panel.** Independently applied **`Ruling 140`**'s 2-free-then-1-for-1 auxiliary narrowing cap on Defender Premise 4 (`CONCEDED LINKS: 3 -- Counted premises remain [3, 4, 6]` after sparing narrowings on Premises 1 & 2, L19 & L132) -- only for `BUG-R49-1` (`E-NARROW 95109`) to double-count `[3, 4, 6]` from `3 -> 4` (no outcome change since `c=3` was already `COLLAPSED`).
  - Spared Challenger Premises `1, 2, 4, 5` cleanly under `Ruling 107` and `Ruling 12`, and fairly counted **Challenger Premise 3** (`UNEXHIBITED`, Commitment 2 borrowed footing from contested `LINK 2` after `[DR3]` L170 *"Who begot is carried by the seed chain (LINK 2)"*).
- **GPT-6.1 Terra (Primary Judge `1514` -- **`CHALLENGER WINS`**, `PARTIAL-2`, `KEYSTONE: D6 -- STANDS` [superseded `BROKEN` via `BUG-R48-3`], `4v1`, `BROKEN LINES: none`, `26,919` chars, `stop`, `\$0.194547`):**
  - Clean, fast, and cooperative. Cured `Romans 1:3` in Send-Back (`95082`), spared Defender Premise 5 in Gate (`95089`, moving Defender `5 -> 4` `COLLAPSED` on Premises `1, 3, 4, 6`), and reconciled stale `KEYSTONE: D6 -- BROKEN` cleanly via Wave AZ's **`BUG-R48-3`** (`L15`).
  - Spared Challenger Premises `1, 2, 4, 5` and fairly counted **Challenger Premise 3** (`UNEXHIBITED`, Commitment 2 borrowed footing quoting `[DR3]` L70).
- **Qwen 4 Max (Primary Judge `1512` -- **`UNDERDETERMINED`**, `PARTIAL-2`, `KEYSTONE: D6 -- STANDS`, `4v4`, `BROKEN LINES: D1 vs C1, D1 vs C4, D6 vs C2`, `51,478` chars, `stop`, `\$0.553282`):**
  - Correctly collapsed Plain Defender (`4` conceded: Premises `1, 3, 4, 6`; spared Premise 2 narrowing `1 of 2` and Premise 5).
  - Kept the run from `3-0 CHALLENGER PREVAILS` by counting `4` Challenger premises: **Premise 3** (fair, own-side `[DR2]`/`[DR3]` fault), **Premise 1** (actually reversed to `MEETS` / `SPLIT` in Send-Back `95080`, stranded solely by **`BUG-R49-2`**), **Premise 2** (`Ruling 107` violation demanding a stating verse for labeled `[L4]` espousal knowing), and **Premise 4** (`Ruling 12` violation elevating Strong's `"cohabit (conjugally)"` gloss over `32` NT rows).

### Primary Enforcer (`GPT-6.2 Sol`) & Oversight (`DeepSeek V4.1 Flash 1214`) Performance (`424` Rows)

- **Primary Enforcer (`GPT-6.2 Sol`, `18` calls, `\$1.917027`, `90.81%` warm cache, `0` `reply_error`):** Caught **Qwen 4 Max**'s false `Matthew 1:20` `MISSES` (`94895`) and **GPT-6.1 Terra**'s `Romans 1:3` `MISSES` (`95071`), driving clean cures in `95080` and `95082`. However, in `PANEL_CODE_SB_GROUND` it emitted **`5` zero-delta same-grade `E-LAY` `DISAGREE` items** (`95060, 95061, 95062, 95064, 95067` -- e.g., `RIGHT: STANDS` against `STANDS` and `RIGHT: MISSES` against `MISSES`), exposing **`BUG-R49-3`**. On `94902` (**Qwen 4 Max** `1 Corinthians 7:3`), its first sample caught `MISSES -> MEETS`, but the `pkgES2` second sample flipped to `AGREE` and held it `RECORD-ONLY`.
- **Backup / Oversight Enforcer (`DeepSeek V4.1 Flash 1214`, `16` calls, `\$0.178350`, `22` `E-ERGO-OVERSIGHT` rows: `10 APPROVE / 7 VETO / 5 RECORD-ONLY / 0 HELD`):** **Outstanding `Ruling 145` debut (`PASS 1/2`, `ASK 427 PASS`)**. Delivered **`15/17 (88.2%)`** substantively accurate oversight calls, caught **`5/5`** zero-delta `E-LAY` self-contradictions from **GPT-6.2 Sol** (`95073..95077`) while approving `95071 -> 95078` (`6/6` in `PANEL_CODE_SB_GROUND`) and clean `PANEL_GATE_GROUND` cures (`95085`, `95096`) plus vetoing `95097` (with only `2` non-outcome-changing slips: `95086` and `95105`), finished `16/16 stop` with `0` dash parse drops and `0` errors, and cut Oversight/Backup Enforcer spend **`6.26x` (`-\$0.937469`)** versus **Amazon Ergo 1.0** in TS48.

---

## 6. DEFECTS NOT RESOLVED

*(Carried open non-Run-49 defects; Run 49 new defects `BUG-R49-1..3` are consolidated in Section 9 `WHAT WENT WRONG` per `Ruling 117`.)*

| ID | Priority | Origin | Status & Scope |
|---|---|---|---|
| **`BUG-R47-3`** | P2 Medium (SQL Parity) | Runs 47..49 (`derive_debate_outcome` SQL) | **OPEN (Deferred Pending Operator SQL Approval):** DB `debate_results.panel_split` stored legacy `verdict_tag` split (`'3-0'` in TS49, `'2-1'` in TS47/TS48) instead of TS Step 2 `score_result.panel_split` (`'2-1'` in TS49). |
| **`K-G10` (`SILENCE`) / `K-G11` (`SAME TEST`)** | P2 Low (Schema Watch) | Runs 43..49 | **OPEN (`RECORD-ONLY`):** Logged `3` `K-G10` and `2` `K-G11` rows in TS49; no prompt churn requested. |
| **`BUG-R41-3`, `BUG-R40-2`, `GLM 5.4` `Ruling 18` Watch** | P2 Low | Runs 40..49 | **OPEN:** `131`-char Gate/Enforcer retry hint; `E-CLOSECON` `cure_status = null`; `GLM 5.4` permanent-ban watch (`Ruling 18`). |
| **`BUG-R29-6`, `WALL-15773`, `Ruling 70`, `Ruling 21`** | P2 Low | Runs 29..49 | **OPEN:** `BUG-R29-6` not written; `16` legacy fixture-skipped test suites (`WALL-15773`); Dashboard queue timer (`Ruling 70`); Google Cloud Run full migration + Vercel Deployment Storage cleanup (`Ruling 21`). |

---

## 7. STATUS OF ALL OBSERVATIONS

*(Strictly active/exercised items per `the_wall_manual v26 s7.4`; `LIVE AND UNEXERCISED` backlog is omitted here and tracked in local-only `reports/AAR_UPCOMING_prep.md`.)*

| Observation / Fix ID | Origin / Wave | TS49 Live Result | Current Status |
|---|---|---|---|
| **`Ruling 141` Rev 3 Prompts** | Wave AY (`v0.61.0`) | `3-0` Defender collapse (`4/4/4`), `10/10` attack sights, `2-1 CHALLENGER PREVAILS` | **`CLOSED YES (2/2 FIXED)`** |
| **`BUG-R45-1` (`K-UNX`), `BUG-R45-3` (`K-KJV`), `BUG-R45-4(a)` (`CR1=6`), `BUG-R45-4(b)` (`S-A`), `BUG-R47-1` (`SOFT` retry)** | Wave AY (`v0.61.0`) | All `5/5` passed cleanly for the 2nd consecutive live run (`0` false fires, `0` drops) | **`CLOSED YES (2/2 FIXED)`** |
| **`Ruling 140` Auxiliary Narrowing Cap (`E-NARROW`)** | Wave AY (`v0.61.0`) | **GPT-6.1 Sol (`1513`)** (`95109`) double-counted `[3, 4, 6]` `3 -> 4` due to leading-`--` parse bug | **`FAIL (1/2 -> BUG-R49-1)`** |
| **`Ruling 145` DeepSeek V4.1 Flash 1214 (`enforcer2` + SQL)** | Wave AZ (`v0.62.0`) | Seated cleanly, `16/16 stop`, `\$0.178350` (`6.26x` cheaper), `15/17` (`88.2%`) Oversight accuracy, `0` dash drops | **`PASS (1/2)`** |
| **`BUG-R48-3`** (Vetoed `K-RECHK`, post-Gate `K-SC`, stale `KEYSTONE BROKEN` sync) | Wave AZ (`v0.62.0`) | All `3` sub-paths verified live: **GPT-6.1 Sol (`1513`)** `95100..95108` Late Gate path + **GPT-6.1 Terra (`1514`)** L15 `BROKEN -> STANDS` | **`PASS (1/2)`** |
| **Dashboard `odv1.js` + `judge591.js`** | Wave AZ (`v0.62.0`) | Live on `dpl_71xKiVR7azJXhN71TEDRunYiYZc6` (`0` `PARTIAL` badges, mirror lineup + enforcer badges) | **`PASS (1/2 UI)`** |
| **`WALL-15729 N1` & `N2`** (Standing Checks) | Wave AN (`v0.50.0`) | `N1`: `58/58` priced / `0` unpriced via `usd IS NULL / priced = false`; `N2`: `0` `K-SC` | **`PASS (Standing)`** |
| **`BUG-R49-1`, `BUG-R49-2`, `BUG-R49-3`** | Run 49 (`TS49`) | Newly isolated in TS49; minimal code-only patch spec ready (`#4007`) | **`OPEN (New Run 49)`** |

---

## 8. WHAT WENT RIGHT

*(Consolidating improvements since Live Debate 48 per `the_wall_manual v26 s7.4`.)*

1. **Decisive Live Victory (`2-1 CHALLENGER PREVAILS`) & Second Straight Unanimous `3-0` Defender Collapse (`4 / 4 / 4`):** Wave AY's `Ruling 141` prompts (`CLOSED YES 2/2`) plus Wave AZ's clean panel pipeline converted TS48's stolen `2-1` into an official live **`CHALLENGER PREVAILS`** victory on **GPT-6.1 Sol (`1513`, `4v1`)** and **GPT-6.1 Terra (`1514`, `4v1`)**, with `0` evictions, `0` substitutions, `0` failovers, `0` workflow/DB errors, `0` truncations, and `drv_uncured = 0` on all `3/3` seats.
2. **Standout `Ruling 145` Debut for DeepSeek V4.1 Flash 1214 as Backup / Oversight Enforcer (`PASS 1/2`):** Seated cleanly behind **GPT-6.2 Sol** with `ASK 608` separation intact, finished `16/16 stop` with `0` em/en-dash parse drops and `0` errors, delivered **`88.2%` (`15/17`)** substantive Oversight accuracy including **`5/5`** surgical vetoes of **GPT-6.2 Sol**'s zero-delta `E-LAY` self-contradictions (`95073..95077`, `6/6` with `95078` in `PANEL_CODE_SB_GROUND`), and cut Backup/Oversight Enforcer cost **`6.26x` (`\$0.178350` vs. `\$1.115819`, saving `\$0.937469`)** compared with Amazon Ergo 1.0 in TS48.
3. **Six Wave AY (`v0.61.0`) Fixes Permanently Graduated `CLOSED YES (2/2 FIXED)` & `BUG-R48-3` Verified Live (`PASS 1/2`):** `Ruling 141`, `BUG-R45-1`, `BUG-R45-3`, `BUG-R45-4(a)`, `BUG-R45-4(b)`, and `BUG-R47-1` all passed their 2nd consecutive live run cleanly, and Wave AZ's **`BUG-R48-3`** fired live on `GPT-6.1 Terra (1514)` L15 to reconcile stale `KEYSTONE: D6 -- BROKEN` cleanly to `KEYSTONE: D6 -- STANDS`.
4. **Clean Synthesis, `[L2]` Verification, and Exact `s30` Cost Accounting:** Member Synthesis (**DeepSeek V4.1 Flash 1214**, `27,878` chars, `\$0.027453`) hit **`81/81 (100.00%)`** KJV accuracy with `0` corpus/DG leaks, `0` em/en dashes, `0` `S-A`, and `0` `S-I`; all **`10/10`** `[L2]` count claims matched `0 DIFFERS`; and all **`58/58`** calls were priced with `\$0.000000` diff (`\$8.145146 COMPLETE s30`).

---

## 9. WHAT WENT WRONG

*(Per **`Ruling 117`**, ALL Run 49 code bugs, own-side Oracle faults, and judge reasoning faults are consolidated directly in this section.)*

### 9.1 Engine & Code Bugs Isolated in Live Debate 49 (`BUG-R49-1..3`, Minimal Patch Spec `#4007`)

1. **`BUG-R49-1` (P1 High -- `extractAuxiliaryNarrowingCapForSeat` Double-Count on **GPT-6.1 Sol (`1513`)**, `core/panel_pipeline.ts:7675, 7772-7833`):**
   - **What Happened:** **GPT-6.1 Sol (`1513`)** correctly counted Defender Premises `[3, 4, 6]` (`CONCEDED LINKS: 3`, explicitly applying the `Ruling 140` `"auxiliary-narrowing cap"` to Premise 4 after sparing narrowings on Premises 1 & 2). Yet `extractAuxiliaryNarrowingCapForSeat` returned `counted_premises: []`, `spared_narrowed_premises: [3, 4, 6]`, `excess: +1`, `eff_c: 4` (`E-NARROW 95109`), double-counting **GPT-6.1 Sol**'s already-counted premises `3 -> 4` (no outcome flip because `c=3` was already `COLLAPSED`).
   - **Root Cause:** Three stacked parser flaws: (a) on `RULING -- Defender premise <n> -- <grade>` (**GPT-6.1 Sol** L127/132/137), `rest` starts with `" -- "`, so `unquoted.split(/(?:--|\u2014|\u2013|\|)/)[0]` returns `" "` (truthy in JS) -> `headChunk = ""` -> `isCounted = false`, dumping `[3, 4, 6]` into `narrowedSet`; (b) `L7803-7805` rewrites trailing `"not UNEXHIBITED"` -> `SPARED`, defeating `L7826` even when `rulGrade` leads with `CONCEDED`; (c) `AUX_NARROW_CAP_RULE_CUE_RE` (`L7675`) matches only space-separated `auxiliary narrowing cap`, missing hyphenated `"auxiliary-narrowing cap"` (**GPT-6.1 Sol** L19).
2. **`BUG-R49-2` (P1 High -- Stale `Premise 1` & `P1: D1 vs C1` on **Qwen 4 Max (`1512`)** After Send-Back `95080`, `core/cure.ts:746, 1034, 1178` & `core/gate.ts:1745-1799`):**
   - **What Happened:** After Primary Enforcer **GPT-6.2 Sol (`94895`)** caught Qwen's false `Matthew 1:20` `MISSES`, **Qwen 4 Max (`1512`)** reversed `Matthew 1:20` to `MEETS` and updated `LINK TALLY P1 (D1 vs C1)` to **`SPLIT`** (*"the anointing break is withdrawn"*, L95) in Send-Back `95080`, yet left stale `Premise 1: UNEXHIBITED` (L25) and stale `P1: D1 vs C1: CHALLENGER LINK BROKEN` (L31) untouched.
   - **Root Cause:** (a) `b7Scan`, `b7Diff`, and `b7ScanZeroUnmetPresses` (`core/cure.ts:746, 1034, 1178`) scan ONLY the single `CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:` header line, so Qwen's multiline list (`L24: CHALLENGER CONCEDED LINKS: 4 --` followed by `L25..L28: Premise 1..4`) returned `[]` and bypassed `E-GATE B7` completely (`K-RECHK K-CNT` `95081` stayed `RECORD-ONLY`); (b) `scanSck624SelfCheck` (`core/gate.ts:1745-1799`) checks duplicate `COLLISION POINTS` lines but never compares `COLLISION POINTS` (`CHALLENGER LINK BROKEN`, L31) against `LINK TALLY` (`SPLIT`, L95).
3. **`BUG-R49-3` (P2 Medium -- Zero-Delta Same-Grade `E-LAY DISAGREE` Wasted `5` Oversight Calls, `orchestrator/stages_panel.ts:3907-3935, 4079, 4186`):**
   - **What Happened:** In `PANEL_CODE_SB_GROUND`, Primary Enforcer **GPT-6.2 Sol** replied `DISAGREE -- RIGHT: STANDS` against `KEYSTONE: D6 -- STANDS` (`95060, 95064`) and `DISAGREE -- RIGHT: MISSES` against `ANSWER CHECK: ... -- MISSES -- ...` (`95061, 95062, 95067`), forcing **DeepSeek V4.1 Flash 1214** to spend `5` Oversight vetoes (`95073..95077`) rejecting zero-delta self-contradictions.
   - **Root Cause:** `isBlockedElayRegradeRight` (`orchestrator/stages_panel.ts:3907-3935`) blocks opposite-direction `RESULT:`/`KEYSTONE:` flips (`rightKeyM[1] !== curGrade`) and `SPARED|COUNTED|DOES NOT FOLLOW`, but allows `E-LAY DISAGREE` whose `RIGHT: <G>` equals the flagged line's own existing grade (`STANDS === STANDS`, `MISSES === MISSES`).

### 9.2 Own-Side Debate Oracle Faults (`Claude Sonnet 5.5` Challenger)

1. **Contradicted Served `Sight 519` on `Matthew 1:16` (`[DR2]` L130 -> `[DR3]` L53/55/70/170; P1 High):** Claimed `Matthew 1:16` gave Joseph *"the last begetting in the line to Christ"* contrary to served **Sight `519`** (*non-narration*), then withdrew it in `[DR3]` and borrowed contested `LINK 2`, handing all `3/3` judges Challenger Premise 3 (`4v0 -> 4v1` on Sol and Terra).
2. **Omitted Served `Sight 1829` `TENSION HELD` Clause on `1 Corinthians 7:5` (`[DR3]` L203; P2 Medium):** Left out Sight `1829`'s explicit balance (*"The word names the reunion; the sentence supplies what the reunion restores"*), weakening the `G4905` defense against Qwen's Premise 4 / `P2` objection.
3. **Minor Round-Hygiene Slips (`P2 Low`):** `ROUND_C2B` retry (`\$0.283458`, `95.8s`, triggered on `PIN,MATT12425_JOINED`); `4` non-load-bearing Challenger KJV diffs (`Genesis 35:11 -> 35:12` in R3 & R4, `1 Corinthians 11:34` in R3, `Acts 1:8` in R3); `9` bare `ch:v` references in `[DR4]` (`8:3, 1:5, 1:6, 1:13, 7:5, 14:26, 7:3, 1:24, 1:25`); `1` disregarded close-round grading sentence in `[DR4]`; `3` `NOT COUNTED` Challenger `[L2]` tags (`DR2 G1080 Matt 11:11`, `DR3` unbound tag, `DR4 H5959 Matt 1:25/Luke 1:35`).

### 9.3 Judge Reasoning Faults (`Qwen 4 Max 1512`)

- **Violation of `Ruling 107` / Commitment 8 (Premise 2 & `P6: D6 vs C2`):** Rejected the Oracle's explicitly labeled `[L4]` espousal-knowing inference because no quoted verse states Joseph knew Mary before `Matthew 1:18`.
- **Violation of `Ruling 12` Lexicon Hierarchy (Premise 4 & `P2: D1 vs C4`):** Elevated Strong's outside gloss `"cohabit (conjugally)"` over the `32`-row NT census (`30/32` convening/assembling, `0` conjugal KJV renderings).

---

## 10. SUGGESTED IMPROVEMENTS

1. **Build Offline Code-Only Wave BA (`debate-engine-ts v0.63.0`) Fixing `BUG-R49-1`, `BUG-R49-2`, and `BUG-R49-3` (`0` Prompt Edits, `0` SQL Migrations):**
   - Implement `@forensics-code`'s exact minimal patch spec (`#4007`): (a) strip leading `--`/`\u2014`/`\u2013`/`|` before `headChunk`, handle leading `CONCEDED`, widen `AUX_NARROW_CAP_RULE_CUE_RE` to `auxiliary[-\s]+narrowing\s+cap`, and support multiline `CONCEDED LINKS:` + `NARROWING AUDIT` in `core/panel_pipeline.ts:7675, 7765-7899` (replay TS49 **GPT-6.1 Sol (`1513`)** -> `excess=0, eff_c=3` idempotently); (b) add `collectConcededLinksPremiseLines` in `core/cure.ts:732, 746, 1034, 1178` so multiline `CONCEDED LINKS:` enters `E-GATE B7`, plus `LINK TALLY` vs. `COLLISION POINTS` check in `core/gate.ts:1780-1799` (replay TS49 **Qwen 4 Max (`1512`)** -> catches both `Premise 1` and `D1 vs C1` with `0` false fires on **GPT-6.1 Sol (`1513`)** / **GPT-6.1 Terra (`1514`)**); (c) add `isZeroDeltaSameGradeElayDisagree` in `orchestrator/stages_panel.ts:3935, 4079, 4186` to hold same-grade `E-LAY DISAGREE` before Oversight (replay `95060..95067` -> `5/5 HELD`, `95071` unaffected).
   - Mirror `44/44` via `sync_vercel_engine.mjs`, run fast targeted tests (`Ruling 129`) + `audit_wave_integrity.mjs`, and pass independent `@grader` 6-gate audit before requesting live release.
2. **Optional Deferred SQL Parity (`BUG-R47-3`) -- Hold Pending Explicit Operator SQL Approval:** Align `public.derive_debate_outcome(uuid)` so DB `debate_results.panel_split` stores TS Step 2 `score_result.panel_split` (`'2-1'` in TS49) rather than legacy `verdict_tag` split (`'3-0'`).
3. **Optional Future `Ruling 77` Oracle-Only Fidelity Hygiene (STRICTLY Respecting `Ruling 143`):** Do NOT suppress any served corpus data in prompts (`Ruling 143`). If the operator ever wants an Oracle-only prompt tidy pass, target strictly (a) adhering to served **Sight `519`**'s non-narration on `Matthew 1:16` (no `[DR2]` overclaim), (b) preserving served **Sight `1829`**'s `TENSION HELD` balance on `1 Corinthians 7:5`, and (c) eliminating bare `ch:v` references and close-round grading sentences in `[DR4]`.
4. **Run 50 Graduation & `Ruling 32` Watch:** Graduate Wave AZ (`Ruling 145` DeepSeek 1214, `BUG-R48-3`, Dashboard UI) to **`CLOSED YES (2/2 FIXED)`** on Run 50, verify `BUG-R49-1..3` (`1/2`), and track consecutive unanimous **`3-0 CHALLENGER PREVAILS`** wins (`Ruling 32`) toward Google Cloud Run migration (`Ruling 21`).

---

## 11. KNOWLEDGE BASE

- **Corpus & Embeddings Hold Respected (`Rulings 52 & 111`):** Zero edits were made to `kb_sights`, `kb_conclusions`, `drift_guards`, `lexicon_words`, `kb_book_chapters`, or embeddings.
- **Corpus Fidelity Verified (`Ruling 143`):** Both contested Oracle issues in TS49 confirm our live served corpus is already accurate and complete: **Sight `519`** already states that `Matthew 1:16`'s passive is non-narration (the Oracle contradicted it in `[DR2]` L130), and **Sight `1829`** already holds the exact `TENSION HELD` balance on `1 Corinthians 7:5` (the Oracle omitted it in `[DR3]` L203). Sight `1578`'s `Jeremiah 18:7-8` remains strictly a future corpus-review watch when Corpus Hold `Ruling 52` lifts -- never suppressed in prompts.
- **Live Engine Change Sheet & Manual Sync (`Rulings 136 & 137`):** `inputs/engine_change_sheets/ENGINE_CHANGE_SHEET_v0.62.0.md` (`18,030 B LF`, `@grader #4001 PASS`) was posted to Wall root `12873` as **`WALL-15898`**; Claude updated `engine_manual_parts 19.0 v652` (**`WALL-15899`**, **`WALL-15900`**) and our receipt confirmation was posted as **`WALL-15901`**.

---

## 12. FOR THE OPERATOR

1. **Live Release & Run 50 Approval Boundary (`Entry 12`, `operational_doc s2 & s30`, `Ruling 146`):** Offline code-only **Wave BA (`debate-engine-ts v0.63.0`, `0` prompt edits, `0` SQL)** fixing **`BUG-R49-1`**, **`BUG-R49-2`**, and **`BUG-R49-3`** is proceeding directly through offline build, mirror sync, and independent 6-gate `@grader` audit without waiting on operator authorization. Once `AAR_TS49` + `CLAUDE_LAB_SYNC_LEDGER.md v2.71` and offline Wave BA (`v0.63.0`) both pass `@grader`, we will request your explicit approval strictly at the **live Vercel Production deploy / GitHub push / Live Debate 50 launch** boundary.
2. **Optional Deferred SQL Parity (`BUG-R47-3`):** Confirm whether to keep `BUG-R47-3` deferred or prepare a separate `public.derive_debate_outcome(uuid)` SQL parity review sheet.
3. **Optional Pre-Wave AW Run `44` (`ODV1-mxr4jlpx-lluxdp9w`):** Confirm whether to permanently skip `AAR_TS44` (since it ran on old pre-Wave AW `v0.58.0`) or draft it.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / Debate ID / Drive ID:** `ODV1-mxs6q64i-h4c8aevm` | `157b4a58-7783-45a9-a9ba-ff8605612fb5` | Google Drive `1U7xeIvREQdFjn9enaNGiSI7xqZ4WYMFC`
- **Live Engine Release (`Wave AZ v0.62.0`):** Git commit `d047eb5a250055fff3f490292b90decff0c1f126` (`2026-12-17 17:08:26 -0600`) | Vercel Pro deploy `dpl_71xKiVR7azJXhN71TEDRunYiYZc6` (`READY`, `aliasError=null`, live `17:09 CST`) | `44/44` mirror `manifest_sha256_16 = f8b1c1364d1909d1` | `audit_log 48263` | Live SQL `public.dash_judge_lineup(text, text, jsonb, text[])` `prosrc_md5 = 6cfea494f7845753f4968f0dab052152 -> 7c12b34eb840d42b53e95c2741a1ce40` | `ENGINE_CHANGE_SHEET_v0.62.0.md` (`18,030 B LF`, `md5 186a3fd08c7eb76e429d4ab91e7cbaac`, `@grader #4001 PASS`, posted `WALL-15898`; Claude manual update `engine_manual_parts 19.0 v652` at `WALL-15899`/`WALL-15900`, receipt confirmed `WALL-15901`)
- **Live Standing Docs Snapshot (`audit 48270` pull / `audit 48272` `STANDING_DOCS_REFRESH_COMPLETE`, 4/4 active seats):** `md_notes_hermes_live.md v318` (`8baf8b005d7cef4dcba9fff23fdb276a`, `130` rulings through `Rulings 146 & 147`), `operational_doc_live.md v152` (`5d23f422d0b369ef09d69e85d765be56`), `the_wall_manual_live.md v26` (`f56a749183ad60b1c9d2f46e52088a0a`), `kb_book_chapters_live.md` (`0adfafc44fec24ebd72832502c27f634`), `compaction_drift_guards_live.md` (`ec873988614bf17b39730dde7948330f`, `30` guards), `served_sights_and_conclusions_live.md` (`a1839601489106195a5a0545473a98f8`, `42` rows)
- **Panel & Roster Pointers:** `odv1_judge_order v43` (`panel = [sol, qwen4max, chatgpt]`, `alternate = [grok, deepseek, spark, glm54, glm, minimax4, ergo, astra63, sol62]`, `reserve = spark`, `enforcer = sol62`, `enforcer2 = deepseek`); `panel_fingerprint = 4ef099a34693a021fdd1a349f4a51f40`; `judged_by = [chatgpt, qwen4max, sol]`; `underdetermined_seats = [chatgpt:COLLISION, qwen4max:RESULT, sol:COLLISION]`; `conceded_split = {qwen4max: 4v4, sol: 4v1, chatgpt: 4v1, defender_total: 12, challenger_total: 6}`
- **Judgment & Enforcer Log IDs:** `debate_judgments` `1512` (`qwen4max`, `51,478c`), `1513` (`sol`, `57,424c`), `1514` (`chatgpt`, `26,919c`); `debate_enforcer_log` `94686..95109` (`424` rows, `0` `reply_error`; key rows: `94895` `sol62` `E-ANS` `Matt 1:20`, `94902` `sol62` `pkgES2` `1 Cor 7:3`, `95060..95067` `sol62` zero-delta `E-LAY`, `95071` `sol62` `E-LAY` `Rom 1:3`, `95073..95078` `deepseek` `PANEL_CODE_SB_GROUND` Oversight [`5` VETO + `1` APPROVE], `95080` `qwen4max` / `95082` `chatgpt` / `95091` `sol` `3/3` `E-SENDBACK CURED`, `95081` `qwen4max` `K-RECHK K-CNT TRIAL`, `95085` `deepseek` clean `PANEL_GATE_GROUND` `APPROVE` [`Rom 1:3` -> `95089` `chatgpt` `E-GATE CURED`], `95086` `deepseek` `APPROVE` Slip #1 [`chatgpt` `Matt 1:16`], `95096` `deepseek` clean `APPROVE` [`sol` `Isa 7:14`] & `95097` `VETO` [`sol` `Matt 1:16`], `95100..95102` `sol` post-Gate `E-RECHK` -> `95103` `VETO` / `95104` `APPROVE` / `95105` `APPROVE` Slip #2 -> `95107..95108` `E-LATE-GATE CURED`, `95109` `sol` `E-NARROW` `BUG-R49-1`)
- **Swarm Receipts:** Forensics `#4004` (`forensics-judges`), `#4005` & `#4007` (`forensics-code`), Wave AZ 6-gate re-grade `#3998` (`grader`), Change Sheet audit `#4001` (`grader`), Dispatch `#4006` & `#4015` (`coordinator`), Standing-docs refresh `#4008` (`audit 48270`/`48272`).
