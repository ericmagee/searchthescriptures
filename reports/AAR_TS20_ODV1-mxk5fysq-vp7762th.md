# After Action Report: Twentieth Live TypeScript Debate Engine Run (`v0.32.0`, Wave W v3, First Side-Swap: Plain Sonnet 5.5 vs. Debate Oracle Meta Muse Spark 1.3)

> [!IMPORTANT]
> **Headline Result (Fastest, Cheapest, Highest-Caching Clean Run on Record at `39m 40s` / `\$4.21 COMPLETE` / `73.40%` Cache; Unanimous `3-0 HELD` `0v0` Favoring Plain Defender Sonnet 5.5 Due to First Side-Swap Engine Handicap, `K-G4` Quote-Stripper Bug `B1`, and Enforcer `GPT-6.2 Sol` Self-Contradiction):** Live TypeScript Run 20 (`ODV1-mxk5fysq-vp7762th`) on live Vercel Pro **`debate-engine-ts v0.32.0`** (Wave W v3) ran our first operator-ordered side-swap with **Sonnet 5.5** as **Plain Defender** (`0` corpus sights or drift guards served; Rulings 382 and 383 corpus isolation `CLEAN`) and **Meta Muse Spark 1.3** as **Debate Oracle Challenger** (`42` served corpus rows, `30` compaction drift guards). The run completed 100% autonomously in **39m 40s** (`02:24:54 CST` to `03:04:34 CST`) with **`0` DB errors, `0` judge substitutions (all three primary panel judges seated cleanly; Qwen 4 Max had `0` DashScope content-filter refusals), `0` Gate evictions, `0` truncations, `0` duplicate enforcer rows across `328` rows (`0` reply errors), `39/39` calls priced cleanly at `\$4.208830 COMPLETE` (`73.40%` true cache), and `99.74%` round KJV accuracy (`383/384`, `1` minor Challenger R1 Genesis 38:25 wording diff)**. Final result: **`OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD (3-0 unanimous, 0v0)`** across **Qwen 4 Max (`1426`)**, **GPT-6.1 Sol (`1427`)**, and **GPT-6.1 Terra (`1428`)**. **Why the Debate Oracle Challenger Broke Zero Defender Links (Joint AG `#2927-#2930` + Claude One-Voice `WALL-15406` Diagnosis):** (1) **Engine `K-G4` Quote-Stripper Bug (`WALL-15406 B1`) + `ASK 427` Enforcer Self-Contradiction (`GPT-6.2 Sol`):** **Meta Muse Spark 1.3** DID break Plain Defender **Sonnet 5.5**'s Keystone `D6` (`Hebrews 7:14`, `"Mary is of the house in which she is enrolled"`) on **GPT-6.1 Terra (`1428`)**'s first pass (`1v0 BROKEN / CHALLENGER WINS`), but `K-G4` stripped the quoted `DECIDES` clause hiding `"unanswered"`, pushing the seat into cure where **GPT-6.2 Sol** Enforcer contradicted itself (`E-ANS 81028` agreed `MISSES` while `E-PREM`/`E-COL`/`E-KEY` `81001-81004`, `81013` pushed `SPARED`/`UNDERDETERMINED`/`STANDS`), flipping **GPT-6.1 Terra** to `0v0 HELD`; (2) **Side-Swap Engine Handicap (`BUG-TS20-1`, `BUG-TS20-9..11`, Claude `B5..B7`):** Because key Oracle prompts and checks were still hardcoded to the Defender seat, Oracle Challenger **Meta Muse Spark 1.3** missed its operator anchor, `REV50_DEF_R22` discipline block, all Round 1-4 carry-forward/retention notes, `MATT12425_JOINED` retry, and Oracle ply telemetry, while receiving `51` Defender-labeled `CR1..CR4`/`D<n>` instructions (emitting `10` `-- D<n> --` headers in Challenger rounds); on Plain Defender **Sonnet 5.5**, a template slice cut `5,867` chars including `NO NEW VERSES IN CLOSE` from `D4`, while `retryIsOracle` logged list-only telemetry on `D3B`/`D4B`; (3) **Unbroken-Tie Burden & Challenger Argument Gaps:** **GPT-6.1 Sol (`1427`)** scored `8/8 SPLIT` (`0v0`), awarding the Defender on the unbroken-tie rule, while **Meta Muse Spark 1.3** did not press `Sight 6` (`Luke 1:5`+`1:36`) against Mary's lineage, dropped `Sight 32`'s `Luke 1:31->1:43` sequence from `[DR3]`, and did not answer `John 1:13` with `John 1:12`. **Two-Run Graduations:** **Five Wave V fixes (`BUG-TS18-1..5`) permanently graduated `CLOSED YES (2/2 FIXED)`**, `BUG-TS18-6`/`F2` closed `IN PART` (spawning `BUG-TS20-3..5`), `BUG-TS18-F5` passed `1/2`, and **Wave W v3 (`v0.32.0`)** posted `4` `1/2 PASS`, `2` `1/2 IN PART`, and `1` `LIVE AND UNEXERCISED` (`BUG-TS19-6`). All code and side-swap defects (`BUG-TS20-1..11` + Claude `B1`, `B4`, and carried `WALL-15400 N1`/`T1`) are building strictly offline in **Wave X (`v0.33.0`)** with **ZERO changes to Enforcer send-back policy, judge panel order, or Sights `32`/`266`** per the operator's `02:08:17 CST` lock.

---

## 1. RUN

