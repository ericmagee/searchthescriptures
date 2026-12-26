import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  buildAndVerifyKimiPreviewInputs,
  clearKimiPreviewMemoryStoreForTest,
  handleKimiPreviewCheckRequest,
  KIMI_PREVIEW_DEFAULT_RUN_TOKEN,
  KIMI_PREVIEW_HARD_CAP_USD,
  resolveJudgePromptMessages,
} from '../../../../vercel-dashboard/lib/kimi_preview_check.ts';
import { KIMI_PREVIEW_RUN84_FIXTURE } from '../../../../vercel-dashboard/lib/kimi_preview_run84_fixture.ts';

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
  providerCostUsd?: number,
): Response {
  const usage: Record<string, unknown> = {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    prompt_tokens_details: { cached_tokens: cachedTokens },
  };
  if (providerCostUsd !== undefined) {
    usage.cost = providerCostUsd;
  }
  const body = [
    `data: ${JSON.stringify({ id: 'k1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: { content }, finish_reason: null }] })}\n\n`,
    `data: ${JSON.stringify({ id: 'k1', model: 'moonshotai/kimi-k3.2-flash', choices: [{ index: 0, delta: {}, finish_reason: finishReason }], usage })}\n\n`,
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

test('KPC-3: plain GET step=round uses waitUntil (202), forwards x-vercel-oidc-token, is one-use per (run, step), and makes ZERO DB calls', async () => {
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
    if (url.includes('/rest/v1/')) {
      throw new Error(`Unexpected DB call on preview check: ${url}`);
    }
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    requests.push({ url, method, auth: headers.get('authorization'), body });
    return makeSse(roundReply, 'stop', 100_000, 20_000, 5_000);
  }) as typeof fetch;

  const opts = {
    env: {},
    fetchImpl: mockFetch,
    waitUntil: (p: Promise<unknown>) => bgPromises.push(p),
    stateDir,
    logLine: (l: string) => logs.push(l),
  };

  // 1st GET: starts via waitUntil, returns fast HTTP 202 (no ENGINE_AUTH_TOKEN and no SUPABASE env needed!)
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

  // Strictly 1 POST to Vercel AI Gateway (ZERO Supabase / DB requests)
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
  assert.equal(requests[0].auth, 'Bearer fresh-preview-oidc-jwt');
  assert.equal(requests[0].body?.[REASONING_EFFORT_KEY], 'high');
  assert.equal(requests[0].body?.max_tokens, 65_536);
  assert.equal('temperature' in (requests[0].body || {}), false);
  assert.equal('top_p' in (requests[0].body || {}), false);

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
  assert.equal(
    ((capData.step_state as Record<string, unknown>).pass_mark as Record<string, unknown>).provider_cost_reported,
    false,
  );
  assert.equal(capCalls, 0);
});

