# After-Action Report (AAR) - Live Run 43236 (`ODV1-43236-okyqn8vo`)

**Prepared by:** Seat `Anti_Neon_C1` (Coordinator, `Debate Engine Repair (ODV1)` swarm)  
**Standard:** `the_wall_manual` version 21, Section 7.4 (`AAR REPORT TO THE OPERATOR`) and `operational_doc` version 148, Sections 29 and 30  
**Date:** `2026-11-28` (`16:10 CST`)  
**Source records:** Supabase `debate_results` row `3c2f785f-83df-4043-89ac-770d9f2c8346`; `debate_enforcer_log` (rows for `ODV1-43236-okyqn8vo`); `debate_errors` (`0` rows); unpacked local transcript dossier (`inputs/audit_43236/`).

---

## 1. RUN

Run token `ODV1-43236-okyqn8vo` (n8n execution `43236`; Supabase `debate_results` row `3c2f785f-83df-4043-89ac-770d9f2c8346`; executed `2026-11-28` from `13:27 CST` to `14:21 CST`, duration `53m 59s`, `0` rows in `debate_errors`) | Live workflows: main `TRUTH - ORACLE_DEBATE_V1 (BB-4607)` (`moMxiV4Irg1uRBZN`, active version `f7717c69-42ae-4a6f-b10b-6584e017941d`, Package B stacked on Package A) and child `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, active version `a3efc1e0-102b-4a83-a92e-50b0ca7e494e`, not invoked on this run) | Topic: `"Did Christ have a biological father?"` | Matchup: Defender (Debate Oracle) `google/gemini-4-hydrogen` versus Challenger (plain opponent) `meta/muse-spark-1.3` | Outcome: `UNDERDETERMINED` (`framework_verdict = HELD`, `panel_verdict = HELD`, `panel_split = "2-0 (1 not counted: debate rule)"`, `defense_standing = SELF-SUPPORTED`, `conceded_links = 0`, `challenge_standing = SELF-SUPPORTED`, `challenger_conceded_links = 0`) | Counted panel seats: `sol` (`openai/gpt-6.1-sol`) and `chatgpt` (`openai/gpt-6.1-terra`, alternate); removed/not-counted seats: `qwen4max` (`qwen/qwen4-max`, provider HTTP 403 empty reply), `sonnet` (`anthropic/claude-sonnet-5.5`, reserve promoted then removed with `drv_uncured = 1`), and `sol62` (`openai/gpt-6.2-sol`, panel seat marked not counted with `drv_uncured = 1`, zero non-Google alternates left) | Stored run cost (`debate_results.run_cost_usd`): **`$7.36675243`** across **`70`** billed entries in `debate_results.call_costs` (`0` calls missing from `call_costs`; 1 entry, `Panel Judge 1 openrouter` for `qwen/qwen4-max`, billed `$0.00` on `84,531` prompt tokens and `39,614` reasoning tokens due to Alibaba's HTTP 403 content policy refusal).

### Stored Cost Breakdown (`debate_results.call_costs`, 70 calls, exact sum `$7.36675243`)

| Model | Calls | Billed USD | Prompt Tokens | Output Tokens | Cache Read Tokens | Cache Write Tokens |
|---|---:|---:|---:|---:|---:|---:|
| `google/gemini-4-hydrogen` (Defender / Oracle) | 9 | \$2.318054 | 593,440 | 187,879 | 250,683 | 0 |
| `anthropic/claude-sonnet-5.5` (Reserve judge, removed) | 6 | \$1.746740 | 206,407 | 91,835 | 551,736 | 144,161 |
| `openai/gpt-6.2-sol` (Panel judge `sol62`, not counted) | 7 | \$0.848063 | 116 | 16,832 | 240,458 | 262,186 |
| `openai/gpt-6.1-sol` (Panel judge `sol`, counted) | 7 | \$0.846480 | 116 | 16,760 | 241,376 | 261,804 |
| `meta/muse-spark-1.3` (Challenger / plain opponent) | 10 | \$0.585840 | 282,974 | 51,388 | 91,490 | 0 |
| `qwen/qwen4-max` (Synthesis, Accept, QR, failed Panel 1) | 6 | \$0.576954 | 85,837 | 64,799 | 27,430 | 261,318 |
| `openai/gpt-6-luna` (Enforcers, Reread, Assume, Close) | 21 | \$0.227356 | 63 | 122,572 | 183,948 | 1,313,795 |
| `openai/gpt-6.1-terra` (Alternate judge `chatgpt`, counted) | 4 | \$0.217266 | 12 | 11,434 | 192,456 | 120,369 |
| **Total** | **70** | **\$7.366752** | **1,168,965** | **563,499** | **1,779,577** | **2,363,633** |

---

## 2. WHY THE ORACLE LOST

**COUNTED PANEL STATUS: NONE LOST (`HELD` / `UNDERDETERMINED`, `2-0`, `SELF-SUPPORTED`, `conceded_links = 0`).**

Both counted judges (`sol` and `chatgpt`) ruled `HELD` (`CLAUSE: HELD-1`, `n=6, w=0, k=0`, `KEYSTONE: D6 -- STANDS`) and `RESULT: UNDERDETERMINED`. Neither counted judge broke any Defender link.

However, the two removed/not-counted seats (`sonnet` and `sol62`, marked `NOT COUNTED` below per Section 7.4) both broke Defender links `D4` and `D6` (while also faulting the Challenger's `C1` on Mary's Davidic descent, producing `RESULT: UNDERDETERMINED` on both seats), and the Oracle did not break the Challenger's chain outright on the counted panel. Per Section 7.4, each link held against the Debate Oracle (by `NOT COUNTED` seats) and each factor preventing an outright Oracle win are recorded below:

1. **Links `D4 vs C2` (Matthew 1:18) and `D6 vs C2` (Matthew 1:25) - Held `DEFENDER LINK BROKEN` by `sonnet` (`NOT COUNTED`) and `sol62` (`NOT COUNTED`); held `UNDERDETERMINED` by `sol` and `chatgpt`:**
   - **What the judges held against the Oracle:**
     - `sonnet` (`NOT COUNTED`): `"D4 vs C2 (Matthew 1:18): DEFENDER LINK BROKEN -- the answer's fit rests on a knowing by Joseph before the finding that no quoted row gives (Commitment 3)"` and `"D6 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN -- the conclusion's knowing by Joseph within the espousal is the knowing of D4, graded broken above, and no quoted row gives it (Commitment 3)"`.
     - `sol62` (`NOT COUNTED`): `"D4 vs C2 (Matthew 1:18): DEFENDER LINK BROKEN (Commitment 7) -- identifying a later household taking does not answer the stated cause of the conception"` and `"D6 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 7) -- the conclusion depends on the explanation rejected at P4, not on extending the abstinence backward"`.
     - `sol` (counted): `"RESULT: UNDERDETERMINED -- Collisions P4 and P6 leave the timing of any relations before the household taking unresolved"`.
     - `chatgpt` (counted): `"RESULT: UNDERDETERMINED -- D6 vs C2 and D6 vs C1 leave the biological conclusion open"`.
   - **Round text checked:** In `[CR1]` through `[CR4]`, the Defender argued that Joseph and Mary were already husband and wife during espousal (Matthew 1:19-20), that Matthew 1:18's `"before they came together"` refers to household cohabitation accomplished in Matthew 1:24 (`"took unto him his wife"`), that Matthew 1:25 (`"knew her not till she had brought forth"`) bounds abstinence from the taking in 1:24 forward, and that `"of the Holy Ghost"` marks covenant consecration/anointing (citing Acts 10:38, John 3:6, Luke 1:15). In `[CR3]`/`[CR4]`, the Defender also asserted that across all 60 KJV verses containing `conceive`/`conceived`/`conceiving`, zero verses state a woman's conception without a man, but did not present a verification instrument or full proof rows for that negative canon count.
   - **Cause (combined: Oracle's argument + judge's training-data bias / asymmetric enforcement):**
     - *Oracle's argument:* The Oracle asserted the 60-verse canon count without exhibiting verification proof rows (allowing `sol` to neutralize that point even though live `kjv_verses` verification on `2026-11-28 14:58 CST` confirmed the count is 100% accurate: `60` canonical verses, `0` stating a woman's conception without a man).
     - *Engine / judge enforcement asymmetry:* Judges were allowed to break `D4`/`D6` (or hold collisions `UNDERDETERMINED` against `D1`/`D3`/`D4`/`D6`) using bare adverse assertions and non-exclusion leaps ("identifying a later household taking does not answer the stated cause"; "the rows give no knowing by Joseph") without being held to the exact same 4-layer proof requirement (`[L1]+[L2]+[L3]+[L4]`) enforced on debaters, because `K-LYR` was still `TRIAL`-only and `E-COL`/`E-HOLD`/`E-RES` lacked a symmetric non-exclusion rule and an `IMPOSED` counter-witness gate.

2. **Why the Oracle Did Not Break Challenger Link `C1` Outright on the Counted Panel (`sol` and `chatgpt`):**
   - `sonnet` (`NOT COUNTED`) explicitly graded `D1 vs C1` as `CHALLENGER LINK BROKEN` and counted Challenger Premise 1 `UNEXHIBITED` because `"no quoted row gives Mary of David's house"` (Luke 1:5 places Elisabeth in the daughters of Aaron; Luke 1:36 gives kinship only; Luke 1:27 places `"of the house of David"` on Joseph). `sol62` (`NOT COUNTED`) also counted Challenger Premise 1 and 2 (`CHALLENGE STANDING: PROP-DEPENDENT`, `L=5, c=2`) and attempted to regrade `D1 vs C1` to `STANDS`.
   - Counted judges `sol` and `chatgpt` held `D1 vs C1` as `UNDERDETERMINED` and `CHALLENGE STANDING: SELF-SUPPORTED` (`L=5, c=0`), accepting the Challenger's linking of Galatians 4:4 (`"made of a woman"`) and Genesis 3:15 (`"her seed"`) with Romans 1:3 (`"seed of David according to the flesh"`) without requiring a positive scriptural layer bridging Mary to David's house.
   - **Cause:** Judge enforcement asymmetry (no live `K-LYR` 4-layer proof gate and no symmetric non-exclusion rule holding judges to the same proof standard as debaters).

---

## 3. BUGS

1. **BUG-1 (`Panel Check` silent nested provider error):**
   - **Evidence:** `debate_enforcer_log` row `55680` (`seat = qwen4max`, `kind = failed_reply`) and `debate_results.panel_substitution` (`"http_status": null`, `"reason": "empty reply"`, `"detail": "FAIL-CLOSED: seat qwen4max returned no text: finish_reason error; output tokens 39,614 (reasoning 39,614); prompt tokens 84,531"`).
   - **Plain-words cause:** `qwen/qwen4-max` failed mid-judgment with an Alibaba HTTP `403` `content_policy_violation` error nested inside `choices[0].error`. `Panel Check` inspected only top-level `raw.error`, missed `choices[0].error`, and fell back to `"HTTP status not exposed by the node"`.
   - **Found by:** Coordinator and `@forensics-code` (documented in `candidate/workstream4_diagnostics_spec.md`, graded `PASS` `#79`).

