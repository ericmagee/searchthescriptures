# Google Cloud Run Full Migration Technical Blueprint (Debate Engine + TRUTH App Dashboard)

**Status:** Strictly offline technical blueprint (`candidate/cloud_run_migration/migration_blueprint.md`). Authorizes **ZERO** live deployments, GCP provisioning, SQL migrations, or runtime file edits.
**Governing Directives:**
- **Operator Full Migration Plan (`2026-12-07 12:41 CST`, `md_notes_hermes v200`):** Finish working out the TypeScript debate engine first (Wave B `v0.14.0` + Wave C `v0.15.0` stabilized), then migrate **BOTH** the TypeScript debate engine (`debate-engine-ts`) **AND** the TRUTH App Dashboard (`vercel-dashboard/public/`) from Vercel Pro (`\$20/mo`) to **Google Cloud Run**. On a smooth verified cutover, Google Cloud becomes the primary production home; cancel Vercel Pro (`\$20/mo`), retain Vercel as a cold disaster-recovery backup (re-enabling `\$20/mo` only in a disaster), keep Supabase as a possible backup host if needed, and keep **Supabase Postgres** as the primary database spine.
- **Claude Debate Team Architectural Requirements (`WALL-14654`):**
  1. Replace Vercel `waitUntil` + Supabase `pg_net` step relay (`odv1_chain_ts_step`) with native **Google Cloud Tasks / Cloud Run Jobs** dispatch preserving **`\$0` idle cost**.
  2. Replace non-atomic checkpoint load/check/save (`index.ts:532-548`, tracked as `P2-S5-3`) with an **atomic compare-and-set (CAS) stage claim + fenced commit** on `public.debate_checkpoints`.
- **Governance & Safety Locks:** `operational_doc v152 §2` (explicit operator approval before any live system write), `§8` (`ASK 494 A2` `service_role`/`lab_seat`-only `EXECUTE` grants on engine RPCs), `§29` (independent `@grader` Section 29 **PASS**), `04.0` (zero reasoning fields), Rulings 382/383 (Oracle-only corpus/guards), and live n8n Main Rev 49 (`3bfffdc6`) kept untouched as backup (`Drift Entry 24`).

---

## 1. Current Production Surface Audit (MEASURED from Repository)

| Component | Current Live Home | Exact Files / Dependencies Measured | Migration Coupling |
|---|---|---|---|
| **Debate Engine Core** | Vercel Pro (`truth-app-dashboard`) via 44-file mirror | `supabase/functions/debate-engine-ts/` (Node 24 + Web Standard `Request`/`Response` in `index.ts`; zero framework deps) | **Clean drop-in:** `handleRequest()` already supports `/health`, `/api/debate/*`, `/v1/debate/*`, and `/v1/execute/*` (`index.ts:77-88`). |
| **Vercel Platform Glue** | `vercel-dashboard/` (`@vercel/functions ^3.9.0`) | `api/debate/{health,start,step,status}.ts` (8 lines each), `lib/vercel_adapter.ts` (`createNodeLongTimeoutFetch` + `createPgNetChainHook`), `vercel.json` (`maxDuration: 800`), `tools/sync_vercel_engine.mjs` | **Only Vercel-specific code in repo:** `waitUntil`, `metric`, and `odv1_chain_ts_step` relay. Cloud Run imports `supabase/functions/debate-engine-ts/` directly (no 44-file mirror needed for primary prod). |
| **TRUTH App Dashboard UI** | Vercel Pro static hosting | `vercel-dashboard/public/` (`index.html` + 9 vanilla JS files: `odv1.js`, `queue.js`, `patch-base.js`, `patch.js`, `ask_oracle_selector.js`, `judge591.js`, `jump.js`, `retire.js`) | **100% static, zero build step, zero hardcoded Vercel URLs:** browser talks directly to Supabase PostgREST (`https://bhffmkginddovmdcpnty.supabase.co/rest/v1/rpc/` & `/functions/v1/ask`). |
| **Launch Trigger** | Supabase Postgres RPC | `odv1.js` calls `rpc('launch_odv1')` -> Supabase `dash_launch_odv1` fires `pg_net` POST to engine `/api/debate/start` | **1-URL cutover:** update target URL in `dash_launch_odv1` from Vercel URL to Cloud Run URL (and keep Vercel URL documented for 1-click DR revert). |
| **Database & Transcripts** | Supabase Postgres + Google Drive | `public.debate_checkpoints`, `debate_results`, `debate_judgments`, `debate_enforcer_log`, `debate_errors`, 13 engine RPCs, Google Drive folder `1r2expT2tdtkutuc0hmCdqrA8r2g3n-AO` | **Unchanged spine:** Supabase Postgres stays primary DB; Drive upload continues via OAuth2 refresh token or n8n webhook (`transports.ts:1716-1838`), with optional GCP Secret Manager backing. |

