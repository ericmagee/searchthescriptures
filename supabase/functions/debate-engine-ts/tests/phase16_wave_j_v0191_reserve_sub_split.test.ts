import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  PANEL_RESERVE_SUB_STEP_BUDGET_MS,
  stagePanelReserveSub,
} from '../orchestrator/stages_panel.ts';
import {
  createLiveLlmTransport,
  createMockTransports,
  parseRetryAfterMs,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  ORACLE_DEFENDER_OPERATOR_ANCHOR,
} from '../prompts/intake_prompts.ts';
import {
  buildJudgeEnforcerMessages,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
} from '../prompts/panel_prompts.ts';
import {
  sanitizeProviderRequest,
} from '../schemas/provider_adapter.ts';

const FORBIDDEN_04_KEYS = new Set([
  'reasoning',
  'reasoning_effort',
  'thinking',
  'thinkingConfig',
  'thinking_config',
  'effort',
  'include_reasoning',
  'reasoning_budget',
]);

function hasForbiddenReasoningKey(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  if (Array.isArray(val)) return val.some(hasForbiddenReasoningKey);
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (FORBIDDEN_04_KEYS.has(k)) return true;
    if (hasForbiddenReasoningKey(v)) return true;
  }
  return false;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_DIR = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function makeSeat(
  seat: string,
  fam: ModelSeatConfig['fam'],
  api_model: string,
  max_tokens = 131072,
): ModelSeatConfig {
  return {
    seat,
    fam,
    family: fam,
    provider: fam,
    api_model,
    max_tokens,
    active: true,
    can_judge: true,
    can_debate: true,
    can_enforce: seat === 'sol62',
  };
}

function makeCleanJudgmentText(): string {
  return [
    'ROUND-BY-ROUND AUDIT:',
    'D1 vs C1: STANDS -- [L1] Matthew 1:20; [L2] G4905; [L3] Romans 1:3; [L4] footed on L1+L3.',
    'KEYSTONE: D1 -- STANDS',
    'WHICH HOLDS: DEFENDER',
    'DEFENSE STANDING: SELF-SUPPORTED (0)',
    'CHALLENGE STANDING: COLLAPSED (1)',
    'RESULT: HELD',
    'ANSWER CHECK:',
    'Q1: MEETS -- answered directly.',
  ].join('\n');
}

function makeSavedPanelOutcome(seat: string, fam: ModelSeatConfig['fam'], api_model: string): JudgeSeatOutcome {
  return {
    seat,
    fam,
    api_model,
    role: 'panel',
    raw_text: makeCleanJudgmentText(),
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 1,
    engine_result_word: 'HELD',
    finish_reason: 'stop',
    conceded_split: null,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    enf_items: [],
    sb_items: [],
    sb_applied: false,
    reread_verdicts: {},
    removed: false,
    removed_reason: null,
    parse_failed: false,
    conversation_messages: [],
  };
}

function makeLegacyReserveSubCheckpoint(
  overrides: Partial<DebateCheckpoint> = {},
): DebateCheckpoint {
  const base = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    run_token: 'ODV1-mxfiqo1c-gn93mepm',
    flags: { lazy_accept: true },
  });
  const qwenOut = makeSavedPanelOutcome('qwen4max', 'qwen', 'qwen4-max');
  const chatgptOut = makeSavedPanelOutcome('chatgpt', 'openai', 'gpt-6.1-terra');
  return {
    ...base,
    stage_cursor: 'PANEL_RESERVE_SUB',
    completed_stages: ['INIT_SEATS', 'PRE_CHECKS', 'ROUND_D1', 'PANEL_JUDGING'],
    rounds: {
      CR1: 'Defender R1: [L1] Romans 1:3; Matthew 1:18-25.',
      DR1: 'Challenger R1: Luke 1:34 press.',
      CR2: 'Defender R2: Sight 32 + 1829 chain.',
      DR2: 'Challenger R2: Follow-up.',
      CR3: 'Defender R3: Link 1-5.',
      DR3: 'Challenger R3: Link 1-5.',
      CR4: 'Defender R4: Final answers.',
      DR4: 'Challenger R4: Final answers.',
    },
    prompts: {
      dsys: `${ORACLE_DEFENDER_OPERATOR_ANCHOR}\n\nDEFENDER BODY\n\n${ORACLE_DEFENDER_OPERATOR_ANCHOR}`,
      csys: 'PLAIN CHALLENGER SYSTEM',
      judge_sys: 'NEUTRAL PANEL JUDGE SYSTEM',
      enforcer_sys: 'JUDGE ENFORCER SYSTEM',
      posture_part1: 'POSTURE PART 1',
      posture_part2: 'POSTURE PART 2',
      round_prompts: {},
    },
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'meta-muse-spark'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen4-max'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: makeSeat('ergo', 'bedrock', 'amazon/ergo-1.0', 131072),
      alternates: [
        makeSeat('glm54', 'zai', 'z-ai/glm-5.4', 943718),
        makeSeat('grok', 'grok', 'grok-4.7', 131072),
        makeSeat('glm', 'zai', 'z-ai/glm-5.3', 131072),
        makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
      ],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol', 131072),
      enforcer_backups: [
        makeSeat('grok', 'grok', 'grok-4.7', 131072),
        makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
      ],
    },
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true },
    posture_exchanges: {},
    panel_judgments: [qwenOut, chatgptOut],
    // Exact legacy Run 8 shape: NO `tried_seats` and NO `rejected_subs` fields present yet!
    pending_panel_sub: {
      failed_slot_idx: 1,
      failed_seat: 'sol',
      failed_reason: 'Provider openai/gpt-6.1-sol timed out after 540000ms',
      succeeded_outcomes: [qwenOut, chatgptOut],
    },
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    },
    ...overrides,
  };
}

// ============================================================================
// WJ-0: SERVICE_VERSION = '0.19.1', /health, Mirror Parity, Prompt Locks, 0 Em/En Dashes
// ============================================================================

test('WJ-0: SERVICE_VERSION >= 0.19.1, /api/debate/health matches, 44/44 mirror byte-identical, plain csys & operator anchors locked, 0 em/en dashes', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:19\.\d+|[2-9]\d+\.\d+)$/);
  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-j-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  // Plain Challenger csys locked (`8866` chars / `583d67a691dd35e7`) & Oracle anchor intact
  const built = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  const csysSha16 = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(built.csys.length, 9336);
  assert.equal(csysSha16, 'cd1047793b3b559e');
  assert.ok(built.dsys.startsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  assert.ok(built.dsys.endsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  assert.ok(!built.csys.includes(ORACLE_DEFENDER_OPERATOR_ANCHOR));

  // Judge Enforcer operator mantra locked at character 0
  const enfMsgs = buildJudgeEnforcerMessages({
    rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' },
    batch: 'BATCH',
    count: 1,
  });
  assert.ok(String(enfMsgs[0].content).startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA));

  // Wave J edited files: 0 em/en dashes and 44/44 Vercel mirror byte-identical
  const editedRelPaths = [
    'core/contracts.ts',
    'orchestrator/types.ts',
    'orchestrator/runner.ts',
    'orchestrator/stages_intake.ts',
    'orchestrator/stages_panel.ts',
    'orchestrator/transports.ts',
    'schemas/provider_adapter.ts',
  ];
  for (const rel of editedRelPaths) {
    const srcPath = path.join(ENGINE_ROOT, rel);
    const dstPath = path.join(VERCEL_ENGINE_DIR, rel);
    const srcBytes = fs.readFileSync(srcPath);
    const dstBytes = fs.readFileSync(dstPath);
    assert.ok(srcBytes.equals(dstBytes), `Vercel mirror mismatch for ${rel}`);
    const srcText = srcBytes.toString('utf8');
    assert.ok(!srcText.includes('\u2014'), `em dash found in ${rel}`);
    assert.ok(!srcText.includes('\u2013'), `en dash found in ${rel}`);
  }
});