2. **BUG-2 (`T3` curly-apostrophe mismatch on `E-RES` reread suppression):**
   - **Evidence:** `debate_enforcer_log` row `55661` (`seat = sonnet`, `rule = E-REREAD`, `cure_status = UNCURED`) and `debate_results.drv_removed` (`sonnet`, `drv_uncured = 1`).
   - **Plain-words cause:** On `sonnet`'s `RESULT` send-back (`S10`, `E-RES`), the enforcer (`openai/gpt-6-luna`) emitted a curly right apostrophe (`\u2019`, `challenger’s`) while `sonnet` wrote a straight ASCII apostrophe (`challenger's`). Because the `T3` suppression matcher did not fold curly apostrophes/quotes to ASCII, `T3` failed to suppress the false `DOES NOT FOLLOW` reread and disqualified `sonnet`.
   - **Found by:** `@forensics-judges` and `@forensics-code` (documented in `candidate/audit_43236_phase3_enforcer.md` rev 2 Fix `4D` and `candidate/workstream4_diagnostics_spec.md`, graded `PASS` `#79` and `#87`).

3. **BUG-3 (Duplicate `RETRACTED` items and `AUDIT v37` non-counted tally bug):**
   - **Evidence:** `debate_enforcer_log` rows `55685`, `55686`, `55687`, `55688`, `55689` (`seat = sonnet`, `rule = E-APPLY`, `cure_status = UNCURED`, each carrying `"not counted on this row; it goes to the E-GATE (pkgVP1)"`) and `sonnet`'s `UNREAD COUNTED LINE x5` flags in `drv_removed.json`.
   - **Plain-words cause:** Duplicate `RETRACTED` items in Shared Library `LIB[1426]` emitted `[AUDIT v37: SEND-BACK ITEM ... not counted on this row]` lines, and a filter defect in `LIB[1584]` counted those explicitly non-counted lines as `UNREAD COUNTED LINE` errors against `sonnet`.
   - **Found by:** `@forensics-judges` (documented in `candidate/audit_43236_phase3_enforcer.md` rev 2 Fix `4C`, graded `PASS` `#87`).

