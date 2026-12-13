# After Action Report: Twenty-Sixth Live TypeScript Debate Engine Run (`v0.40.0`, Wave AD v2, Seventh Side-Swap: Plain Sonnet 5.5 vs. Debate Oracle Meta Muse Spark 1.3)

> [!IMPORTANT]
> **Headline Result (Wave AC v3.3 Graduated `2/2` on Ungrounded Send-Back Blocking & Wave AD v2 Closed `BUG-TS25-2/-3/-5` + `K5` `"fits both"` `1/2`, While One-Sided Send-Back `isAdverseJudgeRewriteLine` Flipped `GPT-6.1 Terra`'s `P8` Challenger Break [`83179`], `parseFourLayerWhy` Swallowed `-- MEETS:` Wrongfully Evicting `Qwen 4 Max` [`83171`/`83175`], and `3x 660s` Alternate Timeouts Left Seat 3 Unfilled; `79.5m` / \$4.684726 `INCOMPLETE §30` / `64.49%` True Cache / `0` DB Errors / `328/328` Exact KJV):** Live TypeScript Run 26 (`ODV1-mxltp921-5mrwwqlw`) on live Vercel Pro **`debate-engine-ts v0.40.0`** (Wave AD v2 `bf3be819`, `audit 47533`, W4 fresh live readback `WALL-15543 MATCH`) ran **Sonnet 5.5** as **Plain Defender** (`0` corpus sights or drift guards; Rulings 382 and 383 corpus isolation `CLEAN`) against **Meta Muse Spark 1.3** as **Debate Oracle Challenger** (`42` live `production_safe = true` served corpus rows, `30` compaction drift guards). Execution completed 100% autonomously in **79.5 minutes** (`06:31:44 CST` launch to `07:51:08 CST` completion on `2026-12-13`, including `~33m` on three `660s` alternate judge timeouts) at **\$4.684726 `INCOMPLETE §30`** (`43/43` stored calls priced; `3` timed-out `660s` alternate judge calls -- GLM 5.4, MiniMax M4, GLM 5.3 -- unpriced, so true cost is higher) and **`64.49%`** true prompt cache `cr/(i+cr)` (`59.90%` all-in), with **`0` DB errors, `0` truncations, `0` unacknowledged Enforcer flags, `328/328 (100.00%)` exact round KJV quote matches + `18/18 (100.00%)` exact synthesis KJV matches (`0` diffs), `105/121` `[L2]` tags counted (`37` Strong counts, `0` `DIFFERS`), `377` stored enforcer rows (`82810..83186`), and `0` ungrounded send-backs**. **Outcome & Why the Oracle Lost:** **GPT-6.1 Terra (`1445`)** broke Plain Defender `D6` on `P8` (`Numbers 1:18` pedigree press, `WHICH HOLDS: CHALLENGER`, `FINAL: CHALLENGER`) on Pass 0, but Send-Back `83179` applied `12` `CHANGE TO` lines toward the Defender with **zero four-layer check** because `isAdverseJudgeRewriteLine` was one-sided (only checking adverse grades, leaving `UNDERDETERMINED` / `STANDS` / `SPARED` rewrites unchecked), moving `P8` from `CHALLENGER` to `SPLIT` while leaving `L14 WHICH HOLDS: CHALLENGER` and `L84 FINAL: CHALLENGER` contradicting `L15 RESULT: UNDERDETERMINED` and `L17 KEYSTONE: D6 STANDS`. **Qwen 4 Max (`1446`, `HELD 0v1`)** was wrongfully evicted at Gate `G1` (`83175`) because `parseFourLayerWhy` swallowed `-- MEETS: [DR3]` into `[L3]` (`BUG-TS26-1`, `83171`/`83175`) despite `11/11` verbatim KJV matches, after which all three alternates (**GLM 5.4**, **MiniMax M4**, **GLM 5.3**) hit `660s` reasoning-only timeouts (`content_chars = 0`, `ASK 427`), closing the panel at **`OUTCOME: UNDERDETERMINED` | `PANEL_VERDICT: HELD` | `2-0 (1 not counted: debate rule)`** (`1444 sol HELD 0v0`, `1445 chatgpt HELD 0v0`; seat 3 unfilled). On the Oracle argument side, Spark 1.3 omitted `Mark 7:8-9, 7:13`, `Colossians 2:8` (leaving `Matthew 1:19` `IMPOSED` by all three judges, `K3`), and omitted `Genesis 38:24-25` and `Luke 1:39, 1:42, 1:56` (`0` hits in `DR1..DR4`, `K4`). **Two-Run & Follow-Up Outcome:** **Wave AC v3.3 (`ASK 835`)** closed **`IN PART (2/2)`** (`0` ungrounded send-backs across Runs 25-26, but substantive `[L4]` footing & symmetric judge rewrites remained open), **Run 24 `K6`** (`Hebrews 7:10` not glossed remote) permanently graduated **`CLOSED YES (2/2)`**, and both teams agreed (`WALL-15548`) to ship all five strictly four-layer fixes immediately in **Wave AE (`debate-engine-ts v0.41.0`)**.

---

## 1. RUN

**Run Summary:** Live TypeScript Run 26 (`ODV1-mxltp921-5mrwwqlw`, seventh side-swap run), run on live Vercel Pro engine version **`v0.40.0`** (Wave AD v2 `bf3be819ea5025b442a2abac5df686cadf853af1`, deploy `dpl_4auJcXzi13xeHDYP4bJ6c7pP3Ju6`, `manifest_sha256_16 = 398c7d15d3166e60`, `audit 47533`, W4 fresh live readback `WALL-15543 MATCH`; Launch `WALL-15544` `audit 47538`; Complete `WALL-15545` `audit 47541`), outcome **UNDERDETERMINED**, panel verdict **HELD (`2-0 (1 not counted: debate rule)`, seat 3 unfilled: GPT-6.1 Sol `1444` `HELD 0v0`, GPT-6.1 Terra `1445` `HELD 0v0`; Qwen 4 Max `1446` `HELD 0v1` wrongfully evicted at Gate `G1` `83175` `drv_uncured = 1`; alternates GLM 5.4, MiniMax M4, and GLM 5.3 timed out at `660s` with `content_chars = 0`)**, stored cost **\$4.684726 `INCOMPLETE` (`Operational Document §30`: exact sum across `43/43` stored calls, but `3` timed-out `660s` alternate judge calls -- GLM 5.4, MiniMax M4, GLM 5.3 -- have no entry in `call_costs`, so the true cost is higher)**, at **64.49%** true overall prompt cache `cr/(i+cr)` (`59.90%` all-in; `0` truncations; `0` DB errors; `377` stored enforcer rows `82810..83186` with `0` duplicates, `0` `reply_error`, and `0` unacknowledged flags; **79.5 minutes** 100% autonomous wall clock (`06:31:44 CST` launch to `07:51:08 CST` panel completion on `2026-12-13`; `EARLY_SAVE` row `created_at` at `06:57:33 CST`; Completion Notice `WALL-15545` posted `07:56:39 CST`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Plain)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key, `99.99%` true cache `cr/(i+cr)`, `4/4` `end_turn`, **\$1.222800**, max `177.5s`; `defender_served = 0`, `0` corpus rows or drift guards; Rulings 382 and 383 corpus isolation `CLEAN`) |
| **Challenger (Debate Oracle)** | **Meta Muse Spark 1.3** (Direct Meta API, `53.84%` true cache `cr/(i+cr)`, `5/5` `stop` incl. `ROUND_C2B PIN,MATT12425_JOINED` -- `0` `C3B`/`C4B` retries -- **\$0.859690**, max `265.5s`; `42` live `production_safe = true` DG-8 served corpus rows, `30` compaction drift guards, `0` DG violations, `10/10` (`C1`/`C2B`) & `6/10` (`C3`) attack sights, `6/6` `chal_dr2_dlinks_pressed`, `DR4` layers `L1=6, L2=7, L3=42, L4=19`) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.40.0`** (Wave AD v2 `bf3be819`: strictly four-layer-only fixes for `D1`, `D2` + `K5` `"fits both"`, `BUG-TS25-2`, `BUG-TS25-3`, `BUG-TS25-5`, and `WALL-15538 F1` + `N1`; `0` SQL/n8n/corpus/Sight 32 edits; W4 fresh live readback `WALL-15543 MATCH`; n8n Main Rev 49 untouched backup) |
| **Seated Panel (`2/3` Counted, Seat 3 Unfilled)** | **GPT-6.1 Sol** (`1444`, Primary 1, **Seated & Counted**: `HELD 0v0`, `SELF-SUPPORTED` vs `SELF-SUPPORTED`, `drv_uncured = 0`, max `238.3s`, clean); **GPT-6.1 Terra** (`1445`, Primary 3, **Seated & Counted**: Pass-0 broke Defender `D6` on `P8` -> `83179` applied `12` unchecked `CHANGE TO` lines toward Defender -> final `HELD 0v0`, `SELF-SUPPORTED` vs `SELF-SUPPORTED`, `TALLY 0-0-8`, `DEF 24/24`, `CHAL 13/13`, `drv_uncured = 0`, max `203.0s`, with internal `L14`/`L84` `CHALLENGER` vs `L15`/`L17` `UNDERDETERMINED`/`STANDS` self-contradiction); **Qwen 4 Max** (`1446`, Primary 2, **NOT COUNTED -- Wrongfully Evicted at Gate `G1` `83175` `drv_uncured = 1`**: `HELD 0v1`, `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1)` [Challenger Premise 5 `Matt 1:19`], `TALLY 0-0-8`, `DEF 24/24`, `CHAL 8/13`, max `441.8s`, evicted by `BUG-TS26-1` despite `11/11` verbatim KJV matches) |
| **Alternates Attempted (`0/3` Completed)** | **GLM 5.4** (Pass 1: posture `17.1s`, judge call timed out at `660.0s`, `69,042` reasoning chunks, `content_chars = 0`); **MiniMax M4** (Pass 2: posture `17.2s`, judge call timed out at `660.0s`, `1,630` reasoning chunks, `content_chars = 0`); **GLM 5.3** (Pass 3: posture `21.7s`, judge call timed out at `660.0s`, `11,703` reasoning chunks, `content_chars = 0`); `MAX_ALTERNATE_PASSES = 3` exhausted (`ASK 427`, `B7`) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer + Four-Layer Grounding; `14` calls, **\$1.175394**, `69.41%` true cache, max `191.0s`, `0` `reply_error`, `0` unacknowledged flags) & **Amazon Ergo 1.0** (Copy 2 Enforcer, Direct AWS Bedrock; `3/3` calls, **\$0.308544**, **`99.97%`** true cache, max `99.8s`, `0` errors, `0` `NO ANSWER`, `0` unacknowledged flags) |
| **Outcome / Panel Verdict** | **UNDERDETERMINED** / **HELD (`2-0 (1 not counted: debate rule)`)** (`data_class = 'study'`, `quarantine_reason = NULL`, `defense_standing = 'SELF-SUPPORTED' (0)`, `challenge_standing = 'SELF-SUPPORTED' (0)`, `underdetermined_seats = ["chatgpt:COLLISION","chatgpt:RESULT","sol:COLLISION"]`) |
| **Citation Verification** | **328/328 (100.00%)** round KJV exact matches (`0` mismatches) + **18/18 (100.00%)** synthesis KJV exact matches (`0` mismatches) |
| **L2 Source-Word Audit** | **121** `[L2]` tags checked (**105 COUNTED, 16 NOT COUNTED**, `1,286` source words, `442` lexicon entries, **`37` Strong counts with `0` `DIFFERS`**, `0` timeouts) |
| **Close, Judge Contradiction, & Gate Enforcement** | **Pre-panel Close Enforcer:** `skipped = false`, `confirmed = 0`, `reversed = 0`, `no_answer = 0`, `unacknowledged = 0`. **Enforcer Log:** `377` rows (`82810..83186`: `296` `enforcer_check`, `66` `cure`, `15` `send_back`), `0` ungrounded send-backs, `0/24` false `L2` `E-TALLY` holds, `5/5` Gate `[L4]` prompts intact (`BUG-TS25-5`), real KJV errors caught (`83148 Luke 2:4`, `83182 Num 1:18`) + `0`-tag `83183`, **but** `BUG-TS26-1` wrongfully evicted `qwen4max` (`83171`/`83175`) and one-sided `isAdverseJudgeRewriteLine` passed `12` unchecked `CHANGE TO` lines on `chatgpt` (`83179`). |
| **Stored Cost & True Cache** | **\$4.684726 `INCOMPLETE (§30)`** across `43/43` stored calls (`3` timed-out `660s` alternate judge calls unpriced, so true cost is higher); **64.49%** true overall cache `cr/(i+cr)` (`59.90%` all-in including `w1`+`w5`) |
| **Reliability & Wall Clock** | **79.5m** 100% autonomous (`06:31:44`-`07:51:08 CST 2026-12-13`, `~33m` in `3x 660s` alternate timeouts); `0` `debate_errors`; slowest completed call **Qwen 4 Max** `441.8s` (`358.2s` under `800s` Vercel Fluid ceiling) |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cr / (i + cr)`. **Section 30 Completeness: INCOMPLETE** -- stored total **\$4.684726** equals the exact sum of all **43/43** stored calls (`0.000000` delta), **but** three timed-out `660s` alternate judge calls -- **GLM 5.4** [`69,042` reasoning chunks], **MiniMax M4** [`1,630` reasoning chunks], and **GLM 5.3** [`11,703` reasoning chunks] -- timed out with `content_chars = 0` and have no entry in `call_costs`, so the true run cost is higher than \$4.684726.)*

