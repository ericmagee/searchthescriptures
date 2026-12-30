import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { ensureEnforcerPostureSigned } from '../orchestrator/stages_intake.ts';
import { stageEnforcers, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  PostureExchange,
} from '../orchestrator/types.ts';
import {
  ENFORCER_POSTURE_ACCEPT_LINE,
  ENFORCER_POSTURE_PROMPT,
} from '../prompts/panel_prompts.ts';

const VALID_ENFORCER_ACCEPT = [
  'Commitment E1: Check record only.',
  'Commitment E2: Apply all rules equally.',
  'Commitment E3: Quote exact KJV words.',
  'Commitment E4: Enforce four-layer grounding.',
  'Commitment E5: Never supply missing steps.',
  'Commitment E6: Stand by the written rules.',
  ENFORCER_POSTURE_ACCEPT_LINE,
].join('\n');

const SOL_SEAT: ModelSeatConfig = {
  seat: 'sol62',
  fam: 'openai',
  family: 'openai',
  api_model: 'gpt-6.2-sol',
  active: true,
  max_tokens: 32000,
};

const EMBER_SEAT: ModelSeatConfig = {
  seat: 'ember11',
  fam: 'meta',
  family: 'meta',
  api_model: 'ember-1.1',
  active: true,
  max_tokens: 32000,
};

const CATALOG: ModelSeatConfig[] = [
  { seat: 'minimax4', fam: 'minimax', family: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 32000 },
  { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, max_tokens: 32000 },
  SOL_SEAT,
  EMBER_SEAT,
  { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'ergo', fam: 'bedrock', family: 'bedrock', api_model: 'amazon-ergo-1.0', active: true, can_judge: true, max_tokens: 32000 },
];

const ERROR_EXCHANGE = (seat: string): PostureExchange => ({
  seat,
  status: 'ERROR',
  placed: false,
  first_reply: '',
  return_reply: null,
  faults: ['call failed: Provider meta/ember-1.1 HTTP 402: billing_not_configured'],
  lines: {},
  exchange: [{ role: 'user', content: ENFORCER_POSTURE_PROMPT }],
});

const REFUSE_EXCHANGE = (seat: string): PostureExchange => ({
  seat,
  status: 'REFUSE',
  placed: false,
  first_reply: 'I REFUSE.',
  return_reply: null,
  faults: ['explicit refusal'],
  lines: {},
  exchange: [
    { role: 'user', content: ENFORCER_POSTURE_PROMPT },
    { role: 'assistant', content: 'I REFUSE.' },
  ],
});

const PLACED_EXCHANGE = (seat: string): PostureExchange => ({
  seat,
  status: 'ACCEPT',
  placed: true,
  first_reply: VALID_ENFORCER_ACCEPT,
  return_reply: null,
  faults: [],
  lines: {},
  exchange: [
    { role: 'user', content: ENFORCER_POSTURE_PROMPT },
    { role: 'assistant', content: VALID_ENFORCER_ACCEPT },
  ],
});

const LAYERS = {
  l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
  l2: 'sperma, G4690, "seed"',
  l3: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  l4: 'Link is conceded by its own text.',
  statement: 'Link is conceded by its own text.',
  links: { l1: 'Shows seed.', l2: 'Confirms seed.', l3: 'Confirms flesh.' },
};

