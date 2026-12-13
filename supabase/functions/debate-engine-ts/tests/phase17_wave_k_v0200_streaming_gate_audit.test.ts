/**
 * Phase 17 -- Wave K (`debate-engine-ts v0.20.0`) Unified Verification Suite
 *
 * Covers ALL 13 Wave K items (`WK-0..WK-13`):
 * - WK-0:  SERVICE_VERSION = '0.20.0', /api/debate/health, 44/44 Vercel mirror byte-identical,
 *          Plain Challenger csys locked (8866 chars / 583d67a691dd35e7), Wave I operator anchors
 *          intact, 0 CR, 0 em/en dashes, 0 forbidden 04.0 keys, 0 node:* imports in runtime.
 * - WK-1:  OpenAI-compatible SSE streaming + 120s idle-chunk watchdog for `qwen` & `zai`
 *          (reasoning heartbeat without visible leak, final usage/call_costs parity, TTFT/chunk log,
 *          idle_stream_timeout fail-fast, stepDeadlineMs hard cap, JSON fallback, 04.0 compliance).
 * - WK-2:  `vercel_adapter.ts` global TCP keepalive (`sock.setKeepAlive(true, 30_000)`) and live
 *          incremental SSE ReadableStream passthrough (raw + gzip + AbortSignal teardown).
 * - WK-3:  `PANEL_PRIMARY_CALL_TIMEOUT_MS = 660_000` (11m, capped by 720s `stepDeadlineMs`) for
 *          already-postured primary judges in `PANEL_JUDGING` and `PANEL_RESERVE_SUB` (`v0.27.4` / `WALL-15269`),
 *          while inline lazy-posture `PANEL_JUDGING` stays at `540_000` (9m).
 * - WK-4:  Optional `ANTHROPIC_WORKSPACE_ID` -> `anthropic-workspace-id` header in
 *          `createLiveTransportsFromEnv` (100% no-op when unset).
 * - WK-5:  Restore Grok 4.7 `/v1/chat/completions` + deterministic UUID `x-grok-conv-id` + shared
 *          4msg prefix + cached_tokens billing parity + 04.0 compliance.
 * - WK-6:  `BUG-TS8-GATE-PIPE`: strict double-pipe `||` trailing separator in `GATE_PIPE_RE` and
 *          `parseSckReplyMap` preserving multi-layer `GROUND: [L1] ... | [L2] ... | [L3] ...`.
 * - WK-7:  Claude `WALL-14925 P2` / `BUG-TS8-ESCK-ONEWAY`: symmetric `E-SCK` / `E-GCA` cures
 *          supporting BOTH `CHANGE TO: CONCEDED LINKS` AND `CHANGE TO: STANDING` with post-apply check.
 * - WK-8:  Claude `WALL-14925 P1`: bounded 1-retry `matt12425_joined_missing` resend on Oracle D2/D3/D4
 *          ONLY (not D1, not Challenger, 0 dsys edits) + 8-round R7+R8 replay + synthetic controls.
 * - WK-9:  Claude `WALL-14925 P3` & `BUG-TS8-PKGRCD-COSMETIC`: deduplicate double `SPARED (pkgRCD)`
 *          and idempotently mark contradicted `CHAIN MARK` / `KEYSTONE` / `CLAIM` / `RESULT` tails.
 * - WK-10: `BUG-TS6-5`: 1-level nested-paren Strong's gloss stripping (`(Psalm 4:6 (אֲבַד))` in H5375).
 * - WK-11: `BUG-TS7-L2BIND`: Run 8 7/7 FP tags (`DR2`, `CR1 G5547`, `CR4 G2309`) + F1 1,902-swap guard.
 * - WK-12: `BUG-TS8-QUOTE-PARITY`: straight-quote parity eliminates `CR2 L125` `GLOSS ADDED` FP and
 *          `synthesis.txt L27` KJV mismatch FP while keeping true-positive controls alive.
 * - WK-13: `BUG-TS8-SA-RANGE` (range-aware `S-A` for `Matthew 1:16-25`) & Claude `WALL-14925 B1`
 *          (quoted round-line lookup in `extractSynthesisGiveGroundClaims` for `E-SYN` / `S-E`).
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  evaluateSck624Reply,
  gateEvaluateReply,
  gateRead,
  scanSck624SelfCheck,
} from '../core/gate.ts';
import {
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import {
  auditCloseNewVerses,
  auditL2QuotedGlosses,
  checkMatt12425JoinedSentence,
  evaluateDebaterResendGate,
  extractScopedVerseKeys,
  stripStrongGlossParenRefs,
} from '../core/round_audit.ts';
import { buildJudgeContradictionRequests } from '../core/qr_and_contradiction.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  PANEL_CALL_TIMEOUT_MS,
  PANEL_PRIMARY_CALL_TIMEOUT_MS,
  stageAltAccept,
  stagePanelJudging,
  stagePanelReserveSub,
} from '../orchestrator/stages_panel.ts';
import {
  auditSynthesisChecksSK,
  extractStrongsFromTexts,
  extractSynthesisGiveGroundClaims,
  extractVerseRefsFromTexts,
  extractVersesForStrongTag,
  isBookMatchingTagTestament,
  scanAndVerifyCitations,
  stageSingleRound,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import {
  buildDebateRowTokensPayload,
  createLiveLlmTransport,
  createLiveTransportsFromEnv,
  DEFAULT_PROVIDER_URLS,
  DEFAULT_SSE_IDLE_TIMEOUT_MS,
  resolveEndpointUrl,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  ORACLE_DEFENDER_OPERATOR_ANCHOR,
} from '../prompts/intake_prompts.ts';
import {
  buildJudgeEnforcerMessages,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
} from '../prompts/panel_prompts.ts';
import {
  sanitizeProviderRequest,
  toDeterministicGrokUuid,
} from '../schemas/provider_adapter.ts';
import { createNodeLongTimeoutFetch } from '../../../../vercel-dashboard/lib/vercel_adapter.ts';

const ENGINE_ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '../../..');
const VERCEL_ENGINE_DIR = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const VERCEL_ADAPTER_PATH = path.join(REPO_ROOT, 'vercel-dashboard', 'lib', 'vercel_adapter.ts');
const RUN7_FIXTURE_DIR = path.join(ENGINE_ROOT, 'tests', 'fixtures', 'run_ts7');
const RUN8_INPUT_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts8');
const RUN7_INPUT_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts7');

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
// WK-0: Version 0.20.0, Mirror Parity, Prompt Locks, and Hygiene
// ============================================================================

test('WK-0: SERVICE_VERSION >= 0.20.0, /api/debate/health matches, 44/44 mirror byte-identical, plain csys & operator anchors locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.[2-9]\d\.\d+$/);
  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-k-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  // Plain Challenger csys locked (8866 chars / 583d67a691dd35e7) + both Wave I anchors untouched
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

  // Zero CR / em / en dashes across all Wave K edited files
  const waveKFiles = [
    path.join(ENGINE_ROOT, 'core/contracts.ts'),
    path.join(ENGINE_ROOT, 'core/gate.ts'),
    path.join(ENGINE_ROOT, 'core/panel_pipeline.ts'),
    path.join(ENGINE_ROOT, 'core/round_audit.ts'),
    path.join(ENGINE_ROOT, 'orchestrator/types.ts'),
    path.join(ENGINE_ROOT, 'orchestrator/transports.ts'),
    path.join(ENGINE_ROOT, 'orchestrator/stages_panel.ts'),
    path.join(ENGINE_ROOT, 'orchestrator/stages_rounds.ts'),
    path.join(ENGINE_ROOT, 'schemas/provider_adapter.ts'),
    VERCEL_ADAPTER_PATH,
    path.join(ENGINE_ROOT, 'tests/phase17_wave_k_v0200_streaming_gate_audit.test.ts'),
  ];
  for (const fp of waveKFiles) {
    const txt = fs.readFileSync(fp, 'utf8');
    assert.equal(txt.includes('\r'), false, `CR found in ${path.basename(fp)}`);
    assert.equal(txt.includes('\u2014'), false, `em dash found in ${path.basename(fp)}`);
    assert.equal(txt.includes('\u2013'), false, `en dash found in ${path.basename(fp)}`);
  }
});

// ============================================================================
// WK-1: OpenAI-Compatible SSE Streaming + 120s Idle-Chunk Watchdog (qwen/zai)
// ============================================================================

test('WK-1: qwen & zai stream SSE with reasoning heartbeats, full usage/call_costs parity, idle_stream_timeout abort, and 04.0 compliance', async () => {
  assert.equal(DEFAULT_SSE_IDLE_TIMEOUT_MS, 120_000);

  const enc = new TextEncoder();
  const seenBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
  const logs: string[] = [];
  const warns: string[] = [];
  const origLog = console.log;
  const origWarn = console.warn;
  console.log = (...a: unknown[]) => logs.push(a.map(String).join(' '));
  console.warn = (...a: unknown[]) => warns.push(a.map(String).join(' '));

  try {
    // (a) Multi-chunk SSE on qwen with reasoning_content heartbeats (must NOT leak to visible text) + final usage chunk
    const mockSseFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      seenBodies.push({ url, body });

      if (url.includes('json-fallback')) {
        return new Response(
          JSON.stringify({
            id: 'chatcmpl_json_fallback',
            model: 'glm-5.4',
            choices: [{ index: 0, message: { role: 'assistant', content: 'JSON_FALLBACK_OK' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 100, completion_tokens: 20 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      const chunks = [
        ': keepalive comment\n\n',
        `data: ${JSON.stringify({ id: 'chatcmpl_qwen_sse', model: 'qwen4-max', created: 1796700001, choices: [{ index: 0, delta: { reasoning_content: 'SECRET_THOUGHT_1 ' }, finish_reason: null }] })}\n\n`,
        `data: ${JSON.stringify({ id: 'chatcmpl_qwen_sse', model: 'qwen4-max', choices: [{ index: 0, delta: { reasoning: 'SECRET_THOUGHT_2 ' }, finish_reason: null }] })}\n\n`,
        `data: ${JSON.stringify({ id: 'chatcmpl_qwen_sse', model: 'qwen4-max', choices: [{ index: 0, delta: { content: 'RESULT: DEFENDER ' }, finish_reason: null }] })}\n\n`,
        `data: ${JSON.stringify({ id: 'chatcmpl_qwen_sse', model: 'qwen4-max', choices: [{ index: 0, delta: { content: 'WINS' }, finish_reason: 'stop' }] })}\n\n`,
        `data: ${JSON.stringify({
          id: 'chatcmpl_qwen_sse',
          model: 'qwen4-max',
          choices: [],
          usage: {
            prompt_tokens: 50000,
            completion_tokens: 12000,
            prompt_tokens_details: { cached_tokens: 40000 },
            completion_tokens_details: { reasoning_tokens: 9500 },
          },
        })}\n\n`,
        'data: [DONE]\n\n',
      ];
      const stream = new ReadableStream<Uint8Array>({
        async start(ctrl) {
          for (const ch of chunks) {
            await new Promise(r => setTimeout(r, 8));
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
      fetchImpl: mockSseFetch,
      idleTimeoutMs: 60,
      maxTries: 2,
      waitBetweenTriesMs: 5,
      endpoints: {
        qwen: { url: DEFAULT_PROVIDER_URLS.qwen, apiKey: 'qwen-key' },
        zai: { url: 'https://mock.zai.local/json-fallback', apiKey: 'zai-key' },
      },
    });

    const qRes = await llm.call({
      stage: 'PANEL_JUDGING',
      seat: 'qwen4max',
      fam: 'qwen',
      model: 'qwen4-max',
      messages: [{ role: 'user', content: 'Judge this debate.' }],
      max_tokens: 16000,
    });

    assert.equal(seenBodies[0].body.stream, true);
    assert.deepEqual(seenBodies[0].body.stream_options, { include_usage: true });
    assert.equal('reasoning' in seenBodies[0].body, false);
    assert.equal('effort' in seenBodies[0].body, false);
    assert.equal('thinking' in seenBodies[0].body, false);
    assert.equal(qRes.text, 'RESULT: DEFENDER WINS');
    assert.equal(qRes.text.includes('SECRET_THOUGHT'), false);
    assert.equal(qRes.finish_reason, 'stop');
    assert.equal(qRes.prompt_tokens, 50000);
    assert.equal(qRes.completion_tokens, 12000);
    assert.equal(qRes.cache_read_tokens, 40000);
    assert.equal(qRes.thoughts_tokens, 9500);
    assert.equal(qRes.call_cost?.i, 10000);
    assert.equal(qRes.call_cost?.cr, 40000);
    assert.equal(qRes.call_cost?.o, 12000);
    assert.equal(qRes.call_cost?.reasoning_tokens, 9500);
    assert.equal(qRes.call_cost?.response_id, 'chatcmpl_qwen_sse');
    const tokPayload = buildDebateRowTokensPayload('ODV1-wk1', [qRes.call_cost!]);
    assert.equal(tokPayload.p_input, 10000);
    assert.equal(tokPayload.p_cache_read, 40000);
    assert.equal(tokPayload.p_output, 12000);
    assert.ok(logs.some(l => l.includes('provider_stream_done') && l.includes('reasoning_chunks=2') && l.includes('ttft_ms=')));

    // (b) JSON fallback works cleanly for zai when server returns application/json
    const zRes = await llm.call({
      stage: 'PANEL_RESERVE_SUB',
      seat: 'glm54',
      fam: 'zai',
      model: 'glm-5.4',
      messages: [{ role: 'user', content: 'hi' }],
    });
    assert.equal(seenBodies[1].body.stream, true);
    assert.deepEqual(seenBodies[1].body.stream_options, { include_usage: true });
    assert.equal(zRes.text, 'JSON_FALLBACK_OK');

    // (c) Wave K v3 (`WALL-14956 F3`): Idle-chunk watchdog is RETRYABLE when headroom remains
    //     (retries and recovers cleanly), rejects on exhaustion, and aborts cleanly with
    //     step_deadline_exceeded when stepDeadlineMs leaves insufficient retry headroom.
    let idleRecoverAttempts = 0;
    const idleThenOkFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      idleRecoverAttempts++;
      if (idleRecoverAttempts === 1) {
        const stream = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'stall_1', choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }] })}\n\n`));
            init?.signal?.addEventListener('abort', () => {
              try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
            });
          },
        });
        return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const okStream = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'ok_2', choices: [{ index: 0, delta: { content: 'RECOVERED_AFTER_IDLE' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`));
          ctrl.close();
        },
      });
      return new Response(okStream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;

    const idleRecoverLlm = createLiveLlmTransport({
      fetchImpl: idleThenOkFetch,
      idleTimeoutMs: 45,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    const recRes = await idleRecoverLlm.call({
      stage: 'ROUND_D1',
      seat: 'glm54',
      fam: 'zai',
      model: 'glm-5.4',
      messages: [{ role: 'user', content: 'recover-from-idle' }],
    });
    assert.equal(idleRecoverAttempts, 2, 'idle_stream_timeout must retry cleanly when headroom remains');
    assert.equal(recRes.text, 'RECOVERED_AFTER_IDLE');
    assert.ok(warns.some(w => w.includes('provider_stream_idle_abort') && w.includes('reasoning_chunks=1')));

    // Exhausted retries still throw idle_stream_timeout
    let alwaysIdleAttempts = 0;
    const alwaysIdleFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      alwaysIdleAttempts++;
      const stream = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'stall_x', choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }] })}\n\n`));
          init?.signal?.addEventListener('abort', () => {
            try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
          });
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;

    const alwaysIdleLlm = createLiveLlmTransport({
      fetchImpl: alwaysIdleFetch,
      idleTimeoutMs: 40,
      maxTries: 2,
      waitBetweenTriesMs: 5,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    await assert.rejects(
      () =>
        alwaysIdleLlm.call({
          stage: 'ROUND_D2',
          seat: 'glm54',
          fam: 'zai',
          model: 'glm-5.4',
          messages: [{ role: 'user', content: 'stall-exhaust' }],
        }),
      /idle_stream_timeout/i,
    );
    assert.equal(alwaysIdleAttempts, 2, 'must exhaust maxTries=2 on repeated idle_stream_timeout');

    // Tight stepDeadlineMs aborts retry cleanly with step_deadline_exceeded instead of overshooting
    let tightIdleAttempts = 0;
    const tightIdleFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      tightIdleAttempts++;
      const stream = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'stall_t', choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }] })}\n\n`));
          init?.signal?.addEventListener('abort', () => {
            try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
          });
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;
    const tightIdleLlm = createLiveLlmTransport({
      fetchImpl: tightIdleFetch,
      idleTimeoutMs: 60,
      maxTries: 3,
      waitBetweenTriesMs: 1_500, // default 10s STEP_DEADLINE_RETRY_RESERVE_MS applies
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    await assert.rejects(
      () =>
        tightIdleLlm.call({
          stage: 'PANEL_RESERVE_SUB',
          seat: 'glm54',
          fam: 'zai',
          model: 'glm-5.4',
          messages: [{ role: 'user', content: 'tight-deadline-idle' }],
          stepDeadlineMs: Date.now() + 2_000, // > 1000ms min attempt, < 10s retry reserve -> aborts retry cleanly!
        }),
      /step_deadline_exceeded/i,
    );
    assert.equal(tightIdleAttempts, 1, 'tight stepDeadlineMs must abort idle retry cleanly without overshooting');

    // (c2) Wave K v3 (`WALL-14956 F2`): Premature SSE EOF without [DONE] AND without finish_reason
    //      throws a retryable error and recovers cleanly on retry (never returning truncated stop).
    let eofAttempts = 0;
    const prematureEofFetch = (async () => {
      eofAttempts++;
      if (eofAttempts === 1) {
        const cutStream = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'cut_1', choices: [{ index: 0, delta: { content: 'PARTIAL_CUT_' }, finish_reason: null }] })}\n\n`));
            ctrl.close(); // Premature EOF: NO [DONE], NO finish_reason
          },
        });
        return new Response(cutStream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const cleanStream = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'cut_2', choices: [{ index: 0, delta: { content: 'FULL_RETRY_OK' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`));
          ctrl.close();
        },
      });
      return new Response(cleanStream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;

    const eofLlm = createLiveLlmTransport({
      fetchImpl: prematureEofFetch,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { qwen: { url: DEFAULT_PROVIDER_URLS.qwen, apiKey: 'q-key' } },
    });
    const eofRes = await eofLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 'qwen4max',
      fam: 'qwen',
      model: 'qwen4-max',
      messages: [{ role: 'user', content: 'premature-eof' }],
    });
    assert.equal(eofAttempts, 2, 'premature SSE EOF without [DONE] or finish_reason must trigger retry');
    assert.equal(eofRes.text, 'FULL_RETRY_OK');

    // Stream with non-null finish_reason (without trailing [DONE]) still succeeds on attempt 1
    let noDoneCount = 0;
    const finishOnlyLlm = createLiveLlmTransport({
      fetchImpl: (async () => {
        noDoneCount++;
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'fin_only', choices: [{ index: 0, delta: { content: 'FINISH_ONLY_OK' }, finish_reason: 'stop' }] })}\n\n`));
            ctrl.close();
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      maxTries: 2,
      waitBetweenTriesMs: 5,
      endpoints: { qwen: { url: DEFAULT_PROVIDER_URLS.qwen, apiKey: 'q-key' } },
    });
    const finOnlyRes = await finishOnlyLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 'qwen4max',
      fam: 'qwen',
      model: 'qwen4-max',
      messages: [{ role: 'user', content: 'finish-only' }],
    });
    assert.equal(noDoneCount, 1);
    assert.equal(finOnlyRes.text, 'FINISH_ONLY_OK');

    // (c3) Wave K v4 (`DEF-WK3-1`): exact 1:1 production ratio (`idleTimeoutMs === noRetryAbortThresholdMs`)
    //      for BOTH `F3` (idle_stream_timeout) and late `F2` (premature SSE EOF after >= noRetryAbortThresholdMs)
    //      must retry cleanly on attempt 2 (never short-circuited by `noRetryAbortThresholdMs`).
    let prodRatioIdleAttempts = 0;
    const prodRatioIdleLlm = createLiveLlmTransport({
      fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
        prodRatioIdleAttempts++;
        if (prodRatioIdleAttempts === 1) {
          const s = new ReadableStream<Uint8Array>({
            start(ctrl) {
              ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'pr_idle_1', choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }] })}\n\n`));
              init?.signal?.addEventListener('abort', () => {
                try { ctrl.error(new Error('Aborted')); } catch { /* ignore */ }
              });
            },
          });
          return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }
        const ok = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'pr_idle_2', choices: [{ index: 0, delta: { content: 'PROD_RATIO_IDLE_RECOVERED' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`));
            ctrl.close();
          },
        });
        return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      idleTimeoutMs: 120,
      noRetryAbortThresholdMs: 120,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    const prodIdleRes = await prodRatioIdleLlm.call({
      stage: 'ROUND_D1',
      seat: 'glm54',
      fam: 'zai',
      model: 'glm-5.4',
      messages: [{ role: 'user', content: 'prod-ratio-idle' }],
    });
    assert.equal(prodRatioIdleAttempts, 2, 'DEF-WK3-1: F3 must retry at 1:1 production ratio idleTimeoutMs === noRetryAbortThresholdMs');
    assert.equal(prodIdleRes.text, 'PROD_RATIO_IDLE_RECOVERED');

    let lateEofAttempts = 0;
    const lateEofLlm = createLiveLlmTransport({
      fetchImpl: (async () => {
        lateEofAttempts++;
        if (lateEofAttempts === 1) {
          const s = new ReadableStream<Uint8Array>({
            start(ctrl) {
              ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'late_eof_1', choices: [{ index: 0, delta: { content: 'PARTIAL_' }, finish_reason: null }] })}\n\n`));
              setTimeout(() => {
                try { ctrl.close(); } catch { /* ignore */ }
              }, 135);
            },
          });
          return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }
        const ok = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'late_eof_2', choices: [{ index: 0, delta: { content: 'LATE_EOF_RECOVERED' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`));
            ctrl.close();
          },
        });
        return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      idleTimeoutMs: 500,
      noRetryAbortThresholdMs: 120,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { qwen: { url: DEFAULT_PROVIDER_URLS.qwen, apiKey: 'q-key' } },
    });
    const lateEofRes = await lateEofLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 'qwen4max',
      fam: 'qwen',
      model: 'qwen4-max',
      messages: [{ role: 'user', content: 'late-eof-retry' }],
      stepDeadlineMs: Date.now() + 20_000,
    });
    assert.equal(lateEofAttempts, 2, 'DEF-WK3-1: late F2 premature EOF after >= noRetryAbortThresholdMs must retry when stepDeadlineMs has headroom');
    assert.equal(lateEofRes.text, 'LATE_EOF_RECOVERED');

    // Production-ratio tight stepDeadlineMs: idleTimeoutMs === noRetryAbortThresholdMs (120ms) with
    // insufficient retry reserve must abort cleanly with step_deadline_exceeded on attempt 1.
    let prodTightAttempts = 0;
    const prodTightLlm = createLiveLlmTransport({
      fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
        prodTightAttempts++;
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'pr_tight', choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }] })}\n\n`));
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
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    await assert.rejects(
      () =>
        prodTightLlm.call({
          stage: 'PANEL_RESERVE_SUB',
          seat: 'glm54',
          fam: 'zai',
          model: 'glm-5.4',
          messages: [{ role: 'user', content: 'prod-ratio-tight-deadline' }],
          stepDeadlineMs: Date.now() + 2_000,
        }),
      /step_deadline_exceeded/i,
    );
    assert.equal(prodTightAttempts, 1, 'DEF-WK3-1: production-ratio tight stepDeadlineMs must abort with step_deadline_exceeded on attempt 1');

    // (d) stepDeadlineMs hard cap terminates trickling SSE stream cleanly with step_deadline_exceeded
    const slowTrickleFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const stream = new ReadableStream<Uint8Array>({
        start(ctrl) {
          const iv = setInterval(() => {
            try {
              ctrl.enqueue(enc.encode(': keepalive\n\n'));
            } catch {
              clearInterval(iv);
            }
          }, 15);
          init?.signal?.addEventListener('abort', () => {
            clearInterval(iv);
            try {
              ctrl.error(new Error('Aborted'));
            } catch {
              // ignore
            }
          });
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;
    const deadlineLlm = createLiveLlmTransport({
      fetchImpl: slowTrickleFetch,
      idleTimeoutMs: 5_000,
      maxTries: 1,
      endpoints: { qwen: { url: DEFAULT_PROVIDER_URLS.qwen, apiKey: 'q-key' } },
    });
    await assert.rejects(
      () =>
        deadlineLlm.call({
          stage: 'PANEL_JUDGING',
          seat: 'qwen4max',
          fam: 'qwen',
          model: 'qwen4-max',
          messages: [{ role: 'user', content: 'trickle' }],
          stepDeadlineMs: Date.now() + 1150,
        }),
      err => {
        const msg = err instanceof Error ? err.message : String(err);
        assert.match(msg, /step_deadline_exceeded/i);
        assert.doesNotMatch(msg, /idle_stream_timeout/i);
        return true;
      },
    );

    // (e) DEF-WK-1 regression: paused SSE stream with stepDeadlineMs < idleTimeoutMs ALWAYS throws
    //     step_deadline_exceeded (NEVER idle_stream_timeout) and keeps stageAltAccept yielding cleanly
    //     without disqualifying the alternate seat into alt_tried (Wave J v3 WALL-14908 F2).
    const makePausedSseFetch = () =>
      (async (_input: RequestInfo | URL, init?: RequestInit) => {
        const stream = new ReadableStream<Uint8Array>({
          start(ctrl) {
            const firstChunkTimer = setTimeout(() => {
              try {
                ctrl.enqueue(
                  enc.encode(
                    `data: ${JSON.stringify({ id: 'wk1_def1', choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }] })}\n\n`,
                  ),
                );
              } catch {
                // ignore
              }
            }, 35);
            init?.signal?.addEventListener('abort', () => {
              clearTimeout(firstChunkTimer);
              try {
                ctrl.error(new Error('Aborted'));
              } catch {
                // ignore
              }
            });
          },
        });
        return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch;

    const pausedDeadlineLlm = createLiveLlmTransport({
      fetchImpl: makePausedSseFetch(),
      idleTimeoutMs: 120_000,
      maxTries: 1,
      endpoints: { qwen: { url: DEFAULT_PROVIDER_URLS.qwen, apiKey: 'q-key' } },
    });

    const warnsBeforeDefWk1 = warns.length;
    for (let trial = 0; trial < 3; trial++) {
      await assert.rejects(
        () =>
          pausedDeadlineLlm.call({
            stage: 'ACCEPT_POSTURE_ALT',
            seat: 'qwen4max',
            fam: 'qwen',
            model: 'qwen4-max',
            messages: [{ role: 'user', content: `paused-deadline-trial-${trial}` }],
            stepDeadlineMs: Date.now() + 1080,
          }),
        err => {
          const msg = err instanceof Error ? err.message : String(err);
          assert.match(msg, /step_deadline_exceeded/i, `trial ${trial} must throw step_deadline_exceeded, got: ${msg}`);
          assert.doesNotMatch(msg, /idle_stream_timeout/i, `trial ${trial} must NEVER throw idle_stream_timeout, got: ${msg}`);
          return true;
        },
      );
    }
    const defWk1Warns = warns.slice(warnsBeforeDefWk1);
    assert.ok(
      !defWk1Warns.some(w => w.includes('provider_stream_idle_abort')),
      `stepDeadlineMs expiry must never log provider_stream_idle_abort, got: ${defWk1Warns.join(' | ')}`,
    );

    // End-to-end stageAltAccept check: paused SSE hitting stepDeadlineMs yields cleanly without disqualifying qwen4max
    const altCpBase = createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
      run_token: 'ODV1-wk1-def1',
      flags: { lazy_accept: true },
    });
    const altCp: DebateCheckpoint = {
      ...altCpBase,
      stage_cursor: 'ALT_ACCEPT',
      seats: {
        defender: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 16000 },
        challenger: { seat: 'spark', fam: 'meta', api_model: 'muse-spark', active: true, max_tokens: 16000 },
        judges: [
          { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', active: true, max_tokens: 32000 },
          { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', active: true, max_tokens: 32000 },
          { seat: 'neon', fam: 'gemini', api_model: 'gemini-4-neon', active: true, max_tokens: 32000 },
        ],
        reserve: null,
        alternates: [
          { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', active: true, max_tokens: 32000 },
        ],
        enforcer: null,
        enforcer2: null,
        single_judge: null,
      },
      panel_judgments: [
        {
          seat: 'sol', api_model: 'gpt-6.1-sol', fam: 'openai', role: 'panel', raw_text: 'HELD',
          framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED',
          conceded_links: 0, challenger_conceded_links: 2, drv_items: [], drv_uncured: 0,
          cure_skipped_trial_only: false, cure_llm_called: false, fum_called: false, removed: false,
        },
        {
          seat: 'chatgpt', api_model: 'gpt-6.1-terra', fam: 'openai', role: 'panel', raw_text: 'HELD',
          framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED',
          conceded_links: 0, challenger_conceded_links: 2, drv_items: [], drv_uncured: 0,
          cure_skipped_trial_only: false, cure_llm_called: false, fum_called: false, removed: false,
        },
        {
          seat: 'neon', api_model: 'gemini-4-neon', fam: 'gemini', role: 'panel', raw_text: 'REMOVED',
          framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED',
          conceded_links: 0, challenger_conceded_links: 2, drv_items: [], drv_uncured: 1,
          cure_skipped_trial_only: false, cure_llm_called: false, fum_called: false, removed: true,
        },
      ],
      posture_accepted: { sol: true, chatgpt: true, neon: true },
      posture_exchanges: {},
    };
    const altTr: OrchestratorTransports = {
      db: {} as unknown as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          return pausedDeadlineLlm.call({
            ...req,
            stepDeadlineMs: Date.now() + 1080,
          });
        },
      },
    };
    const altAfter = await stageAltAccept(altCp, altTr, 1);
    assert.equal(altAfter.stage_cursor, 'ALT_ACCEPT', 'stageAltAccept must yield cleanly back to ALT_ACCEPT on SSE step_deadline_exceeded');
    assert.equal(altAfter.posture_accepted?.qwen4max, undefined, 'qwen4max must NOT be marked posture_accepted=false on step deadline');
    assert.equal((altAfter.enforcer_state?.alt_tried || []).length, 0, 'qwen4max must NOT be permanently disqualified into alt_tried');
  } finally {
    console.log = origLog;
    console.warn = origWarn;
  }
});

// ============================================================================
// WK-2: vercel_adapter.ts Global TCP Keepalive & Live SSE Streaming
// ============================================================================

test('WK-2: vercel_adapter.ts sets 30s TCP keepalive and streams text/event-stream incrementally without buffering', async () => {
  const adapterSrc = fs.readFileSync(VERCEL_ADAPTER_PATH, 'utf8');
  assert.ok(adapterSrc.includes('sock.setKeepAlive(true, 30_000)'), 'must enable 30s TCP keepalive on all outbound sockets');

  let allowSecondChunk!: () => void;
  const secondChunkGate = new Promise<void>(r => {
    allowSecondChunk = r;
  });

  const server = http.createServer((req, res) => {
    if (req.url === '/sse-live') {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' });
      res.write('data: {"choices":[{"delta":{"content":"FIRST_"}}]}\n\n');
      secondChunkGate.then(() => {
        if (!res.destroyed) {
          res.write('data: {"choices":[{"delta":{"content":"SECOND"},"finish_reason":"stop"}]}\n\n');
          res.write('data: [DONE]\n\n');
          res.end();
        }
      });
      return;
    }
    if (req.url === '/sse-gzip') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'content-encoding': 'gzip' });
      res.end(gzipSync(Buffer.from('data: {"choices":[{"delta":{"content":"GZIP_OK"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write(': alive\n\n');
    // intentionally keep socket open for abort test
  });

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const nodeFetch = createNodeLongTimeoutFetch();

  try {
    // 1. Live SSE resolves BEFORE second chunk is sent (proving zero whole-response buffering!)
    const resp = await nodeFetch(`${baseUrl}/sse-live`, { method: 'POST', body: '{}' });
    assert.equal(resp.status, 200);
    assert.ok(resp.body);
    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    const first = await reader.read();
    assert.equal(first.done, false);
    assert.ok(dec.decode(first.value).includes('FIRST_'), 'first SSE chunk must arrive before res.end()');
    allowSecondChunk();
    let rest = '';
    while (true) {
      const r = await reader.read();
      if (r.done) break;
      rest += dec.decode(r.value, { stream: true });
    }
    assert.ok(rest.includes('SECOND'));

    // 2. Gzipped SSE streams cleanly
    const gzResp = await nodeFetch(`${baseUrl}/sse-gzip`, { method: 'POST', body: '{}' });
    const gzText = await gzResp.text();
    assert.ok(gzText.includes('GZIP_OK'));

    // 3. AbortSignal tears down an open SSE stream cleanly
    const ac = new AbortController();
    const hungResp = await nodeFetch(`${baseUrl}/sse-hang`, { method: 'POST', body: '{}', signal: ac.signal });
    const hReader = hungResp.body!.getReader();
    const firstAlive = await hReader.read();
    assert.ok(dec.decode(firstAlive.value).includes(': alive'));
    setTimeout(() => ac.abort(), 30);
    await assert.rejects(() => hReader.read(), /abort/i);
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

// ============================================================================
// WK-3: Already-Postured Primary Judge 660s Headroom
// ============================================================================

test('WK-3: PANEL_PRIMARY_CALL_TIMEOUT_MS is 660s (bounded by 720s stepDeadlineMs) for already-postured PANEL_JUDGING and PANEL_RESERVE_SUB (v0.27.4 / WALL-15269)', async () => {
  assert.equal(PANEL_PRIMARY_CALL_TIMEOUT_MS, 660_000);
  assert.equal(PANEL_CALL_TIMEOUT_MS, 540_000);

  const recorded: Array<{ stage: string; seat: string; timeout_ms?: number; stepDeadlineMs?: number }> = [];
  const verdictJson = JSON.stringify({
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
  });

  const cp0 = createInitialCheckpoint({
    topic: 'Sample topic',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    run_token: 'ODV1-wk3-headroom',
    flags: { lazy_accept: true },
  });
  const cp: DebateCheckpoint = {
    ...cp0,
    stage_cursor: 'PANEL_JUDGING',
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true },
    seats: {
      defender: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 16000 },
      challenger: { seat: 'spark', fam: 'meta', api_model: 'muse-spark', active: true, max_tokens: 16000 },
      judges: [
        { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', active: true, max_tokens: 16000 },
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', active: true, max_tokens: 16000 },
        { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', active: true, max_tokens: 16000 },
      ],
      reserve: { seat: 'neon', fam: 'gemini', api_model: 'gemini-4-neon', active: true, max_tokens: 16000 },
      alternates: [],
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true, max_tokens: 16000 },
      enforcer2: null,
      single_judge: null,
    },
    panel_prompts: [
      { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', messages: [{ role: 'user', content: 'TRANSCRIPT' }] },
      { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'TRANSCRIPT' }] },
      { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', messages: [{ role: 'user', content: 'TRANSCRIPT' }] },
    ],
  };

  const transports: OrchestratorTransports = {
    db: {} as OrchestratorTransports['db'],
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        recorded.push({ stage: req.stage, seat: req.seat, timeout_ms: req.timeout_ms, stepDeadlineMs: req.stepDeadlineMs });
        if (req.stage === 'PANEL_JUDGING' && req.seat === 'qwen4max') {
          throw new Error('simulated idle_stream_timeout');
        }
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 10, completion_tokens: 5 };
        }
        return { text: verdictJson, prompt_tokens: 100, completion_tokens: 50, finish_reason: 'stop' };
      },
    },
  };

  const afterPj = await stagePanelJudging(cp, transports);
  assert.equal(afterPj.stage_cursor, 'PANEL_RESERVE_SUB');
  const pjCalls = recorded.filter(r => r.stage === 'PANEL_JUDGING');
  assert.equal(pjCalls.length, 3);
  assert.ok(pjCalls.every(c => c.timeout_ms === 660_000), `expected 660000 on already-postured PANEL_JUDGING, got ${JSON.stringify(pjCalls)}`);

  const subT0 = Date.now();
  const afterSub = await stagePanelReserveSub(afterPj, transports);
  const subCall = recorded.find(r => r.stage === 'RESERVE_JUDGING');
  assert.equal(subCall?.timeout_ms, 660_000, 'RESERVE_JUDGING must use PANEL_PRIMARY_CALL_TIMEOUT_MS (660_000, bounded by 720s stepDeadlineMs)');
  assert.ok(
    typeof subCall?.stepDeadlineMs === 'number' &&
      subCall.stepDeadlineMs >= subT0 + 715_000 &&
      subCall.stepDeadlineMs <= Date.now() + 720_000,
    `RESERVE_JUDGING must carry 720s stepDeadlineMs bound, got ${subCall?.stepDeadlineMs}`,
  );
  assert.equal(afterSub.panel_judgments.length, 3);
});

