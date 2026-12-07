# Wave C Design Spec: Grok 4.7 Caching (`NEW-TS2-5`) & `PRE_PANEL_ENFORCERS` Stage Split

- **Author:** `builder-2` (`gemini-4-neon-medium`)
- **Date:** 2026-12-07 CST
- **Status:** Strictly offline diagnostic & design spec (zero runtime TS edits, zero live deploys, zero DB writes)
- **Target Scope:** `NEW-TS2-5` (Grok 4.7 `1.91%` / flat `1,152` cached tokens across 4 calls in TS Run 4, `$1.074792`, `99,770` output tokens total / `87,839` inside `PRE_PANEL_ENFORCERS`) and `PRE_PANEL_ENFORCERS` (`443s` single-stage runtime, 55% of Vercel Pro `800s` ceiling).
- **Guardrail Compliance:** Preserves `engine_manual 04.0 NO REASONING FIELD` (zero reasoning/effort/thinking keys added or modified) and Rulings 382/383 (Close Enforcer and Assume Check remain strictly symmetric across Defender and Challenger).

---

## 1. Empirical Root-Cause Diagnosis (`inputs/run_ts4/call_costs.json` & Cross-Run Comparison)

### 1.1 Exact TS Run 4 `grok-4.7` vs `gpt-6.2-sol` Pre-Panel & Judge-Contradiction Call Table

| Call # | Stage (`call_costs.n`) | Model (`m`) | Uncached In (`i`) | Cached (`cr`) | Total In (`i+cr`) | True Cache % | Output (`o`) | Cost (USD) | `conv_id` / `cache_key` Sent |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| `#15` | `SYNTHESIS_ENFORCER` | `gpt-6.2-sol` | 537 | 0 | 537 | 0.00% | 64 | $0.001714 | `<tok>:synthesis_enforcer:sol62` |
| `#16` | `ASSUME_CHECK` | `gpt-6.2-sol` | 17,124 | 0 | 17,124 | 0.00% | 7,045 | $0.104698 | `<tok>:assume_check:sol62:c1` |
| `#17` | `ASSUME_CHECK` | `grok-4.7` | 17,373 | **1,152** | 18,525 | **6.22%** | **43,964** | **$0.299106** | `<tok>:assume_check:grok:c2` |
| `#18` | `CLOSE_ENFORCER` | `gpt-6.2-sol` | 72,292 | 0 | 72,292 | 0.00% | 1,257 | $0.157154 | `<tok>:close_enforcer:sol62` |
| `#19` | `CLOSE_ENFORCER_COPY2` | `grok-4.7` | 73,241 | **1,152** | 74,393 | **1.55%** | 16,973 | **$0.248896** | `<tok>:close_enforcer_c2:grok` |
| `#20` | `CLOSE_ENFORCER_CHAL` | `gpt-6.2-sol` | 2,488 | **70,639** | 73,127 | **96.60%** | 2,456 | $0.036600 | `<tok>:close_enforcer:sol62` |
| `#21` | `CLOSE_ENFORCER_CHAL_COPY2` | `grok-4.7` | 74,121 | **1,152** | 75,273 | **1.53%** | **26,902** | **$0.310230** | `<tok>:close_enforcer_c2:grok` |
| `#25` | `JUDGE_CONTRADICTION_COPY_1` | `gpt-6.2-sol` | 71,227 | **0** | 71,227 | **0.00%** | 975 | **$0.152204** | `<tok>:judge_contradiction:sol62` |
| `#26` | `JUDGE_CONTRADICTION_COPY_2` | `grok-4.7` | 72,199 | **1,152** | 73,351 | **1.57%** | 11,931 | **$0.216560** | `<tok>:judge_contradiction:grok` |

**Totals for `grok-4.7` in TS Run 4:** `4` calls, `$1.074792` (`14.55%` of total stored run cost), `4,608 / 241,542` cached (`1.91%`), `99,770` total output tokens (`87,839` inside `PRE_PANEL_ENFORCERS` alone).

### 1.2 Cross-Run Proof: When `grok-4.7` Caches (`57%`-`96.8%`) vs When It Misses (`cr = 1,152`)

`cr = 1,152` is xAI's fixed global baseline prefix cache on every cold `grok-4.7` call (`0` tokens of our prompt cached). Comparing all historical `inputs/run_*/call_costs.json` records reveals the exact structural boundary:

