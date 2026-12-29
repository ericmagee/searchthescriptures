import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  extractWholeLedgerReconFallback,
  resolveValidatedReconAcceptGrade,
  type CanonicalChecklist,
  type EnforcerReferenceTable,
  type FourLayers,
  type ReconsiderationReply,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

// These tests hold the rule on a break at a "MEETS" as it is without the builds on a break by meaning; phase315 and phase316 test those.
for (const n of ['BREAK_BY_MEANING_DEFENDER_ENABLED', 'BREAK_BY_MEANING_CHALLENGER_ENABLED']) delete process.env[n];

const LAYERS_BREAK_DEF: FourLayers = {
  l1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
  l2: 'gennao (G1080): to beget; ek (G1537): out of, origin',
  l3: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
  links: {
    l1: 'Matthew 1:20 states the origin of what is conceived is of the Holy Ghost.',
    l2: 'gennao with ek names origin of begetting.',
    l3: 'Luke 1:35 confirms the divine act without human father.',
  },
  l4: 'Defender answer does not meet the origin wording of Matthew 1:20, breaking D1.',
};

const LAYERS_BREAK_CHAL: FourLayers = {
  l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
  l2: 'sperma (G4690): seed; sarx (G4561): flesh',
  l3: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  links: {
    l1: 'Romans 1:3 states bodily descent from David according to the flesh.',
    l2: 'sperma and sarx name physical bodily seed.',
    l3: 'Acts 2:30 places Christ of David loins according to flesh.',
  },
  l4: 'Challenger answer leaves bodily seed unmet, breaking C1.',
};

const LAYERS_LINK_CONCEDE: FourLayers = {
  l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
  l2: 'synerchomai (G4905): to come together',
  l3: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
  links: {
    l1: 'Matthew 1:18 places finding with child before coming together.',
    l2: 'synerchomai covers household and conjugal union.',
    l3: 'Matthew 1:20 names the Holy Ghost as origin.',
  },
  l4: 'Defender own words conceded D1 cannot hold against the verse order.',
};

const ROUNDS: Record<string, string> = {
  CR1: [
    '## MY CHAIN',
    '1. D1: Joseph was the bodily father of Christ.',
    '2. D2 (KEYSTONE): Christ is David seed through Joseph.',
  ].join('\n'),
  DR1: [
    '## MY CHAIN',
    '1. C1: No man begot Christ; his flesh came through Mary alone.',
    '2. CK (KEYSTONE): No man begot Christ.',
  ].join('\n'),
  CR2: 'Defender round 2 text.',
  DR2: 'Challenger round 2 text.',
  CR3: [
    'ANSWER TO MATTHEW 1:20:',
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    '[L4] I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
  ].join('\n'),
  DR3: [
    'ANSWER TO ROMANS 1:3:',
    '[L1] Romans 1:3 "made of the seed of David according to the flesh;"',
    '[L4] I say Romans 1:3 is met by mother lineage alone without a human father.',
  ].join('\n'),
  CR4: 'Defender round 4 text.',
  DR4: 'Challenger round 4 text.',
};

const CHECKLIST: CanonicalChecklist = {
  links: [
    { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Joseph was bodily father' },
    { id: 'D2', side: 'DEFENDER', num: 2, claim: 'David seed through Joseph', is_keystone: true },
    { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'No man begot Christ' },
    { id: 'CK', side: 'CHALLENGER', num: 0, claim: 'No man begot Christ', is_keystone: true },
  ],
  answer_checks: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', link_id: 'D1' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', link_id: 'C1' },
  ],
  collisions: [
    { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', verses: ['Matthew 1:20'] },
    { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', verses: ['Romans 1:3'] },
  ],
  skipped_unlinked: [],
};

function makeZeroVsZeroLedger(): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: LAYERS_BREAK_DEF, reason: 'Stands initially.' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: LAYERS_BREAK_DEF, reason: 'Keystone stands.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: LAYERS_BREAK_CHAL, reason: 'Stands initially.' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: LAYERS_BREAK_CHAL, reason: 'CK stands.' },
    ],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:20',
        grade: 'MEETS',
        quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
        layers: { ...LAYERS_BREAK_DEF, statement: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.' },
      },
      {
        id: 'V2',
        side: 'CHALLENGER',
        verse: 'Romans 1:3',
        grade: 'MEETS',
        quoted_answer: 'I say Romans 1:3 is met by mother lineage alone without a human father.',
        layers: { ...LAYERS_BREAK_CHAL, statement: 'I say Romans 1:3 is met by mother lineage alone without a human father.' },
      },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED', layers: LAYERS_BREAK_DEF, reason: 'Both readings initially left open.' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'UNDERDETERMINED', layers: LAYERS_BREAK_CHAL, reason: 'Both readings initially left open.' },
    ],
  };
}

