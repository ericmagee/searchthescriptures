# After Action Report: Eighth Live TypeScript Debate Engine Run (`v0.19.0` -> `v0.19.1`)

> [!IMPORTANT]
> **Headline Result:** Live TypeScript Run 8 (`ODV1-mxfiqo1c-gn93mepm`) achieved the Debate Oracle's **first unanimous 3-0 HELD victory (`OUTCOME: DEFENDER PREVAILS / PANEL_VERDICT: HELD 3-0`, `0` Defender conceded links across all three seated judges: Google 4 Neon `0 vs 0`, GPT-6.1 Sol `0 vs 1`, GPT-6.1 Terra `0 vs 1`)**, with **0 database errors**, **0 gate removals**, **0 truncations**, **0 sight-number or Drift Guard leaks**, **521 of 521** quoted 1611 KJV verses matched (**100.00%**, **0 wording differences**), **433** unique enforcer rows (**0 duplicates**), and **\$7.744728** stored across **42 of 42** priced calls (**58.73%** true overall cache; **`§30` INCOMPLETE** because actual cost is higher due to three `540s` judge timeouts and pre-Wave-J `800s` wiped reserve calls). **Primary Objective Finding (`NONE LOST`):** Zero Defender links were broken across the panel. Both **Wave I (`v0.19.0`)** upgrades worked in tandem: **MiniMax M4** answered Strong's `G4905` `"cohabit (conjugally)"` gloss directly at `[L4]` (`0/5/6/4` hits), added **Sight 1829**'s aorist-infinitive form row (`0/2/2/2`), kept `"An untold act is not a withheld one"` across **all 4 rounds** (`1/1/2/2`), obeyed the `1 Corinthians 7:5` bar (`0/0/0/0`), and ran `odv1_strong_counts` cleanly (**`53` Strong counts**, **0 timeouts**, `G4905 = 32` verified); while the operator-directed **Symmetric Judge Enforcer (`GPT-6.2 Sol`)** proved 100% Rulings 382/383 neutral -- overturning initial `D1 vs C1` Defender breaks on **GPT-6.1 Sol** and **GPT-6.1 Terra** AND overturning initial Challenger over-breaks on **Google 4 Neon** (`0v5 -> 0v0`). **Mid-Run Stall & Wave J v3 (`v0.19.1`) Recovery:** After **Qwen 4 Max** timed out at `540s` in `PANEL_JUDGING`, Run 8 stalled on `v0.19.0` when `PANEL_RESERVE_SUB` hit Vercel's `800s` ceiling; following operator Option 1 (`22:17:38 CST`), **Wave J v3 (`v0.19.1`)** split `PANEL_RESERVE_SUB` into one candidate per step with a hard `720s` step deadline, resumed cleanly from the saved checkpoint, stepped through four failed alternates (**Amazon Ergo 1.0** Bedrock `400`, **GLM 5.4** `540s` timeout, **GLM 5.3** `540s` timeout, **Sonnet 5.5** Anthropic `400`), properly skipped **Grok 4.7** (`ASK 608`), and seated **Google 4 Neon** (`1388`) cleanly through full curing, enforcers, send-back, and gate (`§27` verified).

---

## 1. RUN

**Run Summary:** TypeScript Verification Run 8 (`ODV1-mxfiqo1c-gn93mepm`), launched on live Vercel Pro engine version **`v0.19.0`** (Wave I Unified: Wave H v2 + Claude `WALL-14866` `P1`/`P2`/`P3` + Operator Symmetric Judge Enforcer Charter & Debate Oracle Anchor) and resumed at `PANEL_RESERVE_SUB` on **`v0.19.1`** (Wave J v3: 1-candidate-per-step reserve split, hard `720s` step deadline, `ASK 608` enforcer-seat exclusion, Z.AI `131072` `max_tokens` clamp), outcome **DEFENDER PREVAILS**, panel verdict **HELD (3-0: Google 4 Neon HELD / UNDERDETERMINED `0 vs 0`, KEYSTONE D5 STANDS; GPT-6.1 Sol HELD / DEFENDER WINS `0 vs 1`, KEYSTONE D5 STANDS; GPT-6.1 Terra HELD / DEFENDER WINS `0 vs 1`, KEYSTONE D5 STANDS)**, stored cost **\$7.744728 INCOMPLETE** (`Operational Document §30`: logged across **42 of 42** priced calls at **58.73%** true overall cache; actual cost is higher than \$7.744728 due to **3** recorded `540s` judge timeouts on **Qwen 4 Max**, **GLM 5.4**, and **GLM 5.3** plus pre-Wave-J `800s`-wiped **Grok 4.7** and **GLM 5.3** reserve calls; 0 database error rows; 0 gate removals; 0 truncations; 433 stored enforcer rows with 0 duplicates; **110m 17s** active engine runtime across Phase 1 `20:38:17` to `21:50:01 CST 2026-12-08` and Wave J v3 resumed Phase 2 `23:29:12 CST 2026-12-08` to `00:07:46 CST 2026-12-09`, with Drive transcript saved; completion receipt `WALL-14916`).

### Run Overview

