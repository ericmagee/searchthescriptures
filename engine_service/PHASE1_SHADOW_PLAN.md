# Phase 1 Fail-Open Shadow Dual-Run Plan (`engine_service/`)

This design wires `engine_service/` alongside live `ORACLE_DEBATE_V1` (`moMxiV4Irg1uRBZN`, `wf_main_pkgB_readback.json`) and child `Alternate Pass` (`MqQHRl7mQQ0z8QdT`, `wf_child_pkgB_readback.json`) for Phase 1 dual-run verification (`candidate/rec1_extraction_blueprint.md` §4 Phase 1 & §5) with **zero live verdict-path latency** and **instant 1-click rollback (`ASK 445`)**.

---

## 1. Zero Verdict-Path Latency Guarantee

During live runs and `regrade_dry: true` runs, inline synchronous HTTP calls inside upstream Code nodes (`Panel Check`, `Assume Check Build`, `Judge Enforcer Resend Build`, `Judge Enforcer Record`, `Reread Build`, `Reread Record`, `Send Back Build`) would add network latency (or up to HTTP timeout on stalls) **and** introduce dual-input join hazards on multi-branch nodes (`Reread Record` receives both `Reread Needed?[1]` and `Reread Call openrouter[0]`; `Judge Enforcer Record` receives `Judge Enforcer Needed?[1]`, `Judge Enforcer Resend Needed?[1]`, and `Judge Enforcer Resend Call openrouter[0]`).

To achieve **strictly `0 ms` latency risk** on the authoritative verdict and DB-commit path:

1. **All authoritative n8n nodes stay intact and primary.** Downstream edges (`Panel Check -> Reserve Needed?`, `Assume Check Build -> Close Group Batch Build`, `Reread Build -> Reread Needed?`, `Reread Record -> Gate Build`, `Judge Enforcer Resend Build -> Judge Enforcer Resend Needed?`, `Judge Enforcer Record -> Send Back Build`, `Send Back Build -> Send Back Needed?`) are **never modified** in Phase 1 shadow mode.
2. **Exact n8n Hook Points (Post-Verdict Terminal Fan-Out):**
   - **Live path in `moMxiV4Irg1uRBZN`:** attach a secondary edge from **`Panel Done`** (fires *only after* `Alternate Merge -> Dry?[1] -> Record Substitution -> ... -> Write Enforcer Log -> Derive Outcome` has already written the verdict and final `debate_results` outcome).
   - **Dry-regrade path in `moMxiV4Irg1uRBZN`:** attach a secondary edge from **`Replay Done`** (fires *only after* `Alternate Merge -> Dry?[0] -> Replay Rows -> Write Replay` has already written `debate_replay_judgments`).
   - **Non-blocking Child Pass option (`MqQHRl7mQQ0z8QdT`):** `R2 Alt *` nodes run inside Child whenever `Alternate Pass Call` (`executeWorkflow`, currently `waitForSubWorkflow: true`) executes. For zero Main verdict latency on R2 Alt, Child attaches its parallel shadow branch off a thin terminal node after `Accept Final` **or** invokes a dedicated `Phase 1 Shadow Telemetry` sub-workflow with `waitForSubWorkflow: false`.

---

## 2. Minimal Fail-Open Shadow Branch Topology

Attached off `Panel Done[0]` and `Replay Done[0]` in `moMxiV4Irg1uRBZN`:

```
Panel Done[0] ─┐
               ├─▶ Shadow Gate? (IF: $('Init Seats').first().json.shadow_dual_run === true)
Replay Done[0] ┘        │ [true]
                        ▼
               Shadow Collect Phase 1 (Code node, ASK 456 declared inputs)
                 - Builds request envelopes for all executed Phase 1 handlers:
                   * panel-check (passes now_iso = n8n sub.at when substituted)
                   * assume-check-build
                   * reread-build + reread-record (panel & alternate when executed; passes now_iso)
                   * resend-build + es2-adjudicate (panel & alternate when executed)
                   * sendback-extract (filter_disagreements / read_verdict_lines)
                        │
                        ▼
               Shadow Dispatch (SplitInBatches / loop -> Shadow HTTP Execute)
                 - n8n-nodes-base.httpRequest (v4.3)
                 - POST ${ENGINE_SERVICE_URL}/v1/execute/{{ $json.handler }}
                 - Headers: Authorization: Bearer <ENGINE_AUTH_TOKEN>
                 - timeout: 5000 ms | retryOnFail: false | onError: continueRegularOutput
                        │
                        ▼
               Shadow Compare & Audit Filter (Code node)
                 - Fails open on any HTTP error / timeout / non-200 / schema_version mismatch:
                   logs WARN summary, NEVER throws, NEVER blocks execution.
                 - Compares canonicalJson(response.data) === canonicalJson(n8nNodeOutput)
                   (excluding volatile `at` only when clock injection is unavailable).
                 - Emits 1 compact summary row ONLY on mismatch or transport failure,
                   plus optional sample telemetry when S.shadow_log_ok === true.
                        │
                        ▼
               Shadow Audit Log (n8n-nodes-base.httpRequest v4.3)
                 - POST https://bhffmkginddovmdcpnty.supabase.co/rest/v1/rpc/log_audit_event
                 - Credential: Supabase account (service_role, per ASK 466)
                 - timeout: 5000 ms | retryOnFail: false | onError: continueRegularOutput
                 - Payload: { p_event: "PHASE1_SHADOW_COMPARE", run_token, mismatches, sha256s }
                 - Strict Rulings 382/383 hygiene: no judge prompts, corpus, or drift_guards copied.
```