| Live Run | Call Sequence (`grok-4.7`) | Message Shape | `x-grok-conv-id` | Observed Cache Hit |
|---|---|---|---|---|
| **TS Run 3** (`run_ts3`) | `ALTERNATE_PASS_1` -> `CURE` -> `CURE_FUM` | Multi-turn append-only (`[sys, user(103k), asst, user]`) | `<tok>:judge:grok` (colon-delimited) | **`62.6%` (`104,576`) -> `96.8%` (`167,040`)** |
| **Run 45137** (`run_45137`) | `D1` -> `D2` -> `D3` -> `D4` -> `D2B` | Multi-turn append-only (`[sys(88k), user, asst, user, ...]`) | `odv1-45137` | **`52.1%` -> `75.1%` -> `77.1%` -> `85.0%`** |
| **Run 45270** (`run_45270`) | `Panel Judge 3` -> `Panel Cure Call 3` | Multi-turn append-only (`[sys, user(122k), asst, user]`) | `odv1-45270` | **`59.0%` (`123,008`)** |
| **Run 44939** (`run_44939`) | `Judge Enforcer` Batch 1 -> Batch 2 | **4-msg `OBJ-11`** (`[sys, user(RULES+rounds), asst(ack), user(items)]`) | `odv1-44939` | **`57.2%` (`33,920`)** |
| **TS Run 3 & TS Run 4** | `CLOSE_ENFORCER_COPY2` -> `CLOSE_ENFORCER_CHAL_COPY2` | **2-msg `[system(70.6k), user(cands)]`** (`messages[1]` replaced!) | `<tok>:close_enforcer_c2:grok` | **`1.53%` (`1,152` = 0% prompt hit)** |
| **TS Run 4** | `CLOSE_ENFORCER_CHAL_COPY2` -> `JUDGE_CONTRADICTION_COPY_2` | Disjoint 2-msg `[system(64 tok), user(72k)]` + new `conv_id` | `<tok>:judge_contradiction:grok` | **`1.57%` (`1,152` = 0% prompt hit; Sol62 also `0.00%`!)** |

### 1.3 Three Distinct Root Causes Identified

1. **Root Cause 1 (Close Enforcer 2-Message `[system(70.6k), user]` Prefix Miss on xAI `grok-4.7`):**
   - `prompts/intake_prompts.ts:832-835` (`buildCloseEnforcerMessages`) emits a 2-message array: `messages[0] = { role: 'system', content: buildCloseEnforcerSystemPrefix(rounds) }` (`~70.6k` tokens) and `messages[1] = { role: 'user', content: <side + candidates> }`.
   - OpenAI (`gpt-6.2-sol`, `#18 -> #20`) caches pure `messages[0]` prefixes directly and hit **`96.60%` (`70,639 / 73,127`)** on `#20`.
   - xAI (`grok-4.7`, `#19 -> #21`) returned **`cr = 1,152`** (`0` prompt tokens cached) in BOTH TS Run 3 and TS Run 4, despite sequential execution (`await rDef`, then `await rChal` at `stages_rounds.ts:3161-3184`) and identical `x-grok-conv-id`.
   - Every proven `grok-4.7` cache hit (`57.2%` to `96.8%`) shares a completed `user -> assistant` prefix before the varying final `user` turn (either multi-turn append-only or the `OBJ-11` 4-message `[system, user(rounds), assistant(fixed_ack), user(task)]` layout). Putting 70.6k tokens in `system` and immediately varying `messages[1]` fails to hit xAI's KV prefix beyond the 1,152-token baseline.
2. **Root Cause 2 (`JUDGE_CONTRADICTION` Disjoint Prefix & Disjoint `cache_key` / `conv_id` -- Affects BOTH `gpt-6.2-sol` AND `grok-4.7`):**
   - `core/qr_and_contradiction.ts:963-965` (`buildJudgeContradictionRequests`) still builds the legacy pre-`v0.11.0` layout (`messages[0] = 64-tok system`, `messages[1] = prompt + candidates + all 8 rounds`).
   - `orchestrator/stages_panel.ts:4332-4333` sends a brand-new `cache_key` / `conv_id` (`${cp.run_token}:judge_contradiction:${targetSeat.seat}`), throwing away the 70.6k Close Enforcer prefix already warmed on BOTH `gpt-6.2-sol` (`24h` retention) and `grok-4.7`.
   - Result: `#25` (`gpt-6.2-sol`) paid `$0.152204` (`0.00%` cache) and `#26` (`grok-4.7`) paid `$0.216560` (`1.57%` cache) -- **~$0.28-$0.31 wasted per run**.
