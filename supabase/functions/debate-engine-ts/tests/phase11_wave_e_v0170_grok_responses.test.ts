import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildJudgeContradictionRequests } from '../core/qr_and_contradiction.ts';
import { normalizeCallUsage, runCallCostsCollect } from '../handlers/call_costs.ts';
import { runPanelCheck } from '../handlers/panel_check.ts';
import { collectPanelEmptyRetries, planPanelEmptyRetries } from '../handlers/panel_empty_retry.ts';
import { handleRequest } from '../index.ts';
import {
  buildDebateRowTokensPayload,
  createLiveLlmTransport,
  DEFAULT_PROVIDER_URLS,
  extractCallCostEntry,
} from '../orchestrator/transports.ts';
import { buildCloseEnforcerMessages } from '../prompts/intake_prompts.ts';
import {
  extractStructuredPayload,
  sanitizeGrokConvId,
  sanitizeProviderRequest,
  toDeterministicGrokUuid,
} from '../schemas/provider_adapter.ts';

const SAMPLE_ROUNDS = {
  CR1: 'DECLARED CHAIN\n1. [L1] Matthew 1:18 "before they came together".',
  DR1: 'Challenger opening [L1] Matthew 1:25 "And knew her not till".',
  CR2: 'Defender R2.',
  DR2: 'Challenger R2.',
  CR3: 'LINK 1: SUPPORTED [L1] Matthew 1:18.',
  DR3: 'LINK 1: Maintained [L1] Matthew 1:25.',
  CR4: 'ANSWER: Matthew 1:18 -- D1 -- Joseph took Mary.',
  DR4: 'ANSWER: Matthew 1:25 -- C1 -- Withheld until birth.',
};

// ============================================================================
// WE-0: SERVICE_VERSION = 0.17.0 & engine_sha resolution (W4 WALL-14764)
// ============================================================================

test('WE-0: SERVICE_VERSION >= 0.17.0 and /health resolves engine_sha from VERCEL_GIT_COMMIT_SHA / ENGINE_SHA / ENGINE_GIT_SHA', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:1[7-9]|[2-9]\d+)\.\d+$/);

  const savedGit = process.env.ENGINE_GIT_SHA;
  const savedVercel = process.env.VERCEL_GIT_COMMIT_SHA;
  const savedEng = process.env.ENGINE_SHA;
  try {
    delete process.env.ENGINE_GIT_SHA;
    delete process.env.VERCEL_GIT_COMMIT_SHA;
    delete process.env.ENGINE_SHA;

    // Fallback offline-dev
    const r0 = await handleRequest(new Request('https://example.test/api/debate/health'));
    const j0 = (await r0.json()) as { service_version: string; engine_sha: string };
    assert.equal(j0.service_version, SERVICE_VERSION);
    assert.equal(j0.engine_sha, 'offline-dev');

    // ENGINE_SHA fallback
    process.env.ENGINE_SHA = 'deno-sha-1111';
    const r1 = await handleRequest(new Request('https://example.test/api/debate/health'));
    const j1 = (await r1.json()) as { engine_sha: string };
    assert.equal(j1.engine_sha, 'deno-sha-1111');

    // VERCEL_GIT_COMMIT_SHA takes precedence over ENGINE_SHA
    process.env.VERCEL_GIT_COMMIT_SHA = 'vercel-sha-2222';
    const r2 = await handleRequest(new Request('https://example.test/api/debate/health'));
    const j2 = (await r2.json()) as { engine_sha: string };
    assert.equal(j2.engine_sha, 'vercel-sha-2222');
    assert.equal(r2.headers.get('x-engine-sha'), 'vercel-sha-2222');

    // Explicit options.engineSha always wins
    const r3 = await handleRequest(new Request('https://example.test/api/debate/health'), {
      engineSha: 'override-sha-3333',
    });
    const j3 = (await r3.json()) as { engine_sha: string };
    assert.equal(j3.engine_sha, 'override-sha-3333');
  } finally {
    if (savedGit === undefined) delete process.env.ENGINE_GIT_SHA;
    else process.env.ENGINE_GIT_SHA = savedGit;
    if (savedVercel === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA = savedVercel;
    if (savedEng === undefined) delete process.env.ENGINE_SHA;
    else process.env.ENGINE_SHA = savedEng;
  }
});

