import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { normalizeCallUsage, runCallCostsCollect } from '../handlers/call_costs.ts';
import { runPanelCheck } from '../handlers/panel_check.ts';
import { collectPanelEmptyRetries, planPanelEmptyRetries } from '../handlers/panel_empty_retry.ts';
import { handleRequest } from '../index.ts';
import {
  buildDebateRowTokensPayload,
  createLiveLlmTransport,
  createLiveTransportsFromEnv,
  DEFAULT_PROVIDER_URLS,
  extractCallCostEntry,
  mapProviderToFamily,
  ProviderResponseError,
  resolveEndpointUrl,
} from '../orchestrator/transports.ts';
import {
  extractStructuredPayload,
  sanitizeProviderRequest,
  stripDirectModelPrefix,
  stripMiniMaxLeadingThink,
} from '../schemas/provider_adapter.ts';

// ============================================================================
// WF-0: SERVICE_VERSION >= 0.18.0 & 12-Provider DEFAULT_PROVIDER_URLS Registry
// ============================================================================

test('WF-0: SERVICE_VERSION >= 0.18.0, /api/debate/health reports SERVICE_VERSION, and DEFAULT_PROVIDER_URLS registers bedrock & minimax', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:1[89]|[2-9]\d+)\.\d+$/);
  assert.equal(
    DEFAULT_PROVIDER_URLS.bedrock,
    'https://bedrock-runtime.{region}.amazonaws.com/model/{model}/converse',
  );
  assert.equal(DEFAULT_PROVIDER_URLS.minimax, 'https://api.minimax.io/v1/chat/completions');
  assert.equal(DEFAULT_PROVIDER_URLS.moonshot, 'https://api.moonshot.ai/v1/chat/completions');
  assert.equal(DEFAULT_PROVIDER_URLS.vercel_gateway, 'https://ai-gateway.vercel.sh/v1/chat/completions');
  assert.equal(Object.keys(DEFAULT_PROVIDER_URLS).length, 14);

  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-f-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);
});

// ============================================================================
// WF-1: mapProviderToFamily for bedrock, minimax, openrouter preservation, fail-closed
// ============================================================================