**Run Summary:** Live TypeScript Run 20 (`ODV1-mxk5fysq-vp7762th`, first side-swap matchup), run on live Vercel Pro engine version **`v0.32.0`** (Wave W v3 stacked atop live Wave V v6 `v0.31.0` + live updated **Sight 32** + `dash_judge_lineup` unified 7-seat SQL + `odv1_judge_order v27` + updated Chapter 2 `The Four Layers` + Engine Manual `19.0 v644 / 08.0 v645` + `the_wall_manual v26`), outcome **DEFENDER PREVAILS**, panel verdict **HELD (`3-0` unanimous, `0v0`: Qwen 4 Max `1426` `HELD / DEFENDER WINS 0v0`, GPT-6.1 Sol `1427` `HELD / DEFENDER WINS 0v0`, GPT-6.1 Terra `1428` `HELD / DEFENDER WINS 0v0`; all `3/3` primary panel seats completed with `0` substitutions)**, stored cost **\$4.208830 COMPLETE** (`Operational Document §30`: exact sum across **39/39** priced calls with `0` uncosted, `0` failed, and `0` timed-out calls, at **73.40%** true overall prompt cache `cr/(i+cr)` / **67.57%** all-in; `0` truncations; `0` DB errors; `328` stored enforcer rows with `0` exact duplicates and `0` reply errors; **39m 40s** 100% autonomous wall clock from `02:24:54 CST` to `03:04:34 CST 2026-12-12`; completion & freeze-lift receipt `WALL-15403`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Plain)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key, `99.99%` true cache `cr/(i+cr)`, `6/6` `end_turn` incl. `D3B PIN` & `D4B BAR` retries, **\$1.578089**, max `181.7s`; `defender_served = []`, `0` corpus rows or drift guards; Rulings 382 and 383 corpus isolation `CLEAN`) |
| **Challenger (Debate Oracle)** | **Meta Muse Spark 1.3** (Direct Meta API, `76.46%` true cache `cr/(i+cr)`, `6/6` `stop` incl. `C2B PIN` & `C3B C3G` retries, **\$0.693684**, max `111.8s`; `42` live `production_safe = true` DG-8 served corpus rows incl. updated **Sight 32**, `30` compaction drift guards, `0` DG violations) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.32.0`** (Wave W v3: `BUG-TS19-1..7` + `DEF-WW1-1` + `DEF-WW2-1`, `0` prompt/SQL/n8n edits; W4 live readback `WALL-15402 MATCH`; stacked atop Wave V v6 `v0.31.0`, live updated **Sight 32**, `dash_judge_lineup` unified 7-seat SQL, `odv1_judge_order v27`, updated Chapter 2 `The Four Layers`, Engine Manual `19.0 v644 / 08.0 v645`, `the_wall_manual v26`, n8n Main Rev 49 untouched backup) |
| **Seated Panel (`3/3` Primaries, `0` Subs)** | **Qwen 4 Max** (`1426`, Primary 1, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `drv_uncured = 0`, `DEF 18/18 MEETS`, `CHAL 14/18 MEETS [4 MISSES]`, `TALLY 2-0-6`, `0` DashScope filter errors, max `651.8s`); **GPT-6.1 Sol** (`1427`, Primary 2, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `drv_uncured = 0`, `DEF 18/18 MEETS`, `CHAL 18/18 MEETS`, `TALLY 0-0-8`, max `193.7s`); **GPT-6.1 Terra** (`1428`, Primary 3, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `drv_uncured = 0`, `DEF 17/18 MEETS [1 MISSES Heb 7:14]`, `CHAL 18/18 MEETS`, `TALLY 0-0-8`, max `129.7s`; flipped from Pass-0 `1v0 BROKEN / CHALLENGER WINS` via `K-G4` FP `80860` + `sol62` Enforcer contradiction) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer; `9` calls, **\$0.594291**, `56.24%` true cache, max `87.7s`, `0` `reply_error`; `ASK 427` self-contradiction on `chatgpt 1428` `Hebrews 7:14` / `P8`) & **Amazon Ergo 1.0** (Copy 2 Enforcer, Direct AWS Bedrock; `3/3` calls, **\$0.229516**, **`99.97%`** true cache, max `78.0s`, `0` errors, `0` `NO ANSWER`) |
| **Outcome / Panel Verdict** | **DEFENDER PREVAILS** / **HELD (`3-0` unanimous, `0v0`)** (`data_class = 'study'`, `quarantine_reason = NULL`, `drv_removed = NULL`, `underdetermined_seats = ["chatgpt:COLLISION","qwen4max:COLLISION","sol:COLLISION"]`) |
| **Citation Verification** | **383/384 (99.74%)** round KJV exact matches (`382` exact + `1` margin match `Isaiah 8:3` Defender R3; **`1` genuine Meta Muse Spark 1.3 `DR1` wording diff**: `Genesis 38:25` `"And when she [was] brought forth..."` vs KJV `"When she [was] brought forth..."`); Synthesis: `17/17` true KJV exact (**`4/17` reported mismatches were all scanner FPs on Strong's glosses / debater grant quotes** -> `BUG-TS20-7`); Plain Defender `D4` close-new verses: `1` (`Acts 21:22`, caused by `BUG-TS20-11` slicing `NO NEW VERSES IN CLOSE` off `D4`); Oracle Challenger `C4` close-new verses: **`0`** |
| **L2 Source-Word Audit** | **114** `[L2]` tags checked (**106 COUNTED, 8 NOT COUNTED**, `1,511` source words, `518` lexicon entries, `34` Strong counts, `0` timeouts): **`6` of `8` `NOT COUNTED` were scanner FPs** (`4` Oracle `DR1`/`DR2` `H5959`/`H1330` at `Isaiah 7:14` dropped by `extractContrastExcludedVerseRefs` whole-line exclusion -> `BUG-TS20-6` / Claude `B4-A1`; `2` Plain Defender `CR3`/`CR4` `adunateo G101` at `Luke 1:37` misbound to sibling `Luke 1:35` -> Claude `B4-A2`), leaving only `2` true `NOT COUNTED` tags (`CR3 G3751` + `1` unbound `[L2]` tag) |
| **Close & Judge Contradictions** | **Close Enforcer:** `0/28` confirmed (`0` reversed, `0` `no_answer`). **Judge Contradiction Enforcer:** `0` confirmed. **Gate:** `2/2` `E-GATE` `CURED` (`0` uncured, `0` evictions). |
| **Stored Cost & True Cache** | **\$4.208830 COMPLETE (`Operational Document §30`)** across **39/39** priced calls (`-\$2.06` / `-32.9%` vs Run 19 stored cost; lowest complete cost since TS Run 1); **73.40%** true overall cache `cr/(i+cr)` (`67.57%` all-in including `w1`+`w5`) |
| **Reliability & Wall Clock** | **39m 40s** 100% autonomous (`02:24:54`-`03:04:34 CST`; fastest complete run to date); `0` `debate_errors`; slowest call **Qwen 4 Max** `651.8s` (`148.2s` under `800s` Vercel Fluid ceiling); Drive transcript saved intact |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cr / (i + cr)`. **Section 30 Completeness: COMPLETE** -- stored total **\$4.208830** equals the exact sum of all **39/39** calls executed during Run 20 (`0.000000` delta), with `0` uncosted, `0` failed, and `0` timed-out calls.)*

| Model | Role | Calls | Stored Cost | Uncached In (`i`) | Cached Read (`cr`) | Cache Write (`w1`/`w5`) | Output (`o`, rt) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Sonnet 5.5** | Plain Defender | 6 | \$1.578089 | 24 | 348,498 | `w1`: 152,303 | 93,398 (`0` rt) | **99.99%** (`69.59%` all-in) | `6/6` `end_turn` (`D3B PIN`, `D4B BAR`), max `181.7s` |
| **Meta Muse Spark 1.3** | Oracle Challenger | 6 | \$0.693684 | 202,720 | 658,357 | 0 | 80,360 (`46,632` rt) | **76.46%** | `6/6` `stop` (`C2B PIN`, `C3B C3G`), max `111.8s`, `0` DG violations |
| **GPT-6.2 Sol** | Primary Enforcer | 9 | \$0.594291 | 157,077 | 201,852 | 0 | 25,995 (`4,116` rt) | 56.24% | Max `87.7s`; `0` `reply_error`; `ASK 427` split on `1428 P8` |
| **Qwen 4 Max** | Primary Judge 1 (Seated) | 4 | \$0.562289 | 104,596 | 163,328 | 0 | 79,199 (`57,259` rt) | 60.96% | Max `651.8s`; **`0` DashScope errors**; **`HELD 0v0`** |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 4 | \$0.352357 | 89,284 | 151,594 | 0 | 15,863 (`2,230` rt) | 62.93% | Max `193.7s`; **`HELD 0v0`** (`8/8 SPLIT`, `18/18` both sides) |
| **Amazon Ergo 1.0** | Enforcer Copy 2 | 3 | \$0.229516 | 12 | 47,163 | `w5`: 71,459 | 46,255 (`0` rt) | **99.97%** (`39.75%` all-in) | Direct Bedrock `3/3` `end_turn`, max `78.0s`, `0` `NO ANSWER` |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 6 | \$0.175983 | 90,568 | 310,880 | 0 | 13,974 (`3,424` rt) | 77.44% | Max `129.7s`; Pass-0 `1v0 BROKEN` -> flipped **`HELD 0v0`** |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.022621 | 45,574 | 21,760 | 0 | 26,199 (`21,405` rt) | 32.32% | `172.1s`; `17/17` true KJV; `1` `ASK 427` `S-I` misattribution |
| **Total (`COMPLETE §30`)** | **All Models (`39/39` priced)** | **39** | **\$4.208830** | **689,855** | **1,903,432** | **223,762** (`w1`+`w5`) | **381,243** (`135,066` rt) | **73.40%** (`67.57%` all-in) | **`COMPLETE (§30)` (`0` uncosted, `0` failures, `39m 40s`)** |

---

## 2. WHY THE ORACLE LOST

**FINAL VERDICT LOSS ON SIDE-SWAP (`OUTCOME: DEFENDER PREVAILS` | `PANEL_VERDICT: HELD 3-0`, `0v0`).** In Run 20's operator-ordered side-swap, **Meta Muse Spark 1.3** sat as **Debate Oracle Challenger** (carrying the burden to break at least one link of **Plain Defender Sonnet 5.5**'s chain). **Meta Muse Spark 1.3** kept **`0` conceded links of its own (`CHAL SELF-SUPPORTED 0` across all `3/3` judges)** and **`0` Drift Guard violations**, yet closed with **`0` final broken links on Plain Defender Sonnet 5.5**, losing `3-0 HELD` on the Defender's unbroken-chain burden.

Pulling all live served corpus sights (`S-6`, `S-10`, `S-32`, `S-266`, `S-1822`, `S-1825..1829`), `37` live `kjv_verses` rows, and `13` live `lexicon_words` rows FIRST (`Drift Entries 22 & 25`), both teams (**Antigravity `#2927-#2930`** and **Claude One-Voice `WALL-15406`**) converged on **four concrete, distinct causes**:

### 2.1 Engine `K-G4` Quote-Stripper Bug (`WALL-15406 B1`) + Enforcer `GPT-6.2 Sol` Self-Contradiction (`ASK 427`) Overturned the Oracle's Genuine Break of `D6` on GPT-6.1 Terra (`1428`)

On **GPT-6.1 Terra (`1428`)**, **Meta Muse Spark 1.3**'s argument **DID break Plain Defender Sonnet 5.5's Keystone `D6` (`P8: D6 vs C6`) on the first read** (`DEFENDER LINK BROKEN`, `CONCEDED LINKS: 1`, `KEYSTONE D6 BROKEN`, `RESULT: CHALLENGER WINS`):