// ============================================================================
// WK-4: Optional ANTHROPIC_WORKSPACE_ID Header
// ============================================================================

test('WK-4: createLiveTransportsFromEnv sends anthropic-workspace-id ONLY when ANTHROPIC_WORKSPACE_ID is set', async () => {
  const seenHeaders: Array<Record<string, string>> = [];
  const mockFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    seenHeaders.push((init?.headers || {}) as Record<string, string>);
    return new Response(
      JSON.stringify({
        id: 'msg_1',
        model: 'claude-sonnet-5-5',
        content: [{ type: 'text', text: 'OK' }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
      { status: 200 },
    );
  }) as typeof fetch;

  const withWs = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srk',
      ANTHROPIC_API_KEY: 'ant-key',
      ANTHROPIC_WORKSPACE_ID: 'ws_truth_prod_01',
    },
    fetchImpl: mockFetch,
  });
  await withWs.llm.call({
    stage: 'ACCEPT_POSTURE',
    seat: 'sonnet',
    fam: 'anthropic',
    model: 'claude-sonnet-5-5',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(seenHeaders[0]['anthropic-workspace-id'], 'ws_truth_prod_01');
  assert.equal(seenHeaders[0]['x-api-key'], 'ant-key');

  const withoutWs = createLiveTransportsFromEnv({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srk',
      ANTHROPIC_API_KEY: 'ant-key',
      ANTHROPIC_WORKSPACE_ID: '   ',
    },
    fetchImpl: mockFetch,
  });
  await withoutWs.llm.call({
    stage: 'ACCEPT_POSTURE',
    seat: 'sonnet',
    fam: 'anthropic',
    model: 'claude-sonnet-5-5',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal('anthropic-workspace-id' in seenHeaders[1], false);
});

// ============================================================================
// WK-5: Restore Grok 4.7 /v1/chat/completions Cache Path (BUG-TS7-GROK-CACHE)
// ============================================================================

test('WK-5: Grok routes to /v1/chat/completions with deterministic UUID x-grok-conv-id, shared 4msg prefix, cached_tokens parity, and 04.0 compliance', async () => {
  assert.equal(DEFAULT_PROVIDER_URLS.grok, 'https://api.x.ai/v1/chat/completions');
  assert.equal(
    resolveEndpointUrl('grok', 'https://api.x.ai/v1/responses', 'grok-4.7'),
    'https://api.x.ai/v1/chat/completions',
  );

  const rounds = { CR1: 'R1', DR1: 'D1', CR2: 'R2', DR2: 'D2', CR3: 'R3', DR3: 'D3', CR4: 'R4', DR4: 'D4' };
  const defMsgs = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds, candidates: [], layout: '4msg' });
  const chalMsgs = buildCloseEnforcerMessages({ side: 'CHALLENGER', rounds, candidates: [], layout: '4msg' });
  const jc = buildJudgeContradictionRequests({
    run_token: 'ODV1-wk5',
    rounds,
    enforcer: { api_model: 'gpt-6.2-sol', fam: 'openai', max_tokens: 16000 },
    enforcer2: { api_model: 'grok-4.7', fam: 'grok', max_tokens: 16000 },
    panelJudgments: [{ seat: 'sol', verdict_raw: 'CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "a") -- LATER ([CR4], "b")' }],
  });

  const s1 = sanitizeProviderRequest({ fam: 'grok', model: 'grok-4.7', stage: 'CLOSE_ENFORCER_COPY2', cache_key: 'ODV1-wk5:c2:grok', body: { messages: defMsgs, max_tokens: 16000 } });
  const s2 = sanitizeProviderRequest({ fam: 'grok', model: 'grok-4.7', stage: 'CLOSE_ENFORCER_CHAL_COPY2', cache_key: 'ODV1-wk5:c2:grok', body: { messages: chalMsgs, max_tokens: 16000 } });
  const s3 = sanitizeProviderRequest({ fam: 'grok', model: 'grok-4.7', stage: 'JUDGE_CONTRADICTION_COPY_2', cache_key: 'ODV1-wk5:c2:grok', body: { messages: jc.copies[1].messages, max_tokens: 16000 } });
  const wantUuid = toDeterministicGrokUuid('ODV1-wk5:c2:grok');

  assert.equal(s1.headers?.['x-grok-conv-id'], wantUuid);
  assert.equal(s2.headers?.['x-grok-conv-id'], wantUuid);
  assert.equal(s3.headers?.['x-grok-conv-id'], wantUuid);
  assert.deepEqual((s1.req_body.messages as unknown[]).slice(0, 3), (s2.req_body.messages as unknown[]).slice(0, 3));
  assert.deepEqual((s1.req_body.messages as unknown[]).slice(0, 3), (s3.req_body.messages as unknown[]).slice(0, 3));

  const seen: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
  const llm = createLiveLlmTransport({
    endpoints: { grok: { url: 'https://api.x.ai/v1/responses', apiKey: 'xai-k' } },
    fetchImpl: (async (url: RequestInfo | URL, init?: RequestInit) => {
      seen.push({
        url: String(url),
        headers: (init?.headers || {}) as Record<string, string>,
        body: JSON.parse(String(init?.body || '{}')) as Record<string, unknown>,
      });
      return new Response(
        JSON.stringify({
          id: 'chatcmpl_grok_wk5',
          model: 'grok-4.7',
          created: 1796700100,
          choices: [{ index: 0, message: { role: 'assistant', content: 'CLOSE-CONTRADICTION: NONE' }, finish_reason: 'stop' }],
          usage: {
            prompt_tokens: 85000,
            completion_tokens: 2000,
            prompt_tokens_details: { cached_tokens: 75000 },
            completion_tokens_details: { reasoning_tokens: 1500 },
          },
        }),
        { status: 200 },
      );
    }) as typeof fetch,
  });

  const out = await llm.call({
    stage: 'CLOSE_ENFORCER_CHAL_COPY2',
    seat: 'grok',
    fam: 'grok',
    model: 'grok-4.7',
    cache_key: 'ODV1-wk5:c2:grok',
    messages: chalMsgs,
    max_tokens: 16000,
  });
  assert.equal(seen[0].url, 'https://api.x.ai/v1/chat/completions');
  assert.equal(seen[0].headers['x-grok-conv-id'], wantUuid);
  assert.equal(Array.isArray(seen[0].body.messages), true);
  assert.equal('input' in seen[0].body, false);
  assert.equal('store' in seen[0].body, false);
  assert.equal('stream' in seen[0].body, false);
  assert.equal(out.cache_read_tokens, 75000);
  assert.equal(out.call_cost?.i, 10000);
  assert.equal(out.call_cost?.cr, 75000);
  assert.equal(out.call_cost?.reasoning_tokens, 1500);
  assert.equal(out.call_cost?.grok_conv_id, wantUuid);
});

