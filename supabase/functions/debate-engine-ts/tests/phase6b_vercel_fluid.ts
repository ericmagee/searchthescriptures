/**
 * Phase 6b -- Vercel Fluid Compute (`vercel-dashboard/`) + Cutover SQL Verification Suite (v0.9.2).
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
  console.log('=== Phase 6b: Vercel Fluid Compute & Cutover SQL Suite (v0.9.2) ===');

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
      co.allowImportingTsExtensions === true &&
      co.noEmit === true &&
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
      healthJson.service_version === '0.9.2' &&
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

  console.log(`\nPhase 6b Vercel Fluid Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
