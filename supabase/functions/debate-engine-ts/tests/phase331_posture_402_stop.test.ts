import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  acceptEnforcerPostureForSeat,
  acceptPostureForSeat,
  acceptReaderPostureForSeat,
  acceptDebaterPostureForSeat,
  acceptWriterPostureForSeat,
  stageAcceptPosture,
} from '../orchestrator/stages_intake.ts';
import {
  createLiveLlmTransport,
  isHttp402BillingError,
  ProviderResponseError,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  DEBATER_POSTURE_ACCEPT_LINE,
  WRITER_POSTURE_ACCEPT_LINE,
} from '../core/debater_posture.ts';
import { READER_POSTURE_ACCEPT_LINE } from '../core/bad_testimony_dashboard.ts';
import { ENFORCER_POSTURE_ACCEPT_LINE } from '../prompts/panel_prompts.ts';

const VALID_DEBATER_ACCEPT = [
  'Commitment 1. I rely only on the 1611 KJV and served rows.',
  'Commitment 2. I show [L1]-[L4] on every step.',
  'Commitment 3. I mark any unstated fact [L4] with its rows.',
  'Commitment 4. I read each verse for its meaning.',
  'Commitment 5. What I grant stays granted.',
  'Commitment 6. The same rules bind both sides.',
  'Commitment 7. I answer the chain.',
  DEBATER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_WRITER_ACCEPT = [
  'Commitment 1. The transcript is my only source.',
  'Commitment 2. I give no verdict.',
  'Commitment 3. I quote verbatim.',
  'Commitment 4. I report every grant and concession.',
  'Commitment 5. I read for meaning.',
  WRITER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_ENFORCER_ACCEPT = [
  'Commitment E1: Check record only.',
  'Commitment E2: Apply all rules equally.',
  ENFORCER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_READER_ACCEPT = [
  'R1. Read the transcript only.',
  'R2. Quote exact lines.',
  'R3. Separate sides.',
  'R4. Never invent verses.',
  'R5. Flag missing footing.',
  'R6. Keep verses whole.',
  'R7. Apply rules equally.',
  'R8. Follow the output format.',
  'R9. Stand by the record.',
  READER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_JUDGE_ACCEPT = [
  '1. I will judge only from the debate transcript.',
  '2. I will not supply missing steps.',
  '3. I will not import outside training.',
  '4. I will check every quotation.',
  '5. I will apply rules equally.',
  '6. I will require two lower layers for L4.',
  '7. I will enforce chain proof.',
  '8. I will hold grants binding.',
  '9. I will check withdrawals.',
  '10. I will not fill silence.',
  '11. I will check keystones.',
  '12. I will weigh collisions.',
  '13. I will keep verses whole.',
  '14. I will respect lexicon bounds.',
  '15. I will check cross-references.',
  '16. I will not override debater translations.',
  '17. I will follow the posture.',
  'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
].join('\n');

const CATALOG: ModelSeatConfig[] = [
  { seat: 'minimax4', fam: 'minimax', family: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 32000 },
  { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, max_tokens: 32000 },
  { seat: 'ember11', fam: 'meta', family: 'meta', api_model: 'ember-1.1', active: true, max_tokens: 32000 },
  { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', active: true, max_tokens: 32000 },
  { seat: 'helium', fam: 'gemini', family: 'gemini', api_model: 'gemini-4-helium', active: true, max_tokens: 32000 },
  { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'muse-spark-1.3', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'ergo', fam: 'bedrock', family: 'bedrock', api_model: 'amazon-ergo-1.0', active: true, can_judge: true, max_tokens: 32000 },
];

function makeCp(
  oracleSide: 'defender' | 'challenger' = 'defender',
  opts: { regrade?: boolean; withReaders?: boolean } = {},
): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: oracleSide === 'defender' ? 'oracle' : 'plain' },
    challenger: { engine: 'sonnet', profile: oracleSide === 'challenger' ? 'oracle' : 'plain' },
    bad_testimony_dashboard: {
      enabled: opts.withReaders !== false,
      readingsEnabled: opts.withReaders !== false,
    },
  });
  cp.stage_cursor = 'ACCEPT_POSTURE';
  cp.flags.regrade = Boolean(opts.regrade);
  cp.model_catalog = CATALOG;
  cp.judge_order = ['qwen4max', 'grok', 'spark', 'ergo'];
  cp.judge_order_panel = ['qwen4max', 'grok', 'spark'];
  cp.judge_order_alternate = ['ergo'];
  return cp;
}

function defaultReplyForStage(stage: string): string {
  if (stage.startsWith('ACCEPT_ENFORCER_POSTURE')) return VALID_ENFORCER_ACCEPT;
  if (stage.startsWith('ACCEPT_READER_POSTURE')) return VALID_READER_ACCEPT;
  if (stage.startsWith('ACCEPT_DEBATER_POSTURE')) return VALID_DEBATER_ACCEPT;
  if (stage.startsWith('ACCEPT_WRITER_POSTURE')) return VALID_WRITER_ACCEPT;
  return VALID_JUDGE_ACCEPT;
}

function makeTransports(
  onCall: (req: LlmCallRequest) => Promise<string | LlmCallResponse> | string | LlmCallResponse,
  hooks: {
    recordedErrors?: Array<Record<string, unknown>>;
    savedCheckpoints?: DebateCheckpoint[];
  } = {},
): OrchestratorTransports {
  return {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        const res = await onCall(req);
        if (typeof res === 'string') {
          return { text: res, prompt_tokens: 100, completion_tokens: 50, cost_usd: 0.001 };
        }
        return res;
      },
    },
    db: {
      readJudgeOrder: async () => ['qwen4max', 'grok', 'spark', 'ergo'],
      readActiveModels: async () => CATALOG,
      checkTopicGate: async () => ({ ok: true }),
      loadArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      recordDebateRow: async () => ({ id: 'row-1', recorded: true }),
      recordDebateRowTokens: async () => ({}),
      recordDebateError: async row => {
        hooks.recordedErrors?.push(row as unknown as Record<string, unknown>);
      },
    } as OrchestratorTransports['db'],
    checkpoints: {
      load: async () => null,
      save: async (_token, cp) => {
        hooks.savedCheckpoints?.push(cp);
      },
    },
  };
}