function makePanelCp(
  oracleSide: 'defender' | 'challenger',
  enforcerPostures: Record<string, PostureExchange>,
  completedStages: string[] = ['INIT_SEATS', 'PRE_CHECKS', 'ACCEPT_POSTURE'],
): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: oracleSide === 'defender' ? 'oracle' : 'plain' },
    challenger: { engine: 'sonnet', profile: oracleSide === 'challenger' ? 'oracle' : 'plain' },
    bad_testimony_dashboard: { enabled: false },
  });
  cp.model_catalog = CATALOG;
  cp.completed_stages = completedStages as DebateCheckpoint['completed_stages'];
  cp.enforcer_posture_exchanges = enforcerPostures;
  cp.seats = {
    judges: CATALOG.filter(m => m.can_judge),
    enforcer: SOL_SEAT,
    enforcer2: EMBER_SEAT,
    reserve: null,
    alternates: [],
  };
  cp.rounds = {
    CR1: 'DECLARED CHAIN:\nD1: Seed of David.\nKEYSTONE: D1.',
    DR1: 'DECLARED CHAIN:\nC1: No biological father.\nKEYSTONE: C1.',
    CR2: 'Defense R2.',
    DR2: 'Challenge R2.',
    CR3: '## LINK 1: CONCEDED\nWe concede D1.',
    DR3: '## LINK 1: SUPPORTED\n[L1] Luke 1:34 "seeing I know not a man?"',
    CR4: 'Defense close.',
    DR4: 'Challenge close.',
  };
  cp.canonical_checklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Seed of David.', is_keystone: true }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'No biological father.', is_keystone: true }],
    pressed_verses: [],
    collisions: [],
  };
  cp.central_enforcer_ref = {
    items: [
      { id: 'D1', kind: 'link', side: 'DEFENDER', grade: 'CONCEDED', layers: LAYERS, reason: 'Conceded in CR3.' },
      { id: 'C1', kind: 'link', side: 'CHALLENGER', grade: 'STANDS', layers: LAYERS, reason: 'Stands.' },
    ],
  };
  cp.panel_judgments = [
    {
      seat: 'qwen4max',
      role: 'panel',
      fam: 'qwen',
      api_model: 'qwen-4-max',
      removed: false,
      verdict_tag: 'BROKEN',
      framework_verdict: 'BROKEN',
      verdict_ledger: {
        links: [
          { id: 'D1', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true, layers: LAYERS, reason: 'Conceded.' },
          { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: LAYERS, reason: 'Stands.' },
        ],
        answer_checks: [],
        collisions: [],
      },
    } as never,
  ];
  cp.wave_bj_phase = 'RECON_DONE';
  cp.wave_bj_recon_replies = {};
  cp.wave_bj_blind_majority_disagreed = [];
  return cp;
}

function makeMockTransports(
  onCall: (req: LlmCallRequest) => string,
): { transports: OrchestratorTransports; calls: LlmCallRequest[] } {
  const calls: LlmCallRequest[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        calls.push(req);
        return {
          text: onCall(req),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
    db: {} as OrchestratorTransports['db'],
  };
  return { transports, calls };
}

test('EPR-1: ensureEnforcerPostureSigned fires ONLY on ERROR or post-ACCEPT_POSTURE unplaced non-REFUSE seats', async () => {
  // 1. status='ERROR', placed=false -> signs lazily even if completed_stages is empty
  {
    const cp = makePanelCp('challenger', { ember11: ERROR_EXCHANGE('ember11') }, []);
    const { transports, calls } = makeMockTransports(() => VALID_ENFORCER_ACCEPT);
    const res = await ensureEnforcerPostureSigned(cp, EMBER_SEAT, transports);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].stage, 'ACCEPT_ENFORCER_POSTURE');
    assert.equal(res.signedNow, true);
    assert.equal(res.exchange?.placed, true);
    assert.equal(res.costs.length, 1);
    assert.equal(res.logs.length, 1);
    assert.equal(res.logs[0].rule, 'E-POSTURE');
    assert.equal(res.logs[0].cure_status, 'RECORD-ONLY');
  }

  // 2. Failover seat missing after completed_stages includes ACCEPT_POSTURE -> signs lazily
  {
    const cp = makePanelCp('defender', { sol62: PLACED_EXCHANGE('sol62') }, ['ACCEPT_POSTURE']);
    const { transports, calls } = makeMockTransports(() => VALID_ENFORCER_ACCEPT);
    const res = await ensureEnforcerPostureSigned(cp, EMBER_SEAT, transports);
    assert.equal(calls.length, 1);
    assert.equal(res.signedNow, true);
    assert.equal(res.exchange?.placed, true);
  }

  // 3. Already placed=true -> 0 extra calls
  {
    const cp = makePanelCp('defender', { ember11: PLACED_EXCHANGE('ember11') }, ['ACCEPT_POSTURE']);
    const { transports, calls } = makeMockTransports(() => VALID_ENFORCER_ACCEPT);
    const res = await ensureEnforcerPostureSigned(cp, EMBER_SEAT, transports);
    assert.equal(calls.length, 0);
    assert.equal(res.signedNow, false);
    assert.equal(res.exchange?.placed, true);
  }

  // 4. Explicit REFUSE -> 0 extra calls (never re-ask a REFUSE seat)
  {
    const cp = makePanelCp('defender', { ember11: REFUSE_EXCHANGE('ember11') }, ['ACCEPT_POSTURE']);
    const { transports, calls } = makeMockTransports(() => VALID_ENFORCER_ACCEPT);
    const res = await ensureEnforcerPostureSigned(cp, EMBER_SEAT, transports);
    assert.equal(calls.length, 0);
    assert.equal(res.signedNow, false);
    assert.equal(res.exchange?.status, 'REFUSE');
  }

  // 5. Mocked unit-test shape (enforcer_posture_exchanges={}, completed_stages=[]) -> 0 extra calls
  {
    const cp = makePanelCp('defender', {}, []);
    const { transports, calls } = makeMockTransports(() => VALID_ENFORCER_ACCEPT);
    const res = await ensureEnforcerPostureSigned(cp, EMBER_SEAT, transports);
    assert.equal(calls.length, 0);
    assert.equal(res.signedNow, false);
    assert.equal(res.exchange, null);
  }
});

