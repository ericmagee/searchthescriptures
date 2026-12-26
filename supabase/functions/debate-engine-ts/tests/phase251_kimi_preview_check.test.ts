import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  clearKimiPreviewMemoryStoreForTest,
  handleKimiPreviewCheckRequest,
  KIMI_PREVIEW_HARD_CAP_USD,
} from '../../../../vercel-dashboard/lib/kimi_preview_check.ts';

const REASONING_EFFORT_KEY = ['reasoning', 'effort'].join('_');

const MOCK_CP = {
  run_token: 'ODV1-my4jcz16-u0o64j8r',
  request: { topic: 'Did Christ have a biological father?' },
  rounds: {
    CR1: '## LINK 1: Joseph is named father.\n[L1] Luke 2:48 "thy father and I have sought thee sorrowing"\n[L4] Inference: Joseph is the named father.',
    CR2: 'Defender rebuttal.',
    CR3: 'Defender link exam.',
    CR4: 'Defender close.',
    DR1: '## LINK 1: Mary knew no man.\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n[L4] Inference: No man begot him.',
    DR2: 'Challenger rebuttal.',
    DR3: 'Challenger link exam.',
    DR4: 'Challenger close.',
  },
  panel_prompts: [
    {
      seat: 'spark',
      messages: [
        { role: 'system', content: 'Judge system prompt.' },
        { role: 'user', content: 'Judge posture prompt.' },
        { role: 'assistant', content: 'I accept all commitments.' },
        { role: 'user', content: 'Full 8-round transcript.' },
      ],
    },
  ],
};

function makeTmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-preview-test-'));
}

function makeSse(
  content: string,
  finishReason = 'stop',
  promptTokens = 100_000,
  cachedTokens = 20_000,
  completionTokens = 5_000,
): Response {
  const body = [
    `data: ${JSON.stringify({ id: 'k1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: { content }, finish_reason: null }] })}\n\n`,
    `data: ${JSON.stringify({ id: 'k1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: {}, finish_reason: finishReason }], usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, prompt_tokens_details: { cached_tokens: cachedTokens } } })}\n\n`,
    'data: [DONE]\n\n',
  ].join('');
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream; charset=utf-8' },
  });
}

test('KPC-1: production VERCEL_ENV=production fails closed with 403 and 0 outbound calls', async () => {
  let called = 0;
  const mockFetch = (async () => {
    called++;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;

  const res = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=check1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-1' },
    }),
    { env: { VERCEL_ENV: 'production' }, fetchImpl: mockFetch },
  );
  assert.equal(res.status, 403);
  assert.equal(called, 0);
});

test('KPC-2: free step=preflight reports missing/present Gateway OIDC token without printing secrets and makes 0 paid calls', async () => {
  let called = 0;
  const mockFetch = (async () => {
    called++;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;

  const rNone = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=preflight', { method: 'GET' }),
    { env: { VERCEL_ENV: 'preview' }, fetchImpl: mockFetch },
  );
  assert.equal(rNone.status, 503);
  const dNone = (await rNone.json()) as Record<string, unknown>;
  assert.equal(dNone.ok, false);
  assert.equal(dNone.auth_source, 'none');

  const rOidc = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=preflight', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'super-secret-oidc-jwt-do-not-echo' },
    }),
    { env: { VERCEL_ENV: 'preview' }, fetchImpl: mockFetch },
  );
  assert.equal(rOidc.status, 200);
  const txt = await rOidc.text();
  assert.ok(!txt.includes('super-secret-oidc-jwt-do-not-echo'), 'preflight must never echo token bytes');
  const dOidc = JSON.parse(txt) as Record<string, unknown>;
  assert.equal(dOidc.ok, true);
  assert.equal(dOidc.auth_source, 'x-vercel-oidc-token');
  assert.equal(called, 0);

  // Paid step also refuses for free (503) when no Gateway token exists
  const rRefuse = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=notok1', { method: 'GET' }),
    { env: { VERCEL_ENV: 'preview' }, fetchImpl: mockFetch, stateDir: makeTmpDir() },
  );
  assert.equal(rRefuse.status, 503);
  assert.equal(called, 0);
});