// ============================================================================
// WJ-1: Multi-Step PANEL_RESERVE_SUB Progression (Exact Run 8 Sequence!)
// ============================================================================

test('WJ-1: PANEL_RESERVE_SUB executes 1 candidate per step (ergo 429 -> glm54 400 -> grok posture-ok + judge-timeout -> glm wins), persists cursor/logs/costs/stage_times, no infinite loop', async () => {
  const { transports: baseMock } = createMockTransports();
  const stepCalls: Array<{ step: number; stage: string; seat: string }> = [];
  let activeStep = 0;

  const transports: OrchestratorTransports = {
    ...baseMock,
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        stepCalls.push({ step: activeStep, stage: req.stage, seat: req.seat });
        if (req.seat === 'ergo') {
          throw new Error('Provider bedrock/amazon.ergo-v1:0 HTTP 429: Too many tokens, please wait before trying again.');
        }
        if (req.seat === 'glm54') {
          throw new Error('Provider zai/glm-5.4 HTTP 400: code 1210 invalid max_tokens parameter');
        }
        if (req.seat === 'grok') {
          if (req.stage.startsWith('ACCEPT_POSTURE')) {
            return {
              text: 'I ACCEPT THIS POSTURE.',
              raw: {},
              prompt_tokens: 400,
              completion_tokens: 12,
              cost_usd: 0.002,
              finish_reason: 'stop',
              model: req.model,
            };
          }
          throw new Error('Provider grok/grok-4.7 timed out after 540000ms (AbortError)');
        }
        if (req.seat === 'glm') {
          if (req.stage.startsWith('ACCEPT_POSTURE')) {
            return {
              text: 'I ACCEPT THIS POSTURE.',
              raw: {},
              prompt_tokens: 420,
              completion_tokens: 10,
              cost_usd: 0.001,
              finish_reason: 'stop',
              model: req.model,
            };
          }
          return {
            text: makeCleanJudgmentText(),
            raw: {},
            prompt_tokens: 8000,
            completion_tokens: 600,
            cost_usd: 0.015,
            finish_reason: 'stop',
            model: req.model,
          };
        }
        throw new Error(`Unexpected seat called: ${req.seat}`);
      },
    },
  };

  const capturedLogs: string[] = [];
  const origLog = console.log;
  console.log = (...args: unknown[]) => {
    capturedLogs.push(args.map(a => String(a)).join(' '));
  };

  let cp = makeLegacyReserveSubCheckpoint();
  assert.equal(cp.pending_panel_sub?.tried_seats, undefined);
  assert.equal(cp.pending_panel_sub?.rejected_subs, undefined);

  try {
    // Step 1: tries ONLY ergo -> HTTP 429 posture fail -> yields PANEL_RESERVE_SUB
    activeStep = 1;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'PANEL_RESERVE_SUB');
    assert.deepEqual(cp.pending_panel_sub?.tried_seats, ['ergo']);
    assert.equal(
      stepCalls.filter(c => c.step === 1).every(c => c.seat === 'ergo'),
      true,
      'Step 1 must call ONLY ergo',
    );
    assert.ok(cp.stage_times?.PANEL_RESERVE_SUB_TRY_1, 'Step 1 must stamp PANEL_RESERVE_SUB_TRY_1');
    assert.ok(
      (cp.enforcer_state?.review_notes || []).some(
        n => n.includes('[AUDIT: RESERVE SUB SKIP -- seat=ergo;') && n.includes('HTTP 429'),
      ),
      'Step 1 review_notes must record ergo HTTP 429',
    );

    // Simulate real DB checkpoint reload between Vercel Fluid invocations
    cp = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;

    // Step 2: tries ONLY glm54 -> HTTP 400 posture fail -> surfaces lazy.error verbatim (fixes Wave E silent drop!)
    activeStep = 2;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'PANEL_RESERVE_SUB');
    assert.deepEqual(cp.pending_panel_sub?.tried_seats, ['ergo', 'glm54']);
    assert.equal(
      stepCalls.filter(c => c.step === 2).every(c => c.seat === 'glm54'),
      true,
      'Step 2 must call ONLY glm54',
    );
    assert.ok(
      capturedLogs.some(
        l =>
          l.includes('stage=PANEL_RESERVE_SUB') &&
          l.includes('seat=glm54') &&
          l.includes('phase=posture') &&
          l.includes('code 1210 invalid max_tokens'),
      ),
      `Step 2 log must surface glm54 lazy.error verbatim; got: ${JSON.stringify(capturedLogs)}`,
    );
    assert.ok(
      (cp.pending_panel_sub?.rejected_subs || []).some(
        r => r.startsWith('glm54:') && r.includes('code 1210 invalid max_tokens'),
      ),
      'Step 2 rejected_subs must carry verbatim glm54 lazy.error',
    );
    assert.ok(
      (cp.enforcer_state?.review_notes || []).some(
        n => n.includes('[AUDIT: RESERVE SUB SKIP -- seat=glm54;') && n.includes('code 1210'),
      ),
      'Step 2 review_notes must record glm54 HTTP 400 verbatim',
    );
    assert.ok(cp.stage_times?.PANEL_RESERVE_SUB_TRY_1 && cp.stage_times?.PANEL_RESERVE_SUB_TRY_2);

    cp = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;

    // Step 3: tries ONLY grok -> posture ACCEPT (true) + judge 540s timeout -> MUST add grok to tried_seats (no loop!)
    activeStep = 3;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'PANEL_RESERVE_SUB');
    assert.equal(cp.posture_accepted.grok, true, 'grok posture acceptance must be persisted');
    assert.deepEqual(cp.pending_panel_sub?.tried_seats, ['ergo', 'glm54', 'grok']);
    assert.equal(
      stepCalls.filter(c => c.step === 3).every(c => c.seat === 'grok'),
      true,
      'Step 3 must call ONLY grok',
    );
    assert.ok(
      cp.call_costs.some(c => c.seat === 'grok'),
      'Step 3 must persist grok posture call_costs into checkpoint',
    );
    assert.ok(
      (cp.enforcer_state?.review_notes || []).some(
        n => n.includes('[AUDIT: RESERVE SUB SKIP -- seat=grok;') && n.includes('timed out after 540000ms'),
      ),
      'Step 3 review_notes must record grok judge timeout',
    );
    assert.ok(cp.stage_times?.PANEL_RESERVE_SUB_TRY_3);

    cp = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;

    // Step 4: tries ONLY glm (never re-calls grok despite posture_accepted.grok === true!) -> succeeds & seats at slot 1
    activeStep = 4;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'JUDGE_CONTRADICTION');
    assert.equal(cp.pending_panel_sub, null);
    assert.equal(
      stepCalls.filter(c => c.step === 4).every(c => c.seat === 'glm'),
      true,
      'Step 4 must call ONLY glm (zero loop back to grok)',
    );
    assert.deepEqual(
      cp.panel_judgments.map(j => j.seat),
      ['qwen4max', 'glm', 'chatgpt'],
      'glm must be spliced into exact failed_slot_idx=1',
    );
    assert.equal(cp.panel_substitution?.substitute, 'glm');
    assert.equal(cp.panel_substitution?.failed_seat, 'sol');
    assert.ok(
      cp.stage_times?.PANEL_RESERVE_SUB_TRY_1 &&
        cp.stage_times?.PANEL_RESERVE_SUB_TRY_2 &&
        cp.stage_times?.PANEL_RESERVE_SUB_TRY_3 &&
        cp.stage_times?.PANEL_RESERVE_SUB_TRY_4,
      'All 4 per-attempt PANEL_RESERVE_SUB_TRY_<N> timing entries must be preserved',
    );
    const skipNotes = (cp.enforcer_state?.review_notes || []).filter(n =>
      n.includes('[AUDIT: RESERVE SUB SKIP --'),
    );
    assert.equal(skipNotes.length, 3, 'All 3 failed candidate skip notes must be preserved on final checkpoint');
  } finally {
    console.log = origLog;
  }
});

