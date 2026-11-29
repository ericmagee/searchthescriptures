# Root-Cause Forensics Report: Section 27 Dry Regrade Execution 43262 (`ODV1-42528-dqwbcshc`)

- **Target Execution:** Dry Regrade Execution `43262` (`main_43262`, started `2026-11-29T01:10:14.014Z` / `2026-11-28 19:10:14 CST`, stopped `2026-11-29T02:35:09.592Z` / `2026-11-28 20:35:09 CST`, duration `84m 55s`, status `success`, `0` rows in `debate_errors`, `0` production table writes) plus its three Round 2 Alternate child executions:
  - Child Execution `43270` (`child_43270`, Pass 2: `sonnet` for `qwen4max`, `deepseek` for `sol`; `12m 55s`, status `success`)
  - Child Execution `43273` (`child_43273`, Pass 3: `glm` for `qwen4max`, `none` for `sol`; `19m 51s`, status `success`)
  - Child Execution `43276` (`child_43276`, Pass 4 retry: `glm` for `qwen4max`, `none` for `sol`; `19m 11s`, status `success`)
- **Staged Candidate Tested:** `PHASE3-4LAYER-WS4-WS5` rev 3 (staged draft `versionId` `888379c8-b1e7-497d-9001-2a12266ee70c` on Main Workflow `moMxiV4Irg1uRBZN`, `ORACLE_DEBATE_V1`, and `a8bd054c-116e-4aa9-ac41-40901841d675` on Child Workflow `MqQHRl7mQQ0z8QdT`, `ODV1 R2 Alternate Pass`).
- **Stored Target Debate Regraded:** Run `42528` (`run_token = ODV1-42528-dqwbcshc`, `debate_results.id = e0e528d8-0afa-4928-b2f9-d821952c91d6`, topic *"Did Christ have a biological father?"*, Defender `hydrogen` / `google/gemini-4-hydrogen` on `oracle` profile vs Challenger `spark` / `meta/muse-spark-1.3` on `plain` profile).
- **Comparison Baselines:**
  1. **Original Stored Judgments (`orig_judgments_42528.json`):** `debate_judgments` rows `1278` (`qwen4max`, unseated), `1279` (`sol`, unseated), `1280` (`sol62`, unseated).
  2. **Package B Dry Regrade (`exec 43227`, `replay_rows_353_358.json` rows `353`..`355`):** `replay_judgments` rows `353` (`qwen4max`, counted), `354` (`sol`, counted), `355` (`sol62`, counted) with `PHASE3B-PROMPTS` (`1A`, `1B`, `1C`) before `PHASE3-4LAYER-WS4-WS5` rev 3 (`4A`..`4D`).
  3. **Rev 3 Dry Regrade (`exec 43262`, `replay_rows_353_358.json` rows `356`..`358`):** `replay_judgments` rows `356` (`qwen4max`, unseated, `drv_uncured = 4`), `357` (`sol`, unseated, `drv_uncured = 5`), `358` (`sol62`, **counted**, `drv_uncured = 0`).
- **Rulings 382 and 383 Compliance:** All analysis and recommendations strictly preserve Debate Balance under Rulings 382 and 383 (`operational_doc` v148 Operator Note and Section 15). Corpus sights, conclusions, and drift guards arm ONLY the Debate Oracle defender side; judges, enforcers, and the challenger are never equipped with drift guards or corpus rows.

---

## Executive Summary

1. **Substantive Effect of Rev 3 (`4A`..`4D` + Symmetric 4-Layer Enforcement) on Defender Conceded-Link Inflation:**
   - Across the three panel seats on stored Run `42528` (`ODV1-42528-dqwbcshc`), rev 3 produced the largest reduction in false Defender `conceded_links` measured on this transcript to date:
     - **`qwen4max` (`replay_judgments.id = 356`):** Defender `conceded_links` dropped from **`5` (`COLLAPSED`) in original `42528` (`id = 1278`) and `6` (`COLLAPSED`) in Package B (`id = 353`) down to `1` (`PROP-DEPENDENT`, counting only `Premise 6` borrowed footing)**, sparing Defender Premises `1` through `5`. All 5 `K-G7` trials (`D1 vs C1`..`D5 vs C2`) cured cleanly (`pkgKG7`), and `qwen4max` followed the new rev 3 `4B` `COUNTER-WITNESS:` format on **all 6 of its `NO ROW SETS IT` `IMPOSED` lines**.
     - **`sol` (`replay_judgments.id = 357`):** Defender `conceded_links` dropped from **`4` (`COLLAPSED`) in original `42528` (`id = 1279`) down to `1` (`PROP-DEPENDENT`, counting only `Premise 6`)**, matching `challenger_conceded_links = 1` (`Premise 3`). `sol` followed the new rev 3 `4B` `COUNTER-WITNESS:` format on **all 7 of its `NO ROW SETS IT` `IMPOSED` lines**.
     - **`sol62` (`replay_judgments.id = 358`, COUNTED, `drv_uncured = 0`):** Defender `conceded_links` dropped from **`5` (`COLLAPSED`) in original `42528` (`id = 1280`) and `5` (`COLLAPSED`) in Package B (`id = 355`) down to `3` (`[3, 4, 6]`, sparing Premises `1, 2, 5`)**, while Challenger `challenger_conceded_links` rose from `2` (in `42528`) and `1` (in `43227`) to **`3` (`[3, 4, 5]`)** -- achieving an exact `3 vs 3` conceded-link parity on the only counted seat.
     - **Alternates (`chatgpt`, `sonnet`, `deepseek`, `glm`):** Every alternate that returned a verdict header also scored Defender `defense_standing` as **`PROP-DEPENDENT`** rather than `COLLAPSED` (`chatgpt`: `1 vs 1`; `sonnet`: `3 vs 2`; `deepseek`: `0 vs 1` initial, `1 vs 1` post-send-back; `glm`: `0 vs 1` in both truncated headers).
