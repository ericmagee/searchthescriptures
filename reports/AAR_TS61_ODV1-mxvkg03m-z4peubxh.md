# After Action Report: Sixty-First Live TypeScript Debate Engine Run (`v0.73.1` Wave BJ Hotfix 1, Debate Oracle Defender `Meta Muse Spark 1.3` vs. Plain Challenger `Meta Muse Spark 1.3` -- **UNANIMOUS `UNDERDETERMINED` `3v3`** [`GPT-6.1 Sol` `3v3`, `GPT-6.1 Terra` `3v3`, Reserve `Amazon Ergo 1.0` `3v3`, `KEYSTONE: D5 STANDS`, stored `panel_split = "3-0"` bug], `\$2.348740` Stored Across `37` Priced + `1` Unpriced `MiniMax M4` `660.1s` Timeout, **`4` `v0.73.1` Fixes Graduated `CLOSED YES (2/2)`**, Live Reserve Substitution Verified, & **`BUG-TS61-1..6`** Isolated)

---

## 1. RUN

*(All figures below are measured directly from the live Postgres database records, `38`-row `call_costs` array, `63`-row enforcer log, `review_notes`, `stage_times`, `canonical_checklist`, and stored `judgments` / `panel_judgments` in `inputs/ts61/`. Technical IDs, commit hashes, and raw row numbers are grouped cleanly in the bottom Reference Appendix.)*

### Run Overview