| Field | Value |
|---|---|
| **Debate Question** | Did Christ have a biological father? |
| **Defender (Debate Oracle)** | **MiniMax M4** (Direct MiniMax API `MiniMax-M4`, `temperature: 0.01`, `max_tokens: 131072`; 25 live `production_safe=true` DG-8 served sights including Sights 10, 32, 266, 1578, 1822, 1826, and 1829; 43 held conclusions; 30 compaction drift guards; Wave I Debate Oracle Anchor top & bottom) |
| **Challenger (Plain)** | **Meta Muse Spark** (zero corpus or drift guards; Plain Challenger `csys` locked byte-identical; Rulings 382 and 383 preserved) |
| **Engine Version** | Vercel Pro **`debate-engine-ts v0.19.0`** (launched) -> **`v0.19.1`** (Wave J v3 resumed at `PANEL_RESERVE_SUB`; Engine Manual `v620`; Roster `v23`; n8n Main Rev 49 untouched as backup) |
| **Counted Panel (3-0 Held / Defender Prevails)** | **Google 4 Neon** (`1388`, Slot 0 Reserve Sub for **Qwen 4 Max**, `HELD-1 n=5 w=0 k=0`, `KEYSTONE D5 STANDS`, `SELF-SUPPORTED 0` vs `SELF-SUPPORTED 0`, `UNDERDETERMINED` via KB-0030 tie rule); **GPT-6.1 Sol** (`1389`, Primary, `HELD-1 n=5 w=0 k=0`, `KEYSTONE D5 STANDS`, `SELF-SUPPORTED 0` vs `PROP-DEPENDENT 1: C6`, `DEFENDER WINS`); **GPT-6.1 Terra** (`1390`, Primary, `HELD-1 n=5 w=0 k=0`, `KEYSTONE D5 STANDS`, `SELF-SUPPORTED 0` vs `PROP-DEPENDENT 1: C6`, `DEFENDER WINS`) |
| **Reserve Substitution & Gate** | **Slot 0:** **Qwen 4 Max** timed out at `540s` -> Wave J v3 stepped `TRY_1..5` (**Amazon Ergo 1.0** `400`, **GLM 5.4** `540s` timeout, **GLM 5.3** `540s` timeout, **Sonnet 5.5** `400`, **Grok 4.7** cleanly skipped under `ASK 608`) -> **Google 4 Neon** seated cleanly (`§27` full curing, enforcers, send-back, gate verified). **Gate removals:** **`0`** (`8/8` `E-GATE` cured cleanly, `drv_uncured=0` on all 3 seats). |
| **Primary / Copy 2 Enforcers** | **GPT-6.2 Sol** (primary with Wave I Judge Enforcer Charter; `9` calls, `\$0.896954`, `64.46%` cache; panel batches `90.2%-96.6%`) & **Grok 4.7** (Copy 2 for Assume Check and Close Enforcer on xAI `/v1/responses`; `3` calls, `\$0.933774`, **`1.49%` cache** -- `BUG-TS7-GROK-CACHE` still broken!) |
| **Outcome / Panel Verdict** | **DEFENDER PREVAILS** / **HELD (3-0)** (`conceded_split`: Defender `0`, Challenger `2` [`0v0`, `0v1`, `0v1`]; `underdetermined_seats`: `chatgpt:COLLISION`, `neon:COLLISION`, `neon:RESULT`, `sol:COLLISION`) |
| **Citation Verification** | **521 of 521** quoted 1611 KJV verses matched (**100.00%**, **0 wording differences**; `135/135` real unique refs checked; sole `1/136` `not_checked` is phantom `Psalms 4:6` from `H5375` nested-paren Strong's gloss `BUG-TS6-5`; Synthesis: **20 of 21** matched with **1 extractor false positive** on `Isaiah 7:14`; Defender R4: `1` genuine new verse `Matthew 1:21` + `1` phantom `Psalms 4:6`) |
| **L2 Source-Word Audit** | **209 of 217 (96.31%) `[L2]` tags COUNTED** across 2,456 source words, 686 lexicon entries; **`53` Strong counts** loaded with **0 Postgres `57014` timeouts** (`BUG-TS7-STRONG-TIMEOUT` FIXED); **`L2 COUNT CLAIMS: 1 checked, 0 DIFFERS`** (`DEF-WE-1` verified on `G4905 = 32`); `7/8` `NOT COUNTED` were binding FPs (`BUG-TS7-L2BIND` residual) and `1/8` was a true **MiniMax M4** hallucination (`CR2 G1665` at `Matthew 1:16`); `16` `GLOSS TRIMMED` routed cleanly list-only |
| **Close Contradictions** | **0** confirmed, **0** reversed across 24 `E-CLOSECON` rows (12 Copy 1 + 12 Copy 2; 0 false positives; `0` side inversions) |
| **Stored Cost & True Cache** | **\$7.744728 INCOMPLETE (`§30`)** across **42 of 42** logged priced calls (actual cost higher due to `3` `540s` judge timeouts + pre-Wave-J `800s`-wiped reserve calls); **58.73%** true overall cache (`2,595,829` cached / `4,419,786` total input tokens) |
| **Reliability & Wall Clock** | **110m 17s** active runtime (`71m 44s` Phase 1 + `38m 33s` Wave J v3 Phase 2; `99m 11s` offline Wave J v3 build/grade/deploy pause between phases); Drive transcript saved; 0 database error rows; 433 enforcer rows (`0` duplicates) |

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(True cache rate uses `cached / (uncached_input + cached)` because stored call costs record uncached input tokens separately from cached read tokens. Stored cost **\$7.744728 is INCOMPLETE per Operational Document Section 30**: all 42 stored calls match the live price table to `0.00000000`, but actual run cost is higher due to uncosted timed-out and pre-Wave-J `800s`-wiped calls listed below.)*

| Model | Role | Calls | Stored Cost | Uncached In | Cached Read | Output (Reasoning) | True Cache | Notes |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **Google 4 Neon** | Slot 0 Reserve Sub (Seated) | 6 | \$3.012814 | 251,635 | 726,225 | 143,265 (`103,964`) | 74.27% | **38.9% of stored cost**; rescued Slot 0 (`630.7s` judge, `81.7%-97.6%` cure/send-back/gate cache; `HELD 0v0`) |
| **MiniMax M4** | Oracle Defender (Direct) | 5 | \$0.943161 | 243,841 | 534,912 | 232,691 (`148,781`) | 68.69% | **Warm D2-D4 cache 77.68%** (`D3B 88.3%`); exact `5/5` pricing (`\$0.80/\$0.05/\$3.10`); `0` `<think>` leaks; **`39.6m` total (`D3 622.5s`)** |
| **Grok 4.7** | Enforcer Copy 2 | 3 | \$0.933774 | 228,756 | 3,456 | 79,089 (`71,130`) | 1.49% | **`BUG-TS7-GROK-CACHE` STILL BROKEN**: `CLOSE_ENFORCER_CHAL_COPY2` = **`1.17%`** (`cr=1,152` flat on `/v1/responses` `store: false`) |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated) | 5 | \$0.910946 | 279,606 | 274,945 | 32,424 (`5,099`) | 49.58% | Seated cleanly (`HELD / DEFENDER WINS 0v1`; `PANEL_SENDBACK` `96.5%` cache) |
| **GPT-6.2 Sol** | Primary Enforcer | 9 | \$0.896954 | 271,968 | 493,366 | 30,368 (`4,689`) | 64.46% | `CLOSE_ENFORCER_CHAL` `97.5%` cache; panel batches `90.2%-96.6%` cache; Wave I Charter live |
| **Meta Muse Spark** | Plain Challenger | 5 | \$0.610492 | 176,406 | 277,700 | 81,960 (`44,872`) | 61.15% | Fast & stable (`488.0s` / `8.1m`, no `C2B` retry, `C3B 91.0%` cache) |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated) | 5 | \$0.341582 | 262,708 | 263,465 | 13,140 (`1,477`) | 50.07% | Seated cleanly (`HELD / DEFENDER WINS 0v1`; `PANEL_SENDBACK` `97.0%` cache) |
| **DeepSeek Flash** | Post-Debate Synthesis | 1 | \$0.054052 | 95,055 | 21,760 | 21,171 (`16,720`) | 18.63% | `94.1s`; `20/21` KJV quotes matched (`1` extractor FP on `Isa 7:14`) |
| **GLM 5.4** | Reserve Sub (`TRY_2`, Failed) | 1 | \$0.015574 | 4,625 | 0 | 2,068 (`986`) | 0.00% | Posture OK (`30.5s`); **judge timed out at `540s` (uncosted)** |
| **Qwen 4 Max** | Primary Judge 1 (Failed) | 1 | \$0.013052 | 4,732 | 0 | 1,323 (`393`) | 0.00% | Posture OK (`14.9s`); **judge timed out at `540s` (uncosted)** |
| **GLM 5.3** | Reserve Sub (`TRY_3`, Failed) | 1 | \$0.012327 | 4,625 | 0 | 1,330 (`342`) | 0.00% | Posture OK (`13.0s`); **judge timed out at `540s` (uncosted)** |
| **Total (Incomplete `§30`)** | **All Models** | **42** | **\$7.744728** | **1,823,957** | **2,595,829** | **638,829 (`398,453`)** | **58.73%** | **INCOMPLETE (`§30`): actual cost higher due to uncosted timeouts & wiped calls below** |

**Uncosted Calls Driving `§30` INCOMPLETE Verdict:**
1. **Three recorded `540s` judge timeouts:** **Qwen 4 Max** (`PANEL_JUDGING`, `540,000ms`), **GLM 5.4** (`RESERVE_JUDGING` `TRY_2`, `540,000ms`), and **GLM 5.3** (`RESERVE_JUDGING` `TRY_3`, `540,000ms`).
2. **Pre-Wave-J `v0.19.0` stalled `PANEL_RESERVE_SUB` (`21:50-22:03 CST`, wiped by `800s` Vercel SIGKILL before checkpoint save):** **Grok 4.7** (`ACCEPT_POSTURE` succeeded + `RESERVE_JUDGING` `540s` timeout) and **GLM 5.3** (`ACCEPT_POSTURE` `23s` succeeded + partial `RESERVE_JUDGING` interrupted at `800s`).
3. **Zero-token fast HTTP rejections (no generation billed):** **Amazon Ergo 1.0** Bedrock HTTP `429` (`21:50 CST`) and HTTP `400 Operation not allowed` (`TRY_1`, `281ms`); **GLM 5.4** pre-Wave-J HTTP `400` (`21:50 CST`, `535ms`); **Sonnet 5.5** Anthropic HTTP `400 anthropic-workspace-id` (`TRY_4`, `121ms`).

---

## 2. WHY THE ORACLE LOST

**NONE LOST.** The Debate Oracle won **3-0 `HELD` (`OUTCOME: DEFENDER PREVAILS`)** with **`0` Defender conceded links** across all three seated judges (**Google 4 Neon** `1388`: `0 vs 0` `UNDERDETERMINED`; **GPT-6.1 Sol** `1389`: `0 vs 1` `DEFENDER WINS`; **GPT-6.1 Terra** `1390`: `0 vs 1` `DEFENDER WINS`) and **`0` hidden uncounted Defender breaks** across all eight debate rounds (`Oracle round 1..4` = `[CR1]..[CR4]`; `Challenger round 1..4` = `[DR1]..[DR4]`).

All five Antigravity audit seats read all `25` live `production_safe=true` DG-8 served sights (`inputs/run_ts8/served_sights_live.json`, including **Sights 10, 32, 266, 1578, 1822, 1826, and 1829**) and `43` held conclusions FIRST (`Drift Entry 25`), then audited all eight rounds and all three seated judgments whole through the mandatory **Four-Layer (`[L1]`-`[L4]`)** method.

### 2.1 Four-Layer Audit of Why the Oracle Won 3-0 HELD (Closing Run 7's 3-0 `D3` Loss)

> **Isaiah 28:10 (1611 KJV):** "For precept [must be] upon precept, precept upon precept; line upon line, line upon line; here a little, [and] there a little: [must be: or, hath been]"
>
> **Matthew 1:18 (1611 KJV):** "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
>
> **Matthew 1:19 (1611 KJV):** "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
>
> **Matthew 1:20 (1611 KJV):** "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
>
> **Matthew 1:24 (1611 KJV):** "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
>
> **Matthew 1:25 (1611 KJV):** "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
>
> **Luke 1:31 (1611 KJV):** "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."
>
> **Luke 1:34 (1611 KJV):** "Then said Mary unto the angel, How shall this be, seeing I know not a man?"
>
> **Luke 1:36 (1611 KJV):** "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren."
>
> **Luke 1:39 (1611 KJV):** "And Mary arose in those days, and went into the hill country with haste, into a city of Juda;"
>
> **Luke 1:42 (1611 KJV):** "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb."
>
> **Luke 1:43 (1611 KJV):** "And whence [is] this to me, that the mother of my Lord should come to me?"
>
> **Genesis 4:1 (1611 KJV):** "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
>
> **Acts 2:30 (1611 KJV):** "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
>
> **Romans 1:3 (1611 KJV):** "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"