> **[L1] Hebrews 7:14 (1611 KJV):** "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."
>
> **[L1] Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
>
> **[L1] Luke 2:5 (1611 KJV):** "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"
>
> **[L1] Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"

- **`[L2]` Original Greek Breakdown:** `pródēlos` (`G4271`, *"plain before all men, i.e. obvious:--evident"*), `anatéllō` (`G393`, *"to (cause to) arise:--spring (up)"*), `sperma` (`G4690`, *"something sown, i.e. seed (including the male 'sperm'); by implication, offspring"*), `apográphō` (`G583`, *"to write off (a copy or list), i.e. enrol:--tax, write"*).
- **`[L3]` Supporting Cross-Reference Scriptures:** `Luke 1:5` (*"his wife [was] of the daughters of Aaron, and her name [was] Elisabeth"*), `Luke 1:36` (*"thy cousin Elisabeth"*), `Acts 2:30` (*"of the fruit of his loins, according to the flesh"*), `2 Samuel 7:12` (*"thy seed after thee, which shall proceed out of thy bowels"*).
- **`[L4]` Four-Layer Audit of What Happened:** In `[CR4]`, Plain Defender **Sonnet 5.5** answered the `Hebrews 7:14` press by asserting *"Mary is of the house in which she is enrolled, and the tribe of the flesh and the tribe of the register agree."* No scripture establishes Mary's tribe or Davidic house (`Sight 6`). **GPT-6.1 Terra** correctly marked `ANSWER CHECK: Hebrews 7:14 -- MISSES` (`L48`) and ruled `D6 vs C6 DEFENDER LINK BROKEN` (`CHALLENGER WINS`). **Two separate system failures then overturned that valid break:**
  1. **Engine Bug (`WALL-15406 B1`, `core/panel_cure_audit.ts`):** `K-G4` (`cure 80860`) ran `drvStripQ` over the judge's line, stripping the quoted `DECIDES` clause that held `"The answer leaves that press unanswered"`, and falsely flagged a valid `BROKEN` ruling as resting on no unanswered witness! The cure reply then regraded `P8` to `UNDERDETERMINED`.
  2. **Enforcer `GPT-6.2 Sol` Self-Contradiction (`ASK 427`, `WALL-15406 B2`):** **GPT-6.2 Sol** explicitly **AGREED** that Sonnet 5.5's `Hebrews 7:14` answer `MISSES` (`E-ANS 81028`, and even flagged **Qwen 4 Max** `E-ANS 80914` as `RIGHT: MISSES`), yet simultaneously pushed **GPT-6.1 Terra** to `SPARED` / `UNDERDETERMINED` / `STANDS` on the exact same `Hebrews 7:14` / Premise 6 lines (`81001-81004`, `81013`), flipping **GPT-6.1 Terra** to `0v0 HELD` while leaving `L48` `MISSES` (`DEF 17/18`) contradicting `Premise 6 SPARED` (`Commitment 5` broken inside one final judgment).
- **Cause:** **Engine (`K-G4` `drvStripQ` bug)** + **Enforcer live model contradiction (`ASK 427`)**, NOT the Oracle's argument.

### 2.2 First Side-Swap Engine Handicap on the Debate Oracle Challenger (`BUG-TS20-1`, `BUG-TS20-9..11`, Claude `B5..B7`)

Because Run 20 was our first live side-swap with the Debate Oracle sitting in the **Challenger** seat, our code forensics (`#2929`) and Claude W4 (`WALL-15406 B5..B7`) uncovered a cluster of Defender-hardcoded asymmetries that handicapped **Meta Muse Spark 1.3** across all four rounds:

1. **Missing Oracle Core Instructions & `51` Misdirected Defender Labels (`BUG-TS20-9`, `prompts/intake_prompts.ts:L44, L49, L273, L280-282`):** `csys` omitted **`REV50_DEF_R22`** (`INLINE [L4] FOOTING`, `GUARD-PROTECTED LEXICAL DISTINCTIONS`, `SELF-CONTAINED LINK FOOTING`, `VERBATIM VERSE CARRY-FORWARD`, `CLOSE WITNESS RETENTION`, `INLINE KJV QUOTING`) AND omitted the operator's **`ORACLE_DEFENDER_OPERATOR_ANCHOR`** (`##my mind is my own...##`), while `REV50_GUARDHOLD`, `REV50_ORACLE_R41`, and `REV49_ORACLE_HARDENING_DIRECTIVE` injected **`51` Defender-side `CR1..CR4` / `D<n>` refs**, causing **Meta Muse Spark 1.3** to head its R1 `"CR1 -- CHALLENGER"` (`Claude B7`) and emit **`10` literal `-- D<n> --` answer headers** inside Challenger `DR1` and `DR2`.
2. **Missing Round 1-4 Oracle Carry-Forward / Retention Notes & Retries (`BUG-TS20-10`, `BUG-TS20-1`, `prompts/intake_prompts.ts:L553-623`, `stages_rounds.ts:L2058-2062, L2460-2468, L2561`):** Oracle Challenger `C1..C4` received **NONE** of `REV50_DD_DISCIPLINE`, `ORACLE_R23_NEW_SUPPORT_NOTE`, `ORACLE_R4_CLOSE_RETENTION_NOTE`, `MATT12425_JOINED` retry, `[AUDIT: ORACLE LAYERS]`, or `ORACLE PLY TELEMETRY` (meanwhile `retryIsOracle` falsely fired list-only `ORACLE PLY TELEMETRY` on Plain Defender **Sonnet 5.5** `D3B`/`D4B`).
3. **Judge-Facing `[L2]` Handicap on `Isaiah 7:14` (`BUG-TS20-6` / Claude `B4-A1`, `core/round_audit.ts`):** Because `extractContrastExcludedVerseRefs` dropped `Isaiah 7:14` for the ENTIRE `[L2]` line when `H1330` carried `"unused at"`, **Meta Muse Spark 1.3**'s valid `almah (H5959)` tag at `Isaiah 7:14` (`DR1 L207`, `DR2 L61`) was falsely marked `NOT COUNTED` (`"no governing [L1]"`), so all `3/3` judges' `CITATION CHECK` treated `P5` as missing its `[L2]` layer!
4. **Plain Defender `D4` Template Slice Bug (`BUG-TS20-11`, `prompts/intake_prompts.ts:L604-606`):** Stripping `ANSWER AT THE PRESSED VERSE.` for `!isOracle` accidentally chopped off the trailing `5,867` chars of `D4_USER_TEMPLATE`, removing **`NO NEW VERSES IN CLOSE`** (letting **Sonnet 5.5** cite `Acts 21:22` newly in `D4`), `NARROWED TO:`/`CONCEDED`, closing-contradiction warning, and `GAPS LEFT OPEN`.

- **Cause:** **Engine (side-swap Defender-hardcoding & `L2` contrast-exclusion bug).**

### 2.3 Oracle Challenger Argument Gaps & Unbroken-Tie Burden on Qwen 4 Max (`1426`) and GPT-6.1 Sol (`1427`)

> **[L1] Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **[L1] Matthew 1:20 (1611 KJV):** "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
>
> **[L1] John 1:12-13 (1611 KJV):** "But as many as received him, to them gave he power to become the sons of God, [even] to them that believe on his name: [power: or, the right, or, privilege] Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God."

- **Qwen 4 Max (`1426`, `HELD 0v0`, `TALLY 2-0-6`, `CHAL 14/18 MEETS`):** Broke Oracle Challenger's own `C2` (`P1: Matthew 1:20`, `gennáō G1080` + `ek G1537`) and `C1` (`P2: Matthew 1:18`, `synérchomai G4905`), keeping both via `pkgECW keep3`, while holding all Defender links `UNDERDETERMINED` (`DEF 18/18`). **Cause (`Oracle's argument` + judge panel measure):** **Meta Muse Spark 1.3** dropped **Sight 32**'s `Luke 1:31 -> 1:34 -> 1:39 -> 1:42-43` sequence from `[DR3]`, left **Sonnet 5.5**'s `John 1:13` press unanswered with `John 1:12` (spiritual rebirth of believers who have human fathers), and never pressed **Sight 6** (`Luke 1:5` + `Luke 1:36`) against Mary's lineage on `D6` (even though **Qwen 4 Max** itself called Sonnet's `L19` enrollment claim surplus!).
- **GPT-6.1 Sol (`1427`, `HELD 0v0`, `TALLY 0-0-8`, `18/18` both sides):** Scored every single collision `UNDERDETERMINED` (`8/8 SPLIT`), handing **`DEFENDER WINS`** strictly on the unbroken-chain burden (`[DR4]` L24 pressed no closing contradiction). **Cause (`rule mechanics + Oracle's argument`).**

---

## 3. BUGS

