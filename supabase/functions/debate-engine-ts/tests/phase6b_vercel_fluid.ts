/**
 * Phase 6b -- Vercel Fluid Compute (`vercel-dashboard/`) + Cutover & pg_net Chain Relay SQL Suite (v0.9.9).
 *
 * Verifies:
 * - V-1: `vercel-dashboard/package.json`, `vercel.json`, `tsconfig.json`, and all 8 static `public/*` files
 * - V-2: All 4 thin Node.js 24 Web-API routes (`api/debate/health|start|step|status.ts`) use `@vercel/functions`
 *        (`waitUntil`, direct `metric()`), `maxDuration = 800` on `start`/`step`, ZERO `runtime = 'edge'`
 * - V-3: `vercel-dashboard/lib/vercel_adapter.ts` dispatches cleanly against synced `vercel-dashboard/engine/index.ts`,
 *        emitting `debate.stage.completed` and `debate.stage.duration_ms` metrics and `waitUntil` tasks
 * - V-4: `candidate/vercel_cutover/dash_launch_odv1_vercel.sql` and `revert_dash_launch_odv1_n8n.sql`
 *        preserve exact live `prosrc_md5 = '6078032fa5a42d4eac82317b26d0b689'`, `truth.session_id = 'Anti_Neon_C1'`,
 *        and exact `REVOKE/GRANT` (`postgres, service_role, lab_seat` only)
 * - V-5: (#1716 v0.9.3) `vercel_adapter.ts` routes auto-chain via `${SUPABASE_URL}/rest/v1/rpc/odv1_chain_ts_step`
 *        (never calling `vercel.app/api/debate/step` directly) with 5xx retry backoff
 * - V-6: (#1716 v0.9.3) `runAsyncStep` AND `scheduleAutoChain` persist `status='failed'` (`done=true`, `error=...`)
 *        to checkpoint store when `onAutoChain` throws, preserving advanced `stage_cursor`
 * - V-7: (#1716 v0.9.3) `candidate/vercel_ts_chain_fix/odv1_chain_ts_step.sql` & `revert_odv1_chain_ts_step.sql`
 *        static audit (session_id, idempotent checkpoint guard, Vault secret, pg_net URL, exact grants, balanced parens)
 * - V-8: (#1719 v0.9.4) Every PostgREST `select=...` column list in `transports.ts` (`kjv_verses`, `original_words`,
 *        `lexicon_words`, `drift_guards`, `tensions_wall`) matches live Supabase schema (zero `definition`/`kjv_def`)
 * - V-9: (#1722 v0.9.5) Checkpointed `*B` retry stage split (`ROUND_D1B..ROUND_C4B`): 1 LLM call per `stepDebate`,
 *        JSON checkpoint round-trip of `pending_round_retry`, `BAR.strike` after retry, missing-pending salvage,
 *        and legacy `stageRoundsD1C4` sequential compatibility
 * - V-10: (#1727/#1728/#1731 v0.9.7) Checkpointed `PANEL_RESERVE_SUB` & `REREAD_AND_GATE` splits + per-call `timeout_ms`
 *         override in `postWithRetry` + per-slot timing logs + `buildRecordDebateRowBody` `engine` & `guards_loaded` int4 +
 *         `stagePersistAndDrive` null-`debate_id` fallback + PostgREST error body propagation (`V-10e`)
 * - V-11: (#1734 v0.9.8) `createNodeLongTimeoutFetch()` end-to-end against local `node:http` server (POST JSON + headers +
 *         `AbortSignal` socket teardown), `postWithRetry` no-retry on `UND_ERR_HEADERS_TIMEOUT` & elapsed cap, retry logging,
 *         and `buildVercelRouterOptions()` -> `createLiveTransportsFromEnv` `fetchImpl` wiring
 * - V-12: (#1743 v0.9.9) `dedupeEnforcerLogRows` + `panel_pipeline.ts` live `debate_enforcer_log` CHECK-constraint parity
 *         (`kind`, `cure_status`, `seat_role`) across every Run 1 emitted status/role/kind
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION } from '../core/contracts.ts';
import { runRereadAndGate } from '../core/panel_pipeline.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { PANEL_CALL_TIMEOUT_MS, PANEL_PRIMARY_CALL_TIMEOUT_MS } from '../orchestrator/stages_panel.ts';
import {
  buildRecordDebateRowBody,
  dedupeEnforcerLogRows,
  stageEarlySave,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import { stageRoundsD1C4 } from '../orchestrator/stages_rounds.ts';
import { createLiveDbTransport, createLiveLlmTransport, createLiveTransportsFromEnv, createMockTransports } from '../orchestrator/transports.ts';
import type { EnforcerLogEntry, JudgeSeatOutcome } from '../orchestrator/types.ts';
import {
  buildVercelRouterOptions,
  createNodeLongTimeoutFetch,
  dispatchVercelDebateRequest,
} from '../../../../vercel-dashboard/lib/vercel_adapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const VERCEL_DIR = path.join(ROOT, 'vercel-dashboard');
const SQL_DIR = path.join(ROOT, 'candidate', 'vercel_cutover');

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function main(): Promise<void> {
  console.log('=== Phase 6b: Vercel Fluid Compute & Cutover SQL Suite (v0.9.9) ===');

  // V-1: Config files + all 8 untouched static dashboard files
  const pkg = JSON.parse(fs.readFileSync(path.join(VERCEL_DIR, 'package.json'), 'utf8')) as Record<string, unknown>;
  const vcfg = JSON.parse(fs.readFileSync(path.join(VERCEL_DIR, 'vercel.json'), 'utf8')) as Record<string, unknown>;
  const tscfg = JSON.parse(fs.readFileSync(path.join(VERCEL_DIR, 'tsconfig.json'), 'utf8')) as Record<string, unknown>;
  const staticFiles = [
    'index.html',
    'odv1.js',
    'judge591.js',
    'jump.js',
    'patch-base.js',
    'patch.js',
    'queue.js',
    'retire.js',
  ];
  const allStaticPresent = staticFiles.every(f => fs.existsSync(path.join(VERCEL_DIR, 'public', f)));
  const funcs = (vcfg.functions || {}) as Record<string, Record<string, unknown>>;
  const rewrites = (vcfg.rewrites || []) as Array<Record<string, string>>;
  const headers = (vcfg.headers || []) as Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  const co = (tscfg.compilerOptions || {}) as Record<string, unknown>;
  check(
    'V-1 vercel-dashboard package.json, vercel.json (fluid + maxDuration=800 + ignoreCommand), tsconfig.json, and all 8 static public/* files',
    pkg.type === 'module' &&
      (pkg.engines as Record<string, string>)?.node === '24.x' &&
      String((pkg.dependencies as Record<string, string>)?.['@vercel/functions'] || '').includes('3.9') &&
      vcfg.fluid === true &&
      vcfg.ignoreCommand === '[ "$VERCEL_ENV" = "production" ] && exit 1 || exit 0' &&
      funcs['api/debate/*.ts']?.maxDuration === 800 &&
      rewrites.some(r => r.source === '/api/debate/status/:run_token' && r.destination === '/api/debate/status?run_token=:run_token') &&
      headers.some(h => h.source === '/api/debate/(.*)' && h.headers.some(x => x.key === 'Cache-Control' && x.value === 'no-store')) &&
      co.rewriteRelativeImportExtensions === true &&
      allStaticPresent,
    `static=${staticFiles.length} maxDur=${funcs['api/debate/*.ts']?.maxDuration}`,
  );

  // V-2: All 4 thin Vercel Node 24 Web-API routes
  const routeExpectations: Array<{ file: string; method: 'GET' | 'POST'; needsMaxDur: boolean }> = [
    { file: 'health.ts', method: 'GET', needsMaxDur: false },
    { file: 'start.ts', method: 'POST', needsMaxDur: true },
    { file: 'step.ts', method: 'POST', needsMaxDur: true },
    { file: 'status.ts', method: 'GET', needsMaxDur: false },
  ];
  const routeDirFiles = fs.readdirSync(path.join(VERCEL_DIR, 'api', 'debate')).sort();
  const routeChecksOk = routeExpectations.every(spec => {
    const src = fs.readFileSync(path.join(VERCEL_DIR, 'api', 'debate', spec.file), 'utf8');
    const hasImport = /import\s+\{[^}]*metric[^}]*waitUntil[^}]*\}\s+from\s+['"]@vercel\/functions['"]/.test(src) ||
      /import\s+\{[^}]*waitUntil[^}]*metric[^}]*\}\s+from\s+['"]@vercel\/functions['"]/.test(src);
    const hasHandler = new RegExp(`export\\s+async\\s+function\\s+${spec.method}\\s*\\(`).test(src);
    const noEdgeRuntime = !/runtime\s*=\s*['"]edge['"]/.test(src);
    const maxDurOk = !spec.needsMaxDur || /export\s+const\s+maxDuration\s*=\s*800\s*;/.test(src);
    return hasImport && hasHandler && noEdgeRuntime && maxDurOk;
  });
  check(
    'V-2 api/debate/{health,start,step,status}.ts export exact GET/POST + maxDuration=800 (start/step) + @vercel/functions waitUntil/metric with 0 edge runtime',
    routeDirFiles.join(',') === 'health.ts,start.ts,status.ts,step.ts' && routeChecksOk,
    `files=[${routeDirFiles.join(',')}]`,
  );

  // V-3: Live execution of vercel_adapter.ts against synced vercel-dashboard/engine/index.ts
  const { transports } = createMockTransports();
  const waitPromises: Promise<unknown>[] = [];
  const emittedMetrics: Array<{ name: string; value: number; attrs?: Record<string, string> }> = [];
  const hooks = {
    waitUntil(p: Promise<unknown>) {
      waitPromises.push(p);
    },
    metric(name: string, value: number, attrs?: Record<string, string>) {
      emittedMetrics.push({ name, value, attrs });
    },
  };

  const healthResp = await dispatchVercelDebateRequest(
    new Request('https://truth-app-dashboard.vercel.app/api/debate/health', { method: 'GET' }),
    hooks,
    { authToken: 'vercel-adapter-secret', transports },
  );
  const healthJson = (await healthResp.json()) as Record<string, unknown>;

  let chainedUrl = '';
  let chainedBody: Record<string, unknown> = {};
  const startResp = await dispatchVercelDebateRequest(
    new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-odv1-key': 'vercel-adapter-secret' },
      body: JSON.stringify({
        topic: 'Did Christ have a biological father?',
        defender: { engine: 'oracle_def', profile: 'oracle' },
        challenger: { engine: 'plain_chal', profile: 'plain' },
        auto_chain: true,
      }),
    }),
    hooks,
    {
      authToken: 'vercel-adapter-secret',
      transports,
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        chainedUrl = String(url);
        chainedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify({ ok: true, accepted: true }), { status: 202 });
      }) as typeof fetch,
    },
  );
  const startJson = (await startResp.json()) as Record<string, unknown>;
  while (waitPromises.length > 0) {
    await waitPromises.shift();
  }

  // Test skipped metric via stale expected_stage
  const staleResp = await dispatchVercelDebateRequest(
    new Request('https://truth-app-dashboard.vercel.app/api/debate/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-odv1-key': 'vercel-adapter-secret' },
      body: JSON.stringify({
        run_token: startJson.run_token,
        expected_stage: 'INIT_SEATS',
        async: true,
      }),
    }),
    hooks,
    { authToken: 'vercel-adapter-secret', transports },
  );
  const staleJson = (await staleResp.json()) as Record<string, unknown>;

  check(
    'V-3 vercel_adapter.ts + synced vercel-dashboard/engine/index.ts emit debate.stage.completed & debate.stage.duration_ms metrics, enqueue waitUntil chain, and honor expected_stage skip',
    healthResp.status === 200 &&
      healthJson.service_version === SERVICE_VERSION &&
      startResp.status === 202 &&
      chainedUrl === 'https://truth-app-dashboard.vercel.app/api/debate/step' &&
      chainedBody.expected_stage === 'PRE_CHECKS' &&
      chainedBody.async === true &&
      staleResp.status === 200 &&
      staleJson.skipped === true &&
      emittedMetrics.some(m => m.name === 'debate.stage.completed' && m.value === 1 && m.attrs?.stage === 'INIT_SEATS' && m.attrs?.outcome === 'ok') &&
      emittedMetrics.some(m => m.name === 'debate.stage.duration_ms' && m.attrs?.stage === 'INIT_SEATS' && m.attrs?.outcome === 'ok') &&
      emittedMetrics.some(m => m.name === 'debate.stage.completed' && m.attrs?.outcome === 'skipped'),
    `metrics=${emittedMetrics.length} chained=${chainedUrl} staleSkip=${staleJson.skipped}`,
  );

  // V-4: Cutover & Revert SQL verification (including exact md5 match of revert prosrc!)
  const cutoverSql = fs.readFileSync(path.join(SQL_DIR, 'dash_launch_odv1_vercel.sql'), 'utf8');
  const revertSql = fs.readFileSync(path.join(SQL_DIR, 'revert_dash_launch_odv1_n8n.sql'), 'utf8');
  const extractProsrc = (sql: string): string => {
    const m = sql.match(/AS \$function\$([\s\S]*?)\$function\$;/);
    return m ? m[1] : '';
  };
  const revertProsrc = extractProsrc(revertSql);
  const revertProsrcLfMd5 = crypto.createHash('md5').update(revertProsrc, 'utf8').digest('hex');
  const revertProsrcCrlfMd5 = crypto
    .createHash('md5')
    .update(revertProsrc.replace(/\r?\n/g, '\r\n'), 'utf8')
    .digest('hex');

  check(
    'V-4 Cutover & Revert SQL assert live prosrc_md5=6078032fa5a42d4eac82317b26d0b689, set truth.session_id=Anti_Neon_C1, keep exact grants, and revert prosrc matches live byte-for-byte',
    cutoverSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';") &&
      cutoverSql.includes("'6078032fa5a42d4eac82317b26d0b689'") &&
      cutoverSql.includes("where name = 'ts_engine_auth_token'") &&
      cutoverSql.includes("url := 'https://truth-app-dashboard.vercel.app/api/debate/start'") &&
      cutoverSql.includes("'auto_chain', true") &&
      cutoverSql.includes("'x-odv1-key'") &&
      cutoverSql.includes('REVOKE ALL ON FUNCTION public.dash_launch_odv1(text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;') &&
      cutoverSql.includes('GRANT EXECUTE ON FUNCTION public.dash_launch_odv1(text, text, text, text, text, text) TO postgres, service_role, lab_seat;') &&
      revertSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';") &&
      revertSql.includes("url := 'https://truthapp.app.n8n.cloud/webhook/oracle-debate-v1'") &&
      revertSql.includes("where name = 'odv1_start_webhook'") &&
      revertProsrcLfMd5 === 'fc20403530c067f7fd247727661f8ec7' &&
      revertProsrcCrlfMd5 === '6078032fa5a42d4eac82317b26d0b689',
    `lfMd5=${revertProsrcLfMd5} crlfMd5=${revertProsrcCrlfMd5}`,
  );

  // V-5: (#1716 v0.9.3) vercel_adapter.ts routes auto-chain EXCLUSIVELY through Supabase pg_net RPC odv1_chain_ts_step + 5xx retry
  {
    const { transports: v5Transports } = createMockTransports();
    const v5Wait: Promise<unknown>[] = [];
    const v5Calls: Array<{ url: string; apikey: string | null; auth: string | null; body: Record<string, unknown>; status: number }> = [];
    let v5Attempt = 0;

    const v5Hooks = {
      waitUntil(p: Promise<unknown>) {
        v5Wait.push(p);
      },
      env: {
        SUPABASE_URL: 'https://bhffmkginddovmdcpnty.supabase.co/',
        SUPABASE_SERVICE_ROLE_KEY: 'srk-test-chain-key',
      },
      chainRetryDelaysMs: [5, 5],
      fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
        v5Attempt++;
        const url = String(input);
        const hdrs = new Headers(init?.headers);
        const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        if (v5Attempt === 1) {
          v5Calls.push({ url, apikey: hdrs.get('apikey'), auth: hdrs.get('authorization'), body, status: 503 });
          return new Response('temporary 503', { status: 503 });
        }
        v5Calls.push({ url, apikey: hdrs.get('apikey'), auth: hdrs.get('authorization'), body, status: 200 });
        return new Response('12345', { status: 200 });
      }) as typeof fetch,
    };

    const v5Resp = await dispatchVercelDebateRequest(
      new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-odv1-key': 'v5-secret' },
        body: JSON.stringify({
          topic: 'Did Christ have a biological father?',
          defender: { engine: 'oracle_def', profile: 'oracle' },
          challenger: { engine: 'plain_chal', profile: 'plain' },
          auto_chain: true,
        }),
      }),
      v5Hooks,
      { authToken: 'v5-secret', transports: v5Transports },
    );
    const v5Json = (await v5Resp.json()) as Record<string, unknown>;
    while (v5Wait.length > 0) await v5Wait.shift();

    check(
      'V-5 (#1716 v0.9.3) vercel_adapter auto-chains via Supabase /rest/v1/rpc/odv1_chain_ts_step (never vercel.app/api/debate/step) with 5xx retry',
      v5Resp.status === 202 &&
        v5Json.auto_chained === true &&
        v5Calls.length === 2 &&
        v5Calls[0].status === 503 &&
        v5Calls[1].status === 200 &&
        v5Calls.every(
          c =>
            c.url === 'https://bhffmkginddovmdcpnty.supabase.co/rest/v1/rpc/odv1_chain_ts_step' &&
            !c.url.includes('vercel.app') &&
            c.apikey === 'srk-test-chain-key' &&
            c.auth === 'Bearer srk-test-chain-key' &&
            c.body.p_run_token === v5Json.run_token &&
            c.body.p_expected_stage === 'PRE_CHECKS',
        ),
      `calls=${v5Calls.length} url=${v5Calls[0]?.url} statuses=${v5Calls.map(c => c.status).join(',')}`,
    );
  }

  // V-6: (#1716 v0.9.3) runAsyncStep & scheduleAutoChain persist status='failed' (done=true, error=...) to checkpoint when onAutoChain throws
  {
    const { transports: v6Transports } = createMockTransports();
    const v6Wait: Promise<unknown>[] = [];
    const v6Metrics: Array<{ name: string; value: number; attrs?: Record<string, string> }> = [];
    const v6Hooks = {
      waitUntil(p: Promise<unknown>) {
        v6Wait.push(p);
      },
      metric(name: string, value: number, attrs?: Record<string, string>) {
        v6Metrics.push({ name, value, attrs });
      },
    };

    // 6a: Start without auto-chain to get checkpoint at PRE_CHECKS, then run async /step whose onAutoChain throws
    const s6Resp = await dispatchVercelDebateRequest(
      new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-odv1-key': 'v6-secret' },
        body: JSON.stringify({
          topic: 'Did Christ have a biological father?',
          defender: { engine: 'oracle_def', profile: 'oracle' },
          challenger: { engine: 'plain_chal', profile: 'plain' },
          auto_chain: false,
        }),
      }),
      v6Hooks,
      { authToken: 'v6-secret', transports: v6Transports },
    );
    const s6Json = (await s6Resp.json()) as Record<string, unknown>;
    const tok6 = String(s6Json.run_token || '');

    const step6Resp = await dispatchVercelDebateRequest(
      new Request('https://truth-app-dashboard.vercel.app/api/debate/step', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-odv1-key': 'v6-secret' },
        body: JSON.stringify({
          run_token: tok6,
          expected_stage: 'PRE_CHECKS',
          auto_chain: true,
          async: true,
        }),
      }),
      v6Hooks,
      {
        authToken: 'v6-secret',
        transports: v6Transports,
        onAutoChain: async () => {
          throw new Error('Simulated HTTP 508 chain relay failure');
        },
      },
    );
    while (v6Wait.length > 0) await v6Wait.shift();
    const failedCp6 = await v6Transports.checkpoints!.load(tok6);

    // 6b: Also verify scheduleAutoChain failure on /start persists failed checkpoint
    const s6bResp = await dispatchVercelDebateRequest(
      new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-odv1-key': 'v6-secret' },
        body: JSON.stringify({
          topic: 'Did Christ have a biological father?',
          defender: { engine: 'oracle_def', profile: 'oracle' },
          challenger: { engine: 'plain_chal', profile: 'plain' },
          auto_chain: true,
        }),
      }),
      v6Hooks,
      {
        authToken: 'v6-secret',
        transports: v6Transports,
        onAutoChain: async () => {
          throw new Error('Simulated start auto-chain outage');
        },
      },
    );
    const s6bJson = (await s6bResp.json()) as Record<string, unknown>;
    while (v6Wait.length > 0) await v6Wait.shift();
    const failedCp6b = await v6Transports.checkpoints!.load(String(s6bJson.run_token || ''));

    check(
      'V-6 (#1716 v0.9.3) runAsyncStep & scheduleAutoChain persist done=true + error (status=failed) to checkpoint store when onAutoChain throws without clobbering stage_cursor',
      step6Resp.status === 202 &&
        failedCp6?.done === true &&
        failedCp6?.stage_cursor === 'ACCEPT_POSTURE' &&
        Boolean(failedCp6?.error?.includes('Simulated HTTP 508 chain relay failure')) &&
        v6Metrics.some(m => m.name === 'debate.stage.completed' && m.attrs?.outcome === 'error') &&
        failedCp6b?.done === true &&
        failedCp6b?.stage_cursor === 'PRE_CHECKS' &&
        Boolean(failedCp6b?.error?.includes('Simulated start auto-chain outage')),
      `cp6Stage=${failedCp6?.stage_cursor} cp6Err=${failedCp6?.error} cp6bStage=${failedCp6b?.stage_cursor}`,
    );
  }

  // V-7: (#1716 v0.9.3) Static audit of candidate/vercel_ts_chain_fix/odv1_chain_ts_step.sql + revert_odv1_chain_ts_step.sql
  {
    const chainSqlDir = path.join(ROOT, 'candidate', 'vercel_ts_chain_fix');
    const chainSql = fs.readFileSync(path.join(chainSqlDir, 'odv1_chain_ts_step.sql'), 'utf8');
    const revertChainSql = fs.readFileSync(path.join(chainSqlDir, 'revert_odv1_chain_ts_step.sql'), 'utf8');
    const countParens = (sql: string) => {
      const s = sql.replace(/--[^\n]*/g, '').replace(/'(?:''|[^'])*'/g, "''");
      const open = (s.match(/\(/g) || []).length;
      const close = (s.match(/\)/g) || []).length;
      return { ok: open === close && open > 0, open, close };
    };
    const p1 = countParens(chainSql);
    const p2 = countParens(revertChainSql);
    check(
      'V-7 (#1716 v0.9.3) odv1_chain_ts_step.sql & revert_odv1_chain_ts_step.sql carry session_id, idempotent checkpoint guard, Vault secret, pg_net URL, exact grants, balanced parens',
      chainSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';") &&
        chainSql.includes('CREATE OR REPLACE FUNCTION public.odv1_chain_ts_step(p_run_token text, p_expected_stage text)') &&
        chainSql.includes('RETURNS bigint') &&
        chainSql.includes('SECURITY DEFINER') &&
        chainSql.includes("c.status = 'running'") &&
        chainSql.includes('c.stage_cursor = v_stage') &&
        chainSql.includes('RETURN 0;') &&
        chainSql.includes("WHERE name = 'ts_engine_auth_token'") &&
        chainSql.includes("url := 'https://truth-app-dashboard.vercel.app/api/debate/step'") &&
        chainSql.includes("'x-odv1-key'") &&
        chainSql.includes("'auto_chain', true") &&
        chainSql.includes("'async', true") &&
        chainSql.includes('timeout_milliseconds := 15000') &&
        chainSql.includes('REVOKE ALL ON FUNCTION public.odv1_chain_ts_step(text, text) FROM PUBLIC, anon, authenticated;') &&
        chainSql.includes('GRANT EXECUTE ON FUNCTION public.odv1_chain_ts_step(text, text) TO postgres, service_role, lab_seat;') &&
        revertChainSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';") &&
        revertChainSql.includes('DROP FUNCTION IF EXISTS public.odv1_chain_ts_step(text, text);') &&
        p1.ok &&
        p2.ok,
      `chainParens=${p1.open}/${p1.close} revertParens=${p2.open}/${p2.close}`,
    );
  }

  // V-8: (#1719 v0.9.4) PostgREST select=... live schema column audit across transports.ts
  {
    const transportsSrc = fs.readFileSync(
      path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts', 'orchestrator', 'transports.ts'),
      'utf8',
    );
    const liveSchemaCols: Record<string, Set<string>> = {
      kjv_verses: new Set(['id', 'book', 'chapter', 'verse', 'text', 'testament']),
      original_words: new Set([
        'id',
        'language',
        'book',
        'chapter',
        'verse',
        'word_position',
        'original_script',
        'transliteration',
        'strongs_number',
        'morph',
        'text_base',
        'variant_alt',
        'authority_status',
        'source',
      ]),
      lexicon_words: new Set([
        'id',
        'strongs_number',
        'language',
        'original_script',
        'transliteration',
        'anchor_gloss',
        'created_at',
        'updated_at',
      ]),
      drift_guards: new Set([
        'id',
        'rule_num',
        'subject',
        'rule',
        'anchor_verses',
        'priority',
        'always_inject',
        'compaction_read',
      ]),
      tensions_wall: new Set(['id', 'item', 'anchor_verse', 'status', 'notes']),
    };

    const queryRe = /\b(kjv_verses|original_words|lexicon_words|drift_guards|tensions_wall)\?[^`'"]*?select=([a-z0-9_,*]+)/g;
    const foundTables = new Set<string>();
    const badCols: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = queryRe.exec(transportsSrc)) !== null) {
      const tbl = m[1];
      const cols = m[2].split(',').map(c => c.trim()).filter(Boolean);
      foundTables.add(tbl);
      const allowed = liveSchemaCols[tbl];
      for (const c of cols) {
        if (c === '*') continue;
        if (!allowed.has(c)) badCols.push(`${tbl}.${c}`);
      }
    }
    const all5Found = ['kjv_verses', 'original_words', 'lexicon_words', 'drift_guards', 'tensions_wall'].every(t =>
      foundTables.has(t),
    );
    const lexNoBad =
      !/lexicon_words\?[^`'"]*(?:definition|kjv_def)/.test(transportsSrc) &&
      transportsSrc.includes('lexicon_words?select=strongs_number,language,original_script,transliteration,anchor_gloss&limit=1000');

    check(
      'V-8 (#1719 v0.9.4) All PostgREST select=... queries in transports.ts match live Supabase schema (lexicon_words drops nonexistent definition/kjv_def)',
      all5Found && badCols.length === 0 && lexNoBad,
      `tables=[${[...foundTables].sort().join(',')}] badCols=[${badCols.join(',')}]`,
    );
  }

  // V-9: (#1722 v0.9.5) Checkpointed *B retry stage split (ROUND_D1B..ROUND_C4B)
  {
    const v9Calls: Array<{ stage: string; msgCount: number }> = [];
    const { transports: v9Transports } = createMockTransports({
      onLlmCall(req) {
        v9Calls.push({ stage: req.stage, msgCount: req.messages.length });
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 15, completion_tokens: 5, cost_usd: 0.001, finish_reason: 'stop' };
        }
        if (req.stage === 'ROUND_C2') {
          return { text: '[L1] Challenger R2 [BAR_VIOLATION] first draft.', prompt_tokens: 120, completion_tokens: 45, cost_usd: 0.002, finish_reason: 'stop' };
        }
        if (req.stage === 'ROUND_C2B') {
          return { text: '[L1] Challenger R2 clean revised answer from Luke 1:34.', prompt_tokens: 150, completion_tokens: 50, cost_usd: 0.003, finish_reason: 'stop' };
        }
        if (req.stage === 'ROUND_D3') {
          return { text: '[L1] Defender R3 [BAR_VIOLATION] barred first draft.', prompt_tokens: 130, completion_tokens: 48, cost_usd: 0.002, finish_reason: 'stop' };
        }
        if (req.stage === 'ROUND_D3B') {
          return { text: '[L1] Defender R3 still has [BAR_VIOLATION] in retry.', prompt_tokens: 160, completion_tokens: 52, cost_usd: 0.003, finish_reason: 'stop' };
        }
        return { text: `[L1] ${req.stage} clean argument citing Romans 1:3.`, prompt_tokens: 100, completion_tokens: 40, cost_usd: 0.001, finish_reason: 'stop' };
      },
    });

    let cp = createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'oracle_def', profile: 'oracle' },
      challenger: { engine: 'plain_chal', profile: 'plain' },
    });

    // Step up to ROUND_C2
    while (cp.stage_cursor !== 'ROUND_C2' && !cp.done) {
      cp = await stepDebate(cp, v9Transports);
    }

    // Step 1: ROUND_C2 makes EXACTLY 1 LLM call and checkpoints ROUND_C2B
    const beforeC2 = v9Calls.length;
    const cpAfterC2 = await stepDebate(cp, v9Transports);
    const c2StepCalls = v9Calls.slice(beforeC2);
    // Simulate Supabase jsonb persistence round-trip before ROUND_C2B
    const cpC2Reloaded = JSON.parse(JSON.stringify(cpAfterC2));

    // Step 2: ROUND_C2B makes EXACTLY 1 LLM call, clears pending_round_retry, and advances to MID_DEBATE_GRANTS_R2
    const beforeC2B = v9Calls.length;
    const cpAfterC2B = await stepDebate(cpC2Reloaded, v9Transports);
    const c2bStepCalls = v9Calls.slice(beforeC2B);

    // Step 2b (Wave AG Item 9): MID_DEBATE_GRANTS_R2 advances cleanly to ROUND_D3
    const cpAfterMdgR2 = await stepDebate(cpAfterC2B, v9Transports);

    // Step 3: ROUND_D3 makes EXACTLY 1 LLM call and checkpoints ROUND_D3B
    const beforeD3 = v9Calls.length;
    const cpAfterD3 = await stepDebate(cpAfterMdgR2, v9Transports);
    const d3StepCalls = v9Calls.slice(beforeD3);
    const cpD3Reloaded = JSON.parse(JSON.stringify(cpAfterD3));

    // Step 4: ROUND_D3B makes EXACTLY 1 LLM call, strikes remaining [BAR_VIOLATION], clears pending, advances to ROUND_C3
    const beforeD3B = v9Calls.length;
    const cpAfterD3B = await stepDebate(cpD3Reloaded, v9Transports);
    const d3bStepCalls = v9Calls.slice(beforeD3B);

    // Negative control: stepping ROUND_D3B with null pending_round_retry fails and runs POST_ROUND_STAGES salvage
    const brokenD3B = { ...cpD3Reloaded, pending_round_retry: null };
    const salvagedD3B = await stepDebate(brokenD3B, v9Transports);

    // Legacy compatibility: stageRoundsD1C4 executes all 8 rounds including *B retries sequentially to SYNTHESIS
    const legacyCalls: string[] = [];
    const { transports: legacyTransports } = createMockTransports({
      onLlmCall(req) {
        legacyCalls.push(req.stage);
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 15, completion_tokens: 5, cost_usd: 0.001, finish_reason: 'stop' };
        }
        if (req.stage === 'ROUND_D3') {
          return { text: '[L1] Legacy D3 [BAR_VIOLATION].', prompt_tokens: 100, completion_tokens: 30, cost_usd: 0.002, finish_reason: 'stop' };
        }
        if (req.stage === 'ROUND_D3B') {
          return { text: '[L1] Legacy D3B clean fix.', prompt_tokens: 120, completion_tokens: 35, cost_usd: 0.002, finish_reason: 'stop' };
        }
        return { text: `[L1] ${req.stage} clean legacy round from Romans 1:3.`, prompt_tokens: 100, completion_tokens: 30, cost_usd: 0.001, finish_reason: 'stop' };
      },
    });
    let legacyCp = createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'oracle_def', profile: 'oracle' },
      challenger: { engine: 'plain_chal', profile: 'plain' },
    });
    while (legacyCp.stage_cursor !== 'ROUND_D1' && !legacyCp.done) {
      legacyCp = await stepDebate(legacyCp, legacyTransports);
    }
    const legacyDone = await stageRoundsD1C4(legacyCp, legacyTransports);

    const c2Rec = cpAfterC2B.round_records.find(r => r.round_key === 'C2');
    const d3Rec = cpAfterD3B.round_records.find(r => r.round_key === 'D3');
    const d3Costs = cpAfterD3B.call_costs.filter(c => c.stage === 'ROUND_D3' || c.stage === 'ROUND_D3B');

    check(
      'V-9 (#1722 v0.9.5) Checkpointed *B retry stages execute 1 LLM call per stepDebate, round-trip pending_round_retry JSON, apply BAR.strike, salvage missing pending, and keep stageRoundsD1C4 backward-compatible',
      cp.stage_cursor === 'ROUND_C2' &&
        c2StepCalls.length === 1 &&
        c2StepCalls[0].stage === 'ROUND_C2' &&
        cpAfterC2.stage_cursor === 'ROUND_C2B' &&
        cpAfterC2.pending_round_retry?.round_key === 'C2' &&
        !cpAfterC2.rounds.DR2 &&
        cpAfterC2.call_costs.some(c => c.stage === 'ROUND_C2') &&
        c2bStepCalls.length === 1 &&
        c2bStepCalls[0].stage === 'ROUND_C2B' &&
        c2bStepCalls[0].msgCount === c2StepCalls[0].msgCount + 2 &&
        cpAfterC2B.stage_cursor === 'MID_DEBATE_GRANTS_R2' &&
        cpAfterMdgR2.stage_cursor === 'ROUND_D3' &&
        cpAfterC2B.pending_round_retry === null &&
        cpAfterC2B.rounds.DR2 === '[L1] Challenger R2 clean revised answer from Luke 1:34.' &&
        c2Rec?.retried === true &&
        d3StepCalls.length === 1 &&
        d3StepCalls[0].stage === 'ROUND_D3' &&
        cpAfterD3.stage_cursor === 'ROUND_D3B' &&
        cpAfterD3.pending_round_retry?.round_key === 'D3' &&
        d3bStepCalls.length === 1 &&
        d3bStepCalls[0].stage === 'ROUND_D3B' &&
        cpAfterD3B.stage_cursor === 'ROUND_C3' &&
        cpAfterD3B.pending_round_retry === null &&
        Boolean(cpAfterD3B.rounds.CR3?.includes('[VOID (pkgBAR):')) &&
        !cpAfterD3B.rounds.CR3?.includes('[BAR_VIOLATION]') &&
        d3Rec?.retried === true &&
        d3Costs.length === 2 &&
        cpAfterD3B.completed_stages.includes('ROUND_D3') &&
        cpAfterD3B.completed_stages.includes('ROUND_D3B') &&
        salvagedD3B.done === true &&
        salvagedD3B.stage_cursor === 'FAILED' &&
        salvagedD3B.salvage_written === true &&
        Boolean(salvagedD3B.error?.includes('missing or mismatched pending_round_retry')) &&
        legacyCp.stage_cursor === 'ROUND_D1' &&
        legacyDone.stage_cursor === 'SYNTHESIS' &&
        legacyDone.pending_round_retry === null &&
        legacyCalls.includes('ROUND_D3') &&
        legacyCalls.includes('ROUND_D3B') &&
        legacyDone.rounds.CR3 === '[L1] Legacy D3B clean fix.',
      `c2Start=${cp.stage_cursor} c2Calls=${c2StepCalls.length}/${c2bStepCalls.length} d3Calls=${d3StepCalls.length}/${d3bStepCalls.length} d3Costs=${d3Costs.length} salvage=${salvagedD3B.salvage_written} legacy=${legacyDone.stage_cursor}`,
    );
  }

  // V-10: (#1727 v0.9.6) Checkpointed PANEL_RESERVE_SUB & REREAD_AND_GATE splits + per-call timeout_ms + timing logs
  {
    const v10Calls: Array<{ stage: string; seat: string; timeout_ms?: number }> = [];
    const v10Logs: string[] = [];
    const origLog = console.log;
    console.log = (...args: unknown[]) => {
      const line = args.map(a => String(a)).join(' ');
      if (line.includes('[debate-engine-ts]')) v10Logs.push(line);
      else origLog(...args);
    };

    try {
      const { transports: v10Transports } = createMockTransports({
        onLlmCall(req) {
          v10Calls.push({ stage: req.stage, seat: req.seat, timeout_ms: req.timeout_ms });
          if (req.stage === 'ACCEPT_POSTURE') {
            return { text: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.', prompt_tokens: 15, completion_tokens: 10, cost_usd: 0.001, finish_reason: 'stop' };
          }
          if (req.stage === 'PANEL_JUDGING' && req.seat === 'judge_2') {
            throw new Error('Simulated slow judge_2 timeout at 540000ms');
          }
          if (req.stage === 'PANEL_JUDGING' || req.stage === 'RESERVE_JUDGING') {
            return {
              text: JSON.stringify({
                verdict_tag: 'HELD',
                defense_standing: 'SELF-SUPPORTED',
                challenge_standing: 'PROP-DEPENDENT',
                conceded_links: 0,
                challenger_conceded_links: 1,
              }),
              prompt_tokens: 200,
              completion_tokens: 80,
              cost_usd: 0.004,
              finish_reason: 'stop',
            };
          }
          if (req.stage === 'PANEL_SENDBACK') {
            return {
              text: 'S1 || CHANGE TO: Answer directly cites Romans 1:3 seed line || Fixed line on send-back.',
              prompt_tokens: 120,
              completion_tokens: 40,
              cost_usd: 0.002,
              finish_reason: 'stop',
            };
          }
          if (req.stage === 'PANEL_REREAD') {
            return {
              text: 'S1 || AGREE || Replaced line matches transcript.',
              prompt_tokens: 90,
              completion_tokens: 20,
              cost_usd: 0.001,
              finish_reason: 'stop',
            };
          }
          if (req.stage === 'PANEL_GATE') {
            return {
              text: 'G1 || KEEP || Standing stands.',
              prompt_tokens: 90,
              completion_tokens: 20,
              cost_usd: 0.001,
              finish_reason: 'stop',
            };
          }
          return { text: `[L1] ${req.stage} clean argument citing Romans 1:3.`, prompt_tokens: 100, completion_tokens: 40, cost_usd: 0.001, finish_reason: 'stop' };
        },
      });

      let cp = createInitialCheckpoint({
        topic: 'Did Christ have a biological father?',
        defender: { engine: 'oracle_def', profile: 'oracle' },
        challenger: { engine: 'plain_chal', profile: 'plain' },
        flags: { lazy_accept: true },
      });
      while (cp.stage_cursor !== 'PANEL_JUDGING' && !cp.done) {
        cp = await stepDebate(cp, v10Transports);
      }

      // (a) PANEL_JUDGING: judge_2 fails -> saves 2 succeeded judges + pending_panel_sub, yields PANEL_RESERVE_SUB (0 RESERVE_JUDGING calls)
      const beforePJ = v10Calls.length;
      const cpAfterPJ = await stepDebate(cp, v10Transports);
      const pjCalls = v10Calls.slice(beforePJ);
      const cpPJReloaded = JSON.parse(JSON.stringify(cpAfterPJ));

      // Negative control: PANEL_RESERVE_SUB without pending_panel_sub salvages cleanly
      const salvagedMissingSub = await stepDebate({ ...cpPJReloaded, pending_panel_sub: null }, v10Transports);

      // Step 2: PANEL_RESERVE_SUB calls ONLY reserve, splices into slot 1, clears pending_panel_sub, advances to PANEL_CURING
      const beforeSub = v10Calls.length;
      const cpAfterSub = await stepDebate(cpPJReloaded, v10Transports);
      const subCalls = v10Calls.slice(beforeSub);

      // (b) SENDBACK_REREAD_GATE -> REREAD_AND_GATE split: inject sb_items onto seat 0 at SENDBACK_REREAD_GATE
      let cpSb = { ...cpAfterSub, stage_cursor: 'SENDBACK_REREAD_GATE' as const };
      // First check negative control: zero sb_items skips REREAD_AND_GATE directly
      const cpNoSb = await stepDebate(cpSb, v10Transports);

      // Now inject a live LLM-enforcer send-back item onto panel_judgments[0] with reread_enabled=true (P1-S3-2)
      cpSb = {
        ...cpAfterSub,
        flags: { ...cpAfterSub.flags, reread_enabled: true },
        stage_cursor: 'SENDBACK_REREAD_GATE',
        panel_judgments: cpAfterSub.panel_judgments.map((j, i) =>
          i === 0 ? { ...j, sb_items: [{ sid: 'S1', rule: 'E-ANS', line: 'old line', why: '(right: MEETS) missing Romans 1:3', four_layer_ok: true }] } : j,
        ),
      };
      const beforeSB = v10Calls.length;
      const cpAfterSB = await stepDebate(cpSb, v10Transports);
      const sbCalls = v10Calls.slice(beforeSB);
      const cpSBReloaded = JSON.parse(JSON.stringify(cpAfterSB));

      const beforeRG = v10Calls.length;
      const cpAfterRG = await stepDebate(cpSBReloaded, v10Transports);
      const rgCalls = v10Calls.slice(beforeRG);

      // (c) Per-call timeout_ms override honored in createLiveLlmTransport postWithRetry
      let timeoutAttempts = 0;
      let timeoutErrMsg = '';
      const liveLlm = createLiveLlmTransport({
        endpoints: { openai: { url: 'https://mock.local/v1/chat/completions', apiKey: 'test-key' } },
        timeoutMs: 10_000,
        noRetryAbortThresholdMs: 25,
        maxTries: 3,
        waitBetweenTriesMs: 5,
        fetchImpl: ((_url: unknown, init?: { signal?: AbortSignal }) => {
          timeoutAttempts++;
          return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('AbortError: signal aborted')));
          });
        }) as unknown as typeof fetch,
      });
      const tOut0 = Date.now();
      try {
        await liveLlm.call({
          stage: 'PANEL_JUDGING',
          seat: 'judge_1',
          fam: 'openai',
          model: 'gpt-test',
          timeout_ms: 40,
          messages: [{ role: 'user', content: 'hi' }],
        });
      } catch (err) {
        timeoutErrMsg = err instanceof Error ? err.message : String(err);
      }
      const tOutElapsed = Date.now() - tOut0;

      // (d) (#1728) buildRecordDebateRowBody includes non-empty `engine`, stageEarlySave logs failure,
      //     and stagePersistAndDrive creates the debate_results row first when cp.debate_id is null
      const rowBody = buildRecordDebateRowBody(cpAfterRG, false);
      const { transports: dTransports, telemetry: dTelemetry } = createMockTransports();
      const origErr = console.error;
      const errLogs: string[] = [];
      console.error = (...args: unknown[]) => errLogs.push(args.map(a => String(a)).join(' '));
      let earlySaveFailedCp = cpAfterRG;
      try {
        const { transports: failEarlyTransports } = createMockTransports({ failEarlySave: true });
        earlySaveFailedCp = await stageEarlySave(cpAfterRG, failEarlyTransports);
      } finally {
        console.error = origErr;
      }
      const persistedFallback = await stagePersistAndDrive(
        { ...cpAfterRG, debate_id: null, save_failed: true },
        dTransports,
      );
      const rowRpc = dTelemetry.dbWrites.find(c => c.rpc === 'record_debate_row');
      const rowRpcPayload = (rowRpc?.payload as { payload?: Record<string, unknown> } | undefined)?.payload;
      const subRpc = dTelemetry.dbWrites.find(c => c.rpc === 'odv1_record_panel_substitution');
      const jdgRpc = dTelemetry.dbWrites.find(c => c.rpc === 'record_debate_judgment');
      const drvRpc = dTelemetry.dbWrites.find(c => c.rpc === 'derive_debate_outcome');
      const firstRpcIsRow = dTelemetry.dbWrites[0]?.rpc === 'record_debate_row';
      const fallbackId = persistedFallback.debate_id;
      const v10dOk =
        rowBody.engine === 'plain_chal' &&
        earlySaveFailedCp.save_failed === true &&
        errLogs.some(l => l.includes('EARLY_SAVE record_debate_row failed:')) &&
        firstRpcIsRow &&
        rowRpcPayload?.engine === 'plain_chal' &&
        fallbackId != null &&
        persistedFallback.save_failed === false &&
        (subRpc?.payload as Record<string, unknown> | undefined)?.p_debate_id === fallbackId &&
        ((jdgRpc?.payload as { payload?: Record<string, unknown> } | undefined)?.payload?.debate_id) === fallbackId &&
        (drvRpc?.payload as Record<string, unknown> | undefined)?.p_debate_id === fallbackId;

      // (e) (#1731 v0.9.7) buildRecordDebateRowBody.guards_loaded is always an integer (int4) +
      //     PostgREST rpcPost & restGet surface server HTTP error body text
      const rowWithArr = buildRecordDebateRowBody(
        {
          ...cpAfterRG,
          arsenal_raw: {
            guards_text: '',
            conclusions_text: '',
            tensions_text: '',
            served_labels: [],
            guards_loaded: ['DG-1', 'DG-5', 'DG-8'],
          },
        },
        false,
      );
      const rowNoRaw = buildRecordDebateRowBody({ ...cpAfterRG, arsenal_raw: null }, false);
      const rowWithNum = buildRecordDebateRowBody(
        {
          ...cpAfterRG,
          arsenal_raw: {
            guards_text: '',
            conclusions_text: '',
            tensions_text: '',
            served_labels: [],
            guards_loaded: 30,
          },
        },
        false,
      );
      const errDb = createLiveDbTransport({
        supabaseUrl: 'https://mock.supabase.co',
        anonKey: 'anon-k',
        serviceRoleKey: 'srk-k',
        maxWriteTries: 1,
        writeRetryDelayMs: 0,
        fetchImpl: (async (url: unknown) => {
          const u = String(url);
          if (u.includes('/rpc/')) {
            return new Response(
              JSON.stringify({ code: '22P02', message: 'invalid input syntax for type integer: "DG-1"' }),
              { status: 400 },
            );
          }
          return new Response(
            JSON.stringify({ code: '42703', message: 'column lexicon_words.bad_col does not exist' }),
            { status: 400 },
          );
        }) as unknown as typeof fetch,
      });
      let rpcErrMsg = '';
      try {
        await errDb.recordDebateRow({ payload: { topic: 'x' } });
      } catch (e) {
        rpcErrMsg = e instanceof Error ? e.message : String(e);
      }
      let getErrMsg = '';
      try {
        await errDb.readActiveModels();
      } catch (e) {
        getErrMsg = e instanceof Error ? e.message : String(e);
      }
      const v10eOk =
        typeof rowWithArr.guards_loaded === 'number' &&
        rowWithArr.guards_loaded === 3 &&
        typeof rowNoRaw.guards_loaded === 'number' &&
        rowNoRaw.guards_loaded === (cpAfterRG.arsenal?.guards || []).length &&
        typeof rowWithNum.guards_loaded === 'number' &&
        rowWithNum.guards_loaded === 30 &&
        rpcErrMsg.includes('HTTP 400:') &&
        rpcErrMsg.includes('invalid input syntax for type integer') &&
        getErrMsg.includes('HTTP 400:') &&
        getErrMsg.includes('does not exist');

      const slotSeatsAfterSub = cpAfterSub.panel_judgments.map(j => j.seat);
      const pjJudgeCalls = pjCalls.filter(c => c.stage === 'PANEL_JUDGING');
      const hasTimingLogs =
        v10Logs.some(l => l.includes('stage=PANEL_JUDGING') && l.includes('phase=yield_reserve')) &&
        v10Logs.some(l => l.includes('stage=PANEL_RESERVE_SUB') && l.includes('phase=judge')) &&
        v10Logs.some(l => l.includes('stage=PANEL_SENDBACK') && l.includes('phase=sendback')) &&
        v10Logs.some(l => l.includes('stage=PANEL_REREAD') && l.includes('phase=reread'));

      check(
        'V-10 (#1727/#1728/#1731 v0.9.7) PANEL_RESERVE_SUB & REREAD_AND_GATE splits, timeout_ms, timing logs, record_debate_row engine + guards_loaded int4 + null debate_id fallback, and PostgREST error body verified',
        cp.stage_cursor === 'PANEL_JUDGING' &&
          cpAfterPJ.stage_cursor === 'PANEL_RESERVE_SUB' &&
          cpAfterPJ.pending_panel_sub?.failed_slot_idx === 1 &&
          cpAfterPJ.pending_panel_sub?.failed_seat === 'judge_2' &&
          cpAfterPJ.pending_panel_sub?.succeeded_outcomes.length === 2 &&
          cpAfterPJ.panel_judgments.length === 2 &&
          !pjCalls.some(c => c.stage === 'RESERVE_JUDGING') &&
          pjJudgeCalls.every(c => c.timeout_ms === PANEL_PRIMARY_CALL_TIMEOUT_MS) &&
          salvagedMissingSub.done === true &&
          salvagedMissingSub.salvage_written === true &&
          subCalls.filter(c => c.stage === 'RESERVE_JUDGING').length === 1 &&
          subCalls.find(c => c.stage === 'RESERVE_JUDGING')?.timeout_ms === PANEL_PRIMARY_CALL_TIMEOUT_MS &&
          cpAfterSub.stage_cursor === 'JUDGE_CONTRADICTION' &&
          cpAfterSub.pending_panel_sub === null &&
          cpAfterSub.panel_substitution?.slot === 1 &&
          cpAfterSub.panel_substitution?.failed_seat === 'judge_2' &&
          slotSeatsAfterSub.length === 3 &&
          slotSeatsAfterSub[0] === 'judge_1' &&
          slotSeatsAfterSub[1] === cpAfterSub.panel_substitution?.substitute &&
          slotSeatsAfterSub[2] === 'judge_3' &&
          cpNoSb.stage_cursor === 'SCORE_PANEL' &&
          cpNoSb.pending_sendback_results === null &&
          cpAfterSB.stage_cursor === 'REREAD_AND_GATE' &&
          Array.isArray(cpAfterSB.pending_sendback_results) &&
          cpAfterSB.pending_sendback_results.length === 1 &&
          sbCalls.every(c => c.stage === 'PANEL_SENDBACK') &&
          !sbCalls.some(c => c.stage === 'PANEL_REREAD' || c.stage === 'PANEL_GATE') &&
          cpAfterRG.pending_sendback_results === null &&
          (cpAfterRG.stage_cursor === 'ALTERNATE_PASS_1' || cpAfterRG.stage_cursor === 'SCORE_PANEL') &&
          rgCalls.some(c => c.stage === 'PANEL_REREAD') &&
          !rgCalls.some(c => c.stage === 'PANEL_SENDBACK') &&
          timeoutAttempts === 1 &&
          timeoutErrMsg.includes('timed out after 40ms') &&
          tOutElapsed < 2000 &&
          hasTimingLogs &&
          v10dOk &&
          v10eOk,
        `pjNext=${cpAfterPJ.stage_cursor} subSlots=[${slotSeatsAfterSub.join(',')}] sbNext=${cpAfterSB.stage_cursor} rgNext=${cpAfterRG.stage_cursor} tOut=${tOutElapsed}ms(tries=${timeoutAttempts}) logs=${v10Logs.length} v10d=${v10dOk} v10e=${v10eOk}`,
      );
    } finally {
      console.log = origLog;
    }
  }

  // V-11: (#1734 v0.9.8) createNodeLongTimeoutFetch() + postWithRetry UND_ERR_HEADERS_TIMEOUT/elapsed no-retry + retry warn + router fetchImpl wiring
  {
    let serverSocketClosedOnAbort = false;
    const server = http.createServer((req, res) => {
      if (req.url === '/echo' && req.method === 'POST') {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
          res.writeHead(200, {
            'content-type': 'application/json',
            'x-custom-echo': String(req.headers['x-test-hdr'] || ''),
          });
          res.end(JSON.stringify({ ok: true, got: parsed, auth: req.headers.authorization || '' }));
        });
        return;
      }
      if (req.url === '/hang') {
        req.on('close', () => {
          serverSocketClosedOnAbort = true;
        });
        // Intentionally hold headers open until client aborts
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const nodeFetch = createNodeLongTimeoutFetch();

    try {
      // (a1) Real HTTP POST with custom headers + JSON response
      const echoResp = await nodeFetch(`${baseUrl}/echo`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer test-node-fetch',
          'x-test-hdr': 'long-timeout-ok',
        },
        body: JSON.stringify({ model: 'qwen4max', prompt: 'hello' }),
      });
      const echoJson = (await echoResp.json()) as Record<string, unknown>;

      // (a2) Real HTTP hang aborted cleanly via AbortController
      const ac = new AbortController();
      const abortTimer = setTimeout(() => ac.abort(), 50);
      let abortCaught = false;
      try {
        await nodeFetch(`${baseUrl}/hang`, { method: 'POST', body: '{}', signal: ac.signal });
      } catch (err) {
        abortCaught = err instanceof Error && (/abort/i.test(err.name) || /abort/i.test(err.message));
      } finally {
        clearTimeout(abortTimer);
      }
      await new Promise(r => setTimeout(r, 40));

      // (b1) postWithRetry: UND_ERR_HEADERS_TIMEOUT throws immediately on attempt 1 (NO retry)
      let undiciAttempts = 0;
      let undiciErr = '';
      const undiciLlm = createLiveLlmTransport({
        endpoints: { qwen: { url: 'https://mock.qwen/v1/chat/completions', apiKey: 'k' } },
        maxTries: 3,
        waitBetweenTriesMs: 5,
        fetchImpl: (async () => {
          undiciAttempts++;
          const cause = Object.assign(new Error('Headers Timeout Error'), { code: 'UND_ERR_HEADERS_TIMEOUT' });
          throw new TypeError('fetch failed', { cause });
        }) as unknown as typeof fetch,
      });
      try {
        await undiciLlm.call({
          stage: 'PANEL_JUDGING',
          seat: 'qwen4max',
          fam: 'qwen',
          model: 'qwen3.5-max',
          messages: [{ role: 'user', content: 'judge' }],
        });
      } catch (err) {
        undiciErr = err instanceof Error ? err.message : String(err);
      }

      // (b2) postWithRetry: attempt elapsed >= noRetryAbortThresholdMs does NOT retry
      let elapsedAttempts = 0;
      let elapsedErr = '';
      const elapsedLlm = createLiveLlmTransport({
        endpoints: { qwen: { url: 'https://mock.qwen/v1/chat/completions', apiKey: 'k' } },
        timeoutMs: 5000,
        noRetryAbortThresholdMs: 25,
        maxTries: 3,
        waitBetweenTriesMs: 5,
        fetchImpl: (async () => {
          elapsedAttempts++;
          await new Promise(r => setTimeout(r, 45));
          throw new TypeError('fetch failed');
        }) as unknown as typeof fetch,
      });
      try {
        await elapsedLlm.call({
          stage: 'PANEL_JUDGING',
          seat: 'qwen4max',
          fam: 'qwen',
          model: 'qwen3.5-max',
          messages: [{ role: 'user', content: 'judge' }],
        });
      } catch (err) {
        elapsedErr = err instanceof Error ? err.message : String(err);
      }

      // (b3) postWithRetry: fast transient error logs provider_retry warning and succeeds on retry
      const retryWarns: string[] = [];
      const origWarn = console.warn;
      console.warn = (...args: unknown[]) => retryWarns.push(args.map(a => String(a)).join(' '));
      let fastAttempts = 0;
      let fastOk = false;
      try {
        const fastLlm = createLiveLlmTransport({
          endpoints: { openai: { url: 'https://mock.openai/v1/chat/completions', apiKey: 'k' } },
          timeoutMs: 5000,
          noRetryAbortThresholdMs: 2000,
          maxTries: 3,
          waitBetweenTriesMs: 5,
          fetchImpl: (async () => {
            fastAttempts++;
            if (fastAttempts === 1) {
              const cause = Object.assign(new Error('socket reset'), { code: 'ECONNRESET' });
              throw new TypeError('fetch failed', { cause });
            }
            return new Response(
              JSON.stringify({
                choices: [{ message: { content: 'retry succeeded' }, finish_reason: 'stop' }],
                usage: { prompt_tokens: 10, completion_tokens: 5 },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }) as unknown as typeof fetch,
        });
        const fastRes = await fastLlm.call({
          stage: 'PANEL_JUDGING',
          seat: 'sol',
          fam: 'openai',
          model: 'gpt-6.1-sol',
          messages: [{ role: 'user', content: 'hi' }],
        });
        fastOk = fastRes.text === 'retry succeeded';
      } finally {
        console.warn = origWarn;
      }

      // (c) buildVercelRouterOptions wires createNodeLongTimeoutFetch by default, and createLiveTransportsFromEnv forwards llmFetchImpl
      const defaultOpts = buildVercelRouterOptions();
      let wiredFetchHit = false;
      const customFetch = (async () => {
        wiredFetchHit = true;
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: 'wired' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 5, completion_tokens: 2 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }) as unknown as typeof fetch;
      const wiredOpts = buildVercelRouterOptions({}, { fetchImpl: customFetch });
      const liveEnvTransports = createLiveTransportsFromEnv({
        env: {
          SUPABASE_URL: 'https://mock.supabase.co',
          SUPABASE_SERVICE_ROLE_KEY: 'srk',
          OPENAI_API_KEY: 'sk-test',
        },
        llmFetchImpl: wiredOpts.fetchImpl,
      });
      const wiredRes = await liveEnvTransports.llm.call({
        stage: 'ROUND_D1',
        seat: 'sol',
        fam: 'openai',
        model: 'gpt-6.1-sol',
        messages: [{ role: 'user', content: 'ping' }],
      });

      check(
        'V-11 (#1734 v0.9.8) createNodeLongTimeoutFetch() local HTTP POST + AbortSignal teardown, postWithRetry UND_ERR_HEADERS_TIMEOUT/elapsed no-retry + retry warn, and router fetchImpl wiring verified',
        echoResp.status === 200 &&
          echoResp.headers.get('x-custom-echo') === 'long-timeout-ok' &&
          echoJson.ok === true &&
          echoJson.auth === 'Bearer test-node-fetch' &&
          (echoJson.got as Record<string, unknown>)?.model === 'qwen4max' &&
          abortCaught === true &&
          serverSocketClosedOnAbort === true &&
          undiciAttempts === 1 &&
          undiciErr.includes('[UND_ERR_HEADERS_TIMEOUT]') &&
          elapsedAttempts === 1 &&
          elapsedErr.includes('no-retry cap') &&
          fastAttempts === 2 &&
          fastOk === true &&
          retryWarns.some(w => w.includes('[debate-engine-ts] provider_retry') && w.includes('[ECONNRESET]')) &&
          typeof defaultOpts.fetchImpl === 'function' &&
          defaultOpts.fetchImpl !== globalThis.fetch &&
          wiredFetchHit === true &&
          wiredRes.text === 'wired',
        `echo=${echoResp.status} abort=${abortCaught}/${serverSocketClosedOnAbort} undici=${undiciAttempts} elapsed=${elapsedAttempts} fast=${fastAttempts}/${fastOk} warns=${retryWarns.length} wired=${wiredFetchHit}`,
      );
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  }

  // V-12: (#1743 v0.9.9) dedupeEnforcerLogRows + panel_pipeline.ts live debate_enforcer_log CHECK-constraint parity
  {
    const allowedKinds = new Set(['cure', 'alternate_reply', 'failed_reply', 'enforcer_check', 'send_back']);
    const allowedStatus = new Set(['CURED', 'UNCURED', 'RECORD-ONLY']);
    const allowedRoles = new Set(['panel', 'reserve', 'alternate', 'single', 'synthesis']);
    const bigPrompt = 'P'.repeat(2100);
    const bigReply = 'R'.repeat(2100);

    const sampleRows: EnforcerLogEntry[] = [
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'E-ANS', item: 'I1', kind: 'enforcer_check', seat_role: 'panel', cure_status: 'AGREE', cure_reason: 'Matches transcript', prompt_sent: bigPrompt, full_reply: bigReply },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'E-COL', item: 'I2', kind: 'enforcer_check', seat_role: 'panel', cure_status: 'DISAGREE', cure_reason: 'DISAGREE already prefixed', prompt_sent: bigPrompt, full_reply: bigReply },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'E-ASSUME', item: 'P1', kind: 'enforcer_check', seat_role: null, cure_status: 'FOOTED', cure_reason: 'Explicit in CR1' },
      { run_token: 'ODV1-v12', seat: 'qwen4max', rule: 'E-PRESS', item: 'P2', kind: 'enforcer_check', seat_role: undefined, cure_status: 'NOT FOOTED', cure_reason: 'Not stated' },
      { run_token: 'ODV1-v12', seat: 'chatgpt', rule: 'E-CLOSECON', item: 'C1', kind: 'enforcer_check', cure_status: 'CONFIRMED', cure_reason: 'Contradiction confirmed' },
      { run_token: 'ODV1-v12', seat: 'synthesis', rule: 'E-SYN', item: 'S-A', kind: 'enforcer_check', cure_status: 'RECORDED', cure_reason: 'Recorded check' },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'E-GATE', item: 'G1', kind: 'gate_check', seat_role: 'panel', cure_status: 'CURED', cure_reason: 'Gate cured' },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'E-GATE', item: 'G2', kind: 'send_back', seat_role: 'panel', cure_status: 'NOT APPLIED', cure_reason: 'Line not found in verdict' },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'K-B', item: 'K1', kind: 'cure', seat_role: 'reserve', cure_status: 'RECORD-ONLY', cure_reason: 'Trial item' },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'K-C', item: 'K2', kind: 'send_back', seat_role: 'bad_role', cure_status: 'CHECKED', cure_reason: 'Checked note' },
      { run_token: 'ODV1-v12', seat: 'sol', rule: 'E-RES', item: 'I9', kind: 'unknown_kind', cure_status: 'NOT CHECKED', cure_reason: 'Skipped' },
    ];

    const norm = dedupeEnforcerLogRows(sampleRows);
    const allChecksPass = norm.every(
      r =>
        typeof r.kind === 'string' &&
        allowedKinds.has(r.kind) &&
        (r.cure_status === null || allowedStatus.has(r.cure_status)) &&
        (r.seat_role === null || (typeof r.seat_role === 'string' && allowedRoles.has(r.seat_role))),
    );

    // Also verify runRereadAndGate emits kind='send_back' (zero 'gate_check') on E-GATE rows
    const mockOutcome: JudgeSeatOutcome = {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel',
      raw_text: 'VERDICT SUMMARY: HELD\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: PROP-DEPENDENT',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'PROP-DEPENDENT',
      conceded_links: 0,
      challenger_conceded_links: 1,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
    };
    const gateRes = runRereadAndGate(
      mockOutcome,
      [{ sid: 'S1', rule: 'E-ANS', line: 'nonexistent old line', why: 'fix' }],
      'S1 || CHANGE TO: Replacement line || Fixed',
      'G1 || KEEP || Keeping line as written',
      [],
      'ODV1-v12',
      'panel',
    );
    const eGateLogs = gateRes.logs.filter(l => l.rule === 'E-GATE');

    check(
      'V-12 (#1743 v0.9.9) dedupeEnforcerLogRows + panel_pipeline E-GATE enforce all 3 live debate_enforcer_log CHECK constraints (kind, cure_status, seat_role) while preserving reason text and >=2000c dedup',
      allChecksPass &&
        norm[0].kind === 'enforcer_check' &&
        norm[0].cure_status === null &&
        norm[0].cure_reason === 'AGREE -- Matches transcript' &&
        norm[1].cure_status === null &&
        norm[1].cure_reason === 'DISAGREE already prefixed' &&
        Boolean(norm[1].prompt_sent?.startsWith('[SAME prompt_sent AS row 1')) &&
        Boolean(norm[1].full_reply?.startsWith('[SAME full_reply AS row 1')) &&
        norm[2].seat_role === 'panel' &&
        norm[2].cure_status === null &&
        norm[2].cure_reason === 'FOOTED -- Explicit in CR1' &&
        norm[3].seat_role === 'panel' &&
        norm[3].cure_status === null &&
        norm[4].seat_role === 'panel' &&
        norm[4].cure_status === null &&
        norm[5].seat_role === 'synthesis' &&
        norm[5].cure_status === null &&
        norm[6].kind === 'send_back' &&
        norm[6].cure_status === 'CURED' &&
        norm[7].kind === 'send_back' &&
        norm[7].cure_status === 'UNCURED' &&
        norm[7].cure_reason === 'NOT APPLIED -- Line not found in verdict' &&
        norm[8].kind === 'cure' &&
        norm[8].cure_status === 'RECORD-ONLY' &&
        norm[8].seat_role === 'reserve' &&
        norm[9].seat_role === null &&
        norm[9].cure_status === null &&
        norm[9].cure_reason === 'CHECKED -- Checked note' &&
        norm[10].kind === 'enforcer_check' &&
        norm[10].seat_role === null &&
        norm[10].cure_status === null &&
        eGateLogs.length > 0 &&
        eGateLogs.every(l => l.kind === 'send_back'),
      `rows=${norm.length} allCheck=${allChecksPass} eGateLogs=${eGateLogs.length}(${eGateLogs.map(l => l.kind).join(',')})`,
    );
  }

  console.log(`\nPhase 6b Vercel Fluid Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
