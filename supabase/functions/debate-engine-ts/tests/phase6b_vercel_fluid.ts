/**
 * Phase 6b -- Vercel Fluid Compute (`vercel-dashboard/`) + Cutover & pg_net Chain Relay SQL Suite (v0.9.4).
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
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockTransports } from '../orchestrator/transports.ts';
import { dispatchVercelDebateRequest } from '../../../../vercel-dashboard/lib/vercel_adapter.ts';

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
  console.log('=== Phase 6b: Vercel Fluid Compute & Cutover SQL Suite (v0.9.4) ===');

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
      healthJson.service_version === '0.9.4' &&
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

  console.log(`\nPhase 6b Vercel Fluid Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