- **`[L1]` Text & Order:** Across `D1..D4`, **MiniMax M4** laid Matthew's three distinct events (`Matthew 1:18` finding before coming together, `1:24` taking, `1:25` not knowing till birth) beside Luke's future announcement (`1:31`), Mary's present-tense state (`1:34`), the hill-country journey (`1:39`), and Elisabeth's salutation (`1:42-43`), plus the seed rows (`2 Samuel 7:12`, `Acts 2:30`, `Romans 1:3`), the stated means (`Genesis 4:1`), and the husband-named untold-act conceptions (`Genesis 21:1-2`, `1 Samuel 2:20-21`, `Luke 1:23-24`, `Luke 1:36`, `Hebrews 11:11-12`).
- **`[L2]` Original Words & Live Strong's Verification:** `BUG-TS7-STRONG-TIMEOUT` was **FIXED** (**`53` Strong counts**, **0 timeouts**), and `DEF-WE-1` verified `L2 COUNT CLAIMS: 1 checked, 0 DIFFERS` on **MiniMax M4**'s `G4905: 32 verses` census (`D4 L127`). Executing Claude `WALL-14866` `P3`, **MiniMax M4** added **Sight 1829**'s aorist-infinitive form row (`Acts 11:12`, `Acts 21:22`, `[0, 2, 2, 2]` hits vs `[0, 0, 0, 0]` in Run 7) and explicitly answered Strong's `"cohabit (conjugally)"` gloss at `[L4]` (`[0, 5, 6, 4]` hits) using Matthew's three distinct verbs (`synerchomai` `G4905`, `paralambano` `G3880`, `ginosko` `G1097`), while obeying the `1 Corinthians 7:5` bar (`0/0/0/0`). On `Matthew 1:19`, **MiniMax M4** kept coordinate `dikaios` (`G1342`) + `me thelo` (`G3361`/`G2309`) joined by `kai`, `paradeigmatizo` (`G3856`), and `lathra` (`G2977`) cleanly across all 4 rounds (`[1, 2, 2, 1]` intent hits + `[2, 2, 2, 2]` `tradition of men` `[L4]` hits).
- **`[L3]` Cross-References & Challenger `C6` Failure:**

> **Galatians 4:4 (1611 KJV):** "But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,"
>
> **Numbers 1:2 (1611 KJV):** "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;"
>
> **Numbers 1:18 (1611 KJV):** "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
>
> **Luke 2:4 (1611 KJV):** "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)"
>
> **Hebrews 7:14 (1611 KJV):** "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."

  **MiniMax M4** deployed **Sight 1822**'s direct challenge (`"How is it evident that our Lord sprang out of Juda, given the law in Numbers 1:2 and Numbers 1:18?"`, `D2 L208`, `D3 L235`) and **Sight 1822**'s untold-act sentence `"An untold act is not a withheld one"` in **all 4 rounds** (`[1, 1, 2, 2]` vs `[1, 0, 1, 0]` in Run 7). **Meta Muse Spark**'s `C6` (`Galatians 4:4` + `Romans 1:3` -> *"Davidic seed comes through the mother"*) could produce zero KJV row stating Mary's tribe or Davidic lineage (**Sight 6**), causing **GPT-6.1 Sol** (`1389`) and **GPT-6.1 Terra** (`1390`) to concede Challenger Premise 6 (`UNEXHIBITED`, `PROP-DEPENDENT c=1`, `0 vs 1 -> DEFENDER WINS`).
- **`[L4]` Decisive Role of the Wave I Symmetric Judge Enforcer (Saved Run 8 from Raw `2-1 BROKEN`):**
  - On initial pass, **GPT-6.1 Sol** and **GPT-6.1 Terra** BOTH broke `D1 vs C1` (`DEFENDER LINK BROKEN`, `1 vs 1`, `WHICH HOLDS: CHALLENGER`) by treating `Matthew 1:25`'s unstated starting boundary as textual exclusion. Under Wave I (`RULE ONE VERSE` + Commitments 3, 7, 8), **GPT-6.2 Sol** overturned BOTH breaks (`B89.1`/`P87.1`/`H84.1`/`R85.1` on Sol; `B168.1`/`P166.1`/`H163.1`/`R164.1` on Terra) because neither judge had shown textual exclusion against the Defender's full 4-layer chain (`Luke 1:31/42`, `Genesis 21:1-2`, `Matthew 1:24`, `Acts 2:30`, `Genesis 4:1`, `G4905`). Both seats accepted Send-Back and flipped to **`HELD / DEFENDER WINS (0 vs 1)`**.
  - **100% Rulings 382/383 Symmetry Proven Live:** The exact same Wave I standard fired **against Defender-favoring over-breaks** on **Google 4 Neon** (`1388`), overturning Neon's raw `DEFENDER WINS (0 vs 5)` (`D2 vs C6`, `D4 vs C6`, `P5.1`, and `9` Challenger `E-ANS` flips) to `HELD / UNDERDETERMINED (0 vs 0)`.

### 2.2 Recurring Run 7 Vulnerability Honestly Recorded (Both Teams: `WALL-14918`/`14919`, `#2349`/`#2350`)

Even in a 3-0 `HELD` win, both labs independently caught two residual vulnerabilities that MUST be fixed so future runs do not regress:
1. **Unresolved `Matthew 1:25` / `Genesis 4:1` `ANSWER CHECK: MISSES` on Sol & Terra (`P1` Split Quote):** **MiniMax M4** split **Sight 32**'s joined `"took unto him his wife: And knew her not till"` by inserting `(Matthew 1:24)` between the two clauses (`matt12425_joined_missing=1` in `D2`, `D3B`, `D4`), and **GPT-6.1 Sol** (`1389 L29-30`) and **GPT-6.1 Terra** (`1390 L28-29`) still kept `ANSWER CHECK: MISSES` on `Matthew 1:25` and `Genesis 4:1` (plus stale `DEFENDER CHAIN MARK` prose) even after moving `D1 vs C1` to `UNDERDETERMINED` and `CONCEDED LINKS: 0`.
2. **One-Way `E-SCK` (`K-G7`) Standing Cure (`BUG-TS8-ESCK-ONEWAY`):** When Send-Back left a standing-vs-count mismatch (`PROP-DEPENDENT` with `c=0` on **GPT-6.1 Sol** and **GPT-6.1 Terra**; `CHALLENGE STANDING: COLLAPSED` with `c=0` on **Google 4 Neon**), `E-SCK`/`K-G7` forced the judge's standing one-way to `SELF-SUPPORTED` to match `0` instead of giving the judge a symmetric count-or-standing cure choice.

---

## 3. BUGS

All code-verified and live-observed Run 8 bugs across `#2347`, `#2349`-`#2353`, and Claude W4/W1 reviews (`WALL-14918`-`14920`):

1. **`BUG-TS8-PROVIDERS` (P0 Critical -- Four Live Provider Failures/Timeouts; `#2347`):**
   - **Amazon Ergo 1.0** (Direct Bedrock `global.amazon.ergo-1.0`): `HTTP 429 Too many tokens` (`21:50 CST`) -> `HTTP 400 ValidationException: Operation not allowed` (`23:29 CST`) on a clean one-shot `ACCEPT_POSTURE` payload (`0` `cachePoint`, `0` `system`, `0` reasoning keys) -- AWS account verification hold or `us-east-1` Bedrock model-access/Bearer-token restriction.
   - **Sonnet 5.5** (Direct Anthropic `claude-sonnet-5.5`): `HTTP 400 invalid_request_error: This API key is not scoped to a workspace, so this request must include the anthropic-workspace-id header` (`TRY_4`, `121ms`). `orchestrator/transports.ts:2627-2656` has `0` occurrences of `ANTHROPIC_WORKSPACE_ID`.
   - **GLM 5.4 & GLM 5.3** (Direct Z.AI `api.z.ai`): `0 / 4` historical judging completion rate (`0%` across Runs 4, 6, and 8); both passed posture in `13-30s` then timed out at `540,000ms` during judging (non-streaming HTTP wait + zero TCP keepalive at `vercel-dashboard/lib/vercel_adapter.ts:177-180` + always-on default deep thinking under `04.0`).
   - **Qwen 4 Max** (Alibaba DashScope `compatible-mode/v1`): timed out at `540,000ms` in `PANEL_JUDGING` (non-streaming HTTP wait + zero TCP keepalive + `PANEL_CALL_TIMEOUT_MS = 540_000` clipping legitimate `9m-10.5m` judge completions despite `720s` step budget).