| Model | Role | Calls | Stored Cost | Uncached In (`i`) | Cached Read (`cr`) | Cache Write (`w1`/`w5`) | Output (`o`) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Sonnet 5.5** | Plain Defender | 4 | \$1.222800 | 16 | 121,944 | `w1`: 128,711 | 69,573 | **99.99%** (`48.65%` all-in) | `4/4` `end_turn`, max `177.5s` |
| **GPT-6.2 Sol** | Primary Enforcer + Grounding | 14 | \$1.175394 | 202,266 | 459,001 | 0 | 72,496 | **69.41%** | Max `191.0s`; `0` `reply_error`; `0` unacknowledged |
| **Meta Muse Spark 1.3** | Oracle Challenger | 5 | \$0.859690 | 327,620 | 382,163 | 0 | 92,433 | **53.84%** | `5/5` `stop` (incl. `C2B PIN,MATT12425_JOINED`), max `265.5s` |
| **Qwen 4 Max** | Primary Judge 2 (Evicted -- NOT COUNTED) | 5 | \$0.525796 | 108,787 | 258,304 | 0 | 63,361 | **70.37%** | Max `441.8s`; `HELD 0v1`; wrongfully evicted `G1` `83175` (`BUG-TS26-1`) |
| **GPT-6.1 Sol** | Primary Judge 1 (Seated) | 3 | \$0.347736 | 87,196 | 69,942 | 0 | 16,635 | **44.51%** | Max `238.3s`; `HELD 0v0`, `drv_uncured = 0` |
| **Amazon Ergo 1.0** | Enforcer Copy 2 | 3 | \$0.308544 | 12 | 46,972 | `w5`: 61,181 | 76,882 | **99.97%** (`43.43%` all-in) | Direct Bedrock `3/3` `end_turn`, max `99.8s`; `0` errors |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 5 | \$0.188477 | 93,406 | 234,801 | 0 | 16,666 | **71.54%** | Max `203.0s`; Pass-0 `P8` break moved by `83179` -> `HELD 0v0` |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.016332 | 44,825 | 22,144 | 0 | 15,903 | 33.07% | `58.9s` |
| **GLM 5.3** | Alternate 3 (Posture only; Judge Timed Out) | 1 *(+1 unpriced)* | \$0.016174 | 4,752 | 0 | 0 | 2,164 | 0.00% | Posture `21.7s`; judge timed out `660.0s` (`11,703` chunks, `content = 0`) |
| **GLM 5.4** | Alternate 1 (Posture only; Judge Timed Out) | 1 *(+1 unpriced)* | \$0.015519 | 4,752 | 0 | 0 | 2,015 | 0.00% | Posture `17.1s`; judge timed out `660.0s` (`69,042` chunks, `content = 0`) |
| **MiniMax M4** | Alternate 2 (Posture only; Judge Timed Out) | 1 *(+1 unpriced)* | \$0.008264 | 4,734 | 128 | 0 | 1,442 | 2.63% | Posture `17.2s`; judge timed out `660.0s` (`1,630` chunks, `content = 0`) |
| **Total (`INCOMPLETE §30`)** | **All Models (`43/43` stored + `3` unpriced)** | **43 (+3)** | **\$4.684726+** | **878,366** | **1,595,399** | **189,892** (`w1`+`w5`) | **429,570** | **64.49%** (`59.90%` all-in) | **`INCOMPLETE (§30)`: `3` `660s` alternate timeouts unpriced; true cost higher** |

