# Scoped Speed Enhancement Blueprint (`Item 7a`): Safe Parallelization of `QR` & `batchSize: 1` Enforcer Batches

**Scope & Constraints:** Strictly read-only design against live Package B snapshots ([wf_main_pkgB_readback.json](file:///c:/Users/ericm/My%20Drive/Claude.ai/Debate_Engine/live_snapshots/wf_main_pkgB_readback.json), `moMxiV4Irg1uRBZN`, `426` nodes, `settings.executionOrder: "v1"`; and [wf_child_pkgB_readback.json](file:///c:/Users/ericm/My%20Drive/Claude.ai/Debate_Engine/live_snapshots/wf_child_pkgB_readback.json), `MqQHRl7mQQ0z8QdT`, `155` nodes). Zero `Shared Library` edits, zero prompt/`max_tokens`/`retryOnFail` changes, zero `Panel Tokens` / `Salvage Tokens` (`ASK 632`) schema changes, exact output parity, and trivial 1-step rollback.

---

## 1. Executive Summary of Verified Bottlenecks

Main already runs most multi-item HTTP nodes concurrently (`options.batching` omitted/`null`, `httpRequest` v4.3 `Promise.all` item loop) -- including `Enforcer Group Batch Call openrouter`, `Close Group Batch Call openrouter`, `Close Group Retry Call openrouter`, `Reread Call openrouter`, `Alt Reread Call openrouter`, `Send Back Call openrouter`, `Gate Call openrouter`, `Accept Call openrouter`, `QR Ask` (`3` judges), and `QR Follow Ask` (`3` judges) -- plus `Panel Judges Parallel` and `Early Alternate`.

Two clean, low-risk sequential bottlenecks remain:

1. **Part 1 (`7a-1`) -- `10` HTTP Request v4.3 nodes pinned to `batchSize: 1` (`7` Main + `3` Child):**
   Explicit `options.batching = {"batch":{"batchSize":1,"batchInterval":0}}` forces strictly 1-at-a-time HTTP execution even though every downstream consumer matches responses positionally (`B[i]` <-> `R[i]`) just like the already-concurrent `batching: null` nodes. In Child `43289`, `R2 Alt Judge Enforcer Call openrouter` serialized `7` calls over **`97.0s`** (`2026-11-29T04:20:02.132Z` -> `04:21:39.124Z` in [enforcer_log.json](file:///c:/Users/ericm/My%20Drive/Claude.ai/Debate_Engine/inputs/audit_43279/enforcer_log.json)).
2. **Part 2 (`7a-2`) -- Question Round `D -> C` serialization in BOTH passes (`QR Answer` and `QR Follow`):**
   `QR Answer D` (`1`–`3` HTTP calls) runs completely before `QR Answer C` (`1`–`3` HTTP calls), and `QR Follow D` runs completely before `QR Follow C`, despite zero data dependency between `D` and `C` in either pass. Crucially, because `main.settings.executionOrder === "v1"`, splitting `D` and `C` into two parallel Switch/Graph branches joined by `Merge` still executes branch 0 then branch 1 sequentially inside n8n! True concurrency under `executionOrder: "v1"` requires batching same-provider `D + C` items into **one** `httpRequest` v4.3 execution (`QR Answer` / `QR Answer D anthropic` for Pass 1; `QR Follow D openrouter` / `QR Follow D anthropic` for Pass 2).

---

## 2. Part 1 (`7a-1`): Unserialize the `10` `batchSize: 1` Enforcer / Retry / Resend Nodes

### Exact Affected Nodes

| Scope | Node Name | Node ID | Current `options.batching` | `retryOnFail` | `onError` | Downstream Positional Consumers |
|---|---|---|---|---|---|---|
| Main | `Alt Judge Enforcer Call openrouter` | `36e473bb-24c5-533e-af50-58c34c24c2e8` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `false` | `continueRegularOutput` | `Alt Judge Enforcer Retry Build` (`B[i]`/`R0[i]`), `Alt Judge Enforcer Resend Build`, `Alt Judge Enforcer Record` |
| Main | `Alt Judge Enforcer Retry Call openrouter` | `ad508ba4-8ae2-adce-b758-8dab946c4387` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `Alt Judge Enforcer Resend Build` (`RB`/`RR[k]`), `Alt Judge Enforcer Record` |
| Main | `Alt Judge Enforcer Resend Call openrouter` | `fc93d11b-64c2-4f46-a252-415fb5f40ae8` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `Alt Judge Enforcer Record` (`__s2B`/`__s2R` matched positionally) |
| Main | `Judge Enforcer Retry Call openrouter` | `0f4b8ecb-0145-1359-ac3e-33dccd8116e9` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `Judge Enforcer Resend Build` (`RB`/`RR[k]`), `Judge Enforcer Record` |
| Main | `Judge Enforcer Resend Call openrouter` | `5d74852e-2903-42a3-9def-c175ebef606b` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `Judge Enforcer Record` (`__s2B`/`__s2R`) |
| Main | `Enforcer Retry Call openrouter` | `acfac834-061c-45e2-bdd6-699a185d2874` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `Enforcer Resend Build` (`RB`/`RR[k]`), `Enforcer Record` |
| Main | `Enforcer Resend Call openrouter` | `9a5a1537-08da-493f-9ef1-47d95990306b` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `Enforcer Record` (`__s2B`/`__s2R`) |
| Child | `R2 Alt Judge Enforcer Call openrouter` | `771628d2-8c3d-5be4-af0c-f4e8a8f054b0` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `false` | `continueRegularOutput` | `R2 Alt Judge Enforcer Retry Build`, `R2 Alt Judge Enforcer Resend Build`, `R2 Alt Judge Enforcer Record` |
| Child | `R2 Alt Judge Enforcer Retry Call openrouter` | `18f711f4-6534-5bc1-a3ed-92594cafa7b9` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `R2 Alt Judge Enforcer Resend Build`, `R2 Alt Judge Enforcer Record` |
| Child | `R2 Alt Judge Enforcer Resend Call openrouter` | `b9bbb7be-a3e9-440d-a2bb-1e5014bf8685` | `{"batch":{"batchSize":1,"batchInterval":0}}` | `true (3, 10000)` | `continueRegularOutput` | `R2 Alt Judge Enforcer Record` |

### Exact Patch & Safety Basis
- **Change:** Delete `parameters.options.batching` on all `10` nodes (matching sibling `Enforcer Group Batch Call openrouter`, `Close Group Batch Call openrouter`, `Reread Call openrouter`, `Alt Reread Call openrouter`, and `R2 Alt Reread Call openrouter`, all of which have `options: {"timeout": 900000}` and `batching: null`).
  - *Conservative alternative if OpenRouter 429 bursts appear:* set `batchSize: 4, batchInterval: 0` instead of deleting `batching` (cuts Child's `7`-item `R2 Alt Judge Enforcer Call openrouter` from `7` sequential waves to `2` waves; full removal cuts it to `1` wave).
- **Order & Error Parity:** In n8n `httpRequest` v4.3 with `onError: "continueRegularOutput"`, multi-item output preserves input array order `[0..n-1]`, matching every downstream `B.forEach((b, i) => ... R[i])` consumer. Leave `retryOnFail`, `timeout: 900000`, `jsonBody`, and `Shared Library` completely untouched.
- **Rollback:** Restore `parameters.options.batching = {"batch":{"batchSize":1,"batchInterval":0}}` on the `10` node IDs.

---

## 3. Part 2 (`7a-2`): Question Round `D + C` Unified Same-Route Batching

### Current Wiring (Observed in `wf_main_pkgB_readback.json`)
- **Pass 1:** `QR Final` -> `QR Answer D Build` -> `QR Answer D Route` -> (`QR Answer D anthropic` | `QR Answer` [OpenRouter] | bypass `[2]`) -> `QR Answer D Done` -> **`QR Answer C Build`** -> `QR Answer C Route` -> (`QR Answer C anthropic` | `QR Answer C openrouter` | bypass `[2]`) -> `QR Answer C Done` -> `QR Follow Build`.
- **Pass 2:** `QR Follow Final` -> `QR Follow D Build` -> `QR Follow D Route` -> (`QR Follow D anthropic` | `QR Follow D openrouter` | bypass `[2]`) -> `QR Follow D Done` -> **`QR Follow C Build`** -> `QR Follow C Route` -> (`QR Follow C anthropic` | `QR Follow C openrouter` | bypass `[2]`) -> `QR Follow C Done` -> `QR Merge`.
- **Verified Independence & Identical HTTP Configs:**
  - `QR Answer C Build` reads only `QR Final` (`Regrade Load`, `Final Output`, `Panel Build`); zero reads of `QR Answer D*`. `QR Follow C Build` reads only `QR Follow Final`; zero reads of `QR Follow D*`.
  - `QR Answer` and `QR Answer C openrouter` have identical OpenRouter credentials, headers, and `jsonBody` expressions (likewise `QR Follow D/C openrouter`, and `D/C anthropic` pairs).
  - `Panel Tokens` & `Salvage Tokens` (`ASK 632`) check `$(nodeName).isExecuted` across all existing node names, and `D1..C4`/`Send Back` `jsonBody` `XR` lookup lists reference `"QR Answer"`.

### Exact Zero-Regression Parallel Wiring (`0` New Nodes, `0` Rewires, Zero `Merge` Nodes, Zero `executionOrder` Change)
Because `executionOrder: "v1"` runs Switch branches sequentially, parallelize `D + C` **inside** the existing primary HTTP node whenever both sides share a route (e.g., `openrouter` + `openrouter`, as in `43279`: `hydrogen` + `spark`), and fall back automatically to the existing sequential `D -> C` path on rare mixed-provider (`anthropic` + `openrouter`) debates. Per `@forensics-judges`'s `#165` refinement, this requires **`0` new nodes and `0` connection changes** (`8` standalone inline Code nodes; `0` `Shared Library` changes):

1. **Pass 1 (in-place inside `QR Answer D Build`, `QR Answer D Done`, `QR Answer C Build`, `QR Answer C Done`):**
   - `QR Answer D Build` reads `$('QR Final').all()` and computes both Defender `D` (`rD`) and Challenger `C` (`rC`) item lists:
     - **Same active route** (`rD === rC` in `{'anthropic','openrouter'}`, OR one side skipped and the other active): emit `[...D, ...C]` tagged `{batch: true, route: activeRoute, side, k, body, d_skip, c_skip}` -> existing `QR Answer D Route` routes ALL active items in `1` concurrent HTTP batch through existing **`QR Answer D anthropic`** (`OUT[0]`) or **`QR Answer`** (`OUT[1]`).
     - **Both skipped**: emit `[{json:{route:'skip', side:'defender', why: d_skip, batch:true, c_skip}}]` -> `OUT[2]` bypass directly to `QR Answer D Done`.
     - **Mixed active providers** (`rD !== rC`, both active): emit only `D`'s items (`batch: false`) -> exact legacy sequential `D -> C` path.
   - `QR Answer D Done`: if `B[0].batch === true`, splits `R = $input.all()` positionally by `b.side` (`'defender'` vs `'challenger'`) against active `B` items, emits exact `dd` plus `_cd: {side:'challenger', route:rC, answers:cAns, ...(c_skip?{skip:c_skip}:{})}` (`QR Follow Build` and `QR Merge` only read `.side`, `.route`, `.answers`, `.skip`); if `batch: false`, executes unchanged legacy D-only logic.
   - `QR Answer C Build`: if `$('QR Answer D Done').first().json._cd` is present, immediately returns `[{json:{route:'skip', precomputed:true}}]` -> existing `QR Answer C Route` `OUT[2]` bypass (`0` HTTP calls); otherwise executes unchanged legacy C build.
   - `QR Answer C Done`: if `B[0].precomputed === true`, returns `[$('QR Answer D Done').first().json._cd]`; otherwise executes unchanged legacy C-done logic.
   - **Result:** `QR Follow Build` and `QR Merge` see the exact same `$('QR Answer D Done').first().json` and `$('QR Answer C Done').first().json` schemas; `Panel Tokens` & `Salvage Tokens` (`ASK 632`, `isExecuted`-gated) and `QR Answer` `XR` lookup lists remain 100% intact.

2. **Pass 2 (in-place inside `QR Follow D Build`, `QR Follow D Done`, `QR Follow C Build`, `QR Follow C Done`):**
   - Identical mirror using existing **`QR Follow D anthropic`** (`OUT[0]`) and **`QR Follow D openrouter`** (`OUT[1]`), handing `_cd` from `QR Follow D Done` through `QR Follow C Build` (`OUT[2]` bypass) -> `QR Follow C Done` -> `QR Merge`.

### Rollback
Restore the `jsCode` of those `8` inline Code nodes (`QR Answer D/C Build/Done`, `QR Follow D/C Build/Done`) from `wf_main_pkgB_readback.json` (`0` nodes added/deleted, `0` connection changes).

---

## 4. Inspected & Intentionally Excluded (Higher-Risk / Already Parallel)

- **Already concurrent (`batching: null`):** `Enforcer Group Batch Call openrouter`, `Close Group Batch Call openrouter`, `Close Group Retry Call openrouter`, `Reread Call openrouter`, `Alt Reread Call openrouter`, `R2 Alt Reread Call openrouter`, `Send Back Call openrouter`, `Gate Call openrouter`, `Accept Call openrouter`, `QR Ask`, `QR Follow Ask`, `Panel Judges Parallel`, `Early Alternate`.
- **Deferred (`Panel Cure 1 -> 2 -> 3`):** Each cure runs an `executeWorkflow` subworkflow (`Cure Call openrouter`, `c7366RPLb8vdMQg6`) with per-judge `FUM` retry loops (`FUM Needed? Panel 1..3`); parallelizing across `3` subworkflow calls under `executionOrder: "v1"` requires flattening `Panel Cure 1/2/3` into a single loop or multi-item subworkflow wrapper and is higher-risk than `7a`.
- **Never change globally:** `settings.executionOrder: "v1"` (changing workflow execution order globally alters traversal semantics across `426` nodes).

---

## 5. Verification Plan for `@builder` & `@grader` When Staged

1. **Diff Integrity:** Verify `Shared Library` (`sha16`), `Panel Tokens`, `Salvage Tokens`, `retryOnFail`, `timeout`, and all non-QR / non-`batching` nodes remain byte-identical to Revision 6 base.
2. **Parity Tests:**
   - Replay/mock `QR Answer D/C Build/Done` (and `QR Follow*` mirror) across all 4 regimes: (a) `openrouter`+`openrouter` (`6` items in `1` HTTP wave), (b) `anthropic`+`anthropic`, (c) mixed `anthropic`+`openrouter` (`batch:false` fallback), (d) partial/full `skip` (`0` HTTP calls, exact skip messages preserved), verifying byte-identical `QR Follow Build` and `QR Merge` outputs.
   - Verify `R2 Alt Judge Enforcer Call openrouter` (`7` items) and Main `batchSize: 1` targets preserve exact `[0..n-1]` item alignment under mixed `choices` + HTTP error items (`onError: continueRegularOutput`).
   - Verify `Panel Tokens` (`call_costs`) bills all `6` `QR Answer` / `QR Follow` items accurately under `n: "QR Answer"` / `n: "QR Follow D openrouter"` with `0` missing-node errors.