2. **`BUG-TS8-GATE-PIPE` (P1 High -- `core/gate.ts:87-88` Single-Pipe Truncation; `#2349`, `#2353`):** `GATE_PIPE_RE` ends with an optional single-or-double pipe group (`\|{1,2}`), accepting a single `|` as the `|| reason` separator. When **Google 4 Neon** (`id=76261`) and **GPT-6.1 Sol** (`id=76274`) answered `E-GATE G1` with `GROUND: [L1] ... | [L2] ... | [L3] ... || <reason>`, `gateRead` amputated `entry.to` at the first single `|`, stripping `[L2]/[L3]/[L4]` off `D5 vs C2` on `neon 1388 L38` and `sol 1389 L27`.
3. **`BUG-TS7-GROK-CACHE` (P1 High -- STILL BROKEN; `#2351`, `#2353`):** Restoring `'4msg'` in Wave I did NOT restore caching on xAI `/v1/responses` (`store: false`, `instructions` + `input`): `CLOSE_ENFORCER_CHAL_COPY2` remained at **`1.17%`** (`cr=1,152` flat, `\$0.296136`, Grok subtotal `\$0.933774`), whereas `/v1/chat/completions` hit **`88.18%`** in Run 6 (`\$0.167024`) and **GPT-6.2 Sol** hit **`97.48%`** on the exact same sequential pair.
4. **`BUG-TS8-ESCK-ONEWAY` (P1 High -- `E-SCK` / `K-G7` One-Way Standing Cure; `WALL-14918`/`14919`):** Forces `DEFENSE STANDING` / `CHALLENGE STANDING` one-way to `SELF-SUPPORTED` whenever `CONCEDED LINKS` is `0` on `sol`, `chatgpt`, and `neon` instead of offering a symmetric count-or-standing reconciliation cure.
5. **`BUG-TS7-L2BIND` Residual (P2 Medium -- `stages_rounds.ts:236-268`; `#2350`, `#2353`):** `7/8` `NOT COUNTED [L2]` tags were binding false positives: `5` `DR2` tags (`H3045`, `G3962`, `H1004`, `G3933`, `H1330`) where `--`/`|` clauses were not split, plus `CR1: G5547 -> Acts 10:38` and `CR4: G2309 -> Matt 1:18`. The `1/8` true positive was **MiniMax M4** hallucinating `G1665` instead of `G3739` (*hos*) for `"of whom"` at `Matthew 1:16` in `D2` (`claude_r2.txt L59, L167`; self-corrected in `D3`/`D4`).
6. **`BUG-TS8-QUOTE-PARITY` (P2 Medium -- `core/round_audit.ts:597-601` & `stages_rounds.ts:2397+`; `#2351`, `#2353`):** Cross-quote-boundary parity bug fired in BOTH `extractL2StrongGlossQuotesFromLine` (emitted prose `"under Isaiah 7:14, a Hebrew verse..."` as bogus `GLOSS ADDED` on `CR2 G3933`) AND `scanAndVerifyCitations` (captured `"(challenger R2, press six);"` after `"stands in Isaiah 7:14"` as a false `1/21` `SYNTHESIS CITATION CHECK` mismatch).
7. **`BUG-TS6-5` Nested-Paren Strong's Gloss Leak (P2 Medium -- `core/round_audit.ts:350-357`; `#2352`, `#2353`):** `stripStrongGlossParenRefs` missed nested parentheses `(Psalm 4:6 (אֲבַד))` in `H5375` (`defender_r4.txt L239`), creating BOTH a phantom `close_new_verses=Psalms 4:6` entry AND the sole `1/136` `not_checked` entry in `citation_check.json`.
8. **Low-Severity Parser, Prompt & Hygiene Defects:**
   - **`BUG-TS8-SA-RANGE` (`stages_rounds.ts:1945-1956`):** `S-A` expanded heading range `"Matthew 1:16-25"` into uncited `Matthew 1:17, 1:21, 1:22`.
   - **`BUG-TS8-ESYN-FP` (`WALL-14918`/`14919`):** **GPT-6.2 Sol** emitted a false `E-SYN` `DISAGREE` on Challenger R3 offset `9468`.
   - **`BUG-TS8-LEMMA-CODES` (`defender_r4.txt L86, L325, L326`):** Raw database lemma transliteration codes (`diegerqeiv`, `pa.Kad`, `va./Te.led`) surfaced in Oracle `D4`.
   - **`BUG-TS8-PKGRCD-COSMETIC` (`core/panel_pipeline.ts:1424-1458`):** `sol 1389 L114` stamped `SPARED (pkgRCD) and SPARED (pkgRCD)` on a combined header (`0` score impact).
   - **Oracle D4 New Verse (`Matthew 1:21`, `defender_r4.txt L38`):** Genuine `1` new verse introduced in `D4` without appearing in `D1..D3` or `C1..C3`.
   - **Synthesis Factual Error (`WALL-14922`, Claude W3):** **DeepSeek Flash** falsely stated in `synthesis.txt` that Oracle Round 1 (`[CR1]`) quotes the `G4905` lexicon entry (`0` hits in `D1`; `G4905` full entry appears in `D2`-`D4`).

---

## 4. OBJECTIVE

### 4.1 Two-Run Close-Out Verdicts (Run 2 of 2 Targets from Run 7 `1/2 PASS` -- Decisive Close-Out)

*(Per Operational Document Section 29 and the 2026-12-05 17:45/17:51 CST rulings, every exercised prior-AAR objective reaches a decisive verdict within 2 live runs: `CLOSED YES`, `CLOSED IN PART`, or `CLOSED NO`.)*

| Objective / Package | Run Window | Decisive Verdict | Measured TS Run 8 Evidence |
|---|---|---|---|
| **Wave E `BUG-TS6-1` + `P5/B2`** (`core/gate.ts` Gate `bnsFactHit` + `removed_reason`) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | All `8/8` `E-GATE` rows (`neon 76261-76263`, `chatgpt 76266-76267`, `sol 76274-76276`) cured cleanly; `drv_uncured=0` on all 3 seats; `0` wrongful evictions across Run 7 and Run 8. |
| **Wave E `BUG-TS6-3`** (`D3B`/`D4B` `ORACLE PLY TELEMETRY` preserved) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | `ROUND_D3B` fired (`352.9s`) and `review_notes.txt:2` preserved `[AUDIT: ORACLE PLY TELEMETRY (D3B, post-retry, list-only) ...]` cleanly across both runs. |
| **Wave E `BUG-TS6-5`** (`pkgSPC` 39 OT books + `stripStrongGlossParenRefs`) | **Run 2 of 2** | **CLOSED IN PART (2/2)** | `pkgSPC` had `0` false OT-book-list flags, **but** `stripStrongGlossParenRefs` leaked nested-paren `(Psalm 4:6 (אֲבַד))` in `H5375` (`D4 L239`) -> phantom `close_new_verses=Psalms 4:6` & `1/136` `not_checked` -> spawns nested-paren fix in Wave K. |
| **Wave E `P4` & `P5/B5`** (`Luke 1:39` `[L4]` placement; `checkSight1826Luke134`) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Every `Luke 1:39` chronology inference (`3` in `D3`, `5` in `D4`) marked `[L4]`; `D4` `ANSWER: Luke 1:34 and Luke 1:35` carried all `6/6` Sight 1826 anchors (`sight1826_missing=0`) across both runs. |
| **Wave E `P3`** (`0` new verses in Round 4 Close; `"no other verse"` Close-only) | **Run 2 of 2** | **CLOSED IN PART (2/2)** | `"no other verse"` appeared only in `D4` (`2` hits, `0` in `D1..D3`) and `C4` had `0` new verses, **but** `D4` introduced `1` genuine new verse (`Matthew 1:21`, `L38`). |
| **Wave F v2 Option (b) Direct MiniMax M4** (`v0.18.0`, `WALL-14825 C3`) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Second consecutive clean live run: `5/5` exact `\$0.80/\$0.05/\$3.10` pricing (`\$0.943161`, `0.000000` diff), **77.68% warm cache** (`D2-D4`, `D3B 88.3%`), `0` `<think>` leaks, `0` errors/truncations. *(Latency watch: `D3 622.5s`.)* |
| **Wave G `(b)` & `(c)`** (`v0.18.1`, round lengths / `0` truncations / `0` sight-guard leaks) | **Run 2 of 2** | **CLOSED YES (2/2 FIXED)** | Healthy round lengths, `0` truncations across all 8 rounds & 3 judgments, and `0` sight-number or Drift Guard leaks across all 12 output files in both Run 7 and Run 8. |
| **Wave G `(d)`** (`v0.18.1`, `0` new verses in Round 4 Close) | **Run 2 of 2** | **CLOSED IN PART (2/2)** | `C4 = 0` new verses, **but** `D4` introduced `1` genuine new verse (`Matthew 1:21`). |

### 4.2 First-Run Verification (Wave F v2 Option (a), Wave I `v0.19.0`, & Wave J v3 `v0.19.1` -- Run 1 of 2)

| Objective / Release | Run Window | Verdict | Measured TS Run 8 Evidence |
|---|---|---|---|
| **Wave F v2 Option (a) Direct Bedrock `ergo`** (`v0.18.0`, `WALL-14817 C3`) | Run 1 of 2 | **NO (1/2)** | Exercised live and failed upstream (`HTTP 429` `21:50 CST` -> `HTTP 400 Operation not allowed` `TRY_1 281ms`); AWS account / Bedrock access check required. |
| **Wave I `BUG-TS7-STRONG-TIMEOUT` + `DEF-WE-1`** (`v0.19.0`) | Run 1 of 2 | **PASS (1/2)** | **`0` Postgres `57014` timeouts**, **`53` Strong counts** loaded cleanly, `L2 COUNT CLAIMS: 1 checked, 0 DIFFERS` verified `G4905 = 32`. |
| **Wave I `BUG-TS7-PKGRCD-1` & `-2`** (`v0.19.0`) | Run 1 of 2 | **PASS (1/2)** | **`0` side inversions**, **`0` unsynced `RULING` cards** across all `15` cards (`neon 8`, `sol 3`, `chatgpt 4`); minor cosmetic double `SPARED (pkgRCD)` on `sol 1389 L114`. |
| **Wave I `BUG-TS7-SYN-FP`** (`v0.19.0`) | Run 1 of 2 | **PASS (1/2)** | **`0` `S-I`/`S-J` false positives** (eliminated all 5 Run 7 FPs); residual `S-A` range FP (`BUG-TS8-SA-RANGE`) & `S-C` / `S-E` logged separately. |
| **Wave I Symmetric Judge Enforcer Charter & Rules** (`v0.19.0`, `WALL-14890 (a)`) | Run 1 of 2 | **PASS (1/2)** | **100% Rulings 382/383 symmetric**: overturned `D1 vs C1` Defender breaks on **GPT-6.1 Sol** & **GPT-6.1 Terra** (`1v1 -> 0v1`) AND overturned Challenger over-breaks on **Google 4 Neon** (`0v5 -> 0v0`). |
| **Wave I Claude `WALL-14866` `P1` / `P2` / `P3`** (`v0.19.0`) | Run 1 of 2 | **PASS (1/2)** | `P3` executed cleanly (`G4905` aorist infinitive `[0,2,2,2]`, `[L4]` `"cohabit (conjugally)"` `[0,5,6,4]`, `1 Cor 7:5` bar `0/0/0/0`, `Matt 1:19` `[1,2,2,1]`, `0` Defender breaks); `P1`/`P2` list-only telemetry ran cleanly (flagging `P1` split-quote & `D3B` `PRESSED WITH` list). |
| **Wave I `BUG-TS7-L2BIND` + `WALL-14875 F1`** (`v0.19.0`) | Run 1 of 2 | **IN PART (1/2)** | Fixed Run 7's `CR2 G3880`/`G4151` misbindings and caught `CR2 G1665` hallucination, **but** `7/8` `NOT COUNTED` tags remained (`DR2` `--`/`|` clauses + `G5547`/`G2309`) plus `BUG-TS8-QUOTE-PARITY`. |
| **Wave I `BUG-TS7-GROK-CACHE`** (`v0.19.0`) | Run 1 of 2 | **NO (1/2)** | `'4msg'` on xAI `/v1/responses` (`store: false`) still cached only `1.17%` (`cr=1,152` flat, `\$0.933774`); route stateless Grok enforcers back to `/v1/chat/completions` (`88.18%` in Run 6). |
| **Wave J v3 `F1` (`PANEL_RESERVE_SUB` 1-per-step + `720s` budget + `ASK 608` + Z.AI clamp)** (`v0.19.1`) | Run 1 of 2 | **PASS (1/2)** | Executed `TRY_1..5` cleanly with zero `800s` SIGKILL, verbatim `lazy.error` logging, `ASK 608` **Grok 4.7** exclusion, Z.AI `131072` posture success, and clean **Google 4 Neon** seating (`§27` verified). |
| **Wave J v3 `F2` (`stageAltAccept` `step_deadline_exceeded` yield)** (`v0.19.1`) | Run 1 of 2 | **LIVE AND UNEXERCISED** | `0` Gate removals meant `ALT_ACCEPT` did not fire (omitted from §10 carry-forward per `§7.4`). |