test('KPC-5 (DEF-KPC-1 & DEF-KPC-2 regressions): enforces maxTries=1 on HTTP 500, works without SUPABASE env on checkpointOverride, and rejects provider_cost_usd mismatch while booking billed cost against $0.35 cap', async () => {
  clearKimiPreviewMemoryStoreForTest();
  const stateDir = makeTmpDir();

  // DEF-KPC-1: transient HTTP 500 must fail immediately after 1 attempt (maxTries=1, never 3x!)
  // AND checkpointOverride must NOT require SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.
  let http500Calls = 0;
  const r500 = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=retry1&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-retry-test' },
    }),
    {
      env: { VERCEL_ENV: 'preview' },
      fetchImpl: (async () => {
        http500Calls++;
        return new Response(JSON.stringify({ error: { message: 'upstream transient 500' } }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        });
      }) as typeof fetch,
      checkpointOverride: MOCK_CP,
      stateDir,
      logLine: () => {},
    },
  );
  assert.equal(r500.status, 200);
  const d500 = (await r500.json()) as Record<string, unknown>;
  assert.equal(http500Calls, 1, 'maxTries=1 must prevent 3x retry billing on transient 500');
  assert.equal((d500.step_state as Record<string, unknown>).status, 'error');

  // DEF-KPC-2: Gateway usage.cost = $0.99 vs $0.036 expected price row MUST fail charge_matches_price_rows
  // and pass, report provider_cost_reported=true, book $0.99 into total_spent_usd, and halt any repair return!
  let judgeCalls = 0;
  const rOverbill = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=judge&run=overbill1&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-overbill-test' },
    }),
    {
      env: { VERCEL_ENV: 'preview' },
      fetchImpl: (async () => {
        judgeCalls++;
        // Malformed JSON + $0.99 provider_cost_usd: repair return MUST be blocked by $0.35 cap!
        return makeSse('NOT VALID JSON', 'stop', 100_000, 20_000, 5_000, 0.99);
      }) as typeof fetch,
      checkpointOverride: MOCK_CP,
      stateDir,
      logLine: () => {},
    },
  );
  assert.equal(rOverbill.status, 200);
  const dOver = (await rOverbill.json()) as Record<string, unknown>;
  assert.equal(judgeCalls, 1, 'over-cap provider_cost_usd ($0.99 >= $0.35) must block judge repair return');
  assert.equal(dOver.total_spent_usd, 0.99);
  assert.equal(dOver.stopped_by_cap, true);
  const stOver = dOver.step_state as Record<string, unknown>;
  const pmOver = stOver.pass_mark as Record<string, unknown>;
  assert.equal(pmOver.charge_matches_price_rows, false);
  assert.equal(pmOver.provider_cost_reported, true);
  assert.equal(pmOver.returns_used, 0);
  assert.equal(pmOver.pass, false);

  // DEF-KPC-2 positive case: Gateway usage.cost within tolerance ($0.031 vs $0.03012) passes cleanly
  const goodRoundReply = [
    '## LINK 1: Mary knew no man when the angel spoke.',
    '[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
    '[L3] Luke 1:35 "The Holy Ghost shall come upon thee"',
    '[L4] Inference: The announcement names the Spirit as source before human union.',
    'A'.repeat(250),
  ].join('\n');
  const rMatch = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=goodbill1&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-match-test' },
    }),
    {
      env: { VERCEL_ENV: 'preview' },
      fetchImpl: (async () => makeSse(goodRoundReply, 'stop', 100_000, 20_000, 5_000, 0.031)) as typeof fetch,
      checkpointOverride: MOCK_CP,
      stateDir,
      logLine: () => {},
    },
  );
  assert.equal(rMatch.status, 200);
  const dMatch = (await rMatch.json()) as Record<string, unknown>;
  assert.equal(dMatch.total_spent_usd, 0.031);
  const pmMatch = (dMatch.step_state as Record<string, unknown>).pass_mark as Record<string, unknown>;
  assert.equal(pmMatch.charge_matches_price_rows, true);
  assert.equal(pmMatch.provider_cost_reported, true);
  assert.equal(pmMatch.pass, true);
});

test('KPC-6 (DEF-KPC-3 regression): when panel_prompts is Call 1 (dashboard_acknowledgment), step=judge selects full-sheet Call 2 Verdict Ledger prefix from panel_judgments', async () => {
  clearKimiPreviewMemoryStoreForTest();
  const stateDir = makeTmpDir();
  const call1PlusCall2Cp = {
    ...MOCK_CP,
    panel_prompts: [
      {
        seat: 'spark',
        messages: [
          { role: 'system', content: 'Call 1 prompt asking for {"dashboard_acknowledgment": []} only.' },
          { role: 'user', content: 'Posture prompt.' },
          { role: 'assistant', content: 'Accepted.' },
          { role: 'user', content: 'Full transcript for Call 1.' },
        ],
      },
    ],
    panel_judgments: [
      {
        seat: 'sol',
        conversation_messages: [
          { role: 'system', content: 'Call 1 system prompt with dashboard_acknowledgment.' },
          { role: 'user', content: 'Call 1 transcript.' },
          { role: 'assistant', content: '{"dashboard_acknowledgment": []}' },
          {
            role: 'user',
            content: 'YOUR SHEET IS ASKED FOR IN 5 PARTS. Return JSON with "links" and "answer_checks".',
          },
          { role: 'assistant', content: '{"links": []}' },
        ],
      },
      {
        seat: 'spark',
        conversation_messages: [
          { role: 'system', content: 'Call 1 system prompt with dashboard_acknowledgment.' },
          { role: 'user', content: 'Call 1 transcript.' },
          { role: 'assistant', content: '{"dashboard_acknowledgment": []}' },
          {
            role: 'user',
            content: 'YOUR SIGNED STATEMENT. Return ONE full JSON with "links", "answer_checks", and "collisions".',
          },
          { role: 'assistant', content: '{"links": [], "answer_checks": [], "collisions": []}' },
        ],
      },
    ],
  };

  const resolved = resolveJudgePromptMessages(call1PlusCall2Cp);
  assert.equal(resolved.source, 'panel_judgments:spark:call2[0..3]');
  assert.equal(resolved.messages.length, 4);
  assert.ok(resolved.messages[3].content.includes('"answer_checks"'));
  assert.ok(!resolved.messages[3].content.includes('YOUR SHEET IS ASKED FOR IN'));

  let sentMessages: Array<{ role: string; content: string }> = [];
  const validLedgerJson = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Stands on Luke 2:48.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Stands on Luke 1:34.' },
    ],
    answer_checks: [],
    collisions: [],
  });

  const res = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=judge&run=call2sel&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-call2-test' },
    }),
    {
      env: { VERCEL_ENV: 'preview' },
      fetchImpl: (async (_input: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || '{}')) as { messages?: Array<{ role: string; content: string }> };
        sentMessages = body.messages || [];
        return makeSse(validLedgerJson, 'stop', 120_000, 100_000, 2_000, 0.009);
      }) as typeof fetch,
      checkpointOverride: call1PlusCall2Cp,
      stateDir,
      logLine: () => {},
    },
  );
  assert.equal(res.status, 200);
  const data = (await res.json()) as Record<string, unknown>;
  const stepState = data.step_state as Record<string, unknown>;
  assert.equal((stepState.parse_result as Record<string, unknown>).prompt_source, 'panel_judgments:spark:call2[0..3]');
  assert.equal(sentMessages.length, 4);
  assert.ok(sentMessages[3].content.includes('"answer_checks"'));
  assert.equal((stepState.pass_mark as Record<string, unknown>).pass, true);
});

