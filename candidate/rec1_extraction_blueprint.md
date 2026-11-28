# Engine Service Extraction Blueprint (Recommendation 1)

**Status:** Read-only architecture blueprint (zero live workflow, Package A/B, or database edits).  
**Baseline:** Live main workflow `TRUTH - ORACLE_DEBATE_V1 (BB-4607)` (`moMxiV4Irg1uRBZN`, 426 nodes, `live_snapshots/wf_main_live_draft_90b28664.json`) and live child workflow `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, 155 nodes, `live_snapshots/wf_child_live_draft_90938225.json`).  
**Non-negotiable constraints:** Rulings 382/383 strictly symmetric (zero `drift_guards` / corpus / doctrine text in any judge, enforcer, send-back, reread, or extraction endpoint), §27 stored-run parity gates before cutover, and zero unapproved live deployments.

---

## 1. Complete Code-Node Inventory (195 Main + 60 Child = 255 Code Nodes)

### 1.1 Main Workflow (`moMxiV4Irg1uRBZN`, 426 Total Nodes)

Node type distribution: `195` Code, `131` HTTP Request, `53` IF, `28` Switch, `12` Execute Workflow (`10` -> `c7366RPLb8vdMQg6`, `1` -> `SX4ZWtgHNs96uBOo`, `1` -> `MqQHRl7mQQ0z8QdT`), `2` Google Drive, `1` Manual Trigger, `1` Webhook, `1` Set, `1` Respond to Webhook, `1` Wait.

Total Code-node source in JSON: **`2,841,275` chars** (`1,306,739` in `Shared Library` + `1,534,536` across the remaining `194` Code nodes; the `76` `Shared Library` `/*MAP*/` entries expand to **`10,516,799` rebuilt chars**).

| Category | Sub-bucket | Nodes | Raw Chars | Stubs / Raw | Extractable to External Service? | Representative Nodes |
|---|---|---:|---:|---:|---|---|
| **Pure Stateless JS Logic** | Judge / Synthesis / Diagnostic / Alternate Prompt Builders | 11 | 394,524 | 9 STUB / 2 RAW | **YES** (pure input JSON -> OpenRouter/LLM bodies) | `Panel Build` (162k), `Init with Guards` (34.9k), `Reserve Build` (29k), `Build Synthesis` (24k), `Build Independent Verdict` (129.7k), `Alternate Build`, `Early Alternate Build` |
| **Pure Stateless JS Logic** | Debate Round Prompt & Verse-Sheet Builders (`D1..C4`, `B`/`G`) | 17 | 232,738 | 14 STUB / 3 RAW | **YES** (deterministic prompt & sheet assembly) | `D1..D4 Build`, `C1..C4 Build`, `C1B..C4B Build`, `D2B..D4B Build`, `C3G Build`, `C4G Build` |
| **Pure Stateless JS Logic** | Verdict Parsers, Cure Normalizers, Recompute, Save & Markdown | 27 | 209,953 | 22 STUB / 5 RAW | **YES** (pure text parsing, math recompute, SQL/MD formatting) | `Format Markdown` (95.3k), `Build Save Body` (70.9k), `Panel Cure *`, `Cure *`, `Alternate Cure *`, `Alternate Merge *`, `Final Output`, `Synthesis/Diagnostic/Verdict Normalizer`, `SJ Re-ask Build/Pick` |
| **Pure Stateless JS Logic** | Round Extractors, `LAY` / `PRESS` / Quote Checkers | 21 | 205,658 | 19 STUB / 2 RAW | **YES** (deterministic regex/AST-like round validation) | `D1..D4 Extract`, `C1..C4 Extract`, `C1B..C4B Extract`, `D2B..D4B Extract`, `C3G/C4G Extract`, `D1 Check`, `Citation Scan`, `Cited Verses`, `Quote Compare/Report` |
| **Pure Stateless JS Logic** | Question Round Builders & Reply Parsers (`QR *`) | 15 | 139,594 | 0 STUB / 15 RAW | **YES** (pure prompt construction & reply extraction) | `QR Ask Build`, `QR Check`, `QR Final`, `QR Follow Build`, `QR Follow Final`, `QR Merge`, `QR Answer/Follow C/D Build & Done`, `QR Record Build` |
| **Pure Stateless JS Logic** | Enforcer / Send-Back / Gate / Reread / Assume Builders | 15 | 122,789 | 9 STUB / 6 RAW | **YES** (highest priority: Phase 1 target) | `Close Enforcer Build` (39.1k), `Enforcer Build` (32.3k), `Assume Check Build` (16.5k), `Judge Enforcer Build`, `Alt Judge Enforcer Build`, `Send Back/Gate/Late Gate/Reread Build` |
| **Pure Stateless JS Logic** | Enforcer / Send-Back / Gate / Reread / Assume Scorers (`* Record`) | 13 | 82,301 | 6 STUB / 7 RAW | **YES** (highest priority: Phase 1 target) | `Assume Check Record` (21.5k), `Close Enforcer Record` (19.8k), `Judge Enforcer Record`, `Send Back Record`, `Gate Record`, `Reread Record`, `Anticheat Record` |
| **Pure Stateless JS Logic** | L2 Supabase Query / Count / Gloss Planners | 16 | 47,643 | 11 STUB / 5 RAW | **YES** (pure URL/query-plan builders) | `L2 Count Plan` (30.7k), `L2 Gloss Plan`, `L2 Gloss Pages Plan`, `L2 Lexicon Plan`, `L2 Words Plan`, `D2..C4 Lexicon/Words Plan` |
| **Pure Stateless JS Logic** | Posture Acceptance (`Accept *`) | 5 | 10,747 | 5 STUB / 0 RAW | **YES** (`POSTURE` prompt/grader; note `Accept Final` sets `$execution.customData`) | `Accept Build`, `Accept Check`, `Accept Return Build`, `Accept DS Return Build`, `Accept Final` |
| **Pure Stateless JS Logic** | `Panel Check` Classifier | 1 | 8,564 | 0 STUB / 1 RAW | **YES** (pure JSON/HTTP error classifier + reserve trigger) | `Panel Check` |
| **Pure Stateless JS Logic** | Token & USD Cost Accumulators | 2 | 7,054 | 2 STUB / 0 RAW | **YES** (pure aggregation once upstream node usage dicts are passed) | `Panel Tokens`, `Salvage Tokens` |
| **Subtotal: Pure Logic** | | **143** | **1,461,759** | **90 STUB / 53 RAW** | | *(Note: Package A `2B` converts `Reread Build/Record` & `Alt Reread Build/Record` -> 94 STUB / 49 RAW)* |
| **n8n Orchestration Glue** | Cross-node collectors, routing prep, retry/batch selectors, `customData`, error stoppers | 49 | 66,759 | 2 STUB / 47 RAW | **NO (stays in n8n as thin glue)** | `Init Seats`, `Resolve Seats`, `Regrade Load`, `Alt Seated`, `Second Alternate?`, `Pass Accumulate`, `Panel Judges Prep/Collect`, `Panel Judge 1/2/3 openrouter`, `Panel Done`, `Failure Salvage`, `FUM Merge *` (5), `Enforcer/JE/AJE/CE/AC/ACh` call/batch/retry/resend/resume glue (19), `Dry Run Config`, `Fence Check`, `Check Save`, `Retrieval Check`, `Replay Done`, `Raise If Incomplete`, `Salvage Stop`, `Stop: Call Failed`, `Provider Removed Stop`, `Dry Failure Stop`, `SJ Off`, `Early Alternate Reply`, `Panel Failure Note` |
| **Data & Integrity Carriers** | `Shared Library` bundle + SHA-256 verifiers | 3 | 1,312,757 | 1 DATA / 2 CHK | **RETIRED** once stubs are extracted (`0` bytes in n8n) | `Shared Library` (1,306,739 chars), `Library Check` (2,825), `Library Sha (ASK 422a)` (3,193) |
| **MAIN TOTAL** | | **195** | **2,841,275** | **92 STUB + 1 DATA + 102 RAW** | **143 / 195 extractable (73.3% of nodes, 95.3% of non-library logic)** | |

### 1.2 Child Workflow `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, 155 Total Nodes)