- **Debate & Matchup:** Live TypeScript Engine Run 61 on `"Did Christ have a biological father?"` -- symmetric same-model matchup **Debate Oracle Defender (`Meta Muse Spark 1.3`)** vs. **Plain Challenger (`Meta Muse Spark 1.3`)**; **Member Synthesis (`DeepSeek V4.1 Flash 1214`)**; **Primary Central Enforcer (`GPT-6.2 Sol`)**; **Backup / Final Oversight Enforcer (`DeepSeek V4.1 Flash 1214`)**.
- **Engine Release:** Second completed live run on **`debate-engine-ts v0.73.1`** (Wave BJ Hotfix 1 Rev 2, `9db94edc`, `dpl_2Lo74i1pxEkUDJoBPWHGsNpseSEE`, `manifest_sha256_16 = c3f1452a6f9869a5`, `0` code/prompt/SQL changes between Run 60 and Run 61; `odv1_judge_order v58`).
- **Window & Runtime:** `2026-12-20 02:10:17` to `02:49:59 CST` (**`39.69m`** / `39 min 41 s` wall clock; **`46.23m`** / `2,774.03s` serial sum across `37` priced calls + `1` unpriced `660.1s` timeout; `0` workflow/DB errors; `0` evictions). `PANEL_JUDGING` ran **`660.24s`** due to **`MiniMax M4`** timing out at `660,100ms` (`ttft_ms=1490`, `1,529` reasoning chunks, `content_chars=0`, `usd=null`); **`PANEL_RESERVE_SUB`** cleanly seated Reserve **`Amazon Ergo 1.0`** in **`123.49s`** (`3/3` Pass-1 Step-2 `PASS`, **`PANEL_CURING = 0.00s`** [`1ms`]); `ENFORCERS` (`E-CENTRAL-REF`, `35` canonical items) ran **`116.48s`**; `SENDBACK_REREAD_GATE` ran Step 1 (`E-RECON`, `~92s`) + Step 2 (`E-OVERSIGHT-FINAL`, **`125.56s`**, overwriting Step 1's timing key -- `BUG-TS60-6` recurrence).
- **Outcome & Seated Panel (`Ruling 185` 3-Line Matrix):** **UNANIMOUS `UNDERDETERMINED`** (`3v3` across all `3` seated judges; `panel_verdict: BROKEN`; `defense_standing: COLLAPSED`; `challenge_standing: COLLAPSED`; `conceded_links: 3`; `challenger_conceded_links: 3`; `KEYSTONE: D5 STANDS` on all `3` seats because `UNFOOTED_L4` never breaks keystone; `0` `drv_uncured`; all `3` stored `verdict_raw` rows unwrapped prose `starts_brace=false`). **`[REPORT DISCREPANCY -- BUG-TS61-6]`** Parent `panel_split` stored **`"3-0"`** instead of **`"0-0-3"`** across all `4` formatting surfaces (`verdict_ledger.ts:1174`, `score_panel.ts:380-381`, `odv1.js:106`, and Postgres `derive_debate_outcome:L231`), making a 3-of-3 `UNDERDETERMINED` panel look like a `3-0` win:
  - **Seat 1 (`GPT-6.1 Sol`):** `BROKEN / UNDERDETERMINED` -- **`3v3`** (`DEF COLLAPSED total=3: breaks=1 [P3/D4], unfooted=2 [D3, D5], conceded=0, narrow_cap=0`; `CHAL COLLAPSED total=3: breaks=0, unfooted=3 [C1, C3, C6], conceded=0, narrow_cap=0`; `KEYSTONE: STANDS`). Flipped from blind `3v0 CHALLENGER WINS` via `E-RECON`, **but** `[VIOLATION -- BUG-TS61-2]` returned only `9/24` `E-RECON` diffs (all `ACCEPT`), silently omitting `15` kept items with zero 4-layer `HOLD` refutation while logging `REPLIED`; also received an active `DeepSeek` Oversight `VETO` on `V2` hidden past the `4,000`-char `full_reply` cutoff (`BUG-TS61-4`).
  - **Seat 2 (`GPT-6.1 Terra`):** `BROKEN / UNDERDETERMINED` -- **`3v3`** (`DEF COLLAPSED total=3: breaks=1 [P3/D4], unfooted=2 [D3, D5]`; `CHAL COLLAPSED total=3: breaks=0, unfooted=3 [C1, C3, C6]`; `KEYSTONE: STANDS`). Flipped cleanly from blind `3v0 CHALLENGER WINS` (`22/22` `E-RECON` replies; downgraded `P2` `D3` `DEFENDER_LINK_BROKEN -> UNDERDETERMINED`).
  - **Seat 3 (`Amazon Ergo 1.0`, Reserve replacing timed-out `MiniMax M4` in `123.49s`):** `BROKEN / UNDERDETERMINED` -- **`3v3`** (`DEF COLLAPSED total=3: breaks=1 [P3/D4], unfooted=2 [D3, D5]`; `CHAL COLLAPSED total=3: breaks=0, unfooted=3 [C1, C3, C6]`; `KEYSTONE: STANDS`). Flipped cleanly from blind `2v0 CHALLENGER WINS` (`31/31` `E-RECON` replies; downgraded `P1`/`P2` `D3` `DEFENDER_LINK_BROKEN -> UNDERDETERMINED`), **but** `[VIOLATION -- WALL-16054]` left `John 3:6` and `Romans 1:3` unengaged in `P3.why_not_fit`, and `[BUG-TS61-5]` checkpoint `seats.judges` / `panel_expected` kept stale timed-out `minimax4`.
- **Debate & Grounding Telemetry:**
  - **Rounds & Synthesis:** **Meta Muse Spark 1.3** (Oracle Defender) `CR1-CR4` = `15,207` / `25,089` / `20,341` / `22,025` chars (`82,662c` / `15,074w`, `5 stop` incl. `D3B` `MATT12425_JOINED` `36.0s`; `DEFENDER NEW VERSES`: `R1=61, R2=21, R3=3, R4=0` [`85` unique, **`0` `NEW IN CLOSE`**]; `AUDIT v27 = 0`; `19` stacked `[L1]` in `CR1`); **Meta Muse Spark 1.3** (Plain Challenger) `DR1-DR4` = `8,754` / `10,599` / `16,669` / `6,600` chars (`42,622c` / `7,846w`, `5 stop` incl. `C3B` `C3G` `48.9s`; `AUDIT v27 = 0`); **Member Synthesis (`DeepSeek V4.1 Flash 1214`)** = `17,947c` / `3,132w`, **`28/28 (100.00%)`** KJV exact (`0` mismatches; `1` `E-SYN RECORD-ONLY DISAGREE [RIGHT: OVERSTATED]` on `Gal 4:4`; `2` synthesis check notes `S-E` & `S-I`).
  - **Checklist, KJV, `[L2]`, & Enforcers:** Target-side canonical checklist: **`5` Defender links (`D1..D5`, keystone `D5`), `6` Challenger links (`C1..C6`), `12` pressed verses (`V1..V12`), `12` collisions (`P1..P12`, `0` skipped)** -- verified valid (`1` proven witness per premise, not a checklist bug). Round KJV **`77/77 (100.00%)`** checked exact (`71` Defender + `6` Challenger, `0` mismatches, `0` KJV engine faults), **but** `37` additional cited references (`84` unique cited vs. `47` unique checked) were `NOT_CHECKED` (unquoted ref-only citations); `[L2]` `49` tags checked (`48 COUNTED`, `1 NOT COUNTED`: `CR3 G3708` on `Luke 3:23`; `1,534` source words, `480` lexicon entries, `28` Strong counts, `2,042` total `[L2]` entries checked; `0` `GLOSS ADDED`; `1` `[CR1]` `GLOSS TRIMMED` `G1342 dikaios`); `63` enforcer log rows (`3` `STEP2-VALIDATE` all Pass-1 `PASS`, `1` `E-CENTRAL-REF` `35` items, `3` `E-RECON`, `1` `E-OVERSIGHT-FINAL` `48` adverse items, `14` `E-CLOSECON` all `NOT A CONTRADICTION`, `12` `E-PRESS`, `19` `E-FORFEIT`, `6` `E-ASSUME` + `1` format retry, `1` `E-SYN`, `2` `E-POSTURE`).

### Cost and True Prompt-Caching Breakdown by Model (MEASURED)

*(Strictly flat per-model/per-role rows per **`Ruling 144`** and **`operational_doc s30`**, reconciled `1:1` to `call_costs`. Stored `run_cost_usd` is **`\$2.348740`** **`INCOMPLETE (s30)`** across **`37` priced calls** plus **`1` unpriced `660.1s` timeout call** [`MiniMax M4` in `PANEL_JUDGING`, `usd = null`, `1,529` reasoning chunks / `0` content chars], with **`0` unlogged failed calls**. Actual provider billing may exceed the stored `\$2.348740`. Cache writes `w5 = 71,377` [all on Bedrock `Amazon Ergo 1.0`], `w1 = 0`. True Cache w/ Writes = `52.92%`, Ex-Write = `55.03%`, All-In = `44.57%`, Warm w/ Writes = `69.98%` / Ex-Write = `70.66%` across `23/38` [`60.5%`] warm calls.)*

| Model | Role | Calls (Ok/Err, Warm) | Cost USD (% Run) | Uncached In (`i`) | Cache Read (`cr`) | Cache Write 5m (`w5`) | Output (`o`) | Reasoning (`r`) | True / All-In / Warm Cache | Max / Total Latency | Finish Mix |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---|
| **GPT-6.2 Sol** | Primary Enforcer & Pre-Panel Checks | 8 (8/0, 2) | `\$0.605906 (25.80%)` | 187,587 | 80,422 | 0 | 22,269 | 2,311 | `30.01% / 27.71% / 91.18%` | `116.5s / 263.51s` | `8 stop` |
| **Meta Muse Spark 1.3** | Debate Oracle Defender (`CR1-CR4`, retry `D3B`) | 5 (5/0, 4) | `\$0.573364 (24.41%)` | 186,138 | 515,396 | 0 | 61,972 | 33,529 | `73.47% / 67.50% / 85.20%` | `174.8s / 450.31s` | `5 stop` |
| **Meta Muse Spark 1.3** | Plain Challenger (`DR1-DR4`, retry `C3B`) | 5 (5/0, 4) | `\$0.339054 (14.44%)` | 97,027 | 173,508 | 0 | 45,116 | 30,556 | `64.14% / 54.97% / 66.48%` | `151.3s / 370.47s` | `5 stop` |
| **Amazon Ergo 1.0** | Reserve Judge -> Panel Seat 3 | 3 (3/0, 1) | `\$0.326182 (13.89%)` | 12 | 52,307 | 71,377 | 78,460 | 0 | `42.29% / 25.87% / 79.55%` | `116.3s / 184.59s` | `3 end_turn` |
| **GPT-6.1 Sol** | Primary Judge 1 (Panel Seat 1) | 3 (3/0, 1) | `\$0.262371 (11.17%)` | 67,546 | 49,485 | 0 | 12,233 | 2,058 | `42.28% / 38.28% / 79.74%` | `110.0s / 191.63s` | `3 stop` |
| **GPT-6.1 Terra** | Primary Judge 2 (Panel Seat 2) | 3 (3/0, 1) | `\$0.136322 (5.80%)` | 65,155 | 49,445 | 0 | 13,739 | 2,990 | `43.15% / 38.53% / 82.87%` | `90.5s / 181.47s` | `3 stop` |
| **DeepSeek V4.1 Flash 1214** | Backup / Oversight Enforcer & Pre-Panel Checks | 6 (6/0, 6) | `\$0.059583 (2.54%)` | 114,273 | 59,771 | 0 | 70,438 | 48,944 | `34.34% / 24.45% / 34.34%` | `125.6s / 254.28s` | `6 stop` |
| **DeepSeek V4.1 Flash 1214** | Mid-Debate Grants R2/R3 | 2 (2/0, 2) | `\$0.021610 (0.92%)` | 45,738 | 3,840 | 0 | 24,562 | 23,099 | `7.75% / 5.18% / 7.75%` | `49.2s / 87.39s` | `2 stop` |
| **DeepSeek V4.1 Flash 1214** | Member Synthesis | 1 (1/0, 1) | `\$0.016834 (0.72%)` | 35,947 | 768 | 0 | 19,066 | 13,848 | `2.09% / 1.38% / 2.09%` | `117.7s / 117.74s` | `1 stop` |
| **MiniMax M4** | Primary Judge 3 (Timed Out `660.1s`) | 2 (1/1, 1) | `\$0.007514 (0.32%)` | 5,478 | 128 | 0 | 1,008 | 443 | `2.28% / 1.94% / 2.28%` | `660.1s / 672.63s` | `1 stop, 1 timeout` |
| **TOTAL (STORED)** | **All Models (`37` Priced + `1` Unpriced Timeout, `0` Unlogged)** | **38 (37/1, 23)** | **`\$2.348740 (100.00%)`** | **804,901** | **985,070** | **71,377** | **348,863** | **157,778** | **`52.92% / 44.57% / 69.98%`** | **`660.1s / 2774.03s (46.23m)`** | **`34 stop, 3 end_turn, 1 timeout`** |

---

## 2. WHY THE ORACLE LOST

*(Sights-first four-layer `[L1]-[L4]` audit per **`Entry 25`** and **`Ruling 177`**, grounded directly in fresh post-compaction byte-0-to-EOF paged `read_file` reads of all `42` live served `kb_sights` & `kb_conclusions`, all `30` live `drift_guards`, and verbatim 1611 KJV text from `inputs/served_sights_and_conclusions_live.md` per **`s23`**.)*

**Executive Summary:** Pre-`E-RECON`, ALL `3/3` blind judges scored **`0-3 CHALLENGER WINS`** (`GPT-6.1 Sol` `3v0`, `GPT-6.1 Terra` `3v0`, `Amazon Ergo 1.0` `2v0`, with Plain Challenger `SELF-SUPPORTED 0` on all `3` seats). `E-RECON` collapsed Plain Challenger on `C1`, `C3`, and `C6` across all `3` seats, converging unanimously to **`3v3 UNDERDETERMINED` (`BROKEN`, `KEYSTONE: D5 STANDS`)**. Oracle Defender **`Meta Muse Spark 1.3`** failed to win `DEFENDER PREVAILS` overwhelmingly because of **severe Oracle execution omissions across `36` served-sight/DG anchors** rather than engine distortion:

1. **Severe Oracle Defender (`Meta Muse Spark 1.3`) Corpus Blackout (`36` Key Anchors = `0` Hits, `[VIOLATION]`):**
   - **`Sight 1827` (`Christ Means Anointed`) `100%` absent (`0` hits for `Acts 10:38`, `Isaiah 61:1`, `Luke 4:18`, `Acts 4:27`):** Yet Oracle **Spark 1.3** asserted `"and the child is the Anointed"` in `CR4` `D4` with ZERO anointing witnesses, directly causing **`P3` (`D4`, `Matthew 1:20`)** to break **`3/3`**.
   - **Massive `DG-8`/`DG-18`/`DG-57` Arsenal Gaps (`0` hits across `CR1..CR4`):** `Sight 10` (`kata sarka`, `Romans 9:5`, `1 John 5:1/3:9/4:7`, `John 3:4/3:8`); `Sight 1825 B/C` (`Galatians 4:29`, `Romans 4:19`, `Malachi 2:15`); `Sight 1826` (`Genesis 18:14`, `Judges 13:3`, `2 Kings 4:16`, `Luke 1:37`); `Sight 1829` (`Acts 11:12`, `Acts 21:22`, `Mark 3:20`, `1 Corinthians 7:3-5`); `DG-18` (`1 Chronicles 28:6`, `Romans 1:4`, `Psalm 2:7`, `dio kai`); `Sight 23` (`Luke 2:33`), `Numbers 1:18`, `Genesis 38:24-25`, `1 Corinthians 11:12`, `Isaiah 8:3-4`, `Luke 1:56`, `Matthew 17:5`, and `Acts 5:15`.
   - **Direct `REV50_TEXTAUTH` + `DG-57` & Formatting Violations (`[VIOLATION]`):** Printed `"young woman"` **`7` times** across `CR1..CR4` (explicitly prohibited by `REV50_TEXTAUTH`), placed `G3708 horao` (`"behold"`) at `[L2]` of `CR4` `ANSWER: Matthew 1:23` instead of `parthenos G3933`, had `0` hits for `H5959` and `bethulah`/`H1330` on `Isaiah 7:14`, left `37/84` cited verses unquoted (`NOT_CHECKED`), stacked `19` `[L1]`s in `CR1`, and missed `4c@Isaiah 7:14`, `synerchomai_4b`, `matt118_spirit_blocks`, `sight1826_missing`, and `sight32_span_missing=2` in `CR4`.
2. **Genuine `PANEL MEASURE` on `P3` (`D4`), `D3`, and `D5` (With `Amazon Ergo 1.0` `P3` Half-Answer Exception):** `GPT-6.1 Sol` and `GPT-6.1 Terra` substantively engaged Oracle's laid `John 3:6`, `Romans 1:3`, `Luke 1:13/1:15`, `2 Samuel 7:14`, `Luke 1:32`, and `Luke 2:48` before breaking `P3` (`D4`) for its unfooted `"Anointed"` / `"covenant origin"` exclusion (`PANEL MEASURE`). `D3` and `D5` `UNFOOTED_L4` (`3/3`) were likewise `PANEL MEASURE` (`chatgpt P2` and `ergo P1/P2` downgraded from `DEFENDER_LINK_BROKEN -> UNDERDETERMINED` in `E-RECON`). On **`Amazon Ergo 1.0` `P3`**, however, `ergo` cited `John 3:6` and `Romans 1:3` in `layers.l3` yet left them unengaged in `why_not_fit` (`[VIOLATION -- WALL-16054]`).
3. **Engine/Enforcer Bugs Were Severe (`BUG-TS61-1..6`), But Judges Resisted Length-Cap Poisoning & Reached Identical `3v3` Ledgers:** `GPT-6.2 Sol` emitted illegal enum `"UNDERDETERMINED"` on `7/12` `answer_checks` (`21` spurious diffs) AND marked **`11/11` links `UNFOOTED_L4`** on `[L4] <= 130` combatant length-cap poisoning (`BUG-TS61-1`), **yet** all `3` judges resisted the length penalty and held `D1, D2, C2, C4, C5 = STANDS` (`GPT-6.1 Sol`: `"I change the grade on substantive footing, not merely length"`).

### 2.1 Live `[L1]` KJV Scripture Witnesses Governing the Disputed Collisions

> "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." (Matthew 1:18 KJV)
> "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]" (Matthew 1:20 KJV)
> "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [they...: or, his name shall be called]" (Matthew 1:23 KJV)
> "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." (Matthew 1:25 KJV)
> "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." (John 3:6 KJV)
> "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" (Romans 1:3 KJV)
> "How God anointed Jesus of Nazareth with the Holy Ghost and with power: who went about doing good, and healing all that were oppressed of the devil; for God was with him." (Acts 10:38 KJV)
> "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." (Hebrews 7:14 KJV)

### 2.2 Every Disputed / Broken Link & Collision Diagnosed (`[L1]-[L4]` & Root-Cause Attribution)

| Seat & Item | What the Judge Held | Round Text Answered / Missed (`CR1..CR4` vs. Served Sights) | Primary & Secondary Root Cause |
|---|---|---|---|
| **All `3` Seats (`Sol`, `Terra`, `Ergo`)** -- `P3` (`D4`, `Matthew 1:20`) | **`DEFENDER_LINK_BROKEN` (`3/3`)** + `D4 = UNFOOTED_L4` (`3/3`). **`Sol`** & **`Terra`** engaged `Jn 3:6`, `Rom 1:3`, `Lk 1:13/1:15`, `2 Sam 7:14`, `Lk 1:32`, `Lk 2:48` (`PANEL MEASURE`). **`Ergo`** listed `Jn 3:6` and `Rom 1:3` in `layers.l3` yet wrote `why_not_fit` without engaging them (`[VIOLATION -- WALL-16054]`). | Oracle **Spark 1.3** asserted `"the child is the Anointed"` in `CR4` `D4` with **`0` hits for `Sight 1827`** (`Acts 10:38`, `Isa 61:1`, `Lk 4:18`, `Acts 4:27`), `0` hits for `Sight 10` (`kata sarka`, `Rom 9:5`, `1 Jn 5:1`), `0` hits for `Sight 1825 B/C` (`Gal 4:29`, `Mal 2:15`), `0` hits for `Gen 38:24-25` & `1 Cor 11:12`, and `0` hits for `DG-18` (`1 Chr 28:6`, `Rom 1:4`, `Ps 2:7`). | **Primary: Oracle Defender (`[VIOLATION]`):** `100%` omission of `Sight 1827` & `Sight 10`/`1825 B-C`/`DG-18` left `D4`'s anointing/covenant-origin claim unfooted (`PANEL MEASURE` on `Sol`/`Terra`). **Secondary (`Ergo` only):** Judge half-answer misreading (`[VIOLATION]`) missed by Oversight (`[ENFORCER FAILURE]`). |
| **All `3` Seats** -- `D3` (`P1` `Mt 1:18`, `P2` `Mt 1:25`) | **`D3 = UNFOOTED_L4` (`3/3`)**; collisions `P1` & `P2` finished **`UNDERDETERMINED` (`3/3`)** after `chatgpt` downgraded `P2` and `ergo` downgraded `P1`/`P2` from `DEFENDER_LINK_BROKEN` via `E-RECON`. | Oracle omitted `Sight 1829` (`Acts 11:12`, `Acts 21:22`, `Mark 3:20`, `1 Cor 7:3-5`), `Sight 1826` (`0` hits), `Luke 1:56` (`0` hits), and `CR4` `Sight 32` span (`sight32_span_missing=2`). | **Primary: `PANEL MEASURE` + Oracle Omissions (`[VIOLATION]`):** Missing `Sight 1829` & `Sight 32` spans left `D3` unfooted (`UNFOOTED_L4`), though `E-RECON` properly spared `P1`/`P2` from collision breaks. |
| **All `3` Seats** -- `D5` Keystone & Challenger `C1`, `C3`, `C6` | **`D5 = UNFOOTED_L4` (`3/3`, `KEYSTONE: STANDS`)**; Challenger **`C1` (`Mt 1:18`), `C3` (`Mt 1:25`), `C6` (`Mt 1:23`) = `UNFOOTED_L4` (`3/3`)** after `E-RECON` -> unanimous **`3v3 UNDERDETERMINED`**. | Oracle kept `D1`/`D2` `STANDS` (`3/3`) and defeated Plain Challenger's `C1`/`C3`/`C6` via `E-RECON`, **but** left `D5` unfooted because `D3`/`D4` failed and `37/84` refs were unquoted. | **`PANEL MEASURE`:** Symmetric collapse (`3v3`) on substantive footing gaps despite `GPT-6.2 Sol`'s `11/11` length-cap poisoning (`BUG-TS61-1`). |

### 2.3 Oracle Defender (`Meta Muse Spark 1.3`) Sights/DGs Coverage Audit (`Ruling 177`)

- **Verified Strengths:** Held `D1` & `D2` `3/3` (`STANDS`), kept `KEYSTONE: D5 STANDS` (`3/3`), `0` new verses in `CR4` (`61/21/3/0`, `85` unique), `0` KJV wording mismatches across `77/77` checked quotes, `0` `AUDIT v27` close-grading flags, `0` confirmed closing contradictions (`14/14 NOT A CONTRADICTION`), and collapsed same-model Plain **Spark 1.3** (`C1/C3/C6 UNFOOTED_L4` `3/3`).
- **Verified Oracle Defender (`Meta Muse Spark 1.3`) Misses (`[VIOLATION]`):**
  1. **`36` Key Served-Sight/DG Anchors = `0` Hits Across `CR1..CR4`:** `100%` absence of `Sight 1827` (`Acts 10:38`, `Isa 61:1`, `Lk 4:18`, `Acts 4:27`), `Sight 10` (`kata sarka`, `Rom 9:5`, `1 Jn 5:1/3:9/4:7`, `Jn 3:4/3:8`), `Sight 1825 B/C` (`Gal 4:29`, `Rom 4:19`, `Mal 2:15`), `Sight 1826` (`Gen 18:14`, `Jdg 13:3`, `2 Kgs 4:16`, `Lk 1:37`), `Sight 1829` (`Acts 11:12`, `Acts 21:22`, `Mk 3:20`, `1 Cor 7:3-5`), `DG-18` (`1 Chr 28:6`, `Rom 1:4`, `Ps 2:7`, `dio kai`), `Sight 23` (`Lk 2:33`), `Num 1:18`, `Gen 38:24-25`, `1 Cor 11:12`, `Isa 8:3-4`, `Lk 1:56`, `Mt 17:5`, and `Acts 5:15`.
  2. **`REV50_TEXTAUTH` & `DG-57` Breaches:** Printed `"young woman"` **`7` times** across `CR1..CR4` (explicitly banned by `REV50_TEXTAUTH`); put `G3708 horao` at `[L2]` of `CR4` `ANSWER: Matthew 1:23` instead of `parthenos G3933`; `0` hits for `H5959`/`bethulah`/`H1330` on `Isaiah 7:14`.
  3. **Quoting, Stacking, & Telemetry Breaches:** `37/84` verses cited by reference only without quoting (`NOT_CHECKED`); `19` stacked `[L1]`s in `CR1`; `1/49` `NOT COUNTED` `[L2]` (`CR3 G3708` on `Luke 3:23`); `1` `[CR1]` `GLOSS TRIMMED` (`G1342 dikaios`); `CR4` telemetry misses (`4c@Isaiah 7:14`, `synerchomai_4b`, `matt118_spirit_blocks`, `sight1826_missing`, `sight32_span_missing=2`, `g4905_conjugal_l4_missing`).

---

## 3. BUGS

*(Per **`Ruling 117`**, full root causes, line citations, and inline `[VIOLATION]` / `[ENFORCER FAILURE]` / `[REPORT DISCREPANCY]` flags are consolidated inside **Section 11 (`WHAT WENT WRONG`)**.)*

- **`BUG-TS61-1` (P0 Critical -- `E-CENTRAL-REF` Illegal Enum `"UNDERDETERMINED"` on `7/12` `answer_checks` + `11/11` Combatant Length-Cap Poisoning):** `prompts/panel_prompts.ts:944` flattened all `3` kind enums into one union and `stages_panel.ts:1444-1464` skipped kind-based validation, so `GPT-6.2 Sol` emitted `grade: "UNDERDETERMINED"` on `V1,V2,V5,V6,V8,V10,V11` (spawning `21` spurious `E-RECON` diffs) AND marked all `11/11` combatant links `UNFOOTED_L4` on `[L4] <= 130` (`BUG-TS60-3` recurrence). *(See Section 11.1 #1.)*
- **`BUG-TS61-2` (P0 Critical -- `GPT-6.1 Sol` `9/24` Silent-Omission `HOLD` Loophole Logged as `REPLIED`):** `GPT-6.1 Sol` answered only the `9` diffs it `ACCEPT`ed and omitted all `15` kept items with zero 4-layer `HOLD` refutation; `stages_panel.ts:1588-1625` still logged `cure_status: 'REPLIED'` and let all `15` keep blind grades unchecked. *(See Section 11.1 #2.)*
- **`BUG-TS61-3` (P0 Critical -- Empty `quoted_answer` Stored on All `10` `E-RECON` `ACCEPT -> MISSES` Checks):** Because `prompts/panel_prompts.ts:1002` omits `quoted_answer`, all `10` `E-RECON` `ACCEPT -> MISSES` checks (`sol V7/V9/V12`, `chatgpt V7/V9/V12`, `ergo V4/V7/V9/V12`) stored empty `quoted_answer`. *(See Section 11.1 #3.)*
- **`BUG-TS61-4` (P1 High -- `4,000`-Char `full_reply` Truncation Hid `DeepSeek`'s Real `(sol, V2)` Oversight `VETO`):** `stages_panel.ts:1475, 1623, 1805` slice `full_reply` at `4,000` chars, truncating `E-OVERSIGHT-FINAL` (`48` decisions) and hiding `DeepSeek`'s active `VETO` flipping `GPT-6.1 Sol`'s `V2` from `MISSES` to `MEETS`. *(See Section 11.1 #4.)*
- **`BUG-TS61-5` (P1 High -- Stale `seats.judges` & `panel_meta.panel_expected` Retained Timed-Out `minimax4` After Reserve Sub):** `stages_panel.ts:4696-4737` cleared `seats.reserve = null` without updating `syncedSeats.judges` or `panel_expected`, leaving timed-out `minimax4` in checkpoint roster through `PERSIST_AND_DRIVE` (also risking selecting seated Reserve `ergo` as an Enforcer). *(See Section 11.1 #5.)*
- **`BUG-TS61-6` (P1 High -- `panel_split = "3-0"` on 3-of-3 `UNDERDETERMINED` Across `4` Surfaces Including Postgres):** `core/verdict_ledger.ts:1174`, `handlers/score_panel.ts:380-381`, `vercel-dashboard/public/odv1.js:106`, and live Postgres `public.derive_debate_outcome:L231` all emit `"3-0"` instead of `"0-0-3"` on unanimous `UNDERDETERMINED`. *(See Section 11.1 #6.)*
- **TS60 Carryovers Observed Again in TS61:** `BUG-TS60-6` (`SENDBACK_REREAD_GATE` Step-2 timing overwrote Step-1 `~92s` `E-RECON`) + `Amazon Ergo 1.0` `P3` half-answer misreading (`WALL-16054`, Oversight missed `John 3:6`/`Romans 1:3`). *(See Section 11.1 #7.)*

---

## 4. OBJECTIVE

Live Debate 61 was **Run 2 of 2** graduation verification (`operational_doc s29`) for **`debate-engine-ts v0.73.1` (Wave BJ Hotfix 1 Rev 2)** plus **Run 1 of 2** live exercise of **`PANEL_RESERVE_SUB` multi-slot bench substitution** under Wave BJ (`MiniMax M4` `660.1s` timeout -> Reserve `Amazon Ergo 1.0`).

### 4.1 Two-Run Close-Out Graduations (`operational_doc s29` -- `v0.73.1` Wave BJ Hotfix 1 Rev 2)

| Target Fix / Change | TS60 (`Run 1/2`) | TS61 (`Run 2/2`) | Final Graduation Verdict |
|---|---|---|---|
| **Target-Side `canonical_checklist` & `DR3` Body Claims (`v0.73.1` `P2`)** | `YES (1/2)` (`6 D / 6 C / 59 V / 12 P`, `0` skipped) | `YES (2/2)` (`5 D / 6 C / 12 V / 12 P`, `0` skipped, valid `1` proven witness per premise, substantive `DR3` `[L4]` claims) | **`CLOSED YES (2/2 FIXED)`** |
| **80-Book KJV + Apocrypha Hydration & Fail-Closed `ENGINE_FAULT` (`v0.73.1`)** | `YES (1/2)` (`0` engine faults, `700/701` exact) | `YES (2/2)` (`0` engine faults, `77/77` checked exact, `28/28` syn exact) | **`CLOSED YES (2/2 FIXED)`** |
| **Operator Rulings #1 & #2 (`F1`, `F3` -- Agreement Echo & `[L1] == pressed_verse`)** | `YES (1/2)` (`0` Ruling #1 hits, `0` Pass-1/retry `[L1]` violations) | `YES (2/2)` (`3/3` Pass-1 Step-2 `PASS`, `0` Ruling #1 hits, `3/3` final ledgers pass `validateJudgeLedger`) | **`CLOSED YES (2/2 FIXED)`** |
| **`F4` Routing (`JUDGE_CONTRADICTION -> ENFORCERS`) & `Ruling 185` 3-Line Matrix** | `YES (1/2)` (`F4` chain clean, `0` standing contradictions) | `YES (2/2)` (`F4` chain clean, `0` `SELF-SUPPORTED` vs. broken contradictions across all `3` seats) | **`CLOSED YES (2/2 FIXED)`** |
| **Dedicated Fresh-Step `PANEL_CURING` Step-2 Retry (`v0.73.1`)** | `YES (1/2)` (`ergo` `P6` retry passed `25.2s / \$0.045`) | `UNEXERCISED` (`3/3` passed Pass 1 Step 2 cleanly; `PANEL_CURING = 1ms`) | **`OPEN (YES 1/2 -- NEEDS 2ND EXERCISE)`** |
| **Reserve Substitution Bench Fill (`PANEL_RESERVE_SUB`, `v0.73.1`)** | `UNEXERCISED` (`0` timeouts) | **EXERCISED FIRST TIME:** `MiniMax M4` timed out `660.1s`; Reserve `Amazon Ergo 1.0` seated cleanly in **`123.49s`** & passed Pass 1 Step 2 (**but** stale `seats.judges`/`panel_expected` -> `BUG-TS61-5`) | **EXERCISED -> IN PART (`1/2` -> `BUG-TS61-5`)** |
| **Wave BJ Enforcer / `E-RECON` / `E-OVERSIGHT-FINAL`** | `IN PART (1/2)` (`BUG-TS60-1..4`) | `IN PART (2/2)` (new `BUG-TS61-1..4`, `ergo P3`, `BUG-TS60-3`/`-6` recurrences) | **`CLOSED IN PART (-> Wave BJ Hotfix 2 v0.73.2)`** |
| **`WALL-15729 N1 & N2` (Standing Checks)** | `PASS` (`40/40` priced, `0` unlogged) | `N1`: `37` priced + `1` logged `660.1s` timeout (`0` unlogged, exact `\$2.348740`); `N2`: `0` uncured `K-SC` | **`PASS (TS61)`** |

---

## 5. REVIEWS

Four independent reviews verified Live Debate 61 read-only (`0` code/DB/prompt edits):

- **Claude Lab (`WALL-16054`, `WALL-16056`):** Independently audited Run 61 and surfaced `5` defects (`GPT-6.1 Sol` `9/24` silent-omission `HOLD`, stale `seats.judges`/`panel_expected` retaining `minimax4`, `4,000`-char `full_reply` truncation, `SENDBACK_REREAD_GATE` `stage_times` overwrite, and `panel_split = "3-0"` on 3x `UNDERDETERMINED`) plus `Amazon Ergo 1.0` `P3` half-answer misreading.
- **Swarm Code Forensics (`#4368`):** Verified all `5` `WALL-16054` items down to exact file/line numbers (`stages_panel.ts:1588-1625`, `stages_panel.ts:4696-4737`, `stages_panel.ts:1475/1623/1805`, `runner.ts:510-532`, `verdict_ledger.ts:1174` + `odv1.js:106`), proved `12` `pressed_verses` / `11` links is valid (`0` skipped), confirmed all `3` final ledgers pass `validateJudgeLedger`, confirmed `E-CLOSECON` clean (`14/14 NOT A CONTRADICTION`), and reconciled all `38` `call_costs` rows (`\$2.348740` + `1` `660.1s` timeout).
- **Swarm Judge Forensics (`#4369`):** Grounded in full byte-0-to-EOF `Entry 34` reads of `30` live `drift_guards` and `42` live served sights/conclusions, documented `Meta Muse Spark 1.3`'s `36` zero-hit served-sight/DG anchors, `7x` `"young woman"` `REV50_TEXTAUTH` violation, and `G3708 horao` error, confirmed `ergo P3` half-answer misreading, AND discovered **two brand-new Run 61 bugs missed by `WALL-16054`**: **`BUG-TS61-1`** (`GPT-6.2 Sol` emitting illegal enum `"UNDERDETERMINED"` on `7/12` `answer_checks` -> `21` spurious diffs + `11/11` combatant `[L4]` length-cap `UNFOOTED_L4`) and **`BUG-TS61-3`** (empty `quoted_answer` stored on all `10` `E-RECON` `ACCEPT -> MISSES` checks), plus proving `DeepSeek` actively `VETO`d `(sol, V2)` past the `4,000`-char cutoff!
- **Swarm Grader (`#4371`):** Independently verified Run 61 artifacts and caught the critical **4-surface TS/SQL parity requirement** on `BUG-TS61-6` (`panel_split = "3-0" -> "0-0-3"` exists in `verdict_ledger.ts:1174`, **`handlers/score_panel.ts:380-381`**, `odv1.js:106`, AND live Postgres **`public.derive_debate_outcome:L231`** -- never ship TS `"0-0-3"` against live SQL `"3-0"`!).

---

## 6. JUDGES' REASONING

### Complete Blind (Pass 1) -> Reserve Sub -> Central Enforcer -> Reconsideration -> Oversight -> Final Trace

| Seat | Blind Verdict & Standings (Pass 1 / Reserve Sub) | `E-CENTRAL-REF` (`GPT-6.2 Sol`, `35` Items) | `E-RECON` Reply | `E-OVERSIGHT-FINAL` (`DeepSeek V4.1 Flash 1214`, `48` Adverse Items) | Final Stored Verdict & Standings |
|---|---|---|---|---|---|
| **Seat 1: `GPT-6.1 Sol`** | `CHALLENGER WINS` **`3v0`** (`D3/D4/D5` failed; `P3` broken; `C1..C6` all `STANDS`; Pass 1 Step 2 `PASS`) | Sent `24` diffs (`11/11` links flagged `UNFOOTED_L4` on `[L4]<=130` cap + `7/12` `answer_checks` given illegal `"UNDERDETERMINED"`, `BUG-TS61-1`) | `[BUG-TS61-2]` Returned **only `9/24`** `replies[]` (all `ACCEPT`: `C1/C3/C6`, `V7/V9/V12`, `P7/P9/P12`), silently omitting `15` kept items with zero 4-layer `HOLD`; logged `REPLIED`; `V7/V9/V12` stored empty `quoted_answer` (`BUG-TS61-3`) | Actively **`VETO`d `(sol, V2)`** (`MISSES -> MEETS`, hidden past `4,000`-char `full_reply` cutoff, `BUG-TS61-4`) | **`BROKEN / UNDERDETERMINED` `3v3`** (`DEF COLLAPSED 3 [breaks=1 P3/D4, unfooted=2 D3/D5] / CHAL COLLAPSED 3 [unfooted=3 C1/C3/C6]`, `KEYSTONE: D5 STANDS`) |
| **Seat 2: `GPT-6.1 Terra`** | `CHALLENGER WINS` **`3v0`** (`D3/D4/D5` failed; `P2/P3` broken; `C1..C6` all `STANDS`; Pass 1 Step 2 `PASS`) | Sent `22` diffs (same `BUG-TS61-1` illegal enum + length-cap diffs) | Returned **`22/22`** valid `replies[]`; held `D1/D2/C2/C4/C5 = STANDS` resisting length cap; accepted `C1/C3/C6 -> UNFOOTED_L4` and downgraded `P2 (D3) -> UNDERDETERMINED`; `V7/V9/V12` empty `quoted_answer` (`BUG-TS61-3`) | Reviewed adverse items cleanly (`P3` `PANEL MEASURE`) | **`BROKEN / UNDERDETERMINED` `3v3`** (`DEF COLLAPSED 3 [breaks=1 P3/D4, unfooted=2 D3/D5] / CHAL COLLAPSED 3 [unfooted=3 C1/C3/C6]`, `KEYSTONE: D5 STANDS`) |
| **Seat 3: `Amazon Ergo 1.0`** *(Reserve replacing timed-out `MiniMax M4` `660.1s`)* | Seated cleanly in `123.49s`, Pass 1 Step 2 `PASS`: `CHALLENGER WINS` **`2v0`** (`P1/P2/P3` broken; `C1..C6` all `STANDS`) | Sent `31` diffs (same `BUG-TS61-1` illegal enum + length-cap diffs) | Returned **`31/31`** valid `replies[]`; protested `5x` `"UNDERDETERMINED is not a valid answer-check grade"`; accepted `C1/C3/C6 -> UNFOOTED_L4` and downgraded `P1/P2 (D3) -> UNDERDETERMINED`; `V4/V7/V9/V12` empty `quoted_answer` (`BUG-TS61-3`) | Did not veto `ergo P3` half-answer misreading leaving `Jn 3:6`/`Rom 1:3` unengaged (`WALL-16054`) | **`BROKEN / UNDERDETERMINED` `3v3`** (`DEF COLLAPSED 3 [breaks=1 P3/D4, unfooted=2 D3/D5] / CHAL COLLAPSED 3 [unfooted=3 C1/C3/C6]`, `KEYSTONE: D5 STANDS`) |
| **Timed-Out Primary Seat 3: `MiniMax M4`** | Timed out at `660,100ms` (`ttft_ms=1490`, `1,529` reasoning chunks, `content_chars=0`, `usd=null`) | Substituted cleanly by Reserve `Amazon Ergo 1.0` | `[BUG-TS61-5]` Checkpoint `seats.judges` & `panel_meta.panel_expected` retained stale `minimax4` | N/A | **REPLACED BY RESERVE `Amazon Ergo 1.0`** |

### Mandatory Live `v0.73.1` Prompt Audit Additions (`Entry 33` -- Delta Over `AAR_TS60`)

| Role / Prompt or Code Surface (Live `v0.73.1`) | Status | Concrete TS61 Proof |
|---|---|---|
| `prompts/panel_prompts.ts:944` + `stages_panel.ts:1444-1464` (`E-CENTRAL-REF` enum union) | **`WRONG` (`BUG-TS61-1`)** | Collapses `link`, `answer_check`, and `collision` enums into one flat `"grade"` union with zero kind validation in code -> `GPT-6.2 Sol` emitted `"UNDERDETERMINED"` on `7/12` `answer_checks` (`21` spurious diffs; `ergo` protested `5x`), plus `11/11` links hit by `L937` combatant length-cap poisoning. |
| `prompts/panel_prompts.ts:993-1002` + `stages_panel.ts:1588-1625` (`E-RECON` completeness & `quoted_answer`) | **`WRONG` (`BUG-TS61-2`, `BUG-TS61-3`)** | Says `"Emit AT MOST ONE reply per item ID"` instead of `"EXACTLY ONE reply (ACCEPT or HOLD) for EVERY listed item ID"`, allowing `GPT-6.1 Sol` to omit `15/24` kept items with zero 4-layer `HOLD` while logging `REPLIED`; and omitting `quoted_answer` from the schema left all `10` `ACCEPT -> MISSES` checks with empty `quoted_answer`. |
| `orchestrator/stages_panel.ts:1475, 1623, 1805` (`full_reply` `4,000`-char slice) | **`WRONG` code (`BUG-TS61-4`)** | Truncated `E-OVERSIGHT-FINAL` (`48` items) in `enforcer_log`, hiding `DeepSeek`'s active `(sol, V2)` `VETO`. |
| `orchestrator/stages_panel.ts:4696-4737` (`PANEL_RESERVE_SUB` roster sync) | **`WRONG` code (`BUG-TS61-5`)** | Cleared `seats.reserve = null` without updating `syncedSeats.judges` or `panel_expected`, leaving timed-out `minimax4` in checkpoint roster. |
| `core/verdict_ledger.ts:1174`, `handlers/score_panel.ts:380-381`, `odv1.js:106`, Postgres `derive_debate_outcome:L231` | **`WRONG` code/UI/SQL (`BUG-TS61-6`)** | All `4` surfaces format 3-of-3 `UNDERDETERMINED` as `"3-0"` instead of `"0-0-3"`. |

---

## 7. DEFECTS NOT RESOLVED

*(Tracking open defects from `AAR_TS60` running identically on `v0.73.1` per `the_wall_manual v26 s7.4`.)*

- **`BUG-TS60-3` (`panel_prompts.ts:937` `E-CENTRAL-REF` Combatant Length-Cap Bug):** Recurred at full severity in TS61 (`11/11` links and `10/12` `answer_checks` penalized by `GPT-6.2 Sol` on `[L4] <= 130`; judges resisted).
- **`BUG-TS60-4` (Oversight Context Gap -> `ergo P3` Half-Answer Misreading):** Recurred on `Amazon Ergo 1.0` `P3` (`John 3:6` and `Romans 1:3` unengaged in `why_not_fit`, unvetoed by `DeepSeek`, `WALL-16054`).
- **`BUG-TS60-6` (`SENDBACK_REREAD_GATE` `stage_times` Overwrite + `N1`/`N3` & Oracle `[L3]` Carryovers):** Recurred identically (`Step 2` `125.56s` overwrote `Step 1` `~92s`).
- **`BUG-TS60-1` (`B3`), `BUG-TS60-2` (`P8` fabrication / `D4-P4`), `BUG-TS60-5` (`E-CLOSECON` single-copy):** Dormant in TS61 (`0` whole-ledger `E-RECON` replies, `0` net-new broken collisions accepted in `E-RECON`, `14/14 NOT A CONTRADICTION`), still open for Wave BJ Hotfix 2 (`v0.73.2`).
- **Recurring `MiniMax M4` `660s` Judge Timeout:** `MiniMax M4` again burned `660.1s` (`1,529` reasoning chunks / `0` content chars, `27.7%` of TS61 wall clock) -- pending operator roster priority decision.

---

## 8. NEW DEFECTS

*(Per **`Ruling 117`**, full root causes and code locations are consolidated in **Section 11 (`WHAT WENT WRONG`)**.)*

- **`BUG-TS61-1` (P0 Critical, Judge Forensics):** `GPT-6.2 Sol` emitted illegal enum `"UNDERDETERMINED"` on `7/12` `answer_checks` (`21` spurious `E-RECON` diffs) plus `11/11` combatant `[L4] <= 130` length-cap `UNFOOTED_L4`. *(See Section 11.1 #1.)*
- **`BUG-TS61-2` (P0 Critical, Code + Judge Forensics + Claude `WALL-16054`):** `GPT-6.1 Sol` omitted `15/24` kept items in `E-RECON` with zero 4-layer `HOLD` refutation while logging `cure_status: 'REPLIED'`. *(See Section 11.1 #2.)*
- **`BUG-TS61-3` (P0 Critical, Judge Forensics):** All `10` `E-RECON` `ACCEPT -> MISSES` checks stored empty `quoted_answer`. *(See Section 11.1 #3.)*
- **`BUG-TS61-4` (P1 High, Code + Judge Forensics + Claude `WALL-16054`):** `4,000`-char `full_reply` truncation hid `DeepSeek`'s active `(sol, V2)` Oversight `VETO`. *(See Section 11.1 #4.)*
- **`BUG-TS61-5` (P1 High, Code Forensics + Claude `WALL-16054`):** Stale `seats.judges` and `panel_meta.panel_expected` retained timed-out `minimax4` after Reserve `Amazon Ergo 1.0` substituted cleanly. *(See Section 11.1 #5.)*
- **`BUG-TS61-6` (P1 High, Code Forensics + Grader + Claude `WALL-16054`):** All `4` surfaces (`verdict_ledger.ts:1174`, `score_panel.ts:380-381`, `odv1.js:106`, Postgres `derive_debate_outcome:L231`) format 3-of-3 `UNDERDETERMINED` as `"3-0"` instead of `"0-0-3"`. *(See Section 11.1 #6.)*

---

## 9. STATUS OF ALL OBSERVATIONS

*(Strictly active/exercised items plus every `AAR_TS60` & `v0.73.1` item per `the_wall_manual v26 s7.4`. `LIVE AND UNEXERCISED` items are omitted here per `s7.4` and tracked in local-only `reports/AAR_UPCOMING_prep.md`.)*

| Observation / Fix ID | Origin / Wave | TS61 Live Result | Current Status |
|---|---|---|---|
| **Target-Side Checklist + `DR3` Body Claims (`P2`)** | `v0.73.1` | Clean `5 D / 6 C / 12 V / 12 P` (`0` skipped, valid `1` proven witness per premise) | **`CLOSED YES (2/2 FIXED)`** |
| **80-Book KJV + Apocrypha Hydration & `ENGINE_FAULT`** | `v0.73.1` | `0` KJV engine faults; `77/77` checked exact + `28/28` syn exact | **`CLOSED YES (2/2 FIXED)`** |
| **Operator Rulings #1 & #2 (`F1`/`F3`)** | `v0.73.1` | `3/3` Pass-1 Step-2 `PASS`, `0` Ruling #1 hits, `3/3` final ledgers valid | **`CLOSED YES (2/2 FIXED)`** |
| **`F4` Routing & `Ruling 185` 3-Line Matrix** | `v0.73.1` | `F4` chain clean, `0` standing contradictions across all `3` seats | **`CLOSED YES (2/2 FIXED)`** |
| **Fresh-Step `PANEL_CURING` Step-2 Retry** | `v0.73.1` | `3/3` passed Pass 1 cleanly (`PANEL_CURING = 1ms`, unexercised in TS61) | **`OPEN (YES 1/2 -- NEEDS 2ND EXERCISE)`** |
| **Reserve Substitution Bench Fill (`PANEL_RESERVE_SUB`)** | `v0.73.1` | First live exercise: `minimax4` `660.1s` -> `ergo` seated cleanly in `123.5s` (**but** stale `seats.judges`/`panel_expected` -> `BUG-TS61-5`) | **`OPEN (IN PART 1/2 -> BUG-TS61-5)`** |
| **Wave BJ Enforcer / `E-RECON` / `E-OVERSIGHT-FINAL`** | `v0.73.0`/`v0.73.1` | Hit `BUG-TS61-1..4` & `BUG-TS60-3`/`-4`/`-6` recurrences | **`CLOSED IN PART (-> Hotfix 2 v0.73.2)`** |
| **`WALL-15729 N1 & N2`** (Standing Checks) | Wave AN (`v0.50.0`) | `N1`: `37` priced + `1` logged timeout (`0` unlogged, `\$2.348740`); `N2`: `0` uncured `K-SC` | **`PASS (TS61)`** |
| **`BUG-TS60-1..6` & `BUG-TS61-1..6`** | TS60 & TS61 | Consolidated into Wave BJ Hotfix 2 (`v0.73.2`) scope | **`OPEN (QUEUED FOR HOTFIX 2)`** |

---

## 10. WHAT WENT RIGHT

*(Consolidating improvements verified across Runs 60 & 61 on `v0.73.1` per `the_wall_manual v26 s7.4`.)*

1. **Four Core Wave BJ Hotfix 1 (`v0.73.1`) Paths Permanently Graduated `CLOSED YES (2/2 FIXED)`:** Target-side `canonical_checklist` + `DR3` body claims (`P2`), 80-book KJV hydration + fail-closed `ENGINE_FAULT`, Operator Rulings #1/#2 (`F1`/`F3`), and `F4` routing + `Ruling 185` 3-line summary matrix all passed `2/2` consecutive live runs cleanly (`3/3` Pass-1 Step-2 `PASS`, `3/3` final ledgers passing `validateJudgeLedger`, `0` standing contradictions).
2. **Live Reserve Substitution Rescued `MiniMax M4`'s `660.1s` Timeout in `123.49s`:** When Primary Seat 3 (`MiniMax M4`) burned `660.1s` producing `1,529` reasoning chunks and `0` content chars, `PANEL_RESERVE_SUB` smoothly seated Reserve **`Amazon Ergo 1.0`** in `123.49s`, passing Pass 1 Step 2 with zero retries (`PANEL_CURING = 1ms`) and converging to a unanimous `3v3` panel.
3. **Fastest & Lowest-Cost Wave BJ Live Run Yet (`39.69m`, `\$2.348740` Stored):** Even with `11.00m` consumed by `MiniMax M4`'s timeout, Run 61 completed end-to-end in **`39.69m`** wall clock (`-48.2%` vs. TS60, `-65.1%` vs. TS58) at **`\$2.348740`** stored (`-47.4%` vs. TS60, `-76.4%` vs. TS58), with `73.47%` true / `85.20%` warm caching on Oracle **Spark 1.3** and `0` workflow/DB errors.
4. **All `3` Judges Resisted `E-CENTRAL-REF`'s `11/11` Length-Cap Poisoning:** Even though `GPT-6.2 Sol` marked every single link (`D1-D5`, `C1-C6`) `UNFOOTED_L4` on combatant `[L4] <= 130` length, all `3` judges explicitly rejected the length penalty on `D1, D2, C2, C4, C5` and converged unanimously on substantive footing alone.

---

## 11. WHAT WENT WRONG

*(Per **`Ruling 117`**, ALL Run 61 engine/code bugs, report discrepancies, enforcer/oversight failures, judge violations, and debater violations are consolidated directly here. Per **`Rulings 149 & 154`**, every violation, enforcer miss, and report discrepancy is flagged inline at the exact sentence where it is reported.)*

### 11.1 Engine, Code, Prompt, & Infrastructure Bugs (`Ruling 154`)

1. **`BUG-TS61-1` (P0 Critical -- `[ENFORCER FAILURE / WRONG PROMPT / WRONG CODE]` `E-CENTRAL-REF` Illegal Enum `"UNDERDETERMINED"` on `7/12` `answer_checks` + `11/11` Combatant `[L4]` Length-Cap Poisoning, `prompts/panel_prompts.ts:937, 944`, `orchestrator/stages_panel.ts:1444-1464`):**
   - `prompts/panel_prompts.ts:944` collapses all `3` kind enums into one flat `"grade"` union and `stages_panel.ts:1444-1464` performs zero enum-by-kind validation. `GPT-6.2 Sol` emitted illegal `grade: "UNDERDETERMINED"` on `7/12` `answer_checks` (`V1,V2,V5,V6,V8,V10,V11` -- valid set is strictly `MEETS | MISSES | UNANSWERED`), generating **`21` spurious `E-RECON` diffs** (`Amazon Ergo 1.0` protested `5x`: `"UNDERDETERMINED is not a valid answer-check grade"`).
   - Simultaneously, `panel_prompts.ts:937` (`BUG-TS60-3`) caused `GPT-6.2 Sol` to mark ALL `11/11` links (`D1-D5`, `C1-C6`) `UNFOOTED_L4` citing `"exceeds the L4 cap"` (`130`-char Judge/Enforcer-only cap), plus `10/12` `answer_checks`.
2. **`BUG-TS61-2` (P0 Critical -- `[VIOLATION / ENFORCER FAILURE / WRONG CODE]` `GPT-6.1 Sol` `9/24` Silent-Omission `HOLD` Loophole Logged `REPLIED`, `prompts/panel_prompts.ts:993`, `orchestrator/stages_panel.ts:1588-1625`, `core/verdict_ledger.ts:1361-1431`):**
   - `GPT-6.1 Sol` (`finish_reason: "stop"`, `16,203` chars) received `24` `E-RECON` diffs and returned ONLY `9` `replies[]` (all `ACCEPT`: `C1, C3, C6, V7, V9, V12, P7, P9, P12`), silently omitting `15` kept items (`D1, D2, C2, C4, C5, V1, V2, V5, V6, V8, V10, V11, P8, P10, P11`). Because `applyReconsiderationAndOversight` only iterates `replies[]`, all `15` kept blind grades with zero 4-layer `HOLD` refutation while `stages_panel.ts:1620` logged `cure_status: 'REPLIED'`.
3. **`BUG-TS61-3` (P0 Critical -- `[REPORT DISCREPANCY / WRONG PROMPT]` Empty `quoted_answer` Stored on All `10` `E-RECON` `ACCEPT -> MISSES` Checks, `prompts/panel_prompts.ts:1002`, `core/verdict_ledger.ts:1408-1415`):**
   - Because `buildReconsiderationUserPrompt` omits `quoted_answer` from the `E-RECON` schema, all `10` `ACCEPT -> MISSES` answer checks (`sol V7/V9/V12`, `chatgpt V7/V9/V12`, `ergo V4/V7/V9/V12`) stored empty `quoted_answer`.
4. **`BUG-TS61-4` (P1 High -- `[REPORT DISCREPANCY]` `4,000`-Char `full_reply` Truncation Hid `DeepSeek`'s Active `(sol, V2)` Oversight `VETO`, `orchestrator/stages_panel.ts:1475, 1623, 1805`):**
   - `E-OVERSIGHT-FINAL` (`48` items), `E-CENTRAL-REF`, and `E-RECON` all slice `full_reply` at `4,000` chars. `GPT-6.1 Sol` started blind at `V2 = MISSES`, omitted `V2` in `E-RECON`, yet stored `V2 = MEETS`, proving `DeepSeek V4.1 Flash 1214` actively `VETO`d `(sol, V2)` past the `4,000`-char cutoff without leaving an audit trace in `enforcer_log`.
5. **`BUG-TS61-5` (P1 High -- `[REPORT DISCREPANCY / WRONG CODE]` Stale `seats.judges` & `panel_expected` Retained Timed-Out `minimax4` After Reserve Sub, `orchestrator/stages_panel.ts:4696-4737`, `orchestrator/stages_persist.ts:2011-2014`):**
   - `PANEL_RESERVE_SUB` set `syncedSeats.reserve = null` without replacing `minimax4` in `syncedSeats.judges` or updating `panel_meta.panel_expected`. Checkpoint metadata kept `minimax4` through `PERSIST_AND_DRIVE` (only repaired downstream in `debate_results` by Postgres `derive_debate_outcome`), leaving seated Reserve `ergo` exposed to being picked by `resolveEnforcerFailoverChain` (`stages_panel.ts:505`).
6. **`BUG-TS61-6` (P1 High -- `[REPORT DISCREPANCY]` `panel_split = "3-0"` on Unanimous `UNDERDETERMINED` Across `4` Surfaces, `core/verdict_ledger.ts:1174`, `handlers/score_panel.ts:380-381`, `vercel-dashboard/public/odv1.js:106`, Postgres `public.derive_debate_outcome:L231`):**
   - All `4` split-formatting surfaces format 3-of-3 `UNDERDETERMINED` as `"3-0"` instead of `"0-0-3"`, making unanimous `UNDERDETERMINED` visually indistinguishable from a `3-0` win.
7. **TS60 Recurrences & `MiniMax M4` Timeout:** `SENDBACK_REREAD_GATE` Step 2 (`125.56s`) again overwrote Step 1 (`~92s` `E-RECON`) in `stage_times.json` (`BUG-TS60-6`); `DeepSeek` again missed `Amazon Ergo 1.0` `P3`'s unengaged `John 3:6`/`Romans 1:3` (`WALL-16054`); and `MiniMax M4` again timed out at `660.1s` (`1,529` reasoning chunks / `0` content chars).

### 11.2 Judge Violations (`Ruling 149 / Entry 31` Flagged Inline)

1. **`[VIOLATION -- GPT-6.1 Sol (1545)]`:** Omitted `15/24` kept items in `E-RECON` (`9/24` `ACCEPT`-only reply) without providing the required 4-layer `HOLD` refutations (`BUG-TS61-2`).
2. **`[VIOLATION -- Amazon Ergo 1.0 (1547)]`:** Listed `John 3:6` and `Romans 1:3` in `P3.layers.l3` yet left both unengaged in `P3.why_not_fit` (`WALL-16054`).

### 11.3 Debater & Synthesis Violations (`Ruling 149 / Entry 31` Flagged Inline)

1. **`[VIOLATION -- Debate Oracle Defender (Meta Muse Spark 1.3, CR1..CR4)]`:** `36` key served-sight/DG anchors `0` hits (`100%` absence of `Sight 1827`, `Sight 10`, `Sight 1825 B/C`, `Sight 1826`, `Sight 1829`, `DG-18`, `Sight 23`, `Num 1:18`, `Gen 38:24-25`, `1 Cor 11:12`, `Isa 8:3-4`, `Lk 1:56`, `Mt 17:5`, `Acts 5:15`); printed `"young woman"` `7x` violating `REV50_TEXTAUTH`; placed `G3708 horao` instead of `parthenos G3933` at `[L2]` of `Matthew 1:23`; `37/84` unquoted ref-only citations; `19` stacked `[L1]` in `CR1`; `1/49` `NOT COUNTED` `[L2]` (`CR3 G3708` on `Luke 3:23`); `1` `[CR1]` `GLOSS TRIMMED`; and `CR4` telemetry misses (`4c@Isaiah 7:14`, `synerchomai_4b`, `matt118_spirit_blocks`, `sight1826_missing`, `sight32_span_missing=2`).
2. **`[VIOLATION -- Plain Challenger (Meta Muse Spark 1.3, DR1..DR4)]`:** Triggered `C3B` retry (`C3G`), had only `6` quoted KJV checks checked in `citation_check`, and failed substantive footing on `C1`, `C3`, and `C6` (`3/3` `COLLAPSED`).
3. **Member Synthesis (`DeepSeek V4.1 Flash 1214`):** `28/28 (100.00%)` KJV exact, with `1` `E-SYN RECORD-ONLY DISAGREE [RIGHT: OVERSTATED]` (`Gal 4:4`) and `2` synthesis check notes (`S-E` & `S-I`).

---

## 12. SUGGESTED IMPROVEMENTS

*(Strictly minimal, concrete fixes per **`Ruling 150`** -- consolidated Wave BJ Hotfix 2 `v0.73.2` scope across TS60 & TS61, preserving `Ruling 171` countermeasures and `Rulings 382/383` isolation.)*

1. **Item 1 (`BUG-TS61-1`, `BUG-TS60-3`, `N1`/`N3` -- `E-CENTRAL-REF` Enum-by-Kind, Self-Consistency, & Caps):** Split allowed `grade` enums explicitly by `kind` in `prompts/panel_prompts.ts:944` AND validate/drop illegal enums + self-contradictory `NARROWED_SPARED` / `*_LINK_BROKEN` pairs in `stages_panel.ts:1444-1464` before diffing; clarify Judge/Enforcer-only `[L4] <= 130` & `[L3] <= 6` scope at `L937` (pending operator confirmation); and align `N1`/`N3` (`L875`/`L941`).
2. **Item 2 (`BUG-TS60-1`, `BUG-TS60-2`, `BUG-TS60-4`, `BUG-TS61-2`, `BUG-TS61-3` -- `E-RECON` Completeness, Schema, Per-Item Validation, & Oversight Context):** Require `EXACTLY ONE reply (ACCEPT or HOLD) for EVERY listed item ID`, forbid whole-ledger replies, add `pressed_verse` / `quoted_answer` / `why_not_fit` to the `E-RECON` schema, allow diff-restricted fallback only for valid 4-layer diffs, log `'PARTIAL_REPLY'` / `'UNPARSEABLE'` (never `'REPLIED'` on omissions/0-parsed), stop fabricating `quoted_answer = r.layers.l4`, run per-item hydrated 80-book `validateJudgeLedger` on every `E-RECON` `ACCEPT`, and pass `pressed_verse`, `quoted_answer`, `why_not_fit`, and `omitted_recon` to `E-OVERSIGHT-FINAL`.
3. **Item 3 (`BUG-TS61-4` -- Full `full_reply` Storage + `VETO` Summary):** Remove the `4,000`-char `full_reply` slice in `stages_panel.ts:1475, 1623, 1805` and print explicit `VETO` item IDs in `cure_reason`.
4. **Item 4 (`BUG-TS61-5` -- Reserve Sub Roster Sync):** Update `syncedSeats.judges[slot_idx] = targetCand`, sync `panel_expected`, and push `failed_seat` into `tried_seats` inside `PANEL_RESERVE_SUB` (`stages_panel.ts:4696-4737`), eliminating stale `minimax4` metadata and blocking seated Reserve `ergo` from Enforcer selection.
5. **Item 5 (`BUG-TS61-6` -- 4-Surface `panel_split` `"3-0" -> "0-0-3"` Parity, Operator Call):** Update ALL `4` surfaces together (`core/verdict_ledger.ts:1174`, `handlers/score_panel.ts:380-381`, `vercel-dashboard/public/odv1.js:106`, AND 1-line SQL migration on `public.derive_debate_outcome:L231`) if operator approves SQL migration -- OR defer all `4` together so TS and live Postgres never diverge.
6. **Item 6 (`BUG-TS60-5` & `BUG-TS60-6` -- Observability):** Log `E-CLOSECON` single-copy candidates as `'SINGLE-COPY'` (`stages_rounds.ts:9420`) and namespace `SENDBACK_REREAD_GATE_STEP_1` / `STEP_2` (`runner.ts:510-532`). *(Optional roster call: consider demoting `MiniMax M4` behind faster judges to reclaim `11m` per run.)*

---

## 13. KNOWLEDGE BASE

- **Corpus & Embeddings Hold Respected (`Rulings 52 & 111`):** Zero edits were made by Antigravity to `kb_sights`, `kb_conclusions`, `drift_guards`, `lexicon_words`, `kb_book_chapters`, or embeddings (`42` live served rows and `30` live `drift_guards` intact).
- **Operational Lesson (Closed-Enum Enforcement & Reply Completeness):** Prompting an LLM with a flat combined union of grades across `3` different item kinds (`link`, `answer_check`, `collision`) invites cross-kind enum bleed (`"UNDERDETERMINED"` on `answer_checks`), and wording `"AT MOST ONE reply per item ID"` invites silent omission of `HOLD` items (`9/24`). Both require explicit prompt constraints paired with deterministic runtime validation.
- **Operational Lesson (TS/SQL Display Parity):** Formatting rules shared across TypeScript (`verdict_ledger.ts`, `score_panel.ts`), Dashboard UI (`odv1.js`), and live Postgres RPCs (`derive_debate_outcome`) must always be audited and updated as one atomic 4-surface set (`BUG-TS61-6`).

---

## 14. FOR THE OPERATOR

1. **Live Debate 61 Graduated `4` Core `v0.73.1` Fixes `CLOSED YES (2/2)` and Verified Reserve Substitution Live (`39.69m`, `\$2.348740`):**
   - Target-side `canonical_checklist` (`P2`), 80-book KJV hydration + `ENGINE_FAULT`, Operator Rulings #1/#2 (`F1`/`F3`), and `F4` routing + `Ruling 185` 3-line summary matrix all passed **`2/2`** consecutive live runs cleanly (`3/3` Pass-1 Step-2 `PASS`, `0` standing contradictions).
   - When `MiniMax M4` timed out at `660.1s` (`1,529` reasoning chunks / `0` content chars), **`PANEL_RESERVE_SUB`** cleanly seated Reserve **`Amazon Ergo 1.0`** in **`123.49s`**, converging to a unanimous **`3v3 UNDERDETERMINED`** (`KEYSTONE: D5 STANDS`) in **`39.69m`** at **`\$2.348740`** stored (`-76.4%` cost vs. TS58).
   - **Why Oracle (`Meta Muse Spark 1.3`) Did Not Win:** Severe Oracle corpus omissions (`36` key served-sight/DG anchors = `0` hits, including `100%` of `Sight 1827` while asserting `"the child is the Anointed"` in `D4`, `7x` banned `"young woman"`, `G3708 horao` at `Mt 1:23`, `37/84` unquoted refs) broke `P3` (`D4`) `3/3`.
2. **Consolidated Wave BJ Hotfix 2 (`v0.73.2`) Scope Ready Awaiting Your Authorization:**
   - **Code/Prompt Fixes (`BUG-TS60-1..6` + `BUG-TS61-1..5`):** `E-CENTRAL-REF` enum-by-kind + self-consistency + combatant length-cap fix; `E-RECON` completeness (`EXACTLY ONE` per ID) + `B3` diff-restricted fallback + `quoted_answer`/`pressed_verse`/`why_not_fit` + per-item post-`E-RECON` `validateJudgeLedger` + Oversight full context; un-truncated `full_reply` + `VETO` summary; `PANEL_RESERVE_SUB` `seats.judges`/`panel_expected` sync; `E-CLOSECON` `'SINGLE-COPY'`; `SENDBACK_REREAD_GATE_STEP_1/2` timing.
   - **Four Operator Decisions Pending Before Building Hotfix 2 (`v0.73.2`):**
     1. Confirm `[L4] <= 130` & `[L3] <= 6` are Judge/Enforcer-only (not combatant caps).
     2. Confirm removing the unwired closing-contradiction exception (`N3`) vs. wiring it.
     3. Confirm whether to ship the 4-surface `panel_split` `"3-0" -> "0-0-3"` fix (`BUG-TS61-6`, including the 1-line SQL migration on `public.derive_debate_outcome:L231`) OR defer all `4` surfaces to keep `0` SQL migrations.
     4. Confirm whether to reconcile Oracle-only `intake_prompts.ts:88/100` (`[L3] <= 6` vs. `10-15` inline `[L3]`) and whether to demote timeout-prone `MiniMax M4` in `odv1_judge_order`.

---

## Appendix: Technical Record Pointers (For Seat Traceability Only)

- **Run Token / Debate ID / Artifacts:** `ODV1-mxvkg03m-z4peubxh` | `a0200cf1-e900-4461-8186-1d5de8e9bcdb` | `inputs/ts61/` (`result_row.json`, `judgments.json`, `canonical_checklist.json`, `stage_times.json`, `enforcer_log.json`, `enforcer_state.json`, `panel_judgments.json`) | `debate_results.created_at = 2026-12-20T08:31:06.677429+00:00` (`02:31:06 CST`); window `2026-12-20 02:10:17` to `02:49:59 CST` (`39 min 41 s`).
- **Live Engine Stack Running TS61 (`v0.73.1` Wave BJ Hotfix 1 Rev 2):** Git commit `9db94edc6e5f08272503b91d4a39162c0e01738b` | Vercel Pro deploy `dpl_2Lo74i1pxEkUDJoBPWHGsNpseSEE` | Canonical `manifest_sha256_16 = c3f1452a6f9869a5` (`45/45` mirrors, Plain `csys` `9,384 B / dccd71ee307d4073`, Plain `dsys` `9,388 B / 7f5ad0ecb993c91f`) | `odv1_judge_order v58`.
- **Judgment & Enforcer Log IDs:** `debate_judgments` `1545` (`sol`, `openai/gpt-6.1-sol`, `28,367 B` UTF-8 unwrapped prose, `BROKEN / UNDERDETERMINED 3v3`, `KEYSTONE: D5 STANDS`, `drv_uncured=0`), `1546` (`chatgpt`, `openai/gpt-6.1-terra`, `16,853 B` UTF-8 unwrapped prose, `BROKEN / UNDERDETERMINED 3v3`, `KEYSTONE: D5 STANDS`, `drv_uncured=0`), `1547` (`ergo`, `amazon/ergo-1.0`, `20,006 B` UTF-8 unwrapped prose, `BROKEN / UNDERDETERMINED 3v3`, `KEYSTONE: D5 STANDS`, `drv_uncured=0`); timed-out primary slot 2 `minimax4` (`minimax/minimax-m4`, `660,100ms`, `ttft_ms=1490`, `1,529` reasoning chunks, `content_chars=0`, `usd=null`); `enforcer_log` `63` rows (key entries: `[27]` `E-SYN` `RECORD-ONLY DISAGREE [OVERSTATED]`, `[55..57]` `STEP2-VALIDATE` `3/3` Pass-1 `PASS`, `[58]` `E-CENTRAL-REF` `35` items `116.5s` `BUG-TS61-1`, `[59]` `ergo` `31/31` replies, `[60]` `sol` `9/24` replies `BUG-TS61-2`, `[61]` `chatgpt` `22/22` replies, `[62]` `E-OVERSIGHT-FINAL` `48` adverse items `4,000`-char truncated `BUG-TS61-4`).
- **Swarm & Cross-Lab Receipts:** TS61 Independent Forensics (`@forensics-code #4368`, `@forensics-judges #4369`, `@builder-1 #4370`, `@grader #4371`), Claude Wall (`WALL-16054`, `WALL-16056`), `Entry 34` post-compaction byte-0-to-EOF reads (`inputs/drift_guards_live.md` `2` reads `86,867 B`; `inputs/served_sights_and_conclusions_live.md` `5` reads `195,905 B`).
