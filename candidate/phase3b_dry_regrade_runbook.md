# Package B (`PHASE3B-PROMPTS`: 1A + 1B + Bidirectional 1C) — §27 Dry-Regrade Runbook

> [!IMPORTANT]
> **Read-Only Deliverable (`#59` Priority 2):** Prepared from `live_snapshots/wf_main_live_draft_90b28664.json`, `live_snapshots/wf_child_live_draft_90938225.json`, `live_snapshots/wf_early_alt_SX4ZWtgHNs96uBOo.json`, `candidate/wf_main_phase4_3b_candidate.json`, `candidate/wf_child_phase4_3b_candidate.json`, `inputs/manual_all_v341/part_14.0.md`, and `inputs/runs_5_*.json`. Zero live n8n or Supabase mutations performed.

---

## 1. Exact Trigger Path & Payload (`regrade_dry: true`)

### 1.1 Why `Manual Start -> Dry Run Config` Is NOT a Dry-Regrade Path
- `Manual Start` -> `Dry Run Config` (`n8n-nodes-base.set`) hardcodes:
  ```json
  {"topic": "DRY RUN, manual path only: a seat configuration Init Seats refuses (BB-4666 F6, K6)", "defender": {"engine": "deepseek", "profile": "oracle"}, "challenger": {"engine": "chatgpt", "profile": "oracle"}}
  ```
- `Init Seats` immediately throws `DeepSeek never debates ...`, and `Anticheat Record` also reads `$('Debate Start').first().json`.
- **Use Webhook `Debate Start` (`httpMethod: POST`, `path: "oracle-debate-v1"`, `responseMode: "responseNode"`):**
  - **Published/active main workflow:** `POST https://truthapp.app.n8n.cloud/webhook/oracle-debate-v1`
  - **Draft/test execution in n8n UI (*Listen for test event*):** `POST https://truthapp.app.n8n.cloud/webhook-test/oracle-debate-v1`
  - Note: `Debate Start` passes through `Library Check` (SHA-256 header integrity check on `Shared Library`) -> `Judge Order Read` -> `Accept Models` -> `Accept Build` -> `Accept Call openrouter` -> `Accept Check` -> `Accept Final` -> `Init Seats`.

### 1.2 Exact Payload Fields Enforced by `Init Seats` + `Regrade Load`
- `regrade_run_token`: `"<ODV1-run-token>"` (must match `/^ODV1-\d+-[a-z0-9]{8}$/`)
- `regrade_dry`: `true` (boolean; required for `Regrade Judgments` bypass and `Dry?` Branch 0)
- `rulebook`: `"current"` (or omit — defaults to `"current"`. Note: `1A`/`1B`/`1C` live directly in `Shared Library` and Resend Build nodes, NOT behind `rulebook: "draft"`, which only splices `Panel Build` draft wording)
- `topic`: exact string matching `debate_results.topic` (`Regrade Load` throws on mismatch)
- `defender`: `{ "engine": "<defender_engine>", "profile": "<defender_profile>" }` (must match `debate_results`)
- `challenger`: `{ "engine": "<challenger_engine>", "profile": "<challenger_profile>" }` (must match `debate_results`)
- `question_trial`: **omit** (or `false`). On a regrade (`RG !== null`), `Init Seats` sets `question_trial: true` only when `b.question_trial === true`; omitting it routes `QR Trial?` to Branch 1 -> `Panel Judges Prep`, skipping QR completely and saving QR cost/writes.
- Optional dry-only failure-injection flags (`test_fail_seat`, `test_fail_reserve`, `test_no_fallback`): omit for normal replay (`qualify_alternate` is refused in every run).