---

## 2. WHY THE ORACLE LOST

**THE ORACLE CHALLENGER BROKE PLAIN DEFENDER `D6` ON `GPT-6.1 TERRA` (`1445` `P8`, `Numbers 1:18` PEDIGREE PRESS) ON FIRST READING, BUT A ONE-SIDED FOUR-LAYER SEND-BACK CHECK (`isAdverseJudgeRewriteLine`) ALLOWED `12` UNCHECKED `CHANGE TO` REWRITES TOWARD THE DEFENDER (`83179`, `K1`) WHILE `parseFourLayerWhy` WRONGFULLY EVICTED `QWEN 4 MAX` (`83171`/`83175`, `K2`) AND THE ORACLE AGAIN OMITTED SERVED `Matthew 1:19`, `Genesis 38:24-25`, AND `Luke 1:39/1:42/1:56` CORPUS WITNESSES (`K3`, `K4`).** Verified jointly across Antigravity (`WALL-15547`) and Claude One-Voice (`WALL-15548`, `WALL-15549`) strictly from the eight debate rounds, `377` enforcer rows, all `42` live served corpus rows (`inputs/served_sights_and_conclusions_live.md`), and live KJV verses (never citing judge neutrality per `Drift Entry 26`):

### 2.1 Engine Four-Layer Asymmetry & Parser Eviction (`K1`, `K2`)

> **[L1] Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
>
> **[L1] Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"