test('KPC-3: plain GET step=round uses waitUntil (202), forwards x-vercel-oidc-token, is one-use per (run, step), and makes GET-only DB read', async () => {
  clearKimiPreviewMemoryStoreForTest();
  const stateDir = makeTmpDir();
  const requests: Array<{ url: string; method: string; auth: string | null; body?: Record<string, unknown> }> = [];
  const logs: string[] = [];
  const bgPromises: Promise<unknown>[] = [];

  const roundReply = [
    '## LINK 1: Mary knew no man when the angel spoke.',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L2] ginosko (G1097): to know.',
    '[L3] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee"',
    '[L4] Inference: The announcement precedes any human knowing and names the Spirit as the source.',
    'X'.repeat(13_000),
  ].join('\n');

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || 'GET').toUpperCase();
    const headers = new Headers(init?.headers || {});
    if (url.includes('/rest/v1/debate_checkpoints')) {
      requests.push({ url, method, auth: headers.get('authorization') });
      return new Response(JSON.stringify([{ run_token: MOCK_CP.run_token, checkpoint: MOCK_CP }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    requests.push({ url, method, auth: headers.get('authorization'), body });
    return makeSse(roundReply, 'stop', 100_000, 20_000, 5_000);
  }) as typeof fetch;

  const opts = {
    env: {
      VERCEL_ENV: 'preview',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-read-key',
    },
    fetchImpl: mockFetch,
    waitUntil: (p: Promise<unknown>) => bgPromises.push(p),
    stateDir,
    logLine: (l: string) => logs.push(l),
  };

  // 1st GET: starts via waitUntil, returns fast HTTP 202 (no ENGINE_AUTH_TOKEN needed!)
  const rStart = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=w1run1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'fresh-preview-oidc-jwt' },
    }),
    opts,
  );
  assert.equal(rStart.status, 202);
  const startData = (await rStart.json()) as Record<string, unknown>;
  assert.equal(startData.started, true);
  assert.equal(startData.auth_source, 'x-vercel-oidc-token');
  assert.equal(bgPromises.length, 1);

  await Promise.all(bgPromises);

  // 2nd GET to same (run, step) MUST NOT pay again!
  const rRepeat = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=w1run1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'fresh-preview-oidc-jwt' },
    }),
    opts,
  );
  assert.equal(rRepeat.status, 200);
  const repeatData = (await rRepeat.json()) as Record<string, unknown>;
  assert.equal(repeatData.already_started, true);
  assert.equal(repeatData.paid_call_made, false);

  // Strictly 1 GET to Supabase (ZERO writes) + 1 POST to Vercel AI Gateway
  assert.equal(requests.length, 2);
  assert.equal(requests[0].method, 'GET');
  assert.equal(requests[1].method, 'POST');
  assert.equal(requests[1].url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
  assert.equal(requests[1].auth, 'Bearer fresh-preview-oidc-jwt');
  assert.equal(requests[1].body?.[REASONING_EFFORT_KEY], 'high');
  assert.equal(requests[1].body?.max_tokens, 65_536);
  assert.equal('temperature' in (requests[1].body || {}), false);
  assert.equal('top_p' in (requests[1].body || {}), false);

  // Read back chunked raw reply via GET ?step=result&run=w1run1&target=round&part=0 and part=1
  const rPart0 = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=result&run=w1run1&target=round&part=0', { method: 'GET' }),
    opts,
  );
  assert.equal(rPart0.status, 200);
  const p0 = (await rPart0.json()) as Record<string, unknown>;
  assert.equal(p0.total_spent_usd, 0.03012);
  assert.equal(p0.db_writes, 0);
  const rr0 = p0.raw_reply as Record<string, unknown>;
  assert.equal(rr0.part, 0);
  assert.equal(rr0.total_parts, 2);
  assert.equal(rr0.has_more, true);

  const rPart1 = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=result&run=w1run1&target=round&part=1', { method: 'GET' }),
    opts,
  );
  const p1 = (await rPart1.json()) as Record<string, unknown>;
  const rr1 = p1.raw_reply as Record<string, unknown>;
  assert.equal(rr1.part, 1);
  assert.equal(rr1.has_more, false);
  assert.equal(`${rr0.raw_chunk}${rr1.raw_chunk}`, roundReply);

  // Runtime logs captured meta + all 3,000-char chunks + done BEFORE parse
  assert.ok(logs.some(l => l.startsWith('[KIMI_CHECK_META] ')));
  const chunkLogs = logs
    .filter(l => l.startsWith('[KIMI_CHECK_CHUNK] '))
    .map(l => JSON.parse(l.slice('[KIMI_CHECK_CHUNK] '.length)) as { text: string });
  assert.equal(chunkLogs.map(c => c.text).join(''), roundReply);
  assert.ok(logs.some(l => l.startsWith('[KIMI_CHECK_DONE] ')));
});