### 1.3 100% Side-Effect Audit (`regrade_dry: true`)
Verified across every `httpRequest` and `googleDrive` node in `main` (`moMxiV4Irg1uRBZN`):
1. **Skipped completely (`Regrade?` Branch 0 -> `Regrade Row -> Regrade Judgments -> Regrade Served Conclusions -> Regrade Served Sights -> Regrade Load -> ... -> Regrade After Quotes?` Branch 0 -> `Panel Build`):**
   - Skips `Retrieve Held Conclusions`, `Init with Guards`, `D1..C4`, `Synthesis`, `Diagnostic`, `Verdict`, `SJ Off`, `Build Save Body`, `Save to DB` (`record_debate_row`), `Check Save`, and `Failure Salvage` (`Salvage Write Tokens?` also checks `regrade !== true && dry !== true`).
2. **Terminal Replay Write (`Alternate Merge -> Dry?` Branch 0):**
   - `Dry?` checks `$('Init Seats').first().json.dry === true`:
     - **Branch 0 (`true`):** `Replay Rows` (also fail-closed: `if (S.dry !== true) throw ...`) -> `Write Replay` (`POST /rest/v1/rpc/record_replay_judgments`) -> `Replay Done` (`r.recorded === true && r.n === 3`).
     - **Branch 1 (`false`, bypassed):** `Record Substitution`, `Record Alternates`, `Write Judgment 1..3`, `Write Enforcer Log`, `Derive Outcome`, `Panel Done`, `Panel Tokens`, `Write Tokens?`, `Get Row`, `Get Judgments`, `Format Markdown`, `Save to Drive`.
3. **Failure Path (`Panel Failure Note -> Dry Failed?`):**
   - **Branch 0 (`dry === true`):** `Dry Failure Stop` throws immediately (`no judgment or Drive write`).
   - **Branch 1 (`dry !== true`, bypassed):** `Panel Tokens -> ... -> Save to Drive`.
4. **QR Logging (`QR Record`):**
   - With `question_trial` omitted/false, `QR Trial?` takes Branch 1 -> `Panel Judges Prep`, so `QR Record Build` -> `QR Record` (`odv1_record_question_round`) never executes. (Even if `question_trial: true` were passed, it writes only to `odv1_question_round_log` with `p_dry: true, p_regrade: true`.)
5. **Auxiliary Read/Cache RPCs That Still Execute Under `run_token`:**
   - `Topic Fence` (`rpc/debate_topic_gate` with `p_regrade: true`) — read-only gate check.
   - `Panel Judges Parallel` / `ppj_status` / `ppj_get` — ephemeral polling table keyed by `ppj-<exec_id>-...`.
   - **`Early Alternate Start` (`SX4ZWtgHNs96uBOo` -> `rpc/record_early_alternate`):** `Early Alternate Build` (`Panel Cure Check [0] -> Early Alternate Build`) does **not** guard on `S.dry` / `S.regrade`. If `Panel Cure Check` flags an early-removable seat, `SX4ZWtgHNs96uBOo` writes to the `early_alternates` cache table under `(run_token, seat_for, alt_seat, payload_sha)` (`Get Early Alternate` later reads it). It touches **zero** rows in `debate_results`, `debate_judgments`, `debate_enforcer_log`, `debate_panel_substitutions`, `debate_panel_alternates`, or Google Drive.

**Bottom line:** `regrade_dry: true` writes **only** the 3 replay rows to `debate_replay_judgments` (plus ephemeral `ppj_*` / `early_alternates` cache rows if early-alt triggers) and performs **zero** writes to `debate_results`, `debate_judgments`, `debate_enforcer_log`, `debate_panel_substitutions`, `debate_panel_alternates`, or Google Drive.

---

## 2. `Execute Workflow` (`MqQHRl7mQQ0z8QdT`) & Package A+B Staging / Revert Interaction with Step `1`

### 2.1 How `Alternate Pass Call` Resolves `MqQHRl7mQQ0z8QdT`
- In Main, `Second Alternate Needed? [0] -> Library Sha (ASK 422a) -> Alternate Pass Call` (`n8n-nodes-base.executeWorkflow`) sets:
  ```json
  "workflowId": { "__rl": true, "mode": "id", "value": "MqQHRl7mQQ0z8QdT" }
  ```