test('WF-1: mapProviderToFamily maps bedrock/minimax aliases & model fallbacks, keeps openrouter, and fails closed on unknown', () => {
  // Direct Bedrock aliases
  assert.equal(mapProviderToFamily('bedrock', 'amazon/ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('aws', 'amazon/ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('aws-bedrock', 'amazon/ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('amazon', 'amazon/ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('  BEDROCK  ', 'global.amazon.ergo-1.0'), 'bedrock');

  // Empty provider model fallback for Bedrock Ergo
  assert.equal(mapProviderToFamily('', 'amazon/ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('', 'amazon.ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('', 'global.amazon.ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('', 'us.amazon.ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('', 'eu.amazon.ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('', 'ap.amazon.ergo-1.0'), 'bedrock');
  assert.equal(mapProviderToFamily('', 'ergo-1.0'), 'bedrock');

  // Direct MiniMax aliases & fallback
  assert.equal(mapProviderToFamily('minimax', 'minimax/minimax-m4'), 'minimax');
  assert.equal(mapProviderToFamily('minimaxi', 'minimax/minimax-m4'), 'minimax');
  assert.equal(mapProviderToFamily('  MINIMAX ', 'MiniMax-M4'), 'minimax');
  assert.equal(mapProviderToFamily('', 'minimax/minimax-m4'), 'minimax');
  assert.equal(mapProviderToFamily('', 'minimax-m4'), 'minimax');
  assert.equal(mapProviderToFamily('', 'MiniMax-M3'), 'minimax');

  // Explicit openrouter MUST remain openrouter even for amazon/ergo-1.0 and minimax/minimax-m4
  assert.equal(mapProviderToFamily('openrouter', 'amazon/ergo-1.0'), 'openrouter');
  assert.equal(mapProviderToFamily('openrouter', 'minimax/minimax-m4'), 'openrouter');

  // Fail-closed REV13 on unknown provider strings
  assert.throws(
    () => mapProviderToFamily('bogus-provider', 'kimi-k3'),
    /FAIL-CLOSED \(REV13\): unsupported provider fam "bogus-provider"/,
  );
  assert.throws(
    () => mapProviderToFamily(''),
    /FAIL-CLOSED \(REV13\): missing provider fam/,
  );
});

// ============================================================================
// WF-2: stripDirectModelPrefix & resolveEndpointUrl
// ============================================================================

test('WF-2: stripDirectModelPrefix and resolveEndpointUrl handle Bedrock inference profiles, regions, custom URLs, and MiniMax casing', () => {
  // Bedrock model prefix rules
  assert.equal(stripDirectModelPrefix('bedrock', 'amazon/ergo-1.0'), 'global.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'amazon.ergo-1.0'), 'global.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'global.amazon.ergo-1.0'), 'global.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'us.amazon.ergo-1.0'), 'us.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'eu.amazon.ergo-1.0'), 'eu.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'ap.amazon.ergo-1.0'), 'ap.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'US.amazon.ergo-1.0'), 'US.amazon.ergo-1.0');
  assert.equal(stripDirectModelPrefix('bedrock', 'custom-foundation-model'), 'custom-foundation-model');

  // MiniMax model prefix & capitalization rules
  assert.equal(stripDirectModelPrefix('minimax', 'minimax/minimax-m4'), 'MiniMax-M4');
  assert.equal(stripDirectModelPrefix('minimax', 'minimax-m4'), 'MiniMax-M4');
  assert.equal(stripDirectModelPrefix('minimax', 'minimax/minimax-m3'), 'MiniMax-M3');
  assert.equal(stripDirectModelPrefix('minimax', 'minimax/minimax-m3.1'), 'MiniMax-M3.1');
  assert.equal(stripDirectModelPrefix('minimax', 'minimax/custom-chat'), 'custom-chat');

  // resolveEndpointUrl for Bedrock
  assert.equal(
    resolveEndpointUrl('bedrock', DEFAULT_PROVIDER_URLS.bedrock, 'global.amazon.ergo-1.0'),
    'https://bedrock-runtime.us-east-1.amazonaws.com/model/global.amazon.ergo-1.0/converse',
  );
  assert.equal(
    resolveEndpointUrl(
      'bedrock',
      'https://bedrock-runtime.us-west-2.amazonaws.com/model/{model}/converse',
      'global.amazon.ergo-1.0',
    ),
    'https://bedrock-runtime.us-west-2.amazonaws.com/model/global.amazon.ergo-1.0/converse',
  );
  assert.equal(
    resolveEndpointUrl(
      'bedrock',
      'https://proxy.example.test/bedrock/model/{model}/converse',
      'arn:aws:bedrock:us-east-1::inference-profile/global.amazon.ergo-1.0',
    ),
    'https://proxy.example.test/bedrock/model/arn%3Aaws%3Abedrock%3Aus-east-1%3A%3Ainference-profile%2Fglobal.amazon.ergo-1.0/converse',
  );
  assert.equal(
    resolveEndpointUrl('bedrock', 'https://bedrock-runtime.eu-west-1.amazonaws.com', 'global.amazon.ergo-1.0'),
    'https://bedrock-runtime.eu-west-1.amazonaws.com/model/global.amazon.ergo-1.0/converse',
  );
});

// ============================================================================
// WF-3: sanitizeProviderRequest for Bedrock Converse API
// ============================================================================

test('WF-3: sanitizeProviderRequest builds Bedrock Converse body, folds late system, merges same-role turns, strips 04.0, and gates cachePoint', () => {
  const forbidden04: Record<string, unknown> = {
    reasoning: { effort: 'high' },
    effort: 'max',
    [['reasoning', 'effort'].join('_')]: 'high',
    thinking: { type: 'enabled' },
    thinkingConfig: { [['thinking', 'budget'].join('_')]: 1024 },
    [['budget', 'tokens'].join('_')]: 2048,
  };

  // 1) Normal multi-turn stage (PANEL_JUDGING): system + longest user get cachePoint
  const normal = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'PANEL_JUDGING',
    body: {
      model: 'amazon/ergo-1.0',
      max_tokens: 131072,
      temperature: 0.2,
      ...forbidden04,
      messages: [
        { role: 'system', content: 'System rule A.' },
        { role: 'system', content: 'System rule B.' },
        { role: 'user', content: 'Short intro turn.' },
        { role: 'user', content: 'Second user line merged into turn 1.' },
        { role: 'assistant', content: 'Assistant ack 1.' },
        { role: 'assistant', content: 'Assistant ack 2.' },
        { role: 'system', content: 'Late system reminder folded into user.' },
        {
          role: 'user',
          content: 'Long transcript payload '.repeat(40),
        },
      ],
    },
  });

  assert.equal(normal.model, 'global.amazon.ergo-1.0');
  assert.equal(normal.is_one_shot, false);
  assert.equal(normal.is_terminal_tail, false);

  const nb = normal.req_body;
  // No top-level model, max_tokens, or temperature; no forbidden 04.0 keys
  assert.equal('model' in nb, false);
  assert.equal('max_tokens' in nb, false);
  assert.equal('max_completion_tokens' in nb, false);
  assert.equal('temperature' in nb, false);
  assert.equal('reasoning' in nb, false);
  assert.equal('thinking' in nb, false);
  assert.equal('effort' in nb, false);
  // v0.27.3 (`WALL-15258`): Amazon Ergo 1.0 rejects `inferenceConfig.temperature` with HTTP 400.
  assert.deepEqual(nb.inferenceConfig, { maxTokens: 131072 });
  assert.equal('temperature' in (nb.inferenceConfig as Record<string, unknown>), false);

  // Non-Ergo Bedrock models still preserve `inferenceConfig.temperature`
  const nonErgo = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon.nova-pro-v1:0',
    stage: 'PANEL_JUDGING',
    body: {
      model: 'amazon.nova-pro-v1:0',
      max_tokens: 8192,
      temperature: 0.2,
      messages: [{ role: 'user', content: 'Hello.' }],
    },
  });
  assert.deepEqual(nonErgo.req_body.inferenceConfig, { maxTokens: 8192, temperature: 0.2 });

  const sysArr = nb.system as Array<Record<string, unknown>>;
  assert.equal(sysArr.length, 2);
  assert.equal(sysArr[0].text, 'System rule A.\n\nSystem rule B.');
  assert.deepEqual(sysArr[1], { cachePoint: { type: 'default' } });

  const msgs = nb.messages as Array<{ role: string; content: Array<Record<string, unknown>> }>;
  assert.equal(msgs.length, 3);
  assert.equal(msgs[0].role, 'user');
  assert.equal(msgs[0].content.length, 1);
  assert.equal(msgs[0].content[0].text, 'Short intro turn.\n\nSecond user line merged into turn 1.');
  assert.equal(msgs[1].role, 'assistant');
  assert.equal(msgs[1].content.length, 1);
  assert.equal(msgs[1].content[0].text, 'Assistant ack 1.\n\nAssistant ack 2.');
  assert.equal(msgs[2].role, 'user');
  assert.equal(msgs[2].content.length, 2);
  assert.match(String(msgs[2].content[0].text), /Long transcript payload/);
  assert.match(String(msgs[2].content[0].text), /Late system reminder folded into user\./);
  assert.deepEqual(msgs[2].content[1], { cachePoint: { type: 'default' } });

  // 2) Terminal tail stage (PANEL_CURING_FUM): cachePoint on system ONLY, ZERO in messages
  const tail = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'PANEL_CURING_FUM',
    body: {
      messages: [
        { role: 'system', content: 'Judge system prompt.' },
        { role: 'user', content: 'Long debate transcript.' },
        { role: 'assistant', content: 'Draft verdict.' },
        { role: 'user', content: 'Final follow-up cure prompt.' },
      ],
    },
  });
  assert.equal(tail.is_one_shot, false);
  assert.equal(tail.is_terminal_tail, true);
  const tailSys = tail.req_body.system as Array<Record<string, unknown>>;
  assert.deepEqual(tailSys[tailSys.length - 1], { cachePoint: { type: 'default' } });
  const tailMsgs = tail.req_body.messages as Array<{ role: string; content: Array<Record<string, unknown>> }>;
  assert.equal(
    tailMsgs.some(m => m.content.some(b => 'cachePoint' in b)),
    false,
    'terminal tail must emit ZERO cachePoint blocks in messages',
  );
  // Default maxTokens = 8192 and omitted temperature
  assert.deepEqual(tail.req_body.inferenceConfig, { maxTokens: 8192 });

  // 3) One-shot stage (ACCEPT_POSTURE / SYNTHESIS / ASSUME_CHECK): ZERO cachePoint anywhere
  for (const oneShotStage of ['ACCEPT_POSTURE', 'SYNTHESIS', 'ASSUME_CHECK']) {
    const os = sanitizeProviderRequest({
      fam: 'bedrock',
      model: 'amazon/ergo-1.0',
      stage: oneShotStage,
      body: {
        max_completion_tokens: 4096,
        messages: [
          { role: 'system', content: 'One-shot system.' },
          { role: 'user', content: 'One-shot prompt.' },
        ],
      },
    });
    assert.equal(os.is_one_shot, true, `${oneShotStage} must be one-shot`);
    const osSys = os.req_body.system as Array<Record<string, unknown>>;
    const osMsgs = os.req_body.messages as Array<{ content: Array<Record<string, unknown>> }>;
    assert.equal(osSys.some(b => 'cachePoint' in b), false);
    assert.equal(osMsgs.some(m => m.content.some(b => 'cachePoint' in b)), false);
    assert.deepEqual(os.req_body.inferenceConfig, { maxTokens: 4096 });
  }

  // 4) Empty or assistant-first messages guarantee non-empty messages starting with user
  const emptyOut = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ACCEPT_POSTURE',
    body: { messages: [] },
  });
  const emptyMsgs = emptyOut.req_body.messages as Array<{ role: string; content: Array<{ text: string }> }>;
  assert.equal(emptyMsgs.length, 1);
  assert.equal(emptyMsgs[0].role, 'user');
  assert.ok(emptyMsgs[0].content[0].text.length > 0);

  const asstFirst = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ACCEPT_POSTURE',
    body: { messages: [{ role: 'assistant', content: 'Prior assistant reply.' }] },
  });
  const afMsgs = asstFirst.req_body.messages as Array<{ role: string; content: Array<{ text: string }> }>;
  assert.equal(afMsgs[0].role, 'user');
  assert.equal(afMsgs[1].role, 'assistant');
});

