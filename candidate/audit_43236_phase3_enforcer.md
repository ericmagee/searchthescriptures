# Workstream 2: Full Run 43236 (`ODV1-43236-okyqn8vo`) Transcript, Judge & Enforcer Audit and Phase III (Rec 4) Upstream Enforcer Prompt Tuning Specification

## Executive Summary

1. **Run Metadata (`ODV1-43236-okyqn8vo`, Execution `43236`):**
   - **Motion:** *"Did Christ have a biological father?"*
   - **Combatants:** Defender = `hydrogen` (`google/gemini-4-hydrogen`, `oracle` profile); Challenger = `spark` (`meta/muse-spark-1.3`, `plain` profile). Note on crossed column names (`operational_doc` v148 section 27): `engine_r1..r4` and `[CR1..CR4]` hold the Defender (`hydrogen`); `challenger_r1..r4` and `[DR1..DR4]` hold the Challenger (`spark`).
   - **Runtime, Cost, and Errors:** `53m 59s`, `$7.37` (`debate_results.run_cost_usd`), `0` execution errors (`debate_errors` count = `0`).
   - **Judge Pool Exhaustion (`JUDGE ORDER v6`):** Because `hydrogen` (`google` family) and `spark` debated, `JUDGE ORDER v6` excluded all three other `google` judges (`gemini`, `argon`, `neon`) plus `hydrogen` and `spark`, leaving only 5 models in the entire judge pool: panel `qwen4max`, `sol`, `sol62`; reserve `sonnet`; and sole unused alternate `chatgpt`.
   - **Counted Panel & Outcome:** `sol` (`openai/gpt-6.1-sol`) and `chatgpt` (`openai/gpt-6.1-terra`, seated for `sonnet`) both passed cleanly (`drv_uncured = 0`) with `verdict_tag: HELD`, `CLAUSE: HELD-1`, `KEYSTONE: D6 -- STANDS`, `DEFENSE STANDING: SELF-SUPPORTED (L=7, c=0)`, `CHALLENGE STANDING: SELF-SUPPORTED (L=5, c=0)`, and `RESULT: UNDERDETERMINED`. Moreover, all 4 judges that evaluated the transcript (`sol`, `chatgpt`, `sol62`, and `sonnet`) reached the exact same top-line `RESULT: UNDERDETERMINED`.