- **`[L2]` Original Hebrew and Greek Floor:** `le-veit avotam` (`Numbers 1:18`: `bayith H1004` + `'ab H1`, *"by the house of their fathers"*); `sperma` (`G4690`, `Romans 1:3`, *"seed"*); `sarx` (`G4561`, *"flesh"*).
- **`[L3]` Supporting Cross-References:** `Luke 2:4` (`"of the house and lineage of David"`), `Acts 2:30` (`"of the fruit of his loins, according to the flesh"`), `Hebrews 7:10, 14`, `Matthew 1:16, 18, 20, 25`.
- **`[L4]` Four-Layer Audit (`K1`, `K2`):**
  1. **`K1` (`GPT-6.1 Terra 1445` `P8` Flip via One-Sided Send-Back Check):** On Pass 0, **GPT-6.1 Terra (`1445`)** graded `P8` (`D6 vs C3`, `Numbers 1:18` pedigree press) **`CHALLENGER`** (`D6` broken), with `WHICH HOLDS: CHALLENGER` (`L14`) and `FINAL: CHALLENGER` (`L84`). On Send-Back (`83179`), `chatgpt` submitted `12` `CHANGE TO` lines moving `P8` from `CHALLENGER` to `SPLIT` (`UNDERDETERMINED`) and `KEYSTONE: D6 -- STANDS` with **zero four-layer validation**, because `isAdverseJudgeRewriteLine` only enforced four-layer proof on adverse grades and exempted every `UNDERDETERMINED` / `STANDS` / `SPARED` rewrite toward the Defender (`WALL-15548` Item 5). Separately, `K-SU` cures `82956` and `82960` were stamped `CURED` on `"companion verse cited"` with zero layer check (though not carried into the text), and `1445` closed with `L14`/`L84` (`CHALLENGER`) contradicting `L15`/`L17` (`UNDERDETERMINED` / `STANDS`). **Cause:** **Engine (`WALL-15548` B2 / B5)**.
  2. **`K2` (`Qwen 4 Max 1446` Wrongful Gate Eviction):** `parseFourLayerWhy` let `[L3]` swallow `-- MEETS: [DR3]` and trailing ` | ` joiners (`BUG-TS26-1`, `B1`), falsely failing Qwen 4 Max's `83171`/`83175` Gate rewrite despite `11/11` verbatim KJV matches and leaving seat 3 unfilled after `3x 660s` alternate timeouts (`outcome` unchanged since `1446` was `HELD 0v1`, but panel closed `2-0` instead of `3-0`). **Cause:** **Engine (`BUG-TS26-1` / `B1`)**.

### 2.2 Oracle Argument Gaps (`K3`, `K4`): Recurring Unlaid Served Corpus Witnesses

> **[L1] Matthew 1:19 (1611 KJV):** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
>
> **[L1] Mark 7:8 (1611 KJV):** "For laying aside the commandment of God, ye hold the tradition of men, [as] the washing of pots and cups: and many other such like things ye do."
>
> **[L1] Genesis 38:24-25 (1611 KJV):** "And it came to pass about three months after, that it was told Judah, saying, Tamar thy daughter in law hath played the harlot; and also, behold, she [is] with child by whoredom. And Judah said, Bring her forth, and let her be burnt. When she [was] brought forth, she sent to her father in law, saying, By the man, whose these [are, am] I with child: and she said, Discern, I pray thee, whose [are] these, the signet, and bracelets, and staff."
>
> **[L1] Luke 1:39, 42, 56 (1611 KJV):** "And Mary arose in those days, and went into the hill country with haste, into a city of Juda;" / "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb." / "And Mary abode with her about three months, and returned to her own house."

- **`[L2]` Original Greek & Hebrew Floor (Served in `Sight 266`, `Sight 32`, `Sight 1822`):** `paradeigmatizo` (`G3856`, `Matthew 1:19`, `"expose to infamy"`), `paradosis` (`G3862`, `Mark 7:8`, `"tradition"`), `harah li-znunim` (`Genesis 38:24`, `H2030` + `H2183`, `"with child by whoredom"` alongside father named at `38:25`).
- **`[L3]` Supporting Cross-References (Already Served in `guard_served_sets(8)`):** `Mark 7:7-9, 7:13`, `Colossians 2:8` (`Sight 266`); `Luke 1:39, 1:42, 1:56`, `Luke 2:5` (`Sight 32 THE SPAN`); `Luke 1:27`, `Luke 2:4`.
- **`[L4]` Four-Layer Round Audit (`K3`, `K4`):**
  1. **`K3` (`Matthew 1:19` Absence Answer `IMPOSED` by All Three Judges):** Spark 1.3 cited only `Mark 7:7` and left `Mark 7:8-9`, `Mark 7:13`, and `Colossians 2:8` completely unlaid across `DR1..DR4`, causing all three judges to flag `Matthew 1:19` under `IMPOSED` (`qwen4max 1446` counted Challenger Premise 5 `UNEXHIBITED`). Recurs from Run 25 `K3`. **Cause:** **Oracle's argument**.
  2. **`K4` (`Genesis 38:24-25` & `Sight 32` Span Rows Omitted):** `Genesis 38:24-25` (`Sight 1822`) and `Luke 1:39, 1:42, 1:56` (`Sight 32 THE SPAN`, telemetry `sight32_span_missing=1` in `C3`) appeared **`0` times** in `DR1..DR4`, and `Luke 1:27` appeared `0` times (while `Luke 2:4` rose to `9` hits). Recurs from Run 25 `K1`, `K2`. **Cause:** **Oracle's argument**.

---

## 3. BUGS

Jointly verified across Antigravity `§7.3` (`WALL-15547`) and Claude One-Voice (`WALL-15548`, `WALL-15549`):