function makeDualAlarmOutcome(ledger: VerdictLedger, forceDualAlarm = true): JudgeSeatOutcome {
  const derived = deriveSeatOutcome(ledger);
  assert.equal(derived.dual_self_supported_alarm, true, 'Fixture ledger must trigger 0 vs 0 dual_self_supported_alarm');
  return {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: '{}',
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: derived.result_word,
    derived_outcome: { ...derived, dual_self_supported_alarm: forceDualAlarm },
    verdict_ledger: ledger,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: '{}',
    conversation_messages: [{ role: 'user', content: 'Judge the debate.' }],
  };
}

function makeCp(ref: EnforcerReferenceTable): DebateCheckpoint {
  return {
    run_token: 'ODV1-a6-alarm-test',
    stage_cursor: 'PANEL_RECONSIDERATION',
    done: false,
    error: null,
    request: {
      topic: 'Test topic',
      defender: { engine: 'sonnet', profile: 'oracle', api_model: 'claude-sonnet-5-6' },
      challenger: { engine: 'sonnet', profile: 'plain', api_model: 'claude-sonnet-5-6' },
    },
    flags: { lazy_accept: true },
    seats: {
      judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', role: 'panel' }],
      alternates: [],
      enforcer: { seat: 'glm', fam: 'zai', api_model: 'glm-5.3', role: 'enforcer' },
    },
    rounds: ROUNDS,
    canonical_checklist: CHECKLIST,
    central_enforcer_ref: ref,
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    call_costs: [],
    enforcer_log: [],
  } as unknown as DebateCheckpoint;
}

function makeSameRef(): EnforcerReferenceTable {
  // Exact same grades as judge -> 0 diffs!
  return {
    items: [
      { id: 'D1', kind: 'link', grade: 'STANDS', layers: LAYERS_BREAK_DEF, reason: 'Stands' },
      { id: 'D2', kind: 'link', grade: 'STANDS', layers: LAYERS_BREAK_DEF, reason: 'Stands' },
      { id: 'C1', kind: 'link', grade: 'STANDS', layers: LAYERS_BREAK_CHAL, reason: 'Stands' },
      { id: 'CK', kind: 'link', grade: 'STANDS', layers: LAYERS_BREAK_CHAL, reason: 'Stands' },
      { id: 'V1', kind: 'answer_check', grade: 'MEETS', layers: LAYERS_BREAK_DEF, reason: 'Meets' },
      { id: 'V2', kind: 'answer_check', grade: 'MEETS', layers: LAYERS_BREAK_CHAL, reason: 'Meets' },
      { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', layers: LAYERS_BREAK_DEF, reason: 'Open' },
      { id: 'P2', kind: 'collision', grade: 'UNDERDETERMINED', layers: LAYERS_BREAK_CHAL, reason: 'Open' },
    ],
  };
}

function makeTransports(replies: string[]): { transports: OrchestratorTransports; calls: LlmCallRequest[] } {
  const calls: LlmCallRequest[] = [];
  let idx = 0;
  const transports = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        calls.push(req);
        const text = replies[Math.min(idx++, replies.length - 1)] ?? '{"replies":[]}';
        return { text, finish_reason: 'stop', prompt_tokens: 50, completion_tokens: 30 };
      },
    },
    db: {
      async lookupKjvVerses() {
        return {};
      },
    },
  } as unknown as OrchestratorTransports;
  return { transports, calls };
}

