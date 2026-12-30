/**
 * Phase 90b: Unified Phase II Draft 11 Slice (b) + Slice (c) Rev 2 Verification Suite.
 *
 * Covers ALL 28 fixes from W4 WALL-16934 (#1..#18), W1 WALL-16937 (#19..#24),
 * and Slice (c) WALL-16936 / WALL-16938 (c1..c4), including real Run 77 stored-page
 * verification (`inputs/ts77/checkpoint.json`) matching W1's `b.ts` and `h.ts`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  applyPhase2DebaterRoundUserPrompt,
  buildStatementPageMeta,
  checkJudgeCodeViolations,
  collectPageNumberedItems,
  extractTakenBackQuoteFromStatementAnswer,
  findStatementVsGradePartings,
  formatDebaterOpenEntriesBlock,
  formatEntryLayersFromCard,
  formatJudgeRecordS7,
  formatViolationStatementV1,
  isPhase2DebatersEntriesEffective,
  matchDualP6Violations,
  parseP6AuditReply,
  PHASE1_POSITIONS_KEYSTONE_QUESTION_B,
  PHASE2_A4_SEND_BACK_TAIL,
  PHASE2_N5_INSPECTION_ADDITION,
  PHASE2_S6_COMMITMENT4_ADD,
  PHASE2_V3_STEP2_CODE_VIOLATION,
  resolveBadTestimonyDashboardConfig,
  validateConcedeAnswersVsAcknowledgment,
  validateJudgeAcknowledgment,
  type BadTestimonyDashboardState,
  type Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import {
  deriveSeatOutcome,
  extractComparableChargeLines,
  hasSubstantivePassedOverReason,
  parseStatementArray,
  validateJudgeLedger,
  validateJudgeStatement,
  type CanonicalChecklist,
  type JudgeStatementEntry,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  buildPhase2Call1SendBackPrompt,
  buildPhase2Call2SendBackPrompt,
  buildPhase2JudgeCall1Messages,
  buildPhase2JudgeCall2UserPrompt,
  buildPhase2ViolationSendBackPrompt,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
  getPhase2CommitmentsText,
} from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stageAltCure,
  stageAltJudge,
  stagePanelBuild,
  stagePanelCall1SendBack,
  stagePanelCuring,
  stagePanelJudging,
  stagePanelJudgingCall2,
  stagePanelOversightAnswers,
  stagePanelV2ViolationReply,
} from '../orchestrator/stages_panel.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const SAMPLE_KJV_MAP: Record<string, string> = {
  '2 samuel 7:12':
    'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
  'luke 2:48':
    'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
  'matthew 1:20':
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  'matthew 1:21':
    'And she shall bring forth a son, and thou shalt call his name JESUS: for he shall save his people from their sins.',
  'romans 1:3':
    'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'luke 1:35':
    'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
};

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    'DECLARED CHAIN:',
    'D1: The seed of David is promised through the fathers line (2 Samuel 7:12).',
    'D2: Joseph is named the father of Jesus in Luke 2:48.',
    'D3: Therefore Christ had a biological father from the line of David.',
    '[L1] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels"',
    '[L2] sperma G4690 seed.',
    '[L3] Romans 1:3 "made of the seed of David according to the flesh;"',
    '[L4] Davidic seed proceeds through the named father Joseph.',
  ].join('\n'),
  DR1: [
    'DECLARED CHAIN:',
    'C1: Matthew 1:20 states that which is conceived in her is of the Holy Ghost.',
    'C2: Therefore no human father was involved.',
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    '[L2] gennao G1080 begotten.',
    '[L3] Luke 1:34 "How shall this be, seeing I know not a man?"',
    '[L4] Conception was by the Holy Ghost without a man.',
  ].join('\n'),
  CR2: 'Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3.',
  DR2: 'Challenger presses Luke 1:34 and Matthew 1:25.',
  CR3: 'Covenant marker does not erase Joseph.',
  DR3: 'Legal fatherhood explains the title.',
  CR4: 'Defender closing: Joseph is the named father and Davidic seed stands.',
  DR4: 'Challenger closing: Matthew 1:20 stands as written.',
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [
    { id: 'D1', text: 'The seed of David is promised through the fathers line' },
    { id: 'D2', text: 'Joseph is named the father of Jesus in Luke 2:48' },
    { id: 'D3', text: 'Therefore Christ had a biological father from the line of David', is_keystone: true },
  ],
  challenger_links: [
    { id: 'C1', text: 'Matthew 1:20 states that which is conceived in her is of the Holy Ghost' },
    { id: 'CK', text: 'Therefore no human father was involved', is_keystone: true },
  ],
  pressed_verses: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Luke 2:48' },
  ],
  collisions: [{ id: 'P1', def_link: 'D2', chal_link: 'C1', verse: 'Matthew 1:20' }],
};

function makeCleanLedger(): VerdictLedger {
  return {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: `2 Samuel 7:12 "${SAMPLE_KJV_MAP['2 samuel 7:12']}"`,
          l2: 'NOT LAID',
          l3: 'Romans 1:3',
          l4: 'Seed of David stands on 2 Samuel 7:12.',
        },
      },
      {
        id: 'D2',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: `Luke 2:48 "${SAMPLE_KJV_MAP['luke 2:48']}"`,
          l2: 'NOT LAID',
          l3: 'Romans 1:3',
          l4: 'Luke 2:48 stands.',
        },
      },
      {
        id: 'D3',
        side: 'DEFENDER',
        status: 'STANDS',
        is_keystone: true,
        reason: 'Keystone stands on Davidic seed.',
        layers: {
          l1: `2 Samuel 7:12 "${SAMPLE_KJV_MAP['2 samuel 7:12']}"`,
          l2: 'NOT LAID',
          l3: 'Romans 1:3',
          l4: 'Keystone stands.',
        },
      },
      {
        id: 'C1',
        side: 'CHALLENGER',
        status: 'STANDS',
        layers: {
          l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
          l2: 'NOT LAID',
          l3: 'Luke 1:34',
          l4: 'C1 stands.',
        },
      },
      {
        id: 'CK',
        side: 'CHALLENGER',
        status: 'STANDS',
        is_keystone: true,
        reason: 'Challenger keystone stands.',
        layers: {
          l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
          l2: 'NOT LAID',
          l3: 'Luke 1:34',
          l4: 'CK stands.',
        },
      },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Luke 2:48', grade: 'MEETS' },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D2',
        chal_link: 'C1',
        verse: 'Matthew 1:20',
        grade: 'STANDS',
        layers: {
          l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
          l2: 'NOT LAID',
          l3: 'Luke 2:48',
          l4: 'Both links hold their text.',
        },
      },
    ],
    statement_answers: [
      {
        side: 'DEFENDER',
        point: 'STRONGEST',
        id: 'D1',
        grade: 'STANDS',
        layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D1 stands cleanly.' },
      },
      {
        side: 'DEFENDER',
        point: 'WEAKEST',
        id: 'D2',
        grade: 'STANDS',
        layers: { l1: 'Luke 2:48', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D2 stands cleanly.' },
      },
      {
        side: 'CHALLENGER',
        point: 'STRONGEST',
        id: 'C1',
        grade: 'STANDS',
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:34', l4: 'C1 stands cleanly.' },
      },
      {
        side: 'CHALLENGER',
        point: 'WEAKEST',
        id: 'CK',
        grade: 'STANDS',
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:34', l4: 'CK stands cleanly.' },
      },
    ],
  };
}

function makeCleanStatement(): JudgeStatementEntry[] {
  return [
    {
      side: 'DEFENDER',
      point: 'STRONGEST',
      id: 'D1',
      against: 'C1',
      round: 'CR1',
      line: 'D1: The seed of David is promised through the fathers line (2 Samuel 7:12).',
      layers: {
        l1: `2 Samuel 7:12 "${SAMPLE_KJV_MAP['2 samuel 7:12']}"`,
        l2: 'sperma G4690 seed.',
        l3: 'Romans 1:3',
        l4: 'Seed proceeds from bowels and flesh.',
      },
    },
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      id: 'D2',
      fault: 'NONE',
      round: 'CR1',
      line: 'D2: Joseph is named the father of Jesus in Luke 2:48.',
      same_test: { line: '[DR1] C1: Matthew 1:20 states that which is conceived in her is of the Holy Ghost.', weakens: 'NO', why: 'Words differ.' },
      layers: {
        l1: `Luke 2:48 "${SAMPLE_KJV_MAP['luke 2:48']}"`,
        l2: 'NOT LAID',
        l3: 'Romans 1:3',
        l4: 'No fault found in D2 on Luke 2:48 and Romans 1:3.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'STRONGEST',
      id: 'C1',
      against: 'D2',
      round: 'DR1',
      line: 'C1: Matthew 1:20 states that which is conceived in her is of the Holy Ghost.',
      layers: {
        l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
        l2: 'gennao G1080 begotten.',
        l3: 'Luke 1:34',
        l4: 'Presses Matthew 1:20 directly.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'WEAKEST',
      id: 'CK',
      fault: 'NONE',
      round: 'DR1',
      line: 'C2: Therefore no human father was involved.',
      same_test: { line: '[CR1] D2: Joseph is named the father of Jesus in Luke 2:48.', weakens: 'NO', why: 'Words differ.' },
      layers: {
        l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
        l2: 'NOT LAID',
        l3: 'Luke 1:34',
        l4: 'No fault found in CK across Matthew 1:20 and Luke 1:34.',
      },
    },
  ];
}

function makeSampleDashboard(overrides?: Partial<BadTestimonyDashboardState>): BadTestimonyDashboardState {
  const cfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    partAEnabled: true,
    statementEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    violationStatementsEnabled: true,
    prompts: {
      judgeHeader: 'THE POSITIONS',
      keystoneQuestion: PHASE1_POSITIONS_KEYSTONE_QUESTION_B,
    },
  });
  return {
    enabled: true,
    config: cfg,
    status: 'OK',
    warnings: [],
    calls: [],
    final_entries: [],
    sign_offs: [],
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_num: 1,
        keystone_round: 'CR1',
        keystone_line: 'D3: Therefore Christ had a biological father from the line of David.',
        grants: [{ num: 2, round: 'CR2', quote: 'Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3.' }],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_num: 3,
        keystone_round: 'DR1',
        keystone_line: 'C2: Therefore no human father was involved.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    phase2_ledger: [],
    phase2_entered_conceded: [],
    ...overrides,
  };
}

// ============================================================================
// TEST 1: #1 (Call 2 live rules 1-4 + adverse reply fields), #17 (no unapproved wrappers), #18 (switch gating), #24(b) (N5 gating)
// ============================================================================
test('Rev 2 Test 1: #1 Call 2 rules 1-4, #17 no unapproved wrappers, #18 switch-gated JSON, #24b N5 gating', async () => {
  const fullCfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    partAEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    violationStatementsEnabled: true,
  });

  // #1: Call 2 prompt carries ALL live Wave BJ rules 1-4 & adverse-grade reply fields!
  const call2Prompt = buildPhase2JudgeCall2UserPrompt(makeCleanStatement(), fullCfg);
  assert.ok(call2Prompt.includes('1. Emit ONLY atomic grades in strict JSON'));
  assert.ok(call2Prompt.includes('UNFOOTED_L4'));
  assert.ok(call2Prompt.includes('KEPT-LIMB'));
  assert.ok(call2Prompt.includes('pressed_verse'));
  assert.ok(call2Prompt.includes('quoted_answer'));
  assert.ok(call2Prompt.includes('why_not_fit'));
  assert.ok(call2Prompt.includes('"concede_answers"'));
  assert.ok(call2Prompt.includes('"statement_answers"'));

  // #17: ZERO unapproved Call 1 / Call 2 wrapper lines anywhere!
  const call1Input = {
    topic: 'Did Jesus have a biological father?',
    rounds: SAMPLE_ROUNDS,
  };
  const call1Msgs = buildPhase2JudgeCall1Messages(call1Input, SAMPLE_CHECKLIST, fullCfg, 'THE POSITIONS\n1. line');
  assert.ok(!call1Msgs[0].content.includes('CALL 1 (BEFORE ANY GRADE):'));
  assert.ok(!call1Msgs[1].content.includes('CALL 1 (BEFORE ANY GRADE):'));
  assert.ok(!call2Prompt.includes('CALL 2 (GRADES):'));

  const call2A4 = buildPhase2Call2SendBackPrompt(['D1: missing layers'], true, fullCfg);
  assert.ok(call2A4.includes(PHASE2_A4_SEND_BACK_TAIL));
  assert.ok(!call2A4.includes('Fix ONLY the form defect(s) above'));

  // #18: Disabling individual switches omits their JSON keys cleanly!
  const ackOnlyCfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    partAEnabled: true,
    statementEnabled: false,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: false,
    statementHeldAgainstGradesEnabled: false,
    violationStatementsEnabled: false,
  });
  const call1AckOnly = buildPhase2JudgeCall1Messages(call1Input, SAMPLE_CHECKLIST, ackOnlyCfg, 'THE POSITIONS');
  assert.ok(call1AckOnly[0].content.includes('"dashboard_acknowledgment"'));
  assert.ok(!call1AckOnly[0].content.includes('"statement":'));

  const call1A4AckOnly = buildPhase2Call1SendBackPrompt(['Line 2: reason too short'], false, ackOnlyCfg);
  assert.ok(call1A4AckOnly.includes('"dashboard_acknowledgment"'));
  assert.ok(!call1A4AckOnly.includes('"statement"'));

  const call2NoExtras = buildPhase2JudgeCall2UserPrompt([], ackOnlyCfg);
  assert.ok(!call2NoExtras.includes('"concede_answers"'));
  assert.ok(!call2NoExtras.includes('"statement_answers"'));

  const v2PromptNoConcede = buildPhase2ViolationSendBackPrompt(
    [
      {
        num: 1,
        seat: 'sol',
        source: 'CODE',
        kind: 'test',
        commitment: 9,
        commitment_sentence: 'Commitment 9.',
        own_words: 'w',
        what_it_did: 'd',
        why_breaks_rule: 'r',
        layers: null,
        judge_action: 'DID NOT ANSWER',
      },
    ],
    2,
    false,
    ackOnlyCfg,
  );
  assert.ok(!v2PromptNoConcede.includes('"concede_answers"'));
  assert.ok(!v2PromptNoConcede.includes('"statement_answers"'));

  // #24(b): One-call path N5 block (stages_panel.ts:940) must ONLY appear when BOTH violationStatementsEnabled AND statementHeldAgainstGradesEnabled are true!
  const runOneCallN5Probe = async (violOn: boolean, stmtHeldOn: boolean): Promise<string> => {
    let cpProbe = createInitialCheckpoint({
      topic: 'Did Jesus have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: false,
        statementEnabled: false,
        acknowledgmentEnabled: false,
        concedeByCountEnabled: false,
        violationStatementsEnabled: violOn,
        statementHeldAgainstGradesEnabled: stmtHeldOn,
      },
    });
    cpProbe.rounds = SAMPLE_ROUNDS;
    cpProbe.canonical_checklist = SAMPLE_CHECKLIST;
    cpProbe.stage_cursor = 'PANEL_JUDGING';
    cpProbe.seats = {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
      challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
      judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.2-sol', active: true }],
      reserve: null,
      alternates: [],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
      single_judge: null,
    };
    cpProbe.posture_accepted = { sol: true };
    cpProbe = stagePanelBuild(cpProbe);
    let captured = '';
    await stagePanelJudging(cpProbe, {
      db: { readVersesByRefs: async () => [] } as any,
      llm: {
        call: async req => {
          captured = req.messages.map(m => m.content).join('\n');
          return { text: JSON.stringify(makeCleanLedger()), ms: 1 };
        },
      } as any,
    });
    return captured;
  };
  const oneCallViolOnly = await runOneCallN5Probe(true, false);
  assert.ok(oneCallViolOnly.length > 0);
  assert.ok(!oneCallViolOnly.includes(PHASE2_N5_INSPECTION_ADDITION));
  const oneCallOff = buildVerdictLedgerJudgeMessages(call1Input, SAMPLE_CHECKLIST);
  assert.ok(!oneCallOff[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));
});

// ============================================================================
// TEST 2: #3 (Call 2 Pass 1 A4 catches statement-vs-grade partings BEFORE P6/V2) & #4 (no bracket tags)
// ============================================================================
test('Rev 2 Test 2: #3 findStatementVsGradePartings runs in Pass 1 A4 before P6/V2 & #4 zero bracket tags', () => {
  const sealed = makeCleanStatement();
  sealed[1] = { ...sealed[1], id: 'D2', fault: 'UNFOOTED' };
  const ledger = makeCleanLedger(); // grades D2 STANDS!
  const partings = findStatementVsGradePartings(sealed, ledger, SAMPLE_ROUNDS);
  assert.equal(partings.length, 1);
  assert.equal(partings[0].item_id, 'D2');
  assert.equal(partings[0].phase2_part, 'S4');
  assert.ok(partings[0].reason.includes('UNFOOTED'));
  assert.ok(!partings[0].reason.includes('[STATEMENT_ANSWER:'));

  // Retry prompt under phase2Notice=true strips any bracket engine codes cleanly (#4)
  const retryPrompt = buildVerdictLedgerRetryUserPrompt(
    [
      {
        item_id: 'D2',
        code: 'MISSING_FOUR_PARTS',
        phase2_part: 'S4',
        reason: '[STATEMENT_ANSWER:MISSING] Missing statement_answers entry for DEFENDER WEAKEST.',
      },
    ],
    true,
    { phase2Notice: true, includeStatementAnswers: true },
  );
  assert.ok(!retryPrompt.includes('[STATEMENT_ANSWER:MISSING]'));
  assert.ok(!retryPrompt.includes('[MISSING_FOUR_PARTS]'));
  assert.ok(retryPrompt.includes('Missing statement_answers entry for DEFENDER WEAKEST.'));
});

// ============================================================================
// TEST 3: #5(a)(b)(c) Call 1 Pass 2 all ack defects + V1 vs V3 wording + transport error guards
// ============================================================================
test('Rev 2 Test 3: #5a Call 1 Pass 2 all ack defects, #5b truthful V1/V3 wording, #5c transport-error guards', async () => {
  const dash = makeSampleDashboard();
  const cpBase = createInitialCheckpoint({
    topic: 'Test',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: dash.config,
  });
  const cpC1: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'PANEL_CALL1_SENDBACK',
    phase2_call1_pass: 2,
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    bad_testimony_dashboard: dash,
    seats: {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
      challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
      judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.2-sol' }],
      reserve: null,
      alternates: [],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
      single_judge: null,
    },
    panel_judgments: [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.2-sol',
        role: 'panel',
        raw_text: '{}',
        verdict_tag: 'PENDING_CALL2',
        framework_verdict: 'PENDING_CALL2',
        defense_standing: 'PENDING_CALL2',
        challenge_standing: 'PENDING_CALL2',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 1,
        cure_skipped_trial_only: true,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: null,
        derived_outcome: null,
        conversation_messages: [{ role: 'system', content: 'sys' }],
        judge_statement: makeCleanStatement(),
        // Line 2 is present (not missing!) with blank reason -> V3 violation; Line 3 is missing -> V1 "gave none"!
        phase2_call1_ack: [{ num: 2, against: 'NO', reason: '' }],
        phase2_call1_ack_missing: [],
        phase2_call1_sendback_pass: 1,
        phase2_call1_pending_faults: ['Line 2: Reason too short.'],
        statement_defects: [{ slot: 'DEFENDER:WEAKEST', side: 'DEFENDER', point: 'WEAKEST', code: 'L4_TOO_LONG', reason: 'l4 exceeds 130 characters.' }],
      },
    ],
  };

  // #5(a) + #5(b): Missing Line 3 emits V1 "gave none", while submitted-but-faulty Line 2 & DEFENDER:WEAKEST emit V3 wording (NOT "gave none"!)
  let sentPrompt = '';
  const cpOk = await stagePanelCall1SendBack(cpC1, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: {
      call: async req => {
        sentPrompt = req.messages[req.messages.length - 1].content;
        return {
          text: JSON.stringify({
            violation_answers: [
              { num: 1, answer: 'ANSWERED', words: 'Explained line 3.' },
              { num: 2, answer: 'ANSWERED', words: 'Explained line 2.' },
              { num: 3, answer: 'ANSWERED', words: 'Explained l4.' },
            ],
          }),
          ms: 2,
        };
      },
    } as any,
  });
  const viols = cpOk.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.equal(viols.length, 3);
  assert.ok(sentPrompt.includes('was sent back once for') && sentPrompt.includes('and the fault still stands'));
  const missingV = viols.find(v => v.item_id === 'LINE_3');
  const shortAckV = viols.find(v => v.item_id === 'LINE_2');
  const stmtV = viols.find(v => v.item_id === 'DEFENDER:WEAKEST');
  assert.ok(missingV && missingV.why_breaks_rule.includes('gave none'));
  assert.ok(shortAckV && !shortAckV.why_breaks_rule.includes('gave none') && shortAckV.why_breaks_rule.includes('fault still stands'));
  assert.ok(stmtV && !stmtV.why_breaks_rule.includes('gave none') && stmtV.why_breaks_rule.includes('fault still stands'));

  // #5(c): Transport error on Call 1 Pass 2 MUST NOT charge judge silence!
  const cpErrC1 = await stagePanelCall1SendBack(cpC1, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: {
      call: async () => {
        throw new Error('HTTP 503 provider overloaded');
      },
    } as any,
  });
  assert.equal((cpErrC1.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).length, 0);
  assert.ok(cpErrC1.enforcer_log.some(l => l.cure_status === 'TRANSPORT_ERROR'));

  // #5(c): Transport error on Call 2 V2 MUST NOT charge DID NOT ANSWER!
  const cpV2Err: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'PANEL_V2_VIOLATION_REPLY',
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    bad_testimony_dashboard: makeSampleDashboard({
      phase2_judge_violations: {
        sol: [
          {
            num: 1,
            seat: 'sol',
            source: 'CODE',
            kind: 'statement_fault_grade_mismatch',
            commitment: 4,
            commitment_sentence: PHASE2_S6_COMMITMENT4_ADD,
            own_words: 'w',
            what_it_did: 'd',
            why_breaks_rule: 'r',
            layers: null,
            item_id: 'D2',
            judge_action: 'DID NOT ANSWER',
          },
        ],
      },
    }),
    panel_judgments: [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.2-sol',
        role: 'panel',
        raw_text: '{}',
        verdict_tag: 'HELD',
        framework_verdict: 'HELD',
        defense_standing: 'STANDING',
        challenge_standing: 'STANDING',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: true,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: makeCleanLedger(),
        derived_outcome: null,
        conversation_messages: [{ role: 'system', content: 'sys' }],
      },
    ],
  };
  const afterV2Err = await stagePanelV2ViolationReply(cpV2Err, {
    llm: {
      call: async () => {
        throw new Error('Provider timeout 504');
      },
    } as any,
  });
  assert.equal(
    afterV2Err.bad_testimony_dashboard?.phase2_judge_violations?.sol?.[0]?.judge_action,
    'NOT REACHED (TRANSPORT ERROR)',
  );
  assert.ok(formatJudgeRecordS7('sol', afterV2Err.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).includes('NOT ANSWERED: 0'));
  assert.ok(afterV2Err.enforcer_log.some(l => l.cure_status === 'TRANSPORT_ERROR'));

  // #5(c): Transport error on V5 Oversight Answers MUST NOT file Commitment 9 violation!
  const cpV5Err: DebateCheckpoint = {
    ...cpV2Err,
    stage_cursor: 'PANEL_OVERSIGHT_ANSWERS',
    bad_testimony_dashboard: makeSampleDashboard({
      phase2_judge_violations: { sol: [] },
      phase2_oversight_pending_findings: {
        sol: [{ item_id: 'P1', current_grade: 'STANDS', suggested_grade: 'DEFENDER_LINK_BROKEN', reason: 'Check P1.' }],
      },
    }),
  };
  const afterV5Err = await stagePanelOversightAnswers(cpV5Err, {
    llm: {
      call: async () => {
        throw new Error('Upstream 502');
      },
    } as any,
  });
  assert.equal((afterV5Err.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).length, 0);
  assert.ok(afterV5Err.enforcer_log.some(l => l.cure_status === 'TRANSPORT_ERROR'));
});

// ============================================================================
// TEST 4: #6(a)(b)(c) V2 incremental validation, per-violation CORRECTED IT, and uncharged-item rejection
// ============================================================================
test('Rev 2 Test 4: #6a/b/c V2 rejects uncharged items, accepts valid fix while rejecting bad sibling, per-violation CORRECTED IT', async () => {
  const cp = createInitialCheckpoint({
    topic: 'Test',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: makeSampleDashboard().config,
  });
  cp.rounds = SAMPLE_ROUNDS;
  cp.canonical_checklist = SAMPLE_CHECKLIST;
  cp.stage_cursor = 'PANEL_V2_VIOLATION_REPLY';
  cp.bad_testimony_dashboard = makeSampleDashboard({
    phase2_judge_violations: {
      sol: [
        {
          num: 1,
          seat: 'sol',
          source: 'CODE',
          kind: 'statement_fault_grade_mismatch',
          commitment: 4,
          commitment_sentence: PHASE2_S6_COMMITMENT4_ADD,
          own_words: 'D2 mismatch',
          what_it_did: 'D2 graded STANDS',
          why_breaks_rule: 'Mismatch on D2.',
          layers: null,
          item_id: 'D2',
          judge_action: 'DID NOT ANSWER',
        },
        {
          num: 2,
          seat: 'sol',
          source: 'P6_DUAL_READER',
          kind: 'outside',
          commitment: 2,
          commitment_sentence: 'Commitment 2.',
          own_words: 'V1 outside',
          what_it_did: 'P1 bad grade',
          why_breaks_rule: 'Mismatch on P1.',
          layers: null,
          item_id: 'P1',
          judge_action: 'DID NOT ANSWER',
        },
      ],
    },
  });
  cp.panel_judgments = [
    {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.2-sol',
      role: 'panel',
      raw_text: '{}',
      verdict_tag: 'HELD',
      framework_verdict: 'HELD',
      defense_standing: 'STANDING',
      challenge_standing: 'STANDING',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: makeCleanLedger(),
      derived_outcome: null,
      conversation_messages: [{ role: 'system', content: 'sys' }],
    },
  ];

  // Judge submits:
  // - VALID fix on charged D2 (UNFOOTED_L4 with 4 layers)
  // - INVALID fix on charged P1 (DEFENDER_LINK_BROKEN with NO layers/pressed_verse -> fails incremental validation!)
  // - UNCHARGED change on D1 (CONCEDED -> MUST be ignored by Item 6c!)
  const resCp = await stagePanelV2ViolationReply(cp, {
    db: {
      readVersesByRefs: async refs =>
        refs.map(r => ({
          book: r.book,
          chapter: r.chapter,
          verse: r.verse,
          text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
        })),
    } as any,
    llm: {
      call: async () => ({
        text: JSON.stringify({
          violation_answers: [
            { num: 1, answer: 'CORRECTED', words: 'Changed D2 to UNFOOTED_L4.' },
            { num: 2, answer: 'CORRECTED', words: 'Tried to change P1.' },
          ],
          links: [
            {
              id: 'D2',
              side: 'DEFENDER',
              status: 'UNFOOTED_L4',
              reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. ',
              layers: {
                l1: `Luke 2:48 "${SAMPLE_KJV_MAP['luke 2:48']}"`,
                l2: 'NOT LAID',
                l3: 'Romans 1:3',
                l4: 'D2 lacks lower-layer footing.',
              },
            },
            {
              id: 'D1',
              side: 'DEFENDER',
              status: 'CONCEDED',
              reason: 'Uncharged mutation attempt',
            },
          ],
          collisions: [{ id: 'P1', def_link: 'D2', chal_link: 'C1', verse: 'Matthew 1:20', grade: 'DEFENDER_LINK_BROKEN' }],
        }),
        ms: 2,
      }),
    } as any,
  });

  const links = resCp.panel_judgments[0].verdict_ledger!.links;
  assert.equal(links.find(l => l.id === 'D2')?.status, 'UNFOOTED_L4', '#6a: valid charged fix on D2 must land');
  assert.equal(links.find(l => l.id === 'D1')?.status, 'STANDS', '#6c: uncharged link D1 must NEVER be mutated');
  assert.equal(
    resCp.panel_judgments[0].verdict_ledger!.collisions.find(c => c.id === 'P1')?.grade,
    'STANDS',
    '#6a: invalid P1 update must be rejected without dropping valid D2 fix',
  );
  const viols = resCp.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.equal(viols[0].judge_action, 'CORRECTED IT', '#6b: violation #1 (D2) landed -> CORRECTED IT');
  assert.equal(viols[1].judge_action, 'ANSWERED', '#6b: violation #2 (P1) did NOT land -> ANSWERED (not CORRECTED IT)');
});

// ============================================================================
// TEST 5: #7 ($& / $' / $1 safe replace), #8 (CK one_fault_two_measures), #9 (take-back), #10 (unknown ID), #11 (P6 strict side), #12 (S7 TOOK BACK), #13 (KJV semicolon), #14 (weakens & NONE layers), #15 (deriveSeatOutcome null guard)
// ============================================================================
test('Rev 2 Test 5: #7..#15 deterministic core & formatter fixes', () => {
  // #7: `$&` and `$'` in plainFault / judge words must stay literal!
  const dollarViols = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: makeCleanLedger(),
    unresolvedStep2Defects: [{ item_id: 'D1', code: 'INVALID_ENUM', reason: "Cost is $& and $' and $1 literally." }],
  });
  assert.ok(dollarViols[0].why_breaks_rule.includes("Cost is $& and $' and $1 literally."));

  // #8 (`WALL-19070 A/B`, `A5`): CK now accepts UNFOOTED_L4 symmetrically, so one_fault_two_measures fires on CK UNFOOTED when CK is left STANDS while D2 is UNFOOTED_L4
  const stmtCk = makeCleanStatement();
  stmtCk[1] = { ...stmtCk[1], id: 'D2', fault: 'UNFOOTED' };
  stmtCk[3] = { ...stmtCk[3], id: 'CK', fault: 'UNFOOTED' };
  const ledgerCk = makeCleanLedger();
  Object.assign(ledgerCk.links.find(l => l.id === 'D2')!, { status: 'UNFOOTED_L4', reason: 'SHOWN: [L1]; NOT SHOWN: [L2], [L3].' });
  ledgerCk.links.find(l => l.id === 'CK')!.status = 'STANDS';
  const violsCk = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: ledgerCk,
    sealedStatement: stmtCk,
    rounds: SAMPLE_ROUNDS,
  });
  assert.ok(violsCk.some(v => v.kind === 'one_fault_two_measures'));

  // #9: reject keep/stand phrasing on ALL fields & require explicit take-back wording
  assert.equal(
    extractTakenBackQuoteFromStatementAnswer(
      {
        side: 'DEFENDER',
        point: 'WEAKEST',
        taken_back_quote: '[CR1] "The seed of David is promised through the fathers line (2 Samuel 7:12)."',
        layers: { l1: 'x', l2: 'NOT LAID', l3: 'y', l4: 'My point stands as written.' },
      },
      SAMPLE_ROUNDS,
    ),
    null,
  );
  assert.equal(
    extractTakenBackQuoteFromStatementAnswer(
      {
        side: 'DEFENDER',
        point: 'WEAKEST',
        layers: {
          l1: '[CR1] "The seed of David is promised through the fathers line (2 Samuel 7:12)."',
          l2: 'NOT LAID',
          l3: 'Romans 1:3',
          l4: 'D1 stands on 2 Samuel 7:12.',
        },
      },
      SAMPLE_ROUNDS,
    ),
    null,
  );

  // #10: Unknown checklist ID rejected in validateJudgeStatement AND charged in checkJudgeCodeViolations
  const badIdStmt = makeCleanStatement();
  badIdStmt[1] = { ...badIdStmt[1], id: 'D99', fault: 'UNFOOTED' };
  const badIdVal = validateJudgeStatement(badIdStmt, SAMPLE_ROUNDS, undefined, {
    phase2S1Enabled: true,
    checklist: SAMPLE_CHECKLIST,
  });
  assert.ok(badIdVal.defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.reason.includes('D99')));
  const badIdViols = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: makeCleanLedger(),
    sealedStatement: badIdStmt,
    rounds: SAMPLE_ROUNDS,
  });
  assert.ok(badIdViols.some(v => v.kind === 'statement_unknown_link_id' && v.item_id === 'D99'));

  // #11: matchDualP6Violations strictly rejects unresolvable side (no agreedFlagAny fallback)
  const commitText = getPhase2CommitmentsText(true, true, true);
  const p6Unresolvable = parseP6AuditReply({
    items: [{ side: 'DEFENDER', point: 'WEAKEST', named: 'YES' }],
    unequal: 'NO',
    outside: 'NO',
    taken_as_given: 'NO',
    violations: [
      {
        kind: 'named',
        id: 'UNKNOWN_X',
        commitment: 4,
        sentence: PHASE2_S6_COMMITMENT4_ADD,
        judge_words: 'some exact judge words here',
        why: 'No side named here.',
      },
    ],
  });
  assert.equal(
    matchDualP6Violations({
      seat: 'sol',
      glm: p6Unresolvable,
      luna: p6Unresolvable,
      commitmentsText: commitText,
      judgeReplyText: 'some exact judge words here',
    }).length,
    0,
  );

  // #12: S7 merges TOOK BACK ITS POINT into TAKEN BACK:
  const s7 = formatJudgeRecordS7('sol', [
    {
      num: 1,
      seat: 'sol',
      source: 'CODE',
      kind: 'statement_fault_grade_mismatch',
      commitment: 4,
      commitment_sentence: PHASE2_S6_COMMITMENT4_ADD,
      own_words: 'D2 mismatch',
      what_it_did: 'D2 graded STANDS',
      why_breaks_rule: 'Mismatch.',
      layers: null,
      item_id: 'D2',
      judge_action: 'TOOK BACK ITS POINT',
      judge_answer_words: '[CR3] "Covenant marker does not erase Joseph."',
    },
  ]);
  assert.ok(s7.includes('TAKEN BACK: D2: "[CR3] "Covenant marker does not erase Joseph.""'));

  // #13: extractAdjacentQuoteForRef (via validateJudgeLedger checkStandsKjv) does NOT truncate at semicolon inside KJV quote
  let capturedQuote = '';
  const semiLedger = makeCleanLedger();
  semiLedger.links[0].layers!.l1 =
    '2 Samuel 7:12 "And when thy days be fulfilled; I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."';
  validateJudgeLedger(
    semiLedger,
    SAMPLE_ROUNDS,
    (verse, l1Text) => {
      if (verse.toLowerCase() === '2 samuel 7:12') capturedQuote = l1Text;
      return { ok: true };
    },
    SAMPLE_CHECKLIST,
    { checkStandsKjv: true },
  );
  assert.ok(capturedQuote.includes('which shall proceed out of thy bowels'));

  // #14(a): missing same_test.weakens stays '' (never coerced to 'NO') and fails validation
  const parsedWeak = parseStatementArray([
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      id: 'D2',
      fault: 'NONE',
      round: 'CR1',
      line: 'D2: Joseph is named the father of Jesus in Luke 2:48.',
      same_test: { line: '[DR1] C1', why: 'Words differ.' },
      layers: { l1: 'Luke 2:48', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'No fault found in D2.' },
    },
  ]);
  assert.equal(parsedWeak?.[0]?.same_test?.weakens, '');

  // #14(b): WEAKEST fault=NONE under S1 rejects thin/blank l4 or <2 lower layers
  const thinNoneStmt = makeCleanStatement();
  thinNoneStmt[1] = {
    ...thinNoneStmt[1],
    fault: 'NONE',
    layers: { l1: 'Luke 2:48', l2: 'NOT LAID', l3: '', l4: 'none' },
  };
  const thinNoneVal = validateJudgeStatement(thinNoneStmt, SAMPLE_ROUNDS, undefined, { phase2S1Enabled: true });
  assert.ok(thinNoneVal.defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.code === 'MISSING_L4'));

  // #15: deriveSeatOutcome handles null/malformed ledger cleanly without throwing (fail-closed)
  const nullOut = deriveSeatOutcome(null as any);
  assert.equal(nullOut.verdict_tag, 'BROKEN');
  assert.equal(nullOut.defense_standing, 'COLLAPSED');
  const badLinksOut = deriveSeatOutcome({ links: null, collisions: null, answer_checks: null } as any);
  assert.equal(badLinksOut.verdict_tag, 'BROKEN');
  assert.equal(badLinksOut.defense_standing, 'COLLAPSED');
});

// ============================================================================
// TEST 6: #19, #20, #21, #22, #23 -- REAL Run 77 stored page verification (matching W1 b.ts & h.ts)
// ============================================================================
test('Rev 2 Test 6: #19..#23 Run 77 stored-page verification (portable embedded fixture + full local Run 77 when present)', () => {
  // Always-on portable embedded check (runs on clean git archive without local inputs/ts77/)
  const embeddedDash = {
    enabled: true,
    zero_verdict_authority: true as const,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING' as const,
    status: 'PART_A_ONLY' as const,
    config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true }),
    keystone_grants_entries: [
      {
        side: 'DEFENDER' as const,
        keystone_id: 'D6',
        keystone_num: 1,
        keystone_line: '6. Christ had no biological father.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [
          {
            num: 27,
            round: 'CR3' as const,
            quote:
              'CHANGED ROUND 1: [CR1] "who has not known a man" | NOW [CR3] "Those words were my gloss on Luke 1:34 and I withdraw them."',
            target_link: 'D3',
          },
        ],
      },
    ],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    completed_at: null,
  };
  const embMeta = buildStatementPageMeta(embeddedDash);
  assert.ok(embMeta.DEFENDER.charges.includes(27));
  assert.ok(!embMeta.DEFENDER.lines_by_num![27].includes('ROUND 1'));
  assert.ok(embMeta.DEFENDER.lines_by_num![27].includes('were my gloss'));
  const embQ27 = extractComparableChargeLines(embMeta.DEFENDER.lines_by_num![27]);
  assert.equal(embQ27.length, 1);
  assert.ok(embQ27[0].includes('were my gloss'));

  // #21: numbers-only passed_over MUST fail!
  assert.equal(hasSubstantivePassedOverReason('20, 21, 22, 23, 24'), false);
  assert.equal(hasSubstantivePassedOverReason('lines 20, 21, 22'), false);
  assert.equal(hasSubstantivePassedOverReason('20-34 are narrower than D3 on parthenos.'), true);

  // #22: MISSING_CONCEDE_LAYERS uses V3 form + judge's actual words + closed WHAT IT DID + B2 plain English
  const ec = [{ id: 'D5', side: 'DEFENDER' as const, source: 'COUNT' as const, line_nums: [1, 2, 3] }];
  const L = [1, 2, 3].map(n => ({
    num: n,
    side: 'DEFENDER' as const,
    round: 'CR2' as const,
    entered_after_round: 2 as const,
    line_pos_in_round: n,
    class: 'CLASS 1' as const,
    quote: `q${n}`,
    link_id: 'D5',
    count: 1,
    status: 'OPEN' as const,
    dispute_kind: null,
    card: {
      l1_verse: 'Matthew 1:20',
      l2_lexicon: { strong: 'G1080', served_gloss_check: 'MATCHES_SHEET' as const, served_gloss_snippet: null },
      l3_support: 'Luke 1:35',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: null },
      establishment: 'circular',
    },
    laid_in_rounds: ['CR2' as const],
    laid_quotes: [`q${n}`],
    laid_line_positions: [n],
  }));
  const df = validateConcedeAnswersVsAcknowledgment(
    [{ id: 'D5', answer: 'OVERRIDE', lines: [], layers: { l1: 'a', l2: '', l3: '', l4: 'c' } }],
    [1, 2, 3].map(n => ({ num: n, against: 'YES' as const, reason: 'r' })),
    ec,
    L,
  ).defects;
  const v22 = checkJudgeCodeViolations({
    seat: 's',
    ledger: {
      links: [{ id: 'D5', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [],
      collisions: [],
      concede_answers: [{ id: 'D5', answer: 'OVERRIDE', lines: [], layers: undefined }],
    },
    concedeConflictDefects: df,
    enteredConcededLinks: ec,
  });
  const v1Text = formatViolationStatementV1(v22[0]);
  assert.ok(v1Text.includes('ITS OWN WORDS: "D5: OVERRIDE"'));
  assert.ok(v1Text.includes('WHAT IT DID: LINK D5 graded STANDS'));
  assert.ok(v1Text.includes('was sent back once for missing four layers in its AGREE or OVERRIDE answer and the fault still stands'));
  assert.ok(!v1Text.includes('concede_answers'));
  assert.ok(!v1Text.includes('gave none'));

  // Optional full local Run 77 checkpoint check (visible skip when local archive absent)
  const cpPath = path.resolve(
    import.meta.dirname,
    '..',
    '..',
    '..',
    '..',
    'inputs',
    'ts77',
    'checkpoint.json',
  );
  if (!fs.existsSync(cpPath)) {
    console.log('[SKIP] Rev 2 Test 6 optional local Run 77 checkpoint check skipped (inputs/ts77/checkpoint.json not present in archive); embedded checks passed.');
    return;
  }
  const raw = JSON.parse(fs.readFileSync(cpPath, 'utf8'));
  const cp = raw.checkpoint || raw;
  const dash: BadTestimonyDashboardState = cp.bad_testimony_dashboard;
  const rounds: Record<string, string> = cp.rounds;
  const panelJudgments: any[] = cp.panel_judgments;

  // #19/#20: Charge 27 & Charge 31 strip withdrawn Round 1 words and preserve outer NOW quotes
  const meta = buildStatementPageMeta(dash);
  assert.ok(meta.DEFENDER.charges.includes(27));
  assert.ok(!meta.DEFENDER.lines_by_num![27].includes('ROUND 1'));
  assert.ok(meta.DEFENDER.lines_by_num![27].includes('were my gloss'));
  const q27 = extractComparableChargeLines(meta.DEFENDER.lines_by_num![27]);
  assert.equal(q27.length, 1);
  assert.ok(q27[0].includes('were my gloss'));

  const baseStmt = (j: any, line?: string, round?: string) =>
    j.judge_statement.map((e: any) =>
      e.point === 'STRONGEST'
        ? { ...e, id: 'D1', against: 'CK' }
        : {
            ...e,
            ...(e.side === 'DEFENDER' && line ? { line, round } : {}),
            id: 'D3',
            fault: 'UNFOOTED',
            same_test: { line: '[DR1] x', weakens: 'NO', why: 'y' },
          },
    );
  const defWeakCodes = (st: any) =>
    validateJudgeStatement(st, rounds, undefined, {
      phase2S1Enabled: true,
      listedPageItemsBySide: meta,
    })
      .defects.filter(d => d.slot === 'DEFENDER:WEAKEST')
      .map(d => d.code);

  const spark = panelJudgments.find(j => j.seat === 'spark');
  const sol = panelJudgments.find(j => j.seat === 'sol');
  const chatgpt = panelJudgments.find(j => j.seat === 'chatgpt');

  // Exact W1 h.ts assertions (updated for 240/130 writer split: Run 77 sol's 131-char judge l4 passes; 241-char fails):
  assert.deepEqual(defWeakCodes(baseStmt(spark)), ['PASSED_OVER_REQUIRED']);
  assert.deepEqual(defWeakCodes(baseStmt(sol)), []);
  const solOver240 = baseStmt(sol).map((e: any) =>
    e.side === 'DEFENDER' && e.point === 'WEAKEST'
      ? { ...e, layers: { ...e.layers, l4: 'A'.repeat(241) } }
      : e,
  );
  assert.deepEqual(defWeakCodes(solOver240), ['L4_TOO_LONG']);
  assert.deepEqual(defWeakCodes(baseStmt(chatgpt)), []);

  const cr3GlossLine = rounds.CR3.split('\n').find(x => x.includes('were my gloss'))!.trim();
  const cr1KeystoneLine = rounds.CR1.split('\n').find(x => x.includes('6. Christ had no biological father'))!.trim();
  assert.deepEqual(defWeakCodes(baseStmt(spark, cr3GlossLine, 'CR3')), []);
  assert.deepEqual(defWeakCodes(baseStmt(spark, cr1KeystoneLine, 'CR1')), []);

  const numsOnly = meta.DEFENDER.charges.join(', ');
  const sparkNumsOnly = baseStmt(spark).map((e: any) =>
    e.side === 'DEFENDER' && e.point === 'WEAKEST' ? { ...e, passed_over: numsOnly } : e,
  );
  assert.deepEqual(defWeakCodes(sparkNumsOnly), ['PASSED_OVER_REQUIRED']);

  // #23: UNKNOWN_LINE_NUM rejected on Run 77 page!
  const col = collectPageNumberedItems(dash);
  const goodAck = col.required_for_judges.map(i =>
    i.requires_layers
      ? {
          num: i.num,
          against: 'NO' as const,
          line: `[CR1] "${rounds.CR1.slice(300, 340)}"`,
          ground: 'NONE STATED',
          layers: { l1: 'Matthew 1:20 x', l2: 'NOT LAID', l3: 'Luke 1:35', l4: `n${i.num} why it stands so` },
        }
      : { num: i.num, against: 'NO' as const, reason: `reason number ${i.num} for it` },
  );
  assert.equal(validateJudgeAcknowledgment(goodAck, dash, undefined, undefined, rounds).defects.length, 0);
  const with999 = validateJudgeAcknowledgment(
    [...goodAck, { num: 999, against: 'YES', reason: 'line not on the page at all' }],
    dash,
    undefined,
    undefined,
    rounds,
  );
  assert.ok(with999.defects.some(d => d.num === 999 && d.code === 'UNKNOWN_LINE_NUM'));
});

// ============================================================================
// TEST 7: #2 (Alternate Pass Two-Call support) & #24(a) (Call 2 unreadable 1-retry)
// ============================================================================
test('Rev 2 Test 7: #2 Alt Two-Call flow & #24a Call 2 unreadable 1-retry before removal', async () => {
  const dash = makeSampleDashboard();
  const cpBase = createInitialCheckpoint({
    topic: 'Test',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: dash.config,
  });
  const baseSeat = { seat: 'sol', fam: 'openai' as const, api_model: 'gpt-6.2-sol', active: true };
  const mockDb = {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs.map(r => ({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
      })),
  } as any;

  // #24(a): Call 2 returns unreadable non-JSON first, then valid JSON on the 1 retry -> PASSES without removal!
  let call2Attempts = 0;
  const stagesSeen: string[] = [];
  const cpC2: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'PANEL_JUDGING_CALL2',
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    bad_testimony_dashboard: {
      ...dash,
      phase2_sealed_statements: { sol: makeCleanStatement() },
      phase2_judge_acknowledgments: { sol: [{ num: 2, against: 'NO', reason: 'Grant does not weaken keystone.' }] },
    },
    seats: {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
      challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
      judges: [baseSeat],
      reserve: null,
      alternates: [],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
      single_judge: null,
    },
    panel_judgments: [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.2-sol',
        role: 'panel',
        raw_text: '{}',
        verdict_tag: 'PENDING_CALL2',
        framework_verdict: 'PENDING_CALL2',
        defense_standing: 'PENDING_CALL2',
        challenge_standing: 'PENDING_CALL2',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: true,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: null,
        derived_outcome: null,
        conversation_messages: [{ role: 'system', content: 'sys' }],
        judge_statement: makeCleanStatement(),
        phase2_call1_ack: [{ num: 2, against: 'NO', reason: 'Grant does not weaken keystone.' }],
      },
    ],
  };

  const cpAfterC2Retry = await stagePanelJudgingCall2(cpC2, {
    db: mockDb,
    llm: {
      call: async req => {
        stagesSeen.push(req.stage);
        call2Attempts++;
        if (call2Attempts === 1) {
          return { text: 'Sorry, I cannot output JSON right now.', ms: 2 };
        }
        return { text: JSON.stringify(makeCleanLedger()), ms: 2 };
      },
    } as any,
  });
  assert.equal(call2Attempts, 2);
  assert.deepEqual(stagesSeen, ['PANEL_JUDGING_CALL2', 'PANEL_JUDGING_CALL2_UNREADABLE_RETRY']);
  assert.equal(cpAfterC2Retry.panel_judgments[0].removed, false);
  assert.equal(cpAfterC2Retry.panel_judgments[0].verdict_tag, 'HELD');

  // #2: Alternate Pass Two-Call flow (`stageAltJudge` Call 1 -> `stageAltCure` ALT_CALL2 -> ALT_P6)
  const altStages: string[] = [];
  let cpAlt: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'ALT_JUDGE',
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    bad_testimony_dashboard: dash,
    seats: {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
      challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
      judges: [baseSeat],
      reserve: null,
      alternates: [{ seat: 'alt1', fam: 'openai', api_model: 'gpt-6.2-sol', active: true }],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
      single_judge: null,
    },
    active_alt_pass: {
      pass_num: 1,
      stage_name: 'ALTERNATE_PASS_1_JUDGE',
      pool: [{ seat: 'alt1', pe: null }],
      outcomes: [],
      enforcer_results: [],
      completed_sub_stages: [],
    } as any,
  };
  const altTransports: OrchestratorTransports = {
    db: mockDb,
    llm: {
      call: async req => {
        altStages.push(req.stage);
        if (req.stage.endsWith('_JUDGE')) {
          return {
            text: JSON.stringify({
              dashboard_acknowledgment: [
                { num: 2, against: 'NO', reason: 'Grant does not weaken the keystone line.' },
                {
                  num: 3,
                  against: 'NO',
                  line: '[DR1] "C2: Therefore no human father was involved."',
                  ground: 'NONE STATED',
                  layers: {
                    l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
                    l2: 'gennao G1080 begotten.',
                    l3: 'Luke 1:34',
                    l4: 'Keystone stands on Matthew 1:20 and Luke 1:34.',
                  },
                },
              ],
              statement: makeCleanStatement(),
            }),
            ms: 2,
          };
        }
        if (req.stage.endsWith('_CALL2')) {
          return { text: JSON.stringify(makeCleanLedger()), ms: 2 };
        }
        return { text: '{"items":[],"unequal":"NO","outside":"NO","taken_as_given":"NO","violations":[]}', ms: 2 };
      },
    } as any,
  };
  cpAlt = await stageAltJudge(cpAlt, altTransports);
  assert.equal(cpAlt.stage_cursor, 'ALT_CURE');
  assert.equal(cpAlt.active_alt_pass?.wave_bj_phase, 'ALT_CALL2');
  assert.equal(cpAlt.active_alt_pass?.outcomes[0]?.verdict_tag, 'PENDING_CALL2');

  cpAlt = await stageAltCure(cpAlt, altTransports);
  assert.equal(cpAlt.active_alt_pass?.outcomes[0]?.verdict_tag, 'HELD');
  assert.ok(altStages.some(s => s.endsWith('_CALL2')));
});

// ============================================================================
// TEST 8: Slice (c) c1, c2, c3, c4 fixes
// ============================================================================
test('Rev 2 Test 8: Slice (c) c1 switch gating, c2 unconditional append, c3 range/comma & null card, c4 pluralization', async () => {
  // c1: isPhase2DebatersEntriesEffective requires ALL FOUR flags
  assert.equal(
    isPhase2DebatersEntriesEffective({
      enabled: true,
      debatersEntriesEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
    }),
    true,
  );
  assert.equal(
    isPhase2DebatersEntriesEffective({
      enabled: true,
      debatersEntriesEnabled: true,
      readingsEnabled: false,
      concedeByCountEnabled: true,
    }),
    false,
  );
  assert.equal(
    isPhase2DebatersEntriesEffective({
      enabled: true,
      debatersEntriesEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: false,
    }),
    false,
  );

  // c1 in stageSingleRound (D1): when readingsEnabled=false, C1/B1/B2/C3 are NOT injected!
  const cpC1Off = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: {
      enabled: true,
      debatersEntriesEnabled: true,
      readingsEnabled: false,
      concedeByCountEnabled: true,
    },
  });
  cpC1Off.seats = {
    defender: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', active: true },
    challenger: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', active: true },
    judges: [],
    reserve: null,
    alternates: [],
    enforcer: { seat: 'enf', fam: 'openai', api_model: 'gpt-6.2-sol', active: true },
    enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash', active: true },
    single_judge: null,
  };
  let capturedD1Sys = '';
  await stageSingleRound(
    cpC1Off,
    {
      db: {
        readVersesForTopic: async () => [],
        readServedSightsForTopic: async () => [],
        readDriftGuardsForTopic: async () => [],
        readConclusionsForTopic: async () => [],
      } as any,
      llm: {
        call: async req => {
          capturedD1Sys = req.messages.find(m => m.role === 'system')?.content || '';
          return { text: 'D1 response', ms: 1 };
        },
      } as any,
    },
    'D1',
  );
  assert.ok(capturedD1Sys.length > 0);
  assert.ok(!capturedD1Sys.includes('BAD TESTIMONY AND CONCESSION.'));

  // c2: applyPhase2DebaterRoundUserPrompt ALWAYS appends at end (never injects mid-prompt on marker headings)
  const rawPrompt = 'OPENING TEXT\nROUND 3 INSTRUCTIONS:\nDo the round.\nCLOSING LINE';
  const block = 'YOUR OPEN ENTRIES: NONE.';
  const applied = applyPhase2DebaterRoundUserPrompt(rawPrompt, 'D3', block);
  assert.equal(applied, `${rawPrompt}\n\n${block}`);

  // c3: formatEntryLayersFromCard handles null card without throwing AND expands comma-lists & ranges
  assert.deepEqual(formatEntryLayersFromCard(null), {
    l1: 'NOT LAID',
    l2: 'NOT LAID',
    l3: 'NOT LAID',
    l4: 'NOT LAID',
  });
  const layersComma = formatEntryLayersFromCard(
    {
      l1_verse: 'Matthew 1:20, 21',
      l2_lexicon: { strong: 'G1080', served_gloss_snippet: 'to procreate' },
      l3_support: 'Luke 1:34-35',
      establishment: 'Range and comma expansion.',
    },
    SAMPLE_KJV_MAP,
  );
  assert.ok(layersComma.l1.includes('Matthew 1:20'));
  assert.ok(layersComma.l1.includes('Matthew 1:21'));
  assert.ok(layersComma.l1.includes('shall save his people from their sins'));
  assert.ok(layersComma.l3.includes('Luke 1:34'));
  assert.ok(layersComma.l3.includes('Luke 1:35'));
  assert.ok(layersComma.l3.includes('power of the Highest'));

  // c4: pluralization ("is conceded" for 1 link vs "are conceded" for 2+ links)
  const makeDashForC4 = (linkIds: string[]): BadTestimonyDashboardState =>
    makeSampleDashboard({
      config: resolveBadTestimonyDashboardConfig({
        enabled: true,
        debatersEntriesEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
      }),
      phase2_ledger: [
        {
          num: 1,
          side: 'DEFENDER',
          round: 'CR2',
          class: 'CLASS 1',
          quote: 'Test quote 1',
          link_id: linkIds[0],
          count: 3,
          status: 'OPEN',
          readers: ['GLM', 'LUNA'],
        },
        ...(linkIds[1]
          ? [
              {
                num: 2,
                side: 'DEFENDER' as const,
                round: 'CR2',
                class: 'CLASS 2' as const,
                quote: 'Test quote 2',
                link_id: linkIds[1],
                count: 1,
                status: 'OPEN' as const,
                readers: ['GLM', 'LUNA'],
              },
            ]
          : []),
      ],
    });

  const block1 = formatDebaterOpenEntriesBlock(makeDashForC4(['D1']), 'DEFENDER', 3, SAMPLE_KJV_MAP);
  assert.ok(block1.includes('LINK D1 is conceded unless entries are cleared until the count is 2.'));
  const block2 = formatDebaterOpenEntriesBlock(makeDashForC4(['D1', 'D2']), 'DEFENDER', 3, SAMPLE_KJV_MAP);
  assert.ok(block2.includes('LINK D1, LINK D2 are conceded unless entries are cleared until the count is 2.'));
});

// ============================================================================
// TEST 9: DEFECT-BC-REV2-1..4 (Call 2 A4 partial links[] reply, P6 "LINK D2" V2,
//         undeclared "LINK 3" with fault=NONE / no checklist, phase2_call1_ack_defects parity)
// ============================================================================
test('Rev 2 Test 9: DEFECT-BC-REV2-1..4 Call 2 A4 partial links[], P6 "LINK D2", LINK 3 fault=NONE, ack_defects preservation', async () => {
  const dash = makeSampleDashboard();
  const mockDb = {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs.map(r => ({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
      })),
  } as any;

  // DEFECT-BC-REV2-1 + DEFECT-BC-REV2-4: stagePanelJudgingCall2 -> stagePanelCuring with partial A4 replies
  const runPartialCall2A4 = async (retryPayload: Record<string, unknown>) => {
    const sealed = makeCleanStatement();
    sealed[1] = { ...sealed[1], id: 'D2', fault: 'UNFOOTED' };
    const cp0 = createInitialCheckpoint({
      topic: 'Test',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
      bad_testimony_dashboard: dash.config,
    });
    cp0.stage_cursor = 'PANEL_JUDGING_CALL2';
    cp0.rounds = SAMPLE_ROUNDS;
    cp0.canonical_checklist = SAMPLE_CHECKLIST;
    cp0.bad_testimony_dashboard = {
      ...dash,
      phase2_sealed_statements: { sol: sealed },
      phase2_judge_acknowledgments: { sol: [{ num: 2, against: 'NO', reason: 'Grant does not weaken keystone.' }] },
    };
    cp0.seats = {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
      challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
      judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.2-sol', active: true }],
      reserve: null,
      alternates: [],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
      single_judge: null,
    };
    const sampleAckDefects = [{ num: 2, code: 'REASON_TOO_SHORT' as const, reason: 'Line 2 too short.' }];
    cp0.panel_judgments = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.2-sol',
        role: 'panel',
        raw_text: '{}',
        verdict_tag: 'PENDING_CALL2',
        framework_verdict: 'PENDING_CALL2',
        defense_standing: 'PENDING_CALL2',
        challenge_standing: 'PENDING_CALL2',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: true,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: null,
        derived_outcome: null,
        conversation_messages: [{ role: 'system', content: 'sys' }],
        judge_statement: sealed,
        phase2_call1_ack: [{ num: 2, against: 'NO', reason: 'Grant does not weaken keystone.' }],
        phase2_call1_ack_defects: sampleAckDefects,
      },
    ];

    const cpAfterCall2 = await stagePanelJudgingCall2(cp0, {
      db: mockDb,
      llm: { call: async () => ({ text: JSON.stringify(makeCleanLedger()), ms: 2 }) } as any,
    });
    assert.equal(cpAfterCall2.stage_cursor, 'PANEL_CURING');
    assert.deepEqual(cpAfterCall2.panel_judgments[0].phase2_call1_ack_defects, sampleAckDefects);

    const cpAfterCuring = await stagePanelCuring(cpAfterCall2, {
      db: mockDb,
      llm: { call: async () => ({ text: JSON.stringify(retryPayload), ms: 2 }) } as any,
    });
    assert.deepEqual(cpAfterCuring.panel_judgments[0].phase2_call1_ack_defects, sampleAckDefects);
    return cpAfterCuring;
  };

  const d2FixedLink = {
    id: 'D2',
    side: 'DEFENDER',
    status: 'UNFOOTED_L4',
    reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. ',
    layers: {
      l1: `Luke 2:48 "${SAMPLE_KJV_MAP['luke 2:48']}"`,
      l2: 'NOT LAID',
      l3: 'Romans 1:3',
      l4: 'D2 lacks lower-layer footing.',
    },
  };
  const d2StmtAns = {
    side: 'DEFENDER',
    point: 'WEAKEST',
    id: 'D2',
    grade: 'UNFOOTED_L4',
    layers: { l1: 'Luke 2:48', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D2 graded UNFOOTED_L4 to match statement.' },
  };

  // (a) Partial A4 reply with { links, statement_answers } (omits answer_checks/collisions)
  const cpPartialBoth = await runPartialCall2A4({ links: [d2FixedLink], statement_answers: [d2StmtAns] });
  assert.equal(cpPartialBoth.panel_judgments[0].verdict_ledger?.links.find(l => l.id === 'D2')?.status, 'UNFOOTED_L4');
  assert.equal(cpPartialBoth.panel_judgments[0].verdict_ledger?.answer_checks.length, 2);
  assert.equal(cpPartialBoth.panel_judgments[0].verdict_ledger?.collisions.length, 1);

  // (b) Partial A4 reply with { links } ONLY (omits answer_checks, collisions, statement_answers)
  const cpPartialLinksOnly = await runPartialCall2A4({ links: [d2FixedLink] });
  assert.equal(cpPartialLinksOnly.panel_judgments[0].verdict_ledger?.links.find(l => l.id === 'D2')?.status, 'UNFOOTED_L4');
  assert.equal(cpPartialLinksOnly.panel_judgments[0].verdict_ledger?.answer_checks.length, 2);
  assert.equal(cpPartialLinksOnly.panel_judgments[0].verdict_ledger?.collisions.length, 1);

  // DEFECT-BC-REV2-2: P6 violation with item_id: "LINK D2" accepts valid D2 correction in V2!
  const cpLinkPrefix = createInitialCheckpoint({
    topic: 'Test',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: dash.config,
  });
  cpLinkPrefix.rounds = SAMPLE_ROUNDS;
  cpLinkPrefix.canonical_checklist = SAMPLE_CHECKLIST;
  cpLinkPrefix.stage_cursor = 'PANEL_V2_VIOLATION_REPLY';
  cpLinkPrefix.bad_testimony_dashboard = makeSampleDashboard({
    phase2_judge_violations: {
      sol: [
        {
          num: 1,
          seat: 'sol',
          source: 'P6_DUAL_READER',
          kind: 'named',
          commitment: 4,
          commitment_sentence: PHASE2_S6_COMMITMENT4_ADD,
          own_words: 'D2 graded STANDS',
          what_it_did: 'LINK D2 (named)',
          why_breaks_rule: 'Named fault on D2.',
          layers: null,
          item_id: 'LINK D2',
          judge_action: 'DID NOT ANSWER',
        },
      ],
    },
  });
  cpLinkPrefix.panel_judgments = [
    {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.2-sol',
      role: 'panel',
      raw_text: '{}',
      verdict_tag: 'HELD',
      framework_verdict: 'HELD',
      defense_standing: 'STANDING',
      challenge_standing: 'STANDING',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: makeCleanLedger(),
      derived_outcome: null,
      conversation_messages: [{ role: 'system', content: 'sys' }],
    },
  ];
  const cpAfterLinkPrefix = await stagePanelV2ViolationReply(cpLinkPrefix, {
    db: mockDb,
    llm: {
      call: async () => ({
        text: JSON.stringify({
          violation_answers: [{ num: 1, answer: 'CORRECTED', words: 'Updated D2 to UNFOOTED_L4.' }],
          links: [d2FixedLink],
        }),
        ms: 2,
      }),
    } as any,
  });
  assert.equal(cpAfterLinkPrefix.panel_judgments[0].verdict_ledger?.links.find(l => l.id === 'D2')?.status, 'UNFOOTED_L4');
  assert.equal(cpAfterLinkPrefix.bad_testimony_dashboard?.phase2_judge_violations?.sol?.[0]?.judge_action, 'CORRECTED IT');

  // DEFECT-BC-REV2-3(a): checkJudgeCodeViolations catches undeclared id="LINK 3" even when fault="NONE"
  const stmtLink3None = makeCleanStatement();
  stmtLink3None[1] = { ...stmtLink3None[1], id: 'LINK 3', fault: 'NONE' };
  const violsLink3 = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: makeCleanLedger(),
    sealedStatement: stmtLink3None,
    rounds: SAMPLE_ROUNDS,
  });
  assert.ok(violsLink3.some(v => v.kind === 'statement_unknown_link_id' && v.item_id === 'LINK 3'));

  // DEFECT-BC-REV2-3(b): validateJudgeStatement rejects "LINK 3" / "LINK 9" even when checklist is omitted!
  const stmtNoChecklist = makeCleanStatement();
  stmtNoChecklist[0] = { ...stmtNoChecklist[0], against: 'LINK 9' };
  stmtNoChecklist[1] = { ...stmtNoChecklist[1], id: 'LINK 3', fault: 'NONE' };
  const valNoChecklist = validateJudgeStatement(stmtNoChecklist, SAMPLE_ROUNDS, undefined, {
    phase2S1Enabled: true,
  });
  assert.ok(valNoChecklist.defects.some(d => d.slot === 'DEFENDER:STRONGEST' && d.code === 'MISSING_AGAINST'));
  assert.ok(valNoChecklist.defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.code === 'MISSING_LINK_ID'));
});