test('KPC-4: step=judge preserves raw BEFORE parse, allows at most 1 repair return, and respects $0.35 hard cap', async () => {
  clearKimiPreviewMemoryStoreForTest();
  const stateDir = makeTmpDir();
  const logs: string[] = [];
  let attempt = 0;

  const validLedgerJson = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Stands on Luke 2:48.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Stands on Luke 1:34.' },
    ],
    answer_checks: [],
    collisions: [],
  });

  const mockFetch = (async () => {
    attempt++;
    if (attempt === 1) {
      return makeSse('NOT VALID JSON AT ALL', 'stop', 120_000, 0, 1_000);
    }
    return makeSse(validLedgerJson, 'stop', 125_000, 100_000, 2_000);
  }) as typeof fetch;

  const res = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=judge&run=w1judge1&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-preview-2' },
    }),
    {
      env: {
        VERCEL_ENV: 'preview',
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'svc-read-key',
      },
      fetchImpl: mockFetch,
      checkpointOverride: MOCK_CP,
      stateDir,
      logLine: l => logs.push(l),
    },
  );

  assert.equal(res.status, 200);
  const data = (await res.json()) as Record<string, unknown>;
  assert.equal(attempt, 2);
  assert.equal(data.ok, true);
  assert.equal(data.db_writes, 0);
  const stepState = data.step_state as Record<string, unknown>;
  const pm = stepState.pass_mark as Record<string, unknown>;
  assert.equal(pm.returns_used, 1);
  assert.equal(pm.parser_passed, true);
  assert.equal(pm.pass, true);

  // Attempt 1 malformed JSON was logged BEFORE attempt 2 ran
  const chunks = logs
    .filter(l => l.startsWith('[KIMI_CHECK_CHUNK] '))
    .map(l => JSON.parse(l.slice('[KIMI_CHECK_CHUNK] '.length)) as { attempt: number; text: string });
  assert.equal(chunks.find(c => c.attempt === 1)?.text, 'NOT VALID JSON AT ALL');
  assert.equal(chunks.find(c => c.attempt === 2)?.text, validLedgerJson);

  // Cap check: prior_spent_usd >= 0.35 halts with 0 calls
  let capCalls = 0;
  const rCap = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=capped1&prior_spent_usd=0.35', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-preview-2' },
    }),
    {
      env: { VERCEL_ENV: 'preview' },
      fetchImpl: (async () => {
        capCalls++;
        return new Response('{}');
      }) as typeof fetch,
      checkpointOverride: MOCK_CP,
      stateDir,
    },
  );
  assert.equal(rCap.status, 200);
  const capData = (await rCap.json()) as Record<string, unknown>;
  assert.equal(capData.stopped_by_cap, true);
  assert.equal(capData.cap_usd, KIMI_PREVIEW_HARD_CAP_USD);
  assert.equal(capCalls, 0);
});