// ============================================================================
// WK-6: BUG-TS8-GATE-PIPE (Strict Double-Pipe || Trailing Reason Separator)
// ============================================================================

test('WK-6 (BUG-TS8-GATE-PIPE): GATE_PIPE_RE & parseSckReplyMap preserve single-pipe GROUND layers inside CHANGE TO', () => {
  const fullLine =
    'FORCED: D1 vs C1 -- MEANS [DR2]: "knew her not till" -- ANSWER [CR3]: "took unto him his wife" -- FAILS: "withholding runs from taking" -- GROUND: [L1] Matthew 1:18 "before they came together" | [L2] synerchomai (G4905) | [L3] Matthew 1:24-25 "took unto him his wife: And knew her not till"';

  const withReason = gateRead(`GATE: G1 || CHANGE TO: ${fullLine} || All three ground layers remain intact.`);
  assert.equal(withReason.G1?.ans, 'CHANGE');
  assert.equal(withReason.G1?.to, fullLine);
  assert.equal(withReason.G1?.why, 'All three ground layers remain intact.');

  const noReason = gateRead(`GATE: G2 || CHANGE TO: ${fullLine}`);
  assert.equal(noReason.G2?.ans, 'CHANGE');
  assert.equal(noReason.G2?.to, fullLine);
  assert.equal(noReason.G2?.why, '');

  // Also verify evaluateSck624Reply / parseSckReplyMap does not split on single `|`
  const sckText = [
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Premise 1 rests on unexhibited link.',
    'CONCEDED LINKS: 0 -- none.',
  ].join('\n');
  const sckItems = scanSck624SelfCheck(sckText);
  assert.equal(sckItems.length, 1);
  const wk6Kjv = new Map<string, string>([
    ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
    ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
  ]);
  const sckEval = evaluateSck624Reply(
    sckItems,
    'SCK1 || CHANGE TO: DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- GROUND: [L1] Matthew 1:24 "took unto him his wife" | [L2] G3880 | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L4] Because Matthew 1:24 (G3880) and Matthew 1:25 align all premises, DEFENSE STANDING is SELF-SUPPORTED. || Standing aligned.',
    sckText,
    undefined,
    wk6Kjv,
  );
  assert.equal(sckEval.uncured, 0);
  assert.ok(sckEval.updatedText?.includes('| [L2] G3880 | [L3] Matthew 1:25'));
});