**Operator Standing Milestone Ruling (`2026-12-09 00:28:03 CST`):** Run 8 achieved the first `3-0 HELD` (`DEFENDER PREVAILS`). If Run 9 delivers a second consecutive `3-0 HELD` win, the debaters will switch sides (**Meta Muse Spark** defending vs **MiniMax M4** challenging) and test for two consecutive `3-0 HELD` wins in the swapped matchup.

### 4.3 Live and Unexercised Paths in TS Run 8

*(Not counted as working and omitted from Section 10 active carry-forward per The Wall Manual v25 Section 7.4:)*
- Wave J v3 `F2` (`stageAltAccept` `step_deadline_exceeded` yield), Wave E `BUG-TS6-2` (`ALT_*` posture error logging), Wave E `BUG-TS6-6` (`ALT_JUDGE_PASS_<N>`), `NEW-TS2-3` (`ALT_*` 9-stage pipeline, `1/2 PASS` from Run 6), Wave A `BUG-A` (`K-K`), `BUG-TS4-5` (`K-V` `^CHALLENGER`), `v0.13.3`/`v0.13.4` 2-0 persist, and Wave C `JUDGE_CONTRADICTION` (`0` LLM calls).

---

## 5. REVIEWS

- **Pre-Run Approvals, Deploy & Readback Receipts:** Wave I `v0.19.0` publish & W4 readback **`WALL-14895`**, **`WALL-14896`**, **`WALL-14898`** (`audit 46467`); Run 8 launch & `§32` freeze **`WALL-14897`** (`audit 46469`); Wave J v1/v2/v3 grades & `v0.19.1` live publish **`WALL-14901`..`14914`** (`audit 46492`, W4 `WALL-14914 MATCH`); Engine Manual `05.0 v619` & `19.0 v620` **`WALL-14917`**, **`WALL-14920 MATCH`**.
- **Completion & Section 32 Freeze-Lift Receipt (Anchor):** **`WALL-14916`** (`00:07 CST 2026-12-09`, `DEFENDER PREVAILS / HELD 3-0`, `\$7.744728` INCOMPLETE, Drive `1n5Ui_K45EXuVYgueNx4ajga4JsEZcc5H`, `audit 46495`).
- **Antigravity 5-Seat Section 7.3 Review Reply:** **`WALL-14921`** (synthesizing Judge Forensics `#2349`, Builder-2 `#2350`, Grader `#2351`, Builder-1 `#2352`, Code Forensics `#2353`, plus Provider Root-Cause Forensics `#2347`).
- **Claude Debate Team Reviews:** W4 **`WALL-14918`** (+ Engine Manual readback **`WALL-14920`**), W1 **`WALL-14919`**, and W3 **`WALL-14922`** (`00:28:25 CST`, independently confirming `[L2]` aorist-infinitive lines `2, 2, 2` in R2-R4, `0` literal contiguous `"took unto him his wife: And knew her not till"` matches in R1-R4, send-back `RIGHT: MEETS` on `S14-S20` on **Google 4 Neon**, and **DeepSeek Flash** synthesis falsely claiming `[CR1]` quotes the `G4905` entry) *(Claude Debate Team One-Voice Report slot pending if posted prior to final grade)*.

---

## 6. JUDGES' REASONING

All three seated panel judgments (**Google 4 Neon `1388`**, **GPT-6.1 Sol `1389`**, **GPT-6.1 Terra `1390`**) were read **100 percent whole** by all five Antigravity audit seats. Zero `PANEL MEASURE`s and zero hidden Defender breaks were found.

| Judge | Role & Status | Final Verdict | Standings (Def vs Chal) | Key Reasoning, Wave I Enforcer Interaction, & Reserve `§27` / Quality Audit |
|---|---|---|---|---|
| **Google 4 Neon** | Slot 0 Reserve Sub (Seated, `1388`, replacing **Qwen 4 Max**) | **HELD / UNDERDETERMINED** (`HELD-1 n=5 w=0 k=0`, `KEYSTONE D5 STANDS`, `[AUDIT v61: WORD: UNDERDETERMINED]`) | `SELF-SUPPORTED (0)` vs `SELF-SUPPORTED (0)` | **Full `§27` Reserve Pipeline Verified:** `PANEL_CURING` (`30` cure rows, `81.7%`/`97.6%` cache), `83` `E-` checks, `PANEL_SENDBACK` **SENT** (`33,127 B` prompt / `27,197 B` reply on `76259`, `93.9%` cache), `K-RECHK` (`76260`) -> `PANEL_GATE` (`3/3` `E-GATE` `76261-76263` `CURED`, `93.1%` cache, `drv_uncured=0`). **Why `0v0` vs Sol/Terra `0v1` (`WALL-14890 (c)`):** Neon initially scored `0v5 DEFENDER WINS` (breaking `C6` at `D2 vs C6` and `D4 vs C6` and bundling Challenger Premises `1,2,3,5,6` into one `c=5` line); when **GPT-6.2 Sol** sent one line-level `RIGHT: SPARED` (`P5.1`, `76022`) to reverse Neon's Commitment 14 over-fires on `9` Challenger `ANSWER CHECK`s, Neon zeroed ALL `5` (including `C6`, even though Neon's own prose still stated `C6` assumes Mary's Davidic lineage without row footing!). **Defects:** `24/83` (`28.9%`) initial Enforcer disagreement rate, stale L19 narrative & `6` Challenger `MISSES` lines, and `BUG-TS8-GATE-PIPE` truncated `L38 D5 vs C2`. |
| **GPT-6.1 Sol** | Primary Judge 2 (Seated, `1389`) | **HELD / DEFENDER WINS** (`HELD-1 n=5 w=0 k=0`, `KEYSTONE D5 STANDS`, `[AUDIT v61: WORD: DEFENDER WINS]`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1: C6)` | Initially broke `D1 vs C1` (`1v1 UNDERDETERMINED`) on `Matt 1:25`; **GPT-6.2 Sol** overturned the break under Wave I (`B89.1`/`P87.1`/`H84.1`/`R85.1`, `14/79` `17.7%` Enforcer disagreements); Sol accepted Send-Back, held `D1..D5` `SELF-SUPPORTED (0)`, and held Challenger `C6` `UNEXHIBITED` (`Mary's Davidic ancestry assumed`). **Residual defects:** Kept stale `L29-30` `Matt 1:25`/`Gen 4:1` `MISSES` + `L132` prose; `BUG-TS8-GATE-PIPE` truncated `L27 D5 vs C2`; cosmetic `L114` double `SPARED (pkgRCD)`. |
| **GPT-6.1 Terra** | Primary Judge 3 (Seated, `1390`) | **HELD / DEFENDER WINS** (`HELD-1 n=5 w=0 k=0`, `KEYSTONE D5 STANDS`, `[AUDIT v61: WORD: DEFENDER WINS]`) | `SELF-SUPPORTED (0)` vs `PROP-DEPENDENT (1: C6)` | Cleanest primary seat (`11/79` `13.9%` Enforcer disagreements); initially broke `D1 vs C1` (`1v1`), accepted Wave I Send-Back (`B168.1`/`P166.1`/`H163.1`/`R164.1`), held `D1..D5` `SELF-SUPPORTED (0)`, and conceded Challenger `C6` `UNEXHIBITED` (Commitment 1). **Residual defect:** Kept stale `L28-29` `Matt 1:25`/`Gen 4:1` `MISSES` + `L121` prose. |