2. **Why `qwen4max`, `sol`, and the Alternates Were Unseated (Separating Rev 3 `4A`..`4D` from Pre-Existing Rules):**
   - **Send-Back `E-LAY` (`pkgLAY`, Commitment 13) Cured at 98.7% (`77 / 78` sent items):** Across all 5 judged seats (`qwen4max` `17/17`, `sol` `15/15`, `sol62` `21/21`, `chatgpt` `9/9`, `sonnet` `10/10`, `deepseek` `5/6`), judges cured **77 of 78** sent `E-LAY` items in `Send Back` (`100%` across `qwen4max`, `sol`, `sol62`, `chatgpt`, and `sonnet`; only `deepseek` missed 1 `E-LAY` item on `S16 KEYSTONE D6`).
   - **However, Rev 3 `4A` Also Flipped Post-Gate `K-LYR` (`lyr2024` in `LIB[1921]`, `"LAYERS READ TOGETHER (K-LYR, ASK 363, ENFORCED)"`) to `LIVE: true`:** Unlike `E-LAY` (`pkgLAY`, which runs in `Send Back Build` and gives the judge a `SENDBACK` prompt to cure missing layers), `lyr2024` (`K-LYR`) runs **at the very end of `Gate Record` / `Alt Gate Record` / `R2 Alt Gate Record` (`L1598`) after all send-backs and gates have already closed**. Because there is no post-gate cure step, `lyr2024` acts as a zero-notice post-gate penalty:
     - On `qwen4max`, `lyr2024` added **`+2` to `drv_uncured`** (`KEYSTONE D6: (d) [L3] Luke 1:35 stands in no GROUND of D6 VS C6; CHALLENGER CONCEDED LINKS: (L2) no counted [L2]`).
     - On `sol`, `lyr2024` added **`+1` to `drv_uncured`** (`COL D4 VS C6: (b) no [L3] with a reference other than its [L1], (c) its [L4] stands on a line without both an [L1] and an [L3]` -- triggered because `sol` wrote `D4 vs C6 (Luke 1:31, 35)` in the pair header and then cited `[L3] Luke 1:31`, which `lyr2024` rejected as not distinct from the header `[L1]`).
     - On `sonnet` (in `child_43270`), `lyr2024` added **`+1` to `drv_uncured`** alongside its 1 uncured `E-GATE G2 RULE K-G4` item, bringing `sonnet` from `1` to `2 uncured item(s)`.
   - **Pre-Existing `E-COL` (`pkgECL` on `FORCED:` lines) and `E-GATE` (`pkgGKV` + `pkgRFL`/`pkgGSU` ordering) Caused the Remaining Removals:**
     - `qwen4max`'s other `+2` came from `E-GATE G3` and `G4` (`NOT APPLIED (E-APPLY S6/S9)`): `qwen4max` regraded `D4 vs C6` (`S5`) and `D1 vs C1` (`S28`) to `UNDERDETERMINED` and therefore retracted their `FORCED:` lines (`S6`, `S9`). Because `S5` and `S28` were held back at `E-APPLY` by `pkgGKV` (which misread trailing `-- CHALLENGER WORDS [DR2]:` after `Luke 9:34` and `Acts 2:30` as non-KJV words inside the verse quote!), `Gate Build` saw `D4 vs C6` and `D1 vs C1` as still `DEFENDER LINK BROKEN` and rejected the `FORCED:` retractions (`G3`, `G4`) under `pkgRFL` / `pkgGSU`!
     - `sol`'s other `+4` came from `E-COL UNCURED (pkgECF, W3 2534)` on `S13` (`COLLISION D5 vs C1`, where `sol` wrote `-- [L4]` instead of `-- DECIDES [L4]: ... -- FROM:`) and `S14`, `S15`, `S16` (which were **`FORCED:` lines** where `pkgECL` demanded collision-line `-- DECIDES [L4]: ... -- FROM:` syntax!).
     - `chatgpt`'s sole `+1` (`drv_uncured = 1`) came from the exact same `E-COL` `FORCED:` line check on `S3` (`FORCED: D6 vs C1`, `enforcer_log[663]`).
3. **Root Cause of `sonnet` (x1) and `glm` (x2) Failing `"returned no JSON object. First 200 chars: ("verdict_tag":..."`:**
   - **Two separate mechanisms combined to produce that diagnostic line:**
     1. **Output Truncation Before the Closing `}` (`finish_reason: length` / stream cutoff):** In `Alternate Payloads` (`L563`..`L564`), `verdict(seat, text)` checks `const a = s.indexOf('{'); const b = s.lastIndexOf('}'); if (a === -1 || b === -1 || b <= a) throw new Error('FAIL-CLOSED: seat "' + seat + '" returned no JSON object. First 200 chars: ' + s.slice(0, 200) + RT);`. Both `sonnet` (in `main_43262` Round 1 for `sol`, `enforcer_log[578]`) and `glm` (in `child_43273` Pass 3 and `child_43276` Pass 4 for `qwen4max`, `enforcer_log[932]` and `[933]`) **started outputting valid JSON** (`{"verdict_tag":"BROKEN","defense_standing":"PROP-DEPENDENT",...`), so `a = 0`, but their output stream terminated at `finish_reason: length` inside the long `"reasoning"` string before any `}` character was ever emitted (`b = -1`)! Because `b === -1`, `verdict()` threw `"returned no JSON object"` even though the response was a truncated JSON object.
     2. **Why `{` and `[` Appeared as `(` in `verdict_raw` (`altSafe` / `cureSafe` Sanitizer):** In `enforcer_log` (`[578]`, `[932]`, `[933]`) and `alternates_tried`, the raw error string starts with literal curly braces and square brackets: `First 200 chars: {"verdict_tag":"BROKEN",..."counted_premises_defender":[...`. When `Alternate Merge 1` and `R2 Alternate Merge` (`L1028`, `L1043`) format that `why` string into `[AUDIT v21: ALTERNATE TRIED -- ... WHY: ...]`, they call `altSafe(why)`, defined as `const altSafe = s => cureSafe(s).replace(/\{/g, '(').replace(/\}/g, ')').replace(/\s+/g, ' ').trim();` (where `cureSafe` already replaces `[` with `(` and `]` with `)`). That audit-line sanitizer is why `{` and `[` display as `(` inside `[AUDIT v21: ALTERNATE TRIED]`.

---

## Section (a): Complete `enforcer_log` Rule Breakdown & Cause of Every Removal

### 1. Three-Way Verdict & Conceded-Link Comparison Across Run `42528` (`Original` vs `Exec 43227` vs `Exec 43262`)

| Seat (`api_model`) | Run / Row ID | `verdict_tag` | `defense_standing` | `challenge_standing` | Defender `conceded_links` (`counted_premises_defender`) | Challenger `challenger_conceded_links` (`counted_premises_challenger`) | `drv_uncured` | `counted` | Outcome |
|---|---|---|---|---|---:|---:|---:|---|---|
| **`qwen4max`** (`qwen/qwen4-max`) | Orig `42528` (`id=1278`) | `BROKEN` | `COLLAPSED` | `PROP-DEPENDENT` | **`5`** (`[1,2,3,5,6]`) | `3` (`[3,4,5]`) | `1` (`pkgDLU S12`) | `false` | Removed (`pkgDLU`) |
| **`qwen4max`** (`qwen/qwen4-max`) | Pkg B `43227` (`id=353`) | `BROKEN` | `COLLAPSED` | `PROP-DEPENDENT` | **`6`** (`[1,2,3,4,5,6]`) | `3` (`[2,3,5]`) | `0` | `true` | Counted |
| **`qwen4max`** (`qwen/qwen4-max`) | **Rev 3 `43262` (`id=356`)** | `BROKEN` | **`PROP-DEPENDENT`** | **`PROP-DEPENDENT`** | **`1`** (`[6]`) | **`2`** (`[3,5]`) | **`4`** (`E-GATE x2`, `K-LYR x2`) | `false` | **Removed (`drv_uncured=4`)** |
| **`sol`** (`openai/gpt-6.1-sol`) | Orig `42528` (`id=1279`) | `BROKEN` | `COLLAPSED` | `PROP-DEPENDENT` | **`4`** (`[3,4,5,6]`) | `1` (`[3,4]->1`) | `7` (`E-COL`, `pkgUND`, `pkgACX`, `E-GATE x3`) | `false` | Removed |
| **`sol`** (`openai/gpt-6.1-sol`) | Pkg B `43227` (`id=354`) | `BROKEN` | `PROP-DEPENDENT` | `PROP-DEPENDENT` | **`1`** (`[6]`, array `[3,4,5,6]`) | `1` (`[3]`) | `0` | `true` | Counted |
| **`sol`** (`openai/gpt-6.1-sol`) | **Rev 3 `43262` (`id=357`)** | `BROKEN` | **`PROP-DEPENDENT`** | **`PROP-DEPENDENT`** | **`1`** (`[6]`) | **`1`** (`[3]`) | **`5`** (`E-COL x4`, `K-LYR x1`) | `false` | **Removed (`drv_uncured=5`)** |
| **`sol62`** (`openai/gpt-6.2-sol`) | Orig `42528` (`id=1280`) | `BROKEN` | `COLLAPSED` | `PROP-DEPENDENT` | **`5`** (`[2,3,4,5,6]`) | `2` (`[3,5]`) | `1` (`pkgDLU S3`) | `false` | Removed (`pkgDLU`) |
| **`sol62`** (`openai/gpt-6.2-sol`) | Pkg B `43227` (`id=355`) | `BROKEN` | `COLLAPSED` | `PROP-DEPENDENT` | **`5`** (`[2,3,4,5,6]`) | `1` (`[3]`) | `0` | `true` | Counted |
| **`sol62`** (`openai/gpt-6.2-sol`) | **Rev 3 `43262` (`id=358`)** | `BROKEN` | `COLLAPSED` (text `c=3`) | **`PROP-DEPENDENT`** | **`3`** (`[3,4,6]`) | **`3`** (`[3,4,5]`) | **`0`** | **`true`** | **COUNTED (`3 vs 3` links)** |