// ============================================================================
// WK-7: Claude WALL-14925 P2 / BUG-TS8-ESCK-ONEWAY (Symmetric E-SCK Cure)
// ============================================================================

test('WK-7 (WALL-14925 P2): E-SCK offers BOTH symmetric cure options and accepts either CONCEDED LINKS or STANDING cure', () => {
  const mismatchedJudgment = [
    'VERDICT SUMMARY: HELD',
    'RESULT: DEFENDER WINS -- Defender holds.',
    'CLAUSE: HELD-1 -- n=5 w=0 k=0',
    'KEYSTONE: D5 -- STANDS',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Premise 1 remains unexhibited.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Premise 6 unexhibited.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.',
  ].join('\n');

  const mkOutcome = (): JudgeSeatOutcome => ({
    seat: 'sol',
    api_model: 'gpt-6.1-sol',
    fam: 'openai',
    role: 'panel',
    raw_text: mismatchedJudgment,
    framework_verdict: 'HELD',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
  });

  // 1. Prompt offers BOTH symmetric cure options (never forces standing one-way to SELF-SUPPORTED)
  const sckDirect = scanSck624SelfCheck(mismatchedJudgment);
  assert.equal(sckDirect.length, 1);
  assert.ok(sckDirect[0].why.includes('CONCEDED LINKS'));
  assert.ok(sckDirect[0].why.includes('DEFENSE STANDING'));
  assert.ok(sckDirect[0].why.includes('OR'));

  const sbItems = [{ sid: 'S1', rule: 'E-PREM', line: 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.' }];
  const sbReply = 'SENDBACK: S1 || CHANGE TO: CONCEDED LINKS: 0 -- none. || Spared.';

  const preGate = runRereadAndGate(
    mkOutcome(),
    sbItems,
    sbReply,
    null,
    [],
    'ODV1-wk7',
    'panel',
    { rounds: {} },
  );
  const esckItem = preGate.gate_items.find(g => g.key === 'E-SCK|DEFENDER');
  assert.ok(esckItem, 'expected E-SCK|DEFENDER gate item');
  assert.ok(esckItem.why.includes('(1) CHANGE TO your CONCEDED LINKS line'));
  assert.ok(esckItem.why.includes('(2) CHANGE TO your DEFENSE STANDING line'));

  // 2. Path A: Judge keeps PROP-DEPENDENT and cures by changing CONCEDED LINKS -> 1 (with four-layer proof per Wave AC v3)
  const wk7Kjv = new Map<string, string>([
    ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
    ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
  ]);
  const pathA = gateEvaluateReply(
    mismatchedJudgment,
    [esckItem],
    `GATE: ${esckItem.gid} || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED -- [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] synerchomai (G4905) | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L4] Because Matthew 1:18 and Matthew 1:25 bound the conception prior to marital union, Premise 1 stands unexhibited. || Count aligned with PROP-DEPENDENT via four layers.`,
    {},
    [],
    wk7Kjv,
  );
  assert.equal(pathA.res[0].cured, true);
  assert.ok(pathA.T1.includes('DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1'));
  assert.ok(pathA.T1.includes('CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED'));

  // 3. Path B: Judge keeps CONCEDED LINKS: 0 and cures by changing DEFENSE STANDING -> SELF-SUPPORTED (with symmetrical four-layer proof per Wave AE v3)
  const pathB = gateEvaluateReply(
    mismatchedJudgment,
    [esckItem],
    `GATE: ${esckItem.gid} || CHANGE TO: DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared -- [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] synerchomai (G4905) | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L4] Because Matthew 1:18 and Matthew 1:25 exhibit the stated timing chain across all premises, DEFENSE STANDING aligns with c=0. || Standing aligned with c=0 via four layers.`,
    {},
    [],
    wk7Kjv,
  );
  assert.equal(pathB.res[0].cured, true);
  assert.ok(pathB.T1.includes('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0'));

  // 4. Negative control: Non-resolving CHANGE TO still disagrees even with valid four-layer proof -> cured === false
  const pathBad = gateEvaluateReply(
    mismatchedJudgment,
    [esckItem],
    `GATE: ${esckItem.gid} || CHANGE TO: CONCEDED LINKS: 0 -- [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] synerchomai (G4905) | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L4] Because Matthew 1:18 and Matthew 1:25 bound the timing, zero links are conceded, without aligning standing. || Still zero.`,
    {},
    [],
    wk7Kjv,
  );
  assert.equal(pathBad.res[0].cured, false);
  assert.match(pathBad.res[0].why, /still stands/i);
});

// ============================================================================
// WK-8: Claude WALL-14925 P1 (Bounded D2-D4 Resend + 8-Round R7+R8 Replay)
// ============================================================================

test('WK-8 (WALL-14925 P1): matt12425_joined_missing triggers bounded 1-retry resend on Oracle D2/D3/D4 only, passes clean controls, and replays 8/8 R7+R8 rounds cleanly', async () => {
  // 1. Unit gate test
  const gHit = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, matt12425_joined_missing: true });
  assert.equal(gHit.resend, true);
  assert.deepEqual(gHit.reasons, ['MATT12425_JOINED']);

  const gClean = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, matt12425_joined_missing: false });
  assert.equal(gClean.resend, false);

  // 2. Synthetic known-good joined controls (0 false flags, incl. #2380 A1 bolded forms) vs split-quote control (1 true positive)
  const goodExact = 'ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth her firstborn son."';
  const goodLower = 'ANSWER: Matthew 1:18 -- D1 --\n[L1] Matthew 1:24-25 "took unto him his wife: and knew her not till she had brought forth her firstborn son."';
  const goodBracket = 'ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:24-25 "took unto him his wife: [25] And knew her not till she had brought forth her firstborn son."';
  const goodBoldA = 'ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:24-25 "Joseph ... took unto him his wife: And **knew her not till she had brought forth*"';
  const goodBoldB = 'ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:24-25 "and took unto him his wife: **And knew her not till she had brought forth"';
  const badSplit = 'ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:24 "took unto him his wife:" and Matthew 1:25 "And knew her not till she had brought forth her firstborn son."';
  const badD4NoMatt124 = 'ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son."';
  assert.equal(checkMatt12425JoinedSentence(goodExact).length, 0);
  assert.equal(checkMatt12425JoinedSentence(goodLower).length, 0);
  assert.equal(checkMatt12425JoinedSentence(goodBracket).length, 0);
  assert.equal(checkMatt12425JoinedSentence(goodBoldA).length, 0);
  assert.equal(checkMatt12425JoinedSentence(goodBoldB).length, 0);
  assert.equal(checkMatt12425JoinedSentence(badSplit).length, 1);
  assert.equal(checkMatt12425JoinedSentence(badD4NoMatt124).length, 1);

  // 3. Stage routing: D2/D3/D4 Oracle trigger ROUND_*B with exact missing joined string; D1 & Plain C2 do NOT resend; retry is bounded to 1
  const makeCpForRound = (roundStage: 'ROUND_D1' | 'ROUND_D2' | 'ROUND_D3' | 'ROUND_D4' | 'ROUND_C2'): DebateCheckpoint => {
    const base = createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
      run_token: 'ODV1-wk8-p1',
    });
    return {
      ...base,
      stage_cursor: roundStage,
      seats: {
        defender: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 16000 },
        challenger: { seat: 'spark', fam: 'meta', api_model: 'muse-spark', active: true, max_tokens: 16000 },
        judges: [],
        reserve: null,
        alternates: [],
        enforcer: null,
        enforcer2: null,
        single_judge: null,
      },
      arsenal: { oracle_side: 'defender', guards: [], conclusions: [], tensions: [] },
    };
  };

  const mkTr = (replyText: string): OrchestratorTransports => ({
    db: {
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    } as unknown as OrchestratorTransports['db'],
    llm: {
      async call(): Promise<LlmCallResponse> {
        return { text: replyText, prompt_tokens: 100, completion_tokens: 50, finish_reason: 'stop' };
      },
    },
  });

  // D1 never resends
  const outD1 = await stageSingleRound(makeCpForRound('ROUND_D1'), mkTr(badSplit), 'D1');
  assert.equal(outD1.stage_cursor, 'ROUND_C1');
  assert.equal(outD1.pending_round_retry, null);

  // C2 (Plain Challenger) never resends on Oracle P1 (advances to MID_DEBATE_GRANTS_R2 in Wave AG)
  const outC2 = await stageSingleRound(makeCpForRound('ROUND_C2'), mkTr(badSplit), 'C2');
  assert.equal(outC2.stage_cursor, 'MID_DEBATE_GRANTS_R2');
  assert.equal(outC2.pending_round_retry, null);

  // D2, D3, D4 trigger bounded 1-retry resend naming exact joined string
  for (const [rk, stg, retryStg, nextStg] of [
    ['D2', 'ROUND_D2', 'ROUND_D2B', 'ROUND_C2'],
    ['D3', 'ROUND_D3', 'ROUND_D3B', 'ROUND_C3'],
    ['D4', 'ROUND_D4', 'ROUND_D4B', 'ROUND_C4'],
  ] as const) {
    const firstOut = await stageSingleRound(makeCpForRound(stg), mkTr(badSplit), rk);
    assert.equal(firstOut.stage_cursor, retryStg);
    assert.ok(firstOut.pending_round_retry?.resend_reasons.includes('MATT12425_JOINED'));
    assert.ok(
      firstOut.pending_round_retry?.retry_user_msg.content.includes('took unto him his wife: And knew her not till'),
      `${rk} retry prompt must name the exact missing joined string`,
    );
    // Bounded to 1 retry: even if retry still omits it, stageSingleRoundRetry advances to nextStg
    const retryOut = await stageSingleRoundRetry(firstOut, mkTr(badSplit), rk);
    assert.equal(retryOut.stage_cursor, nextStg);
    assert.equal(retryOut.pending_round_retry, null);

    // Clean round with exact joined string advances directly with 0 retries
    const cleanOut = await stageSingleRound(makeCpForRound(stg), mkTr(goodExact), rk);
    assert.equal(cleanOut.stage_cursor, nextStg);
    assert.equal(cleanOut.pending_round_retry, null);

    // Wave K v3 (`WALL-14956 N4`): telemetry note on retry-triggered Oracle D2-D4 must NOT say `list-only`
    const firstNotes = firstOut.enforcer_state?.review_notes || [];
    const plyNote = firstNotes.find(n => n.includes('[AUDIT: ORACLE PLY TELEMETRY'));
    assert.ok(plyNote, `${rk} expected ORACLE PLY TELEMETRY note`);
    assert.ok(
      plyNote.includes('1-retry on matt12425_joined_missing; other checks list-only'),
      `${rk} telemetry must distinguish 1-retry matt12425_joined_missing from list-only checks, got: ${plyNote}`,
    );
  }

  // 3b. Wave K v3 (`WALL-14956 N5`): D4 new-verse guard -- if Matthew 1:24 was NOT laid in R1..R3
  //     and does NOT appear in the D4 draft, D4 must NOT trigger MATT12425_JOINED retry!
  const cpD4NoMatt124 = makeCpForRound('ROUND_D4');
  cpD4NoMatt124.rounds = { CR1: '[L1] Matthew 1:18 "found with child"', DR1: '[L1] Matthew 1:25 "knew her not till"' };
  const outD4Guard = await stageSingleRound(cpD4NoMatt124, mkTr(badD4NoMatt124), 'D4');
  assert.equal(outD4Guard.stage_cursor, 'ROUND_C4', 'N5: D4 must NOT retry when Matthew 1:24 was absent from R1..R3 and D4');
  assert.equal(outD4Guard.pending_round_retry, null);
  const d4GuardNote = (outD4Guard.enforcer_state?.review_notes || []).find(n => n.includes('[AUDIT: ORACLE PLY TELEMETRY'));
  assert.ok(d4GuardNote?.includes('D4 skipped retry'), `N4/N5 telemetry must explain skipped D4 retry, got: ${d4GuardNote}`);

  // When Matthew 1:24 WAS laid in R1..R3 (even if absent from D4 draft), D4 DOES trigger ROUND_D4B!
  const cpD4HasPriorMatt124 = makeCpForRound('ROUND_D4');
  cpD4HasPriorMatt124.rounds = { CR1: '[L1] Matthew 1:24 "and took unto him his wife:"' };
  const outD4Prior = await stageSingleRound(cpD4HasPriorMatt124, mkTr(badD4NoMatt124), 'D4');
  assert.equal(outD4Prior.stage_cursor, 'ROUND_D4B', 'N5: D4 MUST retry when Matthew 1:24 was already laid in R1..R3');
  assert.ok(outD4Prior.pending_round_retry?.resend_reasons.includes('MATT12425_JOINED'));

  // 4. Mandatory 8-round Run 7 + Run 8 stored Oracle replay check (when local inputs/ fixtures exist)
  const r7Files = ['D1_defender.txt', 'D2_defender.txt', 'D3_defender.txt', 'D4_defender.txt'].map(f => path.join(RUN7_INPUT_DIR, f));
  const r8Files = ['claude_r1.txt', 'claude_r2.txt', 'engine_r3.txt', 'defender_r4.txt'].map(f => path.join(RUN8_INPUT_DIR, f));
  if ([...r7Files, ...r8Files].every(p => fs.existsSync(p))) {
    const r7Counts = r7Files.map(p => checkMatt12425JoinedSentence(fs.readFileSync(p, 'utf8')).length);
    const r8Counts = r8Files.map(p => checkMatt12425JoinedSentence(fs.readFileSync(p, 'utf8')).length);
    assert.deepEqual(r7Counts, [0, 1, 1, 1], 'R7 Oracle rounds: D1=0, D2/D3/D4=1 (all genuinely split)');
    assert.deepEqual(r8Counts, [0, 1, 1, 1], 'R8 Oracle rounds: D1=0, D2/D3/D4=1 (all genuinely split)');
  }
});