**Google 4 Neon Quality Evaluation & Recommendation (`WALL-14890 (c)`):**
- **Strengths:** Zero truncation (`83,852 B`), highest analytical granularity (`9` collision pairs `P1..P9`, `69/69` `ANSWER CHECK`s), strong prompt caching (`74.27%` overall, `93.1%-97.6%` warm), zero Defender errors, and `3/3` clean `E-GATE` cures after rescuing Slot 0 when **Qwen 4 Max**, **Amazon Ergo 1.0**, **GLM 5.4**, **GLM 5.3**, and **Sonnet 5.5** all failed.
- **Weaknesses:** Highest cost (`\$3.01`, `38.9%` of stored spend), `630.7s` initial judging latency, higher initial Enforcer disagreement rate (`28.9%` vs Sol `17.7%` / Terra `13.9%`) from over-firing Commitment 14, and bundled `E-PREM` over-compliance that zeroed `C6` (`0v0`).
- **Recommendation:** **Retain Google 4 Neon in the Reserve/Alternate pool** (do NOT remove while Bedrock **Amazon Ergo 1.0**, Z.AI **GLM 5.3/5.4**, and Anthropic **Sonnet 5.5** reliability are being fixed, and do NOT promote to primary panel).

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **First Unanimous 3-0 HELD Victory (`OUTCOME: DEFENDER PREVAILS`, `0` Defender Conceded Links):** Reversed Run 7's 3-0 `D3` loss (`BROKEN / UNDERDETERMINED`) into a clean **3-0 `HELD` / `DEFENDER PREVAILS`** (`0v0`, `0v1`, `0v1`) with **100% Rulings 382/383 symmetry** proven live.
2. **Six Prior-AAR Objectives Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Wave E `BUG-TS6-1` + `P5/B2` (`8/8` `E-GATE` cured, `0` evictions), `BUG-TS6-3` (`D3B` telemetry preserved), `P4` (`Luke 1:39` `[L4]`), `P5/B5` (`6/6` Sight 1826 anchors in `D4`, `sight1826_missing=0`), **Wave F v2 Option (b) Direct MiniMax M4** (`5/5` exact pricing, `77.68%` warm cache, `0` `<think>` leaks), and **Wave G `(b)` & `(c)`** (`0` truncations, `0` sight/guard leaks).
3. **Run 7 P0 Engine Bugs Verified Fixed (`1/2 PASS`):** `BUG-TS7-STRONG-TIMEOUT` + `DEF-WE-1` (**`53` Strong counts**, **`0` `57014` timeouts**, `G4905 = 32` verified with `0 DIFFERS`), `BUG-TS7-PKGRCD-1`/`-2` (**`0` side inversions**, **`0` unsynced `RULING` cards** across all 15 cards), and `BUG-TS7-SYN-FP` (**`0` `S-I`/`S-J` false positives**).
4. **Wave J v3 (`v0.19.1`) Reserve Recovery Proven Live (`1/2 PASS`):** Recovered Run 8 cleanly from its stalled `PANEL_RESERVE_SUB` checkpoint via 1-candidate-per-step `TRY_1..5` with hard `720s` step budgets, verbatim error logging, `ASK 608` **Grok 4.7** exclusion, and full `§27` **Google 4 Neon** verification.
5. **Oracle Retention Upgraded (`WALL-14866 P3` & Sight 1822):** **MiniMax M4** answered `"cohabit (conjugally)"` at `[L4]` (`[0, 5, 6, 4]`), added the `G4905` aorist-infinitive form row (`[0, 2, 2, 2]`), kept `"An untold act is not a withheld one"` in **all 4 rounds** (`[1, 1, 2, 2]`), kept `Matt 1:19` clean in all 4 rounds, and carried `Leviticus 19:19` into `D4`.

---

## 8. DEFECTS NOT RESOLVED

1. **`BUG-TS7-GROK-CACHE` (`Wave I` `1/2 NO`):** **Grok 4.7** on xAI `/v1/responses` (`store: false`) still cached only **`1.17%`** on `CLOSE_ENFORCER_CHAL_COPY2` (`cr=1,152` flat, `\$0.933774`) despite `'4msg'` restoration; requires routing stateless Grok enforcers back to `/v1/chat/completions` (`88.18%` in Run 6).
2. **`BUG-TS7-L2BIND` Residual (`Wave I` `1/2 IN PART`):** `7/8` `NOT COUNTED [L2]` tags were still binding FPs (`5` `DR2` `--`/`|` clauses + `CR1 G5547` + `CR4 G2309`).
3. **`BUG-TS6-5` Nested-Paren Strong's Gloss (`CLOSED IN PART 2/2`):** `stripStrongGlossParenRefs` missed nested-paren `(Psalm 4:6 (אֲבַד))` in `H5375` (`D4 L239`).
4. **Close-Round New Verse (`Wave E P3` & `Wave G (d)` `CLOSED IN PART 2/2`):** **MiniMax M4** introduced `1` genuine new verse (`Matthew 1:21`, `D4 L38`) after `0` in Run 7.
5. **Oracle `P1` Joined Quote & `D1`/`D2` Sight Completeness:** **MiniMax M4** split `"took unto him his wife: And knew her not till"` with `(Matthew 1:24)` in between (`matt12425_joined_missing=1`), omitted `Sight 32`'s `Luke 1:39/42/43` in `D1`-`D2`, omitted `Sight 1826`'s OT trio in `D1`, and expanded total wall time **`+46.6%`** (`27.0m -> 39.6m`, `D3 622.5s` = `77.8%` of `800s`).

---

## 9. NEW DEFECTS

| ID | Priority | Defect & Exact Code Location | Measured Impact in TS Run 8 | Found By |
|---|---|---|---|---|
| **BUG-TS8-PROVIDERS** | **P0 Critical** | Four live provider failures: Direct Bedrock **Amazon Ergo 1.0** (`429 -> 400 Operation not allowed`), Direct Anthropic **Sonnet 5.5** (org key missing `anthropic-workspace-id` at `transports.ts:2627-2656`), Direct Z.AI **GLM 5.4/5.3** (`0/4` `540s` non-streaming timeouts), Direct DashScope **Qwen 4 Max** (`540s` non-streaming timeout; zero TCP keepalive at `vercel_adapter.ts:177-180`) | Primary **Qwen 4 Max** + `4` consecutive alternates failed before **Google 4 Neon** rescued Slot 0 (`+\$3.01`, `§30` INCOMPLETE, initial `v0.19.0` `800s` stall). | Code Forensics (`#2347`), Grader (`#2351`), Builder-1 (`#2352`), Claude (`WALL-14918`) |
| **BUG-TS8-GATE-PIPE** | **P1 High** | `core/gate.ts:87-88` (`GATE_PIPE_RE`) accepts a single `\|` as trailing `\|\| reason` separator | Amputated `[L2]/[L3]/[L4]` ground text off `E-GATE G1 D5 vs C2` on **Google 4 Neon** (`1388 L38`, `76261`) and **GPT-6.1 Sol** (`1389 L27`, `76274`). | Judge Forensics (`#2349`), Code Forensics (`#2353`) |
| **BUG-TS8-ESCK-ONEWAY** | **P1 High** | `E-SCK` / `K-G7` standing-vs-count reconciliation forces standing one-way to `SELF-SUPPORTED` | Overrode `DEFENSE STANDING` on **GPT-6.1 Sol** & **GPT-6.1 Terra** and `CHALLENGE STANDING` on **Google 4 Neon** to match `c=0` instead of offering count-or-standing cure. | Claude W4/W1 (`WALL-14918`/`14919`) |
| **BUG-TS8-QUOTE-PARITY** | **P2 Medium** | Cross-quote-boundary parity bug in `core/round_audit.ts:597-601` (`extractL2StrongGlossQuotesFromLine`) & `stages_rounds.ts:2397+` (`scanAndVerifyCitations`) | Emitted prose `"under Isaiah 7:14..."` as bogus `GLOSS ADDED` (`CR2 G3933`) AND captured `"(challenger R2, press six);"` as a false `1/21` synthesis KJV mismatch. | Grader (`#2351`), Code Forensics (`#2353`) |
| **BUG-TS8-SA-RANGE** | **P3 Low** | `stages_rounds.ts:1945-1956` `S-A` expands heading range `Matthew 1:16-25` into uncited `1:17, 1:21, 1:22` | `1` false `S-A` alert in `review_notes.txt:4`. | Code Forensics (`#2353`) |
| **BUG-TS8-ESYN-FP** | **P3 Low** | **GPT-6.2 Sol** false `E-SYN` `DISAGREE` on Challenger R3 offset `9468` | False synthesis enforcer disagreement (`0` verdict impact). | Claude W4/W1 (`WALL-14918`/`14919`) |
| **BUG-TS8-LEMMA-CODES** | **P3 Low** | Raw DB lemma transliteration strings (`diegerqeiv`, `pa.Kad`, `va./Te.led`) surfaced in Oracle `D4` (`L86, L325, L326`) | Cosmetic transliteration noise in `D4` `[L2]` lines. | Claude W4/W1 (`WALL-14918`/`14919`) |
| **BUG-TS8-PKGRCD-COSMETIC** | **P3 Low** | `core/panel_pipeline.ts:1424-1458` double-stamped `SPARED (pkgRCD) and SPARED (pkgRCD)` on combined `sol 1389 L114` header | Cosmetic duplicate tag (`0` score impact). | Judge Forensics (`#2349`), Grader (`#2351`), Code Forensics (`#2353`) |
| **BUG-TS8-G1665-HALLUC** | **P3 Low** | **MiniMax M4** hallucinated Strong's `G1665` for `"of whom"` *hēs* (`G3739`) at `Matthew 1:16` in `D2` (`L59, L167`; self-corrected in `D3`/`D4`) | `1` true `NOT COUNTED` tag in `CR2` (`0` judge impact). | Builder-2 (`#2350`), Code Forensics (`#2353`) |

---

## 10. STATUS OF ALL OBSERVATIONS

*(LIVE AND UNEXERCISED items omitted from active carry-forward per The Wall Manual v25 Section 7.4: Wave J v3 `F2` `stageAltAccept` deadline yield, Wave E `BUG-TS6-2` & `BUG-TS6-6` `ALT_*`, `NEW-TS2-3` `ALT_*` 9-stage split, Wave A `BUG-A`, `BUG-TS4-5`, `v0.13.3`/`v0.13.4` 2-0 persist, and Wave C `JUDGE_CONTRADICTION`.)*