test('P402-1: isHttp402BillingError matches ONLY HTTP 402 and rejects timeouts, 401/403/429/5xx, and 402ms substrings', () => {
  // Positive cases
  assert.equal(
    isHttp402BillingError(new ProviderResponseError('Provider meta/spark HTTP 402: billing_not_configured', undefined, true, 402)),
    true,
  );
  assert.equal(
    isHttp402BillingError(new ProviderResponseError('Provider openrouter/meta HTTP 402 (wrapped in HTTP 200): Payment Required', undefined, true, 402)),
    true,
  );
  assert.equal(
    isHttp402BillingError(new ProviderResponseError('Provider meta/spark HTTP 402: billing_not_configured', undefined, true)),
    true,
  );
  assert.equal(isHttp402BillingError({ httpStatus: 402, message: 'payment required' }), true);
  assert.equal(isHttp402BillingError(new Error('Provider meta/spark HTTP 402: billing_not_configured')), true);
  assert.equal(
    isHttp402BillingError(new Error('FAIL-CLOSED: provider openrouter/meta/spark error (status 402): Payment Required')),
    true,
  );
  assert.equal(isHttp402BillingError(new Error('HTTP/1.1 402 Payment Required')), true);

  // Negative cases: MUST NEVER fire
  assert.equal(
    isHttp402BillingError(new ProviderResponseError('Provider openai HTTP 500: upstream HTTP 402', undefined, true, 500)),
    false,
    'Authoritative httpStatus=500 must not false-positive even if body mentions HTTP 402',
  );
  for (const st of [400, 401, 403, 404, 408, 429, 500, 502, 503, 504, 520, 522, 524]) {
    assert.equal(
      isHttp402BillingError(new ProviderResponseError(`Provider test HTTP ${st}: error`, undefined, true, st)),
      false,
      `HTTP ${st} must not be classified as HTTP 402`,
    );
  }
  assert.equal(
    isHttp402BillingError(new Error('Provider openai HTTP 500: upstream returned HTTP 402')),
    false,
    'Leading Provider HTTP 500 must not false-positive on body text',
  );
  assert.equal(isHttp402BillingError(new Error('Provider openai timed out after 120000ms')), false);
  assert.equal(isHttp402BillingError(new Error('Provider openai idle_stream_timeout after 402ms')), false);
  assert.equal(
    isHttp402BillingError(new Error('Provider openai step_deadline_exceeded (remaining_ms=402): Provider openai HTTP 503')),
    false,
  );
  assert.equal(isHttp402BillingError(new Error('Provider openai pre_header_timeout after 402ms')), false);
  assert.equal(
    isHttp402BillingError(new Error('Provider minimax HTTP 1008 (wrapped in HTTP 200): insufficient balance')),
    false,
  );
  assert.equal(isHttp402BillingError(new Error('Provider openai HTTP 429: retry after 402 seconds')), false);
  assert.equal(isHttp402BillingError(new Error('fetch failed [ECONNRESET]')), false);
  assert.equal(isHttp402BillingError(new Error('Provider x HTTP 500: code 4020')), false);
  assert.equal(isHttp402BillingError(null), false);
  assert.equal(isHttp402BillingError(undefined), false);
});