// ============================================================================
// WK-9: Claude WALL-14925 P3 & BUG-TS8-PKGRCD-COSMETIC
// ============================================================================

test('WK-9 (WALL-14925 P3 & BUG-TS8-PKGRCD-COSMETIC): collapses double SPARED (pkgRCD) and idempotently marks contradicted CHAIN MARK / CLAIM tails', () => {
  const synth = [
    'VERDICT SUMMARY: HELD',
    'RESULT: DEFENDER WINS -- P1-P5 hold.',
    'CLAUSE: HELD-1 -- n=5 w=0 k=0',
    'KEYSTONE: D5 -- STANDS -- P5 leaves conclusion unrefuted; the previous reference to a failed D1 route is withdrawn.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All spared.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Premise 6 unexhibited.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.',
    'COLLISION POINTS',
    'D1 vs C1: UNDERDETERMINED -- Both readings fit.',
    'D2 vs C6: UNDERDETERMINED -- Both readings fit.',
    'RULING -- Defender Premise 1 / P1 -- UNEXHIBITED and BROKEN',
    'APPLIED: so D1 fails.',
    'RULING -- Keystone D5 -- STANDS',
    'CLAIM: D5 is not withdrawn and its own remaining collision does not independently refute biological fatherhood, although D1\'s proposed proof fails.',
    'DEFENDER CHAIN MARK: FOOTED -- D1 and the other declared links exhibit multiple prior layer kinds; D1 loses on its temporal fit, not for floating without layers.',
    'CHALLENGER CHAIN MARK: FOOTED -- every load-bearing link C1 through C6 exhibits [L1]-[L3], although C6 breaks at collision on the unquoted assumption.',
  ].join('\n');

  const r1 = syncPostSendBackJudgmentLines(synth, {
    movedPairs: [
      { pair: 'D2 VS C6', old_grade: 'CHALLENGER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S2' },
    ],
    defPremiseToLink: new Map([[1, 1]]),
  });
  const r2 = syncPostSendBackJudgmentLines(r1.text, {
    movedPairs: [
      { pair: 'D2 VS C6', old_grade: 'CHALLENGER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S2' },
    ],
    defPremiseToLink: new Map([[1, 1]]),
  });
  assert.equal(r1.text, r2.text, 'syncPostSendBackJudgmentLines must be strictly idempotent');
  assert.ok(r1.text.includes('RULING -- Defender Premise 1 / P1 -- SPARED (pkgRCD)'));
  assert.equal(/SPARED \(pkgRCD\)\s+and\s+SPARED \(pkgRCD\)/i.test(r1.text), false);
  assert.ok(r1.text.includes('although D1\'s proposed proof fails. [superseded after send-back recompute (pkgRCD): D1 is now UNDERDETERMINED; prior failure note no longer stands]'));
  assert.ok(r1.text.includes('D1 loses on its temporal fit, not for floating without layers. [superseded after send-back recompute (pkgRCD): D1 is now UNDERDETERMINED; prior failure note no longer stands]'));
  assert.ok(r1.text.includes('although C6 breaks at collision on the unquoted assumption. [superseded after send-back recompute (pkgRCD): C6 is now UNDERDETERMINED; prior failure note no longer stands]'));
  assert.equal(/KEYSTONE: D5 -- STANDS[^\n]*\[superseded/.test(r1.text), false, 'already-withdrawn KEYSTONE line must not be double-marked');

  // Wave K v3 (`WALL-14956 N1`): unmoved raw judge self-contradiction MUST NOT be stamped superseded!
  const unmovedSelfContradiction = [
    'VERDICT SUMMARY: HELD',
    'RESULT: DEFENDER WINS -- P1-P5 hold.',
    'CLAUSE: HELD-1 -- n=5 w=0 k=0',
    'KEYSTONE: D5 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=5 c=0 -- none.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=5 c=0 -- none.',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'COLLISION POINTS',
    'D2 vs C2: UNDERDETERMINED -- Both readings fit.',
    'DEFENDER CHAIN MARK: FOOTED -- every link exhibits layers, although D2 breaks at collision on an unquoted point.',
  ].join('\n');
  const unmovedOut = syncPostSendBackJudgmentLines(unmovedSelfContradiction);
  assert.equal(
    unmovedOut.text.includes('[superseded after send-back recompute'),
    false,
    'N1: unmoved raw judge self-contradiction must NEVER be stamped superseded',
  );

  // Verify on all 3 real Run 8 judgments when present locally
  const j8Files = ['judgment_1388_neon.txt', 'judgment_1389_sol.txt', 'judgment_1390_chatgpt.txt'].map(f => path.join(RUN8_INPUT_DIR, f));
  if (j8Files.every(p => fs.existsSync(p))) {
    const [j1388, j1389, j1390] = j8Files.map(p => syncPostSendBackJudgmentLines(fs.readFileSync(p, 'utf8')));
    assert.ok(j1388.text.includes('RESULT: DEFENDER WINS [superseded original UNDERDETERMINED after send-back recompute (pkgRCD)]'), 'Wave M unbroken 0v0 HELD with WHICH HOLDS: DEFENDER on neon 1388 supersedes UNDERDETERMINED -> DEFENDER WINS');
    assert.ok(j1388.text.includes('C6 is now UNDERDETERMINED; prior failure note no longer stands'));
    assert.equal(j1388.text.includes('C1 is now UNDERDETERMINED'), false);
    assert.equal(/SPARED \(pkgRCD\)\s+and\s+SPARED \(pkgRCD\)/i.test(j1389.text), false);
    assert.ok(j1389.text.includes('D1 is now UNDERDETERMINED; prior failure note no longer stands'));
    assert.ok(j1390.text.includes('although its fit fails at the collision. [superseded after send-back recompute (pkgRCD): D1 is now UNDERDETERMINED; prior failure note no longer stands]'));
    // Idempotent second pass on all 3
    assert.equal(syncPostSendBackJudgmentLines(j1388.text).text, j1388.text);
    assert.equal(syncPostSendBackJudgmentLines(j1389.text).text, j1389.text);
    assert.equal(syncPostSendBackJudgmentLines(j1390.text).text, j1390.text);
  }
});

// ============================================================================
// WK-10: BUG-TS6-5 Nested-Paren Strong's Gloss Stripping
// ============================================================================

test('WK-10 (BUG-TS6-5): stripStrongGlossParenRefs strips 1-level nested parens like (Psalm 4:6 (אֲבַד)) in H5375', () => {
  const h5375Line =
    '[L2] "Take ye the sum" is H5375: "or \u05e0\u05b8\u05e1\u05b8\u05d4; (Psalm 4:6 (\u05d0\u05b2\u05d1\u05b7\u05d3)), a primitive root; to lift, in a great variety of applications."';
  const stripped = stripStrongGlossParenRefs(h5375Line);
  assert.equal(stripped.includes('Psalm 4:6'), false);
  assert.deepEqual(extractScopedVerseKeys(stripped, 12), []);
  assert.deepEqual(extractVerseRefsFromTexts([h5375Line], 20), []);

  const closeRes = auditCloseNewVerses(`${h5375Line}\n[L1] Matthew 1:21 "And she shall bring forth a son"`, [
    '[L1] Numbers 1:2 "Take ye the sum"',
  ]);
  assert.deepEqual(closeRes.newRefs, ['Matthew 1:21'], 'Psalms 4:6 must be excluded while real new verse Matthew 1:21 stays caught');
});

// ============================================================================
// WK-11: BUG-TS7-L2BIND (All 7 Run 8 FP Tags + F1 1,902-Swap Regression Check)
// ============================================================================

test('WK-11 (BUG-TS7-L2BIND): binds all 7 Run 8 FP tags cleanly and preserves F1 1,902-swap ceiling <= 300', () => {
  // 1. Inline DR2 press format: `<Verse1> "..." -- MEANS: ... -- [L2] word Strong (...) | [L3] <Verse2> "..."`
  const dr2Sample = [
    'Genesis 4:1 "And Adam knew Eve his wife" -- MEANS: joins knew and conceived, which Matthew 1:25 denies. -- [L2] yada H3045 (to know) | [L3] Matthew 1:25 "And knew her not till"',
    'Luke 1:32 "the throne of his father David" -- MEANS: throne promise. -- [L2] pater G3962 (father) | [L3] Luke 1:35 "The Holy Ghost shall come upon thee"',
    'John 6:42 "whose father and mother we know" -- MEANS: report of men. -- [L2] pater G3962 (father) | [L3] Luke 3:23 "being (as was supposed) the son of Joseph"',
    'Numbers 1:2 "by the house of their fathers" -- MEANS: house reckoning. -- [L2] bayith H1004 (a house, family) | [L3] Luke 2:4 "of the house and lineage of David"',
    'Matthew 1:23 "Behold, a virgin shall be with child" -- MEANS: sign. -- [L2] parthenos G3933 (a maiden, virgin) | [L3] Isaiah 7:14 "Behold, a virgin shall conceive"',
    'Genesis 24:16 "a virgin, neither had any man known her" -- MEANS: virgin. -- [L2] bethulah H1330 (a virgin) | [L3] Luke 1:34 "seeing I know not a man"',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(dr2Sample, 'H3045'), ['Genesis 4:1']);
  assert.deepEqual(extractVersesForStrongTag(dr2Sample, 'G3962'), ['Luke 1:32', 'John 6:42']);
  assert.deepEqual(extractVersesForStrongTag(dr2Sample, 'H1004'), ['Numbers 1:2']);
  assert.deepEqual(extractVersesForStrongTag(dr2Sample, 'G3933'), ['Matthew 1:23']);
  assert.deepEqual(extractVersesForStrongTag(dr2Sample, 'H1330'), ['Genesis 24:16']);

  // 2. CR1 G5547 sibling Strong clause isolation (must NOT steal Acts 10:38 from G5548)
  const cr1Sample = [
    '[L1] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
    '',
    '[L1] Acts 10:38: "How God anointed Jesus of Nazareth with the Holy Ghost and with power."',
    '[L2] "Christ" is Christos (G5547), "anointed, i.e. the Messiah"; "anointed" at Acts 10:38 is chrio (G5548), "to smear or rub with oil".',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr1Sample, 'G5547'), ['Matthew 1:16']);
  assert.deepEqual(extractVersesForStrongTag(cr1Sample, 'G5548'), ['Acts 10:38']);

  // 3. CR4 G2309 unquoted semicolon split + earlier Strong gloss skip -> Matthew 1:19
  const cr4Sample = [
    '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
    '[L1] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."; Matthew 1:24: "took unto him his wife"; Matthew 1:25: "knew her not till".',
    '[L2] Matthew 1:18 \'came together\' is at Acts 11:12 and Acts 21:22.',
    '[L2] "being a just [man]" is dikaios (G1342): "equitable."; "not willing" is me (G3361), "a primary particle of qualified negation; (adverb) not, (conjunction) lest ...", with thelo (G2309), "to determine, i.e. choose or prefer"; "privily" is lathra (G2977).',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr4Sample, 'G2309'), ['Matthew 1:19']);

  // 3b. Wave K v3 (`WALL-14956 F1`): canonical testament filter (G* -> 27 NT, H* -> 39 OT, 0 Apocrypha)
  //     + earlier-sibling-clause verse inheritance on same line (`CR1 G1135`, `CR3 G435/G1537/H1`).
  assert.equal(isBookMatchingTagTestament('Galatians 4:4', 'G1135'), true);
  assert.equal(isBookMatchingTagTestament('Genesis 3:15', 'G1135'), false);
  assert.equal(isBookMatchingTagTestament('Numbers 1:2', 'H1'), true);
  assert.equal(isBookMatchingTagTestament('Luke 3:23', 'H1'), false);
  assert.equal(isBookMatchingTagTestament('Tobit 1:1', 'H1'), false);
  assert.equal(isBookMatchingTagTestament('Wisdom 3:1', 'G1135'), false);

  const cr1G1135Sample = [
    '[L1] Genesis 3:15: "And I will put enmity between thee and the woman, and between thy seed and her seed."',
    '[L1] Galatians 4:4: "God sent forth his Son, made of a woman, made under the law."',
    '[L2] "made" at Galatians 4:4 is ginomai (G1096), "to become (come into being), used with great latitude"; "woman" is gyne (G1135), "a woman; specially, a wife".',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr1G1135Sample, 'G1135'), ['Galatians 4:4']);

  const cr3CrossLangSample = [
    '[L1] 2 Kings 4:16: "do not lie unto thine handmaid, thou man of God."',
    '[L1] Luke 1:34: "How shall this be, seeing I know not a man?"',
    '[L2] "know" at Luke 1:34 is ginosko (G1097); "man" is aner (G435): "a man".',
    '',
    '[L1] Genesis 35:11: "kings shall come out of thy loins."',
    '[L1] Luke 1:35: "therefore also that holy thing which shall be born of thee"',
    '[L2] "born of thee" at Luke 1:35 is gennao (G1080); with ek (G1537): "origin".',
    '',
    '[L1] Luke 3:23: "being (as was supposed) the son of Joseph."',
    '[L1] Numbers 1:2: "by the house of their fathers"; Numbers 1:18: "by the house of their fathers".',
    '[L2] "by the house of their fathers" at Numbers 1:2 and Numbers 1:18 is bayith (H1004); with \'ab (H1): "father".',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr3CrossLangSample, 'G435'), ['Luke 1:34']);
  assert.deepEqual(extractVersesForStrongTag(cr3CrossLangSample, 'G1537'), ['Luke 1:35']);
  assert.deepEqual(extractVersesForStrongTag(cr3CrossLangSample, 'H1'), ['Numbers 1:2', 'Numbers 1:18']);

  // 4. F1 1,902-swap regression check on committed Run 7 fixtures
  const r7Pairs: Array<[string, string]> = [
    ['CR1', 'D1_defender.txt'], ['DR1', 'C1_challenger.txt'],
    ['CR2', 'D2_defender.txt'], ['DR2', 'C2_challenger.txt'],
    ['CR3', 'D3_defender.txt'], ['DR3', 'C3_challenger.txt'],
    ['CR4', 'D4_defender.txt'], ['DR4', 'C4_challenger.txt'],
  ];
  let swapsTotal = 0;
  let swapOverlap = 0;
  let boundSwapOverlap = 0;
  for (const [, fn] of r7Pairs) {
    const txt = fs.readFileSync(path.join(RUN7_FIXTURE_DIR, fn), 'utf8');
    const strongs = extractStrongsFromTexts([txt]);
    const map = new Map(strongs.map(sn => [sn, extractVersesForStrongTag(txt, sn)]));
    for (const sn of strongs) {
      const vs = map.get(sn)!;
      for (const other of strongs) {
        if (other === sn || other[0] !== sn[0]) continue;
        swapsTotal++;
        const otherVs = map.get(other)!;
        if (vs.length === 0 || vs.some(v => otherVs.includes(v))) swapOverlap++;
        if (vs.length > 0 && vs.some(v => otherVs.includes(v))) boundSwapOverlap++;
      }
    }
  }
  assert.equal(swapsTotal, 1902);
  // Wave R v2 (`WALL-15214` Fix 1): `[L3]`-only `[L2]` tags return `[]` (`NOT COUNTED`, never falling back
  // to round-wide `owByStrong`), tightening bound-tag overlap (`<= 220`) while total stays `<= 360`.
  assert.ok(boundSwapOverlap <= 220, `F1 bound-tag swap overlap must remain <= 220, got ${boundSwapOverlap}`);
  assert.ok(swapOverlap <= 360, `F1 1,902-swap overlap (incl. 10 [L3]-only [] tags) must remain <= 360, got ${swapOverlap}`);
});

