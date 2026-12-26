import test from 'node:test';
import assert from 'node:assert/strict';

import { CHARGE_NOT_KNOWN } from '../handlers/call_costs.ts';
import { withStepCalls, withFailedTryRows, withRowsOf } from '../orchestrator/failed_tries.ts';
import {
  buildDebateRowTokensPayload,
  createLiveLlmTransport,
  toCallCostEntry,
  toFailedCallCostEntry,
} from '../orchestrator/transports.ts';
import { collectEnforcerSeatsUsed, mergeEnforcerSeatsUsed } from '../orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody, formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';

function makeStubReq(): any {
  return {
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'claude', profile: 'oracle' },
    challenger: { engine: 'claude', profile: 'plain' },
  };
}

function makeStubSeats(): any {
  const synth = { seat: 'claude_synthesis', fam: 'anthropic', model: 'claude-sonnet-5-6', max_tokens: 4096 };
  return {
    defender: { seat: 'claude', fam: 'anthropic', model: 'claude-sonnet-5-6', max_tokens: 4096 },
    challenger: { seat: 'claude', fam: 'anthropic', model: 'claude-sonnet-5-6', max_tokens: 4096 },
    synthesis: synth,
    enforcer: { seat: 'sol62', fam: 'openai', model: 'gpt-6.2-sol', max_tokens: 4096 },
    judges: [],
    alternates: [],
    panel_expected: [],
  };
}

function baseReq(stage = 'ROUND_D1', seat = 'claude', model = 'claude-sonnet-5-6', fam: any = 'anthropic'): any {
  return { stage, seat, model, fam, messages: [{ role: 'user', content: 'hi' }], max_tokens: 100 };
}

test('FT-1a (AG test 1): retry-then-succeed emits failed_try row + final priced row; enforcer seats & SYNTHESIS USAGE ignore failed_try', async () => {
  let attempt = 0;
  const baseLlm = {
    call: async (req: any) => {
      attempt++;
      req.onFailedTry?.({ error: 'HTTP 503 overloaded', elapsed_ms: 420, retried: true });
      return { text: 'ok', prompt_tokens: 500, completion_tokens: 120, cost_usd: 0.01, elapsed_ms: 800, finish_reason: 'stop' };
    },
  };
  const { transports, calls } = withStepCalls({ llm: baseLlm } as any);
  const res = await transports.llm.call(baseReq('PANEL_ENFORCER_PRIMARY', 'sol62', 'gpt-6.2-sol', 'openai'));
  assert.equal(res.text, 'ok');
  assert.equal(attempt, 1);

  const stageAfter = [toCallCostEntry('PANEL_ENFORCER_PRIMARY', 'sol62', 'gpt-6.2-sol', res)];
  const merged = withFailedTryRows([], stageAfter, calls);
  assert.equal(merged.length, 2);
  const failedRow = merged.find(r => r.failed_try === true)!;
  const okRow = merged.find(r => !r.failed_try)!;
  assert.ok(failedRow, 'failed_try row must be added');
  assert.equal(failedRow.priced, false);
  assert.match(String(failedRow.error), /^asked again after: HTTP 503 overloaded/);
  assert.equal(okRow.prompt_tokens, 500);

  // Enforcer seat collection ignores failed_try rows.
  assert.deepEqual(mergeEnforcerSeatsUsed([], [failedRow]), []);
  assert.deepEqual([...collectEnforcerSeatsUsed({ call_costs: [failedRow] } as any)], []);
  assert.deepEqual(mergeEnforcerSeatsUsed([], merged), ['sol62']);

  // SYNTHESIS USAGE ignores failed_try rows.
  const synthFail = { ...toFailedCallCostEntry('SYNTHESIS', 'claude', 'claude-sonnet-5-6', 100, 'asked again after: 503'), failed_try: true };
  const synthOk = toCallCostEntry('SYNTHESIS', 'claude', 'claude-sonnet-5-6', { prompt_tokens: 999, completion_tokens: 55, cost_usd: 0.02, elapsed_ms: 50 });
  const cpStub: any = {
    ...createInitialCheckpoint(makeStubReq()),
    seats: makeStubSeats(),
    rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'LINK 1: x', DR3: 'LINK 1: y', CR4: 'e', DR4: 'f' },
    call_costs: [synthOk, synthFail],
  };
  const body = buildRecordDebateRowBody(cpStub, false);
  assert.match(String(body.synthesis_notes || body.audit_notes || JSON.stringify(body)), /999/);
});