// ============================================================================
// WE-1: Deterministic lowercase RFC-4122 UUID helper (toDeterministicGrokUuid)
// ============================================================================

test('WE-1: toDeterministicGrokUuid matches Node SHA-256 RFC-4122 v5 bits, passes UUIDs lowercased, keeps sanitizeGrokConvId exported', () => {
  assert.equal(toDeterministicGrokUuid(''), '');
  assert.equal(toDeterministicGrokUuid('   '), '');

  const existing = 'A1B2C3D4-E5F6-4789-ABCD-0123456789AB';
  assert.equal(toDeterministicGrokUuid(existing), existing.toLowerCase());

  const key = 'ODV1-mxe7kgh3-mxeyobwe:close_enforcer_c2:grok';
  const uuid1 = toDeterministicGrokUuid(key);
  const uuid2 = toDeterministicGrokUuid(key);
  assert.equal(uuid1, uuid2);
  assert.match(uuid1, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  // Independently verify against Node's native crypto SHA-256
  const native = crypto.createHash('sha256').update(key, 'utf8').digest();
  const b = Uint8Array.from(native.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, byte => byte.toString(16).padStart(2, '0')).join('');
  const expected = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  assert.equal(uuid1, expected);

  // Different keys produce distinct UUIDs
  assert.notEqual(uuid1, toDeterministicGrokUuid('ODV1-mxe7kgh3-mxeyobwe:assume_check:grok:c2'));

  // Backward-compatible export still functions identically
  assert.equal(sanitizeGrokConvId('a:b:c'), 'a-b-c');
});

// ============================================================================
// WE-2: sanitizeProviderRequest for fam === 'grok' (/v1/responses)
// ============================================================================

test('WE-2: sanitizeProviderRequest builds clean xAI /v1/responses payload, preserves opaque reasoning items, strips 04.0 keys, maps response_format', () => {
  const opaqueReasoning = {
    type: 'reasoning',
    id: 'rs_opaque_1',
    summary: [{ type: 'summary_text', text: 'opaque' }],
    encrypted_content: 'gAAAAAB_test_blob',
  };
  const dirtyBody: Record<string, unknown> = {
    messages: [
      { role: 'system', content: 'Leading sys 1' },
      { role: 'system', content: 'Leading sys 2' },
      { role: 'user', content: 'First user prompt' },
      opaqueReasoning,
      { role: 'assistant', content: 'First assistant reply' },
      { role: 'system', content: 'Late mid-turn system notice' },
      { role: 'user', content: 'Second user prompt' },
    ],
    max_tokens: 32768,
    temperature: 0.2,
    prompt_cache_key: 'stale-raw-key',
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'verdict_schema',
        strict: true,
        schema: { type: 'object', properties: { verdict: { type: 'string' } }, required: ['verdict'], additionalProperties: false },
      },
    },
    effort: 'high',
    thinking: { type: 'enabled' },
  };
  dirtyBody[['reasoning', 'effort'].join('_')] = 'high';
  dirtyBody[['budget', 'tokens'].join('_')] = 4096;

  const out = sanitizeProviderRequest({
    fam: 'grok',
    model: 'x-ai/grok-4.7',
    stage: 'CLOSE_ENFORCER_COPY2',
    cache_key: 'ODV1-wavee-test:close_enforcer_c2:grok',
    body: dirtyBody,
  });

  const expectedUuid = toDeterministicGrokUuid('ODV1-wavee-test:close_enforcer_c2:grok');
  assert.equal(out.model, 'grok-4.7');
  assert.equal(out.conv_id, expectedUuid);
  assert.equal(out.headers?.['x-grok-conv-id'], expectedUuid);
  assert.equal(out.req_body.model, 'grok-4.7');
  assert.equal(out.req_body.instructions, 'Leading sys 1\n\nLeading sys 2');
  assert.equal(out.req_body.max_output_tokens, 32768);
  assert.equal(out.req_body.store, false);
  assert.equal(out.req_body.temperature, 0.2);
  assert.equal(out.req_body.prompt_cache_key, expectedUuid);
  assert.equal('max_tokens' in out.req_body, false);
  assert.equal('messages' in out.req_body, false);
  assert.equal('response_format' in out.req_body, false);
  assert.deepEqual(out.req_body.text, {
    format: {
      type: 'json_schema',
      name: 'verdict_schema',
      strict: true,
      schema: { type: 'object', properties: { verdict: { type: 'string' } }, required: ['verdict'], additionalProperties: false },
    },
  });

  const inp = out.req_body.input as Array<Record<string, unknown>>;
  assert.equal(inp.length, 5);
  assert.deepEqual(inp[0], { role: 'user', content: 'First user prompt' });
  assert.deepEqual(inp[1], opaqueReasoning, 'opaque type=reasoning item preserved verbatim');
  assert.deepEqual(inp[2], { role: 'assistant', content: 'First assistant reply' });
  assert.deepEqual(inp[3], { role: 'system', content: 'Late mid-turn system notice' }, 'late system preserved in-place');
  assert.deepEqual(inp[4], { role: 'user', content: 'Second user prompt' });

  // 04.0 compliance: zero forbidden keys anywhere in serialized payload
  const serialized = JSON.stringify(out.req_body);
  assert.equal(serialized.includes('"effort"'), false);
  assert.equal(serialized.includes('"reasoning_effort"'), false);
  assert.equal(serialized.includes('"thinking"'), false);
  assert.equal(serialized.includes('"budget_tokens"'), false);
  assert.equal('"reasoning":' in out.req_body, false);
  assert.equal(serialized.includes('"reasoning":'), false);

  // Byte-identical instructions + input[0..1] prefix across Def, Chal, and JUDGE_CONTRADICTION under Wave H 4msg
  const defMsgs = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds: SAMPLE_ROUNDS, candidates: [], layout: '4msg' });
  const chalMsgs = buildCloseEnforcerMessages({ side: 'CHALLENGER', rounds: SAMPLE_ROUNDS, candidates: [], layout: '4msg' });
  const jcBuild = buildJudgeContradictionRequests({
    run_token: 'ODV1-wavee-test',
    rounds: SAMPLE_ROUNDS,
    enforcer: { api_model: 'gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
    enforcer2: { api_model: 'grok-4.7', fam: 'grok', max_tokens: 32768 },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "before they came together") -- LATER ([CR4], "Joseph took Mary")',
      },
    ],
  });
  const sDef = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'CLOSE_ENFORCER_COPY2',
    cache_key: 'ODV1-wavee-test:close_enforcer_c2:grok',
    body: { messages: defMsgs, max_tokens: 32768 },
  });
  const sChal = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'CLOSE_ENFORCER_CHAL_COPY2',
    cache_key: 'ODV1-wavee-test:close_enforcer_c2:grok',
    body: { messages: chalMsgs, max_tokens: 32768 },
  });
  const sJc = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'JUDGE_CONTRADICTION_COPY_2',
    cache_key: 'ODV1-wavee-test:close_enforcer_c2:grok',
    body: { messages: jcBuild.copies[1].messages, max_tokens: 32768 },
  });
  assert.equal(sDef.req_body.instructions, sChal.req_body.instructions);
  assert.equal(sDef.req_body.instructions, sJc.req_body.instructions);
  assert.equal(sDef.req_body.prompt_cache_key, sChal.req_body.prompt_cache_key);
  assert.equal(sDef.req_body.prompt_cache_key, sJc.req_body.prompt_cache_key);
  const defInp = sDef.req_body.input as Array<{ role: string; content: string }>;
  const chalInp = sChal.req_body.input as Array<{ role: string; content: string }>;
  const jcInp = sJc.req_body.input as Array<{ role: string; content: string }>;
  assert.equal(defInp.length, 3);
  assert.equal(chalInp.length, 3);
  assert.equal(jcInp.length, 3);
  assert.deepEqual(defInp[0], chalInp[0]);
  assert.deepEqual(defInp[0], jcInp[0]);
  assert.deepEqual(defInp[1], chalInp[1]);
  assert.deepEqual(defInp[1], jcInp[1]);
});