// ============================================================================
// WK-12: BUG-TS8-QUOTE-PARITY (L2 Gloss Audit + Synthesis Citation Scanner)
// ============================================================================

test('WK-12 (BUG-TS8-QUOTE-PARITY): closing straight quote never starts bogus L2 GLOSS ADDED or KJV citation mismatch', () => {
  // 1. CR2 L125: "parthenos G3933" inside quotes must NOT produce bogus GLOSS ADDED
  const lxMap = new Map([
    ['G3933', { strongs_number: 'G3933', anchor_gloss: 'of unknown origin; a maiden; by implication, an unmarried daughter:--virgin.' }],
    ['H5959', { strongs_number: 'H5959', anchor_gloss: 'feminine of H5958; a lass (as veiled or private):--damsel, maid, virgin.' }],
    ['H1330', { strongs_number: 'H1330', anchor_gloss: 'a virgin (from her privacy); sometimes a bride:--maid, virgin.' }],
  ]);
  const cr2L125 =
    '[L2] TEST: the challenger\'s declared chain places "parthenos G3933" under Isaiah 7:14, a Hebrew verse; the Hebrew word there is almah (H5959), and the clause "neither had any man known her" stands with bethulah (H1330) at Genesis 24:16.';
  const cleanGloss = auditL2QuotedGlosses([['CR2', cr2L125]], lxMap);
  assert.equal(cleanGloss.addedLines.length, 0, `expected 0 GLOSS ADDED FP, got ${JSON.stringify(cleanGloss.addedLines)}`);

  // True positive control: real fabricated gloss still caught
  const badGloss = auditL2QuotedGlosses([['CR2', '[L2] parthenos (G3933): "eternally celibate temple priestess"']], lxMap);
  assert.equal(badGloss.addedLines.length, 1);

  // 2. Synthesis L27: Isaiah 7:14 inside quote must NOT pair closing `"` with next opening `"`
  const kjvRows = [
    {
      book: 'Isaiah',
      chapter: 7,
      verse: 14,
      text: 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.',
    },
    {
      book: 'Genesis',
      chapter: 24,
      verse: 16,
      text: 'And the damsel [was] very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up.',
    },
  ];
  const citedRefs = [
    { book: 'Isaiah', chapter: 7, verse: 14 },
    { book: 'Genesis', chapter: 24, verse: 16 },
  ];
  const synL27 =
    '**(g) The word behind the sign.** After the press, both sides state this: "almah H5959 (a lass as veiled or private, damsel, maid, virgin) stands in Isaiah 7:14" (challenger R2, press six); "The word at Isaiah 7:14 is almah; the clause \'neither had any man known her\' belongs to bethulah at Genesis 24:16" (defender R2).';
  const synRes = scanAndVerifyCitations({ CR1: synL27 }, kjvRows, citedRefs, null, { isSynthesis: true });
  assert.equal(synRes.mismatches, 0, `expected 0 mismatches on synthesis L27, got ${JSON.stringify(synRes.items)}`);

  // True positive control: genuine misquote outside quote span is still caught
  const badCite = scanAndVerifyCitations(
    { CR1: 'Isaiah 7:14: "Behold, a virgin shall conceive, and bear a daughter, and shall call his name Immanuel."' },
    kjvRows,
    citedRefs,
    null,
    { isSynthesis: true },
  );
  assert.equal(badCite.mismatches, 1);
  assert.equal(badCite.items[0]?.status, 'WORDING DIFFERS FROM Isaiah 7:14');
});