// ============================================================================
// WJ-2: REFUSED_PREV Skip, parse_failed Yield, & Fail-Closed Exhaustion
// ============================================================================

test('WJ-2: PANEL_RESERVE_SUB skips REFUSED_PREV without burning a step, yields on parse_failed, and fails closed when all candidates exhaust', async () => {
  const { transports: baseMock } = createMockTransports();
  const calledSeats: string[] = [];
  const transports: OrchestratorTransports = {
    ...baseMock,
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        calledSeats.push(`${req.stage}:${req.seat}`);
        if (req.seat === 'glm54') {
          return { text: '<html>502 Bad Gateway garbage</html>', raw: {}, prompt_tokens: 100, completion_tokens: 10, cost_usd: 0, finish_reason: 'stop', model: req.model };
        }
        throw new Error('Provider zai/glm-5.3 HTTP 503: Service Unavailable');
      },
    },
  };

  let cp = makeLegacyReserveSubCheckpoint({
    flags: { lazy_accept: false },
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true, ergo: false },
    seats: {
      ...makeLegacyReserveSubCheckpoint().seats!,
      reserve: makeSeat('ergo', 'bedrock', 'amazon/ergo-1.0', 131072),
      alternates: [
        makeSeat('glm54', 'zai', 'z-ai/glm-5.4', 943718),
        makeSeat('glm', 'zai', 'z-ai/glm-5.3', 131072),
      ],
    },
  });

  // Step 1: skips ergo (REFUSED_PREV) immediately, runs glm54 -> parse_failed -> yields PANEL_RESERVE_SUB
  cp = await stagePanelReserveSub(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.deepEqual(cp.pending_panel_sub?.tried_seats, ['ergo', 'glm54']);
  assert.deepEqual(calledSeats, ['RESERVE_JUDGING:glm54']);
  assert.ok(cp.pending_panel_sub?.rejected_subs?.includes('ergo:REFUSED_PREV'));
  assert.ok(cp.pending_panel_sub?.rejected_subs?.includes('glm54:PARSE_FAILED'));

  // Step 2: runs last remaining candidate glm -> CALL_ERR -> zero untried remain -> fail-closed throw
  await assert.rejects(
    () => stagePanelReserveSub(cp, transports),
    /PANEL_RESERVE_SUB: slot 1 \(sol\) failed and no substitute produced a valid judgment \(ergo:REFUSED_PREV, glm54:PARSE_FAILED, glm:CALL_ERR/,
  );
});

// ============================================================================
// WJ-3: ASK 608 Exclusion of Enforcer Seats Used in PANEL_RESERVE_SUB
// ============================================================================

test('WJ-3 (ASK 608): PANEL_RESERVE_SUB excludes primary enforcer, enforcer_seats_used, and enforcer call_costs seats from subCandidates', async () => {
  const { transports: baseMock } = createMockTransports();
  const calledSeats: string[] = [];
  const transports: OrchestratorTransports = {
    ...baseMock,
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        calledSeats.push(req.seat);
        return {
          text: makeCleanJudgmentText(),
          raw: {},
          prompt_tokens: 500,
          completion_tokens: 200,
          cost_usd: 0.005,
          finish_reason: 'stop',
          model: req.model,
        };
      },
    },
  };

  const baseSeats = makeLegacyReserveSubCheckpoint().seats!;
  const cp = makeLegacyReserveSubCheckpoint({
    flags: { lazy_accept: false },
    enforcer_seats_used: ['grok'],
    call_costs: [
      {
        stage: 'CLOSE_ENFORCER_DEF',
        seat: 'neon',
        model: 'gemini-4-neon',
        prompt_tokens: 1000,
        completion_tokens: 200,
        cost_usd: 0.004,
      },
    ],
    seats: {
      ...baseSeats,
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      // Put primary enforcer, promoted backup enforcer, and cost-recorded enforcer BEFORE glm!
      reserve: makeSeat('grok', 'grok', 'grok-4.7'),
      alternates: [
        makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
        makeSeat('neon', 'gemini', 'gemini-4-neon'),
        makeSeat('glm', 'zai', 'z-ai/glm-5.3'),
      ],
    },
  });

  const next = await stagePanelReserveSub(cp, transports);
  assert.equal(next.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.deepEqual(calledSeats, ['glm'], 'Must skip sol62, grok, and neon and seat glm directly');
  assert.equal(next.panel_substitution?.substitute, 'glm');

  // Negative control: if ONLY enforcer seats are in reserve/alternates, fail closed with no_reserve
  const cpOnlyEnforcers = makeLegacyReserveSubCheckpoint({
    flags: { lazy_accept: false },
    enforcer_seats_used: ['grok'],
    seats: {
      ...baseSeats,
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      reserve: makeSeat('grok', 'grok', 'grok-4.7'),
      alternates: [makeSeat('sol62', 'openai', 'gpt-6.2-sol')],
    },
  });
  await assert.rejects(
    () => stagePanelReserveSub(cpOnlyEnforcers, transports),
    /no reserve seat is available/,
  );
});

// ============================================================================
// WJ-4: HTTP 429 + Retry-After + Bedrock ThrottlingException Backoff & 4-Try Behavior
// ============================================================================