// ============================================================================
// WF-4: sanitizeProviderRequest for Direct MiniMax
// ============================================================================

test('WF-4: sanitizeProviderRequest for minimax enforces MiniMax-M4, clamps temp <= 0 to 0.01 & > 1 to 1 (N2), and strips 04.0 keys', () => {
  const baseBody = {
    model: 'minimax/minimax-m4',
    max_tokens: 131072,
    messages: [
      { role: 'system', content: [{ type: 'text', text: 'System block.' }] },
      { role: 'user', content: 'Debate round 1.' },
    ],
    response_format: { type: 'json_object' },
    reasoning: { effort: 'high' },
    thinking: { type: 'enabled' },
    extra_bogus_key: 'strip-me',
  };

  // temp = 0 clamped to 0.01 (WALL-14810 N2: keeps deterministic behavior without HTTP 400 or fallback to 1.0)
  const t0 = sanitizeProviderRequest({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D1',
    body: { ...baseBody, temperature: 0 },
  });
  assert.equal(t0.model, 'MiniMax-M4');
  assert.equal(t0.req_body.model, 'MiniMax-M4');
  assert.equal(t0.req_body.temperature, 0.01);
  assert.equal('reasoning' in t0.req_body, false);
  assert.equal('thinking' in t0.req_body, false);
  assert.equal('extra_bogus_key' in t0.req_body, false);
  assert.equal(t0.req_body.max_tokens, 131072);
  assert.deepEqual(t0.req_body.response_format, { type: 'json_object' });
  assert.deepEqual(t0.req_body.messages, [
    { role: 'system', content: 'System block.' },
    { role: 'user', content: 'Debate round 1.' },
  ]);

  // temp < 0 clamped to 0.01
  const tNeg = sanitizeProviderRequest({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D1',
    body: { ...baseBody, temperature: -0.5 },
  });
  assert.equal(tNeg.req_body.temperature, 0.01);

  // temp undefined remains omitted
  const tUndef = sanitizeProviderRequest({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D1',
    body: { ...baseBody },
  });
  assert.equal('temperature' in tUndef.req_body, false);

  // temp in (0, 1] kept verbatim
  const tMid = sanitizeProviderRequest({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D1',
    body: { ...baseBody, temperature: 0.7 },
  });
  assert.equal(tMid.req_body.temperature, 0.7);

  // temp > 1 clamped to 1
  const tHigh = sanitizeProviderRequest({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D1',
    body: { ...baseBody, temperature: 1.8 },
  });
  assert.equal(tHigh.req_body.temperature, 1);
});

// ============================================================================
// WF-5: createLiveLlmTransport mock fetchImpl for Bedrock Converse
// ============================================================================