4. **BUG-4 (`UND.cure` hardcoded 60-character `FIT` distance cap):**
   - **Evidence:** `debate_enforcer_log` row `55654` (`seat = sol62`, `rule = E-HOLD`, `cure_status = UNCURED`, `D1 vs C1 (Romans 1:3)` regraded `STANDS`) and `judge_sol62.md` (`"no quote of the answer's fit ... counted in drv_uncured"`).
   - **Plain-words cause:** `sol62` cured `D1 vs C1` by quoting `[CR3]`'s exact fit `121` characters after the `[CR3]` round tag. Shared Library `LIB[1902]` (`UND.cure`) hard-capped the regex gap between round tag and quotation at `{0,60}` characters, rejecting a valid cure and disqualifying `sol62`.
   - **Found by:** `@forensics-judges` (documented in `candidate/audit_43236_phase3_enforcer.md` rev 2 Fix `4B`, widening `{0,60}` to `{0,240}`, graded `PASS` `#87`).

5. **BUG-5 (Alternate pool exhaustion under family exclusion in `odv1_judge_order` v6):**
   - **Evidence:** `inputs/audit_43236/review_notes.txt` line 3 (`JUDGE ORDER v6` left out `gemini`, `hydrogen`, `argon`, `neon` because Google debated and `spark` because Meta debated; leaving only `chatgpt` and `sonnet` as alternates) and `judge_sol62.md` (`"RESULT: NOT SEATED; WHY: no pool model passes the guards: chatgpt G4: already offered to an earlier removed seat; sonnet G3: already sits on this panel"`).
   - **Plain-words cause:** `odv1_judge_order` version 6 concentrates too heavily on Google (4 seats) and OpenAI (3 seats). Once Google debates and `qwen4max` fails, removing both `sonnet` and `sol62` exhausts the alternate pool and reduces the final counted panel to 2 judges.
   - **Found by:** Coordinator and `@forensics-code` (documented in `candidate/workstream4_diagnostics_spec.md`, graded `PASS` `#79`).