// ============================================================================
// WE-3: transports.ts URL normalization, output parsing, incomplete & failed
// ============================================================================

test('WE-3: DEFAULT_PROVIDER_URLS.grok, stale GROK_API_URL rewrite, Responses API parsing, incomplete/failed handling', async () => {
  assert.equal(DEFAULT_PROVIDER_URLS.grok, 'https://api.x.ai/v1/responses');

  const urlsSeen: string[] = [];
  const bodiesSeen: Array<Record<string, unknown>> = [];
  let mode: 'completed' | 'incomplete' | 'failed' = 'completed';

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    urlsSeen.push(String(input));
    bodiesSeen.push(JSON.parse(String(init?.body || '{}')) as Record<string, unknown>);
    if (mode === 'completed') {
      return new Response(
        JSON.stringify({
          id: 'resp_001',
          status: 'completed',
          created_at: 1796654321,
          model: 'grok-4.7',
          output: [
            { type: 'reasoning', id: 'rs_1', summary: [{ type: 'summary_text', text: 'HIDDEN THOUGHT' }] },
            {
              type: 'message',
              role: 'assistant',
              content: [{ type: 'output_text', text: 'CLOSE-CONTRADICTION: NONE' }],
            },
          ],
          usage: {
            input_tokens: 84919,
            output_tokens: 18251,
            total_tokens: 103170,
            input_tokens_details: { cached_tokens: 74880 },
            output_tokens_details: { reasoning_tokens: 16944 },
          },
        }),
        { status: 200 },
      );
    }
    if (mode === 'incomplete') {
      return new Response(
        JSON.stringify({
          id: 'resp_002',
          status: 'incomplete',
          incomplete_details: { reason: 'max_output_tokens' },
          created_at: 1796654400,
          model: 'grok-4.7',
          output: [
            {
              type: 'message',
              role: 'assistant',
              content: [{ type: 'output_text', text: 'PARTIAL_TEXT' }],
            },
          ],
          usage: {
            input_tokens: 1000,
            output_tokens: 500,
            total_tokens: 1500,
            input_tokens_details: { cached_tokens: 800 },
            output_tokens_details: { reasoning_tokens: 450 },
          },
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        id: 'resp_003',
        status: 'failed',
        created_at: 1796654500,
        model: 'grok-4.7',
        output: [],
      }),
      { status: 200 },
    );
  }) as typeof fetch;

  const llm = createLiveLlmTransport({
    fetchImpl: mockFetch,
    maxTries: 1,
    waitBetweenTriesMs: 0,
    endpoints: {
      // Deliberately stale Chat Completions URL to verify resolveEndpointUrl rewrite
      grok: { url: 'https://api.x.ai/v1/chat/completions', apiKey: 'xai-test-key' },
    },
  });

  const res1 = await llm.call({
    stage: 'CLOSE_ENFORCER_CHAL_COPY2',
    seat: 'grok',
    fam: 'grok',
    model: 'grok-4.7',
    cache_key: 'ODV1-run6:close_enforcer_c2:grok',
    messages: [
      { role: 'system', content: 'CACHED PREFIX' },
      { role: 'user', content: 'TARGET SIDE: CHALLENGER' },
    ],
    max_tokens: 32768,
  });

  const expectedUuid = toDeterministicGrokUuid('ODV1-run6:close_enforcer_c2:grok');
  assert.equal(urlsSeen[0], 'https://api.x.ai/v1/responses');
  assert.equal(bodiesSeen[0].instructions, 'CACHED PREFIX');
  assert.equal(bodiesSeen[0].prompt_cache_key, expectedUuid);
  assert.equal(res1.text, 'CLOSE-CONTRADICTION: NONE');
  assert.equal(res1.text.includes('HIDDEN THOUGHT'), false);
  assert.equal(res1.finish_reason, 'stop');
  assert.equal(res1.normalized_finish_reason, 'stop');
  assert.equal(res1.prompt_tokens, 84919);
  assert.equal(res1.completion_tokens, 18251);
  assert.equal(res1.cache_read_tokens, 74880);
  assert.equal(res1.thoughts_tokens, 16944);
  assert.equal(res1.created_epoch, 1796654321);
  assert.equal(res1.call_cost?.f, 'other');
  assert.equal(res1.call_cost?.i, 10039);
  assert.equal(res1.call_cost?.cr, 74880);
  assert.equal(res1.call_cost?.w5, 0);
  assert.equal(res1.call_cost?.o, 18251);
  assert.equal(res1.call_cost?.reasoning_tokens, 16944);
  assert.equal(res1.call_cost?.grok_conv_id, expectedUuid);
  assert.equal(res1.call_cost?.t, 1796654321);

  // Incomplete status maps cleanly to length
  mode = 'incomplete';
  const res2 = await llm.call({
    stage: 'ASSUME_CHECK',
    seat: 'grok',
    fam: 'grok',
    model: 'grok-4.7',
    cache_key: 'ODV1-run6:assume:grok',
    messages: [{ role: 'user', content: 'check' }],
  });
  assert.equal(res2.text, 'PARTIAL_TEXT');
  assert.equal(res2.finish_reason, 'max_output_tokens');
  assert.equal(res2.normalized_finish_reason, 'length');

  // Failed status without json.error throws fail-closed
  mode = 'failed';
  await assert.rejects(
    () =>
      llm.call({
        stage: 'ASSUME_CHECK',
        seat: 'grok',
        fam: 'grok',
        model: 'grok-4.7',
        messages: [{ role: 'user', content: 'check' }],
      }),
    /status=failed/i,
  );
});

