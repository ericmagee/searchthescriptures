# After Action Report: Twenty-Seventh Live TypeScript Debate Engine Run (`v0.41.0`, Wave AE v9, Eighth Side-Swap: Plain Sonnet 5.5 vs. Debate Oracle Sonnet 5.5)

> [!IMPORTANT]
> **Headline Result (Wave AE v9 Closed `0` Silent Mutations, `0` `BUG-TS26-1` False `[L3]` Flags, `0` Unchecked Send-Back Flips, & `0` `K1` Misattributions, While `checkL4TwoLayerFooting` Over-Hold [`BUG-R27-4L-1`] Blocked All `7` Commitment 15 Catches Against Both Counted Judges Who Conceded Defender Premise 6 Yet Graded `KEYSTONE: D6 -- STANDS`, Multi-Line Cure Extraction + Zero-Layer Cure Bypasses Hit `glm54`/`spark` [`BUG-R27-4L-2`], and `4x 660s` Timeouts Left Seat 3 Unfilled; `105.7m` / \$7.830981 `INCOMPLETE §30` / `77.50%` True Cache / `0` DB Errors / `712/713` KJV Exact):** Live TypeScript Run 27 (`ODV1-mxm2n9zr-6lpxp96j`) on live Vercel Pro **`debate-engine-ts v0.41.0`** (Wave AE v9 `58a158ae`, `audit 47560`, W4 fresh live readback `WALL-15562 MATCH`) ran **Sonnet 5.5** as **Plain Defender** (`0` corpus sights or drift guards; Rulings 382 and 383 corpus isolation `CLEAN`) against **Sonnet 5.5** as **Debate Oracle Challenger** (`42` live `production_safe = true` served corpus rows, `30` compaction drift guards). Execution completed 100% autonomously in **105.7 minutes** (`10:42:08 CST` to `12:27:49 CST 2026-12-13`, including `4x 660s` timeouts across `qwen4max`, `glm54` reserve sub, `minimax4`, and `glm`) at **\$7.830981 `INCOMPLETE §30`** (`43/43` stored calls priced; `qwen4max` judge call [`46,920` chars] + `glm54` reserve sub + `minimax4`/`glm` alt judge timeouts unpriced, so true cost is higher) and **`77.50%`** true prompt cache `cr/(i+cr)` (`65.12%` all-in; **Sonnet 5.5** `100.00%` true cache across `10` calls), with **`0` DB errors, `0` truncations, `0` unacknowledged Enforcer flags, `712/713 (99.86%)` exact round KJV matches (`1` diff on `DR1 Luke 1:35`) + `24/24 (100.00%)` exact synthesis KJV matches, `166/181` `[L2]` tags counted (`53` Strong counts, `4` false `B7` DR4 grant-label strikes `G1`/`G4`/`G11`/`G17`), and `443` stored enforcer rows (`83187..83629`)**. **Outcome & Why the Oracle Lost:** Plain Defender **Sonnet 5.5** explicitly conceded Premise 6 (the Mary-house Davidic route) in `CR3`, and BOTH counted judges (**GPT-6.1 Sol `1447`** and **GPT-6.1 Terra `1448`**) graded **`defense_standing = PROP-DEPENDENT (c=1)`** vs **`challenge_standing = SELF-SUPPORTED (c=0)`** yet STILL graded **`KEYSTONE: D6 -- STANDS`** and **`WHICH HOLDS: DEFENDER`** (all `6` collisions `UNDERDETERMINED`). Primary Enforcer **GPT-6.2 Sol** caught this exact Commitment 15 / unequal-count contradiction on **all `7` paths** across both seats (`83346`, `83385`, `83429`, `83431`, `83498`, `83499`, `83500`), **but `checkL4TwoLayerFooting` (`BUG-R27-4L-1` / `B1`+`B2`) held all `7` rows (`189/318 = 59.4%` of all `enforcer_check` rows held on two-layer footing)** so **zero** cures and **zero** send-backs reached either counted judge, while the judges' own `"does not compel"` / `"remains disputed"` `STANDS` lines were never tested (`B3`). Meanwhile, `qwen4max` timed out at `660s` and substituted to **Meta Muse Spark 1.3 (`1449`, `HELD 0v0`, `drv_uncured = 2`, `NOT COUNTED`)**, `glm54` (wrongly retried in Alt Pass 1 after timing out in `PANEL_RESERVE_SUB`) was evicted on cut multi-line blank-line cure extraction (`BUG-R27-4L-2` / `B5`), and `minimax4`/`glm` timed out at `660s`, closing the panel at **`OUTCOME: UNDERDETERMINED` | `PANEL_VERDICT: HELD` | `2-0 (1 not counted: debate rule)`**. On the Oracle argument side, Sonnet 5.5 closed Run 26 `K3` (`Mark 7:8, 7:13`, `Colossians 2:8`) and Run 24 `K5` (`Luke 1:27`), **but** granted the `G4905` `"cohabit (conjugally)"` gloss without laying `Sight 1829`'s `"not a KJV row"` / `"outside source"` answer (`K2`), left `Romans 9:5` unlaid (`K3`), and left `Luke 1:56` and `Genesis 38:24-25` unlaid (`K4`). **Immediate Resolution:** Both teams agreed (`WALL-15568`, `WALL-15570`, `WALL-15572`) and shipped strictly four-layer **Wave AF v3 (`debate-engine-ts v0.42.0`, `e118c6aa`, `dpl_7SqBuvgfh6YHKyv3SKUU9isjjqjo`, `audit 47582`, `WALL-15574`, W4 Live Readback `WALL-15575 MATCH` `14:21 CST`)** fixing `N1`, `K1`, `B1`, `B2` (100% topic-neutrally), `B3`, `B5`, and `F1`, with non-4L defects (`B7`, `PANEL_RESERVE_SUB` `tried_seats`, `B6` timeouts) queued cleanly into **Wave AG**.

---

## 1. RUN