- Because no explicit `versionId` is pinned, n8n `Execute Workflow` **always executes `MqQHRl7mQQ0z8QdT`'s currently published active version** (`activeVersionId: aad0ad9c-ecc7-49a1-9079-57a065d9ec74` on live Phase 2+3A), **even when Main is invoked in draft/test mode via `/webhook-test/oracle-debate-v1`**.

### 2.2 Staging Matrix & Critical Live Cross-Version Hazard
Package B (`wf_main_phase4_3b_candidate.json`, `wf_child_phase4_3b_candidate.json`) is **stacked on Package A (`2A/2B/2C`)**:
- **If Main Package B is staged in draft ONLY (while Child `MqQHRl7mQQ0z8QdT` stays on published `aad0ad9c`):**
  - `aad0ad9c` Child stubs (`lastIndexOf('\n/*MAP*/')` / `lastIndexOf('\n/*END*/')`) still parse Package B's `pass.lib` (`Shared Library` sha `79bfc276fca02551`) without crashing (verified locally: `L=3946`, `M=82`).
  - **HOWEVER**, in `aad0ad9c`, `R2 Alt Reread Build` is hardcoded raw JS (bypasses `Shared Library`, so **`1B` does NOT run on R2 Alt**), and `R2 Alt Judge Enforcer Retry Needed?[1]` routes straight to `R2 Alt Judge Enforcer Record` (bypasses `R2 Alt Judge Enforcer Resend Build`, so **`1C` does NOT run on R2 Alt**).
- **HAZARD if Child Package B is published while Main Live (`66ba992d`) is still pre-Package-A:**
  - `wf_child_phase4_3b_candidate.json` includes Package A `2A`, so 15 Child stubs require `\n/*MIDX*/\n` and `\n/*LIDX*/` in `pass.lib`.
  - Live Main (`66ba992d`, `Shared Library` sha `fb8658437cad8fbf`) has **no `/*MIDX*/`/`/*LIDX*/`**. Publishing Child Package B while live Main (`66ba992d`) can still accept real debates **will break any live debate that enters R2 Alt** (`pkgLIB: the Shared Library holds no entry for ...`).

### 2.3 Clean Execution & Revert Sequence (Respecting Operator Order `3, 2, 4, 1`)
Because Step `2` (Package B §27 dry regrade) precedes Step `1` (Package A live deploy) in `3, 2, 4, 1`:
1. **Pause/drain live debate queue (`0` active executions on `moMxiV4Irg1uRBZN`)** before touching `MqQHRl7mQQ0z8QdT` (eliminates any `66ba992d` <-> Package A/B child mismatch).
2. **Stage Package B (which temporarily brings Package A `2A/2B/2C` + Package B `1A/1B/1C`):**
   - Load `candidate/wf_main_phase4_3b_candidate.json` into Main draft (invoke via `/webhook-test/oracle-debate-v1`, or temporarily publish during the drained window if preferred) **and** load & publish `candidate/wf_child_phase4_3b_candidate.json` to `MqQHRl7mQQ0z8QdT` so `Alternate Pass Call` exercises `1A`, `1B`, and `1C` inside R2 Alt.
   - Verify `Library Check` & `Library Sha (ASK 422a)` (`Shared Library` sha `79bfc276fca02551`, MAP sha `5e2da81c9097eebd`).
3. **Run the §27 dry regrade** (Section 3) and inspect `debate_replay_judgments`.
4. **Clean Revert before resuming any live queue (unless Step `1` / final deploy is immediately approved):**
   - Revert **Package B -> Package A** on both Main and Child using `candidate/revert_phase3b_prompts.json` (restores `jsCode` + `connections`).
   - Revert **Package A -> Live (`66ba992d` / `aad0ad9c`)** on both Main and Child using `candidate/revert_phase4_efficiency.json` (or, if only Main draft was edited and Child was published for the test, republish Child back to `aad0ad9c` / `live_snapshots/wf_child_live_draft_90938225.json`!). Confirm active versions match `66ba992d` (`fb8658437cad8fbf`) and `aad0ad9c` before unpausing queue.
   - *(Note on Step `1` interaction: because Package B stacks cleanly on Package A, if Step `2` passes and the operator approves both Package A + B live deploy later, Step `1` + Package B live deploy can be evaluated cleanly; until then, always restore `66ba992d` + `aad0ad9c` after the test window.)*