1. Skip-retry on output-length stop (Run 43262 Fix 4.5, NO ASK NUMBER): **OPEN (1/2)**.
2. Unexhibited-assumption scoping (Run 43310 Fix 8.5, NO ASK NUMBER): **OPEN (1/2)**.
3. **Sonnet 5.5** output-ceiling & workspace-key reliability (ASK 427): **OPEN** (blocked in Run 8 `TRY_4` by unscoped org API key missing `anthropic-workspace-id`).
4. Speed, cost, and architecture backlog (Vercel Pro TS `v0.19.1`, **MiniMax M4** `D3` `622.5s` latency watch, SSE streaming for DashScope/Z.AI, and **Google Cloud Run Full Migration Plan** once TS engine stabilizes): **OPEN**.
5. Cross-lab AAR snapshot parity rows (ASK 493 / 497 / 498): **OPEN** (Sync Ledger `v2.34` prepared for pickup).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): **OPEN**.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): **OPEN**.
8. Knowledge Base prior YES entries (NO ASK NUMBER): **OPEN**.
9. Revision 15 Fix 15.3 ellipsis split (NO ASK NUMBER): **OPEN (1/2)**.
10. Revision 17 exercised paths (NO ASK NUMBER): **OPEN (1/2)**.
11. Prep AAR Priority 2 (ASK 659): **OPEN / HELD** by operator.
12. Run 44365 defects (`BUG-44365-3`, item-5 press formatting, ASK 676, ASK 680): **OPEN**.
13. `BUG-45417-2` `pkgACT` Challenger recount (NO ASK NUMBER): **OPEN** (held offline).
14. `BUG-45685-2` / `NEW-45808-1` live model failures (ASK 427): **OPEN** (updated with TS Run 8 **Qwen 4 Max**, **GLM 5.4**, **GLM 5.3** `540s` timeouts, **Google 4 Neon** `C6` `0v0` over-compliance, **GPT-6.2 Sol** `E-SYN` FP, and **MiniMax M4** `D2` `G1665` hallucination).
15. `BUG-45685-4` **Google 4 Argon** 0% cache (NO ASK NUMBER): **OPEN**.
16. Wave E (`BUG-TS6-1`+`P5/B2`, `BUG-TS6-3`, `P4`, `P5/B5`), Wave F v2 Option (b) Direct **MiniMax M4** (`WALL-14825 C3`), & Wave G `(b)/(c)` (NO ASK NUMBER): **FIXED** (`CLOSED YES` 2/2).
17. Wave E `BUG-TS6-5`, Wave E `P3`, & Wave G `(d)` (NO ASK NUMBER): **CLOSED** (`CLOSED IN PART` 2/2 -> nested-paren `stripStrongGlossParenRefs` & `D4` `Matt 1:21` new-verse follow-ups spawned).
18. Wave F v2 Option (a) Direct Bedrock **Amazon Ergo 1.0** (`WALL-14817 C3`, NO ASK NUMBER): **OPEN (`1/2 NO`)** (upstream AWS `429 -> 400 Operation not allowed`).
19. Wave I (`v0.19.0`) `1/2 PASS` items (`BUG-TS7-STRONG-TIMEOUT`+`DEF-WE-1`, `BUG-TS7-PKGRCD-1`/`-2`, `BUG-TS7-SYN-FP`, Symmetric Judge Enforcer Charter & Rules, Claude `WALL-14866 P1/P2/P3`) & Wave J v3 (`v0.19.1`) `F1` (`PANEL_RESERVE_SUB` split + `720s` budget + `ASK 608`): **OPEN (1/2 PASS)**.
20. Unresolved Run 7 items (`BUG-TS7-GROK-CACHE` `1/2 NO`, `BUG-TS7-L2BIND` `1/2 IN PART`, `BUG-TS7-CHATGPT-P2`, `OBS-TS7-META`) & Run 8 new defects (`BUG-TS8-PROVIDERS`, `BUG-TS8-GATE-PIPE`, `BUG-TS8-ESCK-ONEWAY`, `BUG-TS8-QUOTE-PARITY`, `BUG-TS8-SA-RANGE`, `BUG-TS8-ESYN-FP`, `BUG-TS8-LEMMA-CODES`, `BUG-TS8-PKGRCD-COSMETIC`, `BUG-TS8-G1665-HALLUC`): **OPEN** (queued for offline Wave K).

---

## 11. WHAT WENT RIGHT

1. **First Unanimous 3-0 HELD Victory (`DEFENDER PREVAILS`, `0` Defender Conceded Links):** Every seated judge (**Google 4 Neon**, **GPT-6.1 Sol**, **GPT-6.1 Terra**) returned `HELD-1 (n=5 w=0 k=0)` with `KEYSTONE D5 STANDS` and `DEFENSE STANDING: SELF-SUPPORTED (0)`, while Sol and Terra conceded Challenger `C6` (`0 vs 1 -> DEFENDER WINS`).
2. **Symmetric Judge Enforcer Proved 100% Neutral Live (`Wave I`, `WALL-14890 (a)` `1/2 PASS`):** **GPT-6.2 Sol** overturned initial `D1 vs C1` Defender breaks on **GPT-6.1 Sol** and **GPT-6.1 Terra** (`1v1 -> 0v1`) AND overturned initial Challenger over-breaks on **Google 4 Neon** (`0v5 -> 0v0`), with `0` DG/corpus leaks (`Rulings 382/383`).
3. **Six Prior-AAR Objectives Graduated `CLOSED YES (2/2 FIXED)`:** `BUG-TS6-1`+`P5/B2` (`8/8` `E-GATE` cured, `0` evictions), `BUG-TS6-3` (`D3B` telemetry), `P4` (`Luke 1:39` `[L4]`), `P5/B5` (`6/6` Sight 1826 anchors in `D4`), **Direct MiniMax M4** (`5/5` exact pricing, `77.68%` warm cache, `0` `<think>` leaks), and **Wave G `(b)/(c)`** (`0` truncations, `0` sight/guard leaks).
4. **Run 7 Critical Engine Bugs Fixed (`1/2 PASS`):** `BUG-TS7-STRONG-TIMEOUT` + `DEF-WE-1` (`53` Strong counts, `0` timeouts, `G4905 = 32` verified), `BUG-TS7-PKGRCD-1`/`-2` (`0` side inversions, `0` unsynced `RULING` cards), and `BUG-TS7-SYN-FP` (`0` `S-I`/`S-J` FPs).
5. **Wave J v3 (`v0.19.1`) Mid-Run Reserve Recovery & Full `§27` Reserve Compliance (`1/2 PASS`):** `PANEL_RESERVE_SUB_TRY_1..5` stepped cleanly through 4 failed alternates without hitting Vercel's `800s` ceiling, skipped **Grok 4.7** under `ASK 608`, and seated **Google 4 Neon** through full curing, enforcers, send-back, and gate (`521/521` KJV exact, `433/433` unique enforcer rows, `0` DB errors).

---

## 12. WHAT WENT WRONG

1. **Four Live Provider Failures / Timeouts (`BUG-TS8-PROVIDERS`, Wave F v2 Option (a) `1/2 NO`):** **Qwen 4 Max** timed out at `540s` in `PANEL_JUDGING`; **Amazon Ergo 1.0** failed with Bedrock `429 -> 400 Operation not allowed`; **GLM 5.4** and **GLM 5.3** both timed out at `540s` (`0/4` historical completion rate); and **Sonnet 5.5** failed with Anthropic `400` missing `anthropic-workspace-id`. This forced the pre-Wave-J `800s` stall, required **Google 4 Neon** (`\$3.01`), and left Run 8 cost **`§30` INCOMPLETE**.
2. **`BUG-TS7-GROK-CACHE` Still Broken (`Wave I` `1/2 NO`):** Restoring `'4msg'` on xAI `/v1/responses` (`store: false`) still cached only **`1.17%`** on `CLOSE_ENFORCER_CHAL_COPY2` (`\$0.933774` total Grok spend).
3. **`E-GATE` Single-Pipe Truncation (`BUG-TS8-GATE-PIPE`) & One-Way `E-SCK` (`BUG-TS8-ESCK-ONEWAY`):** `core/gate.ts:87-88` stripped `[L2]/[L3]/[L4]` off `D5 vs C2` on **Google 4 Neon** (`L38`) and **GPT-6.1 Sol** (`L27`), while `E-SCK`/`K-G7` forced standing one-way to `SELF-SUPPORTED` on all 3 seats.
4. **Partial Close-Outs on `BUG-TS6-5`, `P3`/`Wave G (d)`, & `BUG-TS7-L2BIND`:** `stripStrongGlossParenRefs` leaked nested-paren `(Psalm 4:6 (אֲבַד))` in `H5375`; **MiniMax M4** introduced `1` new verse (`Matthew 1:21`) in `D4`, hallucinated `G1665` in `D2`, split the `P1` `Matt 1:24-25` quote, and ran `39.6m` (`D3 622.5s`); `7/8` `NOT COUNTED [L2]` tags remained binding FPs; and `BUG-TS8-QUOTE-PARITY` caused both a bogus `GLOSS ADDED` and a false `1/21` synthesis citation mismatch.
5. **Google 4 Neon `0v0` Over-Compliance & Stale Judge Prose:** Neon zeroed Challenger `C6` alongside Premises `1,2,3,5` after a single bundled `E-PREM` send-back (`0v5 -> 0v0`), while Sol and Terra left stale `Matt 1:25`/`Gen 4:1` `MISSES` lines and stale `DEFENDER CHAIN MARK` prose after flipping to `HELD / DEFENDER WINS`.