test('FT-1b (AG test 2): stage catches failure and writes its own unpriced row -> no duplicate; usage on failed try upgrades stage row', async () => {
  const baseLlm = {
    call: async (req: any) => {
      req.onFailedTry?.({
        error: 'HTTP 502 bad gateway',
        elapsed_ms: 350,
        retried: false,
        json: { model: 'gpt-6.1-sol', usage: { prompt_tokens: 320, completion_tokens: 40 } },
      });
      throw new Error('HTTP 502 bad gateway');
    },
  };
  const { transports, calls } = withStepCalls({ llm: baseLlm } as any);
  await assert.rejects(() => transports.llm.call(baseReq('PANEL_P6_AUDIT_GLM', 'p6_glm_sol', 'gpt-6.1-sol', 'openai')));

  // Stage catches error and writes its own unpriced failed row.
  const stageRow = toFailedCallCostEntry('PANEL_P6_AUDIT_GLM', 'p6_glm_sol', 'gpt-6.1-sol', 360, 'HTTP 502 bad gateway');
  const merged = withFailedTryRows([], [stageRow], calls);
  assert.equal(merged.length, 1, 'must NOT duplicate the stage-written failed row');
  assert.equal(merged[0].stage, 'PANEL_P6_AUDIT_GLM');
  assert.equal(merged[0].seat, 'p6_glm_sol');
  assert.equal(merged[0].i, 320, 'stage row must be upgraded with provider usage');
  assert.equal(merged[0].o, 40);
  assert.notEqual(merged[0].priced, false, 'upgraded row with provider usage must be priced');
});

test('FT-1c (AG test 3): unhandled throw after 1 answered + 1 failed preserves both AND deduplicates in-place cp.call_costs mutation', async () => {
  let n = 0;
  const baseLlm = {
    call: async (req: any) => {
      n++;
      if (n === 1) return { text: 'first ok', prompt_tokens: 200, completion_tokens: 50, cost_usd: 0.005, elapsed_ms: 100 };
      req.onFailedTry?.({ error: 'HTTP 500 internal', elapsed_ms: 200, retried: false });
      throw new Error('HTTP 500 internal');
    },
  };
  const { transports, calls } = withStepCalls({ llm: baseLlm } as any);
  const r1 = await transports.llm.call(baseReq('PANEL_JUDGING', 'sol', 'gpt-6.1-sol', 'openai'));
  await assert.rejects(() => transports.llm.call(baseReq('PANEL_JUDGING', 'spark', 'muse-spark-1.3', 'meta')));

  // Standard throw: cp.call_costs untouched -> both answered + failed restored.
  const restored = withFailedTryRows([], [], calls, true);
  assert.equal(restored.length, 2);
  assert.ok(restored.some(r => r.seat === 'sol' && r.prompt_tokens === 200));
  assert.ok(restored.some(r => r.seat === 'spark' && r.priced === false));

  // Hardening #2: if stage mutated cp.call_costs in place before throwing, answered row is NOT duplicated.
  const mutatedAfter = [toCallCostEntry('PANEL_JUDGING', 'sol', 'gpt-6.1-sol', r1)];
  const deduped = withFailedTryRows([], mutatedAfter, calls, true);
  assert.equal(deduped.length, 2, 'must not duplicate already-mutated answered row on throw');
  assert.equal(deduped.filter(r => r.seat === 'sol').length, 1);
  assert.equal(deduped.filter(r => r.seat === 'spark').length, 1);
});