test('KPC-7 (WALL-19982 A): bundled Run 84 fixture loads & builds whole with env={} (ZERO env vars) across preflight, round, and judge', async () => {
  clearKimiPreviewMemoryStoreForTest();
  const stateDir = makeTmpDir();
  const built = buildAndVerifyKimiPreviewInputs(KIMI_PREVIEW_DEFAULT_RUN_TOKEN);
  assert.equal(built.ok, true, `bundled fixture must verify cleanly: ${built.error || ''}`);
  assert.equal(built.summary.rounds.count, 8);
  assert.equal(
    built.summary.rounds.json_md5,
    KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.rounds_json_md5,
  );
  assert.equal(
    built.summary.round.messages_json_md5,
    KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.round_built.messages_json_md5,
  );
  assert.equal(
    built.summary.judge.messages_json_md5,
    KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.judge_built.messages_json_md5,
  );

  // 1. Free preflight with env={} and ONLY x-vercel-oidc-token header
  let outboundCalls = 0;
  const rPre = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=preflight', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-zero-env-token' },
    }),
    {
      env: {},
      fetchImpl: (async () => {
        outboundCalls++;
        return new Response('{}');
      }) as typeof fetch,
      stateDir,
    },
  );
  assert.equal(rPre.status, 200);
  assert.equal(outboundCalls, 0);
  const dPre = (await rPre.json()) as Record<string, unknown>;
  assert.equal(dPre.ok, true);
  assert.equal(dPre.inputs_ok, true);
  assert.equal(dPre.db_reads, 0);
  assert.equal(dPre.db_writes, 0);
  const preInputs = dPre.inputs as Record<string, unknown>;
  const preRound = preInputs.round as Record<string, unknown>;
  const preJudge = preInputs.judge as Record<string, unknown>;
  assert.equal(preRound.ok, true);
  assert.equal(preRound.messages_json_md5, KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.round_built.messages_json_md5);
  assert.equal(preRound.total_chars, KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.round_built.total_chars);
  assert.equal(preJudge.ok, true);
  assert.equal(preJudge.messages_json_md5, KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.judge_built.messages_json_md5);
  assert.equal(preJudge.total_chars, KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.judge_built.total_chars);

  // 2. Both paid steps (round + judge) run with env={} (ZERO env vars set) and stub Gateway call
  const capturedCalls: Array<{ url: string; auth: string | null; msgCount: number; totalChars: number }> = [];
  const stubRoundReply = [
    '## LINK 1: Mary knew no man when Gabriel spoke.',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L2] ginosko (G1097): to know.',
    '[L3] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee"',
    '[L4] Inference: The conception is attributed directly to the Spirit before human union.',
    'Z'.repeat(300),
  ].join('\n');
  const stubJudgeReply = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Stands on Luke 2:48.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Stands on Luke 1:34.' },
    ],
    answer_checks: [],
    collisions: [],
  });

  const stubFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    assert.equal(url, 'https://ai-gateway.vercel.sh/v1/chat/completions', 'only Gateway endpoint may be called');
    const headers = new Headers(init?.headers || {});
    const body = JSON.parse(String(init?.body || '{}')) as { messages?: Array<{ role: string; content: string }> };
    const msgs = body.messages || [];
    const totalChars = msgs.reduce((acc, m) => acc + String(m.content || '').length, 0);
    capturedCalls.push({ url, auth: headers.get('authorization'), msgCount: msgs.length, totalChars });
    const isRound = msgs.length === 2;
    return makeSse(isRound ? stubRoundReply : stubJudgeReply, 'stop', 100_000, 20_000, 2_000, 0.027);
  }) as typeof fetch;

  const rRound = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=zeroenv1&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-zero-env-token' },
    }),
    { env: {}, fetchImpl: stubFetch, stateDir, logLine: () => {} },
  );
  assert.equal(rRound.status, 200);
  const dRound = (await rRound.json()) as Record<string, unknown>;
  assert.equal(dRound.ok, true);
  assert.equal(dRound.status, 'done');
  assert.equal(capturedCalls.length, 1);
  assert.equal(capturedCalls[0].auth, 'Bearer oidc-zero-env-token');
  assert.equal(capturedCalls[0].msgCount, 2);
  assert.equal(capturedCalls[0].totalChars, KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.round_built.total_chars);

  const rJudge = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=judge&run=zeroenv1&allow_return=false&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-zero-env-token' },
    }),
    { env: {}, fetchImpl: stubFetch, stateDir, logLine: () => {} },
  );
  assert.equal(rJudge.status, 200);
  const dJudge = (await rJudge.json()) as Record<string, unknown>;
  assert.equal(dJudge.status, 'done');
  assert.equal(capturedCalls.length, 2);
  assert.equal(capturedCalls[1].auth, 'Bearer oidc-zero-env-token');
  assert.equal(capturedCalls[1].msgCount, 10);
  assert.equal(capturedCalls[1].totalChars, KIMI_PREVIEW_RUN84_FIXTURE.expected_integrity.judge_built.total_chars);
});