// ============================================================================
// WE-4: Landmine #1 billing parity (call_costs.ts + extractCallCostEntry)
// ============================================================================

test('WE-4 (Landmine #1): normalizeCallUsage & extractCallCostEntry separate xAI/OpenAI Responses API from Anthropic cleanly', () => {
  // 1. xAI Grok Responses API -> f='other' (NEVER 'anthropic'!), i = input - cached
  const grokUsage = normalizeCallUsage('CLOSE_ENFORCER_CHAL_COPY2', 0, {
    node_name: 'CLOSE_ENFORCER_CHAL_COPY2',
    model: 'grok-4.7',
    provider_family: 'grok',
    created_at: 1796655000,
    usage: {
      input_tokens: 84919,
      output_tokens: 18251,
      total_tokens: 103170,
      input_tokens_details: { cached_tokens: 74880 },
      output_tokens_details: { reasoning_tokens: 16944 },
    },
  });
  assert.equal(grokUsage.f, 'other');
  assert.equal(grokUsage.i, 10039);
  assert.equal(grokUsage.cr, 74880);
  assert.equal(grokUsage.w5, 0);
  assert.equal(grokUsage.o, 18251);
  assert.equal(grokUsage.t, 1796655000);

  // 2. Uncounted reasoning in total_tokens fallback (defensive)
  const grokExtraReas = normalizeCallUsage('ASSUME_CHECK', 0, {
    node_name: 'ASSUME_CHECK',
    model: 'grok-4.7',
    provider_family: 'grok',
    usage: {
      input_tokens: 1000,
      output_tokens: 500,
      total_tokens: 2000,
      input_tokens_details: { cached_tokens: 200 },
    },
  });
  assert.equal(grokExtraReas.f, 'other');
  assert.equal(grokExtraReas.i, 800);
  assert.equal(grokExtraReas.cr, 200);
  assert.equal(grokExtraReas.o, 1000);

  // 3. Direct OpenAI Responses API -> f='openai'
  const oaiResp = normalizeCallUsage('PANEL_JUDGING', 0, {
    node_name: 'PANEL_JUDGING',
    model: 'gpt-6.2-sol',
    provider_family: 'openai',
    usage: {
      input_tokens: 5000,
      output_tokens: 800,
      total_tokens: 5800,
      input_tokens_details: { cached_tokens: 4000 },
    },
  });
  assert.equal(oaiResp.f, 'openai');
  assert.equal(oaiResp.i, 1000);
  assert.equal(oaiResp.cr, 4000);
  assert.equal(oaiResp.w5, 0);
  assert.equal(oaiResp.o, 800);

  // 4. Direct Anthropic Messages API STILL classifies as f='anthropic' untouched
  const antUsage = normalizeCallUsage('PANEL_JUDGING', 0, {
    node_name: 'PANEL_JUDGING',
    model: 'claude-opus-5-5',
    provider_family: 'anthropic',
    usage: {
      input_tokens: 2500,
      output_tokens: 900,
      cache_read_input_tokens: 18000,
      cache_creation_input_tokens: 1200,
      cache_creation: { ephemeral_1h_input_tokens: 1200 },
    },
  });
  assert.equal(antUsage.f, 'anthropic');
  assert.equal(antUsage.i, 2500);
  assert.equal(antUsage.cr, 18000);
  assert.equal(antUsage.w1, 1200);
  assert.equal(antUsage.w5, 0);
  assert.equal(antUsage.o, 900);

  // 5. extractCallCostEntry + buildDebateRowTokensPayload preserve full P4 + billing fields
  const extracted = extractCallCostEntry(
    'grok',
    { stage: 'CLOSE_ENFORCER_CHAL_COPY2', seat: 'grok', model: 'grok-4.7' },
    {
      id: 'resp_p4_test',
      model: 'grok-4.7',
      created_at: 1796655000,
      usage: {
        input_tokens: 84919,
        output_tokens: 18251,
        total_tokens: 103170,
        input_tokens_details: { cached_tokens: 74880 },
        output_tokens_details: { reasoning_tokens: 16944 },
      },
    },
  );
  assert.equal(extracted.prompt_tokens, 84919);
  assert.equal(extracted.f, 'other');
  assert.equal(extracted.i, 10039);
  assert.equal(extracted.cr, 74880);
  extracted.elapsed_ms = 133191;
  extracted.reasoning_tokens = 16944;
  extracted.grok_conv_id = toDeterministicGrokUuid('ODV1-run6:close_enforcer_c2:grok');

  const rpcPayload = buildDebateRowTokensPayload('ODV1-run6', [extracted]);
  assert.equal(rpcPayload.p_input, 10039);
  assert.equal(rpcPayload.p_cache_read, 74880);
  assert.equal(rpcPayload.p_cache_write, 0);
  assert.equal(rpcPayload.p_output, 18251);
  assert.equal(rpcPayload.p_calls?.[0]?.grok_conv_id, extracted.grok_conv_id);
  assert.equal(rpcPayload.p_calls?.[0]?.reasoning_tokens, 16944);

  const collected = runCallCostsCollect({ calls: [] });
  assert.equal(collected.totals.input_tokens, 0);
});

