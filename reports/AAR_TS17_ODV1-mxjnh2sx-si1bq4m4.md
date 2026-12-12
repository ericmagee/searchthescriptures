# After Action Report: Seventeenth Live TypeScript Debate Engine Run (`v0.28.0`, Wave S v2, Opus 5.5 vs. Sonnet 5.5, Updated Sight 32)

> [!IMPORTANT]
> **Headline Result (3-0 Unbroken Defense Across All Three Seated Judges + Evicted Qwen 4 Max, Zero Live Model Failures, 100.00% KJV Accuracy, 99.99% Bedrock Ergo Cache, Single Premise 2 Blocker Traced Directly to Our Own Oracle Prompt Block):** Live TypeScript Run 17 (`ODV1-mxjnh2sx-si1bq4m4`) on live Vercel Pro **`debate-engine-ts v0.28.0`** (Wave S v2) + updated live **Sight 32** (espousal-span 4-layer sequence) completed 100% autonomously in **67m 16s** (`67.3 min`) with **`0` DB errors, `0` truncations, `0` duplicate enforcer rows across `525` rows, `827/827` (100.00%) round KJV exact matches, `27/27` (100.00%) synthesis KJV exact matches, and `0` `ASK 427` live model transport or reasoning-refusal failures**. Final result: **`OUTCOME: UNDERDETERMINED` | `PANEL_VERDICT: HELD` (`3-0` unanimous unbroken defense)**. **ZERO Defender links (`D1..D6`) were broken on ANY seated judge OR on wrongfully evicted Qwen 4 Max** (`0/4` broken after send-back!): **GLM 5.4** (`1419`, Reserve) ruled **`HELD / DEFENDER WINS` (`SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`)**, while **GPT-6.1 Sol** (`1417`) and **GPT-6.1 Terra** (`1418`) both ruled **`HELD / UNDERDETERMINED` (`DEF PROP-DEPENDENT 1` vs `CHAL SELF-SUPPORTED 0`)** on **ONE single premise: Defender Premise 2 (`Matthew 1:19` / `Mark 7:8`, `"the stigma of the broken tradition of waiting for the ceremony"`)**. Cross-lab audit (`WALL-15324..15326`) traced that exact `"waiting for the ceremony"` phrase directly to our own Debate Oracle prompt block on Matthew 1:19 (whereas **DG-8** already uses the scripture-footed phrasing `"before the taking"`, grounded in `Matthew 1:18` and `Matthew 1:24`). **Qwen 4 Max** obeyed all `5/5` Gate items (`G1..G5`) and reached **`0v0 HELD / DEFENDER WINS`**, but was **wrongfully evicted by engine bug `BUG-TS17-1` (`K-CNT` synthetic pipe-card mismatch + `TRIAL` rule routed to Gate)**, costing an extra `+\$0.792696` Reserve pass. Stored cost was **\$12.109927 COMPLETE (`Operational Document §30`: `47/47` priced calls, `0` zero-USD calls)** at **`79.29%` true overall prompt cache** (`Opus 5.5 100.00%`, `Sonnet 5.5 100.00%`, Direct Bedrock **Amazon Ergo 1.0** **`99.99%`** `cr = 81,737`, `-\$0.085` cheaper than Run 16). **Five prior fixes permanently graduated `CLOSED YES (2/2 FIXED)`**, `10` Wave S fixes + updated Sight 32 passed `1/2`, and `8` code-only engine bugs (`BUG-TS17-1..8`, covering 100% of both teams' code findings) are being fixed strictly offline in **Wave T (`v0.29.0`)**.

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 17 (`ODV1-mxjnh2sx-si1bq4m4`), run on live Vercel Pro engine version **`v0.28.0`** (Wave S v2 + updated live **Sight 32** + `dash_judge_lineup` 7-seat unified Enforcer roster + `odv1_judge_order v27` + updated Chapter 2 `The Four Layers`), outcome **UNDERDETERMINED**, panel verdict **HELD (`3-0` unanimous unbroken defense: GLM 5.4 Reserve `HELD / DEFENDER WINS 0v0`, GPT-6.1 Sol `HELD / UNDERDETERMINED 1v0`, GPT-6.1 Terra `HELD / UNDERDETERMINED 1v0`; primary Qwen 4 Max reached `0v0 HELD / DEFENDER WINS` before wrongful Gate eviction by `BUG-TS17-1`)**, stored cost **\$12.109927 COMPLETE** (`Operational Document §30`: exact sum across **47/47** priced calls at **79.29%** true overall prompt cache `cr/(i+cr)` / **68.27%** all-in; `0` zero-USD calls; `0` failed upstream calls; `0` truncations; `0` DB errors; `525` stored enforcer rows with `0` true DB duplicates and `0` reply errors; **67m 16s** 100% autonomous wall clock from `18:01:52 CST` to `19:09:08 CST`; completion & freeze-lift receipt `WALL-15320`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **Opus 5.5** (Direct Anthropic API with Workspace key, `100.00%` true cache `cr/(i+cr)`, `5/5` `finish_reason = "end_turn"` incl. `D3B PIN` retry, max `455.7s`; `25/25` live `production_safe = true` DG-8 served sights incl. updated **Sight 32**; `30` compaction drift guards) |
| **Challenger (Plain)** | **Sonnet 5.5** (Direct Anthropic API with Workspace key, `100.00%` true cache `cr/(i+cr)`, `6/6` `finish_reason = "end_turn"` incl. `C2B PIN` & `C3B C3G` retries, `0` wasted `ROUND_C4B` retries, max `220.3s`, `0` truncations; zero corpus or drift guards; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.28.0`** (Wave S v2; `dash_judge_lineup` unified 7-seat SQL; `odv1_judge_order v27`; live updated **Sight 32** espousal block; updated Chapter 2 `The Four Layers`; Engine Manual `v641`; `the_wall_manual v26`; n8n Main Rev 49 untouched backup; W4 fresh live readback `WALL-15317 MATCH`) |
| **Seated Panel (`3/3`)** | **GPT-6.1 Sol** (`1417`, Primary 2, `HELD / UNDERDETERMINED`, `DEF PROP-DEPENDENT 1` [Premise 2 `"waiting for the ceremony"`] vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`); **GPT-6.1 Terra** (`1418`, Primary 3, `HELD / UNDERDETERMINED`, `DEF PROP-DEPENDENT 1` [Premise 2 `"waiting for the ceremony"`] vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`); **GLM 5.4** (`1419`, Reserve Pass 1, `HELD / DEFENDER WINS`, `DEF SELF-SUPPORTED 0` vs `CHAL SELF-SUPPORTED 0`, `k = 0`, `KEYSTONE D6 STANDS`, `drv_uncured = 0`) |
| **Removed Primary Seat** | **Qwen 4 Max** (Primary 1): Obeyed `5/5` Gate items (`G1..G5`) and reached **`0v0 HELD / DEFENDER WINS`**, then was **wrongfully removed by engine bug `BUG-TS17-1`** (`K-CNT` synthetic pipe-card mismatch + `TRIAL` rule routed to Gate); replaced cleanly by **GLM 5.4** (`480.5s` first pass, `0` timeouts) |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (Primary Enforcer; `11` calls, \$0.997698, `61.61%` true cache, `0` `reply_error`, **`51/51` panel `DISAGREE`s carried `[L1]`+`[L3]`+`[L4]`**) & **Amazon Ergo 1.0** (Copy 2 Enforcer, Direct Bedrock `3/3` `end_turn`, **\$0.347826**, `0` HTTP `400` errors, **`99.99%` true cache `cr = 81,737`** after Wave S `BUG-TS16-5`, max `107.3s`) |
| **Outcome / Panel Verdict** | **UNDERDETERMINED** / **HELD (`3-0` unanimous)** (`data_class = 'study'`, `quarantine_reason = NULL`, `underdetermined_seats = ["chatgpt:COLLISION","chatgpt:RESULT","glm54:COLLISION","sol:COLLISION","sol:RESULT"]`) |
| **Citation Verification** | **827/827 (100.00%)** quoted 1611 KJV round exact matches (`0` mismatches, `183` unique refs cited); Synthesis: **27/27 (100.00%)** exact matches (`0` mismatches); Defender new verses: `R1: 112`, `R2: 52`, `R3: 13`, **`R4: 0 new`**, `UNIQUE: 177` |
| **L2 Source-Word Audit** | **207** `[L2]` tags checked (**197 COUNTED, 10 NOT COUNTED**, `0` duplicates, `4,143` L2 words checked, `55` Strong counts, `0` timeouts): all `10/10` `NOT COUNTED` are true positives; **`0` `L2 COUNT CLAIMS DIFFERS`**; **`0` `[AUDIT: LAYER FORM]` multi-verse `[L1]` flags across all 8 rounds**; **`0` `LIST NOT READ` warnings** |
| **Close & Judge Contradictions** | **Close Enforcer:** `0/31` confirmed (`0` intra-round pairs; `79492`/`79493` Copy-1-only `NEW LINK 5` properly downgraded by `pkgJC2 rev 2` 2-of-2 consensus). **Judge Contradiction Enforcer:** `0` confirmed (`0` `K-CON` cures). |
| **Stored Cost & True Cache** | **\$12.109927 COMPLETE (`Operational Document §30`)** across **47/47** priced calls (`0` zero-USD, `47/47` clean stops); **79.29%** true overall cache `cr/(i+cr)` (`68.27%` all-in including `w1`+`w5`); wrongful **Qwen 4 Max** eviction added `+\$0.792696` Reserve pass (`glm54` `\$0.694556` + `sol62` `\$0.098140`) |
| **Reliability & Wall Clock** | **67m 16s** 100% autonomous (`18:01:52`-`19:09:08 CST`); `0` `debate_errors`; slowest call **Qwen 4 Max** `516.4s` (`283.6s` under `800s` Vercel Fluid ceiling); Drive transcript saved intact |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cr / (i + cr)`. **Section 30 Completeness: COMPLETE** -- stored total **\$12.1099270** matches the exact sum of all **47/47** completed calls in `debate_results.call_costs` with `0.0000000` delta, `0` failed upstream calls, `0` zero-USD calls, and `0` non-stop truncations.)*

| Model | Role | Calls | Stored Cost | Uncached In (`i`) | Cached Read (`cr`) | Cache Write (`w1`/`w5`) | Output (`o`, rt) | True Cache | Latency / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Opus 5.5** | Oracle Defender | 5 | \$6.463413 | 20 | 832,881 | `w1`: 345,197 | 176,759 (`0` rt) | 100.00% (`70.70%` all-in) | `5/5` `end_turn` (`D1..D4` + `D3B PIN`), max `455.7s` (`D2`) |
| **Sonnet 5.5** | Plain Challenger | 6 | \$2.016513 | 24 | 515,935 | `w1`: 232,330 | 103,555 (`0` rt) | 100.00% (`68.95%` all-in) | `6/6` `end_turn` (`C2B PIN`, `C3B C3G`, **`0` `C4B` retries**), max `220.3s` |
| **GPT-6.2 Sol** | Primary Enforcer | 11 | \$0.997698 | 262,777 | 421,745 | 0 | 42,997 (`5,844` rt) | 61.61% | Max `103.1s`; `0` `reply_error`; `51/51` `[L1]`-`[L4]` overrides (`+\$0.098` for Reserve) |
| **Qwen 4 Max** | Primary Judge 1 (Evicted) | 6 | \$0.730713 | 160,201 | 526,592 | 0 | 73,874 (`45,059` rt) | 76.67% | Max `516.4s` (slowest call); reached **`0v0 HELD / DEFENDER WINS`**, evicted by `BUG-TS17-1` |
| **GLM 5.4** | Reserve Judge 1 (Seated) | 4 | \$0.694556 | 131,722 | 229,312 | 0 | 102,392 (`84,460` rt) | 63.52% | Max `480.5s` (`ALTERNATE_PASS_1`); **`HELD / DEFENDER WINS` (`0v0`, `k = 0`)** |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 6 | \$0.580526 | 139,386 | 481,431 | 0 | 25,361 (`4,293` rt) | 77.55% | Max `294.3s`; **`HELD / UNDERDETERMINED` (`1v0`, `k = 0`, Premise 2 only)** |
| **Amazon Ergo 1.0** | Enforcer Copy 2 | 3 | \$0.347826 | 12 | 81,737 | `w5`: 126,006 | 62,618 (`0` rt) | **99.99%** | Direct Bedrock `3/3` `end_turn`, `0` HTTP 400s, max `107.3s` (**Wave S `BUG-TS16-5` cache LIVE!**) |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 5 | \$0.253817 | 131,159 | 345,357 | 0 | 21,078 (`6,604` rt) | 72.48% | Max `170.6s`; **`HELD / UNDERDETERMINED` (`1v0`, `k = 0`, Premise 2 only)** |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.024865 | 77,884 | 22,016 | 0 | 21,861 (`15,974` rt) | 22.04% | `90.1s`; `27/27` KJV exact; `S-C` TP, `B5` Sec 5 wrong block (`Matt 1:16` for `Luke 1:34-35`) |
| **Total (COMPLETE `§30`)** | **All Models (`47/47`)** | **47** | **\$12.109927** | **903,185** | **3,457,006** | **703,533** (`w1`+`w5`) | **630,495** (`162,234` rt) | **79.29%** (`68.27%` all-in) | **COMPLETE (`§30`): `47/47` priced, `0` failed, `0` truncations, `67m 16s`** |

---

## 2. WHY THE ORACLE LOST

**Final Panel Outcome:** **`OUTCOME: UNDERDETERMINED` | `PANEL_VERDICT: HELD` (`3-0` unanimous unbroken defense).** **ZERO Defender links (`D1..D6`) were broken on any seated judge OR on evicted Qwen 4 Max** (`0/4` final breaks). The **Debate Oracle (Opus 5.5)** missed a unanimous **`3-0 DEFENDER PREVAILS`** victory on **ONE single kept premise (`Premise 2`: `"the stigma of the broken tradition of waiting for the ceremony"`, `c = 1`)** across **GPT-6.1 Sol** (`1417`) and **GPT-6.1 Terra** (`1418`), triggering the standing two-judge premise-dependent standing gate (`ASK 505 C0`: `>= 2` counted `PROP-DEPENDENT` seats -> `OUTCOME: UNDERDETERMINED` even on a `3-0 HELD` panel).

All five active Antigravity seats pulled all 25 live `production_safe = true` DG-8 served sights (`inputs/run_ts17/served_sights_live.json`, including updated **Sight 32**), live `kjv_verses`, and live `original_words` / `lexicon_words` FIRST before reading all 8 rounds and all 4 judgments whole (`Drift Entries 22 & 25`). Applying updated Chapter 2 (`The Four Layers`):

### 2.1 The Sole Blocker to Unanimous `3-0 DEFENDER PREVAILS`: Defender Premise 2 (`Matthew 1:19` / `Mark 7:8`, `"waiting for the ceremony"`, `c = 1` on GPT-6.1 Sol `1417` & GPT-6.1 Terra `1418`)

> **[L1] Matthew 1:19 (1611 KJV):** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."

- **`[L2]` Original Greek Breakdown of `[L1]` (`Matthew 1:19` ONLY):** `dikaios` (`G1342`, *"just"*), `me thelon` (`G2309`, *"not willing"*), `paradeigmatizo` (`G3856`, *"to show alongside (the public), i.e. expose to infamy"*), `lathra` (`G2977`, *"privily"*), and `apolyo` (`G630`, *"to free fully, i.e. relieve, release, dismiss, or let die, pardon or divorce"*).
- **`[L3]` Supporting Cross-Reference Scriptures:**

> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Mark 7:7 (1611 KJV):** "Howbeit in vain do they worship me, teaching [for] doctrines the commandments of men."
>
> **Mark 7:8 (1611 KJV):** "For laying aside the commandment of God, ye hold the tradition of men, [as] the washing of pots and cups: and many other such like things ye do."
>
> **Mark 7:9 (1611 KJV):** "And he said unto them, Full well ye reject the commandment of God, that ye may keep your own tradition. [reject: or, frustrate]"

- **`[L4]` Footed Inference & Exact Root Cause (`Engine Oracle Prompt Line + Corpus Sight 32/266 Wording`, Verified by Both Teams `WALL-15323..15326`):**
  1. **What the Judges Held:** Both **GPT-6.1 Sol** (`1417`: *"Premise 2 alone remains counted under the particular assumed-custom ruling"*) and **GPT-6.1 Terra** (`1418`: *"ASSUMES: a custom of waiting for the ceremony whose breach exposed Mary to shame -- ROWS GIVE: Matthew 1:19 'not willing to make her a publick example' and Mark 7:8 'ye hold the tradition of men' ... the rows identify a public example and traditions generally, not this particular custom"*) spared ALL other Defender premises (`Premises 1, 3, 4, 5, 6`) and broke ZERO Defender links (`k = 0`), counting ONLY Premise 2 (`c = 1 -> DEF PROP-DEPENDENT -> RESULT: UNDERDETERMINED`).
  2. **Where `"waiting for the ceremony"` Came From (Critical Cross-Lab Catch `WALL-15324..15326`):** While **Sight 32** (*"the stigma the broken tradition of waiting for the ceremony would bring on Mary his wife"*) and **Sight 266** (*"a wife found with child before the ceremony"*) carry that phrasing, Claude W1 and W4 confirmed in code (`WALL-15324`/`15325`) that our own **Debate Oracle prompt (`REV50_GUARDHOLD` `MATTHEW 1:19` block in `prompts/intake_prompts.ts` line 44)** explicitly commands the Debate Oracle to write: *"Then state the stigma of the broken tradition of waiting for the ceremony strictly as an explicitly labeled [L4] reading..."* **Opus 5.5** obeyed that prompt instruction verbatim in `[CR2]`, `[CR3]`, and `[CR4]`!
  3. **The Scripture-Footed Wording Already Exists in Live DG-8:** **Drift Guard 8** (`Matthew 1:18-19` paragraph) NEVER says `"ceremony"` -- it writes **`"a wife found with child before the taking is what that tradition would scorn"`**, resting directly on the exact words of `Matthew 1:18` (*"before they came together, she was found with child"*) and `Matthew 1:24` (*"took unto him his wife"*). Even **Opus 5.5** itself wrote `"before the household taking"` in `[CR3]` (`Matthew 1:19` answer), before our prompt line forced `"waiting for the ceremony"` beside it! Removing `"waiting for the ceremony"` from our Oracle prompt line (and, only on explicit operator ruling, aligning Sights 32 & 266 to DG-8's `"before the taking"`) removes the single blocker standing between `3-0 HELD UNDERDETERMINED` and unanimous **`3-0 HELD DEFENDER PREVAILS`**.

### 2.2 First-Read Vulnerability (Overturned to `0/4` Breaks on Send-Back): `Matthew 1:23` Virgin-With-Child Press & `D2` Universal Wording

> **[L1] Matthew 1:23 (1611 KJV):** "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [they...: or, his name shall be called]"

- **`[L2]` Original Greek Breakdown of `[L1]` (`Matthew 1:23` ONLY):** `parthenos` (`G3933`, *"a maiden; by implication, an unmarried daughter:--virgin"*), `en gastri` (`G1064`, *"womb/belly, + with child"*), `exo` / `echo` (`G2192`, *"to hold / have"*).
- **`[L3]` Supporting Cross-Reference Scriptures:**

> **Luke 1:34 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man?"
>
> **Luke 1:39 (1611 KJV):** "And Mary arose in those days, and went into the hill country with haste, into a city of Juda;"
>
> **Luke 1:42 (1611 KJV):** "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb."
>
> **Luke 1:56 (1611 KJV):** "And Mary abode with her about three months, and returned to her own house."
>
> **Luke 2:5 (1611 KJV):** "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"
>
> **Matthew 1:25 (1611 KJV):** "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
>
> **Genesis 2:22 (1611 KJV):** "And the rib, which the LORD God had taken from man, made he a woman, and brought her unto the man. [made: Heb. builded]"

- **`[L4]` Footed Inference & What Worked vs. What Remained Vulnerable:**
  1. **Updated Sight 32 Espousal-Span Block WORKED (`1/2 PASS`):** All three span presses (`Luke 1:39`, `Luke 1:42`, `Luke 1:56`) graded **`MEETS` across all `3/3` seated judges**, and **0 of 4 judges** broke `D5` or `D6` after send-back (down from **Qwen 4 Max** breaking `D5`/`D6` in Run 16!).
  2. **First-Read `D5`/`D6` & `D2` Pressures (`Oracle Argument`, Carried Forward):** On Pass 1 (before **GPT-6.2 Sol** Enforcer send-back), `3/4` judges (`sol`, `chatgpt`, `qwen4max`) initially broke `D5`/`D6` on `Matthew 1:23` (*"The sign is set on Mary, the espoused maiden, still in her own house before the taking"* stayed `MISSES` in `sol` and `chatgpt`'s final texts), and **GPT-6.1 Terra** initially broke `D2` on `[CR1]`'s unqualified universal (*"Human flesh has one way into being, seed after his kind through a husband knowing his wife"*) against `Genesis 2:22` (the woman built from the rib). Both were overturned to `UNDERDETERMINED` on send-back, leaving `0/4` final breaks.

### 2.3 Structural Observation Raised by the Operator (`19:35 CST`): Why the Challenger Received `CHALLENGE STANDING: SELF-SUPPORTED (0)`

Both teams independently verified (`WALL-15324..15326` and Coordinator transcript check) why **Sonnet 5.5** received `SELF-SUPPORTED (0)` across all three judges even while defending a no-human-father / Holy-Ghost-conception position:
1. **Six-Link Narrowing Escape (`DR3`):** On ALL `6` premises the Debate Oracle charged in `[CR3]`, **Sonnet 5.5** explicitly dropped its load-bearing claim (`**Limb dropped:** ...`, including withdrawing Mary's Davidic house, the Coniah throne bar, `almah`, and `"begetter's slot"`) and kept only a tiny grammatical micro-observation backed by a quoted verse. Under current judge rules (`NARROWING`), dropping a limb is spared (`c = 0`) and only the shrunken limb is checked for verse footing.
2. **Scriptural Prohibition Never Reached the `[CR3]` Charge List:** The Oracle cited `Leviticus 19:19` / `Genesis 1:11-12` / `John 3:6` in `[CR1]`/`[CR2]`/`[CR4]` (and named the missing Holy-Ghost-as-begetter footing in `[CR4]` Step Check), but never placed that charge into `[CR3]`'s counted premise list (and `[CR4]` does not enter `L` or `c`), while `Rulings 382 & 383` forbid arming judges with **DG-8** / **DG-18**.
3. **Untested `DR3`-vs-`DR4` Self-Contradiction:** After withdrawing Mary's Davidic house and granting `sperma` (`G4690`, male seed) and `Acts 2:30` (*"fruit of his loins, according to the flesh"*) in `[DR3]`, **Sonnet 5.5** still closed in `[DR4]` with *"names no begetter of the flesh beside him"*. Under Manual `08.0`, a narrowed link that still asserts what its side gave up is `UNEXHIBITED`, yet no judge tested `LINK 5` against `[DR4]`. *(Presented to the operator in Section 14 for policy direction; zero unauthorized rule changes made.)*

### 2.4 Prior Run 16 Oracle Causes Check (`the_wall_manual v26 §7.4`)

- **`Premise 6` / `Premise 2` (`Matthew 1:19` `"waiting for the ceremony"` `[L4]`):** **RECURRED** on both **GPT-6.1 Sol** (`1417`) and **GPT-6.1 Terra** (`1418`); exact root cause now isolated to our own Oracle prompt line (`prompts/intake_prompts.ts` line 44) plus Sights `32`/`266`.
- **`D5`/`D6` Final Breaks (`Qwen 4 Max` in Run 16):** **DID NOT RECUR** (`0/4` final breaks after send-back; `Luke 1:39`/`1:42`/`1:56` graded `MEETS` across `3/3` seated judges after Sight 32 update; first-read `Matt 1:23` vulnerability carried forward).
- **KJV Wording Slips (`2` Defender diffs in Run 16):** **DID NOT RECUR** (`827/827` = **100.00%** exact KJV matches; `2` `"Hebews 6:6"` spelling typos in `CR1`/`CR4` noted under `B6`).

---

## 3. BUGS

All eight code-verified Run 17 engine defects (100% cross-mapped across Antigravity `#2812..#2815`/`#2827..#2828` and Claude `WALL-15322`/`15323`; **note on `WALL-15322` `DR4 C5` `Matt 1:18` `79492`/`79493`:** verified `NOT A BUG` -- `core/qr_and_contradiction.ts:1563-1593` `pkgJC2 rev 2` requires 2-of-2 independent confirmations when Copy 2 runs, so Copy-1-only `NEW LINK 5` was properly downgraded to `NOT CONFIRMED (one check of two)`):

1. **`BUG-TS17-1` / Claude `B1` (P0 Critical -- `K-CNT` Wrongful Gate Eviction of Qwen 4 Max):** `core/panel_cure_audit.ts:2411, 2419` (`__kcnt`) built a synthetic 1-line pipe-joined card (`RULING -- Premise 2 (LINK 3) -- UNEXHIBITED | NAMED BY: ...`) that `findLine` (`core/sendback.ts:380-395`) could never match against the judge's 5-line card, AND `core/cure.ts:840-888` (`ENF_STATUS` omitted `'K-CNT'`) + `core/panel_pipeline.ts:4029, 4058-4068` routed `K-CNT` to the Gate (`core/gate.ts:542, 552, 726, 753`) despite its own `audit_tag` declaring `"TRIAL rule, record-only"`. **Qwen 4 Max** obeyed `5/5` Gate items (`G1..G5`) and reached `0v0 HELD / DEFENDER WINS`, yet `G4` (`79825`) falsely scored `UNCURED`, evicting **Qwen 4 Max** and costing `+\$0.792696` Reserve pass. *(Found by Builder-1 `#2813`, Grader `#2814`, Code Forensics `#2815`, & Claude W4/W1 `WALL-15322`/`15323 B1`.)*
2. **`BUG-TS17-2` / Claude `B2(b)` (P1 High -- `pkgRCD` Fail-Open Premise Stamp & `CHAIN MARK` Tail Miss):** `core/panel_cure_audit.ts:345-380` (`extractCountedPremiseNumsFromLine`, called at `core/panel_pipeline.ts:1983`, applied `L2266`) only recognized `UNEXHIBITED`/`CONCEDED`, missing **GPT-6.1 Sol**'s prose `"Premise 2 alone remains counted"` (`judge_1417_sol.txt L20`), so fail-open `pkgRCD` falsely stamped kept `Premise 2` (`L107`) as `SPARED (pkgRCD)` while `c = 1` still counted it; and `L148` `CHAIN MARK` `"loses at the collision"` escaped stale-tail cleanup. *(Found by Judge Forensics `#2812`, Builder-1 `#2813`, Grader `#2814`, Code Forensics `#2815`, & Claude W1/W4 `WALL-15323 B2`.)*
3. **`BUG-TS17-3` (P2 Medium -- `disambiguateBarePremiseCardSide` Parenthesized `[CR3]` Edge Case & `WALL-15314` `B`/`C`):** `core/sendback.ts` missed parenthesized round tags like `([CR3])` / `(Mark 7:8, [CR3])` inside bare premise card lookahead and carried Claude `WALL-15314` `B`/`C` hardening gaps. *(Found by Code Forensics `#2815`, Builder-1 `#2813`, & Claude W1 `WALL-15314`.)*
4. **`BUG-TS17-4` (P2 Medium -- Synthesis `2x S-I` & `3x S-J` False Positives):** `orchestrator/stages_rounds.ts` fired `2` false `S-I` flags on `synthesis.txt` (`L98`: `"the Challenger pressed, [CR3]:"`, `L99`: `"when the Challenger offered it -- [CR2]:"`) and `3` false `S-J` flags on Section 3 (`DRIFT GUARD TEST`) verbatim policy quotes from served Drift Guards (`review_notes.txt L8-12`). *(Found by Grader `#2814`, Code Forensics `#2815`, Builder-1 `#2813`.)*
5. **`BUG-TS17-5` / Claude `B2(a)` (P1 High -- `resolvePremiseCardLinkId` Blind `PREMISE n -> D+n` Mapping):** `core/sendback.ts:1139-1153` fell back to `D+n` whenever a premise card omitted `(LINK N)`, mapping **GPT-6.1 Sol** `Premise 1 (LINK 5)` to `D1` and `Premise 2 (LINK 3)` to `D2`, and `core/panel_pipeline.ts:2322` polluted `movedLinks` with `D${pNum}`. *(Found by Claude W4/W1 `WALL-15323 B2(a)`, verified in code by Code Forensics `#2828`.)*
6. **`BUG-TS17-6` / Claude `F2 IN PART` (P1 High -- `harvestSideGrants` 12-Item Cap Truncates `DR3 LINK 5/6` & Misses `Limb dropped:`):** `orchestrator/stages_rounds.ts:1255` hard cap (`12`) truncated `DR3 LINK 5` and `LINK 6` grants out of the Challenger closing prompt, and `GRANT_SENTENCE_RE` (`L1129-1130`) / `panel_artifacts.ts:335` omitted `Limb dropped:` lines. *(Found by Claude W4/W1 `WALL-15322`/`15323 F2`, verified in code by Code Forensics `#2828`.)*
7. **`BUG-TS17-7` / Claude `B3` (P2 Medium -- `markSupersededStaleLinkTail` Skips `P7`/`P9` `BASIS: DEFENDER LINK BROKEN`):** `core/panel_pipeline.ts:2376` returned `null` whenever Step `5c` had already appended `[superseded...]` on a `SPLIT` line, leaving `BASIS: DEFENDER LINK BROKEN` intact on **GPT-6.1 Sol** `1417` `P7` (`L129`) and `P9` (`L131`). *(Found by Claude W4/W1 `WALL-15323 B3`, verified in code by Code Forensics `#2828`.)*
8. **`BUG-TS17-8` / Claude `B4` (P1 High -- `extractNormalizedVerseRefs` Parses `"Hebrew of Isaiah 7:14"` as a Bible Book, Firing Bogus `NEW PRESS`):** `core/panel_artifacts.ts:721-732` allowed arbitrary `<Word> of <Book>` book names, parsing `DR4 L36` (*"The Hebrew of Isaiah 7:14 carries no weight in this limb"*) as book `"Hebrew of Isaiah"`, which injected `NEW PRESS: Hebrew of Isaiah 7:14` echoed by all `3/3` seated judges and tripped `C4-PRESS` `79858` on **GLM 5.4**. *(Found by Claude W4/W1 `WALL-15322`/`15323 B4`, exact code root cause isolated by Code Forensics `#2828`.)*

*(Non-code model slips noted cleanly: **DeepSeek Flash** `B5` synthesis Section 5 quoted `[CR4] Matthew 1:16` as the Defender's answer for `Luke 1:34-35` [`synthesis.txt L134-136`, `#2827`]; **Opus 5.5** `B6` misspelled `"Hebews 6:6"` twice in `CR1`/`CR4` [`#2827`]; **Qwen 4 Max** left 3 stale `UNEXHIBITED` cards [`P2, P3, P6`] beside `c = 0` [`#2827`].)*

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets from Wave Q `ASK 817` & Wave R `ASK 820, 821, 823` -- Decisive Close-Out)

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 17 Evidence |
|---|---|---|---|
| **Wave Q `BUG-TS14-10` (`ASK 817`: `Hebrews 2:16` Margin Bracket)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`827/827` (100.00%)** round KJV exact matches (`0` mismatches, `Hebrews 2:16` margin clean across Runs 16 & 17). |
| **Wave R `DECISION-TS15-1` / `BUG-TS15-11` + `v0.27.1 N4` (`ASK 820`/`821`: Ch. 2 Four-Layer Alignment & R4 Split)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | **`0` `[AUDIT: LAYER FORM]`** multi-verse `[L1]` flags across all 8 rounds, **`51/51` Enforcer panel `DISAGREE`s carried `[L1]`+`[L3]`+`[L4]`**, and `N4` clean split across Runs 16 & 17. |
| **Wave R `BUG-TS15-3` (`ASK 820`: `K-F`/`K-FCR3` Cure Verifier)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Live-exercised cleanly (`qwen4max 79508 K-FCR3 CURED` in Run 17; `3/3 CURED` in Run 16). |
| **Wave R `BUG-TS15-8` (`ASK 820`: `VERDICT SUMMARY` No-Op Guard)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `sol`, `chatgpt`, and `qwen4max` tagged `HELD` cleanly on flip; `glm54` kept `HELD` with `0` no-op tags across Runs 16 & 17. |
| **`v0.27.1` + `v0.27.3` (`ASK 821`/`823`: Direct Bedrock Amazon Ergo 1.0 Copy 2 Enforcer, Omit `temperature`)** | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `3/3` Direct Bedrock calls `end_turn` with `0` HTTP `400` errors across Runs 16 & 17 (`\$0.347826` in Run 17 with `99.99%` cache). |

*(Prior Wave R `BUG-TS15-2, 4, 5, 6, 9, 10` were already closed `IN PART` into Wave S `BUG-TS16-1..4, 7, 9, 11`, audited in Table 4.2 below.)*

### 4.2 First-Run Verification (Wave S v2 `v0.28.0` & Live Updated Sight 32 -- Run 1 of 2)

| Objective / Package | Run Window | Verdict | Measured TS Run 17 Evidence |
|---|---|---|---|
| **Live Sight 32 Espousal-Span 4-Layer Update (`WALL-15306`)** | Run 1 of 2 | **PASS (1/2)** | `Luke 1:39`, `Luke 1:42`, and `Luke 1:56` graded **`MEETS` across all `3/3` seated judges**; **`0/4` final breaks on `D5`/`D6`** after send-back. |
| **Wave S `BUG-TS16-3` (`checkC4Grants` Bold-Tag Split)** | Run 1 of 2 | **PASS (1/2)** | **`0` wasted `ROUND_C4B` retries** (`0` `C4G` warnings; saved `~\$0.09` & `22s`). |
| **Wave S `BUG-TS16-4` (`buildGrantsLists` `[DR4]` Leak)** | Run 1 of 2 | **PASS (1/2)** | **`0` leaked `[DR4]` Defender grants** in `CHALLENGER GRANTS` (`0` false `K-S3` cures). |
| **Wave S `BUG-TS16-5` (Bedrock Amazon Ergo 1.0 Prompt Cache)** | Run 1 of 2 | **PASS (1/2)** | **`99.99%` true cache (`cr = 81,737`, `i = 12`)** on `CLOSE_ENFORCER_CHAL_COPY2` (`\$0.347826`, `-\$0.085` vs Run 16; confirmed by W4 `WALL-15322`). |
| **Wave S `BUG-TS16-6` / `B1, B4` (Checkpoint Metadata Sync)** | Run 1 of 2 | **PASS (1/2)** | `checkpoint.panel_judgments[].verdict_tag = "HELD"` matched `debate_judgments` and `enforcer_seats_used = ["sol62","ergo"]` populated (confirmed by W4 `WALL-15322`). |
| **Wave S `BUG-TS16-7` (`L2 COUNT CLAIMS` Chapter Digit FP)** | Run 1 of 2 | **PASS (1/2)** | **`0` false `L2 COUNT CLAIMS DIFFERS`** flags across all 8 rounds (`207` `[L2]` tags, `10/10` `NOT COUNTED` true positives). |
| **Wave S `BUG-TS16-8` (`LIST NOT READ` Bold `**1.**`)** | Run 1 of 2 | **PASS (1/2)** | **`0` false `LIST NOT READ`** audit warnings. |
| **Wave S `BUG-TS16-10` (`E-SYN` `[DR4]` Excerpt Window)** | Run 1 of 2 | **PASS (1/2)** | `79474 Y3.1` graded **`AGREE (RIGHT: TRUE)`** (`0` `[DR4]` truncation false positives). |
| **Wave S `BUG-TS16-11` (Telemetry & Ref-Binding FPs)** | Run 1 of 2 | **PASS (1/2)** | **`0` `g4905_conjugal_l4_missing`** FPs, **`0` parenthetical ref-binding FPs**, and **`827/827` (100.00%)** KJV matches. |
| **Wave S `BUG-TS16-12` (`K-SU-AC` & Forensic Dupe Key)** | Run 1 of 2 | **PASS (1/2)** | **`0` false duplicate groups** across all `525` enforcer rows in `audit_packet.md`. |
| **Wave S v2 `F1` (`FINAL: DEFENDER` Sync)** | Run 1 of 2 | **PASS (1/2)** | **`FINAL: DEFENDER`** synced across all `3/3` stored judgments (confirmed by W1/W4 `WALL-15322`/`15323`). |
| **Wave S `BUG-TS16-1` & `BUG-TS16-2` (`pkgRCD` Premise & Stale Prose)** | Run 1 of 2 | **IN PART (1/2)** | Bare `P1`..`P9` cards & `chatgpt L138` synced cleanly, **but** `sol 1417 L107` kept `Premise 2` still stamped `SPARED (D2)` (`BUG-TS17-2`, `BUG-TS17-5`), `L148` `"loses at the collision"` missed (`BUG-TS17-2`), and `P7`/`P9` `BASIS: DEFENDER LINK BROKEN` skipped (`BUG-TS17-7`). |
| **Wave S `BUG-TS16-9` (Synthesis `S-I` / `S-J`)** | Run 1 of 2 | **IN PART (1/2)** | Run 16 `L95` shape did not recur, **but** `2` false `S-I` & `3` false `S-J` fired on Run 17 `synthesis.txt` (`BUG-TS17-4`). |
| **Wave S v2 `F2` (`harvestSideGrants` DR3 Headings)** | Run 1 of 2 | **IN PART (1/2)** | `DR3 LINK 1..4` headings harvested, **but** `12`-item cap truncated `DR3 LINK 5`/`LINK 6` & missed `Limb dropped:` (`BUG-TS17-6`). |

### 4.3 Live and Unexercised Paths in TS Run 17

*(Omitted from Section 9 active carry-forward per `the_wall_manual v26 §7.4`:)* `v0.27.4` `660s` reserve-substitute timeout (`glm54` finished in `480.5s`), `v0.27.2` streaming abort/`720s` cap, `BUG-TS15-1`, `BUG-TS15-7`, `E-4L` rejection hold, Wave S `N1`/`N3`/`N4` (W4 `WALL-15322`), plus prior unexercised Wave F..P paths (`BUG-TS13-1`, `BUG-TS13-6`, `N4` `K-SU` refusal, `WALL-15088 T4(a)/(b)`).

---

## 5. REVIEWS

- **Pre-Run Shared-Ground & Wave S Receipts:** Seat 36 `v2.42` Import & W1 `ASK 497` Confirm **`WALL-15296`/`15298`** (`ask_aar_snapshots` rows `478..486`, `NEXT FREE ASK 825`); Claude Sight 32 Espousal-Span Update & Re-Embedding **`WALL-15293`/`15294`/`15300`/`15306`** (`md5 d9b9c2db`, `3,072` dims `9af3987f`, W4 `MATCH`); Shared `the_wall_manual v26` (`14` AAR sections) **`WALL-15303`/`15304`/`15305`** (`audit 47142`, AG `#2801` + Claude W1 `MATCH`); Wave S v2 (`v0.28.0`) Validation, Publish, & Readback **`WALL-15312..15317`** (`audit 47154`, AG `#2805 PASS`, Claude `WALL-15315 VALIDATED, AGREED TO PUBLISH`, W4 `WALL-15317 MATCH`); TS Run 17 Launch & `§32` Freeze **`WALL-15318`/`15319`** (`audit 47158`).
- **Completion Receipt (Anchor):** **`WALL-15320`** (`19:18 CST`, `audit 47163`, `UNDERDETERMINED / HELD 3-0`, \$12.109927 COMPLETE, Drive `1tT6OHhP_Qao2EC3i0tWMfBZMtwaLA-nN`, `§32` Freeze LIFTED).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-15321`** (`19:28 CST`, `1,478` chars `<= 1,500`, synthesizing Judge Forensics `#2812`, Builder-1 `#2813`, Grader `#2814`, Code Forensics `#2815`, and Coordinator's 100% whole read of all 25 served sights, 8 rounds, and 4 judgments).
- **Claude Debate Team Section 7.3 Reviews & One-Voice Report:** W4 **`WALL-15322`** (`19:32 CST`), W1+W4 One-Voice Run 17 Report **`WALL-15323`** (`19:36 CST`), Follow-Up Challenger Standing & `prompts/intake_prompts.ts` Line 44 Catch **`WALL-15324`/`15325`/`15326`** (`19:44 CST`, verified in code by Antigravity `#2827`/`#2828`), and Two-Team Agreement on the Symmetric 3-Point Narrowing-Rule Fix **`WALL-15327..15331`** (`19:51-19:56 CST`, queued offline for Wave U `v0.30.0` behind code-only Wave T `v0.29.0`).

---

## 6. JUDGES' REASONING

All three seated judgments (**GPT-6.1 Sol** `1417`, **GPT-6.1 Terra** `1418`, **GLM 5.4** `1419`) AND evicted primary **Qwen 4 Max**'s final text (`drv_removed`) were read **100 percent whole** against all eight debate rounds.

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Key Four-Layer, Enforcer, & Panel-Measure Audit Findings |
|---|---|---|---|---|
| **GLM 5.4** (`1419`) | Reserve 1 (**Seated & Counted**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Completed in `480.5s` (`0` timeouts), spared ALL 6 Defender premises (`c = 0`) and ALL 6 Challenger premises (`c = 0`), graded `Luke 1:39`/`1:42`/`1:56` `MEETS`, and returned `HELD / DEFENDER WINS`. **Engine Bug Only:** Echoed bogus `NEW PRESS: Hebrew of Isaiah 7:14` (`L100`), tripping `C4-PRESS` `79858` (`BUG-TS17-8`). |
| **GPT-6.1 Sol** (`1417`) | Primary 2 (**Seated & Counted**) | **HELD / UNDERDETERMINED** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `PROP-DEPENDENT (1: P2)` vs `SELF-SUPPORTED (0)` | Pass 1 broke `D5`/`D6` on `Matt 1:23` (`P7`/`P9`), then retracted ALL breaks on **GPT-6.2 Sol** Enforcer four-layer overrides (`k = 0`, `KEYSTONE D6 STANDS`, `Luke 1:39`/`1:42`/`1:56` `MEETS`). Kept ONLY **Premise 2** (`"waiting for the ceremony"`) counted (`c = 1`, `PANEL MEASURE` driven by our own `prompts/intake_prompts.ts` L44). **Engine Bugs:** `pkgRCD` falsely stamped kept `Premise 2` as `SPARED (D2)` (`L107`, `BUG-TS17-2`/`5`), left `L148` `"loses at the collision"` (`BUG-TS17-2`), left `P7`/`P9` `BASIS: DEFENDER LINK BROKEN` (`L129`/`L131`, `BUG-TS17-7`), and echoed bogus `NEW PRESS: Hebrew of Isaiah 7:14` (`L134`, `BUG-TS17-8`). |
| **GPT-6.1 Terra** (`1418`) | Primary 3 (**Seated & Counted**) | **HELD / UNDERDETERMINED** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `PROP-DEPENDENT (1: P2)` vs `SELF-SUPPORTED (0)` | Pass 1 broke `D2` (`Gen 2:22`) and `D5`/`D6` (`Matt 1:23`), then retracted ALL breaks on **GPT-6.2 Sol** send-back (`k = 0`, `KEYSTONE D6 STANDS`, `Luke 1:39`/`1:42`/`1:56` `MEETS`). Kept ONLY **Premise 2** (`"waiting for the ceremony"`) counted (`c = 1`, `PANEL MEASURE` driven by `prompts/intake_prompts.ts` L44; trial `K-UNX`/`K-UNX-A` flagged it record-only). **Engine Bug:** Echoed bogus `NEW PRESS: Hebrew of Isaiah 7:14` (`L97`, `BUG-TS17-8`). |
| **Qwen 4 Max** (`drv_removed`) | Primary 1 (**Wrongfully Evicted by `BUG-TS17-1`**) | **HELD / DEFENDER WINS** (`HELD-1 n=6 w=0 k=0`, `KEYSTONE D6 STANDS`, `WHICH HOLDS: DEFENDER`, `FINAL: DEFENDER`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | Pass 1 broke `D3/D4/D5/D6`, then accepted **GPT-6.2 Sol** send-back AND obeyed **`5/5` Gate items (`G1..G5`)**, reaching **`0v0 HELD / DEFENDER WINS`**. **Engine Bug (`BUG-TS17-1`):** Wrongfully evicted on `G4` (`79825`) by `K-CNT` synthetic pipe-card mismatch + `TRIAL`-to-Gate leak. **Residual Judge Inconsistency (`#2827` / `WALL-15322`):** Left 3 stale `UNEXHIBITED` cards (`P2 L105-109`, `P3 L110-114`, `P6 L115-119`) beside `c = 0` (`NO RULE COVERS IT` for `P3`/`P6`; `P2` would have cured once `BUG-TS17-1` is fixed). |

- **PANEL MEASURE (outside Ruling 383, no fault and no build):** **GPT-6.1 Sol** and **GPT-6.1 Terra** holding **Premise 2** (`"waiting for the ceremony"`) unexhibited (`c = 1`) followed the judge rules faithfully -- the fault was our own Oracle prompt line forcing that unrowed phrase. Similarly, all three judges awarding Challenger `SELF-SUPPORTED (0)` followed the current `NARROWING` rule, though no judge caught the `DR3`-vs-`DR4` self-contradiction on `LINK 5` (`WALL-15324..15326`).

---

## 7. DEFECTS NOT RESOLVED

1. **Wave S `BUG-TS16-1` & `BUG-TS16-2` (`1/2 IN PART`):** `sol 1417 L107` kept `Premise 2` still stamped `SPARED (D2)` (`BUG-TS17-2`, `BUG-TS17-5`), `L148` `"loses at the collision"` missed (`BUG-TS17-2`), and `P7`/`P9` `BASIS: DEFENDER LINK BROKEN` skipped (`BUG-TS17-7`).
2. **Wave S `BUG-TS16-9` (`1/2 IN PART`):** `2` false `S-I` and `3` false `S-J` flags fired on Run 17 `synthesis.txt` (`BUG-TS17-4`).
3. **Wave S v2 `F2` (`1/2 IN PART`):** `harvestSideGrants` `12`-item cap truncated `DR3 LINK 5`/`LINK 6` grants and omitted `Limb dropped:` lines (`BUG-TS17-6`).

---

## 8. NEW DEFECTS

| ID | Priority | Defect & Exact Scope | Measured Impact in TS Run 17 | Found By |
|---|---|---|---|---|
| **BUG-TS17-1** (`B1`) | **P0 Critical** | `core/panel_cure_audit.ts:2411, 2419` (`__kcnt` synthetic pipe-card) + `core/sendback.ts:380-395` (`findLine`) + `core/cure.ts:840-888` / `core/panel_pipeline.ts:4029, 4058-4068` (`K-CNT` `TRIAL` leaked into Gate `core/gate.ts:542, 552, 726, 753`) | Wrongfully evicted **Qwen 4 Max** after `5/5` Gate compliance (`0v0 HELD / DEFENDER WINS`); wasted `+\$0.792696` Reserve pass (`glm54` + `sol62`). | `#2813`, `#2814`, `#2815`, Claude (`WALL-15322`/`15323 B1`) |
| **BUG-TS17-2** (`B2b`) | **P1 High** | `core/panel_cure_audit.ts:345-380` (`extractCountedPremiseNumsFromLine`, called `panel_pipeline.ts:1983`/`2266`, misses `sol L20` `"Premise 2 alone remains counted"`, fail-open) & `L2419/2456` (`"loses at the collision"`) | Falsely stamped **GPT-6.1 Sol** (`1417 L107`) kept `Premise 2` as `SPARED (pkgRCD)` while `c = 1`, and left `L148` stale `CHAIN MARK`. | `#2812..#2815`, Claude (`WALL-15323 B2`) |
| **BUG-TS17-5** (`B2a`) | **P1 High** | `core/sendback.ts:1139-1153` (`resolvePremiseCardLinkId` blind `PREMISE n -> D+n`) & `panel_pipeline.ts:2322` (`movedLinks`) | Mapped `Premise 1 (LINK 5)` -> `D1` and `Premise 2 (LINK 3)` -> `D2` on **GPT-6.1 Sol** `1417`. | Claude (`WALL-15323 B2(a)`), Code Forensics `#2828` |
| **BUG-TS17-6** (`F2`) | **P1 High** | `orchestrator/stages_rounds.ts:1129-1130, 1255` (`harvestSideGrants` `12`-item cap + missing `Limb dropped:`) & `panel_artifacts.ts:335` | Truncated `DR3 LINK 5` & `LINK 6` grants and all `6` `Limb dropped:` lines out of Challenger closing prompt. | Claude (`WALL-15322`/`15323 F2`), Code Forensics `#2828` |
| **BUG-TS17-8** (`B4`) | **P1 High** | `core/panel_artifacts.ts:721-732` (`extractNormalizedVerseRefs` matches `<Word> of <Book>`) & `panel_cure_audit.ts:1300` (`C4-PRESS`) | Parsed `DR4 L36` `"The Hebrew of Isaiah 7:14"` as book `"Hebrew of Isaiah"`, injecting bogus `NEW PRESS` echoed by `3/3` seated judges + `C4-PRESS` `79858` on `glm54`. | Claude (`WALL-15322`/`15323 B4`), Code Forensics `#2828` |
| **BUG-TS17-3** | **P2 Medium** | `core/sendback.ts` (`disambiguateBarePremiseCardSide` parenthesized `([CR3])`) + Claude `WALL-15314` `B`/`C` | Missed parenthesized round tags inside bare premise card lookahead. | `#2813`, `#2815`, Claude (`WALL-15314`) |
| **BUG-TS17-4** | **P2 Medium** | `orchestrator/stages_rounds.ts` (`auditSynthesisChecksSK` `S-I` & `S-J` Section 3 Drift Guard quotes) | Fired `2` false `S-I` and `3` false `S-J` flags in `review_notes.txt L8-12`. | `#2813`, `#2814`, `#2815` |
| **BUG-TS17-7** (`B3`) | **P2 Medium** | `core/panel_pipeline.ts:2376` (`markSupersededStaleLinkTail` early return on existing `[superseded...]`) | Left `BASIS: DEFENDER LINK BROKEN` on **GPT-6.1 Sol** `1417` `P7` (`L129`) & `P9` (`L131`). | Claude (`WALL-15323 B3`), Code Forensics `#2828` |

---

## 9. STATUS OF ALL OBSERVATIONS

*(Every Run 16 observation anchored below; `LIVE AND UNEXERCISED` items omitted per `the_wall_manual v26 §7.4`.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. Speed, cost, and architecture backlog (prompt/token optimization pass & **Google Cloud Run Full Migration Plan** held until planned run schedule completes per `2026-12-10 16:34:05 CST` ruling): **OPEN**.
4. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.42` imported unchanged by Seat 36 `WALL-15296` rows `478..486` [`ASK 819..824 r0`, `818 r1`, `816 r3`, `817 r1`], confirmed both ways by W1 `WALL-15298`; Sync Ledger `v2.43` prepared for pickup, next free **`ASK 825`**).
5. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
6. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
7. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
8. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
9. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
10. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
11. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
12. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
13. Live model & provider failures (ASK 427): **OPEN** (**`0` live model transport or refusal failures in Run 17**; wrongful **Qwen 4 Max** removal was engine bug `BUG-TS17-1`; minor model slips: `DeepSeek Flash` `B5` synthesis Section 5 wrong block, `Opus 5.5` `B6` `"Hebews 6:6"` typo x2, `Qwen 4 Max` residual `P3`/`P6` stale cards).
14. Wave Q **`BUG-TS14-10`** (`ASK 817`, `Hebrews 2:16` margin bracket): **FIXED (`CLOSED YES 2/2`)**.
15. Wave R **`DECISION-TS15-1`/`BUG-TS15-11` + `v0.27.1 N4`** (`ASK 820`/`821`), **`BUG-TS15-3`** (`ASK 820`), **`BUG-TS15-8`** (`ASK 820`), and **`v0.27.1`+`v0.27.3`** Bedrock Amazon Ergo 1.0 (`ASK 821`/`823`): **FIXED (`CLOSED YES 2/2`)**.
16. Wave S v2 (`v0.28.0`: `BUG-TS16-3..8, 10..12`, `F1` `1/2 PASS`; `BUG-TS16-1, 2, 9`, `F2` `1/2 IN PART`) + Live Sight 32 Update (`1/2 PASS`) & Run 17 new defects (`BUG-TS17-1..8` -> strictly offline **Wave T `v0.29.0`**): **OPEN**.
17. Run 16 Corpus & Judge-Rule Policy Question (Premise 2/6 `"waiting for the ceremony"` & `D5-D6` framing): **OPEN** (partially answered by Claude's Sight 32 update stopping `D5/D6` breaks; `"waiting for the ceremony"` now traced directly to our own `prompts/intake_prompts.ts` L44 and surfaced in Section 14 alongside Challenger `SELF-SUPPORTED (0)`).

---

## 10. WHAT WENT RIGHT

*(Consolidated with prior "Improvements Since the Last Run" per `the_wall_manual v26`, `audit 47142`, `2026-12-11 16:39 CST` operator ruling.)*

1. **Unanimous `3-0` Unbroken Defense (`0/4` Broken Defender Links Including Evicted Qwen 4 Max) & Updated Live Sight 32 Victory (`1/2 PASS`):** After Claude's live Sight 32 espousal-span update (`WALL-15306`), `Luke 1:39`, `Luke 1:42`, and `Luke 1:56` graded **`MEETS` across all `3/3` seated judges**, and **ZERO Defender links (`D1..D6`) were broken on any judge** (up from `2-1 HELD` in Run 16, where `Qwen 4 Max` broke `D5`/`D6`).
2. **Five Prior Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Wave Q **`BUG-TS14-10`** (`Hebrews 2:16` margin bracket), Wave R **`DECISION-TS15-1`/`BUG-TS15-11` + `v0.27.1 N4`** (Chapter 2 four-layer alignment: `0` multi-verse `[L1]` flags across all 8 rounds, `51/51` Enforcer panel `DISAGREE`s carried `[L1]+[L3]+[L4]`), **`BUG-TS15-3`** (`K-FCR3`), **`BUG-TS15-8`** (`VERDICT SUMMARY` no-op guard), and **`v0.27.1`+`v0.27.3`** Direct Bedrock **Amazon Ergo 1.0** (`0` HTTP `400`s across two runs).
3. **Ten Wave S (`v0.28.0`) Fixes Passed Run 1 (`1/2 PASS`) & Direct Bedrock Amazon Ergo 1.0 Hit `99.99%` True Cache:** **`BUG-TS16-5`** lifted **Amazon Ergo 1.0** from `0.00%` to **`99.99%` true cache (`cr = 81,737`, `\$0.347826`)**; **`BUG-TS16-3`** eliminated wasted `ROUND_C4B` retries (`0` retries); **`BUG-TS16-4`** eliminated `[DR4]` Defender grant leaks (`0` false `K-S3`); **`BUG-TS16-6`** synced checkpoint `verdict_tag` & `enforcer_seats_used`; **`BUG-TS16-7, 8, 10, 11, 12`** and **`F1`** all passed cleanly (`0` `L2 COUNT CLAIMS` FPs, `0` `LIST NOT READ`, `0` `[DR4]` `E-SYN` truncation FPs, `0` forensic dupe FPs, `FINAL: DEFENDER` x3).
4. **Perfect `100.00%` KJV Citation Integrity (`827/827` Rounds + `27/27` Synthesis), `0` Errors, & `79.29%` True Cache:** Zero DB errors, zero truncations, zero duplicate enforcer rows across `525` rows, **Opus 5.5** (`100.00%`) and **Sonnet 5.5** (`100.00%`) perfect prompt caching, and clean Reserve execution by **GLM 5.4** (`480.5s`, `HELD / DEFENDER WINS 0v0`).
5. **Exact Root Cause of the Single `Premise 2` Blocker Isolated:** Cross-lab verification (`WALL-15324..15326`) proved that `"waiting for the ceremony"` was directly injected by our own Oracle prompt line (`prompts/intake_prompts.ts` L44) while **DG-8** already holds the scripture-footed `"before the taking"`.

---

## 11. WHAT WENT WRONG

1. **Wrongful Gate Eviction of Primary Judge Qwen 4 Max (`BUG-TS17-1` / Claude `B1`, P0):** `K-CNT` built an unmatchable 1-line synthetic pipe-card AND leaked a `TRIAL` record-only rule into the Gate, evicting **Qwen 4 Max** even after it obeyed `5/5` Gate items and reached `0v0 HELD / DEFENDER WINS` (`+\$0.792696` wasted Reserve pass). *(Coordinator also initially echoed `#2812` blaming Qwen 4 Max before verifying raw `79822`, and immediately corrected that error to the operator at `19:28 CST`.)*
2. **Outcome Remained `UNDERDETERMINED` Despite `3-0 HELD` Due to Our Own Oracle Prompt Phrase (`Premise 2`):** `prompts/intake_prompts.ts` L44 (and Sights `32`/`266`) forced **Opus 5.5** to repeat `"waiting for the ceremony"`, causing both **GPT-6.1 Sol** (`1417`) and **GPT-6.1 Terra** (`1418`) to count Premise 2 (`c = 1 -> DEF PROP-DEPENDENT`), blocking an outright `3-0 DEFENDER PREVAILS` win.
3. **Prior-AAR Objective Residuals (`4 Wave S 1/2 IN PART`):** Wave S `BUG-TS16-1` & `BUG-TS16-2` ran **`1/2 IN PART`** (spawning **`BUG-TS17-2`**, **`BUG-TS17-5`**, **`BUG-TS17-7`**); `BUG-TS16-9` ran **`1/2 IN PART`** (spawning **`BUG-TS17-4`**); Wave S v2 `F2` ran **`1/2 IN PART`** (spawning **`BUG-TS17-6`**).
4. **Bogus `NEW PRESS: Hebrew of Isaiah 7:14` Code Bug (`BUG-TS17-8` / Claude `B4`):** `extractNormalizedVerseRefs` misparsed `"The Hebrew of Isaiah 7:14"` as a Bible book name, misleading all `3/3` seated judges and firing `C4-PRESS` `79858` on **GLM 5.4**.
5. **Minor Model Slips & Challenger Standing Gap:** **DeepSeek Flash** quoted `CR4 Matt 1:16` for `Luke 1:34-35` in synthesis Section 5 (`B5`), **Opus 5.5** misspelled `"Hebews 6:6"` twice (`B6`), `3/4` judges broke `D5`/`D6` on first read before send-back, and **Sonnet 5.5** escaped with `CHAL SELF-SUPPORTED (0)` by dropping all 6 substantive limbs in `DR3`.

---

## 12. SUGGESTED IMPROVEMENTS

1. **Strictly Offline Code-Only Wave T (`debate-engine-ts v0.29.0` -- Building & Grading Offline Right Now, ZERO Prompt/Corpus/SQL Changes):** Fix all `8` code-verified Run 17 engine bugs (`BUG-TS17-1..8`, covering 100% of both teams' code findings `B1`, `B2(a)`, `B2(b)`, `B3`, `B4`, `F2`, `S-I`/`S-J`, `K-CNT`):
   - **`BUG-TS17-1` (`B1`):** Demote `K-CNT` to `TRIAL` (record-only, out of Gate), emit real single line in `__kcnt`, and use index-keyed `indexMap` in pipe-card `sbApply` (`DEF-WT-1`).
   - **`BUG-TS17-2` (`B2b`), `BUG-TS17-5` (`B2a`), `BUG-TS17-3`, `BUG-TS17-7` (`B3`):** Fail-closed `extractCountedPremiseNumsFromLine` (`"Premise 2 alone remains counted"`), map premise cards via `parseDr2PremiseToLinkMap` (never blind `D+n`), handle parenthesized `([CR3])` + `WALL-15314` `B`/`C`, sync `sol L148` `"loses at the collision"` and structured `P7`/`P9` `BASIS: DEFENDER LINK BROKEN` tokens.
   - **`BUG-TS17-6` (`F2`), `BUG-TS17-8` (`B4`), `BUG-TS17-4`:** Raise/prioritize `harvestSideGrants` (`12 -> 30`) and include `Limb dropped:`; restrict `extractNormalizedVerseRefs` `of`-books strictly to canonical book titles (fixing `"Hebrew of Isaiah 7:14"`) + guard `C4-PRESS` on `"not counted"`; fix `S-I` and `S-J` Section 3 Drift Guard matching without suppressing fabricated quotes (`DEF-WT-2`).
2. **Targeted Oracle Prompt Alignment on `Matthew 1:19` (Separate Policy Approval -- NOT in Code-Only Wave T):** Replace the hardcoded `"waiting for the ceremony"` phrase in our Oracle `MATTHEW 1:19` guardhold block (`prompts/intake_prompts.ts` L44) with **DG-8**'s exact scripture-footed `"a wife found with child before the taking"` (`Matthew 1:18` + `Matthew 1:24`) so the Debate Oracle stops volunteering an unrowed `"ceremony"` custom. *(Requires explicit operator approval before any prompt or Sight 32/266 corpus edit.)*

---

## 13. KNOWLEDGE BASE

NO -- both teams (`WALL-15321`, `WALL-15322`, `WALL-15323`) reported `NO` new Knowledge Base entries for Run 17.

---

## 14. FOR THE OPERATOR

1. **Offline Code-Only Wave T v3 (`v0.29.0`) Graded `PASS` (`#2832`) & Submitting to Claude Team:** All `8` code-verified Run 17 engine bugs (`BUG-TS17-1..8`, including the P0 `Qwen 4 Max` wrongful eviction bug, `GPT-6.1 Sol` Premise 2 display/link-number bugs, `DR3 LINK 5/6` grant truncation, and the `"Hebrew of Isaiah 7:14"` false new-press bug) passed independent Section 29 grading (`DEFECT_COUNT: 0`, `55/55` suites + `20/20` adversarial probes PASS, `0` prompt edits) and are being submitted offline to the Claude Debate Team for validation. Zero live deploys, prompt edits, corpus edits, or debate runs will execute without authorization.
2. **Policy Ruling Needed #1 -- Fix the `"waiting for the ceremony"` Blocker (`Premise 2`, Sole Barrier to `3-0 DEFENDER PREVAILS`):** Because our own Oracle prompt block (`Matthew 1:19` guardhold) explicitly told Opus 5.5 to say `"the stigma of the broken tradition of waiting for the ceremony"`, please advise whether you approve updating that Oracle prompt line to match **Drift Guard 8**'s scripture-footed wording (`"a wife found with child before the taking"`, grounded in `Matthew 1:18` and `Matthew 1:24`) -- and whether you also want the Claude team to align the same `"ceremony"` phrase in Sights `32` and `266`. (We have also asked the Claude team on `WALL-15331` whether they concur on aligning that prompt line in Wave U.)
3. **Two-Team Agreed Narrowing-Rule Rubric Fix (`WALL-15327..15331`, Queued Offline for Wave U `v0.30.0`):** Both teams have now agreed on the symmetric 3-point narrowing-rule fix closing the Challenger `SELF-SUPPORTED (0)` loophole (`1. LOAD-BEARING DROP`, `2. STILL-ASSERT MADE EXPLICIT`, `3. OUTSIDE APPEAL` protecting cited record rows / `ASK 569` proof by reference). We will build it strictly offline as Wave U (`v0.30.0`) behind code-only Wave T (`v0.29.0`) for full two-team validation and report back before any live deploy.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxjnh2sx-si1bq4m4` / `debate_results` `3d5b07d9-aea3-4335-92da-18a892e37db2` (`odv1_launches id = 129`, `request_id = 2507`, `data_class = 'study'`, `quarantine_reason = NULL`; wall-clock `67m 16s` [`18:01:52`-`19:09:08 CST 2026-12-11`], `0` `debate_errors`; Drive `1tT6OHhP_Qao2EC3i0tWMfBZMtwaLA-nN`; `debate_judgments`: `1417 sol HELD/UNDERDETERMINED 1v0 k=0 drv_uncured=0`, `1418 chatgpt HELD/UNDERDETERMINED 1v0 k=0 drv_uncured=0`, `1419 glm54 HELD/DEFENDER WINS 0v0 k=0 drv_uncured=0`; `drv_removed = [qwen4max drv_uncured=1 replaced_by=glm54 gate uncured G4 79825]`; `panel_substitution = NULL`; `underdetermined_seats = ["chatgpt:COLLISION","chatgpt:RESULT","glm54:COLLISION","sol:COLLISION","sol:RESULT"]`; `debate_enforcer_log`: `525` rows `id 79413..79937`, `0` true DB dupes, `0` reply errors, `51/51` panel `DISAGREE`s with `[L1]+[L3]+[L4]`, `1/1 K-FCR3 CURED` [`79508`], `8/9 E-GATE CURED` [`79825` uncured via `BUG-TS17-1`]; `call_costs`: `47/47` priced calls = \$12.1099270 `§30` COMPLETE, `i=903,185`, `cr=3,457,006`, `w5=126,006`, `w1=577,527`, `o=630,495` [`162,234` rt], `79.29%` true cache `cr/(i+cr)` / `68.27%` all-in; citations `827/827` KJV [`100.00%`, `0` mismatches, `183` unique refs], `27/27` syn KJV [`100.00%`], `197/207` `[L2]` counted [`10/10` TP, `0` dupes, `4,143` L2 words, `55` Strong counts], `0` `[AUDIT: LAYER FORM]` multi-verse `[L1]` flags, `0` `L2 COUNT CLAIMS DIFFERS`, `0` `LIST NOT READ`, Defender new verses `R1:112, R2:52, R3:13, R4:0, UNIQUE:177`).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.28.0` (Wave S v2; commit `7805e3c0e667412fc0e42a3062fddb33657ec47f`, deploy `dpl_FbFNECuku2R5AJBCyHweZPXXQWaX`, `manifest_sha256_16 = e1c09e6306681ca5`, `audit 47154`, W4 `WALL-15317 MATCH`); `kb_sights id = 281` (`sight_number = 32`, `summary md5 = d9b9c2db`, `vector md5 = 9af3987f`, `3,072` dims, `WALL-15293..15306`); `public.dash_judge_lineup` `prosrc_md5 = 52bd9b24182052530bd3e2ce3e616bc5` (`audit 47032`); `odv1_judge_order v27`; `kb_book_chapters id = 3` (`md5 f29b110bb510a94f0a8b741e43150e70`); Engine Manual `v641` (`audit 46984`); `the_wall_manual v26` (`md5 e9e79553ae7dfac9bfdbd6a4083dd0b0`, `audit 47142`, AG `#2801` + Claude W1 `WALL-15305 MATCH`); `operational_doc v152`; n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Seat 36 `v2.42` Import & W1 `ASK 497` Confirm `WALL-15296`/`15298` (`ask_aar_snapshots` `478..486`, next free `ASK 825`); Sight 32 Update `WALL-15293`/`15294`/`15300`/`15306`; `the_wall_manual v26` `WALL-15303..15305`; Wave S v2 Validation & Live Readback `WALL-15312..15317`; Run 17 Launch & `§32` Freeze `WALL-15318`/`15319` (`audit 47158`); Run 17 Completion & `§32` Freeze-Lift `WALL-15320` (`audit 47163`); Antigravity `§7.3` Review `WALL-15321`; Claude W4 `WALL-15322`, One-Voice Run 17 Report `WALL-15323`, & Follow-Up `WALL-15324..15326`; Scheduled 5/5 Refresh `audits 47161/47162`; Post-Compaction 5/5 Refresh `audits 47169/47172` (`#2822-#2825` + Coordinator).