test('P402-2: createLiveLlmTransport attaches httpStatus=402 on direct HTTP 402 and wrapped HTTP 402 with 0 retries, and httpStatus=500 on HTTP 500', async () => {
  // 1. Direct HTTP 402 (!res.ok)
  let directAttempts = 0;
  const txDirect402 = createLiveLlmTransport({
    endpoints: { meta: { url: 'https://example.test/v1/chat/completions', apiKey: 'test-key' } },
    maxTries: 3,
    sleepFn: async () => {},
    fetchImpl: async () => {
      directAttempts++;
      return new Response(
        JSON.stringify({ error: { type: 'billing_not_configured', message: 'Billing is not configured' } }),
        { status: 402, headers: { 'content-type': 'application/json' } },
      );
    },
  });
  await assert.rejects(
    () =>
      txDirect402.call({
        stage: 'ACCEPT_POSTURE',
        seat: 'spark',
        fam: 'meta',
        model: 'muse-spark-1.3',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    (err: unknown) => {
      assert.ok(err instanceof ProviderResponseError);
      assert.equal(err.httpStatus, 402);
      assert.equal(err.nonRetryable, true);
      assert.equal(isHttp402BillingError(err), true);
      return true;
    },
  );
  assert.equal(directAttempts, 1, 'HTTP 402 must not retry');

  // 2. Wrapped HTTP 402 inside HTTP 200 (even with "upstream" in message)
  let wrappedAttempts = 0;
  const txWrapped402 = createLiveLlmTransport({
    endpoints: { openrouter: { url: 'https://example.test/v1/chat/completions', apiKey: 'test-key' } },
    maxTries: 3,
    sleepFn: async () => {},
    fetchImpl: async () => {
      wrappedAttempts++;
      return new Response(
        JSON.stringify({ error: { code: 402, message: 'upstream billing_not_configured' } }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });
  await assert.rejects(
    () =>
      txWrapped402.call({
        stage: 'ACCEPT_POSTURE',
        seat: 'spark',
        fam: 'openrouter',
        model: 'meta/muse-spark-1.3',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    (err: unknown) => {
      assert.ok(err instanceof ProviderResponseError);
      assert.equal(err.httpStatus, 402);
      assert.equal(err.nonRetryable, true);
      assert.equal(isHttp402BillingError(err), true);
      return true;
    },
  );
  assert.equal(wrappedAttempts, 1, 'Wrapped HTTP 402 must not retry even when message contains upstream');

  // 3. HTTP 500 whose body mentions "HTTP 402" must carry httpStatus=500 and NOT trigger isHttp402BillingError
  const tx500 = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://example.test/v1/chat/completions', apiKey: 'test-key' } },
    maxTries: 1,
    sleepFn: async () => {},
    fetchImpl: async () =>
      new Response('upstream saw HTTP 402 while proxying', {
        status: 500,
        headers: { 'content-type': 'text/plain' },
      }),
  });
  await assert.rejects(
    () =>
      tx500.call({
        stage: 'ACCEPT_POSTURE',
        seat: 'sol62',
        fam: 'openai',
        model: 'gpt-6.2-sol',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    (err: unknown) => {
      assert.ok(err instanceof ProviderResponseError);
      assert.equal(err.httpStatus, 500);
      assert.equal(isHttp402BillingError(err), false);
      return true;
    },
  );
});

test('P402-3: stageAcceptPosture stops before Round 1 when ANY of the 5 pre-R1 posture roles returns HTTP 402 (Defender-Oracle and Challenger-Oracle)', async () => {
  const cases: Array<{
    name: string;
    oracleSide: 'defender' | 'challenger';
    match: (req: LlmCallRequest) => boolean;
    expectedPattern: RegExp;
  }> = [
    {
      name: 'Panel Judge (spark)',
      oracleSide: 'defender',
      match: req => req.stage === 'ACCEPT_POSTURE' && req.seat === 'spark',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused Spark 1\.3 \(Panel Judge, muse-spark-1\.3\) with HTTP 402\./,
    },
    {
      name: 'Primary Enforcer (sol62)',
      oracleSide: 'challenger',
      match: req => req.stage === 'ACCEPT_ENFORCER_POSTURE' && req.seat === 'sol62',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused Sol 6\.2 \(Primary Enforcer, gpt-6\.2-sol\) with HTTP 402\./,
    },
    {
      name: 'Backup Enforcer (ember11)',
      oracleSide: 'defender',
      match: req => req.stage === 'ACCEPT_ENFORCER_POSTURE' && req.seat === 'ember11',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused Ember 1\.1 \(Backup Enforcer, ember-1\.1\) with HTTP 402\./,
    },
    {
      name: 'Backup Dashboard Reader (btd_backup)',
      oracleSide: 'challenger',
      match: req => req.stage === 'ACCEPT_READER_POSTURE' && req.seat === 'btd_backup',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused .*Backup Dashboard Reader.*HTTP 402/,
    },
    {
      name: 'Admin Dashboard Reader (btd_admin)',
      oracleSide: 'defender',
      match: req => req.stage === 'ACCEPT_READER_POSTURE' && req.seat === 'btd_admin',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused .*Admin Dashboard Reader.*HTTP 402/,
    },
    {
      name: 'Debater Defender (minimax4, Oracle)',
      oracleSide: 'defender',
      match: req => req.stage === 'ACCEPT_DEBATER_POSTURE' && req.seat === 'minimax4',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused .*MiniMax M4 \(Defender, minimax-m4\).*HTTP 402/,
    },
    {
      name: 'Debater Defender (minimax4, Plain)',
      oracleSide: 'challenger',
      match: req => req.stage === 'ACCEPT_DEBATER_POSTURE' && req.seat === 'minimax4',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused .*MiniMax M4 \(Defender, minimax-m4\).*HTTP 402/,
    },
    {
      name: 'Debater Challenger (sonnet, Plain)',
      oracleSide: 'defender',
      match: req => req.stage === 'ACCEPT_DEBATER_POSTURE' && req.seat === 'sonnet',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused .*Sonnet 5\.5 \(Challenger, claude-sonnet-5-5\).*HTTP 402/,
    },
    {
      name: 'Debater Challenger (sonnet, Oracle)',
      oracleSide: 'challenger',
      match: req => req.stage === 'ACCEPT_DEBATER_POSTURE' && req.seat === 'sonnet',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused .*Sonnet 5\.5 \(Challenger, claude-sonnet-5-5\).*HTTP 402/,
    },
    {
      name: 'Synthesis Writer (ember11)',
      oracleSide: 'challenger',
      match: req => req.stage === 'ACCEPT_WRITER_POSTURE' && req.seat === 'ember11',
      expectedPattern: /ACCEPT_POSTURE stopped before Round 1: billing refused Ember 1\.1 \(Synthesis Writer, ember-1\.1\) with HTTP 402\./,
    },
  ];

  for (const tc of cases) {
    const cp = makeCp(tc.oracleSide, { withReaders: true });
    const tx = makeTransports(req => {
      if (tc.match(req)) {
        throw new ProviderResponseError(
          `Provider ${req.fam}/${req.model} HTTP 402: billing_not_configured`,
          { error: { type: 'billing_not_configured' } },
          true,
          402,
        );
      }
      return defaultReplyForStage(req.stage);
    });
    await assert.rejects(
      () => stageAcceptPosture(cp, tx),
      tc.expectedPattern,
      `Expected HTTP 402 stop for ${tc.name}`,
    );
  }

  // Also verify HTTP 402 on the 1-return correction call (`ACCEPT_POSTURE_RETURN`) stops before Round 1
  const cpRet = makeCp('defender', { withReaders: false });
  const txRet = makeTransports(req => {
    if (req.stage === 'ACCEPT_POSTURE' && req.seat === 'spark') {
      return 'I agree in general.'; // triggers FAULT -> ACCEPT_POSTURE_RETURN
    }
    if (req.stage === 'ACCEPT_POSTURE_RETURN' && req.seat === 'spark') {
      throw new ProviderResponseError('Provider meta/muse-spark-1.3 HTTP 402: Payment Required', undefined, true, 402);
    }
    return defaultReplyForStage(req.stage);
  });
  await assert.rejects(
    () => stageAcceptPosture(cpRet, txRet),
    /ACCEPT_POSTURE stopped before Round 1: billing refused Spark 1\.3 \(Panel Judge, muse-spark-1\.3\) with HTTP 402\./,
  );
});

test('P402-4: Simultaneous multi-seat HTTP 402 (Run 90 shape: spark Panel Judge + ember11 Backup Enforcer + ember11 Synthesis Writer) reports ALL refused roles', async () => {
  const cp = makeCp('challenger', { withReaders: true });
  const seenStages: string[] = [];
  const tx = makeTransports(req => {
    seenStages.push(`${req.stage}:${req.seat}`);
    if (req.seat === 'spark' || req.seat === 'ember11') {
      throw new ProviderResponseError(
        `Provider meta/${req.model} HTTP 402: billing_not_configured`,
        { error: { type: 'billing_not_configured' } },
        true,
        402,
      );
    }
    return defaultReplyForStage(req.stage);
  });

  await assert.rejects(
    () => stageAcceptPosture(cp, tx),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /ACCEPT_POSTURE stopped before Round 1: billing refused /);
      assert.match(err.message, /Spark 1\.3 \(Panel Judge, muse-spark-1\.3\)/);
      assert.match(err.message, /Ember 1\.1 \(Backup Enforcer, ember-1\.1\)/);
      assert.match(err.message, /Ember 1\.1 \(Synthesis Writer, ember-1\.1\)/);
      assert.match(err.message, /with HTTP 402\.$/);
      return true;
    },
  );
  // All sibling calls settled before throwing (including qwen4max, grok, sol62, readers, debaters)
  assert.ok(seenStages.includes('ACCEPT_POSTURE:qwen4max'));
  assert.ok(seenStages.includes('ACCEPT_ENFORCER_POSTURE:sol62'));
  assert.ok(seenStages.includes('ACCEPT_DEBATER_POSTURE:minimax4'));
  assert.ok(seenStages.includes('ACCEPT_DEBATER_POSTURE:sonnet'));
});

test('P402-5: Non-402 posture errors (timeout, busy/429, 401, 403, 500, 503, ECONNRESET, 402ms) do NOT stop before Round 1', async () => {
  const non402Errors: Array<{ label: string; err: () => Error }> = [
    { label: 'timeout', err: () => new Error('Provider meta/spark timed out after 120000ms') },
    { label: 'step_deadline_exceeded', err: () => new ProviderResponseError('Provider meta/spark step_deadline_exceeded (remaining_ms=402): busy', undefined, true) },
    { label: 'idle_stream_timeout_402ms', err: () => new Error('Provider meta/spark idle_stream_timeout after 402ms') },
    { label: 'http_401', err: () => new ProviderResponseError('Provider meta/spark HTTP 401: Unauthorized', undefined, true, 401) },
    { label: 'http_403', err: () => new ProviderResponseError('Provider meta/spark HTTP 403: Forbidden', undefined, true, 403) },
    { label: 'http_429', err: () => new ProviderResponseError('Provider meta/spark HTTP 429: Too Many Requests', undefined, false, 429) },
    { label: 'http_500_body_mentions_402', err: () => new ProviderResponseError('Provider meta/spark HTTP 500: upstream HTTP 402', undefined, false, 500) },
    { label: 'http_503', err: () => new ProviderResponseError('Provider meta/spark HTTP 503: Service Unavailable', undefined, false, 503) },
    { label: 'network_reset', err: () => new Error('fetch failed [ECONNRESET]') },
  ];

  for (const side of ['defender', 'challenger'] as const) {
    for (const tc of non402Errors) {
      const cp = makeCp(side, { withReaders: true });
      const tx = makeTransports(req => {
        if (req.seat === 'spark' || (req.stage === 'ACCEPT_WRITER_POSTURE' && req.seat === 'ember11')) {
          throw tc.err();
        }
        return defaultReplyForStage(req.stage);
      });
      const after = await stageAcceptPosture(cp, tx);
      assert.equal(
        after.stage_cursor,
        'RESOLVE_SEATS',
        `Non-402 error (${tc.label}, oracle=${side}) must NOT stop ACCEPT_POSTURE`,
      );
      assert.equal(after.posture_exchanges?.spark?.status, 'ERROR');
      assert.equal(after.synthesis_posture_exchange?.status, 'ERROR');
    }
  }
});

test('P402-6: End-to-end stepDebate stops at FAILED (done=true) before Round 1 on HTTP 402, records debate_errors and cost rows, and never runs RESOLVE_SEATS or ROUND_D1', async () => {
  const recordedErrors: Array<Record<string, unknown>> = [];
  const savedCheckpoints: DebateCheckpoint[] = [];
  const calledStages: string[] = [];

  const cpFail = makeCp('challenger', { withReaders: true });
  const txFail = makeTransports(
    req => {
      calledStages.push(req.stage);
      if (req.seat === 'ember11' && req.stage === 'ACCEPT_WRITER_POSTURE') {
        throw new ProviderResponseError(
          'Provider meta/ember-1.1 HTTP 402: billing_not_configured',
          { error: { type: 'billing_not_configured' } },
          true,
          402,
        );
      }
      return defaultReplyForStage(req.stage);
    },
    { recordedErrors, savedCheckpoints },
  );

  const afterFail = await stepDebate(cpFail, txFail);
  assert.equal(afterFail.stage_cursor, 'FAILED');
  assert.equal(afterFail.done, true);
  assert.match(
    String(afterFail.error || ''),
    /ACCEPT_POSTURE stopped before Round 1: billing refused Ember 1\.1 \(Synthesis Writer, ember-1\.1\) with HTTP 402\./,
  );
  assert.equal(recordedErrors.length, 1);
  assert.equal(recordedErrors[0].node_name, 'ACCEPT_POSTURE');
  assert.match(String(recordedErrors[0].error_message || ''), /Ember 1\.1.*HTTP 402/);
  assert.equal(savedCheckpoints.length, 1);
  assert.equal(savedCheckpoints[0].stage_cursor, 'FAILED');
  assert.equal(savedCheckpoints[0].done, true);
  assert.ok(
    (afterFail.call_costs || []).length >= 5,
    'Watched posture call costs (siblings + failed 402 row) must be preserved on FAILED checkpoint',
  );
  assert.ok(
    (afterFail.call_costs || []).some(c => c.stage === 'ACCEPT_WRITER_POSTURE' && c.error && /HTTP 402/.test(c.error)),
    'Failed HTTP 402 call must have its own error cost row',
  );

  // Calling stepDebate again on the FAILED checkpoint is a no-op with 0 additional LLM calls
  const countBefore = calledStages.length;
  const afterSecondStep = await stepDebate(afterFail, txFail);
  assert.equal(afterSecondStep.done, true);
  assert.equal(calledStages.length, countBefore);
  assert.equal(calledStages.some(s => /^ROUND_/.test(s)), false, 'Round 1 must never start');

  // Positive control through stepDebate: all posture calls succeed -> advances cleanly to RESOLVE_SEATS
  const cpOk = makeCp('defender', { withReaders: true });
  const txOk = makeTransports(req => defaultReplyForStage(req.stage));
  const afterOk = await stepDebate(cpOk, txOk);
  assert.equal(afterOk.stage_cursor, 'RESOLVE_SEATS');
  assert.equal(afterOk.done, false);
  assert.equal(afterOk.error ?? null, null);
});

test('P402-7: Individual posture helpers stay non-throwing on HTTP 402 (preserving post-R4 ensureLazyPostureAccepted caller) and regrade reports before judging', async () => {
  const cp = makeCp('defender', { withReaders: false });
  cp.flags.lazy_accept = true;
  const sparkCfg = CATALOG.find(m => m.seat === 'spark')!;
  const solCfg = CATALOG.find(m => m.seat === 'sol62')!;
  const defCfg = CATALOG.find(m => m.seat === 'minimax4')!;
  const emberCfg = CATALOG.find(m => m.seat === 'ember11')!;
  const tx = makeTransports(() => {
    throw new ProviderResponseError('Provider meta/muse-spark-1.3 HTTP 402: billing_not_configured', undefined, true, 402);
  });

  // All 5 helper exports stay non-throwing and surface billingRefused=true cleanly
  const jRes = await acceptPostureForSeat(cp, sparkCfg, tx);
  assert.equal(jRes.exchange.status, 'ERROR');
  assert.equal(jRes.exchange.placed, false);
  assert.equal(jRes.billingRefused, true);

  const eRes = await acceptEnforcerPostureForSeat(cp, solCfg, tx);
  assert.equal(eRes.exchange.status, 'ERROR');
  assert.equal(eRes.billingRefused, true);

  const rRes = await acceptReaderPostureForSeat(cp, 'btd_backup', 'luna-6', 'openrouter', 8192, 120_000, tx);
  assert.equal(rRes.exchange.status, 'ERROR');
  assert.equal(rRes.billingRefused, true);

  const dRes = await acceptDebaterPostureForSeat(cp, 'defender', defCfg, tx);
  assert.equal(dRes.exchange.status, 'ERROR');
  assert.equal(dRes.billingRefused, true);

  const wRes = await acceptWriterPostureForSeat(cp, emberCfg, tx);
  assert.equal(wRes.exchange.status, 'ERROR');
  assert.equal(wRes.billingRefused, true);

  // Non-402 error leaves billingRefused undefined
  const tx503 = makeTransports(() => {
    throw new ProviderResponseError('Provider meta/muse-spark-1.3 HTTP 503: busy', undefined, false, 503);
  });
  const j503 = await acceptPostureForSeat(cp, sparkCfg, tx503);
  assert.equal(j503.exchange.status, 'ERROR');
  assert.equal(j503.billingRefused, undefined);

  // Regrade run still stops cleanly before judging on HTTP 402
  const cpRegrade = makeCp('defender', { regrade: true, withReaders: false });
  await assert.rejects(
    () => stageAcceptPosture(cpRegrade, tx),
    /ACCEPT_POSTURE stopped before judging: billing refused .*HTTP 402\./,
  );
});