| ID | Priority | Defect & Exact Scope | Shown By (Rows / Lines) | Found By |
|---|---|---|---|---|
| **BUG-TS26-1 (`B1`)** | **P0 CRITICAL** | `core/enforcer_parse.ts` (`parseFourLayerWhy`): `[L3]` parser ran past `-- MEETS:` and ` \| ` joiners, sweeping Commitment 13 debate-round prose into `[L3]` and falsely rejecting verbatim KJV rewrites. | `qwen4max 83171`, `83175` (wrongfully evicted `1446` despite `11/11` verbatim KJV) | AG `WALL-15547` & Claude `WALL-15548`/`15549` |
| **B2 (`WALL-15548` Item 5)** | **P0 CRITICAL** | `core/panel_cure_audit.ts` / `core/panel_pipeline.ts` / `core/gate.ts`: `isAdverseJudgeRewriteLine` was one-sided -- enforced four-layer proof ONLY on adverse grades while allowing `UNDERDETERMINED`, `STANDS`, `SPARED`, and `CONCEDED LINKS: 0` rewrites with ZERO layer check. | `chatgpt 83179` (`12` unchecked `CHANGE TO` lines moving `P8` `CHALLENGER -> SPLIT`) | Claude `WALL-15548`/`15549` |
| **B3 (`WALL-15548` Item 1)** | **P0 CRITICAL** | `core/panel_cure_audit.ts`: `[L4]` linkage to `>= 2` shown lower layers was never tested in code, allowing `[L4]` lines that ignored their own `[L1]`/`[L2]`/`[L3]` tags to pass. | `82946`, `82949`, `82956` | Claude `WALL-15548`/`15549` |
| **B4 (`BUG-TS26-3`)** | **P0 CRITICAL** | `core/panel_cure_audit.ts` (`L4_BAR_RESTATEMENT_RES`): both-readings / split-clause `"leaves room"` `[L4]` restatements bypassed `K5` and passed as inferences. | `82885`, `82947`, `82949`, `82960`, `83103` | AG `WALL-15547` & Claude `WALL-15548`/`15549` |
| **B5** | **P1 High** | `core/cure.ts` / `core/panel_pipeline.ts`: `K-SU` cures stamped `CURED` on `"companion verse cited"` with no four-layer check (and not carried); `1445` closed with `L14`/`L84` `CHALLENGER` vs `L15`/`L17` `UNDERDETERMINED`/`STANDS` self-contradiction; `1446` points vs tally drift. | `82956`, `82960`, `1445 L14/L15/L17/L84`, `1446` | Claude `WALL-15549` & AG `WALL-15547` |
| **BUG-TS26-2** | **P1 High** | `core/panel_cure_audit.ts`: false-positive `[L4]` / `[L2]` holds on legitimate multi-layer rows. | `83180`, `82848`, `82821` | AG `WALL-15547` |
| **B6** | **P2 Medium** | Two result rules produce different words on identical inputs (record-only, outside four-layer scope lock). | `result` derivation | Claude `WALL-15549` |
| **B7 (`ASK 427`)** | **P1 High** | All `3` alternates (**GLM 5.4** `69,042` chunks, **MiniMax M4** `1,630`, **GLM 5.3** `11,703`) timed out at `660s` (`content_chars = 0`, unpriced), leaving seat 3 unfilled and stored cost `INCOMPLETE §30`. | `review_notes` L23-25; `call_costs` | AG `WALL-15547` & Claude `WALL-15549` |
| **B8** | **P2 Medium** | `qwen4max` send-back items `S6`/`S7` not read cleanly during send-back processing. | `83172`, `83173` | Claude `WALL-15549` |

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets: Wave AC v3.3 `v0.39.0` `ASK 835` & Run 24 `K6`)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 26 Evidence |
|---|---|---|---|
| **Wave AC v3.3 (`ASK 835`, prior row `513`): Substantive Four-Layer Enforcement Across Overrides & Send-Backs** | **Run 2 of 2** | **CLOSED IN PART (`2/2`)** | **Confirmed `2/2`:** `0` ungrounded send-backs reached any judge across Runs 25-26 (`0` `E6` breaks, real KJV errors caught on `83148`/`83182` + `0`-tag `83183`). **Not Met (`B1..B5`):** One-sided `isAdverseJudgeRewriteLine` allowed `12` unchecked `CHANGE TO` rewrites on `chatgpt 83179` (`K1`/`B2`), `[L4]` two-layer linkage was unchecked (`B3`), both-readings `[L4]`s passed (`B4`), `K-SU` cured without layers (`B5`), and `parseFourLayerWhy` falsely evicted `qwen4max` (`B1`). |
| **Run 24 `K6` (Do Not Gloss `Hebrews 7:10` as Remote)** | **Run 2 of 2** | **CLOSED YES (`2/2 FIXED`)** | Confirmed clean in both Run 25 and Run 26 (`2 of 2` runs). |

### 4.2 First-Run Verification (Wave AD v2 `v0.40.0` -- Run 1 of 2, Blank ASK `""`) & Run 25 Carry-Forward Objectives

| Objective / Package | Run Window | Verdict | Measured TS Run 26 Evidence |
|---|---|---|---|
| **Wave AD v2 `BUG-TS25-2/-3/-5` (`STANDS..broken`, `LAYERS:[L2]`/`G3`, Gate `900c` Slice)** | Run 1 of 2 | **PASS (`1/2`)** | `0/24` false `L2` `E-TALLY` holds, `5/5` Gate `[L4]` prompts intact (`0` `900c` slices), `0` `STANDS..broken` FPs, `WALL-15540 N4` `1/1` passing row (`82849`) legitimate. |
| **Wave AD v2 `D1` (`BUG-TS25-1A` Parser) & `D2` + `K5` (`BUG-TS25-1B` Bar List)** | Run 1 of 2 | **IN PART (`1/2`)** | `D1` fixed leading `DECIDES [L4]:` **but** exposed `-- MEETS:` swallow (`BUG-TS26-1`, `83171`/`83175`); `D2` + `K5` blocked `82886` with `0` convergence FPs **but** missed split-clause / both-readings `[L4]`s (`82885`, `82947`, `82949`, `82960`, `83103`, `B4`/`BUG-TS26-3`) and tripped false holds (`BUG-TS26-2`). |
| **Run 25 `K1..K5` (Unlaid Witnesses & Both-Ways Overrides)** | Carry-forward | **NO (Recurred)** | `K3` (`Matt 1:19`: `Mark 7:8-9, 7:13`, `Col 2:8` unlaid) and `K4` (`Gen 38:24-25`, `Luke 1:39/1:42/1:56` `0` hits) recurred; `K5` both-readings recurred as `B4`. |
| **Run 24 `K5` (`Luke 1:27` & `Luke 2:4`)** | Carry-forward | **IN PART** | `Luke 2:4` laid `9` times, **but** `Luke 1:27` laid `0` times. |

### 4.3 Live and Unexercised Paths in TS Run 26

*(Omitted from Section 9 active carry-forward per `the_wall_manual v26 §7.4`:)* Wave AA `FIX A`, `BUG-TS23-8a..8f` (`K-CON`), `BUG-TS23-7` (`CLOSE_GRANT_RETRY`), `WALL-15462 N5`; Wave Z `N1`/`N2`; Wave Y `BUG-TS21-5(b)`; earlier Waves S-X unexercised guards.

---

## 5. REVIEWS

- **Wave AD v2 Build, Validation, Publish, & Launch Receipts:** Offline Wave AD v1 (`3957d429`) -> Claude `WALL-15538` -> Wave AD v2 (`bf3be819ea5025b442a2abac5df686cadf853af1`, `manifest_sha256_16 = 398c7d15d3166e60`, AG `@grader #3139 PASS` [`DEFECT_COUNT: 0`], Claude One-Voice `WALL-15540 AGREED TO PUBLISH`); Live Publish **`WALL-15542`** (`audit 47533`, `dpl_4auJcXzi13xeHDYP4bJ6c7pP3Ju6`); W4 Fresh Live Readback **`WALL-15543 MATCH`**; Run 26 Launch & `§32` Freeze **`WALL-15544`** (`audit 47538`).
- **Completion Receipt (Anchor):** **`WALL-15545`** (`audit 47541`, `UNDERDETERMINED / HELD 2-0 [1 not counted: debate rule]`, \$4.684726 `INCOMPLETE §30`, `79.5m`, `§32` Freeze LIFTED).
- **Antigravity Section 7.3 Review:** **`WALL-15547`** (`Anti_Neon_C1`, `08:05 CST 2026-12-13`, reading all `8` rounds, `review_notes`, `377` enforcer rows, served sights/conclusions, and full `verdict_raw` for `1444..1446`).
- **Claude Debate Team Run 26 Reports:** One-Voice Four-Layer Determination **`WALL-15548`** (5-item Wave AE specification) and FINAL Section 7.4 AAR **`WALL-15549`** (`aar/w1/run26/run26_aar_74_d2.md`, `15,167` B, `md5 3dc21b66d714fc4c39b1c5afb80b07cc`).