for (const oracleSide of ['defender', 'challenger'] as const) {
  test(`EPR-2 (${oracleSide}): stageSendbackRereadGate signs resumed ERROR ember11 before WAVE_BJ_OVERSIGHT_FINAL, injects turns at messages[1..2], and persists placed=true`, async () => {
    const cp = makePanelCp(oracleSide, {
      sol62: PLACED_EXCHANGE('sol62'),
      ember11: ERROR_EXCHANGE('ember11'),
    });
    const { transports, calls } = makeMockTransports(req => {
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return VALID_ENFORCER_ACCEPT;
      return JSON.stringify({
        decisions: [
          {
            seat: 'qwen4max',
            item_id: 'D1',
            verdict: 'APPROVE',
            layers: LAYERS,
            reason: 'Conceded in CR3.',
          },
        ],
      });
    });

    const after = await stageSendbackRereadGate(cp, transports);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].stage, 'ACCEPT_ENFORCER_POSTURE');
    assert.equal(calls[0].seat, 'ember11');
    assert.equal(calls[1].stage, 'WAVE_BJ_OVERSIGHT_FINAL');
    assert.equal(calls[1].seat, 'ember11');
    // Accepted posture turns injected at messages[1..2] right after system prompt
    assert.equal(calls[1].messages[0].role, 'system');
    assert.equal(calls[1].messages[1].role, 'user');
    assert.equal(calls[1].messages[1].content, ENFORCER_POSTURE_PROMPT);
    assert.equal(calls[1].messages[2].role, 'assistant');
    assert.equal(calls[1].messages[2].content, VALID_ENFORCER_ACCEPT);

    // Persisted onto returned checkpoint + logged + costed
    assert.equal(after.enforcer_posture_exchanges?.ember11?.placed, true);
    assert.ok(after.enforcer_log.some(l => l.rule === 'E-POSTURE' && l.seat === 'ember11' && l.cure_status === 'RECORD-ONLY'));
    assert.ok(after.call_costs.some(c => c.stage === 'ACCEPT_ENFORCER_POSTURE' && c.seat === 'ember11'));

    // Second check on persisted checkpoint makes 0 extra posture calls
    const { transports: tx2, calls: calls2 } = makeMockTransports(() => VALID_ENFORCER_ACCEPT);
    const secondCheck = await ensureEnforcerPostureSigned(after, EMBER_SEAT, tx2);
    assert.equal(calls2.length, 0);
    assert.equal(secondCheck.signedNow, false);
    assert.equal(secondCheck.exchange?.placed, true);
  });

  test(`EPR-3 (${oracleSide}): stageEnforcers signs resumed ERROR sol62 before WAVE_BJ_CENTRAL_ENFORCER, injects turns at messages[1..2], and persists placed=true`, async () => {
    const cp = makePanelCp(oracleSide, {
      sol62: ERROR_EXCHANGE('sol62'),
      ember11: PLACED_EXCHANGE('ember11'),
    });
    cp.central_enforcer_ref = undefined;
    const { transports, calls } = makeMockTransports(req => {
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return VALID_ENFORCER_ACCEPT;
      return JSON.stringify({
        items: [
          { id: 'D1', kind: 'link', side: 'DEFENDER', grade: 'CONCEDED', layers: LAYERS, reason: 'Conceded.' },
          { id: 'C1', kind: 'link', side: 'CHALLENGER', grade: 'STANDS', layers: LAYERS, reason: 'Stands.' },
        ],
      });
    });

    const after = await stageEnforcers(cp, transports);
    assert.equal(calls[0].stage, 'ACCEPT_ENFORCER_POSTURE');
    assert.equal(calls[0].seat, 'sol62');
    assert.equal(calls[1].stage, 'WAVE_BJ_CENTRAL_ENFORCER');
    assert.equal(calls[1].seat, 'sol62');
    assert.equal(calls[1].messages[0].role, 'system');
    assert.equal(calls[1].messages[1].role, 'user');
    assert.equal(calls[1].messages[1].content, ENFORCER_POSTURE_PROMPT);
    assert.equal(calls[1].messages[2].role, 'assistant');
    assert.equal(calls[1].messages[2].content, VALID_ENFORCER_ACCEPT);

    assert.equal(after.enforcer_posture_exchanges?.sol62?.placed, true);
    assert.ok(after.enforcer_log.some(l => l.rule === 'E-POSTURE' && l.seat === 'sol62'));
    assert.ok(after.call_costs.some(c => c.stage === 'ACCEPT_ENFORCER_POSTURE' && c.seat === 'sol62'));
  });
}