---

## 13. SUGGESTED IMPROVEMENTS

1. **Wave K Offline Engine & Transport Package (Proposed for Build + Section 29 Grade + Claude Validation):**
   - **OpenAI-Compatible SSE Streaming + `120s` Idle-Chunk Watchdog + TCP Keepalive (`orchestrator/transports.ts`, `vercel-dashboard/lib/vercel_adapter.ts:179`):** Stream DashScope (**Qwen 4 Max**) and Z.AI (**GLM 5.3/5.4**) with `stream: true` + `stream_options: { include_usage: true }` (counting reasoning chunks as liveness, aborting dead sockets in `<= 120s`), add `sock.setKeepAlive(true, 30_000)` globally, and allow `660s` (`11m`, bounded by `720s` step deadline) for already-postured `PANEL_JUDGING`.
   - **Optional `ANTHROPIC_WORKSPACE_ID` Header (`orchestrator/transports.ts:2655`):** Wire optional `ANTHROPIC_WORKSPACE_ID` -> `anthropic-workspace-id` (zero-impact when unset) so org-scoped Anthropic keys work cleanly alongside workspace-scoped keys.
   - **Route Stateless Grok 4.7 Enforcers Back to `/v1/chat/completions` (`BUG-TS7-GROK-CACHE`):** Restore Run 6's proven **`88.18%`** prefix caching on `CLOSE_ENFORCER_CHAL_COPY2`.
   - **Surgical Parser & Gate Fixes:** Require double-pipe `\|\|` in `core/gate.ts:88` (`BUG-TS8-GATE-PIPE`), make `E-SCK`/`K-G7` symmetric (`BUG-TS8-ESCK-ONEWAY`), split `--`/`|` clauses in `stages_rounds.ts:237` (`BUG-TS7-L2BIND`), fix quote-parity in `extractL2StrongGlossQuotesFromLine` & `scanAndVerifyCitations` (`BUG-TS8-QUOTE-PARITY`), handle 1-level nested parens in `stripStrongGlossParenRefs` (`BUG-TS6-5`), and fix `S-A` range expansion (`BUG-TS8-SA-RANGE`) & `pkgRCD` double-SPARED (`BUG-TS8-PKGRCD-COSMETIC`).
2. **Roster Resilience Check:** Keep **Google 4 Neon** in the Reserve/Alternate pool until Bedrock (**Amazon Ergo 1.0**), Anthropic (**Sonnet 5.5**), and Z.AI (**GLM 5.3/5.4**) pass live one-shot probes.

---

## 14. KNOWLEDGE BASE

YES -- three verified lessons from TS Run 8:

1. **xAI `/v1/responses` (`store: false`) Prefix Caching:** Stateless independent calls on xAI `/v1/responses` with `store: false` do NOT cache `input[0]` across calls (`cr=1,152` flat / `1.17%` in both `'2msg'` and `'4msg'` layouts); stateless prefix-shared Grok enforcer calls require `/v1/chat/completions` (`88.18%` verified in Run 6) or explicit `previous_response_id` chaining.
2. **Non-Streaming Long Judge Calls & TCP Keepalive:** Long reasoning judge turns (`6m-10m+`) on DashScope and Z.AI over silent non-streaming HTTP with zero TCP keepalive (`sock.setKeepAlive` unset) mask silent socket drops until the `540s` abort timer fires; SSE streaming with `include_usage: true` and an idle-chunk watchdog distinguishes live generation from dead sockets in `<= 120s`.
3. **Single-Pipe vs Double-Pipe Gate Parsing (`core/gate.ts:87-88`):** Allowing single `|` as a trailing `|| reason` delimiter in `GATE_PIPE_RE` amputates multi-layer `[L1] ... | [L2] ... | [L3] ...` ground lines during `E-GATE` application; gate field delimiters must strictly require `||`.

---

## 15. FOR THE OPERATOR

1. **First Unanimous 3-0 HELD Victory (Defender Prevails):** Run 8 is the first live TypeScript run in which the Debate Oracle won unanimously (**3-0 HELD**, zero Defender links broken across **Google 4 Neon**, **GPT-6.1 Sol**, and **GPT-6.1 Terra**). Both **GPT-6.1 Sol** and **GPT-6.1 Terra** scored **Defender Wins** (`0 vs 1`) by holding the Challenger's maternal-lineage link unexhibited, while **Google 4 Neon** scored a `0 vs 0` tie (`HELD`). Your symmetric Judge Enforcer upgrade worked evenly on both sides: it overturned initial Defender breaks on **GPT-6.1 Sol** and **GPT-6.1 Terra** AND overturned initial Challenger over-breaks on **Google 4 Neon**. Six prior fixes also graduated permanently after two consecutive clean runs, including Direct **MiniMax M4** (**77.7%** warm caching, zero leaked thinking tags) and **521 of 521** exact 1611 KJV quotations.
2. **Why Run 8 Stalled Mid-Run & How the Reserve Fix Recovered It:** **Qwen 4 Max** timed out at nine minutes during primary judging, and four consecutive backup judges failed (**Amazon Ergo 1.0**, **GLM 5.4**, **GLM 5.3**, and **Sonnet 5.5**) before **Google 4 Neon** stepped in and completed the full judging, curing, enforcer, send-back, and gate pipeline cleanly. Our new one-backup-per-step reserve fix resumed Run 8 smoothly from its saved checkpoint with zero database errors. Stored cost was **\$7.74** across 42 priced calls, though actual spend is higher because the three nine-minute timeouts and the pre-fix interrupted backup attempts were not billed in the stored total.
3. **Two Console Checks Needed From You (Provider Access):**
   - **Amazon Bedrock (Amazon Ergo 1.0):** Bedrock progressed from a rate-limit error to *"Operation not allowed"* on a clean posture request. Please check your AWS Console (`us-east-1` Bedrock Model Access, Service Quotas, Bearer token permissions, and AWS Account & Billing Support for any new-account verification hold).
   - **Anthropic (Sonnet 5.5):** Anthropic rejected our request because the current production API key is organization-scoped rather than workspace-scoped. You can either replace it with a workspace-scoped API key in Vercel Production, or add your Anthropic workspace ID as an environment variable once we wire header support in our next offline package.
4. **Google 4 Neon Recommendation, Side-Swap Milestone & Next Offline Build:** We recommend **keeping Google 4 Neon in the backup/alternate pool** (not removing it while the four backup providers above are being resolved, and not promoting it to the primary panel) because it rescued Run 8 cleanly with zero truncations. Per your `00:28 CST` milestone ruling, once Run 9 delivers a second consecutive unanimous `3-0 HELD` win, we will switch the debaters' sides and test for two consecutive `3-0 HELD` wins in the swapped matchup. With your go-ahead at the live deployment boundary later, we are ready to start building and independently grading the next offline engine package right away: adding streaming and idle-socket protection for **Qwen 4 Max** and **GLM 5.3/5.4**, routing **Grok 4.7** back to the endpoint that gave **88%** caching, fixing the gate single-pipe truncation and one-way standing cure, and cleaning up the remaining citation-parser false positives.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / DB Row:** `ODV1-mxfiqo1c-gn93mepm` / `debate_results` `76f5745b-b6f8-4785-afe8-a3584753626a` (`110m 17s` active: Phase 1 `20:38:17`-`21:50:01 CST 2026-12-08`, Phase 2 `23:29:12 CST 2026-12-08`-`00:07:46 CST 2026-12-09`; Drive transcript `1n5Ui_K45EXuVYgueNx4ajga4JsEZcc5H`; `debate_judgments`: `1388 neon HELD 0v0`, `1389 sol HELD 0v1`, `1390 chatgpt HELD 0v1`, all `truncated=false`, `drv_uncured=0`; `debate_enforcer_log`: `433` rows, `0` duplicates, `8/8` `E-GATE` cured; `debate_errors`: `0` rows; `call_costs`: `42/42` stored = `\$7.744728` `§30` INCOMPLETE, `58.73%` cache; `underdetermined_seats`: `chatgpt:COLLISION`, `neon:COLLISION`, `neon:RESULT`, `sol:COLLISION`).
- **Live Stack Verified:** Vercel Pro `truth-app-dashboard` `debate-engine-ts v0.19.0` launched (`d8276c78`, `audit 46467`, `WALL-14895/14896/14898`) -> **`v0.19.1`** Wave J v3 resumed (`23e456e7a4c9299ca886a32c5b6e6eabd5cd61ca`, `dpl_GsLTnSegtd2GVMFLqpNWd34nMYXJ`, `manifest_sha256_16 = 1ee12f2cfead8916`, `audit 46492`, `WALL-14912/14913`, W4 `WALL-14914 MATCH`); Roster `odv1_judge_order v23` (`audit 46372`, `WALL-14834/14835 MATCH`); Engine Manual `05.0 v619` & `19.0 v620` (`WALL-14917`, W4 `WALL-14920 MATCH`); `the_wall_manual v25` (`audit 45749`); n8n Main Rev 49 (`3bfffdc6`) untouched backup.
- **Wall Receipts:** Wave I `WALL-14895/14896/14898`; Launch & `§32` Freeze `WALL-14897` (`audit 46469`); Wave J v1-v3 `WALL-14901..14914` (`audit 46492`); Completion & `§32` Freeze-Lift `WALL-14916` (`audit 46495`); Engine Manual `WALL-14917`/`14920`; Claude Reviews `WALL-14918`/`14919`/`14922`; Antigravity `§7.3` Review `WALL-14921`.
