import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isNonRetryableAltJudgeError,
  stageAltJudge,
} from '../orchestrator/stages_panel.ts';
import { ProviderResponseError } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';

function makeAltJudgeCheckpoint(): DebateCheckpoint {
  return {
    run_token: 'ODV1-a8-test',
    stage_cursor: 'ALT_JUDGE',
    done: false,
    error: null,
    request: {
      topic: 'Test topic',
      defender: { engine: 'sonnet', profile: 'oracle', api_model: 'claude-sonnet-5-6' },
      challenger: { engine: 'sonnet', profile: 'plain', api_model: 'claude-sonnet-5-6' },
    },
    flags: {
      lazy_accept: true,
    },
    seats: {
      judges: [
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', role: 'panel' },
        { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', role: 'panel' },
        { seat: 'spark', fam: 'meta', api_model: 'llama-4-spark', role: 'panel' },
      ],
      alternates: [
        { seat: 'kimi32flash', fam: 'moonshot', api_model: 'moonshotai/kimi-k3.2-flash', role: 'alternate' },
      ],
      enforcer: { seat: 'glm', fam: 'zai', api_model: 'glm-5.3', role: 'enforcer' },
    },
    rounds: {
      CR1: 'D1: Romans 1:3 seed of David.',
      DR1: 'C1: Matthew 1:20 conceived of Holy Ghost.',
      CR2: 'CR2 text',
      DR2: 'DR2 text',
      CR3: 'CR3 text',
      DR3: 'DR3 text',
      CR4: 'CR4 text',
      DR4: 'DR4 text',
    },
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    call_costs: [],
    enforcer_log: [],
    posture_exchanges: {},
    posture_accepted: { kimi32flash: true },
    alt_retry_used: {},
    active_alt_pass: {
      pass_num: 1,
      role: 'alt1',
      stage_name: 'ALTERNATE_PASS_1',
      pool: [{ seat: 'kimi32flash', pe: null }],
      outcomes: [],
      completed_sub_stages: ['ALT_ACCEPT'],
    },
  } as unknown as DebateCheckpoint;
}

function makeMockTransports(
  handler: (req: LlmCallRequest) => Promise<LlmCallResponse>,
): { transports: OrchestratorTransports; calls: LlmCallRequest[] } {
  const calls: LlmCallRequest[] = [];
  const transports = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        calls.push(req);
        return handler(req);
      },
    },
  } as unknown as OrchestratorTransports;
  return { transports, calls };
}

test('AJ-1: isNonRetryableAltJudgeError classifies 401/403, nonRetryable ProviderResponseError, and step_deadline_exceeded vs transient errors', () => {
  // Non-retryable cases
  assert.equal(
    isNonRetryableAltJudgeError(new ProviderResponseError('Provider moonshot HTTP 401: Unauthorized', undefined, true)),
    true,
  );
  assert.equal(
    isNonRetryableAltJudgeError(new ProviderResponseError('Provider anthropic HTTP 403: Forbidden', undefined, true)),
    true,
  );
  assert.equal(
    isNonRetryableAltJudgeError(
      new ProviderResponseError('Provider minimax HTTP 1004 (wrapped in HTTP 200): auth fail', undefined, true),
    ),
    true,
  );
  assert.equal(isNonRetryableAltJudgeError(new Error('Provider openrouter HTTP 401: invalid API key')), true);
  assert.equal(isNonRetryableAltJudgeError(new Error('Provider gateway HTTP 403: forbidden')), true);
  assert.equal(isNonRetryableAltJudgeError(new Error('auth failed status=401')), true);
  assert.equal(isNonRetryableAltJudgeError(new Error('denied code: 403')), true);
  assert.equal(isNonRetryableAltJudgeError(new Error('Provider openai step_deadline_exceeded')), true);

  // Transient / retryable cases MUST return false
  assert.equal(
    isNonRetryableAltJudgeError(new ProviderResponseError('Provider openai HTTP 503: Service Unavailable', undefined, false)),
    false,
  );
  assert.equal(
    isNonRetryableAltJudgeError(new ProviderResponseError('Provider openai idle_stream_timeout after 120000ms', undefined, false)),
    false,
  );
  assert.equal(isNonRetryableAltJudgeError(new Error('Provider openai HTTP 429: rate limit')), false);
  assert.equal(isNonRetryableAltJudgeError(new Error('Provider openai HTTP 502: bad gateway')), false);
  assert.equal(isNonRetryableAltJudgeError(new Error('fetch failed [ECONNRESET]')), false);
});