Node type distribution: `60` Code, `47` IF, `37` Set, `8` HTTP Request, `2` Execute Workflow (`c7366RPLb8vdMQg6`), `1` Execute Workflow Trigger. Total Code-node chars: **`40,778`**.

| Category | Nodes | Raw Chars | Role & Extraction Path |
|---|---:|---:|---|
| **Pure Stateless JS Logic (`R2 Alt*`)** | 15 | 24,369 | `13` stubs (`R2 Alternate Build/Payloads/Cure Build/Cure Normalize/Merge/Merge Seat`, `R2 Alt Judge Enforcer Build/Record`, `R2 Alt Send Back Build/Record`, `R2 Alt Gate Build/Record`, `R2 Alt Late Gate Build`) + `2` standalone (`R2 Alt Reread Build`, `R2 Alt Reread Record`; unified into stubs by Package A `2B`). **100% duplicate of main's Panel/Alt logic parameterized by `seat_role='alternate'` and `R2` node names -> eliminated when extracted to service.** |
| **A379 History Pass-Throughs (`pass.h[...]`)** | 37 | 3,612 | `return $('Alternate Pass In').first().json.pass.h["<Node>"].items.map(...)`. Exist **only** because child runs in a separate n8n execution and cannot read main's `$('Node')` history. **Eliminated once child passes only a compact run-state object or main executes R2 via service.** |
| **n8n Orchestration & Integrity Glue** | 8 | 12,797 | `Library Check (ASK 422a)` (4,023), `Alternate Pass Entry` (95), `Alternate Pass Check` (1,412), `Alternate Pass Out` (1,780), `R2 Alt Seated` (1,060), `R2 Alt Judge Enforcer Retry Build` (3,466 STUB), `R2 Alt Judge Enforcer Resend Build` (548), `FUM Merge R2 Alternate` (413). |
| **CHILD TOTAL** | **60** | **40,778** | |