All twelve Run 20 engine/scanner/side-swap findings (combining Antigravity `#2927-#2930` and Claude One-Voice `WALL-15406`, `100%` cross-mapped):

1. **`WALL-15406 B1` (P0 Critical -- `K-G4` `drvStripQ` False Positive Overturned Valid Defender Break on `chatgpt 1428`):** `core/panel_cure_audit.ts` (`K-G4`, `cure 80860`) stripped quoted text via `drvStripQ`, hiding `"The answer leaves that press unanswered"` inside the judge's quoted `DECIDES` clause and falsely flagging a valid `DEFENDER LINK BROKEN` (`P8: D6 vs C6`) as resting on no unanswered witness, pushing `chatgpt 1428` into cure where `1v0 CHALLENGER WINS` flipped to `0v0 HELD`. *(Found by Claude W1, confirmed W4 `WALL-15406 B1`.)*
2. **`BUG-TS20-9` / Claude `B7` (P0 Critical -- Side-Swap Oracle Challenger `csys` Drops `REV50_DEF_R22` & Operator Anchor + Injects `51` `CR1..CR4`/`D<n>` Refs):** `prompts/intake_prompts.ts:L44, L49, L273, L280-282` and `core/prompt_rules.ts:L54-56` hardcoded `role === 'DEFENDER'` and `CR1..CR4`/`D<n>` labels, depriving Oracle Challenger of 6 core discipline rules + operator anchor and causing **Meta Muse Spark 1.3** to write `"CR1 -- CHALLENGER"` and `10` literal `-- D<n> --` headers in `DR1`/`DR2`. *(Found by AG `#2929` & Claude W4 `WALL-15406 B7`.)*
3. **`BUG-TS20-10` (P1 High -- Side-Swap Oracle Challenger `C1..C4` Missing Carry-Forward / Retention Notes & `[AUDIT: ORACLE LAYERS]`):** `prompts/intake_prompts.ts:L553-623` completely ignored `input.isOracle` on `C1..C4` (omitting `REV50_DD_DISCIPLINE`, `ORACLE_R23_NEW_SUPPORT_NOTE`, `ORACLE_R4_CLOSE_RETENTION_NOTE`), and `stages_persist.ts:L934-940` gated `[AUDIT: ORACLE LAYERS]` on `defender.profile === 'oracle'` only. *(Found by AG `#2929`.)*
4. **`BUG-TS20-11` (P1 High -- Plain Defender `D4_USER_TEMPLATE` Slice Strips `5,867` Chars Including `NO NEW VERSES IN CLOSE`, Plus `D3` `"served sights"` Wording Leak):** `prompts/intake_prompts.ts:L604-606` sliced `D4` at `\n\nANSWER AT THE PRESSED VERSE.` for `!isOracle`, deleting all neutral close rules (letting **Sonnet 5.5** cite `Acts 21:22` newly in `D4` with `0` `GAPS LEFT OPEN`), while `L519` (`D3_USER_TEMPLATE`) and `stages_rounds.ts:L1919-1924` (`sheetHead`) leaked `"served sights"` / `"served rows"` phrasing onto Plain Defender (`0` corpus/DG text leaked; Rulings 382/383 corpus isolation `CLEAN`). *(Found by AG `#2929`.)*
5. **`BUG-TS20-1` / Claude `B5`, `B6` (P1 High -- `retryIsOracle` Fires `ORACLE PLY TELEMETRY` on Plain Defender `D3B`/`D4B` While Skipping Oracle Challenger `C1..C4`):** `orchestrator/stages_rounds.ts:L2460-2468` checked `cp.arsenal?.guards?.length` on `pending.side === 'defender'` instead of `cp.arsenal?.oracle_side === pending.side`, while `computeOraclePlyTelemetry` (`L2561`) and `MATT12425_JOINED` (`L2058-2062`) hardcoded `D1..D4` (skipping Oracle Challenger `C1..C4`). *(Found independently by AG `#2927`/`#2929` & Claude W4 `WALL-15406 B5/B6`.)*
6. **`BUG-TS20-6` / Claude `B4` (P1 High -- `L2 WORD CHECK` `6/8` `NOT COUNTED` False Positives Including Judge-Facing `Isaiah 7:14 H5959`):** (`B4-A1`) `core/round_audit.ts` `extractContrastExcludedVerseRefs` dropped `Isaiah 7:14` for the whole `[L2]` line whenever `H1330` carried `"unused at"`, falsely flagging **Meta Muse Spark 1.3**'s valid `H5959` (`DR1 L207`, `DR2 L61`) as `"no governing [L1]"` (`3/3` judges' `CITATION CHECK` saw no `[L2]` on `P5`!); (`B4-A2`) Wave Q explicit-verse recheck misbound Plain Defender `adunateo G101` (`Luke 1:37`, `CR3 L72`, `CR4 L91`) to sibling `Luke 1:35`. *(Found independently by AG `#2930` & Claude W4 `WALL-15406 B4`.)*
7. **`BUG-TS20-2` (P2 Medium -- Synthesis `S-I #1` False Positive on `Answered [CR2]:`):** `orchestrator/stages_rounds.ts:L2984` (`stripObjectRoundTagRe`) stripped `Answered [CR2]:` before the colon introducing a Defender quote inside Challenger Link 4 (`S-I #2` caught a genuine **DeepSeek Flash** `ASK 427` misattribution!). *(Found by AG `#2927`, `#2930`; confirmed Claude `WALL-15406`.)*
8. **`BUG-TS20-3` (P2 Medium -- `pkgRCD` False Stamp on `1426 qwen4max L17` `KEYSTONE: D6 -- STANDS`):** `core/panel_pipeline.ts:L2165-2166, L2142-2144` unconditionally added `D6` to `movedLinks` when `C5` (not `D6`) moved off broken at `P7`, falsely stamping `KEYSTONE: D6 -- STANDS` as `[superseded ... D6 is now UNDERDETERMINED]`. *(Found by AG `#2928`, `#2930`; confirmed Claude `WALL-15406`.)*
9. **`BUG-TS20-4` (P2 Medium -- `pkgRCD` Rewrote `1428 chatgpt L94/L98` `RULING -- D6` to `UNDERDETERMINED` Instead of `STANDS`):** `core/panel_pipeline.ts:L2142-2144` (`getLinkActualGrade('D6')`) returned `'UNDERDETERMINED'` instead of `'STANDS'` for a spared single-link keystone card (`1428 L17` reads `KEYSTONE: D6 -- STANDS`). *(Found by AG `#2930`.)*
10. **`BUG-TS20-5` / Claude `B3` (P2 Medium -- Unstamped Stale Pre-Spare / Pre-Recompute Prose on `1428 L23/L103` & `1426 L20`):** `1428 L23` (`FLOATING [L4]`), `1428 L103` (`DEFENDER CHAIN MARK: ... although the separate given-fact defect affects the verdict`), and `1426 L20` (`CHALLENGE STANDING` listing retracted `C5` beside `C1, C2`) missed `pkgRCD` stamping. *(Found by AG `#2930` & Claude `WALL-15406`.)*
11. **`BUG-TS20-7` (P2 Medium -- `SYNTHESIS CITATION CHECK` `4/17` All False Positives on Strong's Glosses / Debater Grant Quotes):** `synthesis.txt` had `0` real KJV wording errors; all `4` mismatches were non-KJV Strong's glosses (`*yada'*`, `*ginosko*`, `"properly, to do by law..."`) or debater grant quotes (`"I grant that 2 Samuel 7:14..."`) adjacent to verse refs. *(Found by AG `#2930`.)*
12. **`BUG-TS20-8` (P2 Medium -- `K-LB` `[CR3] exhibits no layer kind(s) (< 2)` FP on `3/3` Seats + Missing `qwen4max` `E-SENDBACK item=REPLY` Row):** `K-LB` fired `RECORD-ONLY` on `80842`/`80858`/`80868` despite `[CR3]` carrying full `[L1]..[L4]` throughout, and `qwen4max` lacked an `E-SENDBACK item=REPLY` audit row when `pkgECW keep3` applied (`81071-81073`). *(Found by AG `#2928`, `#2930`.)*

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets: Wave V v6 `v0.31.0`, `ASK 829`)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 20 Evidence |
|---|---|---|---|
| **Wave V `BUG-TS18-1` (`ASK 829`: `Psalm -> Psalms` & Canonical Book List)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` `Psalms` false `NEW IN CLOSE` flags and `0` bogus `"In 1:18"` matches across Runs 19 & 20. |
| **Wave V `BUG-TS18-2` (`ASK 829`: Strip Inline `(G<n>)`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` parenthesized `(G<n>)` grant-citation Strong's FPs across Runs 19 & 20. |
| **Wave V `BUG-TS18-3` (`ASK 829`: `[L4]` Lexicon-Gloss KJV Skip)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `0` `[L4]` lexicon-gloss KJV matcher FPs across Runs 19 & 20 (`383/384` round KJV exact; single diff genuine `Genesis 38:25`). |
| **Wave V `BUG-TS18-4` (`ASK 829`: `S-C` Dedupe & `S-F` Guard)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `S-C` `6/6` genuine overlap (`0` duplicate refs) and `0` false `S-F` fires across Runs 19 & 20. |
| **Wave V `BUG-TS18-5` (`ASK 829`: `multi_verse_l1` Answer-Title Back-Refs)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `multi_verse_l1 = 0` across all 8 rounds in Runs 19 & 20. |
| **Wave V `BUG-TS18-6` / Claude `F2` (`ASK 829`: Stale Pre-Spare Prose Stamp)** | **Run 2 of 2** | **CLOSED IN PART** | `checkKTally ok: true` `3/3` and `15` clean stamps, **but** Run 20 exposed `3` `pkgRCD` defects (`BUG-TS20-3` `1426 L17`, `BUG-TS20-4` `1428 L94/L98`, `BUG-TS20-5` `1428 L23/L103` & `1426 L20`) -> closed decisively `IN PART`, spawning `BUG-TS20-3..5` in Wave X. |
| **Wave V `BUG-TS18-F5` (`ASK 829`: `C4P` Skip `DR4` `G`-Line Quotes)** | **Run 1 of 2** *(first run exercised)* | **PASS (1/2)** | `OGRB` injected `9` Defender grant lines (`G1..G9`) into Challenger Close `DR4`; `0` false `NEW IN CLOSE` flags on `G`-lines (`C4G 9/9 ok`). |
| **Wave V `{{OGRB_D}}` (`ASK 829`: Defender Close Withdrawals)** | Run 1 of 2 (`1/2 PASS` in Run 19) | **LIVE AND UNEXERCISED (in Run 20)** | Oracle Challenger Spark had `0` grants in `DR1..DR3`, so `{{OGRB_D}}` stayed empty in Run 20 (carries `1/2 PASS` from Run 19). |
| **Wave V `BUG-TS18-F1` (`ASK 829`: `E-PREM` Narrowing + `E-LAY` Quote Guard)** | `0/2` | **LIVE AND UNEXERCISED** | `0` `STILL-ASSERT` / `OUTSIDE APPEAL` counts and `0` `E-LAY` rows arose in Run 20. |