test('FT-1d (AG test 4): engine-refused NOT_SENT adds 0 rows, and cross-step isolation prevents step 1 tries leaking into step 2', async () => {
  const refuseLlm = {
    call: async (req: any) => {
      if (req.stage === 'S1') throw new Error('step_deadline_exceeded before attempt');
      throw new Error('No live endpoint configured for fam=openai');
    },
  };
  const s1 = withStepCalls({ llm: refuseLlm } as any);
  await assert.rejects(() => s1.transports.llm.call(baseReq('S1', 'sol', 'gpt-6.1-sol', 'openai')));
  assert.equal(withFailedTryRows([], [], s1.calls, true).length, 0);

  const s2 = withStepCalls({ llm: refuseLlm } as any);
  await assert.rejects(() => s2.transports.llm.call(baseReq('S2', 'sol', 'gpt-6.1-sol', 'openai')));
  assert.equal(withFailedTryRows([], [], s2.calls, true).length, 0);

  // Cross-step isolation: step 1 failure does not leak into step 2.
  const failOnce = {
    call: async () => { throw new Error('HTTP 503'); },
  };
  const stepA = withStepCalls({ llm: failOnce } as any);
  await assert.rejects(() => stepA.transports.llm.call(baseReq('A', 'sol', 'gpt-6.1-sol', 'openai')));
  const stepB = withStepCalls({ llm: { call: async () => ({ text: 'ok', prompt_tokens: 10, completion_tokens: 5 }) } } as any);
  await stepB.transports.llm.call(baseReq('B', 'sol', 'gpt-6.1-sol', 'openai'));
  assert.equal(stepA.calls.failed.length, 1);
  assert.equal(stepB.calls.failed.length, 0);
});

test('FT-2: usage-on-failure (OpenAI SSE drop after usage chunk + OpenRouter usage.cost) priced without CHARGE NOT KNOWN; unpriced gets single CHARGE NOT KNOWN prefix', async () => {
  // 2a. OpenAI SSE stream emits usage chunk then errors mid-stream via real createLiveLlmTransport.
  const encoder = new TextEncoder();
  const sseFetch: typeof fetch = async () => {
    let step = 0;
    const stream = new ReadableStream({
      pull(controller) {
        if (step === 0) {
          step++;
          controller.enqueue(encoder.encode('data: {"id":"chatcmpl-1","model":"gpt-6.1-sol","choices":[{"delta":{"content":"partial"}}]}\n\n'));
          controller.enqueue(encoder.encode('data: {"id":"chatcmpl-1","model":"gpt-6.1-sol","choices":[],"usage":{"prompt_tokens":1234,"completion_tokens":56}}\n\n'));
          return;
        }
        controller.error(new Error('stream dropped mid-flight'));
      },
    });
    return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const liveLlm = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://mock.openai.local/v1/chat/completions', apiKey: 'test-key' } },
    fetchImpl: sseFetch,
    maxTries: 1,
  });
  const { transports, calls } = withStepCalls({ llm: liveLlm } as any);
  await assert.rejects(() =>
    transports.llm.call({
      stage: 'PANEL_JUDGING',
      seat: 'sol',
      fam: 'openai',
      model: 'gpt-6.1-sol',
      messages: [{ role: 'user', content: 'judge' }],
      max_tokens: 100,
      timeout_ms: 5000,
    }),
  );
  const sseRows = withFailedTryRows([], [], calls, true);
  assert.ok(sseRows.length >= 1, 'SSE drop must emit failed try row(s)');
  const pricedSse = sseRows.find(r => (r.i || 0) === 1234 && (r.o || 0) === 56);
  assert.ok(pricedSse, `SSE drop after usage chunk must preserve i=1234, o=56; got ${JSON.stringify(sseRows)}`);
  assert.notEqual(pricedSse.priced, false);
  const payloadSse = buildDebateRowTokensPayload('ODV1-sse', [pricedSse]);
  const callMetaSse = (payloadSse.p_calls[0] as any)?.error || '';
  assert.ok(!String(callMetaSse).startsWith(CHARGE_NOT_KNOWN), 'priced SSE failure must NOT carry CHARGE NOT KNOWN prefix');

  // 2b. Hardening #1: OpenRouter failure body with usage: { cost: 0.0123 } and zero i/o tokens is kept priced.
  const orLlm = {
    call: async (req: any) => {
      req.onFailedTry?.({
        error: 'HTTP 502 upstream error',
        elapsed_ms: 150,
        retried: false,
        json: { model: 'moonshotai/kimi-k3.2-flash', usage: { cost: 0.0123 } },
      });
      throw new Error('HTTP 502 upstream error');
    },
  };
  const orStep = withStepCalls({ llm: orLlm } as any);
  await assert.rejects(() => orStep.transports.llm.call(baseReq('ROUND_D1', 'kimi', 'moonshotai/kimi-k3.2-flash', 'openrouter')));
  const orRows = withFailedTryRows([], [], orStep.calls, true);
  assert.equal(orRows.length, 1);
  assert.equal(orRows[0].cost_usd, 0.0123);
  assert.notEqual(orRows[0].priced, false);

  // 2c. Unpriced failure gets single CHARGE NOT KNOWN prefix (Hardening #3 prevents double prefix) and renders CHARGE NOT KNOWN in markdown.
  const unpriced1 = toFailedCallCostEntry('ROUND_D1', 'sol', 'gpt-6.1-sol', 120, 'HTTP 504 timeout');
  const unpricedAlreadyPrefixed = toFailedCallCostEntry('ROUND_D2', 'sol', 'gpt-6.1-sol', 120, `${CHARGE_NOT_KNOWN}: HTTP 504 timeout`);
  const payloadUnpriced = buildDebateRowTokensPayload('ODV1-unp', [unpriced1, unpricedAlreadyPrefixed]);
  assert.equal((payloadUnpriced.p_calls[0] as any).error, `${CHARGE_NOT_KNOWN}: HTTP 504 timeout`);
  assert.equal((payloadUnpriced.p_calls[1] as any).error, `${CHARGE_NOT_KNOWN}: HTTP 504 timeout`, 'must not double-prefix CHARGE NOT KNOWN');

  const md = formatDebateMarkdown({
    ...createInitialCheckpoint(makeStubReq()),
    seats: makeStubSeats(),
    call_costs: [unpriced1],
  } as any);
  assert.ok(md.includes(CHARGE_NOT_KNOWN), 'cost markdown must print CHARGE NOT KNOWN for unpriced failed call');
  assert.ok(!md.includes('| gpt-6.1-sol | 1 | 0 | 0 | 0 | 0 | no price |'), 'must not print "no price" for unpriced failed call');
});