---

## 2. Target Google Cloud Run Architecture (`\$0` Idle, Full Migration)

### 2.1 Service Topology (Recommended: Two Lightweight Cloud Run Services in `us-central1`)

Deploying **two** Cloud Run services in the same GCP project (both `min-instances=0`, `\$0` idle) gives clean security isolation while keeping the entire TRUTH App on one platform and one GitHub repo:

1. **`truth-app-dashboard` (Public Static Frontend Service -- `--allow-unauthenticated`):**
   - Serves `vercel-dashboard/public/` (all 10 static HTML/JS files) via minimal `node:http` static server (or Caddy/Nginx) on `PORT=8080`.
   - Resources: `1 vCPU`, `512 MiB` RAM, `concurrency=80`, `min-instances=0`, `max-instances=5`, `timeout=60s`.
   - Security headers: `Cache-Control: no-cache` on `index.html`, `no-store` on `/api/*`, strict security headers (`X-Content-Type-Options: nosniff`).
   - **Custom domain mapping** (if any) points here. Zero LLM secrets or `SUPABASE_SERVICE_ROLE_KEY` ever mounted on this service!
   - *(Optional simpler variant: a single service `truth-app-prod` serving static `/*` publicly and gating `/api/debate/*` + `/v1/debate/*` with `ENGINE_AUTH_TOKEN` + OIDC. The 2-service split is recommended because it guarantees zero accidental secret exposure on the public static surface and allows IAM-only `--no-allow-unauthenticated` on the engine.)*