// ============================================================================
// WK-13: BUG-TS8-SA-RANGE & Claude WALL-14925 B1 (E-SYN / S-E Quoted Lookup)
// ============================================================================

test('WK-13 (BUG-TS8-SA-RANGE & WALL-14925 B1): range-aware S-A clears Matthew 1:16-25 and E-SYN/S-E finds quoted round lines', () => {
  const rounds = {
    CR1: '[L1] Matthew 1:16 "Jacob begat Joseph"; Matthew 1:18 "before they came together"; Matthew 1:24 "took unto him his wife"; Matthew 1:25 "knew her not till"; 1 Samuel 2:21 "Hannah conceived".',
    DR1: '[L1] Matthew 1:16 "of whom was born Jesus"; Matthew 1:18 "found with child"; Matthew 1:25 "knew her not till".',
    CR2: '',
    DR2: '',
    CR3: '',
    DR3: '[L4] Because 2 Samuel 7:12 states seed which shall proceed out of thy bowels, and Acts 2:30 states of the fruit of his loins according to the flesh, the seed rows speak a man\'s body, while Romans 1:3 states made of the seed of David according to the flesh.',
    CR4: '',
    DR4: '',
  };

  // 1. Range-aware S-A: Matthew 1:16-25 passes when both sides cite verses within range
  const goodSyn =
    '**(b) The text of Matthew 1:16-25 as quoted.** Both sides quote the same words from Matthew 1:16, Matthew 1:18, and Matthew 1:25.\n' +
    'The challenger\'s own LINK 2 entry grants the shape of the seed rows: "the seed rows speak a man\'s body" (challenger R3, LINK 2).';
  const skGood = auditSynthesisChecksSK(goodSyn, rounds, 'defender');
  assert.equal(skGood.checks.some(c => c.includes('(S-A)')), false, `unexpected S-A FP: ${JSON.stringify(skGood.checks)}`);
  assert.equal(skGood.checks.some(c => c.includes('(S-E)')), false, `unexpected S-E FP: ${JSON.stringify(skGood.checks)}`);

  // 2. E-SYN supplies Challenger R3's exact quoted line
  const esynGood = extractSynthesisGiveGroundClaims(goodSyn, rounds);
  assert.equal(esynGood.length, 1);
  assert.equal(esynGood[0].side, 'CHALLENGER');
  assert.ok(esynGood[0].own_give_ground.includes('[DR3]'));
  assert.ok(esynGood[0].own_give_ground.includes("the seed rows speak a man's body"));

  // 3. Negative controls: one-sided standalone verse & one-sided range STILL trip S-A; fabricated grant STILL trips S-E
  const badRangeSyn = 'Both sides quote 1 Samuel 2:20-22 in full.\nThe challenger grants the biological fatherhood of Joseph completely.';
  const skBad = auditSynthesisChecksSK(badRangeSyn, rounds, 'defender');
  assert.equal(skBad.checks.some(c => c.includes('(S-A)') && c.includes('1 Samuel 2:20-22')), true);
  assert.equal(skBad.checks.some(c => c.includes('(S-E)')), true);

  const badSingleSyn = 'Both sides cite 1 Samuel 2:21 as shared ground.';
  const skBadSingle = auditSynthesisChecksSK(badSingleSyn, rounds, 'defender');
  assert.equal(skBadSingle.checks.some(c => c.includes('(S-A)') && c.includes('1 Samuel 2:21')), true);
});