test('FT-3: cancelled-run mid-step preserves failed + answered rows on both normal-return cancel and catch-path cancel', async () => {
  // Catch-path cancel via runDebateStep when stage throws and db.isRunCancelled returns true.
  const makeCp = (stage_cursor: string): any => {
    const base = createInitialCheckpoint(makeStubReq());
    return {
      ...base,
      stage_cursor,
      rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' },
      seats: makeStubSeats(),
      flags: { ...base.flags, regrade_dry: true },
    };
  };

  // Catch-path cancel on SYNTHESIS: pre-step check is false, mid-step llm fails, post-throw check returns true.
  let cancelPoll = 0;
  const catchRes = await stepDebate(
    makeCp('SYNTHESIS'),
    {
      llm: {
        call: async (req: any) => {
          req.onFailedTry?.({ error: 'HTTP 503 during cancel', elapsed_ms: 50, retried: false });
          throw new Error('HTTP 503 during cancel');
        },
      },
      db: {},
      checkpoints: {
        isCancelled: async () => {
          cancelPoll++;
          return cancelPoll >= 2;
        },
      },
    } as any,
  );
  assert.equal(catchRes.cancelled, true);
  assert.equal(catchRes.done, true);
  assert.ok((catchRes.call_costs || []).some(c => c.priced === false && String(c.error).includes('HTTP 503 during cancel')), 'catch-path cancel must keep failed call cost row');

  // Normal-return cancel via withRowsOf check (mirrors runner.ts:524 + 650).
  const beforeCp = makeCp('ROUND_D1');
  const nextCp = { ...beforeCp, cancelled: true, call_costs: [toCallCostEntry('ROUND_D1', 'claude', 'claude-sonnet-5-6', { prompt_tokens: 100, completion_tokens: 20 })] };
  const afterNormal = withRowsOf(beforeCp, nextCp, {
    answered: [],
    failed: [{ req: baseReq('ROUND_D1', 'claude', 'claude-sonnet-5-6', 'anthropic'), error: 'HTTP 502', elapsed_ms: 40, retried: true }],
  });
  assert.equal(afterNormal.call_costs.length, 2);

  // DEF-FCCR-1 regression: real stepDebate must snapshot cp.call_costs before `try` so an in-place
  // cp.call_costs.push(answered) followed by a stage throw never duplicates the answered row.
  // SYNTHESIS calls llm.call (succeeds -> recorded in calls.answered, AND mutates cp.call_costs in place),
  // then reading res.text throws straight into runner.ts catch (`withRowsOf(beforeCp, cp, calls, true)`).
  // Without `beforeCp` snapshot in runner.ts, before===after causes withFailedTryRows to duplicate the answered row.
  const mutateCp = makeCp('SYNTHESIS');
  const origPush = mutateCp.call_costs.push.bind(mutateCp.call_costs);
  let llmCalls = 0;
  const mutRes = await stepDebate(
    mutateCp,
    {
      llm: {
        call: async (req: any) => {
          llmCalls++;
          const baseResp = { finish_reason: 'stop', prompt_tokens: 150, completion_tokens: 40, elapsed_ms: 10 };
          origPush(toCallCostEntry(req.stage, req.seat, req.model, baseResp as any));
          return Object.defineProperty({ ...baseResp }, 'text', {
            enumerable: true,
            get() {
              throw new Error('simulated post-LLM stage throw');
            },
          });
        },
      },
      db: {},
    } as any,
  );
  assert.equal(llmCalls, 1);
  assert.equal(mutRes.stage_cursor, 'FAILED', 'stage must actually enter runner.ts catch path');
  assert.equal((mutRes.call_costs || []).filter(c => c.priced !== false).length, 1, 'in-place answered row must NOT be duplicated when stage throws after llm.call');

  // Advisory #1 regression: OpenAI SSE emitting a usage chunk followed by an inline {"error":...} chunk
  // must preserve usage on the failed try (priced failure row, not CHARGE NOT KNOWN).
  const sseErrTransport = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://mock.openai.local/v1/chat/completions', apiKey: 'test-key' } },
    maxTries: 1,
    fetchImpl: async () => {
      const enc = new TextEncoder();
      const chunks = [
        'data: {"id":"chatcmpl-err1","model":"gpt-6.1-sol","choices":[{"delta":{"content":"hi"}}],"usage":{"prompt_tokens":321,"completion_tokens":19}}\n\n',
        'data: {"error":{"message":"backend inline stream error","type":"server_error"}}\n\n',
      ];
      let idx = 0;
      const stream = new ReadableStream({
        pull(ctrl) {
          if (idx < chunks.length) ctrl.enqueue(enc.encode(chunks[idx++]));
          else ctrl.close();
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    },
  });
  const sseErrStep = withStepCalls({ llm: sseErrTransport } as any);
  await assert.rejects(() =>
    sseErrStep.transports.llm.call({
      ...baseReq('PANEL_JUDGING', 'sol', 'gpt-6.1-sol', 'openai'),
      messages: [{ role: 'user', content: 'judge' }],
      max_tokens: 100,
      timeout_ms: 5000,
    }),
  );
  assert.equal(sseErrStep.calls.failed.length, 1);
  assert.equal((sseErrStep.calls.failed[0].json as any)?.usage?.prompt_tokens, 321);
  assert.equal((sseErrStep.calls.failed[0].json as any)?.usage?.completion_tokens, 19);
  const sseErrRows = withFailedTryRows([], [], sseErrStep.calls, true);
  assert.equal(sseErrRows.length, 1);
  assert.notEqual(sseErrRows[0].priced, false, 'SSE usage+inline-error failure must stay priced');
  assert.equal(sseErrRows[0].i, 321);
  assert.equal(sseErrRows[0].o, 19);
});

test('FT-4: both switch states (TWO_QUESTIONS_RULE=0/1, READERS_LAYERS_RULE=0/1) preserve failed-try rows identically', () => {
  const prevTq = process.env.TWO_QUESTIONS_RULE;
  const prevRl = process.env.READERS_LAYERS_RULE;
  try {
    for (const sw of ['0', '1']) {
      process.env.TWO_QUESTIONS_RULE = sw;
      process.env.READERS_LAYERS_RULE = sw;
      const rows = withFailedTryRows([], [], {
        answered: [],
        failed: [{ req: baseReq('PANEL_JUDGING', 'sol', 'gpt-6.1-sol', 'openai'), error: 'HTTP 503', elapsed_ms: 90, retried: false }],
      });
      assert.equal(rows.length, 1);
      assert.equal(rows[0].priced, false);
      assert.equal(rows[0].failed_try, true);
    }
  } finally {
    if (prevTq === undefined) delete process.env.TWO_QUESTIONS_RULE;
    else process.env.TWO_QUESTIONS_RULE = prevTq;
    if (prevRl === undefined) delete process.env.READERS_LAYERS_RULE;
    else process.env.READERS_LAYERS_RULE = prevRl;
  }
});