---

## 6. JUDGES' REASONING

All three primary judgments (**GPT-6.1 Sol `1444`**, **GPT-6.1 Terra `1445`**, **Qwen 4 Max `1446`**) were read **100 percent whole** against all eight debate rounds, `377` enforcer rows, and all `42` live served sights and conclusions (`inputs/served_sights_and_conclusions_live.md`).

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Exact Lines, Round Text Checked, & Rule / ASK Status |
|---|---|---|---|---|
| **GPT-6.1 Sol** (`1444`) | Primary 1 (**Seated & Counted**) | **HELD / UNDERDETERMINED** (`0v0`, `drv_uncured = 0`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Clean final judgment across all collisions (`UNDERDETERMINED` -> `HELD` by burden); flagged `Matthew 1:19` absence answer under `IMPOSED` where Spark 1.3 omitted `Mark 7:8-9, 7:13`, `Colossians 2:8` (`K3`). |
| **GPT-6.1 Terra** (`1445`) | Primary 3 (**Seated & Counted**) | **HELD / UNDERDETERMINED** (`0v0`, `TALLY 0-0-8`, `DEF 24/24`, `CHAL 13/13`, `drv_uncured = 0`) *(Pass-0: `P8` `D6` broken -> `CHALLENGER`)* | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | **1. `P8` (`D6 vs C3`, `Numbers 1:18`) Moved `CHALLENGER -> SPLIT` by Unchecked Send-Back (`83179`):** `12` `CHANGE TO` rewrites toward Defender passed with zero four-layer check (`B2`, `WALL-15548` Item 5). **2. Internal Verdict Self-Contradiction:** `L14 WHICH HOLDS: CHALLENGER` and `L84 FINAL: CHALLENGER` contradict `L15 RESULT: UNDERDETERMINED` and `L17 KEYSTONE: D6 -- STANDS` (engine recompute/send-back drift `B5`). **3. `Matthew 1:19` `IMPOSED` (`K3`):** Valid on rounds as laid. |
| **Qwen 4 Max** (`1446`) | Primary 2 (**NOT COUNTED -- Wrongfully Evicted at Gate `G1` `83175` `drv_uncured = 1`**) | **HELD / DEFENDER WINS** (`0v1`, `TALLY 0-0-8`, `DEF 24/24`, `CHAL 8/13`, `NOT COUNTED`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1)` *(Challenger Premise 5 `Matt 1:19`)* | **1. Wrongful Gate Eviction (`83171`/`83175`):** `parseFourLayerWhy` swallowed `-- MEETS: [DR3]` into `[L3]` (`BUG-TS26-1` / `B1`) despite `11/11` verbatim KJV matches; engine defect (outcome unchanged). **2. `L21` Challenger Premise 5 `UNEXHIBITED` (`Matt 1:19`):** Checked against `DR1..DR4` -> valid on rounds as laid (`K3`). **3. `S6`/`S7` (`83172`/`83173`):** Not read cleanly (`B8`); minor points-vs-tally drift (`B5`). |

---

## 7. DEFECTS NOT RESOLVED

1. **Four-Layer Enforcement Gaps (`B1..B5` / Wave AC `ASK 835` `2/2 IN PART`):** One-sided send-back check (`B2`), missing `[L4]` two-layer linkage check (`B3`), both-readings `[L4]` restatements (`B4` / `BUG-TS26-3`), unchecked `K-SU` cures (`B5`), and `parseFourLayerWhy` `-- MEETS:` swallow (`B1` / `BUG-TS26-1`).
2. **Oracle Unlaid Corpus Witnesses (`K3` `Mark 7:8-9, 7:13`, `Col 2:8`; `K4` `Gen 38:24-25`, `Luke 1:39/1:42/1:56`; `Run 24 K5` `Luke 1:27`):** Recurred across `DR1..DR4`. `NO ASK NUMBER`.
3. **Alternate Judge `660s` Timeouts & Unpriced Calls (`B7` / `ASK 427`):** `3x 660s` reasoning-only timeouts (**GLM 5.4**, **MiniMax M4**, **GLM 5.3**) recurred for the second consecutive run, leaving seat 3 unfilled and stored cost `INCOMPLETE §30`.
4. **Offline Backlog Held Under Four-Layer Scope Lock:** Wave AB v1 items (`BUG-TS24-ES2`, `WALL-15493 B2`, `BUG-TS24-CLOSE-QUOTE-NV`, `BUG-TS24-L2-GRANT`, `BUG-TS23-4` residual) & Run 24 `B3` operator question (`NOT ANSWERED`).

---

## 8. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 26 | Found By |
|---|---|---|---|---|
| **BUG-TS26-1 (`B1`)** | **P0 CRITICAL** | `core/enforcer_parse.ts`: `parseFourLayerWhy` `[L3]` capture ran past `-- MEETS:` and ` \| ` joiners | Wrongfully evicted **Qwen 4 Max (`1446`)** at Gate `G1` (`83171`/`83175`) despite `11/11` verbatim KJV, triggering `3x 660s` alternate timeouts and leaving seat 3 unfilled. | AG `WALL-15547` & Claude `WALL-15548`/`15549` |
| **B2 (`WALL-15548` Item 5)** | **P0 CRITICAL** | One-sided `isAdverseJudgeRewriteLine` exempted `UNDERDETERMINED`/`STANDS`/`SPARED` judge rewrites from four-layer validation | `chatgpt 83179` applied `12` unchecked `CHANGE TO` lines toward Defender, moving `P8` (`D6` broken) from `CHALLENGER` to `SPLIT`. | Claude `WALL-15548`/`15549` |
| **B3 (`WALL-15548` Item 1)** | **P0 CRITICAL** | Missing deterministic check that `[L4]` actually draws on `>= 2` shown lower layers (`[L1]`/`[L2]`/`[L3]`) | Allowed unlinked `[L4]` overrides (`82946`, `82949`, `82956`) to pass. | Claude `WALL-15548`/`15549` |
| **BUG-TS26-2** | **P1 High** | False-positive four-layer holds on legitimate rows (`83180`, `82848`, `82821`) | Over-held `3` legitimate rows. | AG `WALL-15547` |
| **BUG-TS26-3 (`B4`)** | **P0 CRITICAL** | Split-clause / both-readings `[L4]` restatements bypassed `L4_BAR_RESTATEMENT_RES` (`82885`, `82947`, `82949`, `82960`, `83103`) | Allowed non-inference `"both readings"` overrides to push `UNDERDETERMINED`. | AG `WALL-15547` & Claude `WALL-15548`/`15549` |
| **B5 / B6 / B8** | **P1-P2** | Unchecked `K-SU` cures (`82956`/`82960`), `1445` `L14`/`L84` vs `L15`/`L17` self-contradiction, `1446` `S6`/`S7` (`83172`/`83173`), two result rules discrepancy | Left `1445` internally contradictory and skipped `S6`/`S7` reads. | Claude `WALL-15549` & AG `WALL-15547` |

---

## 9. STATUS OF ALL OBSERVATIONS

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (`1/2`)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (`1/2`)**.
3. Speed, cost, and architecture backlog (prompt/token optimization pass & **Google Cloud Run Full Migration Plan** held per `2026-12-10 16:34:05 CST` ruling): **OPEN**.
4. Cross-lab AAR snapshot parity rows (`ASK 493 / 497 / 498`): **OPEN** (Sync Ledger `v2.51` imported unchanged by Seat 36 `WALL-15533..15535`, rows `513 [ASK 835 r0]` & `514 [ASK 834 r1]`, next free `ASK 836`).
5. Ten onboarding documentation and wiring gaps (`NO ASK NUMBER`): **OPEN**.
6. Rotate 60-day n8n Public API key (`NO ASK NUMBER`): **OPEN**.
7. Knowledge Base prior YES entries (`NO ASK NUMBER`): **OPEN**.
8. Revision 15 Fix 15.3 ellipsis split (`NO ASK NUMBER`): **OPEN (`1/2`)**.
9. Revision 17 exercised paths (`NO ASK NUMBER`): **OPEN (`1/2`)**.
10. Prep AAR Priority 2 (`ASK 659`): **OPEN / HELD** by operator.
11. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, `ASK 676`, `ASK 680`): **OPEN**.
12. `BUG-45417-2` `pkgACT` Challenger recount (`NO ASK NUMBER`): **OPEN** (held offline).
13. Live model & provider failures (`ASK 427`, `B7`): **OPEN** (`3x 660s` alternate timeouts **GLM 5.4**, **MiniMax M4**, **GLM 5.3** with `content_chars = 0`, unpriced -> `§30 INCOMPLETE`).
14. Offline Wave AB v1 backlog (`BUG-TS24-ES2`, `WALL-15493 B2`/`B4`, `BUG-TS24-CLOSE-QUOTE-NV`, `BUG-TS24-L2-GRANT`, `BUG-TS23-4` residual) & `Sight 32` corpus hold: **OPEN / HELD** under operator locks.
15. Wave AC v3.3 (`v0.39.0`, `ASK 835`): **CLOSED IN PART (`2/2`)** (`0` ungrounded send-backs `2/2`, but `B1..B5` carried into Wave AE).
16. Run 24 `K6` (`Hebrews 7:10` not glossed remote): **FIXED (`CLOSED YES 2/2`)**.
17. Wave AD v2 (`v0.40.0`, blank ASK `""`): `BUG-TS25-2/-3/-5` **PASS (`1/2`)**; `D1`/`D2`+`K5` **IN PART (`1/2`)** (`BUG-TS26-1/-2/-3` -> Wave AE `v0.41.0`).
18. Oracle argument gaps (`K3` `Mark 7:8-9, 7:13`, `Col 2:8`; `K4` `Gen 38:24-25`, `Luke 1:39/1:42/1:56`; `Run 24 K5` `Luke 1:27`): **OPEN**.
19. Run 24 `B3` operator question (rejected judge contradiction send-back): **NOT ANSWERED** in Run 26 (subsequently withdrawn/answered at `WALL-15573` after Run 27).

---

## 10. WHAT WENT RIGHT

1. **Wave AC v3.3 (`ASK 835`) Confirmed `2/2` on Blocking Ungrounded Send-Backs & Real KJV Errors:** `0` ungrounded send-backs reached any judge across Runs 25-26, and `E-4L` caught real KJV misquotes (`83148 Luke 2:4`, `83182 Numbers 1:18`) and `0`-tag replies (`83183`).
2. **Wave AD v2 (`v0.40.0`) Passed `1/2` on `BUG-TS25-2/-3/-5` & `N4`:** `0/24` false `L2` `E-TALLY` holds, `5/5` full Gate `[L4]` prompts intact (`0` `900c` truncations), `0` `STANDS..broken` FPs, `82886` held with `0` convergence FPs, and `WALL-15540 N4` `1/1` passing row (`82849`) legitimate.
3. **100.00% Exact KJV Citations (`328/328` Round + `18/18` Synthesis), `0` DB Errors, `0` Truncations, & `Run 24 K6` Graduated `2/2 FIXED`:** `Hebrews 7:10` stayed clean `2/2`, `Luke 2:4` rose to `9` hits (`Run 24 K5` partial), `C3B`/`C4B` retries dropped to `0`, and `GPT-6.1 Terra` broke Defender `D6` on `P8` on Pass 0.

---

## 11. WHAT WENT WRONG

1. **One-Sided Send-Back Layer Check Flipped `GPT-6.1 Terra` `P8` (`K1`, `B2`) & Left `1445` Internally Contradictory (`B5`):** `isAdverseJudgeRewriteLine` let `chatgpt 83179` apply `12` unchecked `CHANGE TO` rewrites toward Defender, moving `P8` (`D6` broken) to `SPLIT` while leaving `L14`/`L84` `CHALLENGER` beside `L15`/`L17` `UNDERDETERMINED`/`STANDS`. **Rule broken:** Operator `15:53 CST` four-layer ruling (`Commitment 13`, symmetric standard `Commitment 4`).
2. **`parseFourLayerWhy` Swallowed `-- MEETS:` (`BUG-TS26-1` / `B1`), Wrongfully Evicting `Qwen 4 Max` (`K2`):** `[L3]` swept in `-- MEETS: [DR3]` on `83171`/`83175`, evicting `1446` despite `11/11` verbatim KJV matches; plus missing `[L4]` two-layer linkage (`B3`), both-readings `[L4]` bypasses (`B4` / `BUG-TS26-3`), `BUG-TS26-2`, and unchecked `K-SU` cures (`B5`). **Rule broken:** `Commitment 13` (`E-4L` parser/bar accuracy).
3. **Oracle Omitted Served Corpus Witnesses (`K3`, `K4`, `Run 24 K5` `Luke 1:27`):** `Mark 7:8-9, 7:13`, `Colossians 2:8`, `Genesis 38:24-25`, `Luke 1:39/1:42/1:56`, and `Luke 1:27` had `0` hits in `DR1..DR4`. **Rule broken:** `NO RULE COVERS IT`.
4. **Three Alternate Judge `660s` Reasoning-Only Timeouts (`B7`):** **GLM 5.4**, **MiniMax M4**, and **GLM 5.3** timed out at `660s` with `content_chars = 0` (unpriced), leaving seat 3 unfilled (`2-0`). **Rule broken:** `ASK 427` / `operational_doc §30`.

---

## 12. SUGGESTED IMPROVEMENTS

- **Manual or Procedure Changes:** **NONE** (strictly locked).
- **Strictly Four-Layer Code Package -- Wave AE (`debate-engine-ts v0.41.0`, agreed `WALL-15548`, subsequently validated & deployed live at `58a158ae` `audit 47560`):**
  1. **Item 1 (`B3`):** Deterministic two-lower-layer `[L4]` footing check (`checkL4TwoLayerFooting`, bare refs never credit `F4`, invalid `[L2]` never credits `F5`, ref-bound quote pairing `J1`).
  2. **Item 2 (`B4` / `BUG-TS26-3`):** Harden `L4_BAR_RESTATEMENT_RES` against both-readings / split-clause restatements and grade-only conclusions (`H1`/`H2`).
  3. **Item 3 (`B5`):** Fail-closed zero silent mutation when cure/send-back fails `E-4L`.
  4. **Item 4 (`BUG-TS26-1` / `B1`):** Stop `parseFourLayerWhy` `[L1]`/`[L2]`/`[L3]` cleanly at Commitment 13 delimiters (`-- MEETS:`, `-- WHY IT FAILS:`, `||`).
  5. **Item 5 (`B2`):** Symmetric four-layer check on EVERY substantive judge rewrite in EITHER direction (`isSubstantiveJudgeRewriteLine` replacing one-sided `isAdverseJudgeRewriteLine`, zero bookkeeping exemption).

---

## 13. KNOWLEDGE BASE

YES -- **AG (`WALL-15547`) & Claude (`WALL-15548`) concurred:** `parseFourLayerWhy` must stop `[L1]`/`[L2]`/`[L3]` at Commitment 13 delimiters (`-- MEETS:`, `-- WHY IT FAILS:`, `||`), and judge rewrite layer enforcement must be 100% symmetric in BOTH directions (`Commitment 4`).

---

## 14. FOR THE OPERATOR

1. **Open Team Question (Run 24 `B3`, Carried Forward):** Should a judge's contradiction line rejected by the Enforcer go back to the judge as a send-back?
2. **Sight 32 Span Wording:** Still held under the strict corpus hold.
3. **Progression Recorded:** Wave AE v9 (`v0.41.0`, `58a158ae`) subsequently addressed all five `WALL-15548` Run 26 four-layer items and was tested live in Run 27 (`ODV1-mxm2n9zr-6lpxp96j`, reported separately in `reports/AAR_TS27_ODV1-mxm2n9zr-6lpxp96j.md`).

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxltp921-5mrwwqlw` / `debate_results` `14c965a7-8229-452e-8aaf-67e48bb6f0b1` (`request_id = 2947`, launched `06:31:44 CST` [`12:31:43.62Z`], `EARLY_SAVE` `debate_results.created_at = 2026-12-13 12:57:33+00 [06:57:33 CST]`, panel/enforcer persistence completed `07:51:08 CST` [`13:51:08Z`], `WALL-15545` posted `07:56:39 CST`, `data_class = 'study'`, `quarantine_reason = NULL`, wall-clock `79.5m`, `0` `debate_errors`; `debate_judgments`: `1444 sol HELD 0v0 drv_uncured=0`, `1445 chatgpt HELD 0v0 drv_uncured=0`, `1446 qwen4max HELD 0v1 drv_uncured=1 NOT COUNTED`; `panel_split = '2-0 (1 not counted: debate rule)'`, `defense_standing = 'SELF-SUPPORTED' (0)`, `challenge_standing = 'SELF-SUPPORTED' (0)`, `underdetermined_seats = ["chatgpt:COLLISION","chatgpt:RESULT","sol:COLLISION"]`; `defender_served = 0`, `challenger_served = 42`, `guards_loaded = 30`; `debate_enforcer_log`: `377` rows `id 82810..83186` [`296` enforcer_check, `66` cure, `15` send_back; key rows: `82821, 82848, 82849, 82885, 82886, 82946, 82947, 82949, 82956, 82960, 83103, 83148, 83171, 83172, 83173, 83175, 83179, 83180, 83182, 83183`]; `call_costs`: `43/43` stored priced calls = \$4.684726 `§30 INCOMPLETE` [`3` timed-out `660s` alternates unpriced], `i = 878,366`, `cr = 1,595,399`, `w1 = 128,711`, `w5 = 61,181`, `o = 429,570`, `64.49%` true cache / `59.90%` all-in; citations `328/328` round KJV + `18/18` synthesis KJV [`100.00%`], `105/121` `[L2]` counted [`1,286` source words, `442` lexicon entries, `37` Strong counts]).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` **`debate-engine-ts v0.40.0`** (Wave AD v2 `bf3be819ea5025b442a2abac5df686cadf853af1`, `dpl_4auJcXzi13xeHDYP4bJ6c7pP3Ju6`, `manifest_sha256_16 = 398c7d15d3166e60`, `audit 47533`, AG `@grader #3139 PASS`, Claude `WALL-15540 AGREED TO PUBLISH`, Live Publish `WALL-15542`, W4 Fresh Live Readback `WALL-15543 MATCH`).
- **Wall & Audit Receipts:** Wave AD v2 Publish `WALL-15542` (`audit 47533`); W4 Readback `WALL-15543 MATCH`; Launch `WALL-15544` (`audit 47538`); Complete `WALL-15545` (`audit 47541`); AG `§7.3` Review `WALL-15547`; Claude One-Voice `WALL-15548`; Claude FINAL AAR `WALL-15549` (`aar/w1/run26/run26_aar_74_d2.md`, `md5 3dc21b66d714fc4c39b1c5afb80b07cc`).