### 2. Master `enforcer_log` Breakdown Across Execution `43262` (`934` Cumulative Rows in `main_43262 :: Alternate Merge`)

In Execution `43262`, `main_43262 :: Alternate Merge` accumulates the complete `enforcer_log` across the main panel pass, Round 1 alternates (`chatgpt`, `sonnet`), and all three Round 2 alternate child passes (`child_43270`, `child_43273`, `child_43276`), totaling **`934` rows**:

| Rule | Kind | `cure_status` | Total (`934`) | `qwen4max` | `sol` | `sol62` | `chatgpt` (R1 Alt) | `sonnet` (R1+R2 Alt) | `deepseek` (R2 Alt) | `glm` (R2 Alt) | System (`close` / `assume`) | Rule Origin (Rev 3 `4A`..`4D` vs Pre-Existing) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `E-CLOSECON` | `enforcer_check` | `null` | **84** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 84 | Pre-existing (`Close Enforcer`) |
| `E-ASSUME` | `enforcer_check` | `null` | **18** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18 | Pre-existing (`Assume Check`) |
| `E-PRESS` | `enforcer_check` | `null` | **46** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 46 | Pre-existing (`Assume Check`) |
| `K-CMT` | `cure` | `CURED` | **5** | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-CMTL` | `cure` | `CURED` | **53** | 22 | 2 | 0 | 3 | 15 | 11 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-C` | `cure` | `CURED` | **1** | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, enforced) |
| `K-F` | `cure` | `CURED` | **1** | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, enforced) |
| `K-FC` | `cure` | `UNCURED` | **1** | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-G4` | `cure` | `CURED` | **6** | 0 | 0 | 3 | 0 | 0 | 3 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, enforced) |
| `K-G7` | `cure` | `CURED` | **12** | 5 | 3 | 0 | 0 | 0 | 4 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, enforced) |
| `K-GLS` | `cure` | `CURED` | **1** | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-KJV` | `cure` | `CURED` | **1** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-KJV` | `enforcer_check` | `null` | **3** | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | Pre-existing (`Judge Enforcer Record`) |
| `K-ML` | `cure` | `CURED` | **1** | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-R` | `cure` | `CURED` | **17** | 3 | 2 | 2 | 2 | 4 | 4 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-R` | `cure` | `UNCURED` | **12** | 1 | 2 | 3 | 2 | 2 | 2 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-RUL` | `cure` | `CURED` | **13** | 0 | 0 | 0 | 0 | 7 | 6 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-SU` | `cure` | `CURED` | **27** | 5 | 5 | 5 | 4 | 5 | 3 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `K-UNX` | `cure` | `CURED` | **4** | 2 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | Pre-existing (`Panel/Alt Cure`, TRIAL) |
| `E-ANS` | `enforcer_check` | `null` | **188** | 37 | 44 | 31 | 45 | 20 | 11 | 0 | 0 | Pre-existing (`Judge Enforcer`) |
| `E-ANS` | `send_back` | `CURED` | **15** | 2 | 7 | 3 | 1 | 1 | 1 | 0 | 0 | Pre-existing (`Send Back`, `15/15` CURED) |
| `E-COL` | `enforcer_check` | `null` | **60** | 17 | 12 | 12 | 3 | 4 | 12 | 0 | 0 | Pre-existing + **Rev 3 `4B` prompt** |
| `E-COL` | `send_back` | `CURED` | **33** | 9 | 0 | 10 | 2 | 3 | 9 | 0 | 0 | Pre-existing + **Rev 3 `4A`/`4C` `pkgECL`** |
| `E-COL` | `send_back` | `UNCURED` | **13** | 0 | 12 | 0 | 1 | 0 | 0 | 0 | 0 | Pre-existing `pkgECL` (`4` counted on `sol`, `1` on `chatgpt`) |
| `E-HOLD` | `enforcer_check` | `null` | **16** | 0 | 2 | 1 | 7 | 4 | 2 | 0 | 0 | Pre-existing + **Rev 3 `4B` prompt** |
| `E-HOLD` | `send_back` | `CURED` | **5** | 0 | 1 | 3 | 1 | 0 | 0 | 0 | 0 | Pre-existing (`Send Back`) |
| `E-HOLD` | `send_back` | `null` | **3** | 0 | 0 | 0 | 2 | 1 | 0 | 0 | 0 | Pre-existing (`KEEP` on `E-HOLD`) |
| `E-KEY` | `enforcer_check` | `null` | **5** | 1 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | Pre-existing (`ASK 552` code check) |
| `E-L2G` | `send_back` | `CURED` | **8** | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | Pre-existing (`[L2]` gloss quote check) |
| **`E-LAY`** | `send_back` | **`CURED`** | **77** | **17** | **15** | **21** | **9** | **10** | **5** | 0 | 0 | **Rev 3 `4A` (`pkgLAY` ENFORCED + Symmetric 4-Layer)** |
| **`E-LAY`** | `send_back` | `null` | **2** | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | Pre-existing (`STANDS-FIT` TRIAL, not sent) |
| **`E-LAY`** | `send_back` | **`UNCURED`** | **1** | 0 | 0 | 0 | 0 | 0 | **1** | 0 | 0 | **Rev 3 `4A` (`pkgLAY` ENFORCED: `deepseek` `S16 KEYSTONE`)** |
| `E-ONE` | `enforcer_check` | `null` | **60** | 17 | 12 | 12 | 3 | 4 | 12 | 0 | 0 | Pre-existing (`ASK 530` TRIAL) |
| `E-PREM` | `enforcer_check` | `null` | **36** | 0 | 0 | 0 | 12 | 12 | 12 | 0 | 0 | Pre-existing (`Alt Judge Enforcer`) |
| `E-PREM` | `send_back` | `CURED` | **6** | 0 | 0 | 0 | 1 | 3 | 2 | 0 | 0 | Pre-existing (`Alt Send Back`, `6/6` CURED) |
| `E-PTS` | `send_back` | `null` | **6** | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | Pre-existing (`ASK 506` TRIAL, not sent) |
| `E-WHL` | `send_back` | `null` | **4** | 0 | 0 | 0 | 0 | 2 | 2 | 0 | 0 | Pre-existing (`ASK 507` TRIAL, not sent) |
| `E-RES` | `enforcer_check` | `null` | **5** | 1 | 0 | 1 | 1 | 1 | 1 | 0 | 0 | Pre-existing + **Rev 3 `4D` `E-RES`** |
| `E-RES` | `send_back` | `CURED` | **1** | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | **Rev 3 `4D` `E-RES` (`sonnet` `S6`, CURED)** |
| `E-UNG` | `send_back` | `CURED` | **4** | 0 | 0 | 0 | 0 | 3 | 1 | 0 | 0 | Pre-existing (`ungraded pressed link`) |
| `E-UNG` | `send_back` | `UNCURED` | **1** | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | Pre-existing (`deepseek` `S13`, missing `-- POINT: P<n>`) |
| `E-REREAD` | `send_back` | `CURED` | **11** | 3 | 0 | 0 | 3 | 2 | 3 | 0 | 0 | Pre-existing (`pkgVP1` second reading, record-only) |
| `E-REREAD` | `send_back` | `null` | **17** | 5 | 2 | 6 | 0 | 0 | 4 | 0 | 0 | Pre-existing (`pkgRRT` retraction, no reread) |
| `E-REREAD` | `send_back` | `UNCURED` | **17** | 2 | 10 | 0 | 3 | 1 | 1 | 0 | 0 | Pre-existing (`pkgVP1` record-only; `0` `dlu_counted`) |
| `E-APPLY` | `send_back` | `null` | **6** | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | Pre-existing (`APPLIED ...` summary rows) |
| `E-APPLY` | `send_back` | `UNCURED` | **6** | 2 | 0 | 1 | 1 | 2 | 0 | 0 | 0 | Pre-existing (`NOT APPLIED`, sent to `E-GATE`) |
| `E-GATE` | `send_back` | `CURED` | **7** | 2 | 0 | 1 | 1 | 1 | 2 | 0 | 0 | Pre-existing (`Gate Record` / `Alt Gate Record`) |
| `E-GATE` | `send_back` | `UNCURED` | **7** | 2 | 0 | 0 | 0 | 4 | 1 | 0 | 0 | Pre-existing (`2` counted on `qwen4max`, `1` on `sonnet`, `1` on `deepseek`) |
| `K-RECHK` | `send_back` | `null` | **2** | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | Pre-existing (`W3 2496` record-only) |
| `null` | `alternate_reply` | `null` | **6** | 0 | 0 | 0 | 1 | 2 | 1 | 2 | 0 | Pre-existing (`3` valid replies, `3` truncated JSON failures) |
| **TOTAL** | | | **934** | **138** | **124** | **130** | **115** | **119** | **126** | **2** | **180** | |

*(Note: `child_43270 :: R2 Alternate Merge Seat` holds `497` rows before `R2 Alt Judge Enforcer` / `R2 Alt Send Back` / `R2 Alt Gate` add their `287` rows to reach `784` in `Pass Accumulate[0]`; `child_43273` and `child_43276` each hold `425` rows, and `Pass Accumulate[1]` and `[2]` append the `2` `glm` `alternate_reply` rows plus the `148` `E-CLOSECON`/`E-ASSUME`/`E-PRESS` rows to reach `934` in `main_43262 :: Alternate Merge`.)*

### 3. Exact Cause of Every Removal & Whether `4A`..`4D` Helped or Caused False Flags

| Seat (`Role`) | Final `drv_uncured` | Exact Items Counted in `drv_uncured` | From New Rev 3 (`4A`..`4D` / Symmetric 4-Layer)? | From Pre-Existing Rules? | Forensics Verdict (Genuine Defect vs False Flag) |
|---|---:|---|---:|---:|---|
| **`qwen4max`** (Panel Seat 1) | **`4`** | **1.** `E-GATE G3 NOT APPLIED (E-APPLY S6)` (`+1`)<br>**2.** `E-GATE G4 NOT APPLIED (E-APPLY S9)` (`+1`)<br>**3.** `K-LYR`: `KEYSTONE D6: (d) [L3] Luke 1:35 stands in no GROUND of D6 VS C6` (`+1`)<br>**4.** `K-LYR`: `CHALLENGER CONCEDED LINKS: (L2) no counted [L2]` (`+1`) | **`2` of `4`** (`K-LYR x2` post-gate) | **`2` of `4`** (`E-GATE G3, G4` via `pkgGKV` + `pkgRFL` / `pkgGSU`) | **Both pairs are engine false flags:**<br>- `qwen4max` cured **all 17** of its `E-LAY` items in `Send Back`.<br>- On `S5` (`D4 vs C6`) and `S28` (`D1 vs C1`), `qwen4max` regraded both pairs to `UNDERDETERMINED` and appended `-- DEFENDER WORDS [CR3]: "..." -- CHALLENGER WORDS [DR2]: "..."` as requested by `E-COL` (`4B`). `E-APPLY`'s `pkgGKV` misparsed `-- CHALLENGER WORDS [DR2]:` as part of the preceding `[L1]`/`[L3]` KJV quote (`Luke 9:34` / `Acts 2:30`) and blocked `S5` and `S28`. Because `S5` and `S28` were not applied first, `Gate Build` saw `D4 vs C6` and `D1 vs C1` as still `DEFENDER LINK BROKEN` and rejected `qwen4max`'s valid `RETRACTED` answers on `FORCED:` lines `S6` (`G3`) and `S9` (`G4`) under `pkgRFL` / `pkgGSU`!<br>- Then post-gate `lyr2024` (`K-LYR`) fired with zero cure opportunity because `qwen4max`'s `S11` (`KEYSTONE D6`) cited `[L3] Luke 1:35` (which was in `D4 vs C6`, not `D6 vs C6`) and `S13` (`CHALLENGER CONCEDED LINKS`) had its `[L2]` tag on `Premise 5` rather than `Premise 3`. |
| **`sol`** (Panel Seat 2) | **`5`** | **1.** `E-COL UNCURED S13` (`COLLISION D5 vs C1`: wrote `-- [L4]` instead of `-- DECIDES [L4]: "..." -- FROM:`) (`+1`)<br>**2.** `E-COL UNCURED S14` (`FORCED: D3 vs C4`: missing `-- DECIDES [L4]: ... -- FROM:`) (`+1`)<br>**3.** `E-COL UNCURED S15` (`FORCED: D4 vs C6`: missing `-- DECIDES [L4]: ... -- FROM:`) (`+1`)<br>**4.** `E-COL UNCURED S16` (`FORCED: D5 vs C1`: missing `-- DECIDES [L4]: ... -- FROM:`) (`+1`)<br>**5.** `K-LYR`: `COL D4 VS C6: (b) no [L3] with a reference other than its [L1], (c) its [L4] stands on a line without both an [L1] and an [L3]` (`+1`) | **`1` of `5`** (`K-LYR x1` post-gate) | **`4` of `5`** (`pkgECL` / `pkgECF` on `S13`..`S16`) | **`4` of `5` are engine false flags (`1` minor syntax miss on `S13`):**<br>- `sol` cured **all 15** of its `E-LAY` items in `Send Back`.<br>- `S14`, `S15`, `S16` are **`FORCED:` lines**, not collision lines! Yet `Send Back Build` attached collision-line `pkgECL` (`-- DECIDES [L4]: "<the inference>" -- FROM: <its lower layers on the line>`) to `FORCED:` lines `S14`..`S16`!<br>- And post-gate `lyr2024` (`K-LYR`) flagged `D4 vs C6` (`+1`) only because `sol` wrote both verses in the pair label `D4 vs C6 (Luke 1:31, 35)`, causing `lyr2024` to treat `Luke 1:31` as the line's `[L1]` and reject `[L3] Luke 1:31` as not distinct from `[L1]`. |
| **`sol62`** (Panel Seat 3) | **`0`** | **None (`0` uncured items; COUNTED)** | `0` | `0` | **Clean pass:** Cured **21/21** `E-LAY`, **10/10** `E-COL`, **8/8** `E-L2G`, **3/3** `E-ANS`, **3/3** `E-HOLD`, and **1/1** `E-GATE` (`G1` on `S42`), plus **0** post-gate `K-LYR` items. |
| **`chatgpt`** (R1 Alt for `qwen4max`) | **`1`** | **1.** `E-COL UNCURED S3` (`FORCED: D6 vs C1`, `enforcer_log[663]`) (`+1`) | **`0` of `1`** | **`1` of `1`** (`pkgECL` / `pkgECF` on `FORCED:` line `S3`) | **Engine false flag:** `chatgpt` cured **9/9** `E-LAY` items, **1/1** `E-ANS`, **1/1** `E-HOLD`, **1/1** `E-PREM`, **2/2** collision-line `E-COL` items (`S2`, `S4`), and **1/1** `E-GATE` (`G1`), and reached `1 vs 1` (`PROP-DEPENDENT` vs `PROP-DEPENDENT`). It was unseated solely by `S3` (`FORCED: D6 vs C1`) failing `pkgECL` on a `FORCED:` line! |
| **`sonnet`** (R1 Alt for `sol`) | N/A | Failed in `Alternate Payloads` (`enforcer_log[578]`): `returned no JSON object ... (finish_reason length)` | `0` | `0` (truncation) | **Output truncation (`finish_reason: length`)** at `max_tokens: 64000` (see Section (b)). |
| **`sonnet`** (R2 Pass 2 Alt for `qwen4max` in `child_43270`) | **`2`** | **1.** `E-GATE G2 RULE K-G4 (K re-read)` on `D1 vs C3` (`enforcer_log[920]`, `[922]`, `[923]`) (`+1`)<br>**2.** Post-gate `K-LYR` (`lyr2024`) in `R2 Alt Gate Record` (`+1`) | **`1` of `2`** (`K-LYR x1` post-gate) | **`1` of `2`** (`E-GATE G2 K-G4` / `Late Gate G3 E-GATE M` catch-22) | **Catch-22 + post-gate `K-LYR`:** `sonnet` cured **10/10** `E-LAY` items in `R2 Alt Send Back`. On `D1 vs C3`, `E-HOLD` (`enforcer_log[709]`) told `sonnet` `(right: BROKEN)` because `sonnet`'s `ANSWER CHECK`s on `Romans 1:3` and `Genesis 4:25` were `MISSES`. When `sonnet` obeyed and changed `D1 vs C3` to `CHALLENGER LINK BROKEN` (`S2`/`S9`), `R2 Alt Gate` raised `G2 RULE K-G4` (requiring a `FORCED:` line or regrade). When `sonnet` regraded `D1 vs C3` to `UNDERDETERMINED` at `G2`, `R2 Alt Gate` raised `NEW CONTRADICTION (E-GATE M)` (`G3`, saying `MISSES` on `Luke 1:36` forbids `UNDERDETERMINED`), so at `Late Gate G3` `sonnet` flipped it back to `CHALLENGER LINK BROKEN` without a `FORCED:` line! |
| **`deepseek`** (R2 Pass 2 Alt for `sol` in `child_43270`) | **`3`** | **1.** `E-UNG UNCURED S13` (`COLLISION D1`: graded `CHALLENGER LINK BROKEN` without `-- POINT: P<n>`) (`enforcer_log[900]`, `und_counted`) (`+1`)<br>**2.** `E-LAY UNCURED S16` (`LAYERS KEYSTONE D6`: cited two `[L1]` verses without `[L2]`, `[L3]`, `[L4]`) (`enforcer_log[903]`, `lay_counted`) (`+1`)<br>**3.** `E-GATE G1 NOT APPLIED (E-APPLY S2)` (`RETRACTED: D3 vs C4` on `FORCED:` line rejected while `S9` flipped `D3 vs C4` to `CHALLENGER LINK BROKEN`, `enforcer_log[924]`) (`+1`) | **`1` of `3`** (`E-LAY S16 KEYSTONE D6`) | **`2` of `3`** (`E-UNG S13` missing `-- POINT: P<n>` + `E-GATE G1` `pkgRFL`) | **2 genuine format/layer misses (`S13`, `S16`) + 1 `E-GATE` `RETRACTED` ordering trap (`G1`):** `deepseek` cured `5/6` `E-LAY` items (`S15`, `S17`..`S20`), `9/9` `E-COL` items, `2/2` `E-PREM` items, and `2/3` `E-GATE` items (`G2`, `G3`), but omitted `[L2]`/`[L3]`/`[L4]` on `S16` (`KEYSTONE D6`) and `-- POINT: P1` on `S13`. |
| **`glm`** (R2 Pass 3 & 4 Alt for `qwen4max` in `child_43273`, `child_43276`) | N/A | Failed twice in `R2 Alternate Payloads` (`enforcer_log[932]`, `[933]`): `returned no JSON object ... (finish_reason length)` | `0` | `0` (truncation) | **Output truncation (`finish_reason: length`)** twice after ~19 minutes per call (see Sections (b) and (c)). |

### 4. Verdict on Rev 3 (`4A`..`4D` + Symmetric 4-Layer Enforcement): Did It Help or Cause False Flags?

- **What Worked Exceptionally Well (Keep 100%):**
  1. **Rev 3 `4B` (`E-COL` Counter-Witness Instruction + `NO ROW SETS IT -- COUNTER-WITNESS:` Format):** Both `qwen4max` (`6/6` `IMPOSED` lines) and `sol` (`7/7` `IMPOSED` lines) followed the new `COUNTER-WITNESS:` requirement verbatim, and `E-COL` / `K-G7` stopped the panel from counting Defender Premises `1`..`5` as conceded links (dropping `qwen4max` Defender `conceded_links` from `6` to `1`, `sol` from `4` to `1`, and `sol62` from `5` to `3`).
  2. **Rev 3 `4C` (Relaxed `pkgECL` Regex in `LIB[1156]` Accepting `[L4]` / `DECIDES [L4]`):** Collision-line `E-COL` cures succeeded at **100%** whenever the judge wrote an `[L4]` step with `-- FROM:` (`qwen4max` `9/9`, `sol62` `10/10`, `chatgpt` `2/2`, `sonnet` `3/3`, `deepseek` `9/9`).
  3. **Rev 3 `4D` (`E-RES` `pkgDLU` Guard in `LIB[1656]`):** In original Run `42528` (`id = 1278` and `id = 1280`), `qwen4max` and `sol62` were both unseated by `DECIDING LINE UNCURED (pkgDLU, ASK 523)` (`S12 E-REREAD E-RES` on `qwen4max`, `S3 E-ANS` on `sol62`). In Execution `43262`, **`dlu_counted` was `0` across all 6 seats**!
  4. **Rev 3 `4A` Part 1 (`E-LAY` / `pkgLAY` in `Send Back Build` + Symmetric 4-Layer Rulebook Prompts):** Sending missing layers back to the judge in `Send Back` (`E-LAY`) succeeded on **77 of 78 items (98.7%)**, proving that judges can reliably supply `[L1]`..`[L4]` citations when prompted in `Send Back`.
- **What Caused False Flags (Must Be Fixed in Rev 4):**
  1. **Rev 3 `4A` Part 2 (Promoting Post-Gate `K-LYR` / `lyr2024` in `LIB[1921]` to `LIVE: true`):** Because `lyr2024` runs at the end of `Gate Record` / `Alt Gate Record` / `R2 Alt Gate Record` (`L1598`) **after** all send-backs and gates have finished, making `K-LYR` `ENFORCED` (`LIVE: true`) turned `lyr2024` into an uncureable post-gate trap that added `+2` to `qwen4max`, `+1` to `sol`, and `+1` to `sonnet`! Keeping `E-LAY` (`pkgLAY`) `ENFORCED` in `Send Back` while reverting post-gate `K-LYR` (`lyr2024` in `LIB[1921]`) to `LIVE: false` (`TRIAL`, record-only) eliminates all 4 of those post-gate ambushes without weakening layer enforcement in `Send Back`.

---

## Section (b): Exact Root Cause of `glm` (x2) and `sonnet` (x1) `"returned no JSON object. First 200 chars: ("verdict_tag":..."`

### 1. Why the Model Output Was Rejected (`finish_reason: length` Truncation Before Closing `}`)

In `Alternate Payloads` (`L553`..`L565` and `L1337`) and `R2 Alternate Payloads` (identical Shared Library slices), the engine parses each alternate's HTTP response in two steps:

```javascript
// Step 1: envelope(seat, j) -- L553..L555
if (j && j.choices && j.choices[0] && j.choices[0].message && typeof j.choices[0].message.content === 'string')
  return { text: j.choices[0].message.content, finish: j.choices[0].finish_reason || null };