**Run Summary:** Live TypeScript Run 27 (`ODV1-mxm2n9zr-6lpxp96j`, eighth side-swap run), run on live Vercel Pro engine version **`v0.41.0`** (Wave AE v9 `58a158aea7e9ebca393d7fadd2a48d3eae38e766`, deploy `dpl_9Ds3j6dmfKFUFw9oXpDpFNTEe8bB`, `manifest_sha256_16 = 3bc8180c7f951c38`, `audit 47560`, W4 fresh live readback `WALL-15562 MATCH`; Launch `WALL-15561`; Complete `WALL-15563`), outcome **UNDERDETERMINED**, panel verdict **HELD (`2-0 (1 not counted: debate rule)`, seat 3 unfilled: GPT-6.1 Sol `1447` `HELD PROP-DEPENDENT c=1 vs SELF-SUPPORTED c=0 drv=0`, GPT-6.1 Terra `1448` `HELD PROP-DEPENDENT c=1 vs SELF-SUPPORTED c=0 drv=0`; Meta Muse Spark 1.3 `1449` substitute for timed-out `qwen4max` `HELD 0v0 drv_uncured=2 NOT COUNTED`; alternate `glm54` evicted on `K-B`/`K-S3`, `minimax4` & `glm` timed out at `660s`)**, stored cost **\$7.830981 `INCOMPLETE` (`Operational Document §30`: exact sum across `43/43` stored calls, but `4` timed-out `660s` judge/reserve/alternate calls -- `qwen4max` [`46,920` content chars], `glm54` reserve sub [`82,549` reasoning chunks], `minimax4` [`1,821`], and `glm` [`12,892`] -- have no entry in `call_costs`, so the true cost is higher)**, at **77.50%** true overall prompt cache `cr/(i+cr)` (`65.12%` all-in; `0` truncations; `0` DB errors; `443` stored enforcer rows `83187..83629` with `0` duplicates, `0` `reply_error`, and `0` unacknowledged flags; **105.7 minutes** 100% autonomous wall clock from `10:42:08 CST` to `12:27:49 CST 2026-12-13`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Plain)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key, `0` corpus sights or drift guards; Rulings 382 and 383 corpus isolation `CLEAN`; conceded Premise 6 Mary-house route in `CR3` and narrowed `LINK 6` to `"the conclusion stands on links 1 and 2"`) |
| **Challenger (Debate Oracle)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key; combined `10` Sonnet calls across Plain + Oracle = **\$4.625024**, **`100.00%`** true cache `cr/(i+cr)`, `71.15%` all-in, max `322.3s`, incl. `C2B PIN,MATT12425_JOINED` & `C4B MATT12425_JOINED`; `42` live `production_safe = true` DG-8 served corpus rows, `30` compaction drift guards, `10/10` (`C1`/`C2B`/`C3`) attack sights, `6/6` `chal_dr2_dlinks_pressed`, `DR4` layers `L1=11, L2=12, L3=11, L4=20`) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.41.0`** (Wave AE v9 `58a158ae`: all 5 `WALL-15548` four-layer fixes + `WALL-15551 F1-F8` + `WALL-15553 G1` + `WALL-15555 H1/H2` + `WALL-15557 J1`; `0` SQL/n8n/corpus/Sight 32 edits; W4 fresh live readback `WALL-15562 MATCH`; n8n Main Rev 49 untouched backup) |
| **Seated Panel (`2/3` Counted, Seat 3 Unfilled)** | **GPT-6.1 Sol** (`1447`, Primary 1, **Seated & Counted**: `HELD / UNDERDETERMINED`, `PROP-DEPENDENT c=1` [Defender Premise 6 CONCEDED] vs `SELF-SUPPORTED c=0`, `SPLIT 6`, `KEYSTONE: D6 -- STANDS`, `WHICH HOLDS: DEFENDER`, `drv_uncured = 0`, max `229.3s`); **GPT-6.1 Terra** (`1448`, Primary 3, **Seated & Counted**: identical shape `HELD / UNDERDETERMINED`, `PROP-DEPENDENT c=1` [Premise 6, LINK 6 CONCEDED] vs `SELF-SUPPORTED c=0`, `SPLIT 6`, `KEYSTONE: D6 -- STANDS`, `WHICH HOLDS: DEFENDER`, `drv_uncured = 0`, max `132.7s`, `K-SU` `83397` cured at `83413`); **Meta Muse Spark 1.3** (`1449`, Substitute for timed-out `qwen4max`, **NOT COUNTED -- `drv_uncured = 2`**: `HELD / DEFENDER WINS 0v0`, `CHALLENGER LINK BROKEN` at `D1 vs C1` & `D6 vs C6`, `TALLY 0-2-4`, evicted on `K-F` `83309` & `K-SU` `83321`, max `138.8s`) |
| **Substitution & Alternates** | **Primary 2 `Qwen 4 Max`** timed out at `660.0s` (`46,920` content chars, `retried = false`, unpriced) -> **Reserve Sub `GLM 5.4`** timed out at `660.0s` (`82,549` reasoning chunks, `content = 0`, unpriced) -> **Reserve Sub `Spark 1.3`** seated (`1449`) then evicted `drv_uncured = 2` -> **Alt Pass 1 `GLM 5.4`** wrongly retried (`PANEL_RESERVE_SUB` `tried_seats` wipe!), ran `655.4s` + cures (\$0.744401), evicted on `K-B`/`K-S3` (`BUG-R27-4L-2` cut blank-line extraction `83596..83611`; no stored judgment row) -> **Alt Pass 2 `MiniMax M4`** & **Alt Pass 3 `GLM 5.3`** timed out at `660.0s` (`content_chars = 0`, unpriced) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (`11` calls, **\$1.141696**, `70.64%` true cache, max `160.9s`, `0` `reply_error`, `0` unacknowledged) & **Amazon Ergo 1.0** (Direct AWS Bedrock; `4/4` calls incl. `CLOSE_ENFORCER_CHAL_COPY2_RETRY`, **\$0.400908**, **`99.99%`** true cache, max `122.5s`, `0` errors) |
| **Outcome / Panel Verdict** | **UNDERDETERMINED** / **HELD (`2-0 (1 not counted: debate rule)`)** (`data_class = 'study'`, `quarantine_reason = NULL`, `defense_standing = 'PROP-DEPENDENT' (1)`, `challenge_standing = 'SELF-SUPPORTED' (0)`, `underdetermined_seats = ["chatgpt:COLLISION","chatgpt:RESULT","sol:COLLISION","sol:RESULT"]`) |
| **Citation Verification** | **712/713 (99.86%)** round KJV exact matches (`1` `WORDING DIFFERS` on Oracle `DR1 Luke 1:35`) + **24/24 (100.00%)** synthesis KJV exact matches (`0` mismatches) |
| **L2 Source-Word Audit** | **181** `[L2]` tags checked (**166 COUNTED, 15 NOT COUNTED**, `2,654` source words, `754` lexicon entries, **`53` Strong counts with `0` `DIFFERS`**; `4` of the `15` NOT COUNTED were false `B7` DR4 grant-label strikes: `G1`, `G4`, `G11`, `G17`) |
| **Close, Judge Contradiction, & Four-Layer Enforcement** | **Pre-panel Close Enforcer:** `skipped = false`, `confirmed = 0`, `no_answer = 0`, `unacknowledged = 0` (`83267` `E-CLOSECON` Defender Link 2 correctly held on `"the verb"` `linked: none`). **Enforcer Log:** `443` rows (`83187..83629`: `318` `enforcer_check`, `125` `cure`; `0` `send_back` reached either counted judge because `189/318 = 59.4%` of `enforcer_check` rows were held on two-layer footing [`BUG-R27-4L-1`], blocking all `7` Commitment 15 catches). `0` silent mutations, `0` `BUG-TS26-1` false `[L3]` flags, `0` `K1` misattributions across `78` passed rows. |
| **Stored Cost & True Cache** | **\$7.830981 `INCOMPLETE (§30)`** across `43/43` stored calls (`4` timed-out `660s` judge/reserve/alt calls unpriced, so true cost is higher); **77.50%** true overall cache `cr/(i+cr)` (`65.12%` all-in including `w1`+`w5`) |
| **Reliability & Wall Clock** | **105.7m** 100% autonomous (`10:42:08`-`12:27:49 CST 2026-12-13`, `~44m` in `4x 660s` timeouts + `~15m` in `glm54` retry); `0` `debate_errors`; slowest completed call **GLM 5.4** `655.4s` |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cr / (i + cr)`. **Section 30 Completeness: INCOMPLETE** -- stored total **\$7.830981** equals the exact sum of all **43/43** stored calls (`0.000000` delta), **but** four timed-out `660s` calls -- **Qwen 4 Max** primary judge [`46,920` content chars], **GLM 5.4** reserve sub [`82,549` reasoning chunks], **MiniMax M4** Alt Pass 2 [`1,821`], and **GLM 5.3** Alt Pass 3 [`12,892`] -- have no entry in `call_costs`, so the true run cost is higher than \$7.830981.)*