3. **Root Cause 3 (Monolithic `PRE_PANEL_ENFORCERS` Concurrency & Output-Token Latency Risk):**
   - `stages_rounds.ts:3065` runs `ASSUME_CHECK` (c1+c2), `CLOSE_ENFORCER` (c1 `def->chal` + c2 `def->chal`), and `SYNTHESIS_ENFORCER` all inside ONE `stagePrePanelEnforcers` invocation (7 LLM calls total).
   - In TS Run 4, `grok-4.7` emitted `43,964` output tokens on `ASSUME_CHECK` (`#17`) and `16,973 + 26,902 = 43,875` output tokens on `CLOSE_ENFORCER` (`#19 + #21`), pushing `PRE_PANEL_ENFORCERS` wall clock to **`443s`** (55% of Vercel's `800s` stage ceiling) with zero intermediate checkpoints. A single retry (`callWithCloseGroupRetry`) or mild xAI slowdown will breach `800s` and discard all 7 calls.

---

## 2. Proposed Fixes (Wave C)

### 2.1 Fix A: Provider-Aware Close Enforcer Prefix Layout (`prompts/intake_prompts.ts`)

Keep the proven 2-message `[system(70.6k), user]` layout for `openai` (`gpt-6.2-sol` already hits `96.60%`), and add an optional `layout: '2msg' | '4msg'` parameter (default `'2msg'`; `'4msg'` when `fam === 'grok'`) to `buildCloseEnforcerMessages`:

- **`layout === '2msg'` (OpenAI `gpt-6.2-sol` & non-Grok):** Unchanged (`[system(SYS+PROMPT+rounds), user(target+candidates)]`).
- **`layout === '4msg'` (xAI `grok-4.7`, proven `OBJ-11` shape from Run 44939):**
  1. `messages[0]` (`system`): `CLOSE_ENFORCER_SYS`
  2. `messages[1]` (`user`): `CLOSE_ENFORCER_PROMPT + "\n\nDEBATE ROUNDS (cached full record; check ONLY the target side named in the next turn):\n\n" + sharedRoundBlocks.join('\n\n')`
  3. `messages[2]` (`assistant`): `"Ready. I have read all eight debate rounds. Provide the target side and candidate list to check."`
  4. `messages[3]` (`user`): target side (`DEFENDER` or `CHALLENGER`), candidates, narrowings, and links list.

`messages[0..2]` are 100% byte-identical across Defender (`CLOSE_ENFORCER_COPY2`), Challenger (`CLOSE_ENFORCER_CHAL_COPY2`), and post-panel Judge Contradiction (`JUDGE_CONTRADICTION_COPY_2`), preserving complete side isolation (no Defender output ever enters Challenger's context).

### 2.2 Fix B: Normalize `x-grok-conv-id` & Unify `JUDGE_CONTRADICTION` Prefix + Cache Key

1. **Clean `x-grok-conv-id` Normalization (`schemas/provider_adapter.ts:617-619`):**
   - For `fam === 'grok'`, sanitize `outConvId` by replacing `:` and non-`[A-Za-z0-9_-]` characters with `-` (e.g., `ODV1-mxdjayas-h6dcfkin-close-enforcer-c2-grok`, max 64 chars) so the header matches xAI's recommended clean alphanumeric/hyphen session ID format across all stages.
2. **Unify `JUDGE_CONTRADICTION` with Close Enforcer Prefix & Cache Key (`core/qr_and_contradiction.ts:963-965` & `orchestrator/stages_panel.ts:4332-4333`):**
   - Route `buildJudgeContradictionRequests` through `buildCloseEnforcerMessages` (using `'2msg'` for copy 1 `openai` and `'4msg'` for copy 2 `grok`), placing the judge-named candidates and `JUDGE_CONTRADICTION` follow-up instruction in the final `user` turn while keeping `messages[0]` (OpenAI) or `messages[0..2]` (Grok) **byte-identical** to `PRE_PANEL_CLOSE_DEF` / `PRE_PANEL_CLOSE_CHAL`.
   - Reuse the exact same `cache_key` / `conv_id` per copy:
     - Copy 1 (`enforcer`): `${cp.run_token}:close_enforcer:${targetSeat.seat}`
     - Copy 2 (`enforcer2`): `${cp.run_token}:close_enforcer_c2:${targetSeat.seat}`
   - **Expected savings:** `gpt-6.2-sol` `#25` drops from `$0.152` (`0%` cache) to `~$0.015` (`~96%` cache, guaranteed by OpenAI's `24h` `prompt_cache_retention`), and `grok-4.7` `#21` + `#26` drop from `$0.527` (`1.5%` cache) to `~$0.20-$0.28` (`~65-90%` cache when within xAI server TTL).

### 2.3 Fix C: Split `PRE_PANEL_ENFORCERS` Into 3 Checkpointed Stages (`orchestrator/stages_rounds.ts` & `orchestrator/runner.ts`)

Replace the single 7-call `PRE_PANEL_ENFORCERS` stage (`443s`) with 3 fast, checkpointed stages chained via `odv1_chain_ts_step`:

| New Stage ID | Calls Executed (Concurrently Inside Stage) | Checkpoint Output Written | Est. Wall Clock |
|---|---|---|---|
| `PRE_PANEL_ASSUME_AND_SYN` | `ASSUME_CHECK` (copy 1 `sol62` + copy 2 `grok`) + `SYNTHESIS_ENFORCER` (`sol62`) | `cp.assume_check`, `enforcer_state.acx_log`, `press_checks`, `m524_vq`, `synLogs`, `call_costs` | `~60-220s` |
| `PRE_PANEL_CLOSE_DEF` | `CLOSE_ENFORCER` Defender (copy 1 `sol62` + copy 2 `grok`; warms BOTH prefix caches) | `cp.close_enforcer_partial = { cands, def_r1, def_r2, def_narrowings, chal_narrowings, def_links, chal_links }`, `call_costs` | `~45-150s` |
| `PRE_PANEL_CLOSE_CHAL` | `CLOSE_ENFORCER_CHAL` Challenger (copy 1 `sol62` + copy 2 `grok`; immediately hits warm prefix caches ~1-2s after `PRE_PANEL_CLOSE_DEF`), runs all 5 post-call filters + `pkgTWC` 2-of-2 consensus | Final `cp.close_enforcer`, `enforcer_state.cec_log`, `call_costs`, clears `close_enforcer_partial`, advances `stage_cursor = 'PANEL_JUDGING'` | `~45-150s` |

**Stage-Split Safety & Backward Compatibility:**
- Keep `'PRE_PANEL_ENFORCERS'` in `StageId` (`orchestrator/runner.ts`) as a legacy alias routing to `PRE_PANEL_ASSUME_AND_SYN` so older checkpoints never fail.
- If `cecGate.cec_skip || !enfSeat`, `PRE_PANEL_CLOSE_DEF` records the skipped `close_enforcer` row and jumps straight to `'PANEL_JUDGING'`.
- If `!hasChalClose`, `PRE_PANEL_CLOSE_CHAL` skips the Challenger LLM calls and immediately runs `filterAndRoute` + `pkgTWC` consensus on `def_r1`/`def_r2`.
- Update `candidate/queue_refresh_fix/update_dash_queue.sql` (`public.dash_queue()`) to add the 3 new `StageId` labels (`55 -> 58` stages).
- Worst-case single-stage latency drops from `443s` (and `>800s` on retry) to `~150-220s` per stage with full crash-resume durability between Defender and Challenger Close Enforcer passes.

---

## 3. Offline Verification Criteria (When Scheduled for Wave C Implementation)

1. **Byte-Identical Prefix Proof:** Offline unit test asserting `defMsgs[0..2]` === `chalMsgs[0..2]` === `judgeContradictionMsgs[0..2]` byte-for-byte for `fam === 'grok'` (`4msg`) AND `defMsgs[0]` === `chalMsgs[0]` === `judgeContradictionMsgs[0]` byte-for-byte for `fam === 'openai'` (`2msg`).
2. **Cache Key & Header Parity:** Offline unit test verifying `sanitizeProviderRequest({ fam: 'grok', ... })` emits clean hyphenated `x-grok-conv-id` and `JUDGE_CONTRADICTION` reuses `close_enforcer` / `close_enforcer_c2` keys.
3. **3-Stage Checkpoint Parity:** Offline E2E test verifying `PRE_PANEL_ASSUME_AND_SYN -> PRE_PANEL_CLOSE_DEF -> PRE_PANEL_CLOSE_CHAL` produces identical `cp.close_enforcer`, `cp.assume_check`, and `cp.enforcer_log` as monolithic `PRE_PANEL_ENFORCERS` (including skip, retry, and `!hasChalClose` branches).
4. **`04.0` & Rulings 382/383 Invariant:** Assert `hasForbiddenReasoningKey(reqBody) === false` on all new/updated requests and zero DG/corpus leakage into Challenger or Judge prompts.

---

## 4. Non-Authorization Notice (`the_wall_manual v25 §7.1`)

This document is a strictly offline diagnostic and design specification. It modifies zero runtime TypeScript files, executes zero git commits/pushes, performs zero live Vercel deploys or database writes, and authorizes no implementation, live publish, or live run without explicit operator approval.