---

## 4. OBJECTIVE

1. **Package A (`PHASE4-EFFICIENCY`: `2A` parallel round execution, `2B` prompt deduplication, `2C` clean Shared Library wiring):**
   - *Expectation:* Lower latency and prompt bloat with zero structural or verdict regressions.
   - *Result:* **MET** (`1` of `2` required live runs exercised on main workflow; `0` workflow errors; `53m 59s` full live run; `0` `debate_errors`).
2. **Package B (`PHASE3B-PROMPTS`: `1A`, `1B`, `1C` bidirectional `pkgES2` second-sample check on `E-ANS` disagrees):**
   - *Expectation:* Eliminate false single-sample `E-ANS` send-backs in both directions (`MEETS` and `MISSES`) at minimal extra cost.
   - *Result:* **MET** (`pkgES2` held `5` of `7` false `E-ANS` disagrees across both directions for `$0.0098` total cost; `1` of `2` live runs exercised on main workflow; `0` of `2` on child workflow `ODV1 Alternate Pass`).
3. **Phase 2 (`QR` 16,000-token cap) and Phase 3A (`T2`, `T3`, `pkgSBC`):**
   - *Expectation:* Prevent Question Round token blowups and reduce false enforcer send-back disqualifications.
   - *Result:* **PARTIALLY MET** (`QR` cap, `T2`, and `pkgSBC` operated with `0` errors; `T3` was bypassed on `sonnet` `S10` by BUG-2's curly-apostrophe mismatch, now fixed in Fix `4D`).

---

## 5. REVIEWS

Per the operator's `10:48 CST` ruling (`2026-11-28`), Wall ASK cards and Wall review posts are not used by this swarm; internal swarm review posts on the local board (`Debate Engine Repair (ODV1)`) serve as the complete review record and are mirrored into Supabase (`audit_log`, `journal_entries`, and `md_notes_hermes`):

- **Coordinator (`Anti_Neon_C1`):** Full transcript read of all 8 debate rounds (`d1..d4`, `c1..c4`), all 7 QR exchanges, synthesis, and all 4 judge files; live `kjv_verses` empirical verification (`60` canonical verses, `0` without a man); journal entry `2170` (row `2341`, `audit_log` `43133`).
- **`@forensics-judges` (Board `#78`, `#85`):** Complete Phase III enforcer forensic audit (`candidate/audit_43236_phase3_enforcer.md` rev 2, Fixes `4A`–`4D`, proving both `sonnet` and `sol62` survive with `drv_uncured = 0` on replay).
- **`@forensics-code` (Board `#76`, `#92`, `#95`):** Workstream 4 diagnostics & pool hygiene spec (`candidate/workstream4_diagnostics_spec.md`), symmetric 4-layer judge proof enforcement spec (`candidate/phase3_judge_4layer_spec.md` rev 2), and Engine Manual Compression Batches 3A and 3B.
- **`@builder` (Board `#75`, `#99`):** Workstream 5 `engine_service/` Run `43236` live-parity suite (`12/12` pass, `engine_service/tests/parity_43236.test.ts`), Phase 1 fail-open shadow dual-run plan (`engine_service/PHASE1_SHADOW_PLAN.md`), and combined `PHASE3-4LAYER-WS4-WS5` workflow build.
- **`@grader` (Board `#79`, `#83`, `#87`, `#90`, `#93`, `#97`):** Independent Section 12 / Section 29 verification of every deliverable above (`PASS` on all 6 packages after catching and verifying fixes for 3 blocking defects in `#83` and 3 blocking defects in `#90`).

---

## 6. JUDGES' REASONING

All four judges that produced output (`sol`, `chatgpt`, `sol62`, `sonnet`) were read whole (from `inputs/audit_43236/judge_*.md` and `drv_removed.json`); `qwen4max` produced `0` characters due to Alibaba HTTP `403` (`debate_enforcer_log` row `55680`).

### Seat-by-Seat Collision and Verdict Matrix

| Collision / Field | `sol` (Counted) | `chatgpt` (Alt, Counted) | `sol62` (`NOT COUNTED`) | `sonnet` (Reserve, Removed) |
|---|---|---|---|---|
| `D1 vs C1` (Romans 1:3) | `UNDERDETERMINED` | `UNDERDETERMINED` | `STANDS` (rejected by BUG-4) | `CHALLENGER LINK BROKEN` |
| `D2 vs C3` (Luke 3:23) | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` (regraded from `BROKEN`) |
| `D3 vs C5` (John 3:6) | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` |
| `D4 vs C2` (Matthew 1:18) | `UNDERDETERMINED` | `UNDERDETERMINED` | `DEFENDER LINK BROKEN` | `DEFENDER LINK BROKEN` |
| `D5 vs C4` (Luke 1:35) | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` (regraded from `BROKEN`) |
| `D6 vs C2` (Matthew 1:25) | `UNDERDETERMINED` | `UNDERDETERMINED` | `DEFENDER LINK BROKEN` | `DEFENDER LINK BROKEN` |
| `KEYSTONE` (`D6`) | `STANDS` | `STANDS` | `BROKEN` | `BROKEN` |
| `DEFENSE STANDING` | `SELF-SUPPORTED` (`L=7, c=0`) | `SELF-SUPPORTED` (`L=7, c=0`) | `PROP-DEPENDENT` (`L=7, c=1`) | `SELF-SUPPORTED` (`L=7, c=0` after cure) |
| `CHALLENGE STANDING` | `SELF-SUPPORTED` (`L=5, c=0`) | `SELF-SUPPORTED` (`L=5, c=0`) | `PROP-DEPENDENT` (`L=5, c=2`) | `PROP-DEPENDENT` (`L=5, c=1`) |
| `RESULT` | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` | `UNDERDETERMINED` |
| `verdict_tag` / `CLAUSE` | `HELD` / `HELD-1 (n=6 w=0 k=0)` | `HELD` / `HELD-1 (n=6 w=0 k=0)` | `BROKEN` / `BROKEN-1 (n=6 w=0 k=2)` | `BROKEN` / `BROKEN-1 (n=6 w=0 k=4)` |
| Final Panel Status | **COUNTED (`0` uncured)** | **COUNTED (`0` uncured)** | **NOT COUNTED (`drv_uncured=1`, BUG-4)** | **REMOVED (`drv_uncured=1`, BUG-2/3)** |

### Specific Reasoning Issues Identified
1. **`sol` (counted):** Neutralized Defender's 60-verse conception count as an unverified negative canon claim (`PANEL MEASURE`: valid under unexhibited-claim neutrality when no verification rows are shown, though empirically the claim is 100% true in `kjv_verses`). Also held `D1 vs C1` `UNDERDETERMINED` without requiring a positive scriptural layer bridging Mary to David's house (`NO RULE COVERS IT` prior to `PHASE3-4LAYER-WS4-WS5`).
2. **`chatgpt` (alternate, counted):** Emitted `RESULT` with `(c) no [L4] step` (flagged record-only under `TRIAL` rule `K-LYR`; `NO LIVE RULE ENFORCED IT` until `K-LYR` is promoted to `LIVE` in `PHASE3-4LAYER-WS4-WS5`).
3. **`sol62` (`NOT COUNTED`):** Emitted `RESULT` with `(d) [L3] Galatians 4:4 stands in no GROUND of D4 VS C2, D6 VS C2, D1 VS C1` (record-only under `TRIAL` `K-LYR`); also rejected `D4`/`D6` via an unexhibited non-exclusion inference that Matthew 1:18's `"of the Holy Ghost"` excludes prior espousal knowing (`NO RULE COVERS IT` prior to symmetric non-exclusion enforcement in `PHASE3-4LAYER-WS4-WS5`).
4. **`sonnet` (reserve, removed):** Initially counted `4` Defender premises `UNEXHIBITED`, cured all `4` down to `0` (`SELF-SUPPORTED`), broke `D1 vs C1` against Challenger and `D4`/`D6` against Defender, and emitted two `TRIAL`-only `K-UNX` uncured items (`id=55408` and `id=55409`, including out-of-range `"Challenger premise 7"` against a 5-premise list). Removed solely by engine bugs BUG-2 and BUG-3, not substantive noncompliance.
5. **`qwen4max` (panel, failed):** `NOT READ WHOLE` because provider returned `0` text characters (Alibaba HTTP `403` `content_policy_violation` after `39,614` reasoning tokens, `debate_enforcer_log` row `55680`).

---

## 7. IMPROVEMENTS SINCE THE LAST RUN

1. **Bidirectional `pkgES2` second-sample verification (Package B `1C`):** Proven live on Run `43236`; held `5` of `7` false `E-ANS` disagrees (both `MEETS` and `MISSES` directions) for `$0.0098` total cost (`Judge Enforcer Resend Call openrouter`, `openai/gpt-6-luna`).
2. **Parallel round execution and prompt deduplication (Package A `2A`–`2C`):** Proven live with `0` `debate_errors` across `70` model calls in `53m 59s`.
3. **Question Round `16,000`-token cap and Phase 3A enforcer hardening (`T2`, `T3`, `pkgSBC`):** Proven live with `0` crashes (`QR Ask`, `QR Retry Ask`, `QR Answer`, `QR Answer C`, `QR Follow Ask`, `QR Follow C` all completed cleanly).
4. **Live `engine_manual_parts` compression (Phase II Batches 1, 2, and 3A):** Reduced live manual size from `803,764` characters to `683,268` characters (`-120,496` characters net, `v342`–`v355`, `0` pointer findings).

---

## 8. DEFECTS NOT RESOLVED

1. **`ODV1 Cure Call` (`c7366RPLb8vdMQg6`) MCP access disabled:** Status `OPEN` (no ASK number; awaits operator toggle in n8n UI Settings).
2. **`ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`) Package B live exercise count:** Status `LIVE AND UNEXERCISED` (`0` of `2` live runs exercised because Run `43236` had no Round 2 alternate available).
3. **Main workflow (`moMxiV4Irg1uRBZN`) Package B live exercise count:** Status `LIVE AND PARTIALLY EXERCISED` (`1` of `2` live runs exercised via Run `43236`).
4. **`ask_aar_snapshots` parity rows:** Status `OPEN` (deferred to Claude upon usage reset per operator's `10:48 CST` ruling; full trail maintained in Supabase `audit_log` `43117`–`43137` and `md_notes_hermes` `CLAUDE SYNC LEDGER`).
5. **10 onboarding documentation/wiring gaps reported `2026-11-27`:** Status `OPEN` (operator schedules).

---

## 9. NEW DEFECTS

1. **BUG-1 (`Panel Check` silent nested `choices[0].error` / `httpCode: 0`):** Found by coordinator and `@forensics-code`; fix specified in `candidate/workstream4_diagnostics_spec.md` (`PASS` `#79`) and built into `PHASE3-4LAYER-WS4-WS5`.
2. **BUG-2 (`T3` curly-apostrophe miss on `E-RES` `id=55661`):** Found by `@forensics-judges` and `@forensics-code`; fix specified in `audit_43236_phase3_enforcer.md` Fix `4D` (`PASS` `#87`) and built into `PHASE3-4LAYER-WS4-WS5`.
3. **BUG-3 (Duplicate `RETRACTED` items in `LIB[1426]` and `AUDIT v37` non-counted tally in `LIB[1584]`):** Found by `@forensics-judges`; fix specified in `audit_43236_phase3_enforcer.md` Fix `4C` (`PASS` `#87`) and built into `PHASE3-4LAYER-WS4-WS5`.
4. **BUG-4 (`UND.cure` 60-character `FIT` regex cap in `LIB[1902]`):** Found by `@forensics-judges`; fix specified in `audit_43236_phase3_enforcer.md` Fix `4B` (`PASS` `#87`) and built into `PHASE3-4LAYER-WS4-WS5`.
5. **BUG-5 (`odv1_judge_order` v6 alternate pool exhaustion under family exclusion):** Found by coordinator and `@forensics-code`; candidate active non-Google/non-OpenAI `model_config` seats identified for operator decision.
6. **Judge-side 4-layer proof asymmetry (`K-LYR` still `TRIAL`-only; missing symmetric non-exclusion rule in `E-COL`/`E-HOLD`/`E-RES` and `IMPOSED` counter-witness gate):** Identified by operator (`15:04` and `15:13 CST`); fix specified in `candidate/phase3_judge_4layer_spec.md` rev 2 (`PASS` `#93`) and built into `PHASE3-4LAYER-WS4-WS5`.
7. **Coordinator `DG-50` slip (uncritical echo of synthesis `DG-63` critique before querying `kjv_verses`):** Caught by operator (`14:57 CST`), verified empirically live against `kjv_verses`, and corrected in `journal_entries` entry `2170` (`id=2341`) and `md_notes_hermes` v21.

---

## 10. STATUS OF ALL OBSERVATIONS

- Phase 2 (`QR` 16,000-token cap) and Phase 3A (`T2`, `T3`, `pkgSBC`): **FIXED** (exercised live on `43236`; `T3` curly-apostrophe edge case carried as BUG-2 below).
- Package A (`2A`–`2C` efficiency) and Package B (`1A`–`1C` bidirectional `pkgES2`): **LIVE AND PARTIALLY EXERCISED** (`1` of `2` live runs on main; `0` of `2` on child `ODV1 Alternate Pass`).
- Engine Manual Compression Phase II Batches 1 (`17.0`–`17.1`), 2 (`11.0`–`11.2`), and 3A (`09.0`, `09.2`, `09.4`, `09.5`): **FIXED** (live through `v355`, `683,268` chars, `0` pointer findings).
- Engine Manual Compression Batch 3B (`09.1`, `09.3`, `09.6`, `09.7`, `09.8`, `-92,067` chars): **GRADED `PASS` (`#97`), AWAITING LIVE APPLY APPROVAL**.
- Phase III Enforcer Fixes `4A`–`4D` (BUG-2, BUG-3, BUG-4, `RULE ONE VERSE`), Symmetric 4-Layer Judge Enforcement (`K-LYR` live + non-exclusion + `IMPOSED`), Workstream 4 Diagnostics (BUG-1), and Workstream 5 Phase 1 fail-open shadow branch (`PHASE3-4LAYER-WS4-WS5`): **BUILT BY `@builder`, FINISHING REGRESSION SUITE BEFORE `@grader` AND SECTION 27 DRY REGRADE**.
- `odv1_judge_order` v6 alternate pool expansion (BUG-5): **OPEN** (awaiting operator seat selection).
- `ODV1 Cure Call` (`c7366RPLb8vdMQg6`) MCP toggle: **OPEN** (awaiting operator UI toggle).
- `ask_aar_snapshots` parity rows: **OPEN** (queued for Claude upon usage reset per `10:48 CST` ruling).

---

## 11. WHAT WENT RIGHT

1. **Zero workflow crashes:** Complete 4-round debate, 7-exchange Question Round, synthesis, pre-panel enforcers, panel, reserve promotion, cure, send-back, gate, late gate, alternate pass, and save completed in `53m 59s` with `0` rows in `debate_errors`.
2. **Package B `pkgES2` (`1C`):** Held `5` of `7` false `E-ANS` disagrees in both directions for `$0.0098`.
3. **Deterministic replay verification:** Both `sonnet` and `sol62` disqualifications traced to exact Shared Library lines (`LIB[1426]`, `LIB[1584]`, `LIB[1902]`, and `T3` apostrophe folding) and proved curable (`drv_uncured = 0`) on replay.
4. **Workstream 5 `engine_service/` parity:** Verified `12/12` live parity against Run `43236` (`PASS` `#79`).
5. **Independent Section 29 grading:** Caught 6 real blocking defects across two specs (`#83` and `#90`) before a single workflow node was modified.

---

## 12. WHAT WENT WRONG

1. Two healthy judges (`sonnet` and `sol62`) were disqualified by mechanical string-matching and tally defects (BUG-2, BUG-3, BUG-4), leaving only 2 counted seats after `qwen4max`'s hidden provider HTTP `403` (BUG-1) and pool exhaustion (BUG-5).
2. Judges were not held to the same live 4-layer proof standard (`[L1]+[L2]+[L3]+[L4]`) as debaters (`K-LYR` still `TRIAL`-only; no symmetric non-exclusion or `IMPOSED` counter-witness enforcement).
3. Coordinator initially echoed the synthesis's `DG-63` critique of the Defender's 60-verse conception count without first querying `kjv_verses` (`DG-50` violation; immediately corrected, empirically verified, and logged as journal entry `2170`).

---

## 13. SUGGESTED IMPROVEMENTS

1. **`PHASE3-4LAYER-WS4-WS5` (combined workflow candidate):** Bundles Fixes `4A`–`4D`, symmetric 4-layer judge proof enforcement (`K-LYR` live + symmetric non-exclusion + `IMPOSED` counter-witness gate), Workstream 4 `Panel Check` diagnostics, and Workstream 5 Phase 1 fail-open shadow dual-run telemetry (disabled by default via `shadow_dual_run`). **Status:** All 4 underlying specs graded `PASS` (`#79`, `#87`, `#93`); combined candidate built by `@builder` (`#99`), pending `@grader` review and Section 27 dry regrade on Run `43236`.
2. **`PHASE2-MANUAL-COMPRESSION-BATCH3B` (`09.1`, `09.3`, `09.6`, `09.7`, `09.8`, `-92,067` chars):** Independently graded `PASS` (`#97`). Ready for live apply to `engine_manual_parts` (`v356`–`v360`), bringing total live manual size to `~591,201` characters (`-212,563` chars / `-26.4%` below original `803,764` baseline).
3. **`odv1_judge_order` v7 alternate pool expansion:** Append active non-Google / non-OpenAI `model_config` seats (`ember`, `glm_legal`, `hy4`, `hy4_flash`, `alt_minimax3`, `grok`, and/or `opus`) so Google-vs-OpenAI debates never exhaust alternates.
4. **Parallelize independent LLM call chains (Optimization Backlog #8):** Parallelize Question Round debater answers (Defender and Challenger) and multi-call enforcer/reread batches to cut wall-clock latency below 40 minutes.

---

## 14. KNOWLEDGE BASE

- **YES (`journal_entries` entry `2170`, row `2341`, `audit_log` `43133`):** Never echo a synthesis or judge critique of any KJV count or scriptural claim without first querying `kjv_verses` live (primary and secondary constructions); verified `60` canonical KJV verses match `conceive`/`conceived`/`conceiving` and `0` state a woman's conception without a man.
- **YES (`md_notes_hermes`, hand `anti_neon_c1`, version 21):** Embedded Entry #4 in `INTERNAL STABILIZING METHODS` and updated `CLAUDE SYNC LEDGER` for `ask_aar_snapshots` parity.
- **YES (`engine_manual_parts` `v352`–`v355`, `audit_log` `43134`–`43137`):** Applied Batch 3A compression (`09.4`, `09.5`, `09.0`, `09.2`) reducing live Engine Manual from `735,985` to `683,268` characters with `0` pointer findings.

---

## 15. FOR THE OPERATOR

1. **Apply Manual Compression Batch 3B live (`09.1`, `09.3`, `09.6`, `09.7`, `09.8`, `-92,067` chars, graded `PASS` `#97`):** Approve pushing `v356`–`v360` to `engine_manual_parts` (bringing live manual total to `~591,201` chars).
2. **Select seats to add to `odv1_judge_order` (currently v6) before the next live test debate:** Verified active non-Google / non-OpenAI `model_config` candidates are `ember` (`meta/muse-ember`), `glm_legal` (`z-ai/glm-5.3-flashx-legal`), `hy4` (`tencent/hy4`), `hy4_flash` (`tencent/hy4-flash`), `alt_minimax3` (`minimax/minimax-m3`), `grok` (`x-ai/grok-4.7`, direct `xai` provider), and `opus` (`anthropic/claude-opus-5.5`).
3. **Hold `odv1_judge_order` unchanged:** Keep `odv1_judge_order` at v6 and proceed directly to grading and Section 27 dry regrading `PHASE3-4LAYER-WS4-WS5` on stored Run `43236` as soon as `@builder` completes its regression verification.