---

## 2. Why Extraction Solves Structural Bottlenecks

1. **Eliminates `Shared Library` (`1.31 MB`) parse/compile + `10.52 MB` `/*MAP*/` duplication:** Even after Package A (`2A`), n8n still stores a `1.35 MB` JSON string inside the workflow document, runs `new Function` dynamically on every node, and transmits `1.31 MB` of `pass.lib` + `37` `pass.h` node histories to `MqQHRl7mQQ0z8QdT` on every Round-2 alternate pass.
2. **Eliminates 3-way copy drift (`Panel` vs `Alt` vs child `R2 Alt`):** Today every fix in `Judge Enforcer`, `Send Back`, `Gate`, `Reread`, `Late Gate`, or `Alternate` must stay synchronized across up to 3 `/*MAP*/` variants and main+child `if(false){$()}` ASK 456 declarations. A single TypeScript module parameterized by `{ scope: 'panel' | 'alt1' | 'alt2' }` collapses 3 copies to 1 function.
3. **Unlocks real unit testing, TypeScript types, and static analysis:** No more regex-escaped JS inside JSON arrays (`\\n`, `\\"`), n8n nested `parameters.parameters` hazards, or `/*LIB*/` index fragility.

---

## 3. Runtime Comparison: Supabase Edge Functions vs. Dedicated Node.js/TS Service

| Dimension | Supabase Edge Functions (Deno) | Dedicated Lightweight Node.js / TypeScript HTTP Service (Fly.io / Cloud Run / VPS) |
|---|---|---|
| **Cold Start & Bundle** | Deno isolate cold start ~50–150 ms per function; bundling shared `REFP`/`__RL`/`LAY`/`PTS506` across multiple functions risks exceeding per-function bundle limits or duplicating imports across endpoints. | Single Node 20+ Fastify/Hono process with one compiled TypeScript package (`dist/`). Zero cold-start on always-warm 1-instance Cloud Run (`min-instances=1`) or small VPS/Fly machine; single in-memory `REFP`/rulebook load. |
| **Request / Response Payload Limits** | Supabase Edge Functions enforce a **2 MB** request/response memory/payload constraint in practice and **150s** idle/wall-clock limits (Free/Pro). Passing full 8-round transcripts (~180 KB) + 3 panel verdicts (~150 KB) + `Format Markdown` / `Build Save Body` payloads (~1–2 MB) approaches or hits body/memory caps. | Configurable body limit (e.g., `16 MB` JSON / `gzip`), V8 heap (`512 MB–1 GB`), deterministic synchronous sub-50 ms CPU execution per endpoint. |
| **Timeouts vs. n8n `httpRequest`** | Wall-clock timeout can trip on large multi-pass `LAY`/`REFP` regex scans or cold-boot spikes. | Sub-20 ms local CPU execution (no LLM calls inside service — n8n retains all OpenRouter/Anthropic/Gemini/Supabase HTTP calls or delegates only pure transforms). |
| **Local Offline Replay & §27 Parity** | Requires `supabase functions serve` / Deno runtime vs existing `node tools/replay_*.js`. | Runs natively in **Node.js** — the exact same V8 runtime n8n Task Runners and `tools/replay_*.js` already use! Zero Deno-vs-Node regex/Unicode drift. |
| **Auth & Security** | Built-in Supabase JWT/service-role header. | Shared HMAC/Bearer secret stored in n8n credential + Supabase Vault; private VPC or TLS endpoint; zero DB credentials needed if stateless. |