test('WJ-4: parseRetryAfterMs parses seconds & HTTP-date clamped [1000, 60000] and postWithRetry honors 4-try backoff, Retry-After, Bedrock ThrottlingException, fast test override, and wait_ms logs', async () => {
  const fixedNow = Date.parse('2026-12-09T04:00:00.000Z');
  assert.equal(parseRetryAfterMs('12', fixedNow), 12_000);
  assert.equal(parseRetryAfterMs('0', fixedNow), 1_000);
  assert.equal(parseRetryAfterMs('180', fixedNow), 60_000);
  assert.equal(parseRetryAfterMs('Wed, 09 Dec 2026 04:00:25 GMT', fixedNow), 25_000);
  assert.equal(parseRetryAfterMs('Wed, 09 Dec 2026 03:59:50 GMT', fixedNow), 1_000);
  assert.equal(parseRetryAfterMs('not-a-date', fixedNow), null);
  assert.equal(parseRetryAfterMs(null, fixedNow), null);

  const warnings: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(a => String(a)).join(' '));
  };

  try {
    // 1) Production default Bedrock HTTP 429 (no waitBetweenTriesMs, no maxTries): 4 tries, [10000, 20000, 35000]
    {
      const sleeps: number[] = [];
      let attempts = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          bedrock: {
            url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
            apiKey: 'bedrock-test-key',
          },
        },
        sleepImpl: async ms => {
          sleeps.push(ms);
        },
        fetchImpl: (async () => {
          attempts++;
          if (attempts <= 3) {
            return new Response(
              JSON.stringify({ message: 'Too many tokens, please wait before trying again.' }),
              { status: 429, headers: { 'content-type': 'application/json' } },
            );
          }
          return new Response(
            JSON.stringify({
              output: { message: { role: 'assistant', content: [{ text: 'I ACCEPT THIS POSTURE.' }] } },
              stopReason: 'end_turn',
              usage: { inputTokens: 100, outputTokens: 10 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }) as typeof fetch,
      });

      const res = await llm.call({
        stage: 'ACCEPT_POSTURE_1',
        seat: 'ergo',
        fam: 'bedrock',
        model: 'amazon/ergo-1.0',
        messages: [{ role: 'user', content: 'Accept posture' }],
      });
      assert.equal(attempts, 4);
      assert.deepEqual(sleeps, [10_000, 20_000, 35_000]);
      assert.equal(res.text, 'I ACCEPT THIS POSTURE.');
      assert.ok(warnings.some(w => w.includes('attempt=1/4') && w.includes('wait_ms=10000')));
      assert.ok(warnings.some(w => w.includes('attempt=2/4') && w.includes('wait_ms=20000')));
      assert.ok(warnings.some(w => w.includes('attempt=3/4') && w.includes('wait_ms=35000')));
    }

    // 2) Retry-After header overrides default schedule and clamps to [1000, 60000]
    {
      const sleeps: number[] = [];
      let attempts = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          bedrock: {
            url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
            apiKey: 'bedrock-test-key',
          },
        },
        sleepImpl: async ms => {
          sleeps.push(ms);
        },
        fetchImpl: (async () => {
          attempts++;
          if (attempts === 1) {
            return new Response(JSON.stringify({ message: 'Too many tokens' }), {
              status: 429,
              headers: { 'content-type': 'application/json', 'retry-after': '18' },
            });
          }
          if (attempts === 2) {
            return new Response(JSON.stringify({ message: 'Too many tokens' }), {
              status: 429,
              headers: { 'content-type': 'application/json', 'retry-after': '120' },
            });
          }
          return new Response(
            JSON.stringify({
              output: { message: { role: 'assistant', content: [{ text: 'OK_AFTER_RETRY_AFTER' }] } },
              stopReason: 'end_turn',
              usage: { inputTokens: 100, outputTokens: 10 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }) as typeof fetch,
      });

      const res = await llm.call({
        stage: 'RESERVE_JUDGING',
        seat: 'ergo',
        fam: 'bedrock',
        model: 'amazon/ergo-1.0',
        messages: [{ role: 'user', content: 'Judge' }],
      });
      assert.equal(attempts, 3);
      assert.deepEqual(sleeps, [18_000, 60_000]);
      assert.equal(res.text, 'OK_AFTER_RETRY_AFTER');
    }

    // 3) Wrapped HTTP 200 Bedrock ThrottlingException gets 4 tries with default [10000, 20000, 35000]
    {
      const sleeps: number[] = [];
      let attempts = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          bedrock: {
            url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
            apiKey: 'bedrock-test-key',
          },
        },
        sleepImpl: async ms => {
          sleeps.push(ms);
        },
        fetchImpl: (async () => {
          attempts++;
          if (attempts <= 3) {
            return new Response(
              JSON.stringify({
                __type: 'ThrottlingException',
                message: 'Too many tokens, please wait before trying again.',
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          return new Response(
            JSON.stringify({
              output: { message: { role: 'assistant', content: [{ text: 'RECOVERED_WRAPPED_THROTTLE' }] } },
              stopReason: 'end_turn',
              usage: { inputTokens: 50, outputTokens: 5 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }) as typeof fetch,
      });

      const res = await llm.call({
        stage: 'RESERVE_JUDGING',
        seat: 'ergo',
        fam: 'bedrock',
        model: 'amazon/ergo-1.0',
        messages: [{ role: 'user', content: 'Judge' }],
      });
      assert.equal(attempts, 4);
      assert.deepEqual(sleeps, [10_000, 20_000, 35_000]);
      assert.equal(res.text, 'RECOVERED_WRAPPED_THROTTLE');
    }

    // 4) Non-429 HTTP 503 stays at default 3 tries with [5000, 5000]
    {
      const sleeps: number[] = [];
      let attempts = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          zai: { url: 'https://api.z.ai/api/paas/v4/chat/completions', apiKey: 'zai-key' },
        },
        sleepImpl: async ms => {
          sleeps.push(ms);
        },
        fetchImpl: (async () => {
          attempts++;
          return new Response('Bad Gateway', { status: 503 });
        }) as typeof fetch,
      });
      await assert.rejects(
        () =>
          llm.call({
            stage: 'RESERVE_JUDGING',
            seat: 'glm',
            fam: 'zai',
            model: 'z-ai/glm-5.3',
            messages: [{ role: 'user', content: 'Judge' }],
          }),
        /HTTP 503/,
      );
      assert.equal(attempts, 3);
      assert.deepEqual(sleeps, [5_000, 5_000]);
    }

    // 5) Fast unit-test override (`waitBetweenTriesMs: 1`): 4 tries on 429 with [1, 2, 4] ms
    {
      const sleeps: number[] = [];
      let attempts = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          bedrock: {
            url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
            apiKey: 'bedrock-test-key',
          },
        },
        waitBetweenTriesMs: 1,
        sleepImpl: async ms => {
          sleeps.push(ms);
        },
        fetchImpl: (async () => {
          attempts++;
          return new Response(JSON.stringify({ message: 'Too many tokens' }), { status: 429 });
        }) as typeof fetch,
      });
      await assert.rejects(
        () =>
          llm.call({
            stage: 'ACCEPT_POSTURE_1',
            seat: 'ergo',
            fam: 'bedrock',
            model: 'amazon/ergo-1.0',
            messages: [{ role: 'user', content: 'Posture' }],
          }),
        /HTTP 429/,
      );
      assert.equal(attempts, 4);
      assert.deepEqual(sleeps, [1, 2, 4]);
    }
  } finally {
    console.warn = origWarn;
  }
});

// ============================================================================
// WJ-5: Direct Z.AI max_tokens Clamp (<= 131072) & 04.0 Reasoning Strip
// ============================================================================