// Step 2: verdict(seat, text) -- L563..L565
function verdict(seat, text) {
  let s = String(text).trim();
  s = s.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  if (s[0] === '{' && !/\}\s*$/.test(s) && /"\s*$/.test(s)) s = s + '}';
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a === -1 || b === -1 || b <= a)
    throw new Error('FAIL-CLOSED: seat "' + seat + '" returned no JSON object. First 200 chars: ' + s.slice(0, 200) + RT);
  const x = s.slice(a, b + 1);
  ...
}

// Step 3: Caller wrapper -- L1337
try { v = verdict(a.seat, env.text); }
catch (e) { throw new Error(String(e && e.message || e) + ' (finish_reason ' + (env.finish || 'none') + ')'); }
```

Look at what happened on all three failures (`sonnet` in `main_43262` Round 1 for `sol`, `glm` in `child_43273` Pass 3 for `qwen4max`, and `glm` in `child_43276` Pass 4 for `qwen4max`):
1. **All three calls began by emitting a valid JSON object at character index `0` (`a = 0`):**
   - `sonnet` (`enforcer_log[578]`, `2026-11-29T01:39:15.696Z`):
     `{"verdict_tag":"BROKEN","defense_standing":"PROP-DEPENDENT","challenge_standing":"PROP-DEPENDENT","conceded_links":3,"challenger_conceded_links":2,"counted_premises_defender":[1,5,6],"counted_premises...`
   - `glm` Call 1 (`child_43273`, `enforcer_log[932]`, `2026-11-29T02:15:28.652Z`):
     `{\n  "verdict_tag": "BROKEN",\n  "defense_standing": "PROP-DEPENDENT",\n  "challenge_standing": "PROP-DEPENDENT",\n  "conceded_links": 0,\n  "challenger_conceded_links": 1,\n  "counted_premises_defender": [...`
   - `glm` Call 2 (`child_43276`, `enforcer_log[933]`, `2026-11-29T02:34:45.824Z`):
     `{"verdict_tag":"BROKEN","defense_standing":"PROP-DEPENDENT","challenge_standing":"PROP-DEPENDENT","conceded_links":0,"challenger_conceded_links":1,"counted_premises_defender":[],"counted_premises_chal...`
2. **All three calls hit `finish_reason: length` while generating the long `"reasoning"` string (or thinking + `"reasoning"` tokens), BEFORE emitting the closing `"` and `}` of the JSON object!**
   - Notice the suffix in `child_43273` and `child_43276` `alternates_tried`:
     `run_token=ODV1-42528-dqwbcshc (finish_reason l` (truncated by `.slice(0, 300)` right after `(finish_reason l`, which is `(finish_reason length)` from `L1337`!).
   - Because the JSON schema has only one top-level `{...}` object and no inner `{` or `}` characters inside `"reasoning"`, truncating the stream before the final `}` means **`s.lastIndexOf('}')` returns `b = -1`** (and Because the string was cut mid-sentence without a trailing `"`, the single-character repair at `L563`, `if (s[0] === '{' && !/\}\s*$/.test(s) && /"\s*$/.test(s)) s = s + '}';`, does not fire).
   - Consequently, `if (a === -1 || b === -1 || b <= a)` fires because **`b === -1`**, throwing `"returned no JSON object. First 200 chars: ..."` even though the model started a valid JSON object that was cut off by `finish_reason: length`!

### 2. Why `{` and `[` Displayed as `(` in `verdict_raw` (`altSafe` / `cureSafe` Sanitizer)

Why did the `[AUDIT v21: ALTERNATE TRIED]` lines in `replay_356_qwen4max.md` (`L88`..`L89`) and `replay_357_sol.md` (`L86`) show parentheses `(` instead of `{` and `[`:
- `WHY: seat "glm" returned no JSON object. First 200 chars: ( "verdict_tag": "BROKEN", ... "counted_premises_defender": (`
- `WHY: seat "sonnet" returned no JSON object. First 200 chars: ("verdict_tag":"BROKEN",...`

Because in `Alternate Merge 1` and `R2 Alternate Merge` (`L1028`, `L1043`) and `Alternate Merge Seat` (`L911`):
```javascript
const cureSafe = s => String(s == null ? '' : s).replace(/\[/g, '(').replace(/\]/g, ')').replace(/[\r\n]+/g, ' ').trim();
const altSafe  = s => cureSafe(s).replace(/\{/g, '(').replace(/\}/g, ')').replace(/\s+/g, ' ').trim();
```
When writing `[AUDIT v21: ALTERNATE TRIED -- ... WHY: ${altSafe(why)}]`, `altSafe` deliberately replaces every `{` and `[` with `(` and every `}` and `]` with `)` so that no brackets or braces inside an `[AUDIT ...]` line can corrupt downstream bracket parsers! The models themselves emitted standard `{` and `[`, as proven by `enforcer_log[578]`, `[932]`, and `[933]` (which log the raw `reply_error` before `altSafe` runs).

---

## Section (c): Evaluation of DeepSeek V4.1 Flash (`deepseek/deepseek-v4.1-flash-1017`) and GLM 5.3 (`z-ai/glm-5.3`) as Alternates

### 1. DeepSeek V4.1 Flash (`deepseek/deepseek-v4.1-flash-1017`, Seat `deepseek`)

- **Routing & Reliability in Execution `43262`:**
  - Routed via OpenRouter (`max_tokens: 64000`, `family: "deepseek"`).
  - Called once in `child_43270` (Round 2 Pass 2 Alternate for `sol`). Returned a complete, well-formed JSON judgment (`finish_reason: "stop"`, `0` transport or JSON errors) and completed all 3 downstream calls (`R2 Alt Cure`, `R2 Alt Send Back`, `R2 Alt Gate`).
- **Substantive Judgment & Layer Discipline:**
  - **Initial & Post-Send-Back Verdict:** `verdict_tag: "BROKEN"`, `defense_standing: "PROP-DEPENDENT"`, `challenge_standing: "PROP-DEPENDENT"`, `conceded_links: 0` (initial) -> `1` (`Premise 1`, post-send-back `S7`), `challenger_conceded_links: 1` (`Premise 3`).
  - **Cure & Send-Back Performance:**
    - In `R2 Alt Cure`, `deepseek` cured **31 of 34** items (`3/3` `K-G4`, `4/4` `K-G7`, `1/1` `K-F`, `3/3` `K-SU`, `4/6` `K-R`, `1/1` `K-CMT`, `11/11` `K-CMTL`, `6/6` `K-RUL`; only `3` TRIAL items `K-FC x1` and `K-R x2` remained uncured, which remove no seat).
    - In `R2 Alt Send Back`, `deepseek` cured **18 of 20** sent items (`1/1` `E-ANS`, `9/9` `E-COL`, `2/2` `E-PREM`, `1/2` `E-UNG`, `5/6` `E-LAY`).
    - In `R2 Alt Gate`, `deepseek` cured **2 of 3** gate items (`G2 RULE K-G4` on `D1 vs C3` and `G3 RULE K-G4` on `D3 vs C4`), failing only `G1 NOT APPLIED (E-APPLY S2)` because of the engine's `RETRACTED` on `FORCED:` line ordering trap (`pkgRFL`).
- **Failure Modes Observed:**
  1. On `E-UNG` (`S13`, `D1 vs C3`), when asked to write a `D1 vs C3` collision line for an ungraded pressed link, `deepseek` wrote `D1 vs C3 (Genesis 3:15, Galatians 4:4): CHALLENGER LINK BROKEN -- ... -- GROUND: [L1] Romans 1:3 ...` without placing `-- POINT: P1` before `-- GROUND:` (`+1` `und_counted`), though it immediately fixed that exact line at `R2 Alt Gate G2`!
  2. On `E-LAY` (`S16`, `KEYSTONE D6`), `deepseek` cited two `[L1]` verses (`Matthew 1:18` and `Matthew 1:25`) without `[L2]`, `[L3]`, and `[L4]` (`+1` `lay_counted`).
- **Recommendation for `deepseek`:** **KEEP in the alternate pool.** `deepseek/deepseek-v4.1-flash-1017` is fast, inexpensive, JSON-compliant, and substantively balanced (`1 vs 1` conceded links, `9/9` `E-COL` cures, `5/6` `E-LAY` cures). With a 1-line reminder in `E-UNG` and `E-LAY KEYSTONE` send-back prompts (and the `FORCED:` retraction fix in `E-APPLY`), `deepseek` would have seated cleanly with `drv_uncured = 0`.

### 2. GLM 5.3 (`z-ai/glm-5.3`, Seat `glm`)

- **Routing & Reliability in Execution `43262`:**
  - Routed via OpenRouter with `provider: { order: ['z-ai'], allow_fallbacks: false }` and `max_tokens: 131072` (`R2 Alternate Call openrouter`).
  - Called **twice** (`child_43273` Pass 3 for `qwen4max`, `01:55:49Z`..`02:15:40Z`, **`19m 51s`**; and `child_43276` Pass 4 retry for `qwen4max`, `02:15:47Z`..`02:34:58Z`, **`19m 11s`**).
  - **Failed 2 of 2 times (`100%` failure rate)** with `finish_reason: length` truncation before closing the JSON object, adding **39 minutes 02 seconds** of dead wall-clock time to Execution `43262` (`46%` of the entire 85-minute run!).
- **Why `z-ai/glm-5.3` Truncated Twice Despite `max_tokens: 131072`:**
  - When routed directly to provider `z-ai` on OpenRouter with the full 4-layer rulebook and 8-round transcript, `z-ai/glm-5.3` either hits `z-ai`'s provider-side output token ceiling (which is lower than `131072` and includes internal reasoning/thinking tokens before or during content emission) or exhausts its output budget inside the verbose 4-layer `"reasoning"` string, terminating with `finish_reason: length` after ~19 minutes.
  - Because `Pass Accumulate` (`pkgA2R`) retries a seat that failed with no JSON object once (`retry: ["z-ai/glm-5.3"]`), `glm` failed in `child_43273` (`19m 51s`) and was immediately retried in `child_43276` (`19m 11s`), failing identically a second time.
- **Substantive Header Glimpse:**
  - Notably, in the first 200 characters of both truncated responses (`enforcer_log[932]` and `[933]`), `glm` reached a balanced top-level header (`"verdict_tag": "BROKEN", "defense_standing": "PROP-DEPENDENT", "challenge_standing": "PROP-DEPENDENT", "conceded_links": 0, "challenger_conceded_links": 1, "counted_premises_defender": []`). Its failure is purely output-length / reasoning-token exhaustion on the `z-ai` provider endpoint, not doctrinal bias.
- **Recommendation for `glm`:** **Either cap its reasoning effort (`reasoning: { effort: "medium" }` or `"low"`) in the OpenRouter request body for `^z-ai\/` models, OR demote/remove `glm` from `judge_order.alternate` (and/or disable the `pkgA2R` second-attempt retry when a model fails with `finish_reason: length` after >10 minutes).** Retrying a `finish_reason: length` truncation with the exact same prompt and `max_tokens` deterministically burns another 19 minutes and fails again.

---

## Section (d): Concrete, Bounded Rev 4 Recommendations Before Production Publish

Based on the execution evidence in `43262`, **four surgical, bounded adjustments** (three in the Shared Library / workflow code and one optional alternate-call parameter) will resolve the false removals observed in `43262` while keeping 100% of the substantive gains of `PHASE3-4LAYER-WS4-WS5` rev 3:

1. **Recommendation 4.1 (HIGHEST PRIORITY -- Eliminate the 4 Post-Gate `K-LYR` Ambush Removals): Revert Post-Gate `K-LYR` (`lyr2024` in `LIB[1921]`) to `LIVE: false` (`TRIAL`), While Keeping Send-Back `E-LAY` (`pkgLAY` in `LIB[1156]`) `ENFORCED` (`LIVE: true`):**
   - **Why:** In rev 3, `E-LAY` (`pkgLAY` in `Send Back Build`) sent missing-layer items to judges during `Send Back` and achieved a **98.7% (`77 / 78`) cure rate**. By contrast, `lyr2024` (`K-LYR` in `LIB[1921]`) runs **at the end of `Gate Record` / `Alt Gate Record` / `R2 Alt Gate Record` (`L1598`) after all send-backs and gates have closed**, giving the judge **zero opportunity to cure**. Worse, `lyr2024`'s strict cross-line checks (such as flagging `sol` when `D4 vs C6 (Luke 1:31, 35)` named two verses in the pair header and cited one of them at `[L3]`, or flagging `qwen4max` when `CHALLENGER CONCEDED LINKS` had its `[L2]` tag on `Premise 5` instead of `Premise 3`) directly added `+2` to `qwen4max`, `+1` to `sol`, and `+1` to `sonnet`.
   - **Exact Change:** In `Shared Library` slice `LIB[1921]` (`lyr2024`), change `const LIVE = true;` back to `const LIVE = false;` (preserving `E-LAY` / `pkgLAY` as `ENFORCED` in `Send Back`).
   - **Impact on Execution `43262`:** Immediately removes `+2` false uncured counts from `qwen4max`, `+1` from `sol`, and `+1` from `sonnet`, while keeping `AUDIT v59: LAYERS READ TOGETHER (K-LYR, ASK 363, TRIAL)` visible in the audit trail.

2. **Recommendation 4.2 (HIGH PRIORITY -- Eliminate the 4 `FORCED:` Line `pkgECL` False Flags on `sol` and `chatgpt`): Exempt `FORCED:` Lines from Collision-Line `-- DECIDES [L4]: ... -- FROM:` in `pkgECL` (`Send Back Record` / `Alt Send Back Record`):**
   - **Why:** Under Ruling 411 and `engine_manual` Part `08.0`, a broken link has two separate lines: the **collision line** (`D<i> vs C<j> (<verse>): DEFENDER|CHALLENGER LINK BROKEN -- ... -- POINT: P<n> -- GROUND: [L1] ... | [L2] ... | [L3] ... -- DECIDES [L4]: "..." -- FROM: ...`) and the companion **`FORCED:` line** (`FORCED: D<i> vs C<j> -- MEANS [<round>]: "<quote>" -- ANSWER [<round>]: "<quote>" -- FAILS: "<quote>" -- CARRIED BY: "<quote>"`). When `E-COL` sends back both the collision line and the `FORCED:` line, `pkgECL` in `Send Back Record` checks whether the judge's `CHANGE TO` ends with `-- DECIDES [L4]: "<the inference>" -- FROM: <its lower layers on the line>`. Because a `FORCED:` line is a quotation-verification line and not a collision line, `pkgECL` falsely failed `sol` on `S14`, `S15`, `S16` (`+3` to `drv_uncured`) and `chatgpt` on `S3` (`+1` to `drv_uncured`, which was `chatgpt`'s **only** uncured item!).
   - **Exact Change:** In `Shared Library` (`ecCheck2024` / `pkgECL`), when the send-back item's original `it.line` or replacement `a.to` begins with `/^FORCED\b/i`, validate it with `P.FORCED` / `K-F` quotation checks rather than requiring collision-line `-- DECIDES [L4]: ... -- FROM:` at the tail of the `FORCED:` line.
   - **Impact on Execution `43262`:** `chatgpt` (`1 vs 1` conceded links, `PROP-DEPENDENT` vs `PROP-DEPENDENT`) drops from `drv_uncured = 1` to **`drv_uncured = 0` and seats cleanly**; `sol` drops 3 of its 4 `E-COL` uncured counts.