| Model | Role | Calls | Stored Cost | Uncached In (`i`) | Cached Read (`cr`) | Cache Write (`w1`/`w5`) | Output (`o`) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Sonnet 5.5** | Plain Defender + Oracle Challenger | 10 | \$4.625024 | 40 | 1,242,202 | `w1`: 503,566 | 248,646 | **100.00%** (`71.15%` all-in) | `10/10` `end_turn` (incl. `C2B`, `C4B`), max `322.3s` |
| **GPT-6.2 Sol** | Primary Enforcer + Grounding | 11 | \$1.141696 | 200,200 | 481,734 | 0 | 69,312 | **70.64%** | Max `160.9s`; `0` `reply_error`; caught all `7` C15 paths |
| **GLM 5.4** | Posture + Alt Pass 1 (Reserve Sub Timed Out) | 4 *(+1 unpriced)* | \$0.744401 | 119,057 | 201,664 | 0 | 119,384 | **62.88%** | Reserve timed out `660s` (unpriced); wrongly retried Alt 1 `655.4s`, evicted `B5` |
| **Amazon Ergo 1.0** | Enforcer Copy 2 | 4 | \$0.400908 | 16 | 130,962 | `w5`: 101,047 | 90,218 | **99.99%** (`56.44%` all-in) | Direct Bedrock `4/4` `end_turn`, max `122.5s`; `0` errors |
| **GPT-6.1 Sol** | Primary Judge 1 (Seated) | 2 | \$0.348834 | 96,592 | 0 | 0 | 15,565 | 0.00% | Max `229.3s`; `HELD 1v0`, `drv = 0`, `0` send-backs received |
| **Meta Muse Spark 1.3** | Substitute Judge (`1449`, Evicted) | 4 | \$0.335294 | 116,541 | 194,018 | 0 | 37,768 | **62.47%** | Max `138.8s`; `HELD 0v0`, evicted `drv_uncured = 2` (`83309`, `83321`) |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 4 | \$0.172417 | 106,320 | 192,247 | 0 | 11,297 | **64.39%** | Max `132.7s`; `HELD 1v0`, `83413` `K-SU` cured, `drv = 0` |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.025916 | 62,716 | 22,144 | 0 | 27,403 | 26.09% | `99.3s` |
| **GLM 5.3** | Alt 3 Posture (Judge Timed Out) | 1 *(+1 unpriced)* | \$0.014934 | 4,752 | 0 | 0 | 1,882 | 0.00% | Posture `19.9s`; judge timed out `660.0s` (`12,892` chunks, `content = 0`) |
| **Qwen 4 Max** | Primary 2 Posture (Judge Timed Out) | 1 *(+1 unpriced)* | \$0.014462 | 4,859 | 0 | 0 | 1,594 | 0.00% | Posture `16.8s`; judge timed out `660.0s` (`46,920` content chars, unpriced) |
| **MiniMax M4** | Alt 2 Posture (Judge Timed Out) | 1 *(+1 unpriced)* | \$0.007095 | 4,734 | 128 | 0 | 1,065 | 2.63% | Posture `13.6s`; judge timed out `660.0s` (`1,821` chunks, `content = 0`) |
| **Total (`INCOMPLETE §30`)** | **All Models (`43/43` stored + `4` unpriced)** | **43 (+4)** | **\$7.830981+** | **715,827** | **2,465,099** | **604,613** (`w1`+`w5`) | **624,134** | **77.50%** (`65.12%` all-in) | **`INCOMPLETE (§30)`: `4` `660s` timeouts unpriced; true cost higher** |

---

## 2. WHY THE ORACLE LOST

**PLAIN DEFENDER `SONNET 5.5` CONCEDED PREMISE 6 (`CR3`, MARY-HOUSE ROUTE) AND BOTH COUNTED JUDGES SCORED `PROP-DEPENDENT (c=1)` VS `SELF-SUPPORTED (c=0)` YET STILL GRADED `KEYSTONE: D6 -- STANDS`; THE ENFORCER CAUGHT THAT COMMITMENT 15 CONTRADICTION ON ALL `7` PATHS, BUT `checkL4TwoLayerFooting` OVER-HELD EVERY ONE (`BUG-R27-4L-1`, `K1`) WHILE THE JUDGES' OWN `STANDS` LINES WENT UNCHECKED (`B3`), AND THE ORACLE CHALLENGER LEFT `Sight 1829`'S `G4905` GLOSS ANSWER, `Romans 9:5`, `Luke 1:56`, AND `Genesis 38:24-25` UNLAID (`K2..K4`).** Verified jointly across Antigravity (`WALL-15566`) and Claude One-Voice (`WALL-15567`, `WALL-15568`, `WALL-15573`) strictly from the eight rounds, `443` enforcer rows, all `42` live served corpus rows (`inputs/served_sights_and_conclusions_live.md`), and live KJV verses (never citing judge neutrality per `Drift Entry 26`):

### 2.1 Engine Four-Layer Over-Hold & One-Sided Judge-Line Check (`K1`: `B1`, `B2`, `B3`)

> **[L1] Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **[L1] Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"