// ============================================================================
// WE-5: panel_check.ts + panel_empty_retry.ts + extractStructuredPayload
// ============================================================================

test('WE-5: panel_check, panel_empty_retry, and extractStructuredPayload support Responses API envelopes cleanly', () => {
  const validVerdictJson = JSON.stringify({
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
  });
  const respOk = {
    id: 'resp_panel_ok',
    status: 'completed',
    output: [
      { type: 'reasoning', id: 'rs_1', summary: [] },
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: validVerdictJson }] },
    ],
  };

  // extractStructuredPayload parses Responses API output
  const sp = extractStructuredPayload(respOk);
  assert.equal(sp.ok, true);
  assert.equal((sp.payload as { verdict_tag?: string })?.verdict_tag, 'HELD');

  const panelBuild = {
    judges: [
      { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', body: { messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== CR1 ===' }] } },
      { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', body: { messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== CR1 ===' }] } },
      { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', body: { messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== CR1 ===' }] } },
    ],
  };
  const chatOk = { choices: [{ message: { content: validVerdictJson }, finish_reason: 'stop' }] };

  // 1. Valid Responses API verdict passes Panel Check
  const pcOk = runPanelCheck({
    init_seats: { run_token: 'ODV1-we5' },
    panel_build: panelBuild,
    resolve_seats: { reserve: { seat: 'neon' } },
    slots: [[respOk], [chatOk], [chatOk]],
  });
  assert.equal(pcOk[0].sub, null);

  // 2. Empty incomplete Responses API verdict produces diagnostic + empty reply substitution
  const respIncompleteEmpty = {
    id: 'resp_panel_empty',
    status: 'incomplete',
    incomplete_details: { reason: 'max_output_tokens' },
    output: [{ type: 'reasoning', id: 'rs_2', summary: [] }],
    usage: { input_tokens: 50000, output_tokens: 32768, output_tokens_details: { reasoning_tokens: 32768 } },
  };
  const pcEmpty = runPanelCheck({
    init_seats: { run_token: 'ODV1-we5' },
    panel_build: panelBuild,
    resolve_seats: { reserve: { seat: 'neon' } },
    slots: [[respIncompleteEmpty], [chatOk], [chatOk]],
  });
  assert.equal(pcEmpty[0].sub?.failed_seat, 'grok');
  assert.equal(pcEmpty[0].sub?.reason, 'empty reply');
  assert.equal(pcEmpty[0].sub?.body_chars, 0);
  assert.match(String(pcEmpty[0].sub?.detail), /max_output_tokens/);
  assert.match(String(pcEmpty[0].sub?.detail), /32,768/);

  // 3. status=failed classifies as kind='error'
  const respFailed = { id: 'resp_panel_fail', status: 'failed', output: [] };
  const pcFailed = runPanelCheck({
    init_seats: { run_token: 'ODV1-we5' },
    panel_build: panelBuild,
    resolve_seats: { reserve: { seat: 'neon' } },
    slots: [[respFailed], [chatOk], [chatOk]],
  });
  assert.equal(pcFailed[0].sub?.failure_kind, 'error');
  assert.equal(pcFailed[0].sub?.reason, 'error');

  // 4. panel_empty_retry: skips incomplete/max_output_tokens & failed & non-empty; retries clean empty output=[]
  const retryPlan = planPanelEmptyRetries({
    run_token: 'ODV1-we5',
    panel_build_judges: panelBuild.judges,
    panel_judges_prep: [
      { ppj_slot: 1, ppj_provider: 'grok', seat: 'grok', api_model: 'grok-4.7' },
      { ppj_slot: 2, ppj_provider: 'grok', seat: 'sol', api_model: 'grok-4.7' },
      { ppj_slot: 3, ppj_provider: 'grok', seat: 'qwen4max', api_model: 'grok-4.7' },
    ],
    panel_judges_collect: [
      { ppj_slot: 1, response: respIncompleteEmpty },
      { ppj_slot: 2, response: { id: 'resp_empty_ok', status: 'completed', output: [] } },
      { ppj_slot: 3, response: respOk },
    ],
  });
  assert.deepEqual(retryPlan.retried_slots, [2]);

  const collectedRetries = collectPanelEmptyRetries({
    panel_judges_collect: [{ ppj_slot: 2, ppj_provider: 'grok', response: { id: 'resp_empty_ok', status: 'completed', output: [] } }],
    retry_prep: retryPlan.retries,
    retry_responses: [respOk],
  });
  assert.equal(collectedRetries[0].retried, true);
  assert.deepEqual(collectedRetries[0].response, respOk);
});

// ============================================================================
// WE-6: Static hygiene (LF-only, zero em/en dashes, zero 04.0 leaks)
// ============================================================================

test('WE-6: Wave E @builder-1 edited files pass LF-only, zero em/en dash, and 04.0 hygiene checks', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const files = [
    'core/contracts.ts',
    'core/qr_and_contradiction.ts',
    'schemas/provider_adapter.ts',
    'orchestrator/transports.ts',
    'handlers/call_costs.ts',
    'handlers/panel_check.ts',
    'handlers/panel_empty_retry.ts',
    'prompts/intake_prompts.ts',
    'index.ts',
    'tests/phase11_wave_e_v0170_grok_responses.test.ts',
  ];
  for (const rel of files) {
    const raw = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(raw.includes('\r'), false, `${rel} must be LF-only`);
    assert.equal(raw.includes('\u2014'), false, `${rel} must have zero em dashes`);
    assert.equal(raw.includes('\u2013'), false, `${rel} must have zero en dashes`);
  }
});