---

## 3. Handler Input Collector Matrix (Observed Upstream Node Map)

All upstream node names read inside `Shadow Collect Phase 1` must be pre-declared in line 1 (`if (false) { $("..."); ... }`) to satisfy **ASK 456 Read-Line Gate** (`operational_doc` / manual §15) and checked with `.isExecuted` before calling `.first()` / `.all()`:

| Handler Endpoint | Scope(s) | Guard (`isExecuted`) | Upstream Nodes Collected | Authoritative Parity Target |
| :--- | :--- | :--- | :--- | :--- |
| `/v1/execute/panel-check` | `panel` | `$('Panel Check').isExecuted` | `Init Seats`, `Panel Build`, `QR Merge`, `Resolve Seats`, `Panel Judge 1..3 openrouter` | `$('Panel Check').all().map(x => x.json)` |
| `/v1/execute/assume-check-build` | `panel` | `$('Assume Check Build').isExecuted` | `Init Seats`, `Resolve Seats`, `Regrade Load`, `Final Output` | `$('Assume Check Build').all().map(x => x.json)` |
| `/v1/execute/reread-build` | `panel`, `alternate` | `$('Reread Build')` / `$('Alt Reread Build')` | `(Alt )Send Back Record`, `(Alt )Judge Enforcer Build` | `$('(Alt )Reread Build').all().map(x => x.json)` |
| `/v1/execute/reread-record` | `panel`, `alternate` | `$('Reread Record')` / `$('Alt Reread Record')` | `(Alt )Reread Build`, `Reread Call openrouter`, `(Alt )Send Back Build`, `now_iso` | `$('(Alt )Reread Record').first().json` |
| `/v1/execute/resend-build` | `panel`, `alternate` | `$('Judge Enforcer Resend Build')` / `Alt ...` | `(Alt )Judge Enforcer Retry Build/Call`, `(Alt )Judge Enforcer Build/Call` | `$('(Alt )Judge Enforcer Resend Build').all().map(x => x.json)` |
| `/v1/execute/es2-adjudicate` | `panel`, `alternate` | `$('Judge Enforcer Resend Call openrouter')` / `Alt ...` | `s2_build`, `s2_responses`, pre-ES2 `enf428_rows` | Post-ES2 `$('(Alt )Judge Enforcer Record').first().json.enf428` |
| `/v1/execute/sendback-extract` | `panel`, `alternate` | `$('Send Back Build')` / `Alt ...` | `Enforcer Record`, `Judge Enforcer Record`, `Panel Cure Check` | `$('(Alt )Send Back Build')` `dis` & `__RL.readStored` |

*R2 Alternate parity (`MqQHRl7mQQ0z8QdT`)* collects the matching `R2 Alt *` nodes (`R2 Alt Send Back Record`, `R2 Alt Judge Enforcer Build`, `R2 Alt Reread Build`, `R2 Alt Reread Record`, `R2 Alt Judge Enforcer Resend Build`, `R2 Alt Judge Enforcer Record`, `R2 Alt Send Back Build`) in a mirror terminal hook on Child.

---

## 4. Rollback Switch & Cutover Gate

### Three-Tier Instant Rollback
1. **Runtime Feature Flag (`0` workflow edits, immediate):** Set `shadow_dual_run: false` in `Init Seats` (or omit `shadow_dual_run` in webhook body / `Dry Run Config`). `Shadow Gate?` routes cleanly to no-op.
2. **n8n Node Disable (reversible draft/publish):** Set `disabled: true` on `Shadow Gate?` (or remove the 2 edges leaving `Panel Done[0]` and `Replay Done[0]`). Authoritative nodes and connections are unchanged.
3. **ASK 445 Byte-for-Byte Revert Patch (`revert_phase1_shadow.json`):** Snapshot pre-patch `nodes` + `connections` SHA-256 (`Panel Done`, `Replay Done`) so a single local script or `update_workflow` call restores exact pre-shadow workflow JSON.

### Gate to Exit Shadow Mode (Proceeding to Phase 1 Cutover)
- **Zero handler mismatches** (`match === true`, identical `output_sha256` against canonical n8n outputs) across **at least 2 full `regrade_dry: true` runs** plus live traffic exercising Panel + Alternate + R2 Alternate, `E-ASSUME`, `E-REREAD`, and `pkgES2` paths.
- **Zero `check:neutrality` regressions** (Rulings 382/383 CI audit remains `violations: []`).
- **Contract pinning verified:** every logged shadow call confirms `headers['x-schema-version'] === '2026-11-28.phase0.v1'`.