**Recommendation:** **Lightweight Node.js / TypeScript HTTP Service** (Hono or Fastify, single `POST /v1/<domain>/<op>` router, `Content-Encoding: gzip` support, `min-instances=1` on Cloud Run or Railway/Fly.io). Running on **Node 20+ V8** guarantees identical RegExp/Unicode/floating-point behavior to n8n during strangler-fig shadow testing and runs identically inside `tools/replay_*.js` with zero Deno port risk.

---

## 4. Strangler-Fig Migration Sequence

Principle: **n8n remains the workflow orchestrator and holds all external credentials (OpenRouter, Anthropic, Gemini, Supabase, Drive, Slack).** Every extracted step replaces a heavy Code node with:
1. A thin **Input Collector** Code node (or expression) gathering only the specific JSON fields needed from upstream `$()` nodes (typically 10–30 lines of glue).
2. One **`httpRequest` call** to the TS Engine Service (`POST /v1/...`, with `service_version` & `sha256` echoed in response headers).
3. Zero `Shared Library` reads in extracted nodes.

### Phase 0 — Service Foundation & Parity Harness (Zero Live Workflow Changes)
- Create `engine-service/` (TypeScript, strict mode, Vitest) exposing `GET /health` (returns git commit + library version) and strict Zod input/output schemas.
- Port core shared libraries first with zero behavior changes: `REFP` (`cite/verse` parser), `__RL` (`readLine`), `PTS506`, `WHL507`, `LAY`, `ECW`, `ECL`, `UND`, `ABS`, `PAB`, `MNP`, `IMP`, `B7`, `KSC`, `acx531*`, `dlu523*`, `wnOff390`, `rd386` (recompute).
- **Gate 0:** Run `vitest` against **all 5 stored runs** (`inputs/runs_5_*.json`) + Phase 2 (`61/61`) & Phase 3A (`28/28`) & Package A (`18/18`) fixtures; assert **100% canonical JSON byte-for-byte identity** against the existing V8 `Shared Library` rebuild outputs.

### Phase 1 — High-Churn Enforcer, Send-Back, Reread, Gate & Assume Pipeline (29 Main + 9 Child Nodes)
Target the exact subsystem that caused Phases 1–3A bugs first (highest defect density, zero LLM prompt coupling in Scorers):
1. **1A — Scorers & Classifiers (`* Record` + `Panel Check`):**
   - `Panel Check` (`POST /v1/panel/classify`)
   - `Assume Check Build` & `Assume Check Record` (`POST /v1/assume/build`, `/v1/assume/record`)
   - `Reread Build` & `Reread Record` (`Panel` + `Alt` + `R2 Alt` unified into `POST /v1/reread/build`, `/v1/reread/record`)
   - `Send Back Record` & `Gate Record` (`Panel` + `Alt` + `R2 Alt` unified into `POST /v1/sendback/record`, `/v1/gate/record`)
   - `Judge Enforcer Record`, `Close Enforcer Record`, `Anticheat Record`, `Enforcer Record`, `Judge Contradiction Record`
2. **1B — Enforcer & Send-Back Builders (`* Build`):**
   - `Judge Enforcer Build` (`Panel` + `Alt` + `R2 Alt`), `Send Back Build` (`Panel` + `Alt` + `R2 Alt`), `Gate Build` / `Late Gate Build` (`Panel` + `Alt` + `R2 Alt`), `Close Enforcer Build`, `Enforcer Build`, `Anticheat Build`, `Judge Contradiction Build`.
- **Gate 1 (Shadow / Dual-Run in n8n):** In a staged dry-run workflow copy, call the TS service in parallel alongside the existing stub/node and compare outputs with a strict `assertEqual(stubOut, serviceOut)` diff node across 2+ regrade runs before removing the stub JS.