---

## 3. Recommended Stored Run Token & 5-Run Comparison

### 3.1 Five-Run Coverage Matrix (from `inputs/runs_5_*.json` & `replay/phase3b_prompts_replay_report.md`)

| Run Token | Debaters (`D` / `C`) | Transcript Chars (Orig Cost) | Panel -> Alt (R1) | **R2 Alt (R2)** | `1A` (`E-ANS` checks) | `1B` (`E-REREAD` SB: Panel / Alt) | `1C` `MEETS->MISSES` (P / A) | `1C` `MISSES/FAILS->MEETS` (P / A) |
|---|---|---|---|---|---|---|---|---|
| **`ODV1-42528-dqwbcshc`** | `hydrogen` / `spark` | `301,465` (`$11.19`) | `qwen4max, sol, sol62` -> `chatgpt`, `sonnet` | **YES (`sonnet` R2 for `qwen4max`, plus `sol` reached R2)** | `155` (`117` P / `38` A) | `17` (`12` P / `5` A) | `6` (`5` P / `1` A) | `15` (`13` P / `2` A) |
| `ODV1-41822-nnfywk74` | `spark` / `sonnet` | `124,493` (`$4.64`) | `chatgpt, sol, sol62` -> `qwen4max`, `argon`, `gemini` | **NO (0)** | `206` (`132` P / `74` A) | `34` (`18` P / `16` A) | `20` (`12` P / `8` A) | `7` (`0` P / `7` A) |
| `ODV1-42373-tg0w4edj` | `opus` / `sonnet` | `209,042` (`$10.12`) | `sol, sol62, spark` -> `chatgpt` | **NO (0)** | `237` (`179` P / `58` A) | `7` (`0` P / `7` A) | `11` (`7` P / `4` A) | `8` (`8` P / `0` A) |
| `ODV1-43103-gkg7el4e` | `hydrogen` / `spark` | `234,877` (`$7.54`) | `qwen4max`(403)->`sonnet`, `sol`, `sol62` -> `chatgpt` | **NO (0)** | `88` (`65` P / `23` A) | `10` (`8` P / `2` A) | `10` (`9` P / `1` A) | `2` (`2` P / `0` A) |
| `ODV1-42071-uclot7fi` | `sol62` / `sonnet` | `161,055` (`$4.88`) | `gemini, qwen4max, spark` -> `argon` | **NO (0)** | `88` (`58` P / `30` A) | `33` (`18` P / `15` A) | `4` (`4` P / `0` A) | `18` (`9` P / `9` A) |

### 3.2 Winner: **`ODV1-42528-dqwbcshc`**
- **Why `ODV1-42528-dqwbcshc` is the ONLY single stored run covering all 6 targets:**
  1. **R2 Alt:** The **only** stored run among the 5 that actually entered Round 2 Alternate (`sonnet` retried for `qwen4max` after `chatgpt` failed gate with 3 uncured items; `sol` also hit R2).
  2. **Panel + Alt:** All 3 panel seats (`qwen4max`, `sol`, `sol62`) + R1 Alternates (`chatgpt`, `sonnet`).
  3. **Bidirectional `1C` (`pkgES2`):** `21` `E-ANS` `DISAGREE`s (`6` `MEETS->MISSES` + `15` `MISSES/FAILS->MEETS`), with **both directions represented in BOTH Panel (`5` / `13`) and Alt (`1` / `2`)**.
  4. **`1B` (`Reread Build` hygiene):** `17` `E-REREAD` send-backs (`12` panel + `5` alt) and `52` `send_backs_with_right`.
  5. **`1A` (`RULE E-ANS` Commitment 8):** `155` `E-ANS` checks (`117` panel + `38` alt) on `D=hydrogen`.
  6. **Panel compatibility (`panel_expected`):** Initial panel `['qwen4max', 'sol', 'sol62']` matches the most recent run `ODV1-43103-gkg7el4e` (`D=hydrogen, C=spark`, 2026-11-27).