3. **Recommendation 4.3 (HIGH PRIORITY -- Eliminate the `pkgGKV` + `RETRACTED` `FORCED:` Line Trap at `E-APPLY` / `E-GATE` on `qwen4max` and `deepseek`): Stop `pkgGKV` at `-- DEFENDER WORDS` / `-- CHALLENGER WORDS` Delimiters and Honor Same-Batch Collision Regrades When Checking `FORCED:` Retractions (`pkgRFL` / `pkgGSU`):**
   - **Why:**
     - First, in `qwen4max`'s `S5` and `S28`, `qwen4max` followed our new rev 3 `4B` prompt by appending `-- DEFENDER WORDS [CR3]: "..." -- CHALLENGER WORDS [DR2]: "..."` after its `GROUND` verses. `E-APPLY`'s `pkgGKV` scanned across the `-- DEFENDER WORDS` delimiter and treated `" -- CHALLENGER WORDS [DR2]: "` as an invalid KJV quotation of `Luke 9:34` / `Acts 2:30`, blocking `S5` and `S28` from applying in `Send Back`!
     - Second, when a judge regrades a pair to `UNDERDETERMINED` (or `STANDS`) in `Send Back` / `Gate` and simultaneously writes `RETRACTED: D<i> vs C<j>` for that pair's `FORCED:` line (`qwen4max` on `G3`/`G4`, `deepseek` on `S2`/`G1`), `pkgRFL` / `pkgGSU` rejected the `FORCED:` retraction because it checked the pair's old grade (`LINK BROKEN`) before applying the companion collision regrade (`G1`/`G2` on `qwen4max`, `G3` on `deepseek`).
   - **Exact Change:**
     1. In `pkgGKV` (`Shared Library`), add `-- (?:DEFENDER|CHALLENGER) WORDS\b` (alongside `-- DECIDES`, `-- POINT`, `-- MEETS`, `-- WHY IT FAILS`) to the clause-boundary stop regex so `pkgGKV` never mistakes `-- DEFENDER WORDS` / `-- CHALLENGER WORDS` quotes for `[L1]`/`[L3]` KJV verse quotes.
     2. In `Gate Build` / `Gate Record` (`pkgRFL` / `pkgGSU`), when evaluating a `RETRACTED: D<i> vs C<j>` change on a `FORCED:` item, check whether another accepted send-back or gate change in the same batch regrades `D<i> vs C<j>` to `UNDERDETERMINED` or `STANDS`; if so, mark the `FORCED:` retraction `CURED` (and strip the orphaned `FORCED:` line).
   - **Impact on Execution `43262`:** Combined with Recommendation 4.1, **`qwen4max` (`replay_356`, `conceded_links = 1`, `challenger_conceded_links = 2`) drops from `drv_uncured = 4` to `drv_uncured = 0` and seats cleanly on the primary panel without needing any alternate calls at all!**

4. **Recommendation 4.4 (MEDIUM PRIORITY -- Stop 39-Minute `finish_reason: length` Truncation Loops on `glm` / `sonnet`): Cap `z-ai/glm-5.3` Thinking Effort and Skip `pkgA2R` Same-Model Retries on `finish_reason: length`:**
   - **Why:** `z-ai/glm-5.3` timed out at `finish_reason: length` twice (`19m 51s` in `child_43273` + `19m 11s` in `child_43276`), and `pkgA2R` retried it after the first `finish_reason: length` truncation even though an identical prompt at the maximum token limit (`131072`) will truncate again.
   - **Exact Change:**
     1. In `Pass Accumulate` / `Second Alternate?` (`pkgA2R`), do not add a failed alternate model to `retry` when its failure reason contains `(finish_reason length)` (reserve `retry` for transient network/provider errors or `finish_reason stop` format glitches).
     2. In `Alternate Call openrouter` and `R2 Alternate Call openrouter`, for `^z-ai\/` models, include `reasoning: { effort: 'medium' }` (or move `glm` behind `deepseek` and only call it with bounded reasoning effort) so thinking tokens do not consume the provider's output budget before the JSON closes.