test('KPC-8 (WALL-19982 A #2): broken or mismatched inputs fail closed on BOTH preflight and paid steps with 0 paid calls', async () => {
  clearKimiPreviewMemoryStoreForTest();
  const stateDir = makeTmpDir();
  let calls = 0;
  const neverFetch = (async () => {
    calls++;
    return new Response('{}');
  }) as typeof fetch;

  const badCp = { request: { topic: 'Only topic' }, rounds: {} };

  const rPreBad = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=preflight', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-token' },
    }),
    { env: {}, fetchImpl: neverFetch, checkpointOverride: badCp, stateDir },
  );
  assert.equal(rPreBad.status, 503);
  const dPreBad = (await rPreBad.json()) as Record<string, unknown>;
  assert.equal(dPreBad.ok, false);
  assert.equal(dPreBad.inputs_ok, false);

  const rRoundBad = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=round&run=badin1&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-token' },
    }),
    { env: {}, fetchImpl: neverFetch, checkpointOverride: badCp, stateDir },
  );
  assert.equal(rRoundBad.status, 503);
  const dRoundBad = (await rRoundBad.json()) as Record<string, unknown>;
  assert.equal(dRoundBad.paid_call_made, false);
  assert.equal(dRoundBad.inputs_ok, false);

  const rWrongToken = await handleKimiPreviewCheckRequest(
    new Request('https://preview.local/api/preview/kimi-check?step=judge&run=badin2&run_token=ODV1-other&sync=1', {
      method: 'GET',
      headers: { 'x-vercel-oidc-token': 'oidc-token' },
    }),
    { env: {}, fetchImpl: neverFetch, stateDir },
  );
  assert.equal(rWrongToken.status, 503);
  const dWrongToken = (await rWrongToken.json()) as Record<string, unknown>;
  assert.equal(dWrongToken.paid_call_made, false);
  assert.equal(calls, 0);
});