- **Cost & runtime expectation:** The `$11.19` figure was the full original run cost (including 8 debate rounds `D1..C4`, Synthesis, Diagnostic, Verdict, QR, and Single Judge). On `regrade_dry: true` (with `question_trial` omitted), all 8 rounds, Synthesis, Diagnostic, Verdict, QR, and Single Judge are **skipped** — only quotes/L2/close checks + Panel/Enforcer/Alt/R2 Alt run.
- **Cheaper fallback (only if R2 Alt is excluded):** `ODV1-41822-nnfywk74` (`$4.64` orig, `124k` transcript chars, `27` `1C` `DISAGREE`s + `34` `1B` `E-REREAD`s + `Panel + Alt`, `0` R2 Alt; note `panel_expected` `['chatgpt', 'sol', 'sol62']` must match current `odv1_judge_order`).

---

## 4. Preflight, Execution & Verification Checklist

1. **Preflight SQL (read-only) before firing webhook — confirm exact `defender_profile`, `challenger_profile`, and `panel_expected`:**
   ```sql
   SELECT id, run_token, topic, defender_engine, defender_profile, challenger_engine, challenger_profile, panel_expected
   FROM debate_results
   WHERE run_token = 'ODV1-42528-dqwbcshc';

   SELECT version, panel, alternate
   FROM odv1_judge_order
   ORDER BY version DESC
   LIMIT 1;
   ```
   *(Verify the first 3 non-debater-family seats from `odv1_judge_order` matching `Accept Final` sort to `panel_expected = ['qwen4max', 'sol', 'sol62']`, or `Regrade Load` will refuse cleanly with `saved panel [...] differs from the derived panel [...]`.)*

2. **Webhook POST Body (fill `<defender_profile>` and `<challenger_profile>` from Preflight SQL):**
   ```json
   {
     "regrade_run_token": "ODV1-42528-dqwbcshc",
     "regrade_dry": true,
     "rulebook": "current",
     "topic": "Did Christ have a biological father?",
     "defender": { "engine": "hydrogen", "profile": "<defender_profile>" },
     "challenger": { "engine": "spark", "profile": "<challenger_profile>" }
   }
   ```
   *(Note: if `Regrade Load` or `Respond Accepted` returns immediately, track completion in n8n Executions until `Replay Done` finishes.)*

3. **Post-Run Verification SQL (read-only):**
   ```sql
   SELECT id, run_token, judge_seat, judge_api_model, verdict_tag, rulebook, exec_id, created_at
   FROM debate_replay_judgments
   WHERE run_token = 'ODV1-42528-dqwbcshc'
   ORDER BY created_at DESC
   LIMIT 6;

   -- Confirm zero production judgment/result mutations:
   SELECT count(*) AS prod_judgments FROM debate_judgments WHERE debate_id = 'e0e528d8-0afa-4928-b2f9-d821952c91d6';
   ```
   Also inspect the n8n execution tree of `moMxiV4Irg1uRBZN` (and child `MqQHRl7mQQ0z8QdT` if R2 Alt fires) to confirm:
   - `* Judge Enforcer Resend Build` ran cleanly (`ers_s2: true` on bidirectional `E-ANS` `DISAGREE`s, zero ASK 456 / 516b errors).
   - `* Reread Build` injected per-call matched `POINTS AT ISSUE` and `THE FIRST READING` (`1B`) without breaking `[THE ROUNDS IN FULL: ...]` (`ASK 516b`).
   - `1A` (`RULE E-ANS` Commitment 8) fired symmetrically in `* Judge Enforcer Build`.
   - `Replay Done` recorded exactly `3` rows to `debate_replay_judgments`.