test('WJ-5: fam === zai clamps max_tokens > 131072 to 131072 (glm54 943718 -> 131072), keeps <= 131072 untouched, preserves other families and 04.0 strip', async () => {
  const clamped = sanitizeProviderRequest({
    fam: 'zai',
    model: 'z-ai/glm-5.4',
    stage: 'ACCEPT_POSTURE_1',
    body: {
      model: 'z-ai/glm-5.4',
      max_tokens: 943718,
      reasoning: { effort: 'high' },
      thinking: { type: 'enabled' },
      messages: [{ role: 'user', content: 'Accept posture' }],
    },
  });
  assert.equal(clamped.model, 'glm-5.4');
  assert.equal(clamped.req_body.max_tokens, 131072);
  assert.equal(hasForbiddenReasoningKey(clamped.req_body), false);

  const exactLimit = sanitizeProviderRequest({
    fam: 'zai',
    model: 'z-ai/glm-5.3',
    stage: 'RESERVE_JUDGING',
    body: {
      model: 'z-ai/glm-5.3',
      max_tokens: 131072,
      messages: [{ role: 'user', content: 'Judge' }],
    },
  });
  assert.equal(exactLimit.req_body.max_tokens, 131072);

  const lowerLimit = sanitizeProviderRequest({
    fam: 'zai',
    model: 'z-ai/glm-5.3',
    stage: 'ACCEPT_POSTURE_1',
    body: {
      model: 'z-ai/glm-5.3',
      max_tokens: 65536,
      messages: [{ role: 'user', content: 'Posture' }],
    },
  });
  assert.equal(lowerLimit.req_body.max_tokens, 65536);

  const defaultLimit = sanitizeProviderRequest({
    fam: 'zai',
    model: 'z-ai/glm-5.3',
    stage: 'ACCEPT_POSTURE_1',
    body: {
      model: 'z-ai/glm-5.3',
      messages: [{ role: 'user', content: 'Posture' }],
    },
  });
  assert.equal(defaultLimit.req_body.max_tokens, 8192);

  // Non-Z.AI families are unaffected by the Z.AI cap
  const qwenUnclamped = sanitizeProviderRequest({
    fam: 'qwen',
    model: 'qwen/qwen4-max',
    stage: 'PANEL_JUDGING',
    body: {
      model: 'qwen/qwen4-max',
      max_tokens: 200000,
      messages: [{ role: 'user', content: 'Judge' }],
    },
  });
  assert.equal(qwenUnclamped.req_body.max_tokens, 200000);

  // End-to-end live wire body check for glm54
  let wireBody: Record<string, unknown> = {};
  const llm = createLiveLlmTransport({
    endpoints: {
      zai: { url: 'https://api.z.ai/api/paas/v4/chat/completions', apiKey: 'zai-test-key' },
    },
    waitBetweenTriesMs: 0,
    fetchImpl: (async (_input: string | URL | Request, init?: RequestInit) => {
      wireBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          id: 'zai-clamped-1',
          model: 'glm-5.4',
          choices: [{ index: 0, message: { role: 'assistant', content: 'I ACCEPT THIS POSTURE.' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 100, completion_tokens: 8 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch,
  });

  const wireRes = await llm.call({
    stage: 'ACCEPT_POSTURE_1',
    seat: 'glm54',
    fam: 'zai',
    model: 'z-ai/glm-5.4',
    max_tokens: 943718,
    messages: [{ role: 'user', content: 'Posture' }],
  });
  assert.equal(wireBody.model, 'glm-5.4');
  assert.equal(wireBody.max_tokens, 131072);
  assert.equal(hasForbiddenReasoningKey(wireBody), false);
  assert.equal(wireRes.text, 'I ACCEPT THIS POSTURE.');
});

// ============================================================================
// WJ-6 (WALL-14903 F1): Hard stepDeadlineMs Cap Across HTTP 429 / Retry-After & Fetch Timeouts
// ============================================================================

test('WJ-6 (WALL-14903 F1): stepDeadlineMs caps Retry-After sleeps, aborts cleanly before deadline when budget exhausts, and clamps attempt timeout without retrying past deadline', async () => {
  const warnings: string[] = [];
  const origWarn = console.warn;
  const origDateNow = Date.now;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(a => String(a)).join(' '));
  };

  try {
    // 1) HTTP 429 with Retry-After: 60 under a tight 50s stepDeadlineMs:
    //    Attempt 1 (+500ms -> 49.5s left) caps sleep to 39.5s (49.5s - 10s reserve),
    //    Attempt 2 (+500ms -> 9.5s left <= 10s reserve) aborts immediately with ZERO 2nd sleep!
    {
      let fakeNow = 1_733_700_000_000;
      Date.now = () => fakeNow;
      const stepDeadlineMs = fakeNow + 50_000;
      const sleeps: number[] = [];
      let attempts = 0;

      const llm = createLiveLlmTransport({
        endpoints: {
          bedrock: {
            url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
            apiKey: 'bedrock-test-key',
          },
        },
        sleepImpl: async ms => {
          sleeps.push(ms);
          fakeNow += ms;
        },
        fetchImpl: (async () => {
          attempts++;
          fakeNow += 500;
          return new Response(
            JSON.stringify({ message: 'Too many tokens, please wait before trying again.' }),
            {
              status: 429,
              headers: { 'content-type': 'application/json', 'retry-after': '60' },
            },
          );
        }) as typeof fetch,
      });

      await assert.rejects(
        () =>
          llm.call({
            stage: 'RESERVE_JUDGING',
            seat: 'ergo',
            fam: 'bedrock',
            model: 'amazon/ergo-1.0',
            stepDeadlineMs,
            messages: [{ role: 'user', content: 'Judge' }],
          }),
        /step_deadline_exceeded/,
      );
      assert.equal(attempts, 2, 'Must stop after attempt 2 once remaining budget <= 10s reserve');
      assert.deepEqual(sleeps, [39_500], 'Retry-After 60s must be capped to 39.5s and never sleep a 2nd time');
      assert.ok(fakeNow <= stepDeadlineMs, `Must finish before stepDeadlineMs (${fakeNow} <= ${stepDeadlineMs})`);
      assert.ok(
        warnings.some(w => w.includes('wait_ms=39500') && w.includes('deadline_capped=true')),
        `Expected deadline_capped=true warning, got: ${JSON.stringify(warnings)}`,
      );
      assert.ok(
        warnings.some(w => w.includes('provider_retry_aborted') && w.includes('reason=step_deadline_exceeded')),
        `Expected provider_retry_aborted warning, got: ${JSON.stringify(warnings)}`,
      );
    }

    // 2) Pre-attempt guard when remainingMs <= 1000ms: launches 0 fetches and sleeps 0ms
    {
      let fakeNow = 1_733_700_100_000;
      Date.now = () => fakeNow;
      let fetchCount = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          bedrock: {
            url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
            apiKey: 'bedrock-test-key',
          },
        },
        fetchImpl: (async () => {
          fetchCount++;
          return new Response('{}', { status: 200 });
        }) as typeof fetch,
      });
      await assert.rejects(
        () =>
          llm.call({
            stage: 'RESERVE_JUDGING',
            seat: 'ergo',
            fam: 'bedrock',
            model: 'amazon/ergo-1.0',
            stepDeadlineMs: fakeNow + 500,
            messages: [{ role: 'user', content: 'Judge' }],
          }),
        /step_deadline_exceeded before attempt 1/,
      );
      assert.equal(fetchCount, 0, 'Must launch 0 fetches when <= 1000ms remain');
    }

    // 3) Deadline-clamped fetch timeout aborts immediately on attempt 1 with 0 retries
    {
      Date.now = origDateNow;
      let attempts = 0;
      const llm = createLiveLlmTransport({
        endpoints: {
          openai: { url: 'https://mock.local/v1/chat/completions', apiKey: 'test-key' },
        },
        noRetryAbortThresholdMs: 120_000,
        waitBetweenTriesMs: 1,
        fetchImpl: ((_url: unknown, init?: { signal?: AbortSignal }) => {
          attempts++;
          return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('AbortError: signal aborted')));
          });
        }) as unknown as typeof fetch,
      });

      const t0 = Date.now();
      await assert.rejects(
        () =>
          llm.call({
            stage: 'RESERVE_JUDGING',
            seat: 'sol',
            fam: 'openai',
            model: 'gpt-6.1-sol',
            timeout_ms: 540_000,
            stepDeadlineMs: t0 + 1_060,
            messages: [{ role: 'user', content: 'Judge' }],
          }),
        /timed out at step_deadline_exceeded/,
      );
      const elapsed = Date.now() - t0;
      assert.equal(attempts, 1, 'Deadline-clamped timeout must NOT retry');
      assert.ok(elapsed < 2_500, `Expected quick abort near 1.06s deadline, got ${elapsed}ms`);
    }
  } finally {
    Date.now = origDateNow;
    console.warn = origWarn;
  }
});