2. **`truth-debate-engine` (Private / Dual-Gated Engine Service -- `--no-allow-unauthenticated` or `ENGINE_AUTH_TOKEN` + OIDC):**
   - Runs **Node.js 24 (`node:24-slim`)** directly from `supabase/functions/debate-engine-ts/index.ts` via a thin `cloud-run/server.ts` HTTP entrypoint (using Node 24's built-in TypeScript type stripping -- zero bundler or mirror copy required!).
   - Resources: **`2 vCPU`**, **`2 GiB` RAM**, **`timeout=3600s`** (60-minute ceiling vs Vercel 800s), **`concurrency=4`** (bounded so concurrent panel steps never starve RAM), **`min-instances=0`** (**`\$0` idle**), **`max-instances=4`**, **CPU throttling ON** (request-based billing -- zero cost between requests because NO background `waitUntil` work runs after response!).
   - **Node Timeout Hygiene:** Reuses `createNodeLongTimeoutFetch()` (moved to a shared runtime helper `supabase/functions/debate-engine-ts/orchestrator/node_fetch.ts` so both Cloud Run and Cold Vercel DR import it) + sets `server.requestTimeout = 0`, `server.headersTimeout = 0`, `server.keepAliveTimeout = 65_000`.
   - **Provider Timeout Resolution (`transports.ts:56-72`):** Detect `K_SERVICE` (standard Cloud Run env var) or explicit `CLOUD_RUN_PROVIDER_TIMEOUT_MS` and default to **`1_500_000 ms` (25m)** (matching `PROVIDER_TIMEOUT_MS` and n8n Rev 42) rather than Vercel's `720_000 ms` (12m) cap.

---

## 3. Requirement (a) (`WALL-14654`): Cloud Tasks vs Cloud Run Jobs Dispatch (`\$0` Idle)

### 3.1 Why Vercel `waitUntil` + `pg_net` Must Be Replaced
- On Cloud Run with request-based billing (`\$0` idle), CPU is throttled immediately after an HTTP response finishes, so `waitUntil(...)` background promises stall or die.
- Supabase `pg_net` (`odv1_chain_ts_step`) has opaque short HTTP timeouts, no dead-letter queue, and no native exponential backoff visibility.

### 3.2 Dispatch Pattern Comparison

| Dimension | **Pattern A: Cloud Tasks -> Cloud Run Service (`POST /v1/debate/step`)** *(Recommended Phase 1)* | **Pattern B: Cloud Run Jobs (`1` Job Execution = Full Resumable Loop)** *(Optional Phase 2 Upgrade)* |
|---|---|---|
| **Idle Cost** | **`\$0.00/mo`** (`min-instances=0`; Cloud Tasks free tier = 1M ops/mo) | **`\$0.00/mo`** (Jobs bill strictly per second of execution) |
| **Per-Stage / Total Timeout** | **`1,800s` (30m)** per Cloud Task HTTP dispatch (`dispatchDeadline` max) -- **2.25x Vercel's 800s** | Up to **`86,400s` (24h)** per Job execution -- **zero inter-stage HTTP hops** |
| **Contract Parity with `index.ts`** | **100% drop-in:** keeps exact `/v1/debate/start`, `/v1/debate/step`, `/v1/debate/status` HTTP router; swaps ONLY `onAutoChain` (`createCloudTasksChainHook`) | Adds a thin `cloud-run/job_worker.ts` entrypoint looping `while (!cp.done) cp = await stepDebate(...)` with CAS claim per stage; `/start` triggers Jobs API `:run` |
| **Retries & Deduplication** | Native Cloud Tasks queue retries (`maxAttempts=5`, `10s-120s` backoff), deterministic task-name dedup, Cloud Console inspection | Job-level retries (`maxRetries=1`) re-entering `debate_checkpoints` at last uncommitted stage; less granular per-stage backoff |
| **Cold-Start Overhead** | `~1-2s` per stage on warm/cold Node 24 container | **`0s` between stages** (single warm container for entire 60-90m debate!) |
| **Recommendation** | **Ship FIRST (Phase 1):** minimal diff, zero behavioral risk, immediate 2.25x headroom over Vercel, full Queue tab stage visibility, and clean Cloud Tasks retry/DLQ telemetry. | **Optional Phase 2:** once Pattern A passes 2 clean live runs, optionally add a Job worker mode if any single future stage ever exceeds 30m. |

### 3.3 Exact Pattern A Mechanics (Cloud Tasks + Synchronous `/v1/debate/step`)

1. **Dedicated Cloud Tasks Queue (`odv1-debate-steps` in `us-central1`):**
   - `maxDispatchesPerSecond`: `5`
   - `maxConcurrentDispatches`: `10`
   - `maxAttempts`: `5`
   - `minBackoff`: `15s`, `maxBackoff`: `120s`, `maxDoublings`: `3`
   - Task `dispatchDeadline`: **`1800s`** (30 minutes; strictly less than Cloud Run Service `timeout=3600s` and CAS lease `2100s`!).
2. **Zero-Key GCP Auth (Workload Identity / Metadata Server):**
   - `truth-debate-engine` runs under dedicated service account `odv1-engine-sa@<GCP_PROJECT>.iam.gserviceaccount.com` granted **ONLY** `roles/cloudtasks.enqueuer` (on queue `odv1-debate-steps`), `roles/secretmanager.secretAccessor` (on its own secrets), and `roles/run.invoker` (on `truth-debate-engine` for Cloud Tasks OIDC target).
   - `createCloudTasksChainHook()` fetches a short-lived OAuth2 access token from `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token` (`Metadata-Flavor: Google`) -- **zero static GCP service-account JSON keys** in git or env vars!
3. **Deterministic Task Name Deduplication:**
   - Task name: `projects/${project}/locations/${region}/queues/odv1-debate-steps/tasks/odv1-${safeRunToken}-${stage}-v${stageVersion}`.
   - If Cloud Tasks returns **HTTP `409 ALREADY_EXISTS`** on enqueue (e.g., retry of enqueue after transient network drop), treat as **idempotent success**!
4. **Synchronous Step Execution (Zero `waitUntil`):**
   - **`POST /v1/debate/start`** (called by Supabase `dash_launch_odv1` via `pg_net` or operator API):
     1. Validates auth (`ENGINE_AUTH_TOKEN`), creates initial checkpoint (`stage_cursor = 'INIT_SEATS'`, `stage_version = 0`), saves row via `debate_checkpoints` insert.
     2. Enqueues Cloud Task #1 (`expected_stage = 'INIT_SEATS'`, `stage_version = 0`) synchronously (takes `~100-300ms`).
     3. Immediately returns **`202 Accepted`** with `{ ok: true, run_token, stage_cursor: 'INIT_SEATS', auto_chained: true }` so `pg_net` / Dashboard UI gets an instant response without waiting for `INIT_SEATS` or `waitUntil`!
   - **`POST /v1/debate/step`** (invoked synchronously by Cloud Tasks -- `async: false`):
     1. Authenticates request (`ENGINE_AUTH_TOKEN` constant-time check + Cloud Run IAM OIDC verification).
     2. Calls atomic CAS RPC **`odv1_claim_checkpoint_stage`** (Section 4 below).
     3. Runs **`stepDebate(claimedCp, transports)`** synchronously inside the HTTP handler (CPU 100% allocated until completion!).
     4. Calls fenced commit RPC **`odv1_commit_checkpoint_stage`** advancing `stage_cursor` and clearing the lease.
     5. If `!stepped.done`, synchronously enqueues the next Cloud Task (`expected_stage = stepped.stage_cursor`, `stage_version = committedVersion`).
     6. Returns **`200 OK`** (Cloud Tasks ACKs and deletes the task).

---

## 4. Requirement (b) (`WALL-14654` & `P2-S5-3`): Atomic Compare-and-Set (CAS) Stage Claim on `public.debate_checkpoints`

### 4.1 The Race Condition Being Eliminated
Currently (`supabase/functions/debate-engine-ts/index.ts:532-548` & `transports.ts:1650-1694`), `/v1/debate/step` performs a non-atomic `SELECT` -> JS `stage_cursor !== expectedStage` check -> `stepDebate()` -> unconditional `POST ?on_conflict=run_token` upsert. Under Cloud Tasks at-least-once delivery or overlapping manual/automatic triggers, two workers can pass the JS check simultaneously, execute duplicate LLM calls (`\$1-\$3` wasted), and silently clobber each other's checkpoints.

### 4.2 Offline SQL Migration Draft (`002_debate_checkpoints_cas.sql`)

```sql
-- Offline Migration Draft: Atomic CAS Lease & Fenced Commit on public.debate_checkpoints
-- STRICTLY OFFLINE BLUEPRINT: requires Section 29 PASS + explicit operator approval before apply.
-- Follows operational_doc v152 §8 (ASK 494 A2): REVOKE PUBLIC/anon/authenticated; GRANT service_role, lab_seat.

ALTER TABLE public.debate_checkpoints
  ADD COLUMN IF NOT EXISTS claimed_by       text,
  ADD COLUMN IF NOT EXISTS claimed_at       timestamptz,
  ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS attempt_count    integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stage_version    bigint  NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_debate_checkpoints_active_lease
  ON public.debate_checkpoints (status, lease_expires_at)
  WHERE claimed_by IS NOT NULL;

-- 1. Atomic Compare-and-Set Stage Claim
CREATE OR REPLACE FUNCTION public.odv1_claim_checkpoint_stage(
  p_run_token      text,
  p_expected_stage text,
  p_worker_id      text,
  p_lease_seconds  integer DEFAULT 2100
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.debate_checkpoints%ROWTYPE;
BEGIN
  IF coalesce(trim(p_run_token), '') = '' OR coalesce(trim(p_worker_id), '') = '' THEN
    RAISE EXCEPTION 'p_run_token and p_worker_id are required';
  END IF;

  -- Atomic single-statement CAS update (row-level lock acquired by Postgres)
  UPDATE public.debate_checkpoints
  SET claimed_by       = p_worker_id,
      claimed_at       = now(),
      lease_expires_at = now() + make_interval(secs => greatest(60, least(coalesce(p_lease_seconds, 2100), 7200))),
      attempt_count    = attempt_count + 1,
      stage_version    = stage_version + 1,
      updated_at       = now()
  WHERE run_token = p_run_token
    AND status = 'running'
    AND (coalesce(trim(p_expected_stage), '') = '' OR stage_cursor = p_expected_stage)
    AND (claimed_by IS NULL OR lease_expires_at < now())
  RETURNING * INTO v_row;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'outcome',          'CLAIMED',
      'run_token',        v_row.run_token,
      'status',           v_row.status,
      'stage_cursor',     v_row.stage_cursor,
      'stage_version',    v_row.stage_version,
      'attempt_count',    v_row.attempt_count,
      'claimed_by',       v_row.claimed_by,
      'lease_expires_at', v_row.lease_expires_at,
      'checkpoint',       v_row.checkpoint
    );
  END IF;

  -- Classify why CAS did not match (single read, zero race with writer)
  SELECT * INTO v_row FROM public.debate_checkpoints WHERE run_token = p_run_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'NOT_FOUND', 'run_token', p_run_token);
  END IF;

  IF v_row.status <> 'running' THEN
    RETURN jsonb_build_object(
      'outcome',       'TERMINAL',
      'run_token',     v_row.run_token,
      'status',        v_row.status,
      'stage_cursor',  v_row.stage_cursor,
      'stage_version', v_row.stage_version
    );
  END IF;

  IF coalesce(trim(p_expected_stage), '') <> '' AND v_row.stage_cursor <> p_expected_stage THEN
    RETURN jsonb_build_object(
      'outcome',       'ALREADY_ADVANCED',
      'run_token',     v_row.run_token,
      'status',        v_row.status,
      'stage_cursor',  v_row.stage_cursor,
      'stage_version', v_row.stage_version
    );
  END IF;

  RETURN jsonb_build_object(
    'outcome',          'ALREADY_CLAIMED',
    'run_token',        v_row.run_token,
    'status',           v_row.status,
    'stage_cursor',     v_row.stage_cursor,
    'stage_version',    v_row.stage_version,
    'claimed_by',       v_row.claimed_by,
    'lease_expires_at', v_row.lease_expires_at
  );
END;
$$;

-- 2. Fenced Stage Commit (rejects zombie workers whose lease was stolen after expiry)
CREATE OR REPLACE FUNCTION public.odv1_commit_checkpoint_stage(
  p_run_token        text,
  p_worker_id        text,
  p_expected_version bigint,
  p_next_stage       text,
  p_status           text,
  p_debate_id        uuid,
  p_checkpoint       jsonb,
  p_error            text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_ver bigint;
BEGIN
  UPDATE public.debate_checkpoints
  SET stage_cursor     = p_next_stage,
      status           = p_status,
      debate_id        = coalesce(p_debate_id, debate_id),
      checkpoint       = p_checkpoint,
      error            = p_error,
      claimed_by       = NULL,
      claimed_at       = NULL,
      lease_expires_at = NULL,
      stage_version    = stage_version + 1,
      updated_at       = now()
  WHERE run_token     = p_run_token
    AND claimed_by    = p_worker_id
    AND stage_version = p_expected_version
  RETURNING stage_version INTO v_new_ver;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok',      false,
      'outcome', 'FENCE_LOST',
      'reason',  'worker lost lease or stage_version moved before commit'
    );
  END IF;

  RETURN jsonb_build_object(
    'ok',            true,
    'outcome',       'COMMITTED',
    'stage_cursor',  p_next_stage,
    'stage_version', v_new_ver
  );
END;
$$;

-- 3. Explicit Lease Release on Transient Error (lets Cloud Tasks retry immediately)
CREATE OR REPLACE FUNCTION public.odv1_release_checkpoint_claim(
  p_run_token        text,
  p_worker_id        text,
  p_expected_version bigint,
  p_error            text    DEFAULT NULL,
  p_mark_failed      boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_ver bigint;
BEGIN
  UPDATE public.debate_checkpoints
  SET status           = CASE WHEN p_mark_failed THEN 'failed' ELSE status END,
      error            = coalesce(p_error, error),
      claimed_by       = NULL,
      claimed_at       = NULL,
      lease_expires_at = NULL,
      stage_version    = stage_version + 1,
      updated_at       = now()
  WHERE run_token     = p_run_token
    AND claimed_by    = p_worker_id
    AND stage_version = p_expected_version
  RETURNING stage_version INTO v_new_ver;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'outcome', 'FENCE_LOST');
  END IF;
  RETURN jsonb_build_object('ok', true, 'outcome', 'RELEASED', 'stage_version', v_new_ver);
END;
$$;

REVOKE ALL ON FUNCTION public.odv1_claim_checkpoint_stage(text, text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.odv1_commit_checkpoint_stage(text, text, bigint, text, text, uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.odv1_release_checkpoint_claim(text, text, bigint, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_claim_checkpoint_stage(text, text, text, integer) TO service_role, lab_seat;
GRANT EXECUTE ON FUNCTION public.odv1_commit_checkpoint_stage(text, text, bigint, text, text, uuid, jsonb, text) TO service_role, lab_seat;
GRANT EXECUTE ON FUNCTION public.odv1_release_checkpoint_claim(text, text, bigint, text, boolean) TO service_role, lab_seat;
```

### 4.3 HTTP Status Contract Between Engine CAS Outcomes and Cloud Tasks

| CAS Outcome | Engine HTTP Response | Cloud Tasks Action | Safety Guarantee |
|---|---|---|---|
| `CLAIMED` -> `stepDebate` OK -> `COMMITTED` | **`200 OK`** (`next_stage`, `stage_version`) | **ACK (delete task)** | Enqueues next stage task (`v<new_ver>`) before returning `200`; `409 ALREADY_EXISTS` on enqueue treated as idempotent OK. |
| `ALREADY_ADVANCED` or `TERMINAL` | **`200 OK`** (`{ skipped: true }`) | **ACK (delete task)** | Cleanly stops stale or redelivered tasks with zero duplicate LLM calls. |
| `ALREADY_CLAIMED` (active non-expired lease) | **`409 Conflict`** (`Retry-After: 30`) | **Backoff & retry** | Prevents concurrent duplicate execution; if active worker finishes first, next retry gets `ALREADY_ADVANCED -> 200 OK`; if active worker crashed without releasing, retry takes over cleanly once `lease_expires_at` passes! |
| `CLAIMED` -> transient uncaught error | Release lease (`p_mark_failed=false`), return **`503 Service Unavailable`** | **Retry up to `maxAttempts`** | Immediately clears lease so next retry doesn't wait `2100s`; if `X-CloudTasks-TaskRetryCount >= maxAttempts - 1`, call `release(..., p_mark_failed=true)` + `debate_errors` + return `200 OK` to end cleanly. |
| `FENCE_LOST` on commit | Log warning to `debate_errors`, do **NOT** enqueue next task, return **`200 OK`** | **ACK (stop zombie)** | Guarantees stale worker never overwrites newer state or forks the state machine. |

### 4.4 `CheckpointStore` Interface Extension (Backwards-Compatible Offline)
Add optional CAS methods (`claimStage?`, `commitStage?`, `releaseClaim?`) to `CheckpointStore` in `orchestrator/types.ts`, implemented in both `createSupabaseCheckpointStore()` (calling the 3 RPCs above) and `MemoryCheckpointStore` (for 100% offline concurrency/fence-loss unit tests!). Existing `load()`/`save()` paths remain intact for Cold Vercel DR compatibility if needed.

---

## 5. Secrets, Configuration, & Container Packaging

### 5.1 Complete Environment Variable & Secret Manager Inventory (Verified from `transports.ts:1866-1934`)

Store every secret in **GCP Secret Manager** and mount as environment variables on **`truth-debate-engine` ONLY** (zero secrets on `truth-app-dashboard`):
- **Core Auth & Supabase:** `ENGINE_AUTH_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- **LLM Provider Keys (10 Direct/Router Families):** `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `GROK_API_KEY`, `QWEN_API_KEY`, `META_API_KEY`, `DEEPSEEK_API_KEY`, `MIMO_API_KEY`, `Z_ai_API_KEY`, `OPENROUTER_API_KEY` (plus optional `*_API_URL` overrides).
- **Google Drive Export:** `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN` (and/or `DRIVE_UPLOAD_WEBHOOK_URL` + `DRIVE_UPLOAD_WEBHOOK_SECRET`).
- **Cloud Tasks & Runtime Config (plain env vars, non-secret):** `GCP_PROJECT_ID`, `GCP_REGION=us-central1`, `CLOUD_TASKS_QUEUE=odv1-debate-steps`, `CLOUD_RUN_ENGINE_URL` (self-target URL for tasks), `CLOUD_RUN_INVOKER_SA`, `CLOUD_RUN_PROVIDER_TIMEOUT_MS=1500000`, `ENGINE_GIT_SHA=<commit_sha>`.

### 5.2 Container Layout (`cloud-run/` -- Zero External Frameworks)
- **`cloud-run/Dockerfile.engine`:** `FROM node:24-slim`, copies `supabase/functions/debate-engine-ts/` and `cloud-run/server.ts`, runs `node --enable-source-maps cloud-run/server.ts` on `PORT=8080`. Image size `<160 MB`, cold start `~1-2s`, zero `npm install` needed!
- **`cloud-run/Dockerfile.dashboard`:** `FROM node:24-slim` (or `nginx:alpine`), serves `vercel-dashboard/public/` read-only on `PORT=8080` with `Cache-Control: no-cache` on `index.html`.
- **GitHub Auto-Deploy:** Cloud Build trigger (or GitHub Actions Workload Identity Federation) on push to `main` (gated behind explicit operator deploy authorization per `operational_doc §2` -- recommended: **manual tag / workflow_dispatch deploy** rather than blind auto-deploy on push so `operational_doc §2` approval gate is enforced mechanically!).

---

## 6. Cost Comparison (Vercel Pro vs Google Cloud Run)

| Item | Current: Vercel Pro | Target: Google Cloud Run |
|---|---|---|
| **Base Monthly Subscription** | **`\$20.00/mo`** (fixed) | **`\$0.00/mo`** (pay-per-use + generous monthly free tier) |
| **Idle Cost (`min-instances=0`)** | Included in `\$20/mo` | **`\$0.00/mo`** |
| **Compute per ~90m Debate (~25-35 stages, 2 vCPU / 2 GiB)** | Included (capped at `800s`/stage) | **~\$0.15-\$0.30 per debate** (first `180,000` vCPU-s & `360,000` GiB-s/mo **FREE** -> ~25-40 debates/mo fit inside the free tier!) |
| **Cloud Tasks (35 tasks/debate)** | Supabase `pg_net` | **`\$0.00/mo`** (first 1,000,000 billable ops/mo FREE) |
| **GCP Secret Manager (~18 secret versions)** | Included | **~\$1.08/mo** (`\$0.06`/active version/mo after 6 free versions) |
| **Artifact Registry (`~200 MB` images)** | Included | **`\$0.00/mo`** (first 0.5 GB FREE) |
| **Estimated Monthly Total** | **`\$20.00/mo`** | **`~\$1.08-\$2.00/mo`** (**~90-95% infrastructure savings** + **2.25x-4.5x timeout headroom**) |

---

## 7. Phased Cutover, Cold Vercel DR, & Verification Plan

### Phase 0: Preconditions (MUST Complete First)
1. Finish and verify **Wave B (`v0.14.0`)** and **Wave C (`v0.15.0` Grok caching + `PRE_PANEL_ENFORCERS` split)** on the current engine until TypeScript debate runs pass cleanly (`0` P0/P1 engine regressions).
2. Submit this blueprint + offline SQL/TS implementation to Claude Team for one-voice review (`WALL-14654` follow-up) and obtain independent `@grader` Section 29 **PASS** (including automated concurrent-CAS & fence-loss tests in `MemoryCheckpointStore` and mock Cloud Tasks tests).

### Phase 1: Parallel Shadow Provisioning (Zero Production Traffic Impact)
*(Requires explicit operator approval per `operational_doc §2`.)*
1. Apply `002_debate_checkpoints_cas.sql` on Supabase Postgres (strictly additive columns + 3 new RPCs; zero impact on running Vercel engine!). Verify `EXECUTE` grants (`ASK 494 A2`) and `audit_log` entry.
2. Provision GCP project resources in `us-central1`: Secret Manager secrets, `odv1-engine-sa` least-privilege IAM, Cloud Tasks queue `odv1-debate-steps`, and deploy `truth-app-dashboard` + `truth-debate-engine` (`min-instances=0`).
3. Verify `/health` (`200 OK`, `runtime: "cloud-run-node"`), verify Dashboard static UI loads all tabs (`Queue`, `Any vs Any`, `Ask Oracle`, `Sights`) cleanly against live Supabase Postgres, and verify `401` fail-closed on unauthenticated `/v1/debate/*`.

### Phase 2: Supervised Live Debate Verification on Cloud Run (Before Cutting Over Primary)
1. Launch **1 supervised live debate** directly against Cloud Run (`POST /v1/debate/start`), monitoring Cloud Tasks queue delivery, CAS `stage_version` increments, `claimed_by`/`lease_expires_at` clearing after every stage, Queue tab live auto-refresh, Drive transcript export, and `0` duplicate enforcer/judgment rows.
2. Verify **2 consecutive clean live runs** (`operational_doc §29` Two Live Runs) on Cloud Run with zero timeout/relay/CAS errors.

### Phase 3: Production Cutover & Vercel Cold DR Transition
*(Requires explicit operator approval per `operational_doc §2`.)*
1. Update Supabase `dash_launch_odv1` target URL to Cloud Run `truth-debate-engine` `/api/debate/start` (asserting prior `prosrc_md5` per `§30`, verifying `audit_log`).
2. Confirm a full autonomous debate launched from the Cloud Run Dashboard URL completes end-to-end (`DONE`, Drive export saved, Queue clean).
3. Sync `vercel-dashboard/engine/` one final time via `node tools/sync_vercel_engine.mjs` (so Cold Vercel DR holds the exact matching release) and keep `public.odv1_chain_ts_step` intact in Supabase as cold DR relay.
4. Operator cancels **Vercel Pro (`\$20/mo`)** subscription; **Vercel** stays parked as cold disaster-recovery backup (re-enable `\$20/mo` + revert `dash_launch_odv1` URL in `<2 minutes` in a disaster), **Supabase Edge Functions** remains a secondary cold backup option, and **n8n Main Rev 49** stays untouched as emergency fallback.

### Rollback Plan (`<2 Minutes`, Zero Data Loss)
- Because `public.debate_checkpoints` lives in Supabase Postgres (shared across Cloud Run and Vercel), switching `dash_launch_odv1` back to Vercel (or pausing Cloud Tasks queue `odv1-debate-steps`) immediately halts Cloud Run dispatch and restores Vercel/n8n without losing any debate rows or transcripts.

---

## 8. Non-Authorization Notice (`the_wall_manual v25 §7.1`)

This document is a **strictly offline technical blueprint** (`candidate/cloud_run_migration/migration_blueprint.md`). It authorizes **ZERO** live GCP provisioning, **ZERO** SQL migrations, **ZERO** runtime code edits, **ZERO** git commits or pushes, and **ZERO** Vercel plan changes. Every implementation step requires Coordinator dispatch, independent `@grader` Section 29 **PASS**, cross-lab validation, and explicit Operator approval (`operational_doc v152 §2`).