### Phase 2 — Panel, Alternate, Cure, Verdict Recompute, Save & Markdown (37 Main + 6 Child Nodes)
1. `Panel Build`, `Reserve Build`, `Alternate Build` / `Early Alternate Build` / `R2 Alternate Build` (`POST /v1/judge/build-panel`, `/build-reserve`, `/build-alternate`).
2. `Cure Build/Check/Normalize`, `Panel Cure Build/Check/Normalize 1..3`, `Alternate Cure Build/Normalize`, `R2 Alternate Cure Build/Normalize`.
3. `Alternate Merge 1`, `Alternate Merge Seat`, `Alternate Merge` (`ERT` + `CPD`), `Panel Payloads`, `Alternate Payloads`, `R2 Alternate Merge*`, `R2 Alternate Payloads`.
4. `Final Output`, `Extract Independent Verdict`, `Extract Diagnostic`, `Build Save Body`, `Format Markdown`, `Replay Rows`, `Panel Tokens`, `Salvage Tokens`, `Synthesis/Diagnostic/Verdict Normalizer`, `SJ Re-ask Build/Pick`.
- **Note:** `Panel Build` (162 KB), `Build Independent Verdict` (130 KB), `Format Markdown` (95 KB), and `Build Save Body` (71 KB) alone remove **~458 KB** of raw node code and multiple MB of `/*MAP*/` rebuilds.

### Phase 3 — Debate Rounds, L2 Planners, Question Round & Posture (77 Main Nodes)
1. `Accept Build/Check/Return/DS Return/Final` (`POST /v1/posture/*`).
2. `D1..D4 Build/Extract/Check`, `C1..C4 Build/Extract`, `C1B..C4B Build/Extract`, `D2B..D4B Build/Extract`, `C3G/C4G Build/Extract`, `Citation Scan`, `Cited Verses`, `Quote Compare/Report`.
3. All `16` L2 planner nodes (`L2 Count/Gloss/Lexicon/Words Plan`, `D2..C4 Lexicon/Words Plan`).
4. All `15` Question Round nodes (`QR *`).
5. `Init with Guards`, `Build Synthesis`, `Build Diagnostic Prompt`.

### Phase 4 — Decommission `Shared Library` & Flatten Child `MqQHRl7mQQ0z8QdT`
- Once 0 stub nodes read `$('Shared Library')`, delete `Shared Library` (`1.31 MB`), `Library Check`, `Library Sha (ASK 422a)`, `pass.lib` transfer (`ASK 578`), and child `Library Check (ASK 422a)`.
- Because child `MqQHRl7mQQ0z8QdT` no longer needs `Shared Library` and its `15` `R2 Alt*` logic nodes are now `httpRequest` calls to the same TS service, replace the `37` `A379` `pass.h[...]` nodes with **one** typed `AlternatePassState` JSON object passed at `Alternate Pass In` (shrinking child from `155` nodes -> ~`35` nodes).

---

## 5. Verification & Cutover Gates (Per-Phase Mandatory Checklist)

1. **Canonical Byte-for-Byte Parity (Offline):**
   - For every extracted node `N`, collect live/reconstructed inputs from all **5 stored runs** (`ODV1-41822`, `42071`, `42373`, `42528`, `43103`) + edge/NULL/adversarial cases.
   - Assert `canonicalJson(service(input)) === canonicalJson(n8nNode(input))` (zero diffs on `prompt_sha256`, `ids`, `rr_dlu`, `cure_status`, `cure_reason`, `drv_uncured`, `verdict_raw` `[AUDIT]` lines, `saveBody`, `markdown`).
2. **Shadow Mode (Dual-Run in n8n Before Cutover):**
   - Route `n8nNode -> ShadowCompare` against `HTTP Service`: log any divergence, never alter live outputs during shadow week. Require **0 mismatches** across at least 2 full regrades (`regrade_dry=true`).
3. **Contract & Version Pinning:**
   - Every service response returns `x-engine-sha` and `schema_version`; n8n collector checks `schema_version === expected` and fails closed on HTTP non-200 or schema mismatch (matching existing `FAIL-CLOSED` discipline).
4. **Rulings 382/383 Static Audit:**
   - Automated CI test asserting zero imports or literals referencing `drift_guards`, `DG-`, `kb_sights`, or `kb_conclusions` exist inside any judge, enforcer, send-back, reread, gate, or assume endpoint (corpus/guards remain strictly isolated to `Init with Guards` / defender round endpoints).
5. **ASK 445 Instant Revert:**
   - Each phase ships as one reversible n8n patch (`patch_extract_phaseN.json` + `revert_extract_phaseN.json`). Keeping the original inline node / stub in a disabled shadow branch for 2 live runs allows 1-click rollback without touching the TS service.