test('ALARM-1: dualAlarm=true, diffs=[]: judge changes V1->MISSES + P1->DEFENDER_LINK_BROKEN (and symmetric Challenger + link CONCEDED) -> enters ledger and flips 0v0', async () => {
  const ref = makeSameRef();
  const cp = makeCp(ref);

  // (a) Defender break: V1 -> MISSES + P1 -> DEFENDER_LINK_BROKEN
  const defLedger = makeZeroVsZeroLedger();
  const defOutcome = makeDualAlarmOutcome(defLedger);
  const { transports: tDef, calls: cDef } = makeTransports([
    JSON.stringify({
      replies: [
        {
          item_id: 'V1',
          action: 'ACCEPT',
          new_grade: 'MISSES',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Defender answer misses the origin wording of Matthew 1:20.',
        },
        {
          item_id: 'P1',
          action: 'ACCEPT',
          new_grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          why_not_fit: 'Matthew 1:20 names the Holy Ghost as the begetting origin, breaking D1.',
          layers: LAYERS_BREAK_DEF,
          reason: 'D1 fails against Matthew 1:20.',
        },
      ],
    }),
  ]);
  const resDef = await runWaveBjReconPhaseForOutcomes(cp, [defOutcome], tDef);
  assert.equal(cDef.length, 1);
  assert.equal(resDef.repliesBySeat.sol.length, 2);
  assert.equal(resDef.repliesBySeat.sol[0].own_grade, 'answer_check');
  assert.equal(resDef.repliesBySeat.sol[1].own_grade, 'collision');
  assert.ok(resDef.logs.some(l => l.rule === 'E-ALARM-OWN-GRADE' && l.item === 'P1' && l.cure_status === 'NEW_GRADE'));
  assert.ok(!resDef.logs.some(l => l.rule === 'E-WITHDRAWN-ANSWER'));

  const appliedDef = applyReconsiderationAndOversight(
    defLedger,
    'sol',
    ref,
    resDef.repliesBySeat.sol,
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(appliedDef.applied, 2);
  assert.equal(appliedDef.refused, 0);
  assert.equal(appliedDef.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
  assert.equal(appliedDef.ledger.collisions.find(c => c.id === 'P1')?.grade, 'DEFENDER_LINK_BROKEN');
  const dAfterDef = deriveSeatOutcome(appliedDef.ledger);
  assert.equal(dAfterDef.def_breakdown.breaks, 1);
  assert.equal(dAfterDef.dual_self_supported_alarm, false);

  // (b) Symmetric Challenger break: V2 -> MISSES + P2 -> CHALLENGER_LINK_BROKEN
  const chalLedger = makeZeroVsZeroLedger();
  const chalOutcome = makeDualAlarmOutcome(chalLedger);
  const { transports: tChal } = makeTransports([
    JSON.stringify({
      replies: [
        {
          item_id: 'V2',
          action: 'ACCEPT',
          new_grade: 'MISSES',
          quoted_answer: 'I say Romans 1:3 is met by mother lineage alone without a human father.',
          layers: LAYERS_BREAK_CHAL,
          reason: 'Challenger answer misses bodily seed according to the flesh.',
        },
        {
          item_id: 'P2',
          action: 'ACCEPT',
          new_grade: 'CHALLENGER_LINK_BROKEN',
          pressed_verse: 'Romans 1:3 "made of the seed of David according to the flesh;"',
          quoted_answer: 'I say Romans 1:3 is met by mother lineage alone without a human father.',
          why_not_fit: 'Romans 1:3 requires bodily seed of David according to the flesh, breaking C1.',
          layers: LAYERS_BREAK_CHAL,
          reason: 'C1 fails against Romans 1:3.',
        },
      ],
    }),
  ]);
  const resChal = await runWaveBjReconPhaseForOutcomes(cp, [chalOutcome], tChal);
  const appliedChal = applyReconsiderationAndOversight(
    chalLedger,
    'sol',
    ref,
    resChal.repliesBySeat.sol,
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(appliedChal.applied, 2);
  assert.equal(appliedChal.ledger.collisions.find(c => c.id === 'P2')?.grade, 'CHALLENGER_LINK_BROKEN');
  const dAfterChal = deriveSeatOutcome(appliedChal.ledger);
  assert.equal(dAfterChal.chal_breakdown.breaks, 1);
  assert.equal(dAfterChal.dual_self_supported_alarm, false);

  // (c) Link own-grade change (D1 -> CONCEDED) + live CK guard (CK -> UNFOOTED_L4 refused until A5)
  const linkLedger = makeZeroVsZeroLedger();
  const linkOutcome = makeDualAlarmOutcome(linkLedger);
  const { transports: tLink } = makeTransports([
    JSON.stringify({
      replies: [
        {
          item_id: 'D1',
          action: 'ACCEPT',
          new_grade: 'CONCEDED',
          layers: LAYERS_LINK_CONCEDE,
          reason: 'Defender own words conceded D1.',
        },
      ],
    }),
  ]);
  const resLink = await runWaveBjReconPhaseForOutcomes(cp, [linkOutcome], tLink);
  assert.equal(resLink.repliesBySeat.sol[0].own_grade, 'link');
  const appliedLink = applyReconsiderationAndOversight(
    linkLedger,
    'sol',
    ref,
    resLink.repliesBySeat.sol,
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(appliedLink.applied, 1);
  assert.equal(appliedLink.ledger.links.find(l => l.id === 'D1')?.status, 'CONCEDED');
  assert.equal(deriveSeatOutcome(appliedLink.ledger).def_breakdown.conceded, 1);

  // Commitment 15 C4.4 (WALL-20086 A): CK is no longer excluded from own_grade='link' UNFOOTED_L4
  const ckUnfootedReply: ReconsiderationReply = {
    item_id: 'CK',
    action: 'ACCEPT',
    own_grade: 'link',
    new_grade: 'UNFOOTED_L4',
    layers: LAYERS_LINK_CONCEDE,
    reason: 'Allowed UNFOOTED_L4 on CK under Commitment 15.',
  };
  assert.equal(resolveValidatedReconAcceptGrade(ckUnfootedReply, undefined), 'UNFOOTED_L4');
});

test('ALARM-2: layerless or contradictory alarm break triggers bounded 1-shot send-back; uncured reply is refused and prior grade stands', async () => {
  const ref = makeSameRef();
  const cp = makeCp(ref);

  // Case 2a: Judge breaks P1 without changing V1 (INTERNAL_CONTRADICTION) and stays uncured on send-back -> refused, prior grade stands
  const ledger2a = makeZeroVsZeroLedger();
  const outcome2a = makeDualAlarmOutcome(ledger2a);
  const { transports: t2a, calls: c2a } = makeTransports([
    JSON.stringify({
      replies: [
        {
          item_id: 'P1',
          action: 'ACCEPT',
          new_grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          why_not_fit: 'Breaks D1.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Breaks D1.',
        },
      ],
    }),
    // Send-back reply still omits V1 -> MISSES and drops layers -> uncured!
    JSON.stringify({
      replies: [
        {
          item_id: 'P1',
          action: 'ACCEPT',
          new_grade: 'DEFENDER_LINK_BROKEN',
          layers: { l1: '', l2: '', l3: '', l4: '' },
          reason: 'Still breaks D1.',
        },
      ],
    }),
  ]);
  const res2a = await runWaveBjReconPhaseForOutcomes(cp, [outcome2a], t2a);
  assert.equal(c2a.length, 2, 'Faulty alarm break must fire bounded 1-shot send-back');
  assert.equal(c2a[1].stage, 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK');
  assert.ok(res2a.logs.some(l => l.rule === 'E-ALARM-OWN-GRADE-SENDBACK'));
  const applied2a = applyReconsiderationAndOversight(
    ledger2a,
    'sol',
    ref,
    res2a.repliesBySeat.sol,
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(applied2a.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED', 'Uncured contradictory alarm break must be refused');

  // Case 2b: Judge cures V1 -> MISSES in the 1-shot send-back (via marksBeside) -> both commit cleanly!
  const ledger2b = makeZeroVsZeroLedger();
  const outcome2b = makeDualAlarmOutcome(ledger2b);
  const { transports: t2b, calls: c2b } = makeTransports([
    JSON.stringify({
      replies: [
        {
          item_id: 'P1',
          action: 'ACCEPT',
          new_grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          why_not_fit: 'Breaks D1 against Matthew 1:20.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Breaks D1.',
        },
      ],
    }),
    JSON.stringify({
      replies: [
        {
          item_id: 'V1',
          action: 'ACCEPT',
          new_grade: 'MISSES',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Misses Matthew 1:20 origin.',
        },
        {
          item_id: 'P1',
          action: 'ACCEPT',
          new_grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          why_not_fit: 'Breaks D1 against Matthew 1:20.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Breaks D1.',
        },
      ],
    }),
  ]);
  const res2b = await runWaveBjReconPhaseForOutcomes(cp, [outcome2b], t2b);
  assert.equal(c2b.length, 2);
  const applied2b = applyReconsiderationAndOversight(
    ledger2b,
    'sol',
    ref,
    res2b.repliesBySeat.sol,
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(applied2b.applied, 2);
  assert.equal(applied2b.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
  assert.equal(applied2b.ledger.collisions.find(c => c.id === 'P1')?.grade, 'DEFENDER_LINK_BROKEN');

  // Case 2c (#7196 regression): send-back reply obeys buildVerdictLedgerRetryUserPrompt using ledger-shaped
  // {"answer_checks":[...],"collisions":[...]} with NO `action` field -> V1 -> MISSES and P1 -> DEFENDER_LINK_BROKEN BOTH apply!
  const ledger2c = makeZeroVsZeroLedger();
  const outcome2c = makeDualAlarmOutcome(ledger2c);
  const { transports: t2c, calls: c2c } = makeTransports([
    JSON.stringify({
      replies: [
        {
          item_id: 'P1',
          action: 'ACCEPT',
          new_grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          why_not_fit: 'Breaks D1 against Matthew 1:20.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Breaks D1.',
        },
      ],
    }),
    JSON.stringify({
      answer_checks: [
        {
          id: 'V1',
          grade: 'MISSES',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          statement: 'Misses Matthew 1:20 origin.',
          layers: { ...LAYERS_BREAK_DEF, statement: 'Misses Matthew 1:20 origin.' },
        },
      ],
      collisions: [
        {
          id: 'P1',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
          why_not_fit: 'Breaks D1 against Matthew 1:20.',
          layers: LAYERS_BREAK_DEF,
          reason: 'Breaks D1.',
        },
      ],
    }),
  ]);
  const res2c = await runWaveBjReconPhaseForOutcomes(cp, [outcome2c], t2c);
  assert.equal(c2c.length, 2);
  const v1Rep2c = res2c.repliesBySeat.sol.find(r => r.item_id.toUpperCase() === 'V1');
  assert.equal(v1Rep2c?.action, 'ACCEPT', 'Ledger-shaped alarm send-back without action field must synthesize ACCEPT, not HOLD');
  assert.equal(v1Rep2c?.own_grade, 'answer_check');
  const applied2c = applyReconsiderationAndOversight(
    ledger2c,
    'sol',
    ref,
    res2c.repliesBySeat.sol,
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(applied2c.applied, 2);
  assert.equal(applied2c.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
  assert.equal(applied2c.ledger.collisions.find(c => c.id === 'P1')?.grade, 'DEFENDER_LINK_BROKEN');
});

test('ALARM-3: dualAlarm=true, diffs=[] with {"replies":[]} keeps prior grades and logs REPLIED (never UNPARSEABLE)', async () => {
  const ref = makeSameRef();
  const cp = makeCp(ref);
  const ledger = makeZeroVsZeroLedger();
  const outcome = makeDualAlarmOutcome(ledger);
  const { transports, calls } = makeTransports(['{"replies":[]}']);

  const res = await runWaveBjReconPhaseForOutcomes(cp, [outcome], transports);
  assert.equal(calls.length, 1);
  assert.equal(res.repliesBySeat.sol.length, 0);
  const reconLog = res.logs.find(l => l.rule === 'E-RECON');
  assert.ok(reconLog);
  assert.equal(reconLog!.cure_status, 'REPLIED', 'Valid empty replies[] on 0v0 alarm must log REPLIED, not UNPARSEABLE');
  assert.ok(!res.logs.some(l => l.rule === 'E-WITHDRAWN-ANSWER'));
  assert.ok(!res.logs.some(l => l.rule === 'E-ALARM-OWN-GRADE'));
});

test('ALARM-4: whole-ledger fallback with dualAlarm=true, diffs=[] extracts grounded changed grades only', () => {
  const orig = makeZeroVsZeroLedger();
  const rawWholeLedger: Record<string, unknown> = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED', layers: LAYERS_LINK_CONCEDE, reason: 'Conceded D1.' },
      // Unchanged link D2 must NOT be emitted
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: LAYERS_BREAK_DEF, reason: 'Stands' },
      // Layerless changed link C1 must NOT be emitted
      { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4', layers: { l1: '', l2: '', l3: '', l4: '' }, reason: 'No layers' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: LAYERS_BREAK_CHAL, reason: 'Stands' },
    ],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:20',
        grade: 'MISSES',
        quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
        statement: 'Defender answer misses the origin wording of Matthew 1:20.',
        layers: { ...LAYERS_BREAK_DEF, statement: 'Defender answer misses the origin wording of Matthew 1:20.' },
      },
      {
        id: 'V2',
        side: 'CHALLENGER',
        verse: 'Romans 1:3',
        grade: 'MEETS',
        quoted_answer: 'I say Romans 1:3 is met by mother lineage alone without a human father.',
        layers: LAYERS_BREAK_CHAL,
      },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D1',
        chal_link: null,
        verse: 'Matthew 1:20',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
        quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
        why_not_fit: 'Breaks D1 against Matthew 1:20.',
        layers: LAYERS_BREAK_DEF,
        reason: 'Breaks D1.',
      },
      {
        id: 'P2',
        def_link: null,
        chal_link: 'C1',
        verse: 'Romans 1:3',
        grade: 'UNDERDETERMINED',
        layers: LAYERS_BREAK_CHAL,
        reason: 'Still open.',
      },
    ],
  };

  // With dualAlarm=false (alarmOwnLedger=null) and diffs=[]: returns 0 replies
  const noAlarmReplies = extractWholeLedgerReconFallback(rawWholeLedger, [], CHECKLIST, null);
  assert.equal(noAlarmReplies.length, 0);

  // With dualAlarm=true (alarmOwnLedger=orig) and diffs=[]: emits ONLY grounded changed items (D1, V1, P1)
  const alarmReplies = extractWholeLedgerReconFallback(rawWholeLedger, [], CHECKLIST, orig);
  assert.deepEqual(
    alarmReplies.map(r => [r.item_id, r.own_grade, r.new_grade]),
    [
      ['D1', 'link', 'CONCEDED'],
      ['V1', 'answer_check', 'MISSES'],
      ['P1', 'collision', 'DEFENDER_LINK_BROKEN'],
    ],
  );
});

test('ALARM-5: dualAlarm=false still refuses unasked non-matching grades (existing non-alarm lock preserved)', () => {
  const ledger = makeZeroVsZeroLedger();
  const ref = makeSameRef();
  const unaskedReply: ReconsiderationReply = {
    item_id: 'P1',
    action: 'ACCEPT',
    new_grade: 'DEFENDER_LINK_BROKEN',
    pressed_verse: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    quoted_answer: 'I say Matthew 1:20 leaves room for Joseph as father alongside the Spirit.',
    why_not_fit: 'Unasked break.',
    layers: LAYERS_BREAK_DEF,
    reason: 'Unasked break.',
  };
  const applied = applyReconsiderationAndOversight(
    ledger,
    'sol',
    ref,
    [unaskedReply],
    [],
    undefined,
    { rounds: ROUNDS, checklist: CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(applied.applied, 0);
  assert.equal(applied.refused, 1);
  assert.ok(applied.refused_reasons?.some(r => r.includes('GRADE_MISMATCH')));
  assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
});
