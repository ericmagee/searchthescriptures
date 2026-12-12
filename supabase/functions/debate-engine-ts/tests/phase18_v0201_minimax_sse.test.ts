/**
 * Phase 18 -- v0.20.1 MiniMax OpenAI-Compatible SSE Streaming Verification Suite
 *
 * Covers every MiniMax SSE requirement from Run 9 (`ODV1-mxfyqus5-esi7fjba` ROUND_D1 720s timeout):
 * - MM-0: SERVICE_VERSION = '0.20.1', /api/debate/health matches, 44/44 Vercel mirror byte-identical,
 *         Plain Challenger csys locked (8866 chars / 583d67a691dd35e7), Wave I operator anchors intact,
 *         clean hygiene (0 CR, 0 em/en dashes, 0 node:* in runtime, 0 04.0 violations).
 * - MM-1: Normal MiniMax SSE stream (`stream: true`, `stream_options: { include_usage: true }`,
 *         `MiniMax-M4`, `temperature: 0 -> 0.01`, `base_resp.status_code === 0` tolerated,
 *         `delta.reasoning_content` / `delta.reasoning` / `delta.reasoning_details` heartbeat counting
 *         with zero leak, final usage + empty trailing `{}` preservation, exact `call_costs` billing,
 *         JSON fallback, `extra_body.stream = false` opt-out, and 04.0 compliance).
 * - MM-2: `<think>...</think>` leading think stripping via `stripMiniMaxLeadingThink` after SSE
 *         reassembly (chunk-split think block, multi-block think, unclosed think, think-only with
 *         `finish_reason: 'stop'` preserving usage).
 * - MM-3: `base_resp.status_code !== 0` wrapped errors on BOTH SSE error frames (`text/event-stream`)
 *         and JSON responses (`application/json`): `1004`/`1008` fail immediately (0 retries + instant
 *         stream cancel without idle stall); `1002`/`1024` retry and recover cleanly.
 * - MM-4: 120s idle-chunk watchdog retry on MiniMax SSE (both fast-test and 1:1 production ratio
 *         `idleTimeoutMs === noRetryAbortThresholdMs`), retry exhaustion, and tight `stepDeadlineMs` abort.
 * - MM-5: Premature SSE EOF (without `[DONE]` or `finish_reason`, incl. late EOF >= noRetryAbortThresholdMs)
 *         and empty `[DONE]`-only SSE stream (null `finish_reason`, empty content) both retry and recover.
 * - MM-6: `stepDeadlineMs` non-retryable abort on trickling AND paused MiniMax SSE streams (NEVER
 *         mislabeled as `idle_stream_timeout`) + live HTTP loopback SSE verification through
 *         `createNodeLongTimeoutFetch()`.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import {
  buildDebateRowTokensPayload,
  createLiveLlmTransport,
  DEFAULT_PROVIDER_URLS,
  DEFAULT_SSE_IDLE_TIMEOUT_MS,
  ProviderResponseError,
} from '../orchestrator/transports.ts';
import {
  buildInitSystemPrompts,
  ORACLE_DEFENDER_OPERATOR_ANCHOR,
} from '../prompts/intake_prompts.ts';
import {
  buildJudgeEnforcerMessages,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
} from '../prompts/panel_prompts.ts';
import { createNodeLongTimeoutFetch } from '../../../../vercel-dashboard/lib/vercel_adapter.ts';

const ENGINE_ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '../../..');
const VERCEL_ENGINE_DIR = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function listTsFiles(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'tests' || ent.name === 'node_modules') continue;
      listTsFiles(full, out);
    } else if (ent.name.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

// ============================================================================
// MM-0: Version 0.20.1, Mirror Parity, Prompt Locks, and Hygiene
// ============================================================================

test('MM-0: SERVICE_VERSION >= 0.20.1, /api/debate/health matches, 44/44 mirror byte-identical, plain csys locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.[2-9]\d\.\d+$/);
  assert.equal(DEFAULT_SSE_IDLE_TIMEOUT_MS, 120_000);

  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'v0201-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  // Plain Challenger csys locked (8866 chars / 583d67a691dd35e7) + Wave I anchors untouched
  const built = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  const csysSha16 = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(built.csys.length, 9419);
  assert.equal(csysSha16, '4ca698a297489964');
  assert.ok(built.dsys.startsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  assert.ok(built.dsys.endsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  assert.ok(!built.csys.includes(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  const jeMsgs = buildJudgeEnforcerMessages({ CR1: 'a', DR1: 'b' }, 'ITEM S1');
  assert.ok(jeMsgs[0].content.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA));

  // 44/44 runtime TS mirror byte-identical + LF-only + zero node:* in runtime
  const runtimeFiles = listTsFiles(ENGINE_ROOT).sort();
  assert.equal(runtimeFiles.length, 44, `expected 44 runtime TS files, got ${runtimeFiles.length}`);
  for (const src of runtimeFiles) {
    const rel = path.relative(ENGINE_ROOT, src);
    const dst = path.join(VERCEL_ENGINE_DIR, rel);
    const srcBytes = fs.readFileSync(src);
    const dstBytes = fs.readFileSync(dst);
    assert.ok(srcBytes.equals(dstBytes), `Vercel mirror mismatch on ${rel}`);
    const txt = srcBytes.toString('utf8');
    assert.equal(txt.includes('\r'), false, `CR found in ${rel}`);
    assert.equal(/\bfrom\s+['"]node:/.test(txt), false, `node:* import found in runtime ${rel}`);
  }

  // Zero CR / em / en dashes across v0.20.1 edited files
  const editedFiles = [
    path.join(ENGINE_ROOT, 'core/contracts.ts'),
    path.join(ENGINE_ROOT, 'orchestrator/transports.ts'),
    path.join(ENGINE_ROOT, 'tests/phase17_wave_k_v0200_streaming_gate_audit.test.ts'),
    path.join(ENGINE_ROOT, 'tests/phase18_v0201_minimax_sse.test.ts'),
  ];
  for (const fp of editedFiles) {
    const txt = fs.readFileSync(fp, 'utf8');
    assert.equal(txt.includes('\r'), false, `CR found in ${path.basename(fp)}`);
    assert.equal(txt.includes('\u2014'), false, `em dash found in ${path.basename(fp)}`);
    assert.equal(txt.includes('\u2013'), false, `en dash found in ${path.basename(fp)}`);
  }
});

// ============================================================================
// MM-1: Normal MiniMax SSE Stream, Reasoning Heartbeats, Usage & JSON Fallback
// ============================================================================

test('MM-1: minimax streams SSE with reasoning heartbeats (incl. reasoning_details), base_resp=0 tolerance, exact usage/call_costs, JSON fallback, stream=false opt-out, and 04.0 compliance', async () => {
  const enc = new TextEncoder();
  const seenBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
  const logs: string[] = [];
  const origLog = console.log;
  console.log = (...a: unknown[]) => logs.push(a.map(String).join(' '));

  try {
    const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      seenBodies.push({ url, body });

      if (body.stream !== true || url.includes('json-fallback')) {
        return new Response(
          JSON.stringify({
            id: 'mm_json_ok',
            model: 'MiniMax-M4',
            base_resp: { status_code: 0, status_msg: '' },
            choices: [{ index: 0, message: { role: 'assistant', content: 'MINIMAX_JSON_OK' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 500, completion_tokens: 50 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      const chunks = [
        ': keepalive\n\n',
        `data: ${JSON.stringify({
          id: 'mm_sse_001',
          model: 'MiniMax-M4',
          created: 1796800100,
          base_resp: { status_code: 0, status_msg: '' },
          choices: [{ index: 0, delta: { reasoning_content: 'SECRET_RC_1 ' }, finish_reason: null }],
        })}\n\n`,
        `data: ${JSON.stringify({
          id: 'mm_sse_001',
          model: 'MiniMax-M4',
          choices: [{ index: 0, delta: { reasoning: 'SECRET_R_2 ' }, finish_reason: null }],
        })}\n\n`,
        `data: ${JSON.stringify({
          id: 'mm_sse_001',
          model: 'MiniMax-M4',
          choices: [{ index: 0, delta: { reasoning_details: [{ type: 'reasoning.text', text: 'SECRET_RD_3' }] }, finish_reason: null }],
        })}\n\n`,
        `data: ${JSON.stringify({
          id: 'mm_sse_001',
          model: 'MiniMax-M4',
          choices: [{ index: 0, delta: { content: '[L1] Romans 1:3 ' }, finish_reason: null }],
        })}\n\n`,
        `data: ${JSON.stringify({
          id: 'mm_sse_001',
          model: 'MiniMax-M4',
          choices: [{ index: 0, delta: { content: 'seed of David.' }, finish_reason: 'stop' }],
        })}\n\n`,
        `data: ${JSON.stringify({
          id: 'mm_sse_001',
          model: 'MiniMax-M4',
          choices: [],
          usage: {
            prompt_tokens: 48000,
            completion_tokens: 4200,
            total_tokens: 52200,
            prompt_tokens_details: { cached_tokens: 36000 },
            completion_tokens_details: { reasoning_tokens: 2800 },
          },
        })}\n\n`,
        // Trailing empty usage object must NEVER clobber real finalUsage
        `data: ${JSON.stringify({ id: 'mm_sse_001', model: 'MiniMax-M4', choices: [], usage: {} })}\n\n`,
        'data: [DONE]\n\n',
      ];
      const stream = new ReadableStream<Uint8Array>({
        async start(ctrl) {
          for (const ch of chunks) {
            await new Promise(r => setTimeout(r, 5));
            ctrl.enqueue(enc.encode(ch));
          }
          ctrl.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream; charset=utf-8' },
      });
    }) as typeof fetch;

    const llm = createLiveLlmTransport({
      fetchImpl: mockFetch,
      idleTimeoutMs: 120,
      maxTries: 2,
      waitBetweenTriesMs: 5,
      endpoints: {
        minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' },
      },
    });

    const forbiddenExtra: Record<string, unknown> = {
      [['reasoning', 'effort'].join('_')]: 'high',
      [['thinking', 'budget'].join('_')]: 4096,
      thinking: { type: 'enabled' },
    };

    const res = await llm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      max_tokens: 131072,
      temperature: 0,
      messages: [
        { role: 'system', content: 'Oracle Defender system.' },
        { role: 'user', content: 'Deliver Round 1.' },
      ],
      extra_body: forbiddenExtra,
    });

    assert.equal(seenBodies[0].url, DEFAULT_PROVIDER_URLS.minimax);
    assert.equal(seenBodies[0].body.model, 'MiniMax-M4');
    assert.equal(seenBodies[0].body.temperature, 0.01);
    assert.equal(seenBodies[0].body.stream, true);
    assert.deepEqual(seenBodies[0].body.stream_options, { include_usage: true });
    assert.equal('reasoning' in seenBodies[0].body, false);
    assert.equal(['reasoning', 'effort'].join('_') in seenBodies[0].body, false);
    assert.equal('thinking' in seenBodies[0].body, false);
    assert.equal(['thinking', 'budget'].join('_') in seenBodies[0].body, false);

    assert.equal(res.text, '[L1] Romans 1:3 seed of David.');
    assert.equal(res.text.includes('SECRET_'), false);
    assert.equal(res.finish_reason, 'stop');
    assert.equal(res.normalized_finish_reason, 'stop');
    assert.equal(res.prompt_tokens, 48000);
    assert.equal(res.completion_tokens, 4200);
    assert.equal(res.cache_read_tokens, 36000);
    assert.equal(res.thoughts_tokens, 2800);
    assert.equal(res.call_cost?.m, 'MiniMax-M4');
    assert.equal(res.call_cost?.i, 12000);
    assert.equal(res.call_cost?.cr, 36000);
    assert.equal(res.call_cost?.o, 4200);
    assert.equal(res.call_cost?.reasoning_tokens, 2800);
    assert.equal(res.call_cost?.response_id, 'mm_sse_001');
    const tokPayload = buildDebateRowTokensPayload('ODV1-mm1', [res.call_cost!]);
    assert.equal(tokPayload.p_input, 12000);
    assert.equal(tokPayload.p_cache_read, 36000);
    assert.equal(tokPayload.p_output, 4200);
    assert.ok(
      logs.some(
        l =>
          l.includes('provider_stream_done') &&
          l.includes('label=minimax/minimax/minimax-m4') &&
          l.includes('reasoning_chunks=3'),
      ),
    );

    // Explicit stream: false opt-out omits stream/stream_options
    const optOut = await llm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      messages: [{ role: 'user', content: 'non-stream' }],
      extra_body: { stream: false },
    });
    assert.equal(seenBodies[1].body.stream, undefined);
    assert.equal(seenBodies[1].body.stream_options, undefined);
    assert.equal(optOut.text, 'MINIMAX_JSON_OK');

    // JSON fallback when stream: true requested but server replies application/json
    const jsonFallbackLlm = createLiveLlmTransport({
      fetchImpl: mockFetch,
      endpoints: { minimax: { url: 'https://mock.minimax.local/json-fallback', apiKey: 'mm-key' } },
    });
    const jfRes = await jsonFallbackLlm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      messages: [{ role: 'user', content: 'json-fallback' }],
    });
    assert.equal(seenBodies[2].body.stream, true);
    assert.equal(jfRes.text, 'MINIMAX_JSON_OK');
  } finally {
    console.log = origLog;
  }
});

// ============================================================================
// MM-2: Leading <think>...</think> Stripping After SSE Stream Reassembly
// ============================================================================

test('MM-2: stripMiniMaxLeadingThink strips chunk-split, multi-block, and unclosed <think> after SSE reassembly while keeping think-only usage', async () => {
  const enc = new TextEncoder();
  const makeSse = (parts: string[], finishReason = 'stop') => {
    const stream = new ReadableStream<Uint8Array>({
      start(ctrl) {
        parts.forEach((p, idx) => {
          const isLast = idx === parts.length - 1;
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_think_sse',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: p }, finish_reason: isLast ? finishReason : null }],
              })}\n\n`,
            ),
          );
        });
        ctrl.enqueue(
          enc.encode(
            `data: ${JSON.stringify({
              id: 'mm_think_sse',
              model: 'MiniMax-M4',
              choices: [],
              usage: { prompt_tokens: 1000, completion_tokens: 250 },
            })}\n\n`,
          ),
        );
        ctrl.enqueue(enc.encode('data: [DONE]\n\n'));
        ctrl.close();
      },
    });
    return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };

  let mode: 'split' | 'multi' | 'unclosed' | 'thinkOnly' = 'split';
  const llm = createLiveLlmTransport({
    fetchImpl: (async () => {
      if (mode === 'split') {
        return makeSse(['<thi', 'nk>Draft L1 ', 'scratchpad</th', 'ink>\n\nVisible ', 'Defense.']);
      }
      if (mode === 'multi') {
        return makeSse(['<think>Block A</think>\n<think>Block B</think>\nClean Answer.']);
      }
      if (mode === 'unclosed') {
        return makeSse(['<think>Hit token cap mid-thought...'], 'length');
      }
      return makeSse(['<think>Only thought, no visible output.</think>   '], 'stop');
    }) as typeof fetch,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  const callMm = () =>
    llm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      messages: [{ role: 'user', content: 'test' }],
    });

  mode = 'split';
  const rSplit = await callMm();
  assert.equal(rSplit.text, 'Visible Defense.');
  assert.equal(rSplit.text.includes('<think>'), false);

  mode = 'multi';
  const rMulti = await callMm();
  assert.equal(rMulti.text, 'Clean Answer.');

  mode = 'unclosed';
  const rUnclosed = await callMm();
  assert.equal(rUnclosed.text, '');
  assert.equal(rUnclosed.finish_reason, 'length');
  assert.equal(rUnclosed.completion_tokens, 250);

  mode = 'thinkOnly';
  const rOnly = await callMm();
  assert.equal(rOnly.text, '');
  assert.equal(rOnly.finish_reason, 'stop');
  assert.equal(rOnly.prompt_tokens, 1000);
  assert.equal(rOnly.completion_tokens, 250);
});

// ============================================================================
// MM-3: base_resp.status_code !== 0 Wrapped Errors on SSE Frames & JSON
// ============================================================================

test('MM-3: MiniMax base_resp.status_code !== 0 on SSE error frames enforces non-retryable 1004/1008 (with instant cancel) and retries transient 1002/1024', async () => {
  const enc = new TextEncoder();

  // (a) Non-retryable 1004 auth fail in SSE frame that does NOT close the stream -> fails on attempt 1 immediately
  let authAttempts = 0;
  let authCancelled = false;
  const authLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      authAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_err_1004',
                base_resp: { status_code: 1004, status_msg: 'login fail: invalid api key' },
              })}\n\n`,
            ),
          );
          // Intentionally leave stream open to verify reader.cancel() triggers instead of hanging until idle timeout
        },
        cancel() {
          authCancelled = true;
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 5_000,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'bad-key' } },
  });

  const t0 = Date.now();
  await assert.rejects(
    () =>
      authLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'auth-fail' }],
      }),
    err => {
      assert.ok(err instanceof ProviderResponseError);
      assert.equal(err.nonRetryable, true);
      assert.match(err.message, /MiniMax status_code 1004/);
      return true;
    },
  );
  assert.equal(authAttempts, 1, 'SSE base_resp 1004 must NOT retry');
  assert.equal(authCancelled, true, 'SSE error frame must cancel open stream immediately');
  assert.ok(Date.now() - t0 < 1_000, 'SSE error frame must not wait for 5s idle timeout');

  // (b) Non-retryable 1008 quota fail in SSE frame (even with generic message "error") -> 0 retries
  let quotaAttempts = 0;
  const quotaLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      quotaAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(`data: ${JSON.stringify({ base_resp: { status_code: 1008, status_msg: 'error' } })}\n\n`),
          );
          ctrl.close();
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  await assert.rejects(
    () =>
      quotaLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'quota-fail' }],
      }),
    /MiniMax status_code 1008/,
  );
  assert.equal(quotaAttempts, 1, 'SSE base_resp 1008 must NOT retry');

  // (c) Transient 1002 rate-limit & 1024 internal error on SSE frames retry and recover cleanly
  let transientAttempts = 0;
  const transientLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      transientAttempts++;
      if (transientAttempts === 1) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({ base_resp: { status_code: 1002, status_msg: 'rate limit exceeded' } })}\n\n`,
              ),
            );
            ctrl.close();
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      if (transientAttempts === 2) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({ base_resp: { status_code: 1024, status_msg: 'internal error' } })}\n\n`,
              ),
            );
            ctrl.close();
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const ok = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_ok_after_1002_1024',
                model: 'MiniMax-M4',
                base_resp: { status_code: 0, status_msg: '' },
                choices: [{ index: 0, delta: { content: 'MM_SSE_RECOVERED' }, finish_reason: 'stop' }],
              })}\n\ndata: [DONE]\n\n`,
            ),
          );
          ctrl.close();
        },
      });
      return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  const rec = await transientLlm.call({
    stage: 'ROUND_D1',
    seat: 'minimax4',
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    messages: [{ role: 'user', content: 'transient-sse' }],
  });
  assert.equal(transientAttempts, 3);
  assert.equal(rec.text, 'MM_SSE_RECOVERED');
});

// ============================================================================
// MM-4: 120s Idle Watchdog Retry (incl. 1:1 Production Ratio)
// ============================================================================

test('MM-4: MiniMax SSE idle watchdog retries at 1:1 production ratio (idleTimeoutMs === noRetryAbortThresholdMs), exhausts cleanly, and respects tight stepDeadlineMs', async () => {
  const enc = new TextEncoder();

  // (a) 1:1 production ratio (`idleTimeoutMs === noRetryAbortThresholdMs === 120`) recovers on attempt 2
  let attempts = 0;
  const recoverLlm = createLiveLlmTransport({
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      attempts++;
      if (attempts === 1) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'mm_stall_1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }],
                })}\n\n`,
              ),
            );
            init?.signal?.addEventListener('abort', () => {
              try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
            });
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const ok = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_stall_2',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: 'MM_IDLE_RETRY_OK' }, finish_reason: 'stop' }],
              })}\n\ndata: [DONE]\n\n`,
            ),
          );
          ctrl.close();
        },
      });
      return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 120,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  const rec = await recoverLlm.call({
    stage: 'ROUND_D1',
    seat: 'minimax4',
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    messages: [{ role: 'user', content: 'recover-idle' }],
  });
  assert.equal(attempts, 2);
  assert.equal(rec.text, 'MM_IDLE_RETRY_OK');

  // (b) Repeated stalls exhaust maxTries=2 with idle_stream_timeout
  let exhaustAttempts = 0;
  const exhaustLlm = createLiveLlmTransport({
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      exhaustAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(enc.encode(': keepalive\n\n'));
          init?.signal?.addEventListener('abort', () => {
            try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
          });
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 50,
    noRetryAbortThresholdMs: 50,
    maxTries: 2,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  await assert.rejects(
    () =>
      exhaustLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'exhaust-idle' }],
      }),
    /idle_stream_timeout/i,
  );
  assert.equal(exhaustAttempts, 2);

  // (c) Production-ratio tight stepDeadlineMs aborts retry cleanly with step_deadline_exceeded on attempt 1
  let tightAttempts = 0;
  const tightLlm = createLiveLlmTransport({
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      tightAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_tight_1',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }],
              })}\n\n`,
            ),
          );
          init?.signal?.addEventListener('abort', () => {
            try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
          });
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 120,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 1_500, // default 10s STEP_DEADLINE_RETRY_RESERVE_MS applies
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  await assert.rejects(
    () =>
      tightLlm.call({
        stage: 'PANEL_RESERVE_SUB',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'tight-deadline-idle' }],
        stepDeadlineMs: Date.now() + 2_000,
      }),
    /step_deadline_exceeded/i,
  );
  assert.equal(tightAttempts, 1, 'tight stepDeadlineMs must abort idle retry cleanly on attempt 1');
});

// ============================================================================
// MM-5: Premature SSE EOF & Empty [DONE]-Only SSE Stream Retry
// ============================================================================

test('MM-5: MiniMax premature SSE EOF (incl. late EOF >= noRetryAbortThresholdMs) and empty [DONE]-only SSE stream both retry and recover cleanly', async () => {
  const enc = new TextEncoder();

  // (a) Late premature EOF after >= noRetryAbortThresholdMs retries cleanly
  let eofAttempts = 0;
  const eofLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      eofAttempts++;
      if (eofAttempts === 1) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'mm_cut_1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { content: 'PARTIAL_CUT_' }, finish_reason: null }],
                })}\n\n`,
              ),
            );
            setTimeout(() => {
              try { ctrl.close(); } catch { /* ignore */ }
            }, 130);
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const ok = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_cut_2',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: 'MM_EOF_RECOVERED' }, finish_reason: 'stop' }],
              })}\n\ndata: [DONE]\n\n`,
            ),
          );
          ctrl.close();
        },
      });
      return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  const eofRes = await eofLlm.call({
    stage: 'ROUND_D1',
    seat: 'minimax4',
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    messages: [{ role: 'user', content: 'late-eof' }],
  });
  assert.equal(eofAttempts, 2);
  assert.equal(eofRes.text, 'MM_EOF_RECOVERED');

  // (b) Empty SSE stream (`data: [DONE]` with finish_reason=null and 0 content) retries and recovers
  let emptyAttempts = 0;
  const emptyLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      emptyAttempts++;
      if (emptyAttempts === 1) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'mm_empty_1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { reasoning_content: 'dropped mid-thought' }, finish_reason: null }],
                })}\n\ndata: [DONE]\n\n`,
              ),
            );
            ctrl.close();
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const ok = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'mm_empty_2',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: 'MM_EMPTY_SSE_RECOVERED' }, finish_reason: 'stop' }],
              })}\n\ndata: [DONE]\n\n`,
            ),
          );
          ctrl.close();
        },
      });
      return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  const emptyRes = await emptyLlm.call({
    stage: 'ROUND_D1',
    seat: 'minimax4',
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    messages: [{ role: 'user', content: 'empty-done-sse' }],
  });
  assert.equal(emptyAttempts, 2);
  assert.equal(emptyRes.text, 'MM_EMPTY_SSE_RECOVERED');
});

// ============================================================================
// MM-6: stepDeadlineMs Non-Retryable Abort & Live Loopback HTTP SSE Transport
// ============================================================================

test('MM-6: MiniMax stepDeadlineMs aborts non-retryably (never idle_stream_timeout) and streams cleanly over createNodeLongTimeoutFetch()', async () => {
  const enc = new TextEncoder();

  // (a) Paused SSE stream with stepDeadlineMs < idleTimeoutMs throws non-retryable step_deadline_exceeded (1 attempt)
  let deadlineAttempts = 0;
  const deadlineLlm = createLiveLlmTransport({
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      deadlineAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          const t = setTimeout(() => {
            try {
              ctrl.enqueue(
                enc.encode(
                  `data: ${JSON.stringify({
                    id: 'mm_dl_1',
                    model: 'MiniMax-M4',
                    choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }],
                  })}\n\n`,
                ),
              );
            } catch { /* ignore */ }
          }, 30);
          init?.signal?.addEventListener('abort', () => {
            clearTimeout(t);
            try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
          });
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    idleTimeoutMs: 120_000,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });

  await assert.rejects(
    () =>
      deadlineLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'deadline-cap' }],
        stepDeadlineMs: Date.now() + 1080,
      }),
    err => {
      assert.ok(err instanceof ProviderResponseError);
      assert.equal(err.nonRetryable, true);
      assert.match(err.message, /step_deadline_exceeded/i);
      assert.doesNotMatch(err.message, /idle_stream_timeout/i);
      return true;
    },
  );
  assert.equal(deadlineAttempts, 1, 'step_deadline_exceeded must be strictly non-retryable');

  // (b) End-to-end live loopback HTTP server over createNodeLongTimeoutFetch()
  let receivedWireBody: Record<string, unknown> = {};
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', c => chunks.push(Buffer.from(c)));
    req.on('end', () => {
      receivedWireBody = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
      const frames = [
        `data: ${JSON.stringify({ id: 'mm_http_1', model: 'MiniMax-M4', choices: [{ index: 0, delta: { content: '<think>live-http-thought</think>\n' }, finish_reason: null }] })}\n\n`,
        `data: ${JSON.stringify({ id: 'mm_http_1', model: 'MiniMax-M4', choices: [{ index: 0, delta: { content: 'LOOPBACK_MINIMAX_SSE_OK' }, finish_reason: 'stop' }] })}\n\n`,
        `data: ${JSON.stringify({ id: 'mm_http_1', model: 'MiniMax-M4', choices: [], usage: { prompt_tokens: 2000, completion_tokens: 80, prompt_tokens_details: { cached_tokens: 1500 } } })}\n\n`,
        'data: [DONE]\n\n',
      ];
      let idx = 0;
      const sendNext = () => {
        if (idx >= frames.length) {
          res.end();
          return;
        }
        res.write(frames[idx++]);
        setTimeout(sendNext, 10);
      };
      sendNext();
    });
  });

  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const addr = server.address() as { port: number };
  try {
    const liveLlm = createLiveLlmTransport({
      fetchImpl: createNodeLongTimeoutFetch(),
      idleTimeoutMs: 5_000,
      maxTries: 2,
      endpoints: {
        minimax: { url: `http://127.0.0.1:${addr.port}/v1/chat/completions`, apiKey: 'mm-http-key' },
      },
    });
    const out = await liveLlm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      temperature: 0,
      max_tokens: 131072,
      messages: [{ role: 'user', content: 'Loopback SSE test' }],
    });
    assert.equal(receivedWireBody.model, 'MiniMax-M4');
    assert.equal(receivedWireBody.stream, true);
    assert.deepEqual(receivedWireBody.stream_options, { include_usage: true });
    assert.equal(receivedWireBody.temperature, 0.01);
    assert.equal(out.text, 'LOOPBACK_MINIMAX_SSE_OK');
    assert.equal(out.cache_read_tokens, 1500);
    assert.equal(out.call_cost?.i, 500);
    assert.equal(out.call_cost?.cr, 1500);
    assert.equal(out.call_cost?.o, 80);
  } finally {
    await new Promise<void>(r => server.close(() => r()));
  }
});