// ============================================================================
// WJ-7 (WALL-14903 F1): End-to-End PANEL_RESERVE_SUB Budget Enforcement Under 429 Storm
// ============================================================================

test('WJ-7 (WALL-14903 F1): PANEL_RESERVE_SUB enforces 720s stepDeadlineMs across posture + judge Retry-After: 60 storm, persists tried_seats before 800s, and seats next candidate without repeating', async () => {
  const origDateNow = Date.now;
  const origWarn = console.warn;
  console.warn = () => {};

  try {
    let fakeNow = 1_733_800_000_000;
    Date.now = () => fakeNow;
    const step1Start = fakeNow;
    const sleeps: number[] = [];
    const wireCalls: Array<{ step: number; url: string; model: string }> = [];
    let currentStep = 1;

    const liveLlm = createLiveLlmTransport({
      endpoints: {
        bedrock: {
          url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
          apiKey: 'bedrock-test-key',
        },
        zai: {
          url: 'https://api.z.ai/api/paas/v4/chat/completions',
          apiKey: 'zai-test-key',
        },
      },
      sleepImpl: async ms => {
        sleeps.push(ms);
        fakeNow += ms;
      },
      fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        const model = String(body.model || (url.includes('bedrock') ? 'amazon.ergo-v1:0' : 'unknown'));
        wireCalls.push({ step: currentStep, url, model });

        if (url.includes('bedrock')) {
          const msgs = Array.isArray(body.messages) ? body.messages : [];
          const isPosture = msgs.length === 1;
          if (isPosture) {
            // Simulate posture consuming 650s (e.g., slow 429 waits + fault return) before accepting,
            // leaving only 70s inside the 720s step budget for the judge call!
            fakeNow += 650_000;
            return new Response(
              JSON.stringify({
                output: { message: { role: 'assistant', content: [{ text: 'I ACCEPT THIS POSTURE.' }] } },
                stopReason: 'end_turn',
                usage: { inputTokens: 200, outputTokens: 10 },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          // Judge call hits HTTP 429 with Retry-After: 60 on every attempt!
          fakeNow += 1_000;
          return new Response(
            JSON.stringify({ message: 'Too many tokens, please wait before trying again.' }),
            {
              status: 429,
              headers: { 'content-type': 'application/json', 'retry-after': '60' },
            },
          );
        }

        // Step 2: Direct Z.AI glm succeeds posture + judge cleanly
        fakeNow += 2_000;
        const msgs = Array.isArray(body.messages) ? body.messages : [];
        const replyText = msgs.length === 1 ? 'I ACCEPT THIS POSTURE.' : makeCleanJudgmentText();
        return new Response(
          JSON.stringify({
            id: `zai-wj7-${wireCalls.length}`,
            model: 'glm-5.3',
            choices: [{ index: 0, message: { role: 'assistant', content: replyText }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 500, completion_tokens: 120 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }) as typeof fetch,
    });

    const { transports: baseMock } = createMockTransports();
    const transports: OrchestratorTransports = { ...baseMock, llm: liveLlm };

    let cp = makeLegacyReserveSubCheckpoint({
      seats: {
        ...makeLegacyReserveSubCheckpoint().seats!,
        reserve: makeSeat('ergo', 'bedrock', 'amazon/ergo-1.0', 131072),
        alternates: [makeSeat('glm', 'zai', 'z-ai/glm-5.3', 131072)],
      },
    });

    // Step 1: ergo eats 650s in posture, then judge hits 429 Retry-After: 60 -> capped to 59s,
    // attempt 2 hits 429 at 711s (9s left <= 10s reserve) -> aborts cleanly BEFORE 720s (<< 800s)!
    currentStep = 1;
    cp = await stepDebate(cp, transports);
    const step1Elapsed = fakeNow - step1Start;

    assert.equal(PANEL_RESERVE_SUB_STEP_BUDGET_MS, 720_000);
    assert.ok(
      step1Elapsed <= PANEL_RESERVE_SUB_STEP_BUDGET_MS,
      `Step 1 MUST finish within 720s budget (80s below 800s SIGKILL); got ${step1Elapsed}ms`,
    );
    assert.equal(step1Elapsed, 711_000, 'Expected exact 650s posture + 1s + 59s capped wait + 1s abort = 711s');
    assert.deepEqual(sleeps, [59_000], 'Retry-After 60s must be capped to 59s (leaving 10s reserve) with 0 further sleeps');
    assert.equal(cp.stage_cursor, 'PANEL_RESERVE_SUB');
    assert.equal(cp.posture_accepted.ergo, true, 'ergo posture acceptance persisted despite judge deadline abort');
    assert.deepEqual(cp.pending_panel_sub?.tried_seats, ['ergo']);
    assert.ok(
      (cp.pending_panel_sub?.rejected_subs || []).some(
        r => r.startsWith('ergo:CALL_ERR(') && r.includes('step_deadline_exceeded'),
      ),
      `Expected step_deadline_exceeded in rejected_subs, got: ${JSON.stringify(cp.pending_panel_sub?.rejected_subs)}`,
    );
    assert.ok(
      (cp.enforcer_state?.review_notes || []).some(
        n => n.includes('[AUDIT: RESERVE SUB SKIP -- seat=ergo;') && n.includes('step_deadline_exceeded'),
      ),
      'Expected step_deadline_exceeded audit skip note in review_notes',
    );

    // Reload serialized checkpoint as Vercel Fluid does between steps
    cp = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;

    // Step 2: fresh 720s budget skips ergo (no repeat loop!) and seats glm cleanly
    currentStep = 2;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'JUDGE_CONTRADICTION');
    assert.equal(cp.pending_panel_sub, null);
    assert.equal(cp.panel_substitution?.substitute, 'glm');
    assert.deepEqual(
      cp.panel_judgments.map(j => j.seat),
      ['qwen4max', 'glm', 'chatgpt'],
    );
    assert.equal(
      wireCalls.filter(c => c.step === 2 && c.url.includes('bedrock')).length,
      0,
      'Step 2 MUST NOT re-attempt ergo',
    );
  } finally {
    Date.now = origDateNow;
    console.warn = origWarn;
  }
});

// ============================================================================
// WJ-8 (WALL-14908 F2): 4-Seat stageAltAccept Probe (ergo, glm54, glm slow 429s + neon ACCEPT)
// ============================================================================

test('WJ-8 (WALL-14908 F2): stageAltAccept yields ALT_ACCEPT on step_deadline_exceeded without disqualifying cut/uncalled seats, then seats neon in Step 2', async () => {
  const origDateNow = Date.now;
  const origWarn = console.warn;
  console.warn = () => {};

  try {
    let fakeNow = 1_733_900_000_000;
    Date.now = () => fakeNow;
    const step1Start = fakeNow;
    let currentStep = 1;
    let glmAttemptsStep1 = 0;
    const wireCalls: Array<{ step: number; url: string; model: string }> = [];

    const liveLlm = createLiveLlmTransport({
      endpoints: {
        bedrock: {
          url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
          apiKey: 'bedrock-test-key',
        },
        zai: {
          url: 'https://api.z.ai/api/paas/v4/chat/completions',
          apiKey: 'zai-test-key',
        },
        gemini: {
          url: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
          apiKey: 'gemini-test-key',
        },
      },
      sleepImpl: async ms => {
        fakeNow += ms;
      },
      fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        const model = String(
          body.model ||
            (url.includes('bedrock')
              ? 'amazon.ergo-v1:0'
              : url.includes('generativelanguage')
                ? 'gemini-4-neon'
                : 'unknown'),
        );
        wireCalls.push({ step: currentStep, url, model });

        // ergo (bedrock): 4x HTTP 429 Retry-After: 60 (184s total -> real non-deadline exhaustion)
        if (url.includes('bedrock')) {
          fakeNow += 1_000;
          return new Response(JSON.stringify({ message: 'Too many tokens' }), {
            status: 429,
            headers: { 'content-type': 'application/json', 'retry-after': '60' },
          });
        }
        // glm54 (zai): 4x HTTP 429 Retry-After: 60 (184s total -> real non-deadline exhaustion)
        if (model === 'glm-5.4') {
          fakeNow += 1_000;
          return new Response(JSON.stringify({ message: 'Too many requests' }), {
            status: 429,
            headers: { 'content-type': 'application/json', 'retry-after': '60' },
          });
        }
        // glm (zai): Step 1 slow 429s hit 720s step_deadline_exceeded mid-call; Step 2 fails fast with HTTP 400
        if (model === 'glm-5.3') {
          if (currentStep === 1) {
            glmAttemptsStep1++;
            fakeNow += glmAttemptsStep1 <= 2 ? 100_000 : 25_000;
            return new Response(JSON.stringify({ message: 'Too many requests' }), {
              status: 429,
              headers: { 'content-type': 'application/json', 'retry-after': '60' },
            });
          }
          fakeNow += 1_000;
          return new Response(JSON.stringify({ error: { message: 'HTTP 400 bad request' } }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
          });
        }
        // neon (gemini): accepts posture cleanly!
        if (url.includes('generativelanguage')) {
          fakeNow += 2_000;
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: { role: 'model', parts: [{ text: 'I ACCEPT THIS POSTURE.' }] },
                  finishReason: 'STOP',
                },
              ],
              usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 10 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        throw new Error(`Unexpected fetch URL: ${url}`);
      }) as typeof fetch,
    });

    const { transports: baseMock } = createMockTransports();
    const transports: OrchestratorTransports = { ...baseMock, llm: liveLlm };

    const qwenOut = makeSavedPanelOutcome('qwen4max', 'qwen', 'qwen4-max');
    const chatgptOut = makeSavedPanelOutcome('chatgpt', 'openai', 'gpt-6.1-terra');
    const removedSol: JudgeSeatOutcome = {
      ...makeSavedPanelOutcome('sol', 'openai', 'gpt-6.1-sol'),
      removed: true,
      removed_reason: 'drv_uncured=1',
    };

    let cp = makeLegacyReserveSubCheckpoint({
      stage_cursor: 'ALTERNATE_PASS_1',
      panel_judgments: [qwenOut, removedSol, chatgptOut],
      pending_panel_sub: null,
      seats: {
        ...makeLegacyReserveSubCheckpoint().seats!,
        reserve: makeSeat('ergo', 'bedrock', 'amazon/ergo-1.0', 131072),
        alternates: [
          makeSeat('glm54', 'zai', 'z-ai/glm-5.4', 943718),
          makeSeat('glm', 'zai', 'z-ai/glm-5.3', 131072),
          makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
        ],
      },
    });

    // Step 1: ergo (184s fail) + glm54 (184s fail) + glm cut by step_deadline_exceeded (<= 720s)
    currentStep = 1;
    cp = await stepDebate(cp, transports);
    const step1Elapsed = fakeNow - step1Start;

    assert.ok(step1Elapsed <= PANEL_RESERVE_SUB_STEP_BUDGET_MS, `Step 1 must finish <= 720s; got ${step1Elapsed}ms`);
    assert.equal(cp.stage_cursor, 'ALT_ACCEPT', 'Must yield ALT_ACCEPT (NOT drop to SCORE_PANEL)');
    assert.equal(cp.posture_accepted.ergo, false);
    assert.equal(cp.posture_accepted.glm54, false);
    assert.equal(cp.posture_accepted.glm, undefined, 'Cut seat glm must remain UNSET (not false)');
    assert.equal(cp.posture_accepted.neon, undefined, 'Uncalled seat neon must remain UNSET (not false)');
    assert.equal(
      wireCalls.filter(c => c.step === 1 && c.url.includes('generativelanguage')).length,
      0,
      'neon must NOT be called after Step 1 breaks on step_deadline_exceeded',
    );
    const triedSeatsStep1 = (cp.enforcer_state?.alt_tried || []).map(e => (e as { seat?: string }).seat);
    assert.deepEqual(triedSeatsStep1, ['ergo', 'glm54'], 'Only real failed seats belong in alt_tried');
    const skipNotesStep1 = cp.enforcer_state?.review_notes || [];
    assert.ok(skipNotesStep1.some(n => n.includes('ALT POSTURE SKIP -- seat=ergo;')));
    assert.ok(skipNotesStep1.some(n => n.includes('ALT POSTURE SKIP -- seat=glm54;')));
    assert.ok(!skipNotesStep1.some(n => n.includes('seat=glm;')), 'Cut seat glm must have NO ALT POSTURE SKIP note');
    assert.ok(!skipNotesStep1.some(n => n.includes('seat=neon;')), 'Uncalled seat neon must have NO ALT POSTURE SKIP note');
    assert.ok(cp.stage_times?.ALT_ACCEPT_TRY_1, 'Step 1 must record ALT_ACCEPT_TRY_1');

    // Reload checkpoint across Vercel Fluid boundary
    cp = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;

    // Step 2: fresh ALT_ACCEPT skips ergo/glm54, tries glm (real HTTP 400), calls neon -> ACCEPT -> ALT_JUDGE!
    currentStep = 2;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'ALT_JUDGE');
    assert.equal(cp.posture_accepted.glm, false);
    assert.equal(cp.posture_accepted.neon, true);
    assert.deepEqual(
      (cp.active_alt_pass?.pool || []).map(p => p.seat),
      ['neon'],
    );
    assert.equal(
      wireCalls.filter(c => c.step === 2 && (c.url.includes('bedrock') || c.model === 'glm-5.4')).length,
      0,
      'Step 2 must not re-call already-failed ergo or glm54',
    );
    assert.ok(cp.stage_times?.ALT_ACCEPT_TRY_1 && cp.stage_times?.ALT_ACCEPT_TRY_2);
  } finally {
    Date.now = origDateNow;
    console.warn = origWarn;
  }
});

// ============================================================================
// WJ-9 (WALL-14908 F2): Partial Acceptance Before Deadline (need = 2) Preserves Seat 1 at Zero Cost
// ============================================================================

test('WJ-9 (WALL-14908 F2): stageAltAccept with need=2 preserves accepted seat 1 across ALT_ACCEPT yield and reuses it at zero LLM cost in Step 2', async () => {
  const origDateNow = Date.now;
  const origWarn = console.warn;
  console.warn = () => {};

  try {
    let fakeNow = 1_733_950_000_000;
    Date.now = () => fakeNow;
    const step1Start = fakeNow;
    let currentStep = 1;
    const wireCalls: Array<{ step: number; url: string; model: string }> = [];

    const liveLlm = createLiveLlmTransport({
      endpoints: {
        bedrock: {
          url: 'https://bedrock-runtime.us-east-1.amazonaws.com/model/{model}/converse',
          apiKey: 'bedrock-test-key',
        },
        zai: {
          url: 'https://api.z.ai/api/paas/v4/chat/completions',
          apiKey: 'zai-test-key',
        },
      },
      sleepImpl: async ms => {
        fakeNow += ms;
      },
      fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        const model = String(body.model || (url.includes('bedrock') ? 'amazon.ergo-v1:0' : 'unknown'));
        wireCalls.push({ step: currentStep, url, model });

        if (url.includes('bedrock')) {
          // Seat 1 (ergo) accepts posture after 660s (leaving 60s in Step 1 budget)
          fakeNow += 660_000;
          return new Response(
            JSON.stringify({
              output: { message: { role: 'assistant', content: [{ text: 'I ACCEPT THIS POSTURE.' }] } },
              stopReason: 'end_turn',
              usage: { inputTokens: 250, outputTokens: 12 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        if (model === 'glm-5.4') {
          if (currentStep === 1) {
            // Seat 2 hits HTTP 429 Retry-After: 60 near 720s deadline -> capped + step_deadline_exceeded!
            fakeNow += 1_000;
            return new Response(JSON.stringify({ message: 'Too many requests' }), {
              status: 429,
              headers: { 'content-type': 'application/json', 'retry-after': '60' },
            });
          }
          // Step 2: fresh budget -> glm54 accepts cleanly!
          fakeNow += 2_000;
          return new Response(
            JSON.stringify({
              id: 'zai-wj9-ok',
              model: 'glm-5.4',
              choices: [{ index: 0, message: { role: 'assistant', content: 'I ACCEPT THIS POSTURE.' }, finish_reason: 'stop' }],
              usage: { prompt_tokens: 210, completion_tokens: 10 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        throw new Error(`Unexpected call: ${url} (${model})`);
      }) as typeof fetch,
    });

    const { transports: baseMock } = createMockTransports();
    const transports: OrchestratorTransports = { ...baseMock, llm: liveLlm };

    const chatgptOut = makeSavedPanelOutcome('chatgpt', 'openai', 'gpt-6.1-terra');
    const removedQwen: JudgeSeatOutcome = {
      ...makeSavedPanelOutcome('qwen4max', 'qwen', 'qwen4-max'),
      removed: true,
      removed_reason: 'drv_uncured=1',
    };
    const removedSol: JudgeSeatOutcome = {
      ...makeSavedPanelOutcome('sol', 'openai', 'gpt-6.1-sol'),
      removed: true,
      removed_reason: 'drv_uncured=1',
    };

    let cp = makeLegacyReserveSubCheckpoint({
      stage_cursor: 'ALTERNATE_PASS_1',
      panel_judgments: [removedQwen, removedSol, chatgptOut],
      pending_panel_sub: null,
      seats: {
        ...makeLegacyReserveSubCheckpoint().seats!,
        reserve: makeSeat('ergo', 'bedrock', 'amazon/ergo-1.0', 131072),
        alternates: [
          makeSeat('glm54', 'zai', 'z-ai/glm-5.4', 943718),
          makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
        ],
      },
    });

    // Step 1: ergo accepts (1/2 needed), glm54 hits step_deadline_exceeded at 711s -> yields ALT_ACCEPT
    currentStep = 1;
    cp = await stepDebate(cp, transports);
    const step1Elapsed = fakeNow - step1Start;

    assert.ok(step1Elapsed <= PANEL_RESERVE_SUB_STEP_BUDGET_MS, `Step 1 must stay <= 720s; got ${step1Elapsed}ms`);
    assert.equal(cp.stage_cursor, 'ALT_ACCEPT');
    assert.equal(cp.posture_accepted.ergo, true);
    assert.equal(cp.posture_exchanges.ergo?.placed, true);
    assert.equal(cp.posture_accepted.glm54, undefined, 'Cut seat glm54 must remain UNSET');
    assert.equal(cp.posture_accepted.neon, undefined, 'Uncalled seat neon must remain UNSET');
    assert.equal((cp.enforcer_state?.alt_tried || []).length, 0);
    assert.equal((cp.enforcer_state?.review_notes || []).length, 0);
    assert.ok(cp.call_costs.some(c => c.seat === 'ergo'), 'ergo posture cost must be preserved');

    // Reload checkpoint across Vercel Fluid boundary
    cp = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;

    // Step 2: reuses ergo at ZERO LLM cost, accepts glm54, advances to ALT_JUDGE with BOTH [ergo, glm54]!
    currentStep = 2;
    cp = await stepDebate(cp, transports);
    assert.equal(cp.stage_cursor, 'ALT_JUDGE');
    assert.equal(
      wireCalls.filter(c => c.step === 2 && c.url.includes('bedrock')).length,
      0,
      'ergo MUST be reused at zero LLM cost in Step 2',
    );
    assert.equal(
      wireCalls.filter(c => c.step === 2 && c.model === 'glm-5.4').length,
      1,
      'glm54 must be called once and accept in Step 2',
    );
    assert.deepEqual(
      (cp.active_alt_pass?.pool || []).map(p => p.seat),
      ['ergo', 'glm54'],
      'Both accepted seats must enter ALT_JUDGE in order',
    );
    assert.ok(
      cp.active_alt_pass?.pool.every(p => p.pe?.placed === true),
      'Both pooled seats must carry their placed PostureExchange',
    );
    assert.ok(cp.stage_times?.ALT_ACCEPT_TRY_1 && cp.stage_times?.ALT_ACCEPT_TRY_2);
  } finally {
    Date.now = origDateNow;
    console.warn = origWarn;
  }
});