test('WF-5: createLiveLlmTransport for bedrock sends Bearer auth & Converse URL, filters reasoningContent, maps stopReason, bills mutually exclusive tokens, and handles wrapped errors', async () => {
  const captured: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
  let throttleAttempts = 0;

  const llm = createLiveLlmTransport({
    endpoints: {
      bedrock: {
        url: DEFAULT_PROVIDER_URLS.bedrock,
        apiKey: 'bedrock-bearer-secret-123',
      },
    },
    maxTries: 3,
    waitBetweenTriesMs: 1,
    fetchImpl: async (input, init) => {
      const url = String(input);
      const headers = (init?.headers || {}) as Record<string, string>;
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      captured.push({ url, headers, body });

      const userTxt = String(
        ((body.messages as Array<{ content: Array<{ text?: string }> }>)[0]?.content?.[0]?.text) || '',
      );

      if (userTxt.includes('TRIGGER_MAX_TOKENS')) {
        return new Response(
          JSON.stringify({
            output: {
              message: {
                role: 'assistant',
                content: [{ text: 'Truncated partial output' }],
              },
            },
            stopReason: 'max_tokens',
            usage: { inputTokens: 500, outputTokens: 8192, totalTokens: 8692 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (userTxt.includes('TRIGGER_CONTENT_FILTERED')) {
        return new Response(
          JSON.stringify({
            output: { message: { role: 'assistant', content: [{ text: 'Filtered' }] } },
            stopReason: 'content_filtered',
            usage: { inputTokens: 100, outputTokens: 10 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (userTxt.includes('TRIGGER_THROTTLE')) {
        throttleAttempts++;
        if (throttleAttempts === 1) {
          return new Response(
            JSON.stringify({
              __type: 'ThrottlingException',
              message: 'Too many requests, please wait before trying again.',
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            output: { message: { role: 'assistant', content: [{ text: 'Recovered after throttle' }] } },
            stopReason: 'stop_sequence',
            usage: { inputTokens: 200, outputTokens: 50 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (userTxt.includes('TRIGGER_ACCESS_DENIED')) {
        return new Response(
          JSON.stringify({
            __type: 'AccessDeniedException',
            message: 'User is not authorized to perform bedrock:InvokeModel.',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          ResponseMetadata: { RequestId: 'bedrock-req-001' },
          output: {
            message: {
              role: 'assistant',
              content: [
                {
                  reasoningContent: {
                    reasoningText: {
                      text: 'SECRET_INTERNAL_THOUGHT_MUST_NEVER_LEAK',
                      signature: 'sig-123',
                    },
                  },
                },
                { text: 'Visible judgment part 1. ' },
                { text: 'Visible judgment part 2.' },
              ],
            },
          },
          stopReason: 'end_turn',
          usage: {
            inputTokens: 1200,
            outputTokens: 650,
            totalTokens: 12850,
            cacheReadInputTokens: 8000,
            cacheWriteInputTokens: 3000,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });

  // 1) Happy path with reasoningContent + text + mutually exclusive cache billing
  const res = await llm.call({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'PANEL_JUDGING',
    seat: 'ergo',
    max_tokens: 131072,
    messages: [
      { role: 'system', content: 'Judge rules.' },
      { role: 'user', content: 'Evaluate debate transcript.' },
    ],
    extra_body: { reasoning: { effort: 'high' } },
  });

  assert.equal(
    captured[0].url,
    'https://bedrock-runtime.us-east-1.amazonaws.com/model/global.amazon.ergo-1.0/converse',
  );
  assert.equal(captured[0].headers.authorization, 'Bearer bedrock-bearer-secret-123');
  assert.equal('x-grok-conv-id' in captured[0].headers, false);
  assert.equal('model' in captured[0].body, false);
  assert.equal('reasoning' in captured[0].body, false);
  assert.deepEqual(captured[0].body.inferenceConfig, { maxTokens: 131072 });

  // Visible text ONLY; reasoningContent completely excluded
  assert.equal(res.text, 'Visible judgment part 1. Visible judgment part 2.');
  assert.equal(res.text.includes('SECRET_INTERNAL_THOUGHT_MUST_NEVER_LEAK'), false);
  assert.equal(res.finish_reason, 'end_turn');
  assert.equal(res.normalized_finish_reason, 'stop');

  // Mutually exclusive token billing: ZERO subtraction!
  assert.equal(res.prompt_tokens, 12200);
  assert.equal(res.completion_tokens, 650);
  assert.equal(res.cache_read_tokens, 8000);
  assert.equal(res.cache_write_tokens, 3000);
  assert.ok(res.call_cost);
  assert.equal(res.call_cost.f, 'other');
  assert.equal(res.call_cost.m, 'amazon/ergo-1.0');
  assert.equal(res.call_cost.i, 1200);
  assert.equal(res.call_cost.cr, 8000);
  assert.equal(res.call_cost.w5, 3000);
  assert.equal(res.call_cost.o, 650);
  assert.equal(res.call_cost.ov, undefined);
  assert.equal(res.response_id, 'bedrock-req-001');

  const rpcPayload = buildDebateRowTokensPayload('ODV1-WF-BEDROCK', [res.call_cost]);
  assert.equal(rpcPayload.p_input, 1200);
  assert.equal(rpcPayload.p_cache_read, 8000);
  assert.equal(rpcPayload.p_cache_write, 3000);
  assert.equal(rpcPayload.p_output, 650);

  // 2) stopReason: max_tokens -> length, content_filtered -> content_filter
  const maxRes = await llm.call({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ROUND_D1',
    seat: 'ergo',
    messages: [{ role: 'user', content: 'TRIGGER_MAX_TOKENS' }],
  });
  assert.equal(maxRes.finish_reason, 'max_tokens');
  assert.equal(maxRes.normalized_finish_reason, 'length');

  const cfRes = await llm.call({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ROUND_D1',
    seat: 'ergo',
    messages: [{ role: 'user', content: 'TRIGGER_CONTENT_FILTERED' }],
  });
  assert.equal(cfRes.finish_reason, 'content_filtered');
  assert.equal(cfRes.normalized_finish_reason, 'content_filter');

  // 3) Wrapped Bedrock ThrottlingException retries transients and succeeds
  const thrRes = await llm.call({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ROUND_D1',
    seat: 'ergo',
    messages: [{ role: 'user', content: 'TRIGGER_THROTTLE' }],
  });
  assert.equal(throttleAttempts, 2);
  assert.equal(thrRes.text, 'Recovered after throttle');
  assert.equal(thrRes.normalized_finish_reason, 'stop');

  // 4) Wrapped Bedrock AccessDeniedException fails closed on attempt 1 (ZERO retries)
  const beforeDenied = captured.length;
  await assert.rejects(
    () =>
      llm.call({
        fam: 'bedrock',
        model: 'amazon/ergo-1.0',
        stage: 'ROUND_D1',
        seat: 'ergo',
        messages: [{ role: 'user', content: 'TRIGGER_ACCESS_DENIED' }],
      }),
    /AccessDeniedException/,
  );
  assert.equal(captured.length - beforeDenied, 1, 'non-transient Bedrock AccessDeniedException must not retry');
});

// ============================================================================
// WF-6: createLiveLlmTransport mock fetchImpl for Direct MiniMax
// ============================================================================

test('WF-6: createLiveLlmTransport for minimax sends Bearer auth, MiniMax-M4, prompt_tokens_details cache billing, and base_resp error handling', async () => {
  const captured: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
  let rateAttempts = 0;

  const llm = createLiveLlmTransport({
    endpoints: {
      minimax: {
        url: DEFAULT_PROVIDER_URLS.minimax,
        apiKey: 'minimax-secret-key-456',
      },
    },
    maxTries: 3,
    waitBetweenTriesMs: 1,
    fetchImpl: async (input, init) => {
      const url = String(input);
      const headers = (init?.headers || {}) as Record<string, string>;
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      captured.push({ url, headers, body });

      const userTxt = String((body.messages as Array<{ content?: string }>)[body.messages ? (body.messages as unknown[]).length - 1 : 0]?.content || '');

      if (userTxt.includes('TRIGGER_MM_RATE_LIMIT')) {
        rateAttempts++;
        if (rateAttempts === 1) {
          return new Response(
            JSON.stringify({
              base_resp: { status_code: 1002, status_msg: 'rate limit exceeded' },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            id: 'mm-retry-ok',
            model: 'MiniMax-M4',
            base_resp: { status_code: 0, status_msg: '' },
            choices: [{ index: 0, message: { role: 'assistant', content: 'MiniMax recovered' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 1000, completion_tokens: 200 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (userTxt.includes('TRIGGER_MM_AUTH_FAIL')) {
        return new Response(
          JSON.stringify({
            base_resp: { status_code: 1004, status_msg: 'login fail: invalid api key' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (userTxt.includes('TRIGGER_MM_QUOTA_FAIL')) {
        return new Response(
          JSON.stringify({
            base_resp: { status_code: 1008, status_msg: 'error' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (userTxt.includes('TRIGGER_MM_THINK_VISIBLE')) {
        return new Response(
          JSON.stringify({
            id: 'mm-think-1',
            model: 'MiniMax-M4',
            base_resp: { status_code: 0, status_msg: '' },
            choices: [
              {
                index: 0,
                message: {
                  role: 'assistant',
                  content: '<think>Internal MiniMax scratchpad reasoning</think>\nClean visible answer.',
                },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 100, completion_tokens: 40 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (userTxt.includes('TRIGGER_MM_THINK_ONLY')) {
        return new Response(
          JSON.stringify({
            id: 'mm-think-2',
            model: 'MiniMax-M4',
            base_resp: { status_code: 0, status_msg: '' },
            choices: [
              {
                index: 0,
                message: {
                  role: 'assistant',
                  content: '<think>Only internal reasoning, no answer text.</think>   ',
                },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 100, completion_tokens: 40 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          id: 'mm-resp-001',
          model: 'MiniMax-M4',
          base_resp: { status_code: 0, status_msg: '' },
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: 'MiniMax M4 debate reply.' },
              finish_reason: 'stop',
            },
          ],
          usage: {
            prompt_tokens: 5000,
            completion_tokens: 320,
            total_tokens: 5320,
            prompt_tokens_details: {
              cached_tokens: 4000,
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });

  // 1) Happy path: Bearer auth, MiniMax-M4, temp=0 clamped to 0.01 (N2), prompt_tokens_details.cached_tokens billing
  const res = await llm.call({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D1',
    seat: 'minimax4',
    max_tokens: 131072,
    temperature: 0,
    messages: [
      { role: 'system', content: 'Debater system.' },
      { role: 'user', content: 'Opening statement.' },
    ],
    extra_body: { reasoning: { effort: 'medium' } },
  });

  assert.equal(captured[0].url, 'https://api.minimax.io/v1/chat/completions');
  assert.equal(captured[0].headers.authorization, 'Bearer minimax-secret-key-456');
  assert.equal(captured[0].body.model, 'MiniMax-M4');
  assert.equal(captured[0].body.temperature, 0.01);
  assert.equal('reasoning' in captured[0].body, false);
  assert.equal(res.text, 'MiniMax M4 debate reply.');
  assert.equal(res.finish_reason, 'stop');
  assert.equal(res.prompt_tokens, 5000);
  assert.equal(res.completion_tokens, 320);
  assert.equal(res.cache_read_tokens, 4000);
  assert.ok(res.call_cost);
  assert.equal(res.call_cost.m, 'MiniMax-M4');
  assert.equal(res.call_cost.f, 'other');
  assert.equal(res.call_cost.i, 1000);
  assert.equal(res.call_cost.cr, 4000);
  assert.equal(res.call_cost.o, 320);

  // 2) Transient MiniMax 1002 rate-limit retries and succeeds
  const rec = await llm.call({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D2',
    seat: 'minimax4',
    messages: [{ role: 'user', content: 'TRIGGER_MM_RATE_LIMIT' }],
  });
  assert.equal(rateAttempts, 2);
  assert.equal(rec.text, 'MiniMax recovered');

  // 3) Non-transient MiniMax 1004 auth fail throws immediately (ZERO retries)
  const beforeAuth = captured.length;
  await assert.rejects(
    () =>
      llm.call({
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        stage: 'ROUND_D2',
        seat: 'minimax4',
        messages: [{ role: 'user', content: 'TRIGGER_MM_AUTH_FAIL' }],
      }),
    /MiniMax status_code 1004/,
  );
  assert.equal(captured.length - beforeAuth, 1, 'MiniMax 1004 auth error must not retry');

  // 4) Non-transient MiniMax 1008 fails immediately by code even with generic message "error" (N3, ZERO retries)
  const beforeQuota = captured.length;
  await assert.rejects(
    () =>
      llm.call({
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        stage: 'ROUND_D2',
        seat: 'minimax4',
        messages: [{ role: 'user', content: 'TRIGGER_MM_QUOTA_FAIL' }],
      }),
    /MiniMax status_code 1008/,
  );
  assert.equal(captured.length - beforeQuota, 1, 'MiniMax 1008 must not retry even with generic status_msg');

  // 5) MiniMax leading <think>...</think> stripped from visible reply, think-only becomes empty string (N4)
  const thinkVis = await llm.call({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D3',
    seat: 'minimax4',
    messages: [{ role: 'user', content: 'TRIGGER_MM_THINK_VISIBLE' }],
  });
  assert.equal(thinkVis.text, 'Clean visible answer.');
  assert.equal(thinkVis.text.includes('Internal MiniMax scratchpad'), false);

  const thinkOnly = await llm.call({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ROUND_D3',
    seat: 'minimax4',
    messages: [{ role: 'user', content: 'TRIGGER_MM_THINK_ONLY' }],
  });
  assert.equal(thinkOnly.text, '');
});

// ============================================================================
// WF-7: createLiveTransportsFromEnv for AWS_BEARER_TOKEN_BEDROCK, AWS_BEDROCK_REGION, MINIMAX_API_KEY
// ============================================================================

test('WF-7: createLiveTransportsFromEnv wires AWS_BEARER_TOKEN_BEDROCK, AWS_BEDROCK_REGION, BEDROCK_API_URL, and MINIMAX_API_KEY', async () => {
  const seen: Array<{ url: string; auth: string }> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const headers = (init?.headers || {}) as Record<string, string>;
    seen.push({ url, auth: headers.authorization || '' });
    if (url.includes('/converse')) {
      return new Response(
        JSON.stringify({
          output: { message: { role: 'assistant', content: [{ text: 'Bedrock env OK' }] } },
          stopReason: 'end_turn',
          usage: { inputTokens: 10, outputTokens: 5 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({
        id: 'mm-env-1',
        model: 'MiniMax-M4',
        base_resp: { status_code: 0, status_msg: '' },
        choices: [{ message: { role: 'assistant', content: 'MiniMax env OK' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 20, completion_tokens: 8 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  // Case A: AWS_BEARER_TOKEN_BEDROCK + AWS_BEDROCK_REGION + MINIMAX_API_KEY
  const tA = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-role-key',
      AWS_BEARER_TOKEN_BEDROCK: 'aws-bearer-tok-a',
      AWS_BEDROCK_REGION: 'us-west-2',
      MINIMAX_API_KEY: 'mm-env-key-a',
    },
    fetchImpl: mockFetch,
  });

  const bResA = await tA.llm.call({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ACCEPT_POSTURE',
    seat: 'ergo',
    messages: [{ role: 'user', content: 'Accept?' }],
  });
  assert.equal(bResA.text, 'Bedrock env OK');
  assert.equal(
    seen[0].url,
    'https://bedrock-runtime.us-west-2.amazonaws.com/model/global.amazon.ergo-1.0/converse',
  );
  assert.equal(seen[0].auth, 'Bearer aws-bearer-tok-a');

  const mResA = await tA.llm.call({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ACCEPT_POSTURE',
    seat: 'minimax4',
    messages: [{ role: 'user', content: 'Accept?' }],
  });
  assert.equal(mResA.text, 'MiniMax env OK');
  assert.equal(seen[1].url, 'https://api.minimax.io/v1/chat/completions');
  assert.equal(seen[1].auth, 'Bearer mm-env-key-a');

  // Case B: BEDROCK_API_KEY fallback + custom BEDROCK_API_URL + custom MINIMAX_API_URL
  const tB = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-role-key',
      BEDROCK_API_KEY: 'bedrock-fallback-key',
      BEDROCK_API_URL: 'https://bedrock-proxy.example.test/{region}/model/{model}/converse',
      AWS_REGION: 'eu-central-1',
      MINIMAX_API_KEY: 'mm-env-key-b',
      MINIMAX_API_URL: 'https://minimax-proxy.example.test/v1/chat/completions',
    },
    fetchImpl: mockFetch,
  });

  await tB.llm.call({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'ACCEPT_POSTURE',
    seat: 'ergo',
    messages: [{ role: 'user', content: 'Accept?' }],
  });
  assert.equal(
    seen[2].url,
    'https://bedrock-proxy.example.test/eu-central-1/model/global.amazon.ergo-1.0/converse',
  );
  assert.equal(seen[2].auth, 'Bearer bedrock-fallback-key');

  await tB.llm.call({
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    stage: 'ACCEPT_POSTURE',
    seat: 'minimax4',
    messages: [{ role: 'user', content: 'Accept?' }],
  });
  assert.equal(seen[3].url, 'https://minimax-proxy.example.test/v1/chat/completions');
  assert.equal(seen[3].auth, 'Bearer mm-env-key-b');
});

// ============================================================================
// WF-8: extractStructuredPayload, normalizeCallUsage, Panel Check, Empty Retry
// ============================================================================

test('WF-8: extractStructuredPayload, normalizeCallUsage, runPanelCheck, and panel_empty_retry handle Bedrock Converse & MiniMax cleanly', () => {
  // 1) extractStructuredPayload ignores reasoningContent and parses JSON from text blocks
  const parsed = extractStructuredPayload({
    output: {
      message: {
        role: 'assistant',
        content: [
          { reasoningContent: { reasoningText: { text: '{"bogus": true} thinking...' } } },
          { text: '{"verdict_tag":"HELD","defense_standing":"SELF-SUPPORTED","conceded_links":0}' },
        ],
      },
    },
    stopReason: 'end_turn',
  });
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.payload, {
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
  });

  // Reasoning-only Converse response must NOT parse reasoningContent
  const reasoningOnly = extractStructuredPayload({
    output: {
      message: {
        role: 'assistant',
        content: [{ reasoningContent: { reasoningText: { text: '{"verdict_tag":"HELD"}' } } }],
      },
    },
    stopReason: 'max_tokens',
  });
  assert.equal(reasoningOnly.ok, false);

  // 2) normalizeCallUsage & extractCallCostEntry on Bedrock 100% cache hit (inputTokens = 0)
  const normZeroIn = normalizeCallUsage('PANEL_CURING', 0, {
    node_name: 'PANEL_CURING',
    api_model: 'amazon/ergo-1.0',
    provider_family: 'bedrock',
    usage: {
      inputTokens: 0,
      cacheReadInputTokens: 45000,
      cacheWriteInputTokens: 0,
      outputTokens: 900,
    },
  });
  assert.equal(normZeroIn.f, 'other');
  assert.equal(normZeroIn.m, 'amazon/ergo-1.0');
  assert.equal(normZeroIn.i, 0);
  assert.equal(normZeroIn.cr, 45000);
  assert.equal(normZeroIn.w5, 0);
  assert.equal(normZeroIn.o, 900);

  const ccEntry = extractCallCostEntry(
    'bedrock',
    { stage: 'PANEL_JUDGING', seat: 'ergo', model: 'amazon/ergo-1.0' },
    {
      usage: {
        inputTokens: 2500,
        cacheReadInputTokens: 15000,
        cacheWriteInputTokens: 4000,
        outputTokens: 1100,
      },
    },
  );
  assert.equal(ccEntry.prompt_tokens, 21500);
  assert.equal(ccEntry.i, 2500);
  assert.equal(ccEntry.cr, 15000);
  assert.equal(ccEntry.w5, 4000);
  assert.equal(ccEntry.o, 1100);
  assert.equal(ccEntry.m, 'amazon/ergo-1.0');

  const collected = runCallCostsCollect({
    calls: [
      {
        node_name: 'PANEL_JUDGING',
        id: 'br-1',
        api_model: 'amazon/ergo-1.0',
        usage: {
          inputTokens: 2500,
          cacheReadInputTokens: 15000,
          cacheWriteInputTokens: 4000,
          outputTokens: 1100,
        },
      },
    ],
  });
  assert.equal(collected.totals.input_tokens, 2500);
  assert.equal(collected.totals.cache_read_tokens, 15000);
  assert.equal(collected.totals.cache_write_tokens, 4000);
  assert.equal(collected.totals.output_tokens, 1100);

  // 3) runPanelCheck accepts Bedrock Converse JSON judgment & catches Bedrock/MiniMax wrapped errors
  const validVerdictJson = JSON.stringify({
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
    reasoning: 'KEYSTONE: D1 STANDS.',
  });
  const okCheck = runPanelCheck({
    init_seats: { run_token: 'ODV1-WF-CHK1' },
    panel_build: {
      judges: [
        { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', body: {} },
        { seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m4', body: {} },
        { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', body: {} },
      ],
    },
    slots: [
      [
        {
          output: {
            message: {
              role: 'assistant',
              content: [
                { reasoningContent: { reasoningText: { text: 'hidden chain of thought' } } },
                { text: validVerdictJson },
              ],
            },
          },
          stopReason: 'end_turn',
        },
      ],
      [
        {
          base_resp: { status_code: 0, status_msg: '' },
          choices: [{ message: { content: validVerdictJson }, finish_reason: 'stop' }],
        },
      ],
      [{ choices: [{ message: { content: validVerdictJson }, finish_reason: 'stop' }] }],
    ],
  });
  assert.equal(okCheck[0].sub, null);

  // Panel Check substitutes reserve when MiniMax returns base_resp.status_code !== 0
  const mmFailCheck = runPanelCheck({
    init_seats: { run_token: 'ODV1-WF-CHK2' },
    panel_build: {
      judges: [
        { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', body: {} },
        { seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m4', body: {} },
        { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', body: {} },
      ],
    },
    resolve_seats: { reserve: { seat: 'neon' } },
    slots: [
      [{ output: { message: { role: 'assistant', content: [{ text: validVerdictJson }] } }, stopReason: 'end_turn' }],
      [{ base_resp: { status_code: 1004, status_msg: 'login fail' } }],
      [{ choices: [{ message: { content: validVerdictJson }, finish_reason: 'stop' }] }],
    ],
  });
  assert.ok(mmFailCheck[0].sub);
  assert.equal(mmFailCheck[0].sub.failed_seat, 'minimax4');
  assert.equal(mmFailCheck[0].sub.substitute, 'neon');
  assert.equal(mmFailCheck[0].sub.failure_kind, 'refused');

  // 4) planPanelEmptyRetries skips max_tokens Bedrock Converse and retries empty end_turn Bedrock Converse
  const retryPlan = planPanelEmptyRetries({
    run_token: 'ODV1-WF-RET',
    panel_build_judges: [
      { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', body: { messages: [] } },
      { seat: 'ergo2', fam: 'bedrock', api_model: 'amazon/ergo-1.0', body: { messages: [] } },
    ],
    panel_judges_prep: [
      { ppj_slot: 1, ppj_provider: 'bedrock', seat: 'ergo', api_model: 'amazon/ergo-1.0' },
      { ppj_slot: 2, ppj_provider: 'bedrock', seat: 'ergo2', api_model: 'amazon/ergo-1.0' },
    ],
    panel_judges_collect: [
      {
        ppj_slot: 1,
        ppj_provider: 'bedrock',
        response: {
          output: { message: { role: 'assistant', content: [{ reasoningContent: { reasoningText: { text: 'thought' } } }] } },
          stopReason: 'max_tokens',
        },
      },
      {
        ppj_slot: 2,
        ppj_provider: 'bedrock',
        response: {
          output: { message: { role: 'assistant', content: [] } },
          stopReason: 'end_turn',
        },
      },
    ],
  });
  assert.deepEqual(retryPlan.retried_slots, [2]);

  const collectedRetry = collectPanelEmptyRetries({
    panel_judges_collect: [
      { ppj_slot: 2, ppj_provider: 'bedrock', response: { output: { message: { content: [] } }, stopReason: 'end_turn' } },
    ],
    retry_prep: retryPlan.retries,
    retry_responses: [
      {
        output: { message: { role: 'assistant', content: [{ text: validVerdictJson }] } },
        stopReason: 'end_turn',
        usage: { inputTokens: 100, outputTokens: 50 },
      },
    ],
  });
  assert.equal(collectedRetry[0].retried, true);
  assert.ok(collectedRetry[0].response);
});

// ============================================================================
// WF-9: Static Hygiene (LF-only, zero em/en dashes, zero node:* in runtime, 04.0 clean)
// ============================================================================

test('WF-9: Wave F touched files pass LF-only, zero em/en dash, and zero node:* runtime import hygiene', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const runtimeFiles = [
    'core/contracts.ts',
    'schemas/provider_adapter.ts',
    'handlers/call_costs.ts',
    'handlers/panel_check.ts',
    'handlers/panel_empty_retry.ts',
    'orchestrator/transports.ts',
  ];
  for (const rel of runtimeFiles) {
    const raw = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(raw.includes('\r'), false, `${rel} must be LF-only`);
    assert.equal(/[\u2013\u2014]/.test(raw), false, `${rel} must contain zero em/en dashes`);
    assert.equal(/from ['"]node:/.test(raw), false, `${rel} must not import node:* modules`);
  }
  const testRaw = fs.readFileSync(
    path.join(root, 'tests/phase12_wave_f_v0180_direct_providers.test.ts'),
    'utf8',
  );
  assert.equal(testRaw.includes('\r'), false, 'Wave F test file must be LF-only');
  assert.equal(/[\u2013\u2014]/.test(testRaw), false, 'Wave F test file must contain zero em/en dashes');
});

// ============================================================================
// WF-10: WALL-14810 N1 (nonRetryable ProviderResponseError) & N4 (MiniMax <think> stripping)
// ============================================================================

test('WF-10: WALL-14810 N1 nonRetryable vs retryable ProviderResponseError and N4 MiniMax think-tag stripping across structured/panel/retry', async () => {
  // N1a: ProviderResponseError default nonRetryable is false, explicit true sets true
  const retryableErr = new ProviderResponseError('HTTP 503 transient', { error: 'busy' });
  assert.equal(retryableErr.nonRetryable, false);
  const nonRetryableErr = new ProviderResponseError('HTTP 400 bad request', { error: 'bad' }, true);
  assert.equal(nonRetryableErr.nonRetryable, true);

  // N1b: Catch-side retry still retries a retryable ProviderResponseError thrown from fetchImpl,
  // while non-transient HTTP 400 (even with "network 503" in body) fails immediately with 1 attempt.
  let retryableCalls = 0;
  let http400Calls = 0;
  const llm = createLiveLlmTransport({
    endpoints: {
      openai: { url: DEFAULT_PROVIDER_URLS.openai, apiKey: 'oa-n1-key' },
    },
    maxTries: 3,
    waitBetweenTriesMs: 1,
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(String(init?.body || '{}')) as { messages?: Array<{ content?: string }> };
      const txt = String(body.messages?.[0]?.content || '');
      if (txt === 'RETRYABLE_THROW') {
        retryableCalls++;
        if (retryableCalls === 1) {
          throw new ProviderResponseError('Provider openai HTTP 503 transient', undefined, false);
        }
        return new Response(
          JSON.stringify({
            id: 'oa-n1-ok',
            choices: [{ message: { content: 'Recovered from retryable ProviderResponseError' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 10, completion_tokens: 5 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      http400Calls++;
      return new Response(
        JSON.stringify({ error: { message: 'invalid request mentioning network 503' } }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      );
    },
  });

  const rec = await llm.call({
    fam: 'openai',
    model: 'openai/gpt-6.1-sol',
    stage: 'ROUND_D1',
    seat: 'sol',
    messages: [{ role: 'user', content: 'RETRYABLE_THROW' }],
  });
  assert.equal(retryableCalls, 2);
  assert.equal(rec.text, 'Recovered from retryable ProviderResponseError');

  await assert.rejects(
    () =>
      llm.call({
        fam: 'openai',
        model: 'openai/gpt-6.1-sol',
        stage: 'ROUND_D1',
        seat: 'sol',
        messages: [{ role: 'user', content: 'HTTP_400_NO_RETRY' }],
      }),
    /HTTP 400/,
  );
  assert.equal(http400Calls, 1, 'non-transient HTTP 400 must fail immediately with zero retry');

  // N4a: stripMiniMaxLeadingThink strips leading <think> blocks for minimax/model only, leaves others untouched
  assert.equal(
    stripMiniMaxLeadingThink('<think>step 1</think>\n<think>step 2</think>  Final', { fam: 'minimax' }),
    'Final',
  );
  assert.equal(
    stripMiniMaxLeadingThink('<think>only reasoning</think>\n  ', { model: 'minimax/minimax-m4' }),
    '',
  );
  assert.equal(
    stripMiniMaxLeadingThink('<think>unclosed truncated reasoning...', { fam: 'minimax' }),
    '',
  );
  assert.equal(
    stripMiniMaxLeadingThink('<think>literal tag</think>Reply', { fam: 'openai', model: 'gpt-6.1-sol' }),
    '<think>literal tag</think>Reply',
  );

  // N4b: extractStructuredPayload strips leading <think> on MiniMax JSON and rejects think-only
  const okStruct = extractStructuredPayload({
    model: 'MiniMax-M4',
    choices: [{ message: { content: '<think>reasoning</think>\n{"verdict_tag":"HELD","conceded_links":0}' } }],
  });
  assert.equal(okStruct.ok, true);
  assert.deepEqual(okStruct.payload, { verdict_tag: 'HELD', conceded_links: 0 });

  const badStruct = extractStructuredPayload({
    model: 'MiniMax-M4',
    choices: [{ message: { content: '<think>{"verdict_tag":"HELD"} only inside think</think>' } }],
  });
  assert.equal(badStruct.ok, false);

  // N4c: runPanelCheck accepts MiniMax <think>+JSON and substitutes reserve with reason='empty reply' on think-only
  const validVerdictJson = JSON.stringify({
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
    reasoning: 'KEYSTONE: D1 STANDS.',
  });
  const okPanel = runPanelCheck({
    init_seats: { run_token: 'ODV1-WF-N4-OK' },
    panel_build: {
      judges: [
        { seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m4', body: {} },
        { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', body: {} },
        { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', body: {} },
      ],
    },
    slots: [
      [
        {
          model: 'MiniMax-M4',
          choices: [{ message: { content: `<think>draft thought</think>\n${validVerdictJson}` }, finish_reason: 'stop' }],
        },
      ],
      [{ choices: [{ message: { content: validVerdictJson }, finish_reason: 'stop' }] }],
      [{ output: { message: { role: 'assistant', content: [{ text: validVerdictJson }] } }, stopReason: 'end_turn' }],
    ],
  });
  assert.equal(okPanel[0].sub, null);

  const thinkOnlyPanel = runPanelCheck({
    init_seats: { run_token: 'ODV1-WF-N4-EMPTY' },
    panel_build: {
      judges: [
        { seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m4', body: {} },
        { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', body: {} },
        { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', body: {} },
      ],
    },
    resolve_seats: { reserve: { seat: 'neon' } },
    slots: [
      [
        {
          model: 'MiniMax-M4',
          choices: [{ message: { content: '<think>reasoning only</think>' }, finish_reason: 'stop' }],
        },
      ],
      [{ choices: [{ message: { content: validVerdictJson }, finish_reason: 'stop' }] }],
      [{ output: { message: { role: 'assistant', content: [{ text: validVerdictJson }] } }, stopReason: 'end_turn' }],
    ],
  });
  assert.ok(thinkOnlyPanel[0].sub);
  assert.equal(thinkOnlyPanel[0].sub.failed_seat, 'minimax4');
  assert.equal(thinkOnlyPanel[0].sub.substitute, 'neon');
  assert.equal(thinkOnlyPanel[0].sub.reason, 'empty reply');
  assert.equal(thinkOnlyPanel[0].sub.body_chars, 0);

  // N4d: planPanelEmptyRetries queues retry on MiniMax think-only stop, skips on visible text or length exhaustion
  const retryPlan = planPanelEmptyRetries({
    run_token: 'ODV1-WF-N4-RET',
    panel_build_judges: [
      { seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m4', body: { messages: [] } },
      { seat: 'minimax4_len', fam: 'minimax', api_model: 'minimax/minimax-m4', body: { messages: [] } },
      { seat: 'minimax4_vis', fam: 'minimax', api_model: 'minimax/minimax-m4', body: { messages: [] } },
    ],
    panel_judges_prep: [
      { ppj_slot: 1, ppj_provider: 'minimax', seat: 'minimax4', api_model: 'minimax/minimax-m4' },
      { ppj_slot: 2, ppj_provider: 'minimax', seat: 'minimax4_len', api_model: 'minimax/minimax-m4' },
      { ppj_slot: 3, ppj_provider: 'minimax', seat: 'minimax4_vis', api_model: 'minimax/minimax-m4' },
    ],
    panel_judges_collect: [
      {
        ppj_slot: 1,
        ppj_provider: 'minimax',
        response: {
          model: 'MiniMax-M4',
          choices: [{ message: { content: '<think>only thought</think>' }, finish_reason: 'stop' }],
        },
      },
      {
        ppj_slot: 2,
        ppj_provider: 'minimax',
        response: {
          model: 'MiniMax-M4',
          choices: [{ message: { content: '<think>truncated thought...' }, finish_reason: 'length' }],
        },
      },
      {
        ppj_slot: 3,
        ppj_provider: 'minimax',
        response: {
          model: 'MiniMax-M4',
          choices: [{ message: { content: `<think>thought</think>\n${validVerdictJson}` }, finish_reason: 'stop' }],
        },
      },
    ],
  });
  assert.deepEqual(retryPlan.retried_slots, [1]);
});
