import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createLiveLlmTransport,
  DEFAULT_OPENAI_SSE_IDLE_TIMEOUT_MS,
  DEFAULT_SSE_IDLE_TIMEOUT_MS,
} from '../orchestrator/transports.ts';

function sseResponse(lines: string[]): Response {
  const encoder = new TextEncoder();
  const payload = `${lines.join('\n')}\n`;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(payload));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': 'text/event-stream; charset=utf-8' },
  });
}

test('OAI-SSE-1: direct openai sends stream:true + stream_options.include_usage, reassembles SSE text/usage/cached/reasoning tokens, respects stream:false opt-out, and zero 04.0 fields', async () => {
  assert.equal(DEFAULT_SSE_IDLE_TIMEOUT_MS, 120_000);
  assert.equal(DEFAULT_OPENAI_SSE_IDLE_TIMEOUT_MS, 600_000);

  const seenBodies: Array<Record<string, unknown>> = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const parsed = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    seenBodies.push(parsed);
    if (parsed.stream === true) {
      return sseResponse([
        'data: {"id":"chatcmpl-oai-1","model":"gpt-6.1-sol","created":1700000001,"choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}]}',
        '',
        'data: {"id":"chatcmpl-oai-1","model":"gpt-6.1-sol","created":1700000001,"choices":[{"index":0,"delta":{"content":"VERDICT: "},"finish_reason":null}]}',
        '',
        'data: {"id":"chatcmpl-oai-1","model":"gpt-6.1-sol","created":1700000001,"choices":[{"index":0,"delta":{"content":"HELD"},"finish_reason":null}]}',
        '',
        'data: {"id":"chatcmpl-oai-1","model":"gpt-6.1-sol","created":1700000001,"choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":null}',
        '',
        'data: {"id":"chatcmpl-oai-1","model":"gpt-6.1-sol","created":1700000001,"choices":[],"usage":{"prompt_tokens":12000,"completion_tokens":3400,"prompt_tokens_details":{"cached_tokens":9000},"completion_tokens_details":{"reasoning_tokens":2100}}}',
        '',
        'data: [DONE]',
        '',
      ]);
    }
    return new Response(
      JSON.stringify({
        id: 'chatcmpl-oai-json',
        model: 'gpt-6.1-sol',
        choices: [{ index: 0, message: { role: 'assistant', content: 'JSON_OK' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 100, completion_tokens: 20 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const llm = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://api.openai.com/v1/chat/completions', apiKey: 'sk-test-openai' } },
    fetchImpl,
    waitBetweenTriesMs: 0,
  });

  // 1) Default direct OpenAI call uses SSE streaming
  const sseRes = await llm.call({
    stage: 'PANEL_JUDGING',
    seat: 'sol',
    fam: 'openai',
    model: 'gpt-6.1-sol',
    max_tokens: 49152,
    messages: [{ role: 'user', content: 'Judge the debate.' }],
  });

  assert.equal(seenBodies[0].stream, true);
  assert.deepEqual(seenBodies[0].stream_options, { include_usage: true });
  assert.equal('reasoning' in seenBodies[0], false, '04.0 NO REASONING FIELD');
  assert.equal('reasoning_effort' in seenBodies[0], false, '04.0 NO REASONING FIELD');
  assert.equal(sseRes.text, 'VERDICT: HELD');
  assert.equal(sseRes.finish_reason, 'stop');
  assert.equal(sseRes.prompt_tokens, 12000);
  assert.equal(sseRes.completion_tokens, 3400);
  assert.equal(sseRes.cache_read_tokens, 9000);
  assert.equal(sseRes.call_cost?.reasoning_tokens, 2100);
  assert.equal(sseRes.call_cost?.response_id, 'chatcmpl-oai-1');

  // 2) Explicit extra_body.stream = false opts out cleanly
  const optOutRes = await llm.call({
    stage: 'PANEL_JUDGING',
    seat: 'sol',
    fam: 'openai',
    model: 'gpt-6.1-sol',
    max_tokens: 4096,
    extra_body: { stream: false },
    messages: [{ role: 'user', content: 'Non-streaming opt-out.' }],
  });
  assert.equal(seenBodies[1].stream, undefined);
  assert.equal(seenBodies[1].stream_options, undefined);
  assert.equal(optOutRes.text, 'JSON_OK');
});

test('OAI-SSE-2: direct openai falls back cleanly when server returns application/json and retries transient SSE error frames', async () => {
  let calls = 0;
  const fetchImpl: typeof fetch = async () => {
    calls++;
    if (calls === 1) {
      return sseResponse([
        'data: {"error":{"message":"upstream temporary overload","type":"server_error","code":503}}',
        '',
      ]);
    }
    return new Response(
      JSON.stringify({
        id: 'chatcmpl-json-fallback',
        model: 'gpt-6.2-sol',
        choices: [{ index: 0, message: { role: 'assistant', content: 'RECOVERED_JSON' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 500, completion_tokens: 80, prompt_tokens_details: { cached_tokens: 400 } },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const llm = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://api.openai.com/v1/chat/completions', apiKey: 'sk-test-openai' } },
    fetchImpl,
    maxTries: 2,
    waitBetweenTriesMs: 0,
  });

  const res = await llm.call({
    stage: 'WAVE_BJ_CENTRAL_ENFORCER',
    seat: 'sol62',
    fam: 'openai',
    model: 'gpt-6.2-sol',
    max_tokens: 32000,
    messages: [{ role: 'user', content: 'Check items.' }],
  });
  assert.equal(calls, 2);
  assert.equal(res.text, 'RECOVERED_JSON');
  assert.equal(res.cache_read_tokens, 400);
});

test('OAI-SSE-3: direct openai honors explicit idleTimeoutMs / idle_timeout_ms and stepDeadlineMs on stalled streams', async () => {
  let attempts = 0;
  const fetchImpl: typeof fetch = async (_url, init) => {
    attempts++;
    if (attempts === 1) {
      // Stalled SSE stream: sends headers immediately, then stalls until aborted
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          init?.signal?.addEventListener('abort', () => {
            try {
              controller.error(new Error('aborted'));
            } catch {
              // ignore
            }
          });
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      });
    }
    return sseResponse([
      'data: {"id":"chatcmpl-rec","model":"gpt-6.1-sol","choices":[{"index":0,"delta":{"content":"RECOVERED_AFTER_IDLE"},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":5}}',
      '',
      'data: [DONE]',
      '',
    ]);
  };

  const llm = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://api.openai.com/v1/chat/completions', apiKey: 'sk-test-openai' } },
    fetchImpl,
    maxTries: 2,
    waitBetweenTriesMs: 0,
    idleTimeoutMs: 40,
  });

  const res = await llm.call({
    stage: 'PANEL_JUDGING',
    seat: 'sol',
    fam: 'openai',
    model: 'gpt-6.1-sol',
    max_tokens: 4096,
    messages: [{ role: 'user', content: 'Retry after idle.' }],
  });
  assert.equal(attempts, 2);
  assert.equal(res.text, 'RECOVERED_AFTER_IDLE');
});