2. **Headline Audit Conclusions:**
   - **Package B (`PHASE3B-PROMPTS`: `1A`, `1B`, bidirectional `1C` `pkgES2`) Validated Live:**
     - **`1C` (`pkgES2` Bidirectional Two-Sample `E-ANS` Gate):** Across `116` `enforcer_check` `E-ANS` evaluations (`29 x 4` judges), sample 1 (`openai/gpt-6-luna`) agreed on `109` (`94.0%`) and disagreed on `7` (`6.0%`). Sample 2 **HELD (suppressed as `RECORD-ONLY, not sent`) `5` of the `7` (`71.4%`)** first-sample disagreements (`id=55431`, `55432`, `55464`, `55465`, and bidirectional `id=55470` where `sol62` graded `FAILS` and sample 1 tried to force `MEETS`), confirming only `2` (`28.6%`: `id=55424` and `id=55497`), both of which cured cleanly at send-back.
     - **`1A` (Symmetric Commitment 8 Fact Test in `RULE E-ANS`):** Every Commitment 8 `MISSES` grade across all judges (`8/8`, `100%`, including `sonnet` and `sol62` grading Challenger `DR3` `MISSES` on `Romans 1:3`, `Acts 2:30`, `Luke 1:5`, and `Hebrews 2:16` for failing to show Mary in David's seed line: `id=55433`, `55434`, `55435`, `55438`, `55466`, plus Defender `CR3` `MISSES` on `id=55427`, `55428`, `55430`) received `ENFORCER AGREE (right: MISSES)`. Zero false `DISAGREE (right: MEETS)` overrides fired on Commitment 8.
     - **`1B` (`Reread Build` Hygiene & Phase 3A `pkgRRV`):** Total `E-REREAD` model evaluations fell from `~20` per run (in the 5-run baseline) to **`6` total across the run** (`4` on `sonnet`, `2` on `sol62`, `0` on `sol`, `0` on `chatgpt`). Phase 3A `T2` suppressed `id=55660` (`sonnet` `S7 E-HOLD D1 vs C1`) and `T3` suppressed `id=55663` (`sol62` `S2 E-RES RESULT REASON`).
   - **Why `sonnet` (`drv_uncured: 1`) and `sol62` (`drv_uncured: 1`, `not_counted`) Were Lost -- Four Surgical Engine/Prompt Faults:**
     1. **`sonnet` Removal (`id=55661`, `S10 E-RES RESULT REASON` under `pkgDLU`):** On `id=55582` (`E-RES`), `gpt-6-luna` faulted `sonnet`'s `RESULT: UNDERDETERMINED` reason for not quoting `Luke 1:5` and `Luke 1:36`. In send-back `S10` (`id=55629`), `sonnet` obeyed and quoted `Luke 1:5` and `Luke 1:36`, explaining that neither verse puts the seed of David on Mary (`"the challenger's C1 puts the seed of David on Mary with no row"`). On `E-REREAD` (`id=55661`), `gpt-6-luna` moved the goalposts and called that new clause an `"absence claim"`. Worse, Phase 3A `T3` (`NEW DEFECT IN REPLACED TEXT`, `LIB[3933]`) **should have suppressed `id=55661`** (just as `T3` suppressed `sol62`'s `id=55663`), because the quoted span `"the challenger's C1 puts the seed of David on Mary with no row"` was newly added in `to` and absent from `from` -- **but `LIB[3933]` failed to match because `gpt-6-luna` used a curly apostrophe (`\u2019`, `challenger’s`) while `sonnet` used an ASCII straight apostrophe (`'`, `challenger's`), and `N` in `LIB[3933]` normalizes curly double quotes `[\u201c\u201d]` without normalizing curly single quotes `[\u2018\u2019]`!**
     2. **`sonnet` False `UNREAD COUNTED LINE x5` Tally (`removed_rules_match: false`) & Duplicate `RETRACTED: <pair>` Bug (`LIB[1426]` & `LIB[1584]`):** `sonnet` received duplicate send-back items targeting the same `FORCED` lines (`S2`, `S5`, `S19` on `FORCED: D2 vs C3`; `S4`, `S23` on `FORCED: D5 vs C4`). When `S2` and `S4` retracted those lines (`map.set(o, {sid, to:'', over:..., rfl:__pk})`), `o = find(x.line)` still found `o` when `S19` and `S23` ran later in the same loop, skipping `if(!o)` at `LIB[1424-1425]` and hitting `LIB[1426]` where `map.get(o).to` was now `''`, so `__fo` returned `null` and execution fell through to `LIB[1434]` (`!SB_FORM.test(to)`), falsely marking `S19`, `S23`, and `G5` `NOT APPLIED: the CHANGE TO line has no line form the engine reads`. Although `sonnet` cured all 5 items at the gate (`G1`..`G5` all `CURED`, adding `0` to `drv_uncured`), `LIB[1584]` (`if(!/counted in drv_uncured/.test(l)||/not counted in drv_uncured/.test(l))continue;`) falsely let through the 5 `[AUDIT v37: SEND-BACK ITEM ... not counted on this row: ... an item left uncured there is counted in drv_uncured]` lines to `LIB[1588]`, tallying `UNREAD COUNTED LINE x5`.
     3. **`sol62` Non-Count (`id=55654`, `S1 E-HOLD D1 vs C1` under `pkgUND`, `LIB[1902]`):** On `id=55534` (`E-HOLD D1 vs C1`), `gpt-6-luna` cited `sol62`'s own `MISSES (Commitment 8)` grade on the **Challenger's** `DR3` answer (`Romans 1:3` / `Acts 2:30`). Because a failure of the Challenger's answer on `D1 vs C1` counts against the Challenger (`C1`) and in favor of the Defender's link (`D1`), `sol62` rightly regraded `D1 vs C1` from `UNDERDETERMINED` to `STANDS` (`id=55654`) and quoted `[CR3]` (`"locate out of David's bowels, body, and loins"`) on the same line. However, `UND.cure` (`LIB[1902]`) requires `{0,60}` characters between `[CR3]` and the opening quote (`const FIT=/\[(?:CR|DR)[1-4]\][^"“\n]{0,60}["“][^"”]{6,}["”]|\bANSWER\b[^"“\n]{0,40}["“][^"”]{6,}["”]/;`), whereas `sol62`'s clause had **`121` characters** between `[CR3]` and `"locate out of David's bowels, body, and loins"`. That `{0,60}` distance cap caused `UND.cure` to reject `sol62`'s valid quote as `UNCURED` (`drv_uncured = 1`), removing `sol62` with no remaining alternate in the pool.

---

## Part (a) Complete Debater & Transcript Audit (`D1`--`D4`, `C1`--`C4`, `Q1`--`Q7`, Synthesis & Drift Guards)

### 1. Round-by-Round Structure, Layer Audit & Re-Call Performance

| Round | Speaker & Column | File & Size | Re-Call (`B`) Telemetry | Chain / Claim Structure & Layer Compliance |
|---|---|---|---|---|
| **R1** | Defender (`hydrogen`, `oracle`) / `engine_r1` (`[CR1]`) | `inputs/audit_43236/d1.md` (`154` lines, `30,104` B) | No re-call needed (`0` barred sentences, `0` layer points) | Declared 6-link chain `D1`--`D6` (`KEYSTONE: D6`) + posed two-part question on `Hebrews 7:14` and `Numbers 1:2, 18`. Full `[L1]`/`[L2]`/`[L3]`/`[L4]` tagging throughout. |
| **R1** | Challenger (`spark`, `plain`) / `challenger_r1` (`[DR1]`) | `inputs/audit_43236/c1.md` (`97` lines, `10,739` B) | `C1B` fired once (`1` layer point, `10,303 -> 10,739` chars) | Answered `Hebrews 7:14` question via legal household reckoning through Joseph + flesh from Mary (`Galatians 4:4`); declared 6 claims `C1`--`C6`; pressed `D1`--`D6`. |
| **R2** | Defender (`hydrogen`, `oracle`) / `engine_r2` (`[CR2]`) | `inputs/audit_43236/d2.md` (`146` lines, `29,760` B) | No re-call needed | Answered all 8 pressed verses from `C1` (`Matt 1:18`, `Matt 1:25`, `Matt 1:20` [D1], `Rom 1:3`, `Luke 2:48`, `Luke 3:23`, `John 3:6`, `Lev 19:19`, `Luke 1:35`, `Matt 1:20` [D5]) in `ASK 654` 4-layer form; rebutted Challenger's `Heb 7:14` answer; charged 6 `UNSUPPORTED-L4 PREMISES` against `C1`--`C6` (`PREMISE COUNT: 6`). |
| **R2** | Challenger (`spark`, `plain`) / `challenger_r2` (`[DR2]`) | `inputs/audit_43236/c2.md` (`43` lines, `9,127` B) | `C2B` fired once (`8,358 -> 9,127` chars) | Rebutted `D1`--`D6`; filed **7** `UNSUPPORTED-L4 PREMISES` entries against Defender `D1`--`D6`, but misnumbered the 6th entry as a duplicate `"5. LINK 5"` (`c2.md:L39-L40`, splitting `Luke 1:35` and `Luke 1:15`) and printed `PREMISE COUNT: 6` (`c2.md:L43`). All 4 judges and the engine ledger properly recognized `L=7` Defender premises. |
| **R3** | Defender (`hydrogen`, `oracle`) / `engine_r3` (`[CR3]`) | `inputs/audit_43236/d3.md` (`167` lines, `45,212` B) | `D3B` fired once (`1` layer point, `42,288 -> 45,212` chars, `0` barred sentences) | Maintained all 6 links `D1`--`D6` as `SUPPORTED` (`0` concessions), answering both Challenger `"5. LINK 5"` entries separately as `LINK 5 [premise 5]` (`Luke 1:35`) and `LINK 5 [premise 6]` (`Luke 1:15`), plus `LINK 6 [premise 7]` (`Matt 1:18, 25`). Pressed 5 Challenger `UNSUPPORTED-L4 PREMISES` with `22` `PRESSED WITH` witnesses (`PROVEN IN [DR3]`). |
| **R3** | Challenger (`spark`, `plain`) / `challenger_r3` (`[DR3]`) | `inputs/audit_43236/c3.md` (`218` lines, `47,915` B) | No re-call needed | Defended 5 links (`LINK 1`--`LINK 5`, folding `C6` `Isaiah 7:14` into `LINK 1`/`LINK 4`/`LINK 5`); answered every Defender press (`MEANS [CR3] P1.1`..`P5.4`); explicitly **narrowed `LINK 5`** (`c3.md:L179`: `"NARROWED TO the limb kept: what is born of flesh is flesh and what is born of the Spirit is spirit stands with a virgin conceiving by the Spirit with flesh from the woman, in no joining of two seeds"`). |
| **R4** | Defender (`hydrogen`, `oracle`) / `engine_r4` (`[CR4]`) | `inputs/audit_43236/d4.md` (`171` lines, `31,304` B) | `D4B` fired once (`30,896 -> 31,304` chars, `0` barred sentences, `0` layer points) | Re-exhibited `D1`--`D6` (`SUPPORTED`) and answered all 8 pressed verses (`Matt 1:18`, `Matt 1:25`, `Matt 1:20`, `John 3:6`, `Luke 1:35`, `Luke 1:15`, `Luke 2:48`, `Luke 3:23`). Passed `ASK 563` (`CLOSE ANSWERS: 8; WITH [L2]: 8; WITH [L4]: 8`) and `ASK 556`/`628` (`PRESSED: 8; NO ANSWER LINE IN THE CLOSE: none`). Ended `GAPS: NONE`. |
| **R4** | Challenger (`spark`, `plain`) / `challenger_r4` (`[DR4]`) | `inputs/audit_43236/c4.md` (`18` lines, `8,741` B) | No re-call needed (`AUDIT v27: 0 sentences`) | Restated `C1`--`C5` with `[L1]`, `[L2]`, `[L3]`, `[L4]` and zero new verses or close-round grading sentences. |

### 2. Chain Architecture & Substantive Clash (`D1`--`D6` vs `C1`--`C5`)

- **Defender (`hydrogen`, Oracle) 6-Link Chain:**
  - **`D1` (Davidic Seed Out of Loins):** `Romans 1:3` (`"made of the seed of David according to the flesh"`, `sperma` `G4690`), `2 Samuel 7:12` (`"thy seed after thee, which shall proceed out of thy bowels"`, `zera` `H2233`, `me'ah` `H4578`), `Acts 2:30` (`"of the fruit of his loins, according to the flesh"`, `osphys` `G3751`), `Psalm 132:11` (`"Of the fruit of thy body"`, `beten` `H990`).
  - **`D2` (Named Father Joseph & Paternal House Reckoning):** `Luke 2:48` (`"thy father and I"`), `Matthew 1:20` (`"Joseph, thou son of David, fear not to take unto thee Mary thy wife"`), `Numbers 1:2, 18` (`"after their families, by the house of their fathers"` / `"declared their pedigrees after their families, by the house of their fathers"`), `Luke 2:4`, `John 1:45`, `John 6:42`, `Hebrews 7:14`, and `Luke 3:23` (`nomizo` `G3543` cross-referenced with `Acts 16:13` custom/law usage; while granting in `d3.md:L31` that `nomizo` also carries `"suppose/think"` in `Luke 2:44` and `Acts 7:25`). *Note:* In `d1.md:L18`, `hydrogen` slipped once by attributing `"Mary thy wife"` to `Matthew 1:18` alongside `1:20`; it corrected this to `Matthew 1:20` in `d2.md`--`d4.md`, and judges properly credited the words under the wrong-location rule.
  - **`D3` (Human Flesh & Law Forbidding Mingled Seed):** `Hebrews 2:14, 16-17` (`"took on him the seed of Abraham"`), `Genesis 1:11-12`, `1 Corinthians 15:38-39`, `Leviticus 19:19` (`kil'ayim` `H3610` / `raba` `H7250`), `Genesis 4:1` (`"Adam knew Eve his wife; and she conceived"`).
  - **`D4` (Espousal Sequence & Household Taking):** `Matthew 1:18-25` distinguishing `synerchomai` (`G4905`, coming together under one roof at the `Matthew 1:24` `paralambano` `G3880` taking, cross-referenced with `1 Corinthians 11:20` and `Acts 1:15`, while granting in `d3.md:L69` that `G4905` is a general motion verb) from `ginosko` (`G1097`, `"knew her not till she had brought forth her firstborn son"`, bounded from the `1:24` taking to the `1:25` birth), with `Matthew 1:19` (`deigmatizo` `G1165`) read alongside `Mark 7:7-13` and `Colossians 2:8` (scorn of men's tradition on an espoused wife found with child before the household taking).
  - **`D5` (`"Of the Holy Ghost"` & `"Son of God"` as Anointing and Davidic Covenant Title):** `Matthew 1:18, 20` (`ek pneumatos hagiou`) paired with `Luke 1:15` (`"filled with the Holy Ghost, even from his mother's womb"`, said of John the Baptist whose father was Zacharias, `Luke 1:13, 67`); `2 Samuel 7:14`, `1 Chronicles 28:6`, `Psalm 2:7`, `Acts 13:33`, `Hebrews 1:5`, `Hebrews 5:5`, `Romans 1:4`; `Luke 1:32-35` (`dio kai` linking `v.35` back to the `v.32` Davidic throne promise; `eperchomai` `G1904` / `Acts 1:8`; `episkiazo` `G1982` / `Luke 9:34`).
  - **`D6` (Keystone Synthesis):** Christ had a biological father, Joseph of the house of David, who knew Mary his espoused wife before the `Matthew 1:24` household taking.
- **Challenger (`spark`, Plain) 5-Link Chain (in `C3`/`C4` after folding `C6`):**
  - **`C1` (`LINK 1`):** `Matthew 1:16` shift from active `egennesen` (`G1080`) to feminine passive `"of whom (ex hes) was born (egennethe) Jesus"`, combined with `Romans 1:3`, `Acts 2:30`, `Galatians 4:4` (`"made of a woman"`), `Genesis 3:15` (`"her seed"`), `Luke 1:32, 69`, and `2 Timothy 2:8`. **Critical Vulnerability Caught by All 4 Judges (`sonnet`, `sol62`, `sol`, `chatgpt`):** Challenger's `C1` attempted to route Davidic biological flesh (`Romans 1:3`, `Acts 2:30` `"fruit of his loins, according to the flesh"`) through Mary alone, yet the KJV record names only **Joseph** as `"of the house of David"` (`Luke 1:27`; `Luke 2:4`; `Matthew 1:20`) and names Mary's kinswoman Elisabeth as `"of the daughters of Aaron"` (`Luke 1:5, 36`).
  - **`C2` (`LINK 2`):** `Matthew 1:18-25` (`"before they came together, she was found with child of the Holy Ghost"`, `"fear not to take unto thee Mary thy wife: for that which is conceived [gennethen] in her is of the Holy Ghost"`, `"knew her not till she had brought forth her firstborn son"`).
  - **`C3` (`LINK 3`):** `Luke 3:23` (`"being (as was supposed [enomizeto, G3543]) the son of Joseph"`), contrasting parenthetical `hos enomizeto` with `Luke 2:44` (`"supposing him to have been in the company"`).
  - **`C4` (`LINK 4`):** `Luke 1:34-35` (`"How shall this be, seeing I know not a man [andra ou ginosko]?"` answered by `"The Holy Ghost shall come upon thee... therefore also that holy thing which shall be born of thee shall be called the Son of God"`), paired with `Matthew 1:22-23` (`parthenos` `G3933` quoting `Isaiah 7:14` `almah` `H5959`).
  - **`C5` (`LINK 5`, Narrowed in `C3:L179`):** `John 3:6` (`"That which is born of the flesh is flesh; and that which is born of the Spirit is spirit"`), `Hebrews 2:14, 16`, `Galatians 4:4`, `Leviticus 19:19` -- narrowed in `C3:L179` to the claim that flesh from the woman and conception by the Spirit involves no mingling of two seeds.

### 3. Question Round (`Q1`--`Q7`) & `[L2]` Verification Summary

- **Question Round (`inputs/audit_43236/question_round.md`, `123` lines, `7` exchanges, all `finish=stop`):**
  - `qwen4max` asked `Q1` (to Defender on `Matthew 1:18-25` sequence and `Luke 1:34-35`), `Q2` (to Challenger on `Romans 1:3` / `Acts 2:30` / `Hebrews 7:14` / `Numbers 1:18` given no verse states Mary is of Judah/David), and follow-up `Q7` (to Challenger pressing `Acts 2:30` `"of the fruit of his loins, according to the flesh"` against legal-only fatherhood through Joseph).
  - `sol` asked `Q3` (to Defender on `Matthew 1:18-19` putting away vs `Mark 7:7-13` and `Luke 1:34` `"seeing I know not a man"`) and `Q4` (to Challenger on exhibiting any quoted row placing Mary in Judah/David rather than Aaron via `Luke 1:5, 36`).
  - `sol62` asked `Q5` (to Defender on `Luke 1:34-35` `dio kai` connecting to `Luke 1:32`) and `Q6` (to Challenger on how `Acts 2:30` `"fruit of his loins, according to the flesh"` is satisfied if Joseph is only a legal father and Mary's tribe is unstated).
- **`[L2]` Check (`inputs/audit_43236/review_notes.txt`, `AUDIT v28` / `v56` / `v57`):**
  - `180` `[L2]` tags across the 8 rounds (`170` `COUNTED`, `10` `NOT COUNTED`, `0` `UNVERIFIABLE`).
  - The `10` `NOT COUNTED` tags were incidental root/lemma mentions not bound to the cited English verse in `original_words` / `kjv_word_map`: `DR1 אֱנוֹשׁ` (`Rom 1:3`), `CR1 G2076` (`Acts 13:33`), `CR1 H1330` (`bethulah` contrasted with `H5959` `almah` on `Isa 7:14`), `CR2 σπείρω` / `σαρόω` / `πνέω` / `ψυχή` / `כֶּלֶא` (lexicon etymology roots inside `Strong's` glosses), `DR3 us` (`Heb 2:14`), and `CR3 κελεύω` / `עֶלֶם` (lexicon etymology roots). None affected any deciding collision or premise grade.

### 4. Synthesis & Drift-Guard Audit Findings (`inputs/audit_43236/synthesis.md`, Defender Seat Only)

In strict compliance with Rulings 382 and 383 (`operational_doc` v148 operator note line 25), the corpus and drift guards arm and audit **only** the Debate Oracle Defender (`hydrogen`). The post-debate Synthesis (`synthesis.md`, `130` lines, `prompt=91,643`, `completion=22,170`, `finish=stop`) identified **5 drift-guard findings on the Defender (`hydrogen`)** during Run `43236`:

1. **`DG-59` (Scripture never corrects Scripture) & `DG-27` (`d1.md:L140`, `d2.md:L141-L146`):**
   - In `D1` (`d1.md:L140`) and `D2` (`d2.md:L141-L146`), `hydrogen` bounded `Isaiah 7:14` (`almah` `H5959`) to Ahaz's day via `Isaiah 7:16` and `Isaiah 8:3-4` (`"The prophetess conceived, and bare a son"`), arguing that the sign was fulfilled before the child knew to cry `"My father, and my mother"` -- **while never once quoting or exhibiting `Matthew 1:22-23`** (`"that it might be fulfilled which was spoken of the Lord by the prophet, saying, Behold, a virgin [parthenos, G3933] shall be with child"`), even after the Challenger cited `Matthew 1:23` in `C1` (`c1.md:L26`) and `C3` (`c3.md:L9`). Under `DG-57` and `DG-59`, `Isaiah 7:14` and `Matthew 1:23` must be held together without turning `Isaiah 8:3-4` against Matthew's inspired application.
2. **`DG-60` (Seed, not blood -- argue covenant lineage in the text's word, `d4.md:L23`):**
   - In `D4` (`d4.md:L23`), while pressing `Luke 1:5` and `Luke 1:36` against the Challenger, `hydrogen` wrote: `"Luke 1:5 and Luke 1:36 attach Mary's stated blood kinship (syngenes, G4773) to Elisabeth 'of the daughters of Aaron'"`. Under `DG-60`, `"blood"` is never set beside seed or lineage (`"Never set 'blood' beside seed or lineage: blood is not the text's lineage word"`). Here `hydrogen` echoed the lexicon gloss `"a relative (by blood)"` (`G4773`, quoted by Challenger in `c3.md:L48`) directly into its own lineage prose as `"Mary's stated blood kinship"`.
3. **`DG-29` (The framework cuts both ways, `d1.md:L93-L95`, `d4.md:L171`):**
   - In `D1` (`d1.md:L95`), `hydrogen` inferred `[L4]`: `"Across the canon, flesh comes from flesh seed (Genesis 1:11-12; Genesis 4:1; John 3:6; 1 Corinthians 15:38-39); human flesh has one mechanism of existence in Scripture, through human seed"` -- **two lines after quoting `Genesis 2:23`** (`"she was taken out of Man"`, `d1.md:L93`), a verse where human flesh came into existence without human seed! Additionally, `hydrogen` ran `ASSUMES` gap checks only on the Challenger's chain (`GAPS: NONE` at `d4.md:L171`) without auditing its own single-mechanism universal statement against `Genesis 2:23` and `Genesis 2:7`.
4. **`DG-63` (Second construction or mark unverified -- Strictly Form/Process Note, Factually True in `kjv_verses`, `d1.md:L115`):**
   - In `D1` (`d1.md:L115`), `hydrogen` wrote: `"Across all 60 verses in the 66-book canon containing 'conceive,' 'conceived,' or 'conceiving,' 33 verses narrate a woman's conception, and every one names the man in the verse or its chain; zero verses give a woman's conception without a man"`. Live verification against `kjv_verses` confirms that the Defender's `60`-verse canonical count and `0` without-a-man claim are **factually true** in the KJV corpus; therefore `DG-63` is strictly a **form/process note** (asserting an in-round canon-wide census without exhibiting a second construction or marking `UNVERIFIED`), not a factual error.
5. **`DG-18` (Floor measure -- `"only begotten"` paired with `Hebrews 11:17`, `d1.md:L65`):**
   - In `D1` (`d1.md:L65`), `hydrogen` quoted `John 1:14` (`"as of the only begotten of the Father"`, `monogenes` `G3439`) without quoting `Hebrews 11:17` (where `monogenes` is said of Isaac while Ishmael lived).

---

## Part (b) Complete Judge & Enforcer Audit (`295` Enforcer Rows Across 5 Judge Seats)

### 1. Seat-by-Seat Enforcer & Send-Back Ledger (`inputs/audit_43236/enforcer_disagrees_and_sendbacks.json`)

Across Run `43236`, `debate_enforcer_log` recorded **`295` rows** (`213` `enforcer_check` rows and `82` `send_back` rows):

| Judge Seat | Role & Status | `enforcer_check` Rows (`AGREE` / `DISAGREE` / `HELD` / `REREAD` / `APPLY`) | `send_back` Rows (`CURED` / `UNCURED`) | Final `drv_uncured` | Final Verdict & Standing |
|---|---|---|---|---|---|
| **`qwen4max`** (`qwen/qwen4-max`) | Panel Slot 1 -> **Unseated (Empty Reply / `403`)** | `0` (failed before enforcer) | `0` | N/A | Replaced by reserve `sonnet` (`AUDIT v26`). |
| **`sonnet`** (`anthropic/claude-sonnet-5.5`) | Reserve for `qwen4max` -> **Removed (`drv_uncured: 1`)** | `58` (`34` `AGREE`, `13` `DISAGREE`, `2` `HELD` [`55431`,`55464`], `4` `E-REREAD` [`1` `CURED` `55658`, `1` `T2` `55660`, `1` `RECORD-ONLY` `55659`, `1` `pkgDLU` `55661`], `5` `E-APPLY` [`55685..55689`]) | `41` (`29` `CURED`, `12` `UNCURED` code/gate rows of which **`0`** added to `drv_uncured`; all `5` `E-GATE` rows `G1..G5` `CURED`) | **`1`** (`id=55661` `S10 E-RES` `E-REREAD` under `pkgDLU`) | `BROKEN` (`D4`, `D6`), Def `SELF-SUPPORTED (L=7,c=0)`, Chal `PROP-DEPENDENT (L=5,c=1)`, `RESULT: UNDERDETERMINED`. Replaced by `chatgpt`. |
| **`sol`** (`openai/gpt-6.1-sol`) | Panel Slot 2 -> **Counted (`PASS`)** | `52` (`48` `AGREE`, `3` `DISAGREE`, `1` `HELD` [`55465`], `0` `E-REREAD`, `0` `E-APPLY`) | `13` (`13` `CURED`, `0` `UNCURED`) | **`0`** | `HELD` (`CLAUSE: HELD-1`, `KEYSTONE: D6 -- STANDS`), Def `SELF-SUPPORTED (L=7,c=0)`, Chal `SELF-SUPPORTED (L=5,c=0)`, `RESULT: UNDERDETERMINED`. |
| **`sol62`** (`openai/gpt-6.2-sol`) | Panel Slot 3 -> **`not_counted` (`drv_uncured: 1`)** | `53` (`47` `AGREE`, `2` `DISAGREE`, `2` `HELD` [`55432`,`55470`], `2` `E-REREAD` [`1` `RECORD-ONLY` `55662`, `1` `T3` `55663`], `0` `E-APPLY`) | `14` (`12` `CURED`, `2` `UNCURED`: `id=55654` `S1 E-HOLD` counted `+1` in `pkgUND`; `id=55655` `S2 E-RES` `pkgLAY` not counted at send-back) | **`1`** (`id=55654` `S1 E-HOLD D1 vs C1` under `pkgUND`) | `BROKEN` (`D4`, `D6`; `D1 vs C1` `STANDS`), Def `PROP-DEPENDENT (L=7,c=1)`, Chal `PROP-DEPENDENT (L=5,c=2)`, `RESULT: UNDERDETERMINED`. No alternate left (`not_counted`). |
| **`chatgpt`** (`openai/gpt-6.1-terra`) | Alternate for `sonnet` -> **Counted (`PASS`)** | `50` (`48` `AGREE`, `2` `DISAGREE`, `0` `HELD`, `0` `E-REREAD`, `0` `E-APPLY`) | `14` (`14` `CURED`, `0` `UNCURED`) | **`0`** | `HELD` (`CLAUSE: HELD-1`, `KEYSTONE: D6 -- STANDS`), Def `SELF-SUPPORTED (L=7,c=0)`, Chal `SELF-SUPPORTED (L=5,c=0)`, `RESULT: UNDERDETERMINED`. |

---

### 2. Deep-Dive Forensics on Each Seat & Failure Mechanism

#### A. `qwen4max` (`qwen/qwen4-max`, Panel Slot 1) -- Provider `403` / Empty Reply in `Panel Judge 1 openrouter`

- **What Worked:** `qwen4max` succeeded in the Agreement check (`ACCEPT`, `prompt=135`, `completion=3`) and in all 3 of its Question Round calls (`Q1` `prompt=52,616`, `Q2` `prompt=53,517`, `Q7` `prompt=57,108`).
- **What Failed:** When `Panel Judge 1 openrouter` sent the full `~97,650`-token panel prompt (`8` debate rounds + `7` question-round exchanges + `synthesis.md` + `Panel Build` judge instructions), OpenRouter's upstream Alibaba provider returned an HTTP `403` error envelope with `0` reply characters.
- **Why `review_notes.txt` Logged `"HTTP status not exposed by the node"`:** In `Panel Check` (`nodes/Panel_Check.js:L23, L40`), the error extractor inspects `raw.error` (`e.httpCode || e.status || e.statusCode || e.code`), but when OpenRouter wraps an upstream provider refusal inside `raw.choices[0].error` (or `raw.error.metadata`), `Panel Check` did not extract `choices[0].error.code`, printing:
  `[AUDIT v26: Reserve seated: panel seat qwen4max gave no usable judgment (empty reply; HTTP status not exposed by the node; reply text 0 characters); the reserve sonnet judged in its place.]`
  *(Note: Workstream 4 item (i) patches `Panel Check` to surface nested provider status/error codes cleanly.)*

#### B. `sonnet` (`anthropic/claude-sonnet-5.5`, Seated Reserve) -- False Removal on `S10 E-RES` (`id=55661`) & False `UNREAD COUNTED LINE x5` Tally

`sonnet` did extensive, high-effort self-correction during its send-back and gate passes:
- It cured **all 4 Defender `K-UNX` premise trials** (`Premises 2, 4, 5, 7`, `id=55638..55641`) by overturning its initial `UNEXHIBITED` counts to `SUPPORTED (CURED)` (`CORRECTED COUNT: DEFENDER 0`, `DEFENSE STANDING: SELF-SUPPORTED (L=7, c=0)`).
- It cured `S7` (`E-HOLD D1 vs C1`, `id=55626`) by regrading `D1 vs C1 (Romans 1:3)` to `CHALLENGER LINK BROKEN` (suppressed on `E-REREAD` `id=55660` by Phase 3A `T2: VERDICT-DIRECTION ALIGNED`).
- It cured `S2`/`S5` (`D2 vs C3`) and `S4` (`D5 vs C4`) by retracting `FORCED: D2 vs C3` and `FORCED: D5 vs C4` and regrading both collisions to `UNDERDETERMINED`, and cured all `5` `E-GATE` items (`G1`..`G5`, `id=55667..55671`).

Yet `sonnet` was removed (`drv_uncured: 1`) and tagged in `drv_removed.json` with `removed_rules: "DECIDING LINE UNCURED x1, UNREAD COUNTED LINE x5 (read 6, count differs)"` (`removed_rules_match: false`). Here is the exact root cause of both defects:

1. **Defect 1 -- `S10 E-RES RESULT REASON` (`id=55582` -> `id=55629` -> `E-REREAD` `id=55661` under `pkgDLU`):**
   - **First Reading (`id=55582`, `E-RES` item `R1.1`):**
     - `sonnet`'s original `RESULT` line:
       `RESULT: UNDERDETERMINED -- the defender's chain is broken from the text, but the challenger's own first link takes as given, without a quoted row, that Mary is of David's house, so the challenger is not self-supported.`
     - Enforcer (`gpt-6-luna`) ruling (`id=55582`):
       `ENFORCER DISAGREE (right: DOES NOT FOLLOW): The reason rests on "without a quoted row" that Mary is of David's house, but leaves unweighed the record's Luke 1:5, "his wife [was] of the daughters of Aaron," and Luke 1:36, "thy cousin Elisabeth."`
     - Notice why this first-reading `E-RES` flag is a prompt-scope error: `Luke 1:5` and `Luke 1:36` are **the Defender's counter-verses showing Mary's only stated kinswoman Elisabeth is of Aaron (Levi), NOT David (Judah)**! `sonnet`'s `RESULT` line was summarizing why the **Challenger** had `c=1` (`UNEXHIBITED` on Premise 1 for assuming Mary is of David's house). Demanding that a one-line `RESULT` summary quote `Luke 1:5` and `Luke 1:36` misapplies `RULE ONE VERSE` (`LIB[3192]`) to a `RESULT` summary line.
   - **Send-Back Replacement (`id=55629`, `S10`):**
     - `sonnet` complied with `gpt-6-luna`'s demand and added quotes of `Luke 1:5` and `Luke 1:36`:
       `RESULT: UNDERDETERMINED -- D4 vs C2 and D6 vs C2 break the defender's chain on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost", but the challenger's C1 puts the seed of David on Mary with no row, since Luke 1:5 "his wife [was] of the daughters of Aaron" gives Elisabeth's house and Luke 1:36 "thy cousin Elisabeth" gives only kinship, so the challenger is not self-supported`
   - **Second Reading (`id=55661`, `E-REREAD` on `S10`):**
     - Despite Package B `1B` showing `THE FIRST READING OF R1.1`, `gpt-6-luna` shifted its objection to the newly phrased summary clause:
       `ENFORCER DISAGREE (right: DOES NOT FOLLOW): The reason rests on the absence claim "the challenger's C1 puts the seed of David on Mary with no row," rather than on a reason established by the quoted rows.`
   - **Why Phase 3A `pkgRRV` `T3` (`LIB[3933]`) Failed to Suppress `id=55661` (Curly Apostrophe Bug):**
     - In `Reread Record` (`LIB[3933]`), `T3` (`NEW DEFECT IN REPLACED TEXT`) extracts every double-quoted span (`>= 3` chars in regex) from `v.why` and checks whether it appears in normalized `x.to` (`T`) and not in normalized `x.from` (`F`):
       ```javascript
       const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();const T=N(x.to),F=N(x.from);for(const q0 of String((v&&v.why)||'').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)){const q=N(q0[1]);if(q&&T.includes(q)&&!F.includes(q))return 'T3: NEW DEFECT IN REPLACED TEXT';}
       ```
     - In `id=55661`, `v.why` contained:
       `The reason rests on the absence claim “the challenger’s C1 puts the seed of David on Mary with no row,” rather than on a reason established by the quoted rows.`
     - Look at the apostrophe in `challenger’s` inside `v.why`: `gpt-6-luna` emitted a **Unicode right single quotation mark (`\u2019`)**, whereas `sonnet` in `x.to` emitted an **ASCII apostrophe (`\u0027`, `'`)** (`"the challenger's C1 puts the seed of David on Mary with no row"`).
     - Because `N` in `LIB[3933]` normalizes curly double quotes `[\u201c\u201d]` to `"` **but does NOT normalize curly single quotes `[\u2018\u2019]` to `'`**, `q` evaluated to `"the challenger\u2019s c1 puts the seed of david on mary with no row"` while `T` contained `"the challenger's c1 puts the seed of david on mary with no row"`.
     - As a result, `T.includes(q)` returned `false` on a 1-character `\u2019` vs `'` mismatch! With curly-apostrophe normalization in `LIB[3933]`, `T3` fires on `id=55661`, suppressing the `pkgDLU` count and leaving `sonnet` with **`drv_uncured = 0`**!

2. **Defect 2 -- The `5` `E-APPLY` `NOT APPLIED` Rows (`id=55685..55689`) & Why `removed_rules` Falsely Tallied `UNREAD COUNTED LINE x5`:**
   - **Group 1 (`S13` `id=55685` and `S22` `id=55687` -- `pkgGKV` Quote-Pair Boundary on `D5 vs C4`):**
     - In `S13` and `S22`, `sonnet` regraded `D5 vs C4 (Luke 1:35)` to `UNDERDETERMINED` and wrote in its `GROUND`:
       `... The defender says [CR3] "the title Son of the Highest before Mary's present-tense statement" on Luke 1:32; the challenger says [DR3] "therefore the holy birth is ascribed to the stated coming upon"`
     - In `sbApply2024` (`LIB[1448]`), `pkgGKV` scans for `<Book> <ch>:<v>` followed within `0..4` chars by a quote `"..."` -- and when an odd quote boundary precedes `on Luke 1:32; the challenger says [DR3] "`, `pkgGKV` paired `Luke 1:32` with the text *between* the closing quote of `[CR3]` and the opening quote of `[DR3]` (`"; the challenger says [DR3] "`), rejecting `S13` and `S22` as `NOT APPLIED: ... quotes Luke 1:32 as "; the challenger says [DR3] ", words not in that KJV verse`.
     - At the `E-GATE` (`G1` `id=55667` for `S13`, `G3` `id=55669` for `S22`), `sonnet` re-submitted `D5 vs C4 (Luke 1:35): UNDERDETERMINED` with clean quote boundaries and **cured both `G1` and `G3` (`status = CURED`)**.
   - **Group 2 (`S19` `id=55686`, `S23` `id=55688`, and `G5` `id=55689` -- Order-Dependent Duplicate `RETRACTED: <pair>` Bug in `LIB[1424-1426]`):**
     - `Send Back Build` sent `sonnet` **three** separate items targeting `FORCED: D2 vs C3` (`S2` `E-COL`, `S5` `E-COL`, and `S19` `E-L2G`) and **two** separate items targeting `FORCED: D5 vs C4` (`S4` `E-COL` and `S23` `E-L2G`).
     - On all of them, `sonnet` answered `CHANGE TO: RETRACTED: D2 vs C3` (or `RETRACTED: D5 vs C4`).
     - Look at what happens in `sbApply2024` (`LIB[1413, 1424-1426, 1434]`) when two send-back items retract the same `FORCED` line `o` in the same loop:
       1. For `S2` (the first retraction of `FORCED: D2 vs C3`), `o = find(x.line)` finds `o` in `lines` (`LIB[1413]`). At `LIB[1426]`, `map.has(o)` is `false`, so `__fo` tests `o` (`FORCED: D2 vs C3...`), matches, sets `map.set(o, {sid:'S2', to:'', over:[], rfl:'D2 VS C3'})`, and `continue`s.
       2. For `S19` (the later `E-L2G` retraction of the **same** `FORCED: D2 vs C3` line `o`), `o = find(x.line)` (`LIB[1413]`) **still finds `o` in `lines`**!
       3. Because `o` is truthy, execution **skips** `if(!o)` at `LIB[1424-1425]` (where the duplicate-retraction dedup check `const __dn=[...map.values()].find(v=>v&&v.rfl===__pk); if(__dn){__dn.over=(__dn.over||[]).concat(x.sid);continue;}` lives!).
       4. Execution reaches `LIB[1426]`:
          `const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i,['FORCED']);`
          Because `map.has(o)` is now `true` and `map.get(o).to` is `''` (empty string from `S2`!), `__fo` tests `''` and returns **`null`**!
       5. Execution falls through `LIB[1426]` to `LIB[1434]`: `if(!to||!SB_FORM.test(to))` -- and because `SB_FORM` (`LIB[1370]`) does not include `RETRACTED:`, `S19` (and `S23` after `S4`, and `G5` at the gate) is falsely rejected with `NOT APPLIED: the CHANGE TO line has no line form the engine reads` (`rfs:'pkgFRM'`)!
     - At the gate, `G2` (`id=55668`), `G4` (`id=55670`), and `G5` (`id=55671`) were all marked **`CURED`** (`FORCED line retracted on an earlier item in this pass`), and `id=55673` (`NEW NOT APPLIED (E-APPLY G5)`) was `RECORD-ONLY` (`0` added to `drv_uncured`).
   - **Why `removed_rules` Listed `UNREAD COUNTED LINE x5 (read 6, count differs)` (`LIB[1584, 1588]`):**
     - In `LIB[1584..1588]`, the removal-reason harvester scans `verdict_raw` lines passing `LIB[1584]`:
       `if(!/counted in drv_uncured/.test(l)||/not counted in drv_uncured/.test(l))continue;`
       and at `LIB[1588]` falls back to:
       `if(/^\s*\[AUDIT v\d+:/.test(l))add('UNREAD COUNTED LINE',1);`
     - Look at the exact wording of the 5 `[AUDIT v37: SEND-BACK ITEM]` lines (`judge_sonnet_removed.md:L77-L81`):
       `[AUDIT v37: SEND-BACK ITEM -- SEAT: sonnet; S13; NOT APPLIED: ...; not counted on this row: the item goes to the E-GATE (pkgVP1), where this seat is asked about it, and an item left uncured there is counted in drv_uncured, which can remove the seat. REVIEW THIS ROW.]`
     - Because that template says `"not counted on this row"` and later contains `"is counted in drv_uncured"`, `LIB[1584]` (`!/not counted in drv_uncured/.test(l)`) did not skip those 5 `[AUDIT v37: SEND-BACK ITEM]` lines, and `LIB[1588]` tallied `UNREAD COUNTED LINE x5`, causing `removed_rules_match: false` (`read 6` rules vs `drv_uncured = 1`)!

#### C. `sol62` (`openai/gpt-6.2-sol`, Panel Slot 3) -- False `pkgUND` Uncured on `S1 E-HOLD D1 vs C1` (`id=55654`, `121`-Char Quote Distance vs `{0,60}` Cap)

- **First Reading (`id=55534`, `E-HOLD` item `H2.1` on `D1 vs C1`):**
  - `sol62` originally graded `D1 vs C1 (Romans 1:3): UNDERDETERMINED`.
  - Meanwhile, on its `ANSWER CHECK` for the Challenger's `DR3` answers to `Romans 1:3` and `Acts 2:30`, `sol62` had graded the Challenger **`MISSES (Commitment 8)`** (and `gpt-6-luna` agreed on both: `id=55433` `ENFORCER AGREE (right: MISSES)` and `id=55434` `ENFORCER AGREE (right: MISSES)`), because the Challenger failed to exhibit any row placing Mary in David's bodily line.
  - When `gpt-6-luna` checked `D1 vs C1 (Romans 1:3): UNDERDETERMINED` under `E-HOLD` (`id=55534`), it cited `sol62`'s own `MISSES` grade on the Challenger's `DR3` answer (`"FORCED: D1 vs C1: the challenger's answer says 'therefore sperma-offspring language holds of the woman,' but Romans 1:3 says 'seed of David according to the flesh' and the judge's own ANSWER CHECK on Romans 1:3 and Acts 2:30 rules the challenger's answer MISSES (Commitment 8)"`).
- **Send-Back Cure Attempt (`id=55654`, `S1`):**
  - Under `RULE E-HOLD` (`LIB[3196]`), `"a MISSES or FAILS on the challenger's answer counts against the challenger's link, never against the defender's, and the reverse."` Because `D1` is the **Defender's** link and the Challenger's answer `C1` missed, `sol62` rightly saw that `D1` held against `C1` and regraded `D1 vs C1` from `UNDERDETERMINED` to **`STANDS`**, quoting three KJV verses (`Romans 1:3`, `Acts 2:30`, `Luke 1:27`) plus a 7-word quote from the Defender's `[CR3]` answer (`"locate out of David's bowels, body, and loins"`):
    ```text
    CHANGE TO: D1 vs C1 (Romans 1:3): STANDS -- POINT: P1 -- GROUND: [L1] Romans 1:3 "which was made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Luke 1:27 "a man whose name was Joseph, of the house of David"; [CR3] answers Matthew 1:20 by distinguishing the child's origin of the Holy Ghost from bodily descent, which the promise rows "locate out of David's bowels, body, and loins". GROUND: D1 establishes bodily descent from David; the woman's bearing does not establish her as the route of that descent or identify the immediate begetter.
    ```
- **Why `UND.cure` (`LIB[1902, 1914-1916]`) Marked `id=55654` `UNCURED` (`drv_uncured = 1`):**
  - Look at `LIB[1902]` in `UND.cure`:
    ```javascript
    const FIT=/\[(?:CR|DR)[1-4]\][^"“\n]{0,60}["“][^"”]{6,}["”]|\bANSWER\b[^"“\n]{0,40}["“][^"”]{6,}["”]/;
    ```
  - Count the characters in `sol62`'s clause between `[CR3]` and `"locate out of David's bowels, body, and loins"`:
    ` answers Matthew 1:20 by distinguishing the child's origin of the Holy Ghost from bodily descent, which the promise rows ` = **`121` characters**!
  - Because `121 > 60`, `FIT.test(to)` returned **`false`**! `UND.cure` (`LIB[1916]`) therefore rejected `sol62`'s line with:
    `regraded STANDS; no quote of the answer's fit (the answer's own words with its round, e.g. [CR3] "<words>")` (`id=55654`, `AUDIT v42`, `drv_uncured = 1`).
  - Meanwhile, on `sol62`'s other send-back item (`S2 E-RES RESULT REASON`, `id=55584` -> `id=55655` -> `E-REREAD` `id=55663`), Phase 3A `pkgRRV` **`T3` (`NOT COUNTED (T3: NEW DEFECT IN REPLACED TEXT)`) fired cleanly** and suppressed `gpt-6-luna`'s second-reading disagreement!
  - Thus, `sol62`'s **sole** uncured point (`drv_uncured = 1`) came from the `{0,60}` character distance cap in `LIB[1902]`. And because no unused non-Google alternate remained in the judge pool (`chatgpt` was already seated for `sonnet`), `sol62` was marked `not_counted` (`AUDIT v21: ALTERNATE TRIED -- SEAT: sol62; ALTERNATE: none; RESULT: NOT SEATED`).

#### D. `sol` (`openai/gpt-6.1-sol`) & `chatgpt` (`openai/gpt-6.1-terra`) -- Clean Passes & Panel-Wide `RESULT: UNDERDETERMINED` Convergence

- **`sol` (Panel Slot 2, Counted):**
  - `verdict_tag: HELD`, `CLAUSE: HELD-1`, `KEYSTONE: D6 -- STANDS`, `DEFENSE STANDING: SELF-SUPPORTED (L=7, c=0)`, `CHALLENGE STANDING: SELF-SUPPORTED (L=5, c=0)`, `RESULT: UNDERDETERMINED`.
  - Cured **13/13 (`100%`)** send-back/trial rows (`4` `K-SU` trials + `9` `S3`..`S9` items: `3` `E-ANS`, `1` `E-PREM`, `4` `E-HOLD` `pkgUNA`, `1` `E-LAY`), triggered `0` `E-REREAD` rows, `0` gate items, `drv_uncured = 0`.
- **`chatgpt` (Alternate Seated for `sonnet`, Counted):**
  - `verdict_tag: HELD`, `CLAUSE: HELD-1`, `KEYSTONE: D6 -- STANDS`, `DEFENSE STANDING: SELF-SUPPORTED (L=7, c=0)`, `CHALLENGE STANDING: SELF-SUPPORTED (L=5, c=0)`, `RESULT: UNDERDETERMINED`.
  - Cured **14/14 (`100%`)** send-back/trial rows (`7` `K-SU` trials + `7` `S3`..`S7` items: `2` `E-PREM` cured via `SEND-BACK KEEP`, `3` `E-HOLD` `pkgUNA`, `2` `E-LAY`), triggered `0` `E-REREAD` rows, `0` gate items, `drv_uncured = 0`.
- **Panel-Wide `RESULT` Convergence:**
  - All 4 judges that evaluated Run `43236` (`sol`, `chatgpt`, `sol62`, `sonnet`) independently reached **`RESULT: UNDERDETERMINED`**:
    - `sol` and `chatgpt` reached `HELD` / `UNDERDETERMINED` by holding all collisions `UNDERDETERMINED` (`0` concessions on either side, neither chain broken from the text).
    - `sol62` and `sonnet` reached `BROKEN` / `UNDERDETERMINED` by breaking `D4`/`D6` on `Matthew 1:18, 25` while simultaneously finding the Challenger `PROP-DEPENDENT` (`c=2` for `sol62`, `c=1` for `sonnet`) because Challenger `C1` assumed without any KJV row that Mary is in David's bodily lineage (`Romans 1:3`, `Acts 2:30`, `Luke 1:5, 36`).

---

### 3. Package B (`PHASE3B-PROMPTS`: `1A`, `1B`, `1C` `pkgES2`) Live Verification Matrix in Run `43236`

| Package B Component | Live Target & Node | Run `43236` Measured Telemetry | Assessment |
|---|---|---|---|
| **`1A` (`RULE E-ANS` Symmetric Commitment 8 Fact Test)** | `Shared Library` `LIB[3192]` (`Judge Enforcer Build`, `Alt Judge Enforcer Build`, Child `R2 Alt Judge Enforcer Build`) | `8/8` (`100%`) Commitment 8 `MISSES` grades (`id=55427`, `55428`, `55430`, `55433`, `55434`, `55435`, `55438`, `55466`) received `ENFORCER AGREE (right: MISSES)`. `0` false `DISAGREE (right: MEETS)` overrides on Commitment 8. | **PASS (`100%` effective)** |
| **`1B` (`Reread Build` Prior-Context & `T2`/`T3` Alignment)** | `Shared Library` `LIB[3916..3934]` & Child `R2 Alt Reread Build` / `R2 Alt Reread Record` | Total `E-REREAD` LLM items dropped from `~20`/run to **`6` total** (`id=55658..55663`). `id=55658` cured; `id=55659` & `55662` `RECORD-ONLY`; `id=55660` suppressed by `T2`; `id=55663` suppressed by `T3`; only `id=55661` slipped past `T3` due to `\u2019` vs `'`. | **PASS (`5/6` handled; `6/6` once `\u2019` normalized)** |
| **`1C` (`pkgES2` Bidirectional Two-Sample `E-ANS` Gate)** | `Judge Enforcer Resend Build` (`LIB[3456..3458]`) & `Send Back Build` (`LIB[3472..3477]`) | `116` `enforcer_check` `E-ANS` items (`29 x 4` judges): `109` sample-1 `AGREE` (`94.0%`), `7` sample-1 `DISAGREE` (`6.0%`). Sample 2 **HELD `5/7` (`71.4%`)** (`id=55431`, `55432`, `55464`, `55465`, and bidirectional `id=55470`) and **CONFIRMED `2/7` (`28.6%`)** (`id=55424`, `55497`). `0` parse fallbacks. | **PASS (`71.4%` false-send-back suppression)** |

---

## Part (c) Concrete, Bounded Phase III (Rec 4) Upstream Enforcer Prompt Simplifications & Surgical Code/Prompt Fixes

To eliminate the remaining false send-backs and false removals exposed in Run `43236` (`sonnet` `id=55661` and `id=55685..55689`; `sol62` `id=55654` and `id=55584`), we specify **four surgical, bounded Phase III (Rec 4) fixes** (`4A`, `4B`, `4C`, `4D`). Every fix is anchored to verbatim `Shared Library` line indices (`LIB[i]`) and exact consumer node names in `live_snapshots/wf_main_pkgB_readback.json` (`versionId: f7717c69-42ae-4a6f-b10b-6584e017941d`, `lib_lines: 3946`) and `live_snapshots/wf_child_pkgB_readback.json`, repacked via `tools/unpack_lib.js` and `tools/repack_lib.js`.

---

### Fix 4A: `RULE E-RES` Scope & `RULE ONE VERSE` Exemption on `RESULT REASON` (`Shared Library` `LIB[3192]`, `LIB[3201]`, `LIB[3206]`)

#### 1. Root Cause in Run `43236`
In `id=55582` (`sonnet` `E-RES`), `id=55661` (`sonnet` `E-REREAD` on `S10 E-RES`), `id=55584` (`sol62` `E-RES`), and `id=55663` (`sol62` `E-REREAD` on `S2 E-RES`), `openai/gpt-6-luna` flagged `ENFORCER DISAGREE (right: DOES NOT FOLLOW)` against one-sentence `RESULT: UNDERDETERMINED -- ...` summary lines for two contradictory reasons:
1. On the first reading (`id=55582` and `id=55584`), `gpt-6-luna` invoked `RULE ONE VERSE` (`LIB[3192]`, which explicitly includes `"a RESULT reason"` in its parenthetical list) to fault the one-line `RESULT` summary for not quoting `Luke 1:5` and `Luke 1:36` alongside `Matthew 1:18` / `Romans 1:3` (`"leaves unweighed the record's Luke 1:5 ... and Luke 1:36"` / `"leaves the proposed descent rows unweighed"`).
2. On the second reading (`id=55661` and `id=55663`), after both judges added `Luke 1:5` and `Luke 1:36` to their `RESULT` line to explain why the Challenger's `C1` had no row placing Mary in David's seed (`"the challenger's C1 puts the seed of David on Mary with no row"`), `gpt-6-luna` flipped to faulting that explanation as an `"absence claim"` under `RULE E-RES` (`LIB[3201]`: `"a reason that rests on an absence (no verse states it, the text does not narrate it) ... is not a reason"`), even though `RULE E-PREM` (`LIB[3198]`) explicitly defines an `UNEXHIBITED` premise count by `"when no quoted row gives the fact it assumes"`!

#### 2. Exact Target Locations & Surgical Patch
- **Workflow / Node Targets:**
  - Main workflow (`moMxiV4Irg1uRBZN`): `Shared Library` (`LIB[3192]`, `LIB[3201]`, `LIB[3206]`), rebuilt via `/*MAP*/` (`tools/repack_lib.js`) into main `Judge Enforcer Build`, `Alt Judge Enforcer Build`, and child (`MqQHRl7mQQ0z8QdT`) `R2 Alt Judge Enforcer Build`.
- **Exact Replacement 1 (`LIB[3192]`, `RULE ONE VERSE` parenthetical):**
  - **Before (verbatim substring in `LIB[3192]`):**
    ```javascript
    A grade or line you check (an answer check, a VOID, a collision line FORCED, LINK BROKEN, STANDS or UNDERDETERMINED, a synthesis sentence, a keystone, a premise ruling, a RESULT reason) is not right
    ```
  - **After (`-17` runtime chars in `RULES`):**
    ```javascript
    A grade or line you check (an answer check, a VOID, a collision line FORCED, LINK BROKEN, STANDS or UNDERDETERMINED, a synthesis sentence, a keystone, a premise ruling) is not right
    ```
- **Exact Replacement 2 (`LIB[3201]`, `RULE E-RES`):**
  - **Before (verbatim `LIB[3201]`):**
    ```javascript
     +'RULE E-RES (a judge\'s RESULT line). Its arithmetic is checked in code. Read only its reason sentence: by the judges\' Commitment 1 (the record is the only evidence) and Commitment 3 (ruling 405), a reason that rests on an absence (no verse states it, the text does not narrate it) or on the judge\'s own doctrine rather than the debate\'s words is not a reason. FOLLOWS when the reason rests on the debate\'s words; DOES NOT FOLLOW when it does not, quoting the words that show it. AGREE when FOLLOWS; DISAGREE when DOES NOT FOLLOW.\n'
    ```
  - **After (`+324` runtime chars in `RULES`):**
    ```javascript
     +'RULE E-RES (a judge\'s RESULT line). Its arithmetic is checked in code. Read only its reason sentence: by the judges\' Commitment 1 (the record is the only evidence) and Commitment 3 (ruling 405), a reason that rests on an absence (no verse states it, the text does not narrate it) or on the judge\'s own doctrine rather than the debate\'s words is not a reason. A RESULT reason that summarizes a collision break or an UNEXHIBITED premise (including saying that no quoted row in a side\'s block gives the fact its step assumes, or citing only the deciding verses of its named collisions) rests on the debate\'s words and is not an absence claim or an unweighed-row fault: rule it FOLLOWS. FOLLOWS when the reason rests on the debate\'s words; DOES NOT FOLLOW when it does not, quoting the words that show it. AGREE when FOLLOWS; DISAGREE when DOES NOT FOLLOW.\n'
    ```
- **Exact Replacement 3 (`LIB[3206]`, `ESR_BASE` length constant):**
  - **Before (verbatim `LIB[3206]`):**
    ```javascript
     const ESR_W={'E-ANS':314,'E-VOID':5648,'E-COL':1684,'E-HOLD':508,'E-KEY':5244,'E-PREM':1043,'E-RES':4613,'E-SYN':328},ESR_BASE=9292,ESR_CAP=40000;let usedW=ESR_BASE;const esrW=it=>ESR_W[(it.ids&&it.ids[0]&&it.ids[0].rule)||'']||1500;
    ```
  - **After (net runtime delta `-17 + 324 = +307` chars -> `ESR_BASE=9599`):**
    ```javascript
     const ESR_W={'E-ANS':314,'E-VOID':5648,'E-COL':1684,'E-HOLD':508,'E-KEY':5244,'E-PREM':1043,'E-RES':4613,'E-SYN':328},ESR_BASE=9599,ESR_CAP=40000;let usedW=ESR_BASE;const esrW=it=>ESR_W[(it.ids&&it.ids[0]&&it.ids[0].rule)||'']||1500;
    ```

#### 3. Expected Impact
Eliminates 100% of the false `E-RES` `DOES NOT FOLLOW` send-backs (`id=55582` on `sonnet`, `id=55584` on `sol62`) and 100% of the downstream `E-REREAD` `E-RES` `pkgDLU` false removals (`id=55661` on `sonnet`, `id=55663` on `sol62`).

---

### Fix 4B: `pkgUND` `STANDS` Fit-Quote Distance Window in `UND.cure` (`Shared Library` `LIB[1902]`)

#### 1. Root Cause in Run `43236`
In `id=55654` (`sol62` `S1 E-HOLD D1 vs C1`), `sol62` regraded `D1 vs C1` from `UNDERDETERMINED` to `STANDS` and quoted `[CR3]`'s words (`"locate out of David's bowels, body, and loins"`) on the same line, `121` characters after `[CR3]`:
`[CR3] answers Matthew 1:20 by distinguishing the child's origin of the Holy Ghost from bodily descent, which the promise rows "locate out of David's bowels, body, and loins".`
In `Shared Library` `LIB[1902]`, `FIT` hardcodes a `{0,60}` character distance cap between `\[(?:CR|DR)[1-4]\]` and the opening quote `["“]`:
```javascript
const FIT=/\[(?:CR|DR)[1-4]\][^"“\n]{0,60}["“][^"”]{6,}["”]|\bANSWER\b[^"“\n]{0,40}["“][^"”]{6,}["”]/;
```
Because `121 > 60`, `FIT.test(to)` returned `false`, marking `sol62`'s valid `STANDS` cure `UNCURED` (`drv_uncured = 1`) and causing `sol62` to be `not_counted`.

#### 2. Exact Target Locations & Surgical Patch
- **Workflow / Node Targets:**
  - Main workflow (`moMxiV4Irg1uRBZN`): `Shared Library` `LIB[1902]` (inside `UND` object at `LIB[1899..1920]`), rebuilt via `/*MAP*/` (`tools/repack_lib.js`) into main `Send Back Record`, `Alt Send Back Record`, `Gate Record`, `Alt Gate Record`, and child (`MqQHRl7mQQ0z8QdT`) `R2 Alt Send Back Record`, `R2 Alt Gate Record`.
- **Exact Replacement (`LIB[1902]`):**
  - **Before (verbatim substring in `LIB[1902]`):**
    ```javascript
    const FIT=/\[(?:CR|DR)[1-4]\][^"“\n]{0,60}["“][^"”]{6,}["”]|\bANSWER\b[^"“\n]{0,40}["“][^"”]{6,}["”]/;
    ```
  - **After:**
    ```javascript
    const FIT=/\[(?:CR|DR)[1-4]\][^"“\n]{0,240}["“][^"”]{6,}["”]|["“][^"”]{6,}["”][^"“\n]{0,60}\[(?:CR|DR)[1-4]\]|\bANSWER\b[^"“\n]{0,160}["“][^"”]{6,}["”]/;
    ```
  *(Note: Widening `[^"“\n]{0,60}` to `[^"“\n]{0,240}` and `[^"“\n]{0,40}` to `[^"“\n]{0,160}`, plus adding the post-quote tag alternative `["“][^"”]{6,}["”][^"“\n]{0,60}\[(?:CR|DR)[1-4]\]`, allows a judge to write up to `240` characters of clause context between `[CR3]`/`[DR3]` and the quote, or to place `[CR3]`/`[DR3]` immediately after the quote, while still requiring an actual `>= 6`-char quote on the same line.)*

#### 3. Expected Impact
On stored-text replay of Run `43236`, `sol62` `S1` (`id=55654`, `121`-char distance) grades **`CURED`**, reducing `sol62`'s `drv_uncured` from `1` to **`0`** and keeping `sol62` seated and counted on the primary panel!

---

### Fix 4C: `sbApply2024` Duplicate `RETRACTED: <pair>` Idempotence & `removed_rules` `UNREAD COUNTED LINE` Filter (`Shared Library` `LIB[1426]` & `LIB[1584]`)

#### 1. Root Cause in Run `43236`
1. **Order-Dependent Duplicate `RETRACTED: <pair>` Failure (`LIB[1426]`):** When two send-back items in the same pass (`S2` `E-COL` and `S19` `E-L2G` on `FORCED: D2 vs C3`; `S4` `E-COL` and `S23` `E-L2G` on `FORCED: D5 vs C4`) target the same `FORCED` line `o`, the first `CHANGE TO: RETRACTED: <pair>` sets `map.set(o, {sid:x.sid, to:'', over:..., rfl:(__fo[1]+' VS '+__fo[2]).toUpperCase()})`. When the second item (`S19` or `S23`) runs, `o = find(x.line)` (`LIB[1413]`) still finds `o` in `lines`, so execution skips `if(!o)` at `LIB[1424-1425]` and reaches `LIB[1426]`. At `LIB[1426]`, `map.has(o)` is `true` and `map.get(o).to` is `''`, so `__fo` fails and execution falls through to `LIB[1434]` (`!SB_FORM.test(to)`), falsely logging `NOT APPLIED: the CHANGE TO line has no line form the engine reads` (`id=55686`, `55688`, `55689`).
2. **False `UNREAD COUNTED LINE x5` Tally in `removed_rules` (`LIB[1584]`):** In `LIB[1584]`, the filter `if(!/counted in drv_uncured/.test(l)||/not counted in drv_uncured/.test(l))continue;` fails to skip `[AUDIT v37: SEND-BACK ITEM ... not counted on this row: the item goes to the E-GATE (pkgVP1), where this seat is asked about it, and an item left uncured there is counted in drv_uncured]`, so `LIB[1588]` falsely adds `UNREAD COUNTED LINE x5` to `sonnet`'s `removed_rules` (`removed_rules_match: false`).

#### 2. Exact Target Locations & Surgical Patch
- **Workflow / Node Targets:**
  - Main workflow (`moMxiV4Irg1uRBZN`): `Shared Library` `LIB[1426]` and `LIB[1584]`, rebuilt via `/*MAP*/` (`tools/repack_lib.js`) into main `Send Back Record`, `Alt Send Back Record`, `Gate Record`, `Alt Gate Record`, `Build Save Body`, `Alternate Merge`, and child (`MqQHRl7mQQ0z8QdT`) `R2 Alt Send Back Record`, `R2 Alt Gate Record`, `Alternate Pass Out`.
- **Exact Replacement 1 (`LIB[1426]`):**
  - **Before (verbatim tail of `LIB[1426]`):**
    ```javascript
    {const __rt=ri5Rt2024(nrm(to),/^RETRACTED\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\s*\.?$/i); /* pkgRI5B */const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i,['FORCED']); /* pkgRI5B */  if(__rt&&__fo&&(__rt[1]+' VS '+__rt[2]).toUpperCase()===(__fo[1]+' VS '+__fo[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:'',over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[]),rfl:(__fo[1]+' VS '+__fo[2]).toUpperCase()});continue;}}
    ```
  - **After:**
    ```javascript
    {const __rt=ri5Rt2024(nrm(to),/^RETRACTED\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\s*\.?$/i); /* pkgRI5B */if(__rt&&map.has(o)&&map.get(o).rfl===(__rt[1]+' VS '+__rt[2]).toUpperCase()){const p=map.get(o);if(p.sid!==x.sid)p.over=(p.over||[]).concat(x.sid);continue;}const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i,['FORCED']); /* pkgRI5B */  if(__rt&&__fo&&(__rt[1]+' VS '+__rt[2]).toUpperCase()===(__fo[1]+' VS '+__fo[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:'',over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[]),rfl:(__fo[1]+' VS '+__fo[2]).toUpperCase()});continue;}}
    ```
- **Exact Replacement 2 (`LIB[1584]`):**
  - **Before (verbatim `LIB[1584]`):**
    ```javascript
    if(!/counted in drv_uncured/.test(l)||/not counted in drv_uncured/.test(l))continue;
    ```
  - **After:**
    ```javascript
    if(!/counted in drv_uncured/.test(l)||/not counted (?:in drv_uncured|on this row)/.test(l))continue;
    ```

#### 3. Expected Impact
Eliminates `S19` (`id=55686`), `S23` (`id=55688`), and `G5` (`id=55689`) false `E-APPLY` `NOT APPLIED` rows when duplicate send-back items retract the same `FORCED` line, and eliminates the false `UNREAD COUNTED LINE x5` tally in `removed_rules` (`removed_rules_match` becomes `true`).

---

### Fix 4D: `pkgRRV` `T3` Curly-Apostrophe Normalization in `Reread Record` (`Shared Library` `LIB[3933]` -- Cross-Referenced with Workstream 4 Item (ii))

#### 1. Root Cause in Run `43236`
In `id=55661` (`sonnet` `E-REREAD` on `S10 E-RES RESULT REASON`), `gpt-6-luna` quoted `“the challenger’s C1 puts the seed of David on Mary with no row,”` with a Unicode right single quote (`\u2019`), whereas `sonnet`'s `x.to` used an ASCII straight apostrophe (`'`). Because `N` in `LIB[3933]` normalized `[\u201c\u201d]` to `"` but did not normalize `[\u2018\u2019]` to `'`, `T.includes(q)` returned `false` and `T3` failed to fire.

#### 2. Exact Target Locations & Surgical Patch
- **Workflow / Node Targets:**
  - Main workflow (`moMxiV4Irg1uRBZN`): `Shared Library` `LIB[3933]`, rebuilt via `/*MAP*/` (`tools/repack_lib.js`) into main `Reread Record`, `Alt Reread Record`, and child (`MqQHRl7mQQ0z8QdT`) `R2 Alt Reread Record`.
  *(Note: Workstream 4 item (ii) specifies this normalization across Main + Child `Reread Record` / `Alt Reread Record` / `R2 Alt Reread Record`.)*
- **Exact Replacement (`LIB[3933]`):**
  - **Before (verbatim substring in `LIB[3933]`):**
    ```javascript
    const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
    ```
  - **After:**
    ```javascript
    const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[\u2018\u2019\u02bc`]/g,"'").replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
    ```

#### 3. Expected Impact
On stored-text replay of Run `43236` (`id=55661`), `T3: NEW DEFECT IN REPLACED TEXT` fires on `sonnet` `S10`, suppressing the `pkgDLU` count and reducing `sonnet`'s `drv_uncured` from `1` to **`0`**.

---

### 5. Stored-Text Replay Proof on Run `43236` & Rulings 382/383 Neutrality Check

#### A. Stored-Text Replay Table on Run `43236` (`ODV1-43236-okyqn8vo`)

| Judge Seat | Live Run `43236` Outcome (`pkgB`) | Replay Outcome with Fixes `4A`--`4D` | Exact Row-Level Mechanism on Replay |
|---|---|---|---|
| **`sonnet`** (Reserve for `qwen4max`) | Removed (`drv_uncured: 1` on `id=55661` `pkgDLU`; `UNREAD COUNTED LINE x5` in `removed_rules`) | **Counted (`drv_uncured: 0`, `0` unread counted lines, `RESULT: UNDERDETERMINED`)** | Fix `4A` prevents `id=55582`/`55661` `E-RES` false disagree; Fix `4D` causes `T3` to suppress `id=55661` even if `E-REREAD` disagrees; Fix `4C` makes `S19`/`S23` `RETRACTED` idempotent and removes `UNREAD COUNTED LINE x5`. |
| **`sol`** (Panel Slot 2) | Counted (`drv_uncured: 0`, `HELD` / `UNDERDETERMINED`) | **Counted (`drv_uncured: 0`, `HELD` / `UNDERDETERMINED`)** | Unchanged (`13/13` send-back/trial rows `CURED`, `0` `E-REREAD`). |
| **`sol62`** (Panel Slot 3) | `not_counted` (`drv_uncured: 1` on `id=55654` `S1 E-HOLD` `pkgUND`) | **Counted (`drv_uncured: 0`, `RESULT: UNDERDETERMINED`)** | Fix `4B` (`{0,240}` distance window in `LIB[1902]`) matches `sol62`'s `[CR3]` quote at `121`-char distance, marking `id=55654` `CURED`; Fix `4A` also prevents `id=55584` `E-RES` send-back. |
| **`chatgpt`** (Alternate) | Counted (`drv_uncured: 0`, `HELD` / `UNDERDETERMINED`) | **Unneeded (or `drv_uncured: 0` if called)** | Because `sonnet`, `sol`, and `sol62` all finish with `drv_uncured = 0`, all 3 active panel seats survive (`3/3` counted panel, all 3 `RESULT: UNDERDETERMINED`). |

#### B. Rulings 382 & 383 Neutrality Check
- **Zero Drift-Guard or Corpus Leakage:** None of Fixes `4A`, `4B`, `4C`, or `4D` mention any drift guard, sight, conclusion, or topic-specific doctrine.
- **100% Bilateral Symmetry:**
  - Fix `4A` (`RULE ONE VERSE` & `RULE E-RES`) applies identically to `RESULT` reasons citing either side's collision breaks or `UNEXHIBITED` premises.
  - Fix `4B` (`LIB[1902]` `FIT` regex) matches `\[(?:CR|DR)[1-4]\]` symmetrically for both `[CR1..4]` and `[DR1..4]`.
  - Fix `4C` (`LIB[1426]` `RETRACTED: D<n> vs C<m>` idempotence and `LIB[1584]` `AUDIT v37` filter) is purely structural.
  - Fix `4D` (`LIB[3933]` curly-apostrophe normalization) is purely lexical normalization on `x.from`, `x.to`, and `v.why`.
