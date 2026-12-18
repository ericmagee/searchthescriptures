/**
 * Wave BD (`debate-engine-ts v0.66.0`) Verification Suite (`Ruling 129` fast targeted suite)
 *
 * Verifies `#4109` (Live Debate 52 Vercel 800s `ENFORCERS` timeout fix):
 *  1. `SERVICE_VERSION === '0.66.0'`, `ENFORCERS_STEP_BUDGET_MS === 240_000`, `44/44` Vercel mirrors byte-identical.
 *  2. Multi-step checkpointed `ENFORCERS` resume (with full JSON serialization between steps, simulating
 *     Live Debate 52's 261s primer + 266s rest + retries + format retry + Oversight + code grounding)
 *     produces 100% identical `panel_judgments[].sb_items`, `enforcer_log` (0 duplicates), `call_costs`
 *     (0 duplicates), and `enforcer_seats_used` as fast single-step execution, while stamping `ENFORCERS_STEP_<N>`.
 *  3. Fast runs (`< 240s`) stay contiguous in 1 step with 0 yields (preserving warm cache & single-step tests).
 *  4. `ALT_ENFORCE` multi-step resume equivalence (`active_alt_pass.enforcers_partial`, `ALT_ENFORCE_STEP_<N>`,
 *     deferred `completed_sub_stages`, and clean clear on completion or provider error).
 *  5. Router `/api/debate/step` (`handleRequest`) auto-chains across repeated `stage_cursor = 'ENFORCERS'` hops
 *     and transitions cleanly to `SENDBACK_REREAD_GATE`.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  ENFORCERS_STEP_BUDGET_MS,
  stageAltEnforce,
  stageEnforcers,
} from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../../..');

let passed = 0;
async function runTest(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

const VALID_4L_WHY =
  '[L1] "And they shall go forth, and look upon the carcases of the men that have transgressed against me" (Isaiah 66:24) | [L2] Hebrew H6297 peger means dead body | [L3] Malachi 4:3 "for they shall be ashes under the soles of your feet" | [L4] Carcases are corpses, not immortal souls.';

const BAD_L4_WHY =
  '[L1] "And they shall go forth, and look upon the carcases of the men that have transgressed against me" (Isaiah 66:24) | [L2] Hebrew H6297 peger means dead body | [L3] Malachi 4:3 "for they shall be ashes under the soles of your feet" | [L4] ' +
  'This Layer 4 inference deliberately exceeds one hundred thirty characters so the E-4L validator holds it on the first pass and triggers E-ENF-FORMAT-RETRY.';

function makeSeatCfg(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    provider: fam,
    active: true,
    max_tokens: 16000,
  };
}

function buildMultiBatchJudgment(seat: string, idx: number, padChars: number): JudgeSeatOutcome {
  const pad = 'x'.repeat(padChars);
  const lines: string[] = [
    'AT ISSUE:',
    'P1: D1 vs C1 -- Isaiah 66:24; Malachi 4:3',
    'COLLISION POINTS:',
    `D1 vs C1: DEFENDER LINK BROKEN -- POINT: P1 -- ${pad}`,
    `ANSWER CHECK: Isaiah 66:24 -- [CR1] -- MEANS: "carcases ${idx} ${pad.slice(0, 200)}" -- ANSWER: "corpses" -- MEETS`,
  ];
  for (let k = 2; k <= 14; k++) {
    lines.push(
      `ANSWER CHECK: Malachi 4:3 -- [CR2] -- MEANS: "ashes ${idx}_${k} ${pad}" -- ANSWER: "ashes under feet" -- MEETS`,
    );
  }
  lines.push(
    'KEYSTONE: D1 -- BROKEN -- Carcases are dead bodies.',
    'DEFENSE STANDING: COLLAPSED (2 conceded)',
    'CHALLENGE STANDING: SELF-SUPPORTED (0 conceded)',
    'VERDICT: BROKEN',
    'RESULT: CHALLENGER WINS',
  );
  return {
    seat,
    fam: 'openai',
    api_model: 'openai/gpt-6.1-sol',
    role: 'panel',
    verdict: 'BROKEN',
    defense_standing: 'COLLAPSED',
    conceded_links: 2,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
    raw_text: lines.join('\n'),
    removed: false,
    drv_items: [
      ...(idx === 0
        ? [
            {
              rule: 'K-S3',
              live: true,
              line: 'Isaiah 66:24 mentions unquenchable fire.',
              response_line: 'Cured: Isaiah 66:24 refers to carcases.',
            } as unknown as JudgeSeatOutcome['drv_items'][number],
          ]
        : []),
    ],
    sb_items:
      idx === 0
        ? [
            {
              rule: 'E-LAY',
              line: 'KEYSTONE: D1 -- BROKEN',
              why: 'Code-made ungrounded send-back candidate for grounding test',
              four_layer_ok: false,
            },
          ]
        : [],
    conversation_messages: [],
  };
}

function buildBaseCheckpoint(mode: 'panel' | 'alternate'): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Does Isaiah 66:24 teach immortal torment or dead carcases?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const sol62 = makeSeatCfg('sol62', 'openai', 'openai/gpt-6.2-sol');
  const ds1214 = makeSeatCfg('deepseek', 'deepseek', 'deepseek/deepseek-v4.1-flash-1214');
  const sol = makeSeatCfg('sol', 'openai', 'openai/gpt-6.1-sol');
  const qwen = makeSeatCfg('qwen4max', 'qwen', 'qwen/qwen-4-max');
  const terra = makeSeatCfg('chatgpt', 'openai', 'openai/gpt-6.1-terra');
  cp.model_catalog = [sol62, ds1214, sol, qwen, terra];
  cp.seats = {
    defender: makeSeatCfg('minimax4', 'minimax', 'minimax/minimax-m4'),
    challenger: makeSeatCfg('spark', 'meta', 'meta/muse-spark'),
    synthesis: sol,
    enforcer: sol62,
    enforcer2: ds1214,
    panel: [sol, qwen, terra],
    panel_expected: ['sol', 'qwen4max', 'chatgpt'],
    alternates: [makeSeatCfg('grok', 'xai', 'x-ai/grok-4.7')],
    single_judge: sol,
  };
  cp.rounds = {
    d1: 'Defender [CR1]: Isaiah 66:24 says "And they shall go forth, and look upon the carcases of the men that have transgressed against me".',
    c1: 'Challenger [DR1]: Malachi 4:3 says "And ye shall tread down the wicked; for they shall be ashes under the soles of your feet".',
    d2: 'Defender [CR2]: Hebrew H6297 peger means dead body.',
    c2: 'Challenger [DR2]: Fire is unquenched while consuming.',
  };
  cp.verse_sheets = {
    'Isaiah 66:24': [
      {
        book: 'Isaiah',
        chapter: 66,
        verse: 24,
        text: 'And they shall go forth, and look upon the carcases of the men that have transgressed against me: for their worm shall not die, neither shall their fire be quenched; and they shall be an abhorring unto all flesh.',
      },
    ],
    'Malachi 4:3': [
      {
        book: 'Malachi',
        chapter: 4,
        verse: 3,
        text: 'And ye shall tread down the wicked; for they shall be ashes under the soles of your feet in the day that I shall do this, saith the LORD of hosts.',
      },
    ],
  };

  // ~2,600 chars per item x ~42 items -> > 100,000 chars -> 3 batches (> 40,000 CALL_CHARS each)!
  const judgments = [
    buildMultiBatchJudgment('sol', 0, 2400),
    buildMultiBatchJudgment('qwen4max', 1, 2400),
    buildMultiBatchJudgment('chatgpt', 2, 2400),
  ];

  if (mode === 'panel') {
    cp.stage_cursor = 'ENFORCERS';
    cp.panel_judgments = judgments;
  } else {
    cp.stage_cursor = 'ALT_ENFORCE';
    cp.active_alt_pass = {
      pass_num: 1,
      role: 'alternate',
      stage_name: 'ALTERNATE_PASS_1',
      pool: [],
      outcomes: judgments.map(j => ({ ...j, role: 'alternate' })),
      pending_sb: [],
      pending_late: [],
      completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE', 'ALT_FUM'],
    };
  }
  return cp;
}

function makeMockEnforcerTransports(opts: {
  advanceClockByStage?: (stage: string) => number;
  clockRef: { now: number };
}): {
  transports: OrchestratorTransports;
  calls: string[];
  checkpoints: Map<string, DebateCheckpoint>;
} {
  const calls: string[] = [];
  const checkpoints = new Map<string, DebateCheckpoint>();

  const parseDueIds = (userContent: string): string[] => {
    const ids: string[] = [];
    for (const m of userContent.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*([^\r\n]+)/g)) {
      ids.push(m[1].trim());
    }
    if (ids.length === 0) {
      for (const m of userContent.matchAll(/ITEM\s+(K\d+\.1)\b/g)) {
        ids.push(m[1].trim());
      }
    }
    return ids;
  };

  const llmCall = async (req: LlmCallRequest): Promise<LlmCallResponse> => {
    calls.push(`${req.stage}:${req.seat}`);
    if (opts.advanceClockByStage) {
      opts.clockRef.now += opts.advanceClockByStage(req.stage);
    }
    const userMsg = [...req.messages].reverse().find(m => m.role === 'user')?.content || '';
    const dueIds = parseDueIds(userMsg);

    let text = '';
    if (req.stage.includes('OVERSIGHT')) {
      // Alternate APPROVE on first, VETO on second (if any), APPROVE on rest
      text = dueIds
        .map((id, i) =>
          i === 1
            ? `OVERSIGHT: ${id} -- VETO -- ${VALID_4L_WHY}`
            : `OVERSIGHT: ${id} -- APPROVE -- ${VALID_4L_WHY}`,
        )
        .join('\n');
    } else if (req.stage.includes('FORMAT_RETRY')) {
      text = dueIds
        .map(id => `ENFORCER: ${id} -- DISAGREE -- RIGHT: STANDS -- ${VALID_4L_WHY}`)
        .join('\n');
    } else if (req.stage.includes('CODE_SB_GROUND')) {
      text = dueIds
        .map(id => `ENFORCER: ${id} -- DISAGREE -- RIGHT: BROKEN -- ${VALID_4L_WHY}`)
        .join('\n');
    } else if (req.stage.includes('_RETRY')) {
      text = dueIds.map(id => `ENFORCER: ${id} -- AGREE`).join('\n');
    } else if (req.stage.includes('_ES2_')) {
      text = dueIds
        .map(id => `ENFORCER: ${id} -- DISAGREE -- RIGHT: MISSES -- ${VALID_4L_WHY}`)
        .join('\n');
    } else if (req.stage === 'ENFORCERS' || req.stage.includes('KS3_ENFORCER')) {
      text = dueIds.map(id => `ENFORCER: ${id} -- AGREE`).join('\n');
    } else {
      // Primary batch 0 / batch 2 / batch 3:
      // - Emit 1 valid DISAGREE on item 0 (will hit Oversight)
      // - Emit 1 E-4L >130c DISAGREE on item 1 of batch 0 (will trigger E-ENF-FORMAT-RETRY)
      // - Omit the LAST item of batch 0 (will trigger Missing-ID retry!)
      // - Emit AGREE on everything else
      const isPrimer = !/_BATCH_\d+$/.test(req.stage);
      const lines: string[] = [];
      for (let i = 0; i < dueIds.length; i++) {
        const id = dueIds[i];
        if (isPrimer && i === dueIds.length - 1) continue; // omit -> triggers missing-ID retry
        if (isPrimer && i === 0) {
          lines.push(`ENFORCER: ${id} -- DISAGREE -- RIGHT: MISSES -- ${VALID_4L_WHY}`);
        } else if (isPrimer && i === 1) {
          lines.push(`ENFORCER: ${id} -- DISAGREE -- RIGHT: STANDS -- ${BAD_L4_WHY}`);
        } else if (!isPrimer && i === 0) {
          lines.push(`ENFORCER: ${id} -- DISAGREE -- RIGHT: MISSES -- ${VALID_4L_WHY}`);
        } else {
          lines.push(`ENFORCER: ${id} -- AGREE`);
        }
      }
      text = lines.join('\n');
    }

    return {
      text,
      finish_reason: 'stop',
      prompt_tokens: 1000,
      completion_tokens: 100,
      cost_usd: 0.01,
    };
  };

  const transports: OrchestratorTransports = {
    llm: { call: llmCall },
    db: {
      loadModelConfig: async () => [],
      loadJudgeOrder: async () => ({ version: 1, panel: [], alternate: [] }),
      loadArsenal: async () => ({
        sights: [],
        conclusions: [],
        guards: [],
        counts: { sights: 0, conclusions: 0, guards: 0 },
      }),
      lookupKjvVerses: async () => ({}),
      lookupL2Words: async () => ({}),
      recordDebateRow: async () => ({ recorded: true, id: 'mock-id' }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.1 }),
      recordDebateJudgment: async () => ({}),
      recordEnforcerLog: async () => ({}),
      deriveDebateOutcome: async () => ({ outcome: 'CHALLENGER PREVAILS', panel_verdict: 'BROKEN', panel_split: '3-0' }),
    },
    checkpoints: {
      load: async tok => {
        const saved = checkpoints.get(tok);
        return saved ? (JSON.parse(JSON.stringify(saved)) as DebateCheckpoint) : null;
      },
      save: async (tok, cp) => {
        checkpoints.set(tok, JSON.parse(JSON.stringify(cp)) as DebateCheckpoint);
      },
      isCancelled: async () => false,
    },
  };

  return { transports, calls, checkpoints };
}

function normalizeLogsForCompare(logs: DebateCheckpoint['enforcer_log']) {
  return logs.map(l => ({
    seat: l.seat,
    seat_role: l.seat_role,
    kind: l.kind,
    rule: l.rule,
    item: l.item,
    cure_status: l.cure_status,
    cure_reason: l.cure_reason,
  }));
}

function normalizeCostsForCompare(costs: DebateCheckpoint['call_costs']) {
  return costs.map(c => ({
    stage: c.stage,
    seat: c.seat,
    model: c.model,
    prompt_tokens: c.prompt_tokens,
    completion_tokens: c.completion_tokens,
  }));
}

await runTest('BD-1 (SERVICE_VERSION >= 0.66.0, ENFORCERS_STEP_BUDGET_MS === 240_000, 44/44 Vercel mirrors byte-identical)', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:6[6-9]|[7-9]\d+)\.\d+$/);
  assert.equal(ENFORCERS_STEP_BUDGET_MS, 240_000);
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'sync_vercel_engine.mjs'), '--check'], {
    encoding: 'utf8',
  });
  assert.match(out, /SYNC CHECK PASS: 44 runtime TS files byte-identical/);
});

await runTest('BD-2 (ENFORCERS multi-step checkpoint resume === single-step output, 0 duplicate logs/costs, Live Debate 52 timings)', async () => {
  const realDateNow = Date.now;
  try {
    // Run A: fast single-step execution (< 240s total)
    const clockA = { now: 1_797_600_000_000 };
    Date.now = () => clockA.now;
    const mockA = makeMockEnforcerTransports({
      clockRef: clockA,
      advanceClockByStage: () => 10,
    });
    const cpA0 = buildBaseCheckpoint('panel');
    const cpA = await stepDebate(cpA0, mockA.transports);
    assert.equal(cpA.stage_cursor, 'SENDBACK_REREAD_GATE');
    assert.equal(cpA.enforcers_partial, null);
    assert.ok(mockA.calls.some(c => c.startsWith('JUDGE_ENFORCER_BATCH_2:')), 'Test fixture must exercise >= 2 primary batches');
    assert.ok(mockA.calls.some(c => c.includes('OVERSIGHT')), 'Test fixture must exercise Oversight');
    assert.ok(mockA.calls.some(c => c.includes('FORMAT_RETRY')), 'Test fixture must exercise E-ENF-FORMAT-RETRY');
    assert.ok(mockA.calls.some(c => c.includes('CODE_SB_GROUND')), 'Test fixture must exercise CODE_SB_GROUND');

    // Run B: slow multi-step execution simulating Live Debate 52 (261s primer, 266s rest, 250s retries/format/oversight)
    const clockB = { now: 1_797_600_000_000 };
    Date.now = () => clockB.now;
    const mockB = makeMockEnforcerTransports({
      clockRef: clockB,
      advanceClockByStage: stage => {
        if (stage === 'JUDGE_ENFORCER') return 261_000;
        if (stage.startsWith('JUDGE_ENFORCER_BATCH_')) return 266_000;
        if (stage.includes('_RETRY')) return 250_000;
        if (stage.includes('_ES2_')) return 250_000;
        if (stage.includes('OVERSIGHT')) return 250_000;
        return 10_000;
      },
    });
    let cpB = buildBaseCheckpoint('panel');
    const phasesSeen: string[] = [];
    let steps = 0;
    while (cpB.stage_cursor === 'ENFORCERS' && steps < 12) {
      cpB = await stepDebate(cpB, mockB.transports);
      // Force full JSON round-trip like Supabase debate_checkpoints persistence!
      cpB = JSON.parse(JSON.stringify(cpB)) as DebateCheckpoint;
      steps++;
      if (cpB.enforcers_partial) phasesSeen.push(cpB.enforcers_partial.phase);
    }

    assert.equal(cpB.stage_cursor, 'SENDBACK_REREAD_GATE', 'Multi-step ENFORCERS must advance cleanly to SENDBACK_REREAD_GATE');
    assert.equal(cpB.enforcers_partial, null, 'enforcers_partial must be cleared on completion');
    assert.ok(steps >= 4, `Expected >= 4 chained ENFORCERS steps under Live Debate 52 timings, got ${steps} (${phasesSeen.join(' -> ')})`);
    assert.ok(phasesSeen.includes('primer_done'), `Expected primer_done yield, saw ${phasesSeen.join(', ')}`);
    assert.ok(phasesSeen.includes('batches_done'), `Expected batches_done yield, saw ${phasesSeen.join(', ')}`);
    assert.ok(phasesSeen.includes('primary_done') || phasesSeen.includes('oversight_done'), `Expected pre-oversight/post-oversight yield, saw ${phasesSeen.join(', ')}`);
    assert.ok(cpB.stage_times?.ENFORCERS_STEP_1, 'ENFORCERS_STEP_1 timing key must be recorded');
    assert.ok(cpB.stage_times?.[`ENFORCERS_STEP_${steps}`], `ENFORCERS_STEP_${steps} timing key must be recorded`);

    // 100% behavioral identity: sb_items, enforcer_log, call_costs, enforcer_seats_used
    assert.deepEqual(
      cpB.panel_judgments.map(j => ({ seat: j.seat, sb_items: j.sb_items })),
      cpA.panel_judgments.map(j => ({ seat: j.seat, sb_items: j.sb_items })),
      'Multi-step panel_judgments[].sb_items must match single-step 1:1',
    );
    assert.deepEqual(
      normalizeLogsForCompare(cpB.enforcer_log),
      normalizeLogsForCompare(cpA.enforcer_log),
      'Multi-step enforcer_log must match single-step 1:1 with 0 duplicates',
    );
    assert.deepEqual(
      normalizeCostsForCompare(cpB.call_costs),
      normalizeCostsForCompare(cpA.call_costs),
      'Multi-step call_costs must match single-step 1:1 with 0 duplicates',
    );
    assert.deepEqual(cpB.enforcer_seats_used, cpA.enforcer_seats_used);
  } finally {
    Date.now = realDateNow;
  }
});

await runTest('BD-3 (Fast warm-cache run < 240s stays contiguous in 1 single ENFORCERS step with 0 yields)', async () => {
  const realDateNow = Date.now;
  try {
    const clock = { now: 1_797_600_000_000 };
    Date.now = () => clock.now;
    const mock = makeMockEnforcerTransports({
      clockRef: clock,
      advanceClockByStage: () => 10_000, // ~12 calls x 10s = ~120s < 240s
    });
    const out = await stageEnforcers(buildBaseCheckpoint('panel'), mock.transports);
    assert.equal(out.stage_cursor, 'SENDBACK_REREAD_GATE');
    assert.equal(out.enforcers_partial, null);
    assert.ok(out.call_costs.length >= 4);
  } finally {
    Date.now = realDateNow;
  }
});

await runTest('BD-4 (ALT_ENFORCE multi-step checkpoint resume === single-step output + error clears enforcers_partial)', async () => {
  const realDateNow = Date.now;
  try {
    // Fast single-step ALT_ENFORCE
    const clockA = { now: 1_797_600_000_000 };
    Date.now = () => clockA.now;
    const mockA = makeMockEnforcerTransports({ clockRef: clockA, advanceClockByStage: () => 10 });
    const cpA = await stepDebate(buildBaseCheckpoint('alternate'), mockA.transports);
    assert.equal(cpA.stage_cursor, 'ALT_SENDBACK');
    assert.equal(cpA.active_alt_pass?.enforcers_partial, null);
    assert.ok(cpA.active_alt_pass?.completed_sub_stages?.includes('ALT_ENFORCE'));

    // Slow multi-step ALT_ENFORCE
    const clockB = { now: 1_797_600_000_000 };
    Date.now = () => clockB.now;
    const mockB = makeMockEnforcerTransports({
      clockRef: clockB,
      advanceClockByStage: stage => (stage.includes('ENFORCER') ? 260_000 : 10_000),
    });
    let cpB = buildBaseCheckpoint('alternate');
    let steps = 0;
    while (cpB.stage_cursor === 'ALT_ENFORCE' && steps < 12) {
      cpB = await stepDebate(cpB, mockB.transports);
      cpB = JSON.parse(JSON.stringify(cpB)) as DebateCheckpoint;
      steps++;
      if (cpB.stage_cursor === 'ALT_ENFORCE') {
        assert.ok(cpB.active_alt_pass?.enforcers_partial, 'active_alt_pass.enforcers_partial must be populated while yielding');
        assert.ok(
          !cpB.active_alt_pass?.completed_sub_stages?.includes('ALT_ENFORCE'),
          'ALT_ENFORCE must NOT be marked complete until final step',
        );
      }
    }
    assert.equal(cpB.stage_cursor, 'ALT_SENDBACK');
    assert.equal(cpB.active_alt_pass?.enforcers_partial, null);
    assert.ok(cpB.active_alt_pass?.completed_sub_stages?.includes('ALT_ENFORCE'));
    assert.ok(steps >= 3, `Expected >= 3 ALT_ENFORCE steps, got ${steps}`);
    assert.ok(cpB.stage_times?.ALT_ENFORCE_STEP_1, 'ALT_ENFORCE_STEP_1 timing key must be recorded');
    assert.deepEqual(
      cpB.active_alt_pass?.outcomes.map(j => ({ seat: j.seat, sb_items: j.sb_items })),
      cpA.active_alt_pass?.outcomes.map(j => ({ seat: j.seat, sb_items: j.sb_items })),
    );
    assert.deepEqual(normalizeLogsForCompare(cpB.enforcer_log), normalizeLogsForCompare(cpA.enforcer_log));
    assert.deepEqual(normalizeCostsForCompare(cpB.call_costs), normalizeCostsForCompare(cpA.call_costs));

    // Error path clears enforcers_partial cleanly
    const cpErrIn = buildBaseCheckpoint('alternate');
    cpErrIn.active_alt_pass!.enforcers_partial = {
      stage_prefix: 'ALTERNATE_PASS_1',
      phase: 'primer_done',
      primary_seat_used: 'sol62',
      batch_responses: [{ text: 'ENFORCER: X -- AGREE', finish_reason: 'stop' }],
    };
    const errTx = makeMockEnforcerTransports({ clockRef: clockA }).transports;
    errTx.llm.call = async () => {
      throw new Error('simulated provider outage');
    };
    const cpErrOut = await stageAltEnforce(cpErrIn, errTx);
    assert.equal(cpErrOut.stage_cursor, 'ALT_FINALIZE');
    assert.equal(cpErrOut.active_alt_pass?.enforcers_partial, null);
  } finally {
    Date.now = realDateNow;
  }
});

await runTest('BD-5 (/api/debate/step auto-chains cleanly across repeated ENFORCERS hops until SENDBACK_REREAD_GATE)', async () => {
  const realDateNow = Date.now;
  try {
    const clock = { now: 1_797_600_000_000 };
    Date.now = () => clock.now;
    const mock = makeMockEnforcerTransports({
      clockRef: clock,
      advanceClockByStage: stage => (stage === 'JUDGE_ENFORCER' ? 261_000 : 10_000),
    });
    const cp0 = buildBaseCheckpoint('panel');
    await mock.transports.checkpoints!.save(cp0.run_token, cp0);

    const chainedTargets: string[] = [];
    let expectedStage = 'ENFORCERS';
    let hops = 0;
    while (expectedStage === 'ENFORCERS' && hops < 6) {
      hops++;
      const req = new Request('https://truth-app-dashboard.vercel.app/api/debate/step', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer test-tok',
        },
        body: JSON.stringify({
          run_token: cp0.run_token,
          expected_stage: expectedStage,
          auto_chain: true,
        }),
      });
      const res = await handleRequest(req, {
        transports: mock.transports,
        authToken: 'test-tok',
        onAutoChain: (_tok, _url, _auth, st) => {
          if (st) chainedTargets.push(st);
        },
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as { stage_cursor: string; skipped?: boolean };
      assert.notEqual(data.skipped, true, 'ENFORCERS continuation hop must not be skipped');
      expectedStage = data.stage_cursor;
    }
    await new Promise(r => setImmediate(r));
    assert.equal(hops, 2, 'Expected exactly 2 hops (primer_done -> SENDBACK_REREAD_GATE)');
    assert.equal(expectedStage, 'SENDBACK_REREAD_GATE');
    assert.deepEqual(chainedTargets, ['ENFORCERS', 'SENDBACK_REREAD_GATE']);
  } finally {
    Date.now = realDateNow;
  }
});

console.log(`\nALL ${passed} WAVE BD (v0.66.0) TESTS PASSED.`);