test('AJ-2: stageAltJudge fails fast on HTTP 401 (ProviderResponseError and plain Error) with 0 _RETRY calls', async () => {
  for (const errFactory of [
    () => new ProviderResponseError('Provider moonshot/kimi HTTP 401: Unauthorized', { error: { code: 401 } }, true),
    () => new Error('Provider moonshot/kimi HTTP 401: Invalid API key'),
  ]) {
    const cp = makeAltJudgeCheckpoint();
    const { transports, calls } = makeMockTransports(async () => {
      throw errFactory();
    });
    const next = await stageAltJudge(cp, transports);
    assert.equal(calls.length, 1, 'HTTP 401 must NOT trigger ALTERNATE_PASS_1_RETRY');
    assert.equal(calls[0].stage, 'ALTERNATE_PASS_1');
    assert.equal(next.alt_retry_used?.kimi32flash, undefined, 'alt_retry_used must stay unset when skipped');
    assert.equal(next.stage_cursor, 'ALT_FINALIZE');
    assert.equal(next.active_alt_pass?.outcomes.length, 1);
    assert.equal(next.active_alt_pass?.outcomes[0].removed, true);
    assert.match(String(next.active_alt_pass?.outcomes[0].removed_reason || ''), /HTTP 401/);
    assert.equal(next.call_costs.length, 1, 'Attempt 1 failed cost row must still be recorded');
  }
});

test('AJ-3: stageAltJudge fails fast on HTTP 403 and frozen nonRetryable ProviderResponseError with 0 _RETRY calls', async () => {
  const frozenErr = Object.freeze(
    new ProviderResponseError('Provider anthropic HTTP 403: Forbidden', { error: { type: 'permission_error' } }, true),
  );
  for (const errFactory of [
    () => new ProviderResponseError('Provider vercel_gateway HTTP 403: Forbidden', undefined, true),
    () => new Error('Provider vercel_gateway HTTP 403: account suspended'),
    () => frozenErr,
  ]) {
    const cp = makeAltJudgeCheckpoint();
    const { transports, calls } = makeMockTransports(async () => {
      throw errFactory();
    });
    const next = await stageAltJudge(cp, transports);
    assert.equal(calls.length, 1, 'HTTP 403 / frozen nonRetryable error must NOT trigger ALTERNATE_PASS_1_RETRY');
    assert.equal(calls[0].stage, 'ALTERNATE_PASS_1');
    assert.equal(next.alt_retry_used?.kimi32flash, undefined);
    assert.equal(next.stage_cursor, 'ALT_FINALIZE');
    assert.equal(next.active_alt_pass?.outcomes[0].removed, true);
    assert.equal(next.call_costs.length, 1);
  }
});

test('AJ-4: stageAltJudge STILL retries once on transient HTTP 503 error (existing retry preserved)', async () => {
  const cp = makeAltJudgeCheckpoint();
  let attempt = 0;
  const { transports, calls } = makeMockTransports(async () => {
    attempt++;
    if (attempt === 1) {
      throw new ProviderResponseError('Provider moonshot/kimi HTTP 503: Service Unavailable', undefined, false);
    }
    return {
      text: JSON.stringify({
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 0,
        challenger_conceded_links: 1,
        keystone: { link_id: 'D1', status: 'STANDS', reason: 'Stood' },
        standing: { defense: 'SELF-SUPPORTED', challenge: 'PROP-DEPENDENT', which_holds: 'DEFENDER' },
        result: { verdict: 'DEFENDER WINS', reason: 'Stood' },
      }),
      finish_reason: 'stop',
      prompt_tokens: 100,
      completion_tokens: 50,
    };
  });
  const next = await stageAltJudge(cp, transports);
  assert.equal(calls.length, 2, 'Transient HTTP 503 must still run single bounded ALTERNATE_PASS_1_RETRY');
  assert.deepEqual(
    calls.map(c => c.stage),
    ['ALTERNATE_PASS_1', 'ALTERNATE_PASS_1_RETRY'],
  );
  assert.equal(next.alt_retry_used?.kimi32flash, true);
  assert.equal(next.active_alt_pass?.outcomes[0].removed, false);
  assert.equal(next.active_alt_pass?.outcomes[0].verdict_tag, 'HELD');
});