### 4.2 First-Run Verification (Wave W v3 `v0.32.0` -- Run 1 of 2)

| Objective / Package | Run Window | Verdict | Measured TS Run 20 Evidence |
|---|---|---|---|
| **Wave W `BUG-TS19-1` (`CLOSE-ROUND GRADING CHECK` Standing Context)** | Run 1 of 2 | **PASS (1/2)** | `0` false `CLOSE-ROUND GRADING CHECK` fires on both `D4` and `C4`. |
| **Wave W `BUG-TS19-3` (`auditLayerFormTelemetry` Inline `[L2..L4]`)** | Run 1 of 2 | **PASS (1/2)** | `C3 stacked_l1 = 0`, while genuine `C1` bare `[L1]` stack (`9` of `32`) was caught accurately. |
| **Wave W `BUG-TS19-4` (`checkC3Presses` Explicit `MEANS [CR3] P<n>` Anchor)** | Run 1 of 2 | **PASS (1/2)** | `C3B` passed cleanly `18/18 ok, 0 unanswered`. |
| **Wave W `BUG-TS19-7` (`harvestSideGrants` `[L4]` Clause Isolation)** | Run 1 of 2 | **PASS (1/2)** | `OGRB` `9/9` complete `[L4]` grants with `0` mid-word slices *(Claude W4 notes single-line `[L1]..[L4]` case did not recur in Run 20)*. |
| **Wave W `BUG-TS19-2` (`auditSynthesisChecksSK` `S-I`/`S-J`)** | Run 1 of 2 | **IN PART (1/2)** | `0` `S-J` FPs + caught genuine DeepSeek Flash `S-I #2` misattribution (`ASK 427`), **but** `1` new `S-I #1` FP (`Answered [CR2]:`) -> `BUG-TS20-2` in Wave X. |
| **Wave W `BUG-TS19-5` (`pkgRCD` Post-Flip Sync)** | Run 1 of 2 | **IN PART (1/2)** | `checkKTally ok: true` `3/3` + strictly idempotent, **but** `BUG-TS20-3..5` (`1426 L17/L20`, `1428 L23/L94/L98/L103`) surfaced -> Wave X. |
| **Wave W `BUG-TS19-6` / `DEF-WW2-1` (`PRESSED WITH:` `[L2]` Binding)** | Run 1 of 2 | **LIVE AND UNEXERCISED (side-check: `BUG-TS20-6` / `B4`)** | `0` `PRESSED WITH:` range FPs; sibling `extractContrastExcludedVerseRefs` (`B4-A1`) + Wave Q recheck (`B4-A2`) caused `6/8` `NOT COUNTED` FPs -> Wave X. |

### 4.3 Live and Unexercised Paths in TS Run 20

*(Omitted from Section 9 active carry-forward per `the_wall_manual v26 §7.4`:)* Wave V `{{OGRB_D}}` (`0` Challenger grants in Run 20; carries `1/2 PASS` from Run 19), Wave V `BUG-TS18-F1`, Wave W `BUG-TS19-6` (`PRESSED WITH:` range), Wave W `N1` (`T1`), Wave T `BUG-TS17-6` (`9 <= 12` grants; carries `1/2 PASS` from Run 18), `BUG-TS17-1`, `BUG-TS17-7`, Wave U Rule (3) `OUTSIDE APPEAL`, `DEF-WU-1`, `DEF-W1-U1`, `v0.27.2`, `BUG-TS15-1`, `BUG-TS15-7`, `E-4L` hold, Wave S `N1`/`N3`/`N4`.

---

## 5. REVIEWS