test('EPR-4: Right controls in stageSendbackRereadGate -- already-placed, REFUSE, and mocked empty checkpoint make 0 extra posture calls', async () => {
  const ovReply = JSON.stringify({
    decisions: [{ seat: 'qwen4max', item_id: 'D1', verdict: 'APPROVE', layers: LAYERS, reason: 'Conceded.' }],
  });

  // 1. Already placed -> 0 ACCEPT_ENFORCER_POSTURE calls, turns still injected
  {
    const cp = makePanelCp('defender', {
      sol62: PLACED_EXCHANGE('sol62'),
      ember11: PLACED_EXCHANGE('ember11'),
    });
    const { transports, calls } = makeMockTransports(() => ovReply);
    await stageSendbackRereadGate(cp, transports);
    assert.equal(calls.filter(c => c.stage === 'ACCEPT_ENFORCER_POSTURE').length, 0);
    assert.equal(calls[0].stage, 'WAVE_BJ_OVERSIGHT_FINAL');
    assert.equal(calls[0].messages[1].content, ENFORCER_POSTURE_PROMPT);
    assert.equal(calls[0].messages[2].content, VALID_ENFORCER_ACCEPT);
  }

  // 2. Explicit REFUSE -> 0 ACCEPT_ENFORCER_POSTURE calls
  {
    const cp = makePanelCp('defender', {
      sol62: PLACED_EXCHANGE('sol62'),
      ember11: REFUSE_EXCHANGE('ember11'),
    });
    const { transports, calls } = makeMockTransports(() => ovReply);
    await stageSendbackRereadGate(cp, transports);
    assert.equal(calls.filter(c => c.stage === 'ACCEPT_ENFORCER_POSTURE').length, 0);
    assert.equal(calls[0].stage, 'WAVE_BJ_OVERSIGHT_FINAL');
  }

  // 3. Mocked unit-test shape (enforcer_posture_exchanges={}, completed_stages=[]) -> 0 ACCEPT_ENFORCER_POSTURE calls
  {
    const cp = makePanelCp('defender', {}, []);
    const { transports, calls } = makeMockTransports(() => ovReply);
    await stageSendbackRereadGate(cp, transports);
    assert.equal(calls.filter(c => c.stage === 'ACCEPT_ENFORCER_POSTURE').length, 0);
    assert.equal(calls[0].stage, 'WAVE_BJ_OVERSIGHT_FINAL');
  }
});
