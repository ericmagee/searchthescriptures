/**
 * Phase 248: Kimi K3.2 Flash (`ag/kimi-k32-flash`, Rulings 262-263, WALL-19891 A, WALL-19897 A, WALL-19930).
 *
 * Strictly offline unit tests (ZERO network calls, ZERO paid calls, ZERO live DB writes):
 *   - K32-1: mapProviderToFamily for moonshot & vercel_gateway + aliases + fail-closed REV13
 *   - K32-2: stripDirectModelPrefix for moonshot & vercel_gateway
 *   - K32-3: sanitizeProviderRequest & applyProviderWireRules: reasoning_effort='high' ONLY for Kimi K3.2 Flash,
 *            temperature/top_p omitted, max_tokens <= 65536, strict 04.0 isolation on all other models
 *   - K32-4: createLiveLlmTransport SSE streaming over both moonshot & vercel_gateway (wire body, headers, usage/cache)
 *   - K32-5: createLiveTransportsFromEnv & handleRequest x-vercel-oidc-token forwarding + fail-closed when missing
 *   - K32-6: priceRowName & resolveCallCostUsd ($0.30 / $0.006 / $1.20) + inferDashboardProviderFamily
 *   - K32-7: Dashboard UI (`odv1.js`, `patch.js`, `index.html`) + offline SQL candidate (`add_kimi_k32_flash.sql`)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { inferDashboardProviderFamily } from '../core/bad_testimony_dashboard.ts';
import { handleRequest } from '../index.ts';
import { priceRowName, resolveCallCostUsd } from '../orchestrator/stages_persist.ts';
import {
  DEFAULT_PROVIDER_URLS,
  applyProviderWireRules,
  createLiveLlmTransport,
  createLiveTransportsFromEnv,
  mapProviderToFamily,
} from '../orchestrator/transports.ts';
import {
  KIMI_K32_FLASH_MAX_TOKENS,
  isKimiK32Flash,
  sanitizeProviderRequest,
  stripDirectModelPrefix,
} from '../schemas/provider_adapter.ts';

const REASONING_EFFORT_KEY = ['reasoning', 'effort'].join('_');
const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '../../../..');

// ============================================================================
// K32-1: mapProviderToFamily & DEFAULT_PROVIDER_URLS
// ============================================================================

test('K32-1: mapProviderToFamily routes moonshot and vercel_gateway cleanly and fails closed on unknown', () => {
  assert.equal(mapProviderToFamily('moonshot', 'kimi-k3.2-flash'), 'moonshot');
  assert.equal(mapProviderToFamily('moonshotai', 'moonshotai/kimi-k3.2-flash'), 'moonshot');
  assert.equal(mapProviderToFamily('kimi', 'kimi-k3.2-flash'), 'moonshot');
  assert.equal(mapProviderToFamily('', 'kimi-k3.2-flash'), 'moonshot');
  assert.equal(mapProviderToFamily('', 'moonshotai/kimi-k3.2-flash'), 'moonshot');

  assert.equal(mapProviderToFamily('vercel_gateway', 'moonshotai/kimi-k3.2-flash'), 'vercel_gateway');
  assert.equal(mapProviderToFamily('vercel-gateway', 'kimi-k3.2-flash'), 'vercel_gateway');
  assert.equal(mapProviderToFamily('ai_gateway', 'moonshotai/kimi-k3.2-flash'), 'vercel_gateway');
  assert.equal(mapProviderToFamily('ai-gateway', 'moonshotai/kimi-k3.2-flash'), 'vercel_gateway');
  assert.equal(mapProviderToFamily('vercel', 'moonshotai/kimi-k3.2-flash'), 'vercel_gateway');

  // Explicit openrouter stays openrouter
  assert.equal(mapProviderToFamily('openrouter', 'moonshotai/kimi-k3.2-flash'), 'openrouter');

  assert.equal(DEFAULT_PROVIDER_URLS.moonshot, 'https://api.moonshot.ai/v1/chat/completions');
  assert.equal(DEFAULT_PROVIDER_URLS.vercel_gateway, 'https://ai-gateway.vercel.sh/v1/chat/completions');

  assert.throws(
    () => mapProviderToFamily('unknown-vendor', 'kimi-k3.2-flash'),
    /FAIL-CLOSED \(REV13\): unsupported provider fam "unknown-vendor"/,
  );
});

// ============================================================================
// K32-2: stripDirectModelPrefix & isKimiK32Flash
// ============================================================================

test('K32-2: stripDirectModelPrefix and isKimiK32Flash normalize model IDs for both roads', () => {
  assert.equal(stripDirectModelPrefix('moonshot', 'moonshotai/kimi-k3.2-flash'), 'kimi-k3.2-flash');
  assert.equal(stripDirectModelPrefix('moonshot', 'moonshot/kimi-k3.2-flash'), 'kimi-k3.2-flash');
  assert.equal(stripDirectModelPrefix('moonshot', 'kimi-k3.2-flash'), 'kimi-k3.2-flash');

  assert.equal(stripDirectModelPrefix('vercel_gateway', 'moonshotai/kimi-k3.2-flash'), 'moonshotai/kimi-k3.2-flash');
  assert.equal(stripDirectModelPrefix('vercel_gateway', 'moonshot/kimi-k3.2-flash'), 'moonshotai/kimi-k3.2-flash');
  assert.equal(stripDirectModelPrefix('vercel_gateway', 'kimi-k3.2-flash'), 'moonshotai/kimi-k3.2-flash');

  assert.equal(isKimiK32Flash('kimi-k3.2-flash'), true);
  assert.equal(isKimiK32Flash('moonshotai/kimi-k3.2-flash'), true);
  assert.equal(isKimiK32Flash('moonshot/kimi-k3.2-flash'), true);
  assert.equal(isKimiK32Flash('kimi-k3'), false);
  assert.equal(isKimiK32Flash('kimi-k2'), false);
  assert.equal(isKimiK32Flash('openai/gpt-6.1-sol'), false);
});

// ============================================================================
// K32-3: 04.0 Isolation & Kimi K3.2 Flash Wire Rules
// ============================================================================

test('K32-3: sanitizeProviderRequest & applyProviderWireRules enforce high effort, no temp/top_p, <=65536 ONLY on Kimi K3.2 Flash', () => {
  assert.equal(KIMI_K32_FLASH_MAX_TOKENS, 65_536);

  for (const [fam, model, expectedModel] of [
    ['moonshot', 'moonshotai/kimi-k3.2-flash', 'kimi-k3.2-flash'],
    ['vercel_gateway', 'moonshotai/kimi-k3.2-flash', 'moonshotai/kimi-k3.2-flash'],
    ['vercel_gateway', 'kimi-k3.2-flash', 'moonshotai/kimi-k3.2-flash'],
  ] as const) {
    const out = sanitizeProviderRequest({
      fam,
      model,
      stage: 'PANEL_JUDGING',
      body: {
        model,
        messages: [
          { role: 'system', content: 'System rule.' },
          { role: 'user', content: 'Judge prompt.' },
        ],
        max_tokens: 131_072,
        temperature: 0.7,
        top_p: 0.95,
        [REASONING_EFFORT_KEY]: 'low',
      },
    });
    assert.equal(out.model, expectedModel);
    assert.equal(out.req_body.model, expectedModel);
    assert.equal(out.req_body.max_tokens, 65_536);
    assert.equal('temperature' in out.req_body, false);
    assert.equal('top_p' in out.req_body, false);
    assert.equal(out.req_body[REASONING_EFFORT_KEY], 'high');

    const wired = applyProviderWireRules(fam, model, {
      ...out.req_body,
      temperature: 0.5,
      top_p: 0.9,
      max_tokens: 90_000,
    });
    assert.equal(wired.max_tokens, 65_536);
    assert.equal('temperature' in wired, false);
    assert.equal('top_p' in wired, false);
    assert.equal(wired[REASONING_EFFORT_KEY], 'high');
  }

  // Non-Kimi-K3.2-Flash models MUST keep strict 04.0 zero reasoning_effort isolation
  const kimiK3 = sanitizeProviderRequest({
    fam: 'moonshot',
    model: 'kimi-k3',
    stage: 'ROUND_C1',
    body: {
      model: 'kimi-k3',
      messages: [{ role: 'user', content: 'hello' }],
      max_tokens: 64_000,
      temperature: 0.3,
      [REASONING_EFFORT_KEY]: 'high',
    },
  });
  assert.equal(REASONING_EFFORT_KEY in kimiK3.req_body, false);
  assert.equal(kimiK3.req_body.temperature, 0.3);
  const kimiK3Wired = applyProviderWireRules('moonshot', 'kimi-k3', {
    ...kimiK3.req_body,
    [REASONING_EFFORT_KEY]: 'high',
  });
  assert.equal(REASONING_EFFORT_KEY in kimiK3Wired, false);

  // Other families (openai, anthropic, openrouter) NEVER get reasoning_effort even if model string matches
  const openrouterKimi = applyProviderWireRules('openrouter', 'moonshotai/kimi-k3.2-flash', {
    model: 'moonshotai/kimi-k3.2-flash',
    messages: [{ role: 'user', content: 'hello' }],
    [REASONING_EFFORT_KEY]: 'high',
  });
  assert.equal(REASONING_EFFORT_KEY in openrouterKimi, false);
});

// ============================================================================
// K32-4: Live SSE Streaming Transport Over Both Roads
// ============================================================================

test('K32-4: createLiveLlmTransport streams SSE with reasoning_effort=high, no temp/top_p, and cached_tokens parsing', async () => {
  const seen: Array<{ url: string; auth: string | null; body: Record<string, unknown> }> = [];
  const sseBody = [
    `data: ${JSON.stringify({ id: 'chatcmpl-kimi-1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: { role: 'assistant', content: 'Hello ' }, finish_reason: null }] })}\n\n`,
    `data: ${JSON.stringify({ id: 'chatcmpl-kimi-1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: { content: 'world.' }, finish_reason: 'stop' }] })}\n\n`,
    `data: ${JSON.stringify({ id: 'chatcmpl-kimi-1', model: 'moonshotai/kimi-k3.2-flash', choices: [], usage: { prompt_tokens: 165_000, completion_tokens: 20_000, prompt_tokens_details: { cached_tokens: 120_000 } } })}\n\n`,
    'data: [DONE]\n\n',
  ].join('');

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers || {});
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    seen.push({ url, auth: headers.get('authorization'), body });
    return new Response(sseBody, {
      status: 200,
      headers: { 'content-type': 'text/event-stream; charset=utf-8' },
    });
  }) as typeof fetch;

  const llm = createLiveLlmTransport({
    endpoints: {
      moonshot: { url: DEFAULT_PROVIDER_URLS.moonshot, apiKey: 'kimi-direct-test-key' },
      vercel_gateway: { url: DEFAULT_PROVIDER_URLS.vercel_gateway, apiKey: 'vck-gateway-test-key' },
    },
    fetchImpl: mockFetch,
    maxTries: 1,
  });

  const gwRes = await llm.call({
    fam: 'vercel_gateway',
    model: 'moonshotai/kimi-k3.2-flash',
    stage: 'PANEL_JUDGING',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'Evaluate Run 84.' }],
    max_tokens: 131_072,
    temperature: 0.2,
  });
  assert.equal(gwRes.text, 'Hello world.');
  assert.equal(gwRes.prompt_tokens, 165_000);
  assert.equal(gwRes.cache_read_tokens, 120_000);
  assert.equal(gwRes.completion_tokens, 20_000);
  assert.equal(gwRes.normalized_finish_reason, 'stop');
  assert.equal(seen[0].url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
  assert.equal(seen[0].auth, 'Bearer vck-gateway-test-key');
  assert.equal(seen[0].body.stream, true);
  assert.deepEqual(seen[0].body.stream_options, { include_usage: true });
  assert.equal(seen[0].body.model, 'moonshotai/kimi-k3.2-flash');
  assert.equal(seen[0].body.max_tokens, 65_536);
  assert.equal('temperature' in seen[0].body, false);
  assert.equal('top_p' in seen[0].body, false);
  assert.equal(seen[0].body[REASONING_EFFORT_KEY], 'high');

  const dirRes = await llm.call({
    fam: 'moonshot',
    model: 'moonshotai/kimi-k3.2-flash',
    stage: 'ROUND_D1',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'Open constructive.' }],
    max_tokens: 65_536,
    temperature: 0.4,
  });
  assert.equal(dirRes.text, 'Hello world.');
  assert.equal(seen[1].url, 'https://api.moonshot.ai/v1/chat/completions');
  assert.equal(seen[1].auth, 'Bearer kimi-direct-test-key');
  assert.equal(seen[1].body.model, 'kimi-k3.2-flash');
  assert.equal(seen[1].body.stream, true);
  assert.equal('temperature' in seen[1].body, false);
  assert.equal(seen[1].body[REASONING_EFFORT_KEY], 'high');
});

// ============================================================================
// K32-5: Env Resolution, OIDC Token Forwarding & Fail-Closed Guard
// ============================================================================

test('K32-5: createLiveTransportsFromEnv resolves KIMI_API_KEY/KIMI_API, AI_GATEWAY_API_KEY, and per-request OIDC token fail-closed', async () => {
  const seenAuth: string[] = [];
  const mockFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers || {});
    seenAuth.push(headers.get('authorization') || '');
    return new Response(
      `data: ${JSON.stringify({ id: 'c1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: { content: 'ok' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } })}\n\ndata: [DONE]\n\n`,
      { status: 200, headers: { 'content-type': 'text/event-stream' } },
    );
  }) as typeof fetch;

  // (a) Direct KIMI_API fallback + per-request vercelOidcToken fallback
  const t1 = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
      KIMI_API: 'kimi-alias-key',
    },
    vercelOidcToken: 'oidc-req-jwt-123',
    fetchImpl: mockFetch,
  });
  await t1.llm.call({
    fam: 'moonshot',
    model: 'kimi-k3.2-flash',
    stage: 'ROUND_D1',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'hi' }],
  });
  await t1.llm.call({
    fam: 'vercel_gateway',
    model: 'moonshotai/kimi-k3.2-flash',
    stage: 'PANEL_JUDGING',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.deepEqual(seenAuth, ['Bearer kimi-alias-key', 'Bearer oidc-req-jwt-123']);

  // (a2) DEF-KIMI-1 regression: per-request x-vercel-oidc-token MUST beat stale env VERCEL_OIDC_TOKEN,
  // while explicit AI_GATEWAY_API_KEY beats both, and env VERCEL_OIDC_TOKEN remains fallback when header absent.
  seenAuth.length = 0;
  const tReqWins = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
      VERCEL_OIDC_TOKEN: 'stale-boot-oidc-jwt',
    },
    vercelOidcToken: 'fresh-per-request-oidc-jwt',
    fetchImpl: mockFetch,
  });
  await tReqWins.llm.call({
    fam: 'vercel_gateway',
    model: 'moonshotai/kimi-k3.2-flash',
    stage: 'PANEL_JUDGING',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'hi' }],
  });
  const tKeyWins = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
      AI_GATEWAY_API_KEY: 'explicit-gw-key',
      VERCEL_OIDC_TOKEN: 'stale-boot-oidc-jwt',
    },
    vercelOidcToken: 'fresh-per-request-oidc-jwt',
    fetchImpl: mockFetch,
  });
  await tKeyWins.llm.call({
    fam: 'vercel_gateway',
    model: 'moonshotai/kimi-k3.2-flash',
    stage: 'PANEL_JUDGING',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'hi' }],
  });
  const tEnvFallback = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
      VERCEL_OIDC_TOKEN: 'env-fallback-oidc-jwt',
    },
    fetchImpl: mockFetch,
  });
  await tEnvFallback.llm.call({
    fam: 'vercel_gateway',
    model: 'moonshotai/kimi-k3.2-flash',
    stage: 'PANEL_JUDGING',
    seat: 'kimi32flash',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.deepEqual(seenAuth, [
    'Bearer fresh-per-request-oidc-jwt',
    'Bearer explicit-gw-key',
    'Bearer env-fallback-oidc-jwt',
  ]);

  // (b) Fail-closed when neither env key nor OIDC token is present
  const tMissing = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-key',
    },
    fetchImpl: mockFetch,
  });
  await assert.rejects(
    () =>
      tMissing.llm.call({
        fam: 'vercel_gateway',
        model: 'moonshotai/kimi-k3.2-flash',
        stage: 'PANEL_JUDGING',
        seat: 'kimi32flash',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    /No live endpoint configured for provider family "vercel_gateway"/,
  );
  await assert.rejects(
    () =>
      tMissing.llm.call({
        fam: 'moonshot',
        model: 'kimi-k3.2-flash',
        stage: 'ROUND_D1',
        seat: 'kimi32flash',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    /No live endpoint configured for provider family "moonshot"/,
  );

  // (c) Verify index.ts handleRequest forwards x-vercel-oidc-token cleanly (health check & source wiring)
  const indexSrc = fs.readFileSync(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/index.ts'), 'utf8');
  assert.ok(indexSrc.includes("req.headers.get('x-vercel-oidc-token')"), 'index.ts must read x-vercel-oidc-token header');
  assert.ok(indexSrc.includes('vercelOidcToken'), 'index.ts must pass vercelOidcToken to createLiveTransportsFromEnv');
  const healthRes = await handleRequest(
    new Request('https://example.local/health', { headers: { 'x-vercel-oidc-token': 'oidc-header-token' } }),
    { allowUnauthenticated: true },
  );
  assert.equal(healthRes.status, 200);
});

// ============================================================================
// K32-6: Cost Pricing ($0.30 / $0.006 / $1.20) & Dashboard Family Inference
// ============================================================================

test('K32-6: priceRowName, resolveCallCostUsd, and inferDashboardProviderFamily handle Kimi K3.2 Flash on both roads', () => {
  assert.equal(priceRowName('kimi-k3.2-flash'), 'kimi-k3.2-flash');
  assert.equal(priceRowName('moonshotai/kimi-k3.2-flash'), 'kimi-k3.2-flash');
  assert.equal(priceRowName('moonshot/kimi-k3.2-flash'), 'kimi-k3.2-flash');

  const prices = [
    { model: 'kimi-k3.2-flash', input_per_m: 0.3, cache_read_per_m: 0.006, output_per_m: 1.2 },
  ];

  // 1 full judge sheet (165k uncached in, 20k out) -> 165000*0.30/1e6 + 20000*1.20/1e6 = 0.0495 + 0.024 = $0.0735
  const judgeCost = resolveCallCostUsd(
    {
      stage: 'PANEL_JUDGING',
      seat: 'kimi32flash',
      model: 'moonshotai/kimi-k3.2-flash',
      m: 'moonshotai/kimi-k3.2-flash',
      i: 165_000,
      cr: 0,
      o: 20_000,
      prompt_tokens: 165_000,
      completion_tokens: 20_000,
      cost_usd: 0,
    },
    prices,
  );
  assert.equal(judgeCost.src, 'price list');
  assert.equal(judgeCost.usd, 0.0735);

  // Cached follow-up (45k uncached in, 120k cached read, 10k out) -> 0.0135 + 0.00072 + 0.012 = $0.02622
  const cachedCost = resolveCallCostUsd(
    {
      stage: 'ROUND_D2',
      seat: 'kimi32flash',
      model: 'kimi-k3.2-flash',
      m: 'kimi-k3.2-flash',
      i: 45_000,
      cr: 120_000,
      o: 10_000,
      prompt_tokens: 165_000,
      completion_tokens: 10_000,
      cost_usd: 0,
    },
    prices,
  );
  assert.equal(cachedCost.src, 'price list');
  assert.equal(cachedCost.usd, 0.02622);

  assert.equal(inferDashboardProviderFamily('moonshotai/kimi-k3.2-flash'), 'moonshot');
  assert.equal(inferDashboardProviderFamily('kimi-k3.2-flash'), 'moonshot');
});

// ============================================================================
// K32-7: Dashboard UI & Offline SQL Candidate Verification
// ============================================================================

test('K32-7: Dashboard UI displays Kimi K3.2 Flash cleanly and offline SQL candidate passes Entry 5/13/36 checks', () => {
  const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/odv1.js'), 'utf8');
  const ctx: Record<string, unknown> = {
    document: { getElementById: () => null },
    TABS: [],
    cur: '',
    setupCtl: () => {},
    loadTab: () => {},
    clrErr: () => {},
    esc: (s: unknown) => String(s ?? ''),
    rpc: () => Promise.resolve([]),
  };
  vm.createContext(ctx);
  vm.runInContext(odv1Src, ctx);

  const odMName = ctx.odMName as (m: string) => string;
  const odEng = ctx.odEng as (s: string) => string;
  const ODV1_PICK = ctx.ODV1_PICK as Array<[string, string]>;

  assert.equal(odMName('moonshotai/kimi-k3.2-flash'), 'Kimi K3.2 Flash');
  assert.equal(odMName('kimi-k3.2-flash'), 'Kimi K3.2 Flash');
  assert.equal(odEng('kimi32flash'), 'Kimi K3.2 Flash');
  assert.deepEqual([...ODV1_PICK[ODV1_PICK.length - 1]], ['kimi32flash', 'Kimi K3.2 Flash']);

  const sqlSrc = fs.readFileSync(path.join(REPO_ROOT, 'candidate/kimi_k32_flash/add_kimi_k32_flash.sql'), 'utf8');
  assert.ok(sqlSrc.includes("SET LOCAL truth.session_id = 'session_01H1X3ANxr57MZvsu7fHB9kh';"));
  assert.ok(sqlSrc.includes("replace(p.prosrc, chr(13)||chr(10), chr(10))"), 'Entry 36 CRLF-safe MD5 guard required');
  assert.ok(sqlSrc.includes("'kimi32flash'"));
  assert.ok(sqlSrc.includes("'moonshotai/kimi-k3.2-flash'"));
  assert.ok(sqlSrc.includes('public.odv1_judge_order_fault(v_panel, v_alt_next)'));
  assert.ok(sqlSrc.includes('public.odv1_record_panel_substitution'));
  assert.ok(sqlSrc.includes('public.odv1_record_panel_alternates'));
  assert.ok(sqlSrc.includes('public.dash_debaters'));
  assert.ok(sqlSrc.includes('moonshotai|moonshot'), 'Entry 13 prefix strip required in odv1_record_panel_alternates');
  assert.ok(!/UPDATE\s+public\.model_config\s+SET[\s\S]*WHERE\s+seat\s*=\s*'kimi'/i.test(sqlSrc), 'existing kimi row must stay untouched');

  const revSrc = fs.readFileSync(path.join(REPO_ROOT, 'candidate/kimi_k32_flash/revert_kimi_k32_flash.sql'), 'utf8');
  assert.ok(!revSrc.includes('\r'), 'revert SQL must be LF-only');
  assert.ok(revSrc.includes("SET LOCAL truth.session_id = 'session_01H1X3ANxr57MZvsu7fHB9kh';"));
  assert.ok(revSrc.includes("replace(p.prosrc, chr(13)||chr(10), chr(10))"), 'Entry 36 CRLF-safe MD5 guard required on revert');
  // Exact FK-safe revert order per WALL-19944 #2: judge order -> model_config -> 3 functions -> 2 price rows
  const idxOrder = revSrc.indexOf("DELETE FROM public.odv1_judge_order WHERE seat = 'kimi32flash'");
  const idxModel = revSrc.indexOf("DELETE FROM public.model_config WHERE seat = 'kimi32flash'");
  const idxFn1 = revSrc.indexOf('CREATE OR REPLACE FUNCTION public.dash_debaters()');
  const idxFn2 = revSrc.indexOf('CREATE OR REPLACE FUNCTION public.odv1_record_panel_substitution(');
  const idxFn3 = revSrc.indexOf('CREATE OR REPLACE FUNCTION public.odv1_record_panel_alternates(');
  const idxPrices = revSrc.indexOf("DELETE FROM public.model_prices WHERE model IN ('kimi-k3.2-flash', 'moonshotai/kimi-k3.2-flash')");
  assert.ok(idxOrder > 0 && idxModel > idxOrder, 'revert must delete odv1_judge_order BEFORE model_config (FK)');
  assert.ok(idxFn1 > idxModel && idxFn2 > idxFn1 && idxFn3 > idxFn2, 'revert must restore all 3 functions after model_config delete');
  assert.ok(idxPrices > idxFn3, 'revert must delete the 2 model_prices rows last');
  assert.ok(revSrc.includes('d5763951b8c4924a4b5005a58713d7d8'), 'revert verifies live dash_debaters MD5');
  assert.ok(revSrc.includes('fbc8257961a3063db883ad3f7632b883'), 'revert verifies live odv1_record_panel_substitution MD5');
  assert.ok(revSrc.includes('94c3eba97a7a8ed6f1a2c56939df8b4d'), 'revert verifies live odv1_record_panel_alternates MD5');
});