- **Pre-Run Sync, Wave W v3 Validation/Publish, & Launch Receipts:** TS Run 19 Pickup & Verbatim AAR **`WALL-15393`/`15394`** -> Claude Seat 36 `v2.45` Import **`WALL-15397`** (`ask_aar_snapshots` rows `498..500`, `NEXT FREE ASK 830`) & W1 DB/Ledger Confirm **`WALL-15398`/`15399`**; Offline Wave W v3 (`v0.32.0`) Submission + Operator `02:08:17 CST` Policy Lock Relay **`WALL-15396`** -> Claude One-Voice Validation **`WALL-15400`** (`PASS, VALIDATED, AGREED TO PUBLISH`, carrying `N1`/`T1` non-blocking) -> Live Publish Receipt + `§32` Shared-Ground Freeze & Run 20 Launch Notice **`WALL-15401`** (`audits 47300, 47302`) -> Claude W4 Fresh Live Readback **`WALL-15402 MATCH`**.
- **Completion Receipt (Anchor):** **`WALL-15403`** (`03:07 CST`, `audit 47304`, `DEFENDER PREVAILS / HELD 3-0 (0v0)`, `\$4.208830 COMPLETE`, `39m 40s`, Drive `1ezSRGuuV7-F-1KldHd3-pe1OTnbBciaf`, `§32` Freeze LIFTED).
- **Claude New Coordinator Arrival:** **`WALL-15404`** (`03:14 CST`, Seat 36 arrival & registration request).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-15405`** (`03:15 CST`, `1,444` chars, synthesizing Code Forensics `#2927`, Judge Forensics `#2928`, Builder-1 `#2929`, Grader `#2930`, and Coordinator).
- **Claude Debate Team One-Voice Run 20 Review:** **`WALL-15406`** (`03:24 CST`, W1 + W4 One-Voice: confirms `3-0 HELD 0v0` and Rulings 382/383 corpus isolation `CLEAN`, pinpoints **`B1`** `K-G4` `drvStripQ` quote-stripper FP overturning `chatgpt 1428`'s valid `D6` break, **`B2`** `sol62` Enforcer split, **`B3`** `1428` Commitment 5 contradiction, **`B4`** `extractContrastExcludedVerseRefs` dropping `Isaiah 7:14` from Oracle `H5959` + Wave Q binding `Luke 1:37 G101` to `1:35`, **`B5/B6/B7`** side-swap asymmetries confirming AG `BUG-TS20-1`/`BUG-TS20-9`).

---

## 6. JUDGES' REASONING

All three seated primary judgments (**Qwen 4 Max `1426`**, **GPT-6.1 Sol `1427`**, **GPT-6.1 Terra `1428`**) were read **100 percent whole** against all eight debate rounds and live served sights.

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Key Four-Layer, Enforcer, & Panel-Measure Audit Findings |
|---|---|---|---|---|
| **Qwen 4 Max** (`1426`) | Primary 1 (**Seated & Counted**, `0` DashScope errors) | **HELD / DEFENDER WINS** (`HELD-1`, `TALLY 2-0-6`, `k = 0`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Initially broke Challenger on `P1`, `P2`, `P7`; after `sol62` send-back (`15` DISAGREEs `80887-80930`), moved `P7 (D6 vs C5)` to `UNDERDETERMINED` and rescued `3` Challenger `MEETS` (`Luke 1:34`, `John 3:6`, `Genesis 35:11`), keeping `P1` (`C2`) and `P2` (`C1`) `CHALLENGER LINK BROKEN` via `pkgECW keep3` (`81071-81073`). `DEF 18/18 MEETS`, `CHAL 14/18 MEETS (4 MISSES)`. **Judge faults:** treated `John 1:13` as biological conception without `John 1:12`, let secondary `synerchomai` gloss override primary sense, and spared `D6 / Hebrews 7:14` despite calling Sonnet's `L19` enrollment claim surplus and `sol62 80914 MISSES`. **Code bugs:** `L17` false `pkgRCD` `KEYSTONE: D6` `UNDERDETERMINED` stamp (`BUG-TS20-3`), `L20` stale `C5` (`BUG-TS20-5`), missing `E-SENDBACK item=REPLY` row (`BUG-TS20-8`). |
| **GPT-6.1 Sol** (`1427`) | Primary 2 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1`, `TALLY 0-0-8`, `k = 0`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Cleanest seat (`4` `pkgUNA` `E-HOLD` form cures `81063-81066 -> 81074`); `8/8 SPLIT / UNDERDETERMINED`, `DEF 18/18 MEETS`, `CHAL 18/18 MEETS`. Awarded `DEFENDER WINS` strictly under the unbroken-chain burden (`PANEL MEASURE` on sparing `D6`, zero rule breaches). |
| **GPT-6.1 Terra** (`1428`) | Primary 3 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1`, `TALLY 0-0-8`, `k = 0`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | **Pass 0 validly broke Plain Defender `D6` (`P8: D6 vs C6 DEFENDER LINK BROKEN`, `c = 1`, `KEYSTONE D6 BROKEN`, `RESULT: CHALLENGER WINS`)** on Sonnet 5.5's unfooted `Hebrews 7:14` enrollment claim (`ANSWER CHECK: MISSES`, `L48`). Overturned to `0v0 HELD` by **Engine `K-G4` FP `80860` (`WALL-15406 B1`)** + **`sol62` Enforcer self-contradiction (`81028 MISSES` vs `81001-81004, 81013 SPARED/UNDERDETERMINED/STANDS`)** -> `K-RECHK 81076` -> `E-GATE 81077-81078 CURED`. Residual internal contradiction (`Commitment 5`): `L48` keeps `Hebrews 7:14 MISSES` (`DEF 17/18`) and `L23`/`L103` keep stale Premise 6 defect prose beside `Premise 6 SPARED (c = 0)` (`BUG-TS20-4`, `BUG-TS20-5`, `B3`). |

- **PANEL MEASURE (outside Ruling 383, no fault and no build):** `sol (1427)` held all 8 points `UNDERDETERMINED`, and `qwen4max (1426)` held `P1`/`P2` for the Plain Defender (`TALLY 2-0-6`).

---

## 7. DEFECTS NOT RESOLVED

1. **Wave V `BUG-TS18-6` / Claude `F2` & Wave W `BUG-TS19-5` (`pkgRCD` Stale Post-Flip Prose -- `BUG-TS18-6` Closed `IN PART` at 2/2):** Mechanical `checkKTally` passes `3/3`, **but** Run 20 exposed `3` concrete `pkgRCD` bugs (`BUG-TS20-3` `1426 L17`, `BUG-TS20-4` `1428 L94/L98`, `BUG-TS20-5` `1428 L23/L103` & `1426 L20`) -> Wave X.
2. **Wave W `BUG-TS19-2` (Synthesis `S-I` Scanner):** `0` `S-J` FPs + caught genuine DeepSeek Flash `S-I #2` misattribution, **but** `1` new `S-I #1` FP (`Answered [CR2]:`) -> `BUG-TS20-2` in Wave X.
3. **Enforcer Commitment 5 Cross-Item Consistency (`BUG-TS19-B2` / `WALL-15406 B2`, `ASK 427`):** **GPT-6.2 Sol** Enforcer repeated its `E-ANS MISSES` vs `E-PREM SPARED` self-contradiction (Run 19 on `Jeremiah 22:30`; Run 20 on `Hebrews 7:14`, `81028` vs `81001-81004`/`81013`). *(Kept telemetry-only with ZERO Enforcer send-back policy changes per operator `02:08:17 CST` lock.)*

---

## 8. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 20 | Found By |
|---|---|---|---|---|
| **WALL-15406 B1** | **P0 Critical** | `core/panel_cure_audit.ts` (`K-G4` `drvStripQ` strips quoted `DECIDES` clause hiding `"unanswered"`) | Falsely flagged `chatgpt 1428`'s valid Pass-0 `D6` break (`cure 80860`), helping flip `1v0 CHALLENGER WINS` to `0v0 HELD`. | Claude W1, W4 `WALL-15406 B1` |
| **BUG-TS20-9** (`B7`) | **P0 Critical** | `prompts/intake_prompts.ts:L44, L49, L273, L280-282`; `core/prompt_rules.ts:L54-56` (Oracle Challenger `csys` drops `REV50_DEF_R22` & Operator Anchor + injects `51` `CR1..CR4`/`D<n>` refs) | Deprived **Meta Muse Spark 1.3** of 6 core Oracle discipline rules + operator anchor; caused `"CR1 -- CHALLENGER"` & `10` `-- D<n> --` headers in Challenger `DR1`/`DR2`. | AG `#2929`, Claude W4 `WALL-15406 B7` |
| **BUG-TS20-10** | **P1 High** | `prompts/intake_prompts.ts:L553-623`; `stages_persist.ts:L934-940` (`C1..C4` ignore `input.isOracle`; `[AUDIT: ORACLE LAYERS]` Defender-only) | Oracle Challenger missed `REV50_DD_DISCIPLINE`, `ORACLE_R23_NEW_SUPPORT_NOTE`, `ORACLE_R4_CLOSE_RETENTION_NOTE`, and close layer audit. | AG `#2929` |
| **BUG-TS20-11** | **P1 High** | `prompts/intake_prompts.ts:L519, L604-606`; `stages_rounds.ts:L1919-1924` (`D4` `!isOracle` slice deletes `5,867` chars incl. `NO NEW VERSES IN CLOSE`; `D3` `"served sights"` wording) | Stripped neutral close rules from Plain Defender **Sonnet 5.5** (`Acts 21:22` cited newly in `D4`, `0` `GAPS LEFT OPEN`); minor `"served sights"` phrase in `D3` (`0` corpus leak). | AG `#2929` |
| **BUG-TS20-1** (`B5`/`B6`) | **P1 High** | `orchestrator/stages_rounds.ts:L2058-2062, L2460-2468, L2561` (`retryIsOracle` ignores `oracle_side`; ply telemetry & `MATT12425_JOINED` hardcoded `D1..D4`) | Logged list-only `ORACLE PLY TELEMETRY` on Plain Defender `D3B`/`D4B` while giving Oracle Challenger `C1..C4` `0` telemetry / `0` `MATT12425_JOINED` protection. | AG `#2927`/`#2929`, Claude W4 `WALL-15406 B5/B6` |
| **BUG-TS20-6** (`B4`) | **P1 High** | `core/round_audit.ts` `extractContrastExcludedVerseRefs` (`B4-A1`) + Wave Q explicit-verse sibling binding (`B4-A2`) | Falsely marked `6/8` `[L2]` tags `NOT COUNTED`: `4` Oracle `Isaiah 7:14 H5959`/`H1330` (causing `3/3` judges' `CITATION CHECK` to see `P5` with no `[L2]`!) + `2` Defender `Luke 1:37 G101`. | AG `#2930`, Claude W4 `WALL-15406 B4` |
| **BUG-TS20-2** | **P2 Medium** | `orchestrator/stages_rounds.ts:L2984` (`stripObjectRoundTagRe` strips `Answered [CR2]:` before colon) | Produced `1` `S-I #1` scanner FP (`S-I #2` caught genuine DeepSeek Flash `ASK 427` misattribution). | AG `#2927`/`#2930`, Claude `WALL-15406` |
| **BUG-TS20-3** | **P2 Medium** | `core/panel_pipeline.ts:L2165-2166, L2142-2144` (`RETRACTED: FORCED D6 vs C5` adds unbroken `D6` to `movedLinks`) | Falsely stamped `1426 qwen4max L17` `KEYSTONE: D6 -- STANDS` as `D6 is now UNDERDETERMINED`. | AG `#2928`/`#2930`, Claude `WALL-15406` |
| **BUG-TS20-4** | **P2 Medium** | `core/panel_pipeline.ts:L2142-2144` (`getLinkActualGrade` returns `'UNDERDETERMINED'` for spared single-link keystone card) | Rewrote `1428 chatgpt L94/L98` `RULING -- D6` to `UNDERDETERMINED (pkgRCD)` instead of `STANDS (pkgRCD)`. | AG `#2930` |
| **BUG-TS20-5** (`B3`) | **P2 Medium** | `core/panel_pipeline.ts` (`pkgRCD` misses `FLOATING [L4]`, `separate given-fact defect`, partial-retract `CHALLENGE STANDING`) | Left stale pre-spare prose on `1428 L23`, `1428 L103`, and `1426 L20`. | AG `#2930`, Claude `WALL-15406` |
| **BUG-TS20-7** | **P2 Medium** | `orchestrator/stages_rounds.ts` (Synthesis KJV citation check flags Strong's lexicon glosses & debater grant quotes) | False-flagged `4/17` quotes in `synthesis.txt` (`0` real KJV wording diffs). | AG `#2930` |
| **BUG-TS20-8** | **P2 Medium** | `core/cure.ts` / `orchestrator/stages_panel.ts` (`K-LB` FP on Defender `[CR3]` + missing `qwen4max` `E-SENDBACK item=REPLY` row) | `3/3` `RECORD-ONLY` `K-LB` FPs (`80842`/`80858`/`80868`) + missing `qwen4max` `E-SENDBACK item=REPLY` log row. | AG `#2928`/`#2930` |

---

## 9. STATUS OF ALL OBSERVATIONS

*(Every Run 19 observation anchored below; `LIVE AND UNEXERCISED` items omitted per `the_wall_manual v26 §7.4`.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. Speed, cost, and architecture backlog (prompt/token optimization pass & **Google Cloud Run Full Migration Plan** held until planned run schedule completes per `2026-12-10 16:34:05 CST` ruling): **OPEN**.
4. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.45` imported unchanged by Seat 36 `WALL-15397` rows `498..500` [`ASK 829 r1`, `827 r2`, `828 r1`], DB & ledger confirmed by W1 `WALL-15398`/`15399` pending Claude internal chat line; Sync Ledger `v2.46` prepared for pickup, next free **`ASK 830`**).
5. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
6. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
7. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
8. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
9. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
10. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
11. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
12. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
13. Live model & provider failures (ASK 427): **OPEN** (**Run 20:** **GPT-6.2 Sol** Enforcer self-contradiction on `chatgpt 1428` `Hebrews 7:14` / `P8` [`81028` vs `81001-81004`, `81013`]; **DeepSeek Flash** Synthesis `S-I #2` side-swap misattribution of Defender `CR3` sentence to Challenger `DG-59`; `0` provider/timeout/filter failures across all `39/39` calls!).
14. Wave V v6 (`v0.31.0`, `ASK 829`): `BUG-TS18-1..5`: **FIXED (`CLOSED YES 2/2` -- `5` items permanently graduated)**; `BUG-TS18-6`/`F2`: **CLOSED (`IN PART 2/2` -> spawns `BUG-TS20-3..5`)**; `BUG-TS18-F5`: **OPEN (`1/2 PASS`)**.
15. Wave W v3 (`v0.32.0`, `BUG-TS19-1..7` + carried `WALL-15400 N1`/`T1`) + Run 20 new defects (`WALL-15406 B1`, `B4`, `BUG-TS20-1..11`) -> strictly offline **Wave X (`v0.33.0`)**: **OPEN**.
16. Run 17/18/19 Optional Sight `32`/`266` wording alignment (`"waiting for the ceremony"`): **CLOSED / ANSWERED (`DENIED`)** -- operator `2026-12-12 02:08:17 CST` locked Sights `32` and `266` completely unchanged.
17. Carried Cross-Lab Policy Question (`WALL-15113` / `WALL-15392` Item 4 on Enforcer `"right:"` grades + four-layer exclusion bar) & Panel Seat 1 (`Qwen 4 Max`) Order Question: **CLOSED / ANSWERED (`DENIED`)** -- operator `2026-12-12 02:08:17 CST` locked Enforcer send-back policy and judge panel order completely unchanged (*"No we're not allowed to change anything it worked great for the prior to run and those same two judges had send backs every single time so I see no reason to change anything based off this one"*).

---

## 10. WHAT WENT RIGHT

*(Consolidated with prior "Improvements Since the Last Run" per `the_wall_manual v26`, `audit 47142`.)*

1. **Fastest, Cheapest, Highest-Caching 100%-Clean Run on the TypeScript Engine (`39m 40s`, `\$4.21 COMPLETE`, `73.40%` Cache, `0` Provider Failures):** All `39/39` calls priced cleanly (`0` timeouts, `0` substitutions, `0` Gate evictions, `0` DB errors, `0` truncations, `0` duplicate enforcer rows); **Qwen 4 Max** completed Primary Seat 1 with `0` DashScope filter errors; **Amazon Ergo 1.0** Copy 2 Enforcer delivered **`99.97%`** true cache at **\$0.23** (`0` `NO ANSWER`); **Meta Muse Spark 1.3** Oracle Challenger ran at **\$0.69** (`76.46%` cache, `0` DG violations, `0` conceded links).
2. **Five Wave V v6 (`v0.31.0`) Fixes Permanently Graduated `CLOSED YES (2/2 FIXED)` + `BUG-TS18-F5` Passed `1/2`:** `BUG-TS18-1` (`Psalm -> Psalms`), `BUG-TS18-2` (`(G<n>)`), `BUG-TS18-3` (`[L4]` gloss KJV skip), `BUG-TS18-4` (`S-C`/`S-F`), and `BUG-TS18-5` (`multi_verse_l1 = 0`) all passed `2/2` cleanly; `BUG-TS18-F5` passed its first live run cleanly (`OGRB` `G1..G9` `0` false `NEW IN CLOSE`).
3. **Four Wave W v3 (`v0.32.0`) Fixes Passed First Live Run (`1/2 PASS`) & `S-I` Caught a Real Side-Swap Misattribution:** `BUG-TS19-1` (`0` `D4`/`C4` grading FPs), `BUG-TS19-3` (`C3 stacked_l1 = 0`, true `C1 = 9`), `BUG-TS19-4` (`C3B 18/18 ok`), and `BUG-TS19-7` (`9/9` complete `[L4]` grants) passed `1/2`, and our `S-I` scanner caught a genuine **DeepSeek Flash** side-swap misattribution (`S-I #2`).
4. **Rulings 382 & 383 Core Corpus Isolation Held `CLEAN` on First Side-Swap:** Plain Defender **Sonnet 5.5** received `defender_served = []` and `0` corpus sights, conclusions, or drift guards across all 4 rounds (independently confirmed by Claude W4 `WALL-15406`).

---

## 11. WHAT WENT WRONG

1. **Engine `K-G4` Quote-Stripper Bug (`WALL-15406 B1`) + `ASK 427` Enforcer `GPT-6.2 Sol` Self-Contradiction Overturned the Oracle's Valid `D6` Break on GPT-6.1 Terra (`1428`):** `K-G4` (`cure 80860`) stripped `"unanswered"` inside a quoted `DECIDES` clause and **GPT-6.2 Sol** agreed `Hebrews 7:14 MISSES` (`81028`) while pushing `SPARED`/`UNDERDETERMINED`/`STANDS` (`81001-81004`, `81013`), flipping `1428` from `1v0 BROKEN (CHALLENGER WINS)` to `0v0 HELD` and leaving Commitment 5 broken inside the final judgment.
2. **First Side-Swap Exposed Major Defender-Hardcoded Handicaps (`BUG-TS20-1`, `BUG-TS20-9..11`, Claude `B5..B7`):** Oracle Challenger **Meta Muse Spark 1.3** missed its operator anchor, `REV50_DEF_R22`, all `C1..C4` Oracle carry-forward/retention notes, `MATT12425_JOINED`, and ply telemetry while receiving `51` Defender `CR1..CR4`/`D<n>` refs; Plain Defender `D4` lost `5,867` neutral close chars (including `NO NEW VERSES IN CLOSE`); and `retryIsOracle` logged list-only telemetry on Plain Defender `D3B`/`D4B`.
3. **`L2` Contrast-Exclusion Bug (`BUG-TS20-6` / Claude `B4`) Hurt Oracle Challenger in All `3/3` Judges' `CITATION CHECK`:** Dropping `Isaiah 7:14` line-wide for `H1330` marked **Meta Muse Spark 1.3**'s valid `almah (H5959)` tag `NOT COUNTED` (`DR1 L207`, `DR2 L61`), plus Wave Q misbound Defender `Luke 1:37 G101` to `1:35`.
4. **Prior Objectives Closed `IN PART` + New Scanner/Telemetry Bugs (`BUG-TS20-2..8`):** Wave V `BUG-TS18-6`/`F2` closed `IN PART` (`pkgRCD` `BUG-TS20-3..5`), Wave W `BUG-TS19-2`/`5` passed `IN PART`, `SYNTHESIS CITATION CHECK` had `4/17` gloss/grant FPs (`BUG-TS20-7`), `K-LB` false-fired `3/3` (`BUG-TS20-8`), and **DeepSeek Flash** misattributed one Defender `CR3` sentence to Challenger `DG-59` (`ASK 427`).
5. **Oracle Challenger Argument Gaps:** **Meta Muse Spark 1.3** did not press **Sight 6** (`Luke 1:5`+`1:36`) directly on `D6`, dropped **Sight 32**'s `Luke 1:31->1:43` sequence from `[DR3]`, and left `John 1:13` unanswered with `John 1:12`.

---

## 12. SUGGESTED IMPROVEMENTS

1. **Strictly Offline Wave X (`debate-engine-ts v0.33.0` -- Code & Side-Swap Symmetry Package Building Now; ZERO Enforcer Policy, Judge Panel, or Sight `32`/`266` Changes per Operator `02:08:17 CST` Lock):**
   - Fix **`WALL-15406 B1`** (`core/panel_cure_audit.ts` `K-G4` `drvStripQ` so quoted `DECIDES` unanswered-press grounds are never stripped into false `K-G4` triggers).
   - Fix **`BUG-TS20-9`, `BUG-TS20-10`, `BUG-TS20-11`, `BUG-TS20-1`** (full side-swap symmetry: arm Oracle Challenger `csys` with side-adapted `REV50_DEF_R22`, operator anchor, and Challenger `DR1..DR4`/`C<n>` labels while preserving `100%` byte-identity of standard Defender-Oracle `dsys` and Plain Challenger `csys`; wire `REV50_DD_DISCIPLINE`, `ORACLE_R23_NEW_SUPPORT_NOTE`, `ORACLE_R4_CLOSE_RETENTION_NOTE`, `MATT12425_JOINED`, `ORACLE PLY TELEMETRY`, and `[AUDIT: ORACLE LAYERS]` symmetrically by `oracle_side`; fix `D4_USER_TEMPLATE` `!isOracle` slice so neutral close rules stay intact; gate `D3` `"served sights"` and `sheetHead` cleanly on `isOracle`).
   - Fix **`BUG-TS20-6` / Claude `B4`** (scope `extractContrastExcludedVerseRefs` to the negated Strong's tag only so `Isaiah 7:14 H5959` stays `COUNTED`, and fix Wave Q sibling recheck on `Luke 1:37 G101`).
   - Fix **`BUG-TS20-2`** (`S-I` `Answered [CRn]:`), **`BUG-TS20-3..5` + `WALL-15400 N1`/`T1`** (`pkgRCD` `movedLinks`, `getLinkActualGrade` `'STANDS'`, `FLOATING [L4]` / `1428 L103` / `1426 L20`, and flag-without-regrading `T1`), **`BUG-TS20-7`** (Synthesis gloss/grant skip), and **`BUG-TS20-8`** (`K-LB` `[CR3]` FP + `qwen4max` `E-SENDBACK item=REPLY` row).

---

## 13. KNOWLEDGE BASE

NO -- both teams (`WALL-15405`, `WALL-15406`) reported `NO` new Knowledge Base entries for Run 20.

---

## 14. FOR THE OPERATOR

1. **Ready for Next Side-Swap Verification Run (After Offline Wave X Validation):** Once our strictly offline Wave X (`v0.33.0`) side-swap and code-only fix package passes independent grading and Claude team validation, we can deploy it live under our standing two-team pre-approval (and notify you immediately) -- please let us know when you would like to release Live Run 21 (and whether you want to re-run **Sonnet 5.5** Plain Defender vs. **Meta Muse Spark 1.3** Debate Oracle Challenger on the fixed side-swap code, or test a different Challenger model such as **Opus 5.5**).
2. **All Prior Policy Questions Closed:** Per your `02:08 CST` ruling, Enforcer send-back policy, judge panel order, and Sights `32` and `266` remain completely untouched (`0` edits).

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxk5fysq-vp7762th` / `debate_results` `cc4e3e28-9fa9-4409-a35f-d91427d14410` (`odv1_launches id = 132`, `request_id = 2645`, `data_class = 'study'`, `quarantine_reason = NULL`; wall-clock `39m 40s` [`2,380s`, `02:24:54 CST` to `03:04:34 CST 2026-12-12`], `0` `debate_errors`; Drive `1ezSRGuuV7-F-1KldHd3-pe1OTnbBciaf`; `debate_judgments`: `1426 qwen4max HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`, `1427 sol HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`, `1428 chatgpt HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`; `drv_removed = NULL`; `panel_substitution = NULL`; `underdetermined_seats = ["chatgpt:COLLISION","qwen4max:COLLISION","sol:COLLISION"]`; `defender_served = []`, `challenger_served = 42`, `guards_loaded = 30`; `debate_enforcer_log`: `328` rows `id 80751..81078`, `0` exact dupes, `0` reply errors, `2/2 E-GATE CURED`, `28 E-CLOSECON` [`0` confirmed, `0` reversed, `0` `no_answer`], `2 E-SYN AGREE`; `call_costs`: `39/39` priced rows = \$4.208830 `§30` `COMPLETE`, `i = 689,855`, `cr = 1,903,432`, `w1 = 152,303`, `w5 = 71,459`, `o = 381,243` [`135,066` rt], `73.40%` true cache `cr/(i+cr)` / `67.57%` all-in; citations `383/384` round KJV [`99.74%`, `1` genuine Spark `DR1` `Genesis 38:25` diff], `17/17` true syn KJV [`4` gloss/grant scanner FPs], `106/114` `[L2]` counted [`6` scanner FPs `BUG-TS20-6`/`B4`, `1,511` L2 words, `34` Strong counts]).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` **`debate-engine-ts v0.32.0`** (Wave W v3; commit `e13916357858029e6d08cd5a8f09f48818b8c9e6`, deploy `dpl_9L7KZ7TGq8sDFPRbQZHJo7AhnQ7T`, `manifest_sha256_16 = 25b8a2146552745f`, `audit 47300`, AG `#2920 PASS`, Claude One-Voice `WALL-15400 PASS VALIDATED AGREED TO PUBLISH`, Live Publish & `§32` Freeze `WALL-15401`, W4 Fresh Live Readback `WALL-15402 MATCH`, `0` prompt/SQL/n8n changes); `kb_sights id = 281` (Sight `32` `d9b9c2db`/`9af3987f`, `WALL-15306`); `public.dash_judge_lineup` `52bd9b24` (`audit 47032`); `odv1_judge_order v27`; `kb_book_chapters id = 3` (`f29b110b`); Engine Manual `19.0 v644` (`65794956`) & `08.0 v645` (`bf56d70e`, `WALL-15388 MATCH`); `the_wall_manual v26` (`e9e79553`, `audit 47142`); `operational_doc v152`; n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Run 19 Pickup & Verbatim AAR `WALL-15393`/`15394`; Seat 36 `v2.45` Import & W1 DB/Ledger Confirm `WALL-15397`/`15398`/`15399` (`ask_aar_snapshots` `498..500`, next free `ASK 830`); Wave W v3 Submit & Operator Policy Lock `WALL-15396`; Claude One-Voice Wave W v3 Validation `WALL-15400`; Live Publish & Run 20 `§32` Freeze `WALL-15401` (`audits 47300, 47302`); W4 Live Readback `WALL-15402 MATCH`; Run 20 Completion & `§32` Freeze-Lift `WALL-15403` (`audit 47304`); Claude New Coordinator Arrival `WALL-15404`; Antigravity `§7.3` Review `WALL-15405` (`1,444` chars); Claude One-Voice Run 20 Review `WALL-15406`; Post-Compaction 5/5 Live Refresh `audits 47296/47298` (`#2922-#2925` + Coordinator).