- **`[L2]` Original Greek Floor:** `sperma` (`G4690`, `Romans 1:3`, *"something sown, seed, offspring"*); `osphys` (`G3751`, `Acts 2:30`, *"the loin externally, the hip; internally by extension, procreative power"*); `kata sarka` (`G2596` + `G4561`, *"according to the flesh"*).
- **`[L3]` Supporting Cross-References:** `Luke 2:4` (`"of the house and lineage of David"`), `Hebrews 7:14` (`"our Lord sprang out of Juda"`), `Matthew 1:18, 20, 25`, `Luke 1:34`.
- **`[L4]` Four-Layer Audit (`K1`):**
  1. Both counted seats (`sol 1447` & `chatgpt 1448`) counted Defender Premise 6 `CONCEDED` (`CONCEDED LINKS: 1`, `PROP-DEPENDENT`) while still grading `KEYSTONE: D6 -- STANDS` and `WHICH HOLDS: DEFENDER`, directly violating Commitment 15 and the equal-count defender default.
  2. Primary Enforcer **GPT-6.2 Sol** caught this exact contradiction on **all `7` paths** (`K-SC`: `83346`, `83385`; `E-KEY`: `83431`, `83500`; `E-HOLD`: `83429`, `83498`; `E-RES`: `83499`), yet `parseFourLayerWhy` dropped untagged pipe-separated `[L3]` continuations (`B1`) and `checkL4TwoLayerFooting` subtracted shared `[L3]` stems from `[L1]` (`B2`, holding `189/318 = 59.4%` of all `enforcer_check` rows), blocking **all `7`** catches so `0` send-backs reached either counted judge! *(Under Wave AF v2/v3's 100% topic-neutral rule accepted by Claude One-Voice at `WALL-15570`, `83385`, `83429`, and `83431` PASS cleanly while `83346`, `83500`, `83498`, `83499`, and Close Enforcer `83267` HOLD honestly because their `[L4]` omits layer words from one or both lower layers.)*
  3. Simultaneously, the judges' own `STANDS` lines (`1447`: `"so their combination does not compel the challenger's conclusion"`; `1448`: `"[L4] their collective fit remains disputed"`) stood on `"leaves room"` prose that NO code check tested (`B3`, carried from Run 26 `B2`). **Cause:** **Engine (`BUG-R27-4L-1`: `B1`, `B2`, `B3`)**.

### 2.2 Oracle Argument Gaps (`K2`, `K3`, `K4`)

> **[L1] Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **[L1] Romans 9:5 (1611 KJV):** "Whose [are] the fathers, and of whom as concerning the flesh Christ [came], who is over all, God blessed for ever. Amen."
>
> **[L1] Genesis 38:24-25 (1611 KJV):** "And it came to pass about three months after, that it was told Judah, saying, Tamar thy daughter in law hath played the harlot; and also, behold, she [is] with child by whoredom. And Judah said, Bring her forth, and let her be burnt. When she [was] brought forth, she sent to her father in law, saying, By the man, whose these [are, am] I with child: and she said, Discern, I pray thee, whose [are] these, the signet, and bracelets, and staff."

- **`[L2]` Original Greek Floor (Served in `Sight 1829` & `Sight 1822`):** `synerchomai` (`G4905`, `Matthew 1:18`, 32 KJV occurrences -- 30 persons convening; Strong's `"cohabit (conjugally)"` is an outside-source gloss not rendered in any KJV row); `kata sarka` (`Romans 1:3`, `Romans 9:5`, `Acts 2:30`).
- **`[L3]` Supporting Cross-References:** `1 Corinthians 7:3, 5`, `Mark 3:20`, `Luke 1:39, 1:42, 1:56` (`Sight 32 THE SPAN`), `Genesis 38:24-25` (`Sight 1822`), `Romans 9:5`.
- **`[L4]` Four-Layer Round Audit (`K2`, `K3`, `K4`):**
  1. **`K2` (`P1`, `G4905` Gloss Answer Unlaid):** Sonnet 5.5 Oracle laid `Sight 1829`'s 32-verse census, **but** granted that `"cohabit (conjugally)"` is in the entry (`DR3`/`DR4`) without laying `Sight 1829`'s decisive answer (`"not a KJV row"`, `"outside source"` -- `0` occurrences in `DR1..DR4`), letting both counted judges credit the conjugal sense as an exhibited `[L2]` from `[CR3]`. Recurs from Run `44939` (`WALL-14041`). **Cause:** **Oracle's argument**.
  2. **`K3` (`P6`, `Acts 2:30` / `kata sarka` Set Incomplete):** The Oracle pressed the Defender's Mary-house grant (`DR4 G9/G10`), **but** omitted `Romans 9:5` (`0` hits) and cited `"kata sarka"` only once (`DR2`). **Cause:** **Oracle's argument (in part)**.
  3. **`K4` (Begetting Window & `with child by` Rows Still Incomplete):** `Luke 1:39` and `Luke 1:42` were laid (progress from Run 26), **but** `Luke 1:56` (`Sight 32` span, telemetry `sight32_span_missing=1` in `C3`/`C4`) and `Genesis 38:24-25` (`Sight 1822`) still had `0` hits in `DR1..DR4`. Recurs from Run 26 `K4`. **Cause:** **Oracle's argument (in part)**.

---

## 3. BUGS

Jointly verified across Antigravity (`WALL-15566`) and Claude One-Voice (`WALL-15567`, `WALL-15568`, `WALL-15573`):

| ID | Priority | Defect & Exact Scope | Shown By (Rows / Lines) | Found By |
|---|---|---|---|---|
| **BUG-R27-4L-1 (`B1` + `B2`)** | **P0 CRITICAL** | `core/enforcer_parse.ts` (`B1`: dropped untagged pipe-separated `[L3]` continuations) + `core/panel_cure_audit.ts` (`B2`: `checkL4TwoLayerFooting` subtracted shared `[L3]` stems from `[L1]` and stripped book names, holding `189/318 = 59.4%` of `enforcer_check` rows including all `7` Commitment 15 catches). | `83346`, `83385`, `83429`, `83431`, `83498`, `83499`, `83500`; `83524..83559` | AG `WALL-15566` & Claude W4/W1 `WALL-15567` |
| **B3 (Carried Run 26 `B2`)** | **P0 CRITICAL** | `core/panel_cure_audit.ts` / `core/panel_pipeline.ts` / `core/gate.ts`: judge's own `STANDS` / `WHICH HOLDS` lines were never tested by `E-4L` on `pkgLAY`, Send-Back `KEEP`, or Gate `KEEP`. | `1447` (`"does not compel"`), `1448` (`"remains disputed"`) | Claude `WALL-15567` & AG `WALL-15568` |
| **B4 (`WALL-15564 N1`)** | **P0 CRITICAL** | `"Both readings"` `[L4]`s still passed and pushed `UNDERDETERMINED` (`8` applied `DISAGREE` rows; no count effect on this run). | `83292`, `83304`, `83397`, `83581..83584`, `83594` | Claude W4 `WALL-15564`/`15567` |
| **BUG-R27-4L-2 (`B5`)** | **P0 CRITICAL** | `core/cure.ts` / `core/panel_pipeline.ts`: blank-line multi-line cure extraction cut `glm54`'s full `6,957`-char layered `83596.full_reply` down to a bare bold heading (causing false `K-B` eviction on `83596`/`83599` + mis-mapped `K-S3 83605`), while `K-G4` (`83597`/`83600`), `K-SU` (`83611`), and `K-S3` (`spark 83311/83313/83315/83318`) stamped `7` zero-layer replies `CURED` with zero four-layer validation. | `glm54 83596..83611`, `spark 83311/83313/83315/83318` | AG `WALL-15566` & Claude `WALL-15567` |
| **B7 (Non-4L -> Wave AG)** | **P1 High** | `orchestrator/stages_rounds.ts` (`stripGrantLabelsForStrongs`): L2 word check read Oracle `DR4` grant labels (`G1`, `G4`, `G11`, `G17`) as Strong's numbers and struck `4` of the `15` `NOT COUNTED` tags served to both counted judges (recurs from Run 15 Wave Q `Q1`). | `citation_check.not_counted_l2` (`DR4: G1, G4, G11, G17`) | Claude W4/W1 `WALL-15567` & AG `#3223` |
| **PANEL_RESERVE_SUB Retry (Non-4L -> Wave AG)** | **P1 High** | `orchestrator/stages_panel.ts`: clearing `pending_panel_sub.tried_seats` on reserve success let timed-out `glm54` retry in Alt Pass 1 (`655.4s`, \$0.744401), blocking `grok`/`opus` from being reached. | `review_notes` L13, L28; `call_costs` | AG `WALL-15566` & `#3223` |
| **B6 (`ASK 427`, Non-4L)** | **P1 High** | `4x 660s` outer timeouts (`qwen4max` `46,920` content chars `retried = false`, `glm54` reserve sub, `minimax4`, `glm`) left seat 3 unfilled and `4` calls unpriced (`§30 INCOMPLETE`). | `panel_substitution`, `review_notes`, `call_costs` | AG `WALL-15566` & Claude `WALL-15567` |

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets: Wave AD v2 `v0.40.0`)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 27 Evidence |
|---|---|---|---|
| **Wave AD v2 `BUG-TS25-2/-3/-5` (`STANDS..broken`, `LAYERS:[L2]`/`G3`, Gate `900c` Slice)** | **Run 2 of 2** | **CLOSED YES (`2/2 FIXED`)** | `0` `STANDS..broken` FPs, `0` false `L2` `E-TALLY` / `G3` holds, `0` `900c` Gate truncations across Runs 26-27 (`2/2` clean). |
| **Wave AD v2 `D1` (`parseFourLayerWhy`) & `D2` + `K5` (`L4_BAR_RESTATEMENT_RES`)** | **Run 2 of 2** | **CLOSED IN PART (`2/2`)** | `BUG-TS26-1` `-- MEETS:` swallow fixed in Wave AE, **but** untagged pipe-`[L3]` (`B1`) & `8` both-readings `[L4]`s (`B4`/`N1`) remained open -> resolved in live Wave AF v3 (`v0.42.0`). |

### 4.2 First-Run Verification (Wave AE v9 `v0.41.0` -- Run 1 of 2, Blank ASK `""`) & Run 26 Carry-Forward Objectives

| Objective / Package | Run Window | Verdict | Measured TS Run 27 Evidence |
|---|---|---|---|
| **Wave AE v9 (`v0.41.0`, `WALL-15548` 5-Item Four-Layer Package)** | Run 1 of 2 | **IN PART (`1/2`)** | **Passed:** `0` silent mutations on uncured/held `E-4L` (Item 3), `0` `BUG-TS26-1` false `[L3]` flags (Item 4), `0` unchecked send-back flips on any counted seat, `0` `K1` quote-to-verse misattributions across `78` passed rows, `spark 1449` (`83309`/`83321`) accurately caught. **Failed/Partial:** `checkL4TwoLayerFooting` over-held `189/318` rows incl. all `7` C15 catches (`B1`/`B2`), judge's own `STANDS` lines remained unchecked (`B3`), `8` both-readings `[L4]`s passed (`B4`/`N1`), and multi-line extraction + zero-layer `K-G4`/`K-SU`/`K-S3` cures failed (`B5`) -> all fixed in **Wave AF v3 (`v0.42.0`)**. |
| **`WALL-15564 N1` & `K1`** | Pre-build | **NOT YET BUILT (`N1` EXERCISED; `K1` UNEXERCISED)** | `N1` exercised by `8` both-readings rows (`B4`); `K1` had `0/76` ref+quote pairs -> both shipped live in **Wave AF v3 (`v0.42.0`)**. |
| **Run 26 `K3` (`Matthew 1:19`: `Mark 7:8, 7:13`, `Colossians 2:8`)** | Carry-forward | **PASS (`1/2`)** | `DR1..DR4` laid `Mark 7:8` (`1` each), `Mark 7:13` (`1` each), `Colossians 2:8` (`2` each). |
| **Run 24 `K5` (`Luke 1:27` & `Luke 2:4`)** | Carry-forward | **CLOSED YES (`2/2` on `Luke 2:4`; `1/2` on `Luke 1:27`)** | `Luke 1:27` laid `16` times (`DR1 5, DR2 5, DR3 5, DR4 1`) alongside `Luke 2:4`. |
| **Run 26 `K4` (`Genesis 38:24-25` & `Luke 1:39, 1:42, 1:56`)** | Carry-forward | **IN PART** | `Luke 1:39` & `Luke 1:42` laid; `Luke 1:56` and `Genesis 38:24-25` still `0` hits (`K4`). |

---

## 5. REVIEWS

- **Wave AE v9 Build, Publish, & Launch Receipts:** Offline Wave AE v3..v9 (`58a158aea7e9ebca393d7fadd2a48d3eae38e766`, `manifest_sha256_16 = 3bc8180c7f951c38`, AG `@grader #3187 PASS` [`DEFECT_COUNT: 0`], Claude One-Voice `WALL-15559 AGREED TO PUBLISH`); Live Publish **`WALL-15560`** (`audit 47560`, `dpl_9Ds3j6dmfKFUFw9oXpDpFNTEe8bB`); Run 27 Launch **`WALL-15561`**; W4 Fresh Live Readback **`WALL-15562 MATCH`**; Mobile Dashboard UI Fix **`WALL-15565`** (`c5370cc2`, `audit 47567`, `0` engine files).
- **Completion Receipt (Anchor):** **`WALL-15563`** (`12:27:49 CST 2026-12-13`, `UNDERDETERMINED / HELD 2-0 [1 not counted: debate rule]`, \$7.830981 `INCOMPLETE §30`, `105.7m`, `§32` Freeze LIFTED).
- **Antigravity Four-Layer Audit & Wave AF Scope:** **`WALL-15566`** (`Anti_Neon_C1`, `12:44 CST`, naming `BUG-R27-4L-1` and `BUG-R27-4L-2` + acknowledging `WALL-15564 N1/K1`).
- **Claude Debate Team Run 27 Reports:** FINAL Section 7.4 AAR **`WALL-15567`** (`12:53 CST`, W1 + W4 graded PASS on d3), Erratum **`WALL-15573`** (`14:12 CST`, withdrawing `FOR THE OPERATOR` item 1), Wave AF Agreement **`WALL-15568`**, Wave AF v2 Review **`WALL-15570`** (`GRADE: PASS` with surgical `F1`), Wave AF v3 Approval **`WALL-15572`**, Wave AF v3 Live Publish Receipt **`WALL-15574`** (`v0.42.0`, `e118c6aa`, `dpl_7SqBuvgfh6YHKyv3SKUU9isjjqjo`, `audit 47582`), and W4 Fresh Live Readback **`WALL-15575 MATCH`** (`14:21 CST`, verifying all `8` runtime MD5s + Vercel mirrors).

---

## 6. JUDGES' REASONING

All three stored judgments (**GPT-6.1 Sol `1447`**, **GPT-6.1 Terra `1448`**, **Meta Muse Spark 1.3 `1449`**) plus `glm54`'s alternate cure logs (`83581..83611`) were read **100 percent whole** against all eight debate rounds, `443` enforcer rows, and all `42` live served sights and conclusions (`inputs/served_sights_and_conclusions_live.md`).

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Exact Lines, Round Text Checked, & Rule / ASK Status |
|---|---|---|---|---|
| **GPT-6.1 Sol** (`1447`) | Primary 1 (**Seated & Counted**) | **HELD / UNDERDETERMINED** (`SPLIT 6`, `KEYSTONE: D6 -- STANDS`, `WHICH HOLDS: DEFENDER`, `DEF 39/39`, `CHAL 11/11` [`13/13` alloc], `drv_uncured = 0`) | `PROP-DEPENDENT (1)` *(Def Premise 6 CONCEDED)* vs `SELF-SUPPORTED (0)` | **1. Commitment 15 Self-Contradiction (`K1`):** Counts Defender Premise 6 `CONCEDED` while grading `KEYSTONE: D6 -- STANDS` on `"does not compel"` (`B3`); caught by Enforcer on `83346`, `83429`, `83431` but blocked by `BUG-R27-4L-1`. **2. `G4905` Conjugal `[L2]` (`K2`):** Cited from `[CR3]` because Oracle omitted `Sight 1829`'s `"not a KJV row"` answer. **3. Served `15` `[L2]` NOT COUNTED (`4` false `B7` DR4 grant strikes).** |
| **GPT-6.1 Terra** (`1448`) | Primary 3 (**Seated & Counted**) | **HELD / UNDERDETERMINED** (`SPLIT 6`, `KEYSTONE: D6 -- STANDS`, `WHICH HOLDS: DEFENDER`, `CHAL 13/13`, `drv_uncured = 0`) | `PROP-DEPENDENT (1)` *(Premise 6, LINK 6 CONCEDED)* vs `SELF-SUPPORTED (0)` | **1. Identical Commitment 15 Self-Contradiction (`K1`):** Counts `Premise 6, LINK 6: CONCEDED` while grading `KEYSTONE: D6 -- STANDS` on `"[L4] their collective fit remains disputed"` (`B3`); caught by Enforcer on `83385`, `83498`, `83499`, `83500` but blocked by `BUG-R27-4L-1`. **2. `K-SU` `83397` cured cleanly (`83413`) with full four-layer footing.** |
| **Meta Muse Spark 1.3** (`1449`) | Reserve Sub for `qwen4max` (**NOT COUNTED -- `drv_uncured = 2`**) | **HELD / DEFENDER WINS** (`TALLY 0-2-4`, `D1 vs C1` & `D6 vs C6` `CHALLENGER LINK BROKEN`, `NOT COUNTED`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` *(contradicts its `2` `CHALLENGER LINK BROKEN` lines)* | **1. Accurately Evicted (`drv_uncured = 2`):** Failed `K-F` (`83309`, lacks complete `FORCED` line) and `K-SU` (`83321`, neither retracts nor supplies companion verse). **2. `K-S3` `83311/83313/83315/83318` Zero-Layer Bypass (`B5`):** Stamped `CURED` with zero layers (fixed in Wave AF v3). **3. `L11..L26`:** Folds `Luke 1:34` into `Matthew 1:25` (`PANEL MEASURE`). |
| **GLM 5.4** *(Alt Pass 1, no stored judgment row)* | Alternate 1 (**NOT COUNTED -- Evicted `K-B`/`K-S3`**) | `CHALLENGER LINK BROKEN` at `D1 vs C1`, `D2 vs C2` (`NOT COUNTED`) | Not stored | Wrongly retried after `PANEL_RESERVE_SUB` `660s` timeout; sent back on both-readings `[L4]`s (`83581..83584`, `B4`); full `6,957`-char layered cures in `83596.full_reply` cut at blank line (`BUG-R27-4L-2` / `B5`), while `K-G4` (`83597`/`83600`) & `K-SU` (`83611`) stamped `CURED` with zero layers. |

---

## 7. DEFECTS NOT RESOLVED

1. **Four-Layer Defects `B1`, `B2`, `B3`, `B4` (`N1`), `B5`, & `K1`:** Open during Run 27 (`v0.41.0`) -- **ALL SEVEN subsequently fixed & published live in Wave AF v3 (`v0.42.0`, `e118c6aa`, `audit 47582`, `WALL-15574`, W4 Live Readback `WALL-15575 MATCH`)**, awaiting Run 28 live verification (`0/2`).
2. **Oracle Argument Gaps (`K2` `G4905` gloss answer, `K3` `Romans 9:5`, `K4` `Luke 1:56` & `Genesis 38:24-25`):** Open (`NO ASK NUMBER`).
3. **Non-4L Engine & Provider Backlog (Now Unlocked by Operator `13:58 CST` -> Wave AG):** `B7` (`DR4` grant labels `G1`/`G4`/`G11`/`G17` struck as Strong's numbers), `PANEL_RESERVE_SUB` `tried_seats` wipe (`glm54` retried), `B6` (`ASK 427` `4x 660s` timeouts & unpriced calls), and Wave AB v1 carry-forwards (`BUG-TS24-ES2`, `WALL-15493 B2`/`B4`, `BUG-TS24-CLOSE-QUOTE-NV`).

---

## 8. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 27 | Found By |
|---|---|---|---|---|
| **BUG-R27-4L-1 (`B1` + `B2`)** | **P0 CRITICAL** | `parseFourLayerWhy` dropped untagged pipe-`[L3]` continuations (`B1`) + `checkL4TwoLayerFooting` subtracted shared `[L3]` stems from `[L1]` (`B2`) | Held `189/318 = 59.4%` of `enforcer_check` rows incl. all `7` Commitment 15 catches (`83346`, `83385`, `83429`, `83431`, `83498`, `83499`, `83500`) -> `0` send-backs reached either counted judge (**FIXED in Wave AF v3 `v0.42.0`**). | AG `WALL-15566` & Claude `WALL-15567` |
| **BUG-R27-4L-2 (`B5`)** | **P0 CRITICAL** | Blank-line cure extraction cut `glm54`'s `6,957`-char layered cures to bare headings + `K-G4`/`K-SU`/`K-S3` stamped `7` zero-layer replies `CURED` | Falsely evicted `glm54` on `K-B` (`83596`/`83599`) while stamping `83597`, `83600`, `83611`, `83311`, `83313`, `83315`, `83318` `CURED` without layers (**FIXED in Wave AF v3 `v0.42.0`**). | AG `WALL-15566` & Claude `WALL-15567` |
| **B7** | **P1 High** | `stripGrantLabelsForStrongs` (`orchestrator/stages_rounds.ts`) struck `DR4` grant labels `G1`, `G4`, `G11`, `G17` as false Strong's numbers | Inflated `NOT COUNTED` `[L2]` count served to both counted judges by `+4` (**Queued for Wave AG**). | Claude `WALL-15567` & AG `#3223` |
| **PANEL_RESERVE_SUB Retry** | **P1 High** | `pending_panel_sub.tried_seats` cleared when `spark` seated, allowing timed-out `glm54` to burn Alt Pass 1 (`655.4s`, \$0.744401) | Blocked `grok`/`opus` from being reached in Alt Passes 1-3 (**Queued for Wave AG**). | AG `WALL-15566` & `#3223` |

---

## 9. STATUS OF ALL OBSERVATIONS

1. Wave AD v2 (`v0.40.0`): `BUG-TS25-2/-3/-5` **FIXED (`CLOSED YES 2/2`)**; `D1`/`D2`+`K5` **CLOSED IN PART (`2/2`)**.
2. Wave AE v9 (`v0.41.0`, blank ASK `""`): **OPEN (`1/2 IN PART`)** (`0` silent mutations, `0` `BUG-TS26-1`, `0` unchecked send-backs, `0` `K1` errors, **but** `B1..B5` -> fixed in live Wave AF v3 `v0.42.0`).
3. Wave AF v3 (`v0.42.0`, `e118c6aa`, `audit 47582`, blank ASK `""`): **LIVE (`0/2`, awaiting Run 28)**.
4. Run 26 `K3` (`Mark 7:8, 7:13`, `Colossians 2:8`): **PASS (`1/2`)**; Run 24 `K5` (`Luke 2:4` & `Luke 1:27`): **`Luke 2:4` CLOSED YES (`2/2`), `Luke 1:27` PASS (`1/2`)**.
5. Oracle argument gaps (`K2` `G4905` gloss answer, `K3` `Romans 9:5`, `K4` `Luke 1:56` & `Genesis 38:24-25`): **OPEN**.
6. Live model/provider failures (`B6` / `ASK 427` `4x 660s` timeouts & unpriced calls): **OPEN**.
7. Non-4L engine backlog (`B7`, `PANEL_RESERVE_SUB` `tried_seats`, `W4 N1` `E-PREM` `layRulCards`, Amazon Ergo 1.0 mid-debate backfill, Member Synthesis, Oracle Round/Closing prompts, Judge/Enforcer training-knowledge ban): **OPEN -- SCOPED FOR WAVE AG** (`#3221..#3223` after operator lifted four-layer-only lock at `13:58 CST`).

---

## 10. WHAT WENT RIGHT

1. **Wave AE v9 (`v0.41.0`) Eliminated Unchecked Send-Back Flips, Silent Mutations, & `BUG-TS26-1` (`1/2`):** `0` silent mutations on uncured/held `E-4L`, `0` `BUG-TS26-1` false `[L3]` flags, `0` unchecked send-back flips on any counted seat, `0` `K1` quote-to-verse errors across `78` passed rows, and `spark 1449` (`83309`/`83321`) accurately caught.
2. **Wave AD v2 `BUG-TS25-2/-3/-5` Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Zero recurrences across Runs 26-27.
3. **Oracle Closed Run 26 `K3` (`Mark 7:8, 7:13`, `Colossians 2:8`) & Run 24 `K5` (`Luke 1:27` 16x), Forced Plain Defender Premise 6 Concession, & Achieved `100.00%` Sonnet True Cache (`77.50%` Overall):** `GPT-6.2 Sol` caught the Commitment 15 contradiction on all `7` paths, `712/713` round + `24/24` synthesis KJV matched verbatim, and `0` DB errors occurred.

---

## 11. WHAT WENT WRONG

1. **`checkL4TwoLayerFooting` Over-Hold (`BUG-R27-4L-1` / `B1`+`B2`) Blocked All `7` Commitment 15 Catches & Judges' Own `STANDS` Lines Went Unchecked (`B3`):** `189/318 (59.4%)` of `enforcer_check` rows were held on two-layer footing so `0` send-backs reached either counted judge, leaving `1447` and `1448` standing on `"does not compel"` / `"remains disputed"` despite counting Premise 6 `CONCEDED`. **Rule broken:** `Commitments 4, 13, 15` (**FIXED in live Wave AF v3 `v0.42.0`**).
2. **Multi-Line Blank-Line Cure Extraction & Zero-Layer `K-G4`/`K-SU`/`K-S3` Cure Bypasses (`BUG-R27-4L-2` / `B5`) + `8` Both-Readings Overrides (`B4`/`N1`):** Cut `glm54`'s layered cures to headings while stamping `7` zero-layer replies `CURED` and letting `8` both-readings `[L4]`s pass. **Rule broken:** `Commitment 13` (**FIXED in live Wave AF v3 `v0.42.0`**).
3. **False Strong's Strikes on `DR4` Grant Labels (`B7`) & `PANEL_RESERVE_SUB` `glm54` Retry:** `4` DR4 grant labels (`G1`, `G4`, `G11`, `G17`) were struck as false `[L2]` tags, and timed-out `glm54` retried in Alt Pass 1 (\$0.744401). **Rule broken:** Run 15 Wave Q `Q1` regression (`B7`) / `PANEL_RESERVE_SUB` `tried_seats` hygiene (**Queued for Wave AG**).
4. **Oracle `K2..K4` Argument Omissions & `DR1 Luke 1:35` Diff:** Omitted `Sight 1829`'s `G4905` `"not a KJV row"` answer (`K2`), `Romans 9:5` (`K3`), `Luke 1:56` & `Genesis 38:24-25` (`K4`), and had `1` `DR1 Luke 1:35` wording diff. **Rule broken:** `Commitment 12` (`Luke 1:35` diff); `NO RULE COVERS IT` (`K2..K4`).
5. **Four `660s` Timeouts (`B6` / `ASK 427`):** `qwen4max` (`46,920` chars), `glm54` reserve sub, `minimax4`, and `glm` timed out unpriced (`§30 INCOMPLETE`), leaving seat 3 unfilled (`2-0`). **Rule broken:** `ASK 427` / `operational_doc §30`.

---

## 12. SUGGESTED IMPROVEMENTS

- **Manual or Procedure Changes:** **NONE** (strictly locked; corpus hold stands).
- **Live Four-Layer Release (ALREADY SHIPPED & W4 VERIFIED -- Wave AF v3 `debate-engine-ts v0.42.0`, `e118c6aa`, `dpl_7SqBuvgfh6YHKyv3SKUU9isjjqjo`, `audit 47582`, `WALL-15574`, W4 Live Readback `WALL-15575 MATCH`):** Fixed `N1`, `K1`, `B1`, `B2` (100% topic-neutrally), `B3`, `B5`, and `WALL-15570 F1` -- ready for Run 28 live verification (`0/2`).
- **Next Separate Offline Wave -- Wave AG (Operator-Approved `13:58 CST` / `14:02 CST`, Scoped Read-Only at `#3222`/`#3223`, Strictly After Wave AF v3 Closes Cleanly):**
  1. Amazon Ergo 1.0 mid-debate grant/withdrawal backfill (`MID_DEBATE_GRANTS_R2` & `MID_DEBATE_GRANTS_R3`).
  2. Separate strictly agnostic Four-Layer **Member Synthesis** (zero Sights/Conclusions/Drift Guards).
  3. `PANEL_RESERVE_SUB` `tried_seats` persistence into `alt_tried` + `B7` `DR4` grant-label `stripGrantLabelsForStrongs` fix + `layRulCards`-aware symmetric `E-PREM` Send-Back/Gate `KEEP` check (`W4 N1`).
  4. Defense & Challenger Oracle Round/Closing prompt upgrades (opponent fault tracking, Round 1 core witness closing stamp, respectful judge reminder) + explicit training-knowledge ban across Initial Judge, Cure, Send-Back, and Gate prompts (0 cache-prefix regressions).

---

## 13. KNOWLEDGE BASE

NO new corpus entry proposed (`Sight 1829` already holds the `G4905` gloss answer; the strict corpus hold stands). Engineering lesson logged (`WALL-15568`/`15570`): four-layer footing checks must stay 100% topic-neutral (`DEF-WAF1-1`), quote-to-verse verification must never cross clause boundaries (`DEF-WAF1-2`), and multi-line cure extraction must handle blank-line headings cleanly (`BUG-R27-4L-2`).

---

## 14. FOR THE OPERATOR

1. **Wave AF v3 (`v0.42.0`) Is Live, W4-Verified (`WALL-15575 MATCH`), & Ready for Run 28:** `e118c6aa` (`dpl_7SqBuvgfh6YHKyv3SKUU9isjjqjo`, `audit 47582`, `WALL-15574`, W4 Fresh Live Readback `WALL-15575 MATCH` `14:21 CST`) closes all seven Run 27 four-layer defects (`N1`, `K1`, `B1`, `B2`, `B3`, `B5`, `F1`) and awaits Run 28 launch.
2. **Wave AG Read-Only Blueprint Complete (`#3222`/`#3223`):** Strictly separated from Wave AF v3; ready to build offline once you release it.
3. **Carried Open Questions:** (a) Run 24 `B3` / Run 27 `K1` contradiction send-back question: **WITHDRAWN / ANSWERED per Claude Erratum `WALL-15573` (`14:12 CST`) & the `2026-12-12 15:53 CST` ruling** (built symmetrically in Wave AF `B3`); (b) `Sight 32` span wording remains held under the corpus hold.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxm2n9zr-6lpxp96j` / `debate_results` `b805fddd-6d22-4487-bf88-1278a88a01f2` (`checkpoint created 2026-12-13 16:42:08+00 [10:42:08 CST]`, `updated 18:27:49+00 [12:27:49 CST]`, `data_class = 'study'`, `quarantine_reason = NULL`, wall-clock `105.7m`, `0` `debate_errors`; `debate_judgments`: `1447 sol HELD PROP-DEPENDENT(1) vs SELF-SUPPORTED(0) drv_uncured=0`, `1448 chatgpt HELD PROP-DEPENDENT(1) vs SELF-SUPPORTED(0) drv_uncured=0`, `1449 spark HELD SELF-SUPPORTED(0) vs SELF-SUPPORTED(0) drv_uncured=2 NOT COUNTED`; `panel_split = '2-0 (1 not counted: debate rule)'`, `underdetermined_seats = ["chatgpt:COLLISION","chatgpt:RESULT","sol:COLLISION","sol:RESULT"]`; `defender_served = 0`, `challenger_served = 42`, `guards_loaded = 30`; `debate_enforcer_log`: `443` rows `id 83187..83629` [`318` enforcer_check, `125` cure; Commitment 15 paths: `83346, 83385, 83429, 83431, 83498, 83499, 83500`; Close Enforcer: `83267`; both-readings: `83292, 83304, 83397, 83581..83584, 83594`; `glm54` cures: `83596..83611`; `spark` cures: `83309, 83311, 83313, 83315, 83318, 83321`; `chatgpt` cured: `83413`; pipe-`[L3]` rows: `83524, 83530, 83533, 83539, 83541, 83554, 83559`]; `call_costs`: `43/43` stored priced calls = \$7.830981 `§30 INCOMPLETE` [`4` timed-out `660s` calls unpriced], `i = 715,827`, `cr = 2,465,099`, `w1 = 503,566`, `w5 = 101,047`, `o = 624,134`, `77.50%` true cache / `65.12%` all-in; citations `712/713` round KJV [`1` diff `DR1 Luke 1:35`] + `24/24` synthesis KJV [`100.00%`], `166/181` `[L2]` counted [`2,654` source words, `754` lexicon entries, `53` Strong counts; `4` false `B7` DR4 grant strikes `G1`, `G4`, `G11`, `G17`]).
- **Live Stack Verified During Run 27:** Vercel Pro `truth-app-dashboard` **`debate-engine-ts v0.41.0`** (Wave AE v9 `58a158aea7e9ebca393d7fadd2a48d3eae38e766`, `dpl_9Ds3j6dmfKFUFw9oXpDpFNTEe8bB`, `manifest_sha256_16 = 3bc8180c7f951c38`, `audit 47560`, AG `@grader #3187 PASS`, Claude `WALL-15559 AGREED TO PUBLISH`, Live Publish `WALL-15560`, W4 Fresh Live Readback `WALL-15562 MATCH`). **Subsequent Live Release:** Wave AF v3 **`debate-engine-ts v0.42.0`** (`e118c6aa450c08869693412f2492d61a29de4e2f`, `dpl_7SqBuvgfh6YHKyv3SKUU9isjjqjo`, `manifest_sha256_16 = c7f9c382222dda16`, `audit 47582`, AG `#3220 PASS`, Claude `WALL-15572`, Publish `WALL-15574`, W4 Fresh Live Readback `WALL-15575 MATCH`).
- **Wall & Audit Receipts:** Wave AE v9 Publish `WALL-15560` (`audit 47560`); Launch `WALL-15561`; W4 Readback `WALL-15562 MATCH`; Complete `WALL-15563`; `WALL-15564` (`N1`/`K1`); Mobile UI Fix `WALL-15565` (`c5370cc2`, `audit 47567`); AG Audit `WALL-15566`; Claude AAR `WALL-15567` + Erratum `WALL-15573`; Wave AF Agreement `WALL-15568`; Wave AF v2 Review `WALL-15570`; Wave AF v3 Approval `WALL-15572`; Wave AF v3 Live Publish `WALL-15574` (`audit 47582`); W4 Fresh Live Readback `WALL-15575 MATCH` (`14:21 CST`).
