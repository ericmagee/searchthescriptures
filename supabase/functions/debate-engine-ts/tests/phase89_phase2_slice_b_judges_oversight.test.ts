import { answersWordsWithGround } from '../core/circular_ground.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildStatementPageMeta,
  buildUserPromptP6Audit,
  checkJudgeCodeViolations,
  collectPageNumberedItems,
  computeJudgeAckDisagreementsForOversight,
  dedupP6AgainstCodeViolations,
  extractTakenBackQuoteFromStatementAnswer,
  formatAcknowledgmentTranscriptSection,
  formatDashboardPartABlock,
  formatJudgeRecordS7,
  formatViolationStatementV1,
  matchDualP6Violations,
  parseP6AuditReply,
  PHASE1_POSITIONS_KEYSTONE_QUESTION_B,
  PHASE2_A1_ACKNOWLEDGMENT_RULE,
  PHASE2_A2_QUESTION,
  PHASE2_A2_REASON_NEW,
  PHASE2_A3_COMPACTNESS_NEW,
  PHASE2_A4_SEND_BACK_TAIL,
  PHASE2_A5_RECORD_NOTE,
  PHASE2_B3_CONCEDE_ANSWERS_RULE,
  PHASE2_N1_APPROVED_NOTICE,
  PHASE2_N5_INSPECTION_ADDITION,
  PHASE2_P6_AUDIT_PROMPT,
  PHASE2_S1_STATEMENT_ADDITION,
  PHASE2_S2_LAST_SENTENCE_NEW,
  PHASE2_S3_SEALED_ECHO,
  PHASE2_S4_STATEMENT_ANSWERS_RULE,
  PHASE2_S6_COMMITMENT4_ADD,
  PHASE2_S7_JUDGES_RECORD_FORM,
  PHASE2_V1_CODE_PROVED_FIXED,
  PHASE2_V1_FORM,
  PHASE2_V2_SENDBACK_TEMPLATE,
  PHASE2_V3_STEP2_CODE_VIOLATION,
  PHASE2_V5_FINDING_PROMPT,
  PHASE2_V5_OVERSIGHT_EDITS,
  resolveBadTestimonyDashboardConfig,
  validateConcedeAnswersVsAcknowledgment,
  validateJudgeAcknowledgment,
  type BadTestimonyDashboardState,
  type Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyJudgeOversightAnswers,
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  diffLedgerAgainstReference,
  mergeLedgerPreservingEarlierValidGrades,
  parseCall1AckAndStatementJson,
  parseJudgeLedgerJson,
  parseJudgeOversightAnswersJson,
  parseJudgeViolationAnswersJson,
  renderLedgerMarkdown,
  validateJudgeLedger,
  validateJudgeStatement,
  type CanonicalChecklist,
  type EnforcerReferenceTable,
  type JudgeStatementEntry,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildJudgesInspectionBlock,
  buildPanelPosturePrompt,
  buildPhase2Call1SendBackPrompt,
  buildPhase2JudgeCall1Messages,
  buildPhase2JudgeCall2UserPrompt,
  buildPhase2OversightFindingPrompt,
  buildPhase2ViolationSendBackPrompt,
  buildReconsiderationUserPrompt,
  buildStatementRetryUserPrompt,
  buildVerdictLedgerRetryUserPrompt,
  getPhase2CommitmentsText,
  JUDGES_INSPECTION,
  JUDGES_NOTICE,
  PANEL_POSTURE_PROMPT,
  PHASE2_A6_COMMITMENT1_ADD,
  PHASE2_A6_COMMITMENT9_NEW,
  PHASE2_A6_COMMITMENT15_ADD,
} from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stagePanelBuild,
  stagePanelCall1SendBack,
  stagePanelCuring,
  stagePanelJudging,
  stagePanelJudgingCall2,
  stagePanelOversightAnswers,
  stagePanelP6Audit,
  stagePanelReserveSub,
  stagePanelV2ViolationReply,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { stagePhase2ReadingsStep2 } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

function md5(s: string): string {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    'DECLARED CHAIN:',
    'D1: The seed of David is promised through the fathers line (2 Samuel 7:12).',
    'D2: Joseph is named the father of Jesus in Luke 2:48.',
    'D3: Therefore Christ had a biological father from the line of David.',
    '[L1] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels"',
    '[L1] Luke 2:48 "thy father and I have sought thee sorrowing."',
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
  CR3: [
    'ANSWER: Matthew 1:20',
    '[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
    '[L2] ek G1537 origin marker.',
    '[L3] Romans 1:3 "made of the seed of David according to the flesh;"',
    '[L4] Covenant marker does not erase Joseph.',
  ].join('\n'),
  DR3: [
    'ANSWER: Luke 2:48',
    '[L1] Luke 2:48 "thy father and I have sought thee sorrowing."',
    '[L2] pater G3962 father.',
    '[L3] Luke 3:23 "being (as was supposed) the son of Joseph"',
    '[L4] Legal fatherhood explains the title.',
  ].join('\n'),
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
  collisions: [
    { id: 'P1', def_link: 'D2', chal_link: 'C1', verse: 'Matthew 1:20' },
  ],
};

const SAMPLE_KJV_MAP: Record<string, string> = {
  '2 samuel 7:12': 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
  'luke 2:48': 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
  'matthew 1:20': 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  'romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'luke 3:23': 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was the son of Heli,',
};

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
        opponent_contradiction_charges: [
          {
            num: 3,
            round: 'DR2',
            rounds: ['DR2'],
            quote: 'Challenger presses Luke 1:34 and Matthew 1:25.',
            verified_source_lines: [],
          },
        ],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_num: 4,
        keystone_round: 'DR1',
        keystone_line: 'C2: Therefore no human father was involved.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [
          {
            num: 5,
            round: 'CR3',
            rounds: ['CR3'],
            quote: 'Covenant marker does not erase Joseph.',
            verified_source_lines: [],
          },
        ],
        other_link_charges: [],
      },
    ],
    phase2_ledger: [],
    phase2_entered_conceded: [],
    ...overrides,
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
      passed_over: 'Line 3 rests on an inference that does not break D2.',
      same_test: {
        line: '[DR1] C1: Matthew 1:20 states that which is conceived in her is of the Holy Ghost.',
        weakens: 'NO',
        why: 'Matthew 1:20 names Joseph as husband in the same verse.',
      },
      layers: {
        l1: `Luke 2:48 "${SAMPLE_KJV_MAP['luke 2:48']}"`,
        l2: 'pater G3962 father.',
        l3: 'Luke 3:23',
        l4: 'Narrative title stands beside Luke 3:23.',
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
        l4: 'Plain clause names the Holy Ghost.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'WEAKEST',
      id: 'CK',
      fault: 'NONE',
      round: 'DR1',
      line: 'C2: Therefore no human father was involved.',
      passed_over: 'Line 5 is answered in DR3.',
      same_test: {
        line: '[CR1] D3: Therefore Christ had a biological father from the line of David.',
        weakens: 'NO',
        why: 'Defender cites 2 Samuel 7:12 and Romans 1:3.',
      },
      layers: {
        l1: `Luke 1:34 "${SAMPLE_KJV_MAP['luke 1:34']}"`,
        l2: 'NOT LAID',
        l3: 'Matthew 1:20',
        l4: 'No verse states absence of a man.',
      },
    },
  ];
}

function makeCleanLedger(overrides?: Partial<VerdictLedger>): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Davidic seed stands.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Keystone stands.' },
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
        grade: 'UNDERDETERMINED',
        reason: 'Matthew 1:20 and Luke 2:48 stand in tension.',
      },
    ],
    ...overrides,
  };
}

// ============================================================================
// TEST 1: All 22/22 Draft 11 Slice (b) Verbatim Manifest MD5 Assertions
// ============================================================================
test('Slice (b) Test 1: all 22 verbatim PART TWO constants match Draft 11 manifest MD5s byte-for-byte', () => {
  const expected: Array<[string, string, string]> = [
    ['A1', PHASE2_A1_ACKNOWLEDGMENT_RULE, 'c4dd52a2f7d62c3452e2b3bc12c1f518'],
    ['A2_QUESTION', PHASE2_A2_QUESTION, 'a2b342138f93e583b29efaa699931e30'],
    ['A2_REASON_NEW', PHASE2_A2_REASON_NEW, 'b34c2c488436e348b0f82bce2515951b'],
    ['A3_COMPACTNESS_NEW', PHASE2_A3_COMPACTNESS_NEW, '9f7f95e746a4ae7b31806ae7cd5e1708'],
    ['A4_SEND_BACK_TAIL', PHASE2_A4_SEND_BACK_TAIL, 'aea79d3fade7fc252584f2f688ec5c5b'],
    ['A5_RECORD_NOTE', PHASE2_A5_RECORD_NOTE, '16fe7fee9d53415bb639ec803df6caf8'],
    ['S1', PHASE2_S1_STATEMENT_ADDITION, '4dfdd545144f74242c97f4d151243ba2'],
    ['S2_LAST_SENTENCE_NEW', PHASE2_S2_LAST_SENTENCE_NEW, '80e53de506e2196d9ed7a095e8cd9a84'],
    ['S3_SEALED_ECHO', PHASE2_S3_SEALED_ECHO, '2394429eb44239f44684c52f978a729f'],
    ['S4', PHASE2_S4_STATEMENT_ANSWERS_RULE, '461eec185192b13252c88aa00061291e'],
    ['S6_COMMITMENT4_ADD', PHASE2_S6_COMMITMENT4_ADD, 'a23244ffe21f607961b72a512d3539e6'],
    ['S7_JUDGES_RECORD_FORM', PHASE2_S7_JUDGES_RECORD_FORM, 'd1aecb27496cac58cdf0583196e0a7df'],
    ['V1_FORM', PHASE2_V1_FORM, '46cd27e15c4d176523b3490fdb8e4b9d'],
    ['V1_CODE_PROVED_FIXED', PHASE2_V1_CODE_PROVED_FIXED, '5cfad94477f3863e1862ec9ca12f686e'],
    ['V2', PHASE2_V2_SENDBACK_TEMPLATE, 'ebab217d78974151baef4f62562a3e12'],
    ['V3_STEP2_CODE_VIOLATION', PHASE2_V3_STEP2_CODE_VIOLATION, '8ca3df783dfb13da2c000cfe3d501b0d'],
    ['V5_FINDING_PROMPT', PHASE2_V5_FINDING_PROMPT, '86721ac38c527f7c37ab05a6349ef590'],
    ['V5_OVERSIGHT_EDITS', PHASE2_V5_OVERSIGHT_EDITS, 'ca7ac59bca3287282fc500717c67091c'],
    ['N1_APPROVED_NOTICE', PHASE2_N1_APPROVED_NOTICE, '0333faca0610f231fe50d8a5fcf37476'],
    ['N5_PHASE2_ADDITION', PHASE2_N5_INSPECTION_ADDITION, '8e689eeeab8ad1162471b1fea88234ae'],
    ['B3', PHASE2_B3_CONCEDE_ANSWERS_RULE, 'cb892cfcb99a9d6e75e44c8d12a1b603'],
    ['P6', PHASE2_P6_AUDIT_PROMPT, '173740effb11845d810781d8b3e67115'],
  ];
  assert.equal(expected.length, 22);
  for (const [label, value, expectedMd5] of expected) {
    assert.equal(md5(value), expectedMd5, `MD5 mismatch on verbatim block ${label}`);
  }
});

// ============================================================================
// TEST 2: Run 77 Known Cases (#20) -- sol fault/grade mismatch & spark passed_over
// ============================================================================
test('Slice (b) Test 2: Run 77 cases (#20) -- sol fault/grade mismatch + spark missing passed_over + withdrawn line', () => {
  const dash = makeSampleDashboard();
  const pageMeta = buildStatementPageMeta(dash);

  // Case A (Run 77 spark): Defender has Charge 3 on THE POSITIONS; picking D2 with no passed_over fails!
  const sparkStmt = makeCleanStatement();
  delete sparkStmt[1].passed_over;
  const sparkVal = validateJudgeStatement(sparkStmt, SAMPLE_ROUNDS, undefined, {
    phase2S1Enabled: true,
    listedPageItemsBySide: pageMeta,
  });
  assert.equal(sparkVal.valid, false);
  assert.ok(sparkVal.defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.code === 'PASSED_OVER_REQUIRED'));

  // Withdrawn non-load-bearing line rejected
  const withdrawnVal = validateJudgeStatement(makeCleanStatement(), SAMPLE_ROUNDS, undefined, {
    phase2S1Enabled: true,
    listedPageItemsBySide: pageMeta,
    withdrawnOnlyLinesBySide: {
      DEFENDER: ['D2: Joseph is named the father of Jesus in Luke 2:48.'],
      CHALLENGER: [],
    },
  });
  assert.equal(withdrawnVal.valid, false);
  assert.ok(withdrawnVal.defects.some(d => d.code === 'WITHDRAWN_NON_LOAD_BEARING_LINE'));

  // Case B (Run 77 sol): sol names fault OWN WORDS on D2 in sealed statement, then grades D2 STANDS without taking back
  const solStmt = makeCleanStatement();
  solStmt[1].fault = 'OWN WORDS';
  const solLedger = makeCleanLedger();
  const solViols = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: solLedger,
    sealedStatement: solStmt,
  });
  const mismatch = solViols.find(v => v.kind === 'statement_fault_grade_mismatch');
  assert.ok(mismatch, 'Must flag sol fault/grade mismatch deterministically');
  assert.equal(mismatch!.source, 'CODE');
  assert.equal(mismatch!.commitment, 4);
  assert.ok(mismatch!.why_breaks_rule.includes('The judge named the fault OWN WORDS in LINK D2.'));
  assert.ok(mismatch!.why_breaks_rule.includes('The judge graded the link STANDS and did not take its point back.'));

  // One fault, two measures: both DEFENDER D2 and CHALLENGER C1 have fault UNFOOTED, graded differently
  const twoMeasureStmt = makeCleanStatement();
  twoMeasureStmt[1].fault = 'UNFOOTED';
  twoMeasureStmt[3].id = 'C1';
  twoMeasureStmt[3].fault = 'UNFOOTED';
  const twoMeasureLedger = makeCleanLedger({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'UNFOOTED_L4', reason: 'SHOWN: [L1]; NOT SHOWN: [L2], [L3].' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
  });
  const tmViols = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: twoMeasureLedger,
    sealedStatement: twoMeasureStmt,
  });
  assert.ok(tmViols.some(v => v.kind === 'one_fault_two_measures'));
});

// ============================================================================
// TEST 3: #16 Concede Answers vs Acknowledgment & #15 Blind Central Enforcer
// ============================================================================
test('Slice (b) Test 3: #16 AGREE/OVERRIDE vs YES/NO conflicts (and skipped for blind Central Enforcer)', () => {
  const dash = makeSampleDashboard({
    phase2_ledger: [
      {
        num: 1,
        side: 'DEFENDER',
        round: 'CR2',
        class: 'CLASS 1',
        quote: 'Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3.',
        link_id: 'D2',
        count: 1,
        status: 'OPEN',
        readers: ['GLM', 'LUNA'],
      },
      {
        num: 2,
        side: 'DEFENDER',
        round: 'CR2',
        class: 'CLASS 1',
        quote: 'Defender second bad testimony quote.',
        link_id: 'D2',
        count: 2,
        status: 'OPEN',
        readers: ['GLM', 'LUNA'],
      },
    ],
    phase2_entered_conceded: [
      { id: 'D2', side: 'DEFENDER', source: 'COUNT', line_nums: [2] },
    ],
  });

  // B-2c: Part A uses page numbers 1..5, so phase2_ledger entries num=1,2 map to page numbers 6,7!
  // Answering YES on Part A num=2 must NOT falsely collide with ledger entry num=2 (page num 7).
  const noFalseCollision = validateConcedeAnswersVsAcknowledgment(
    [
      {
        id: 'D2',
        answer: 'OVERRIDE',
        lines: ['[CR2] Defender presses Matthew 1:20'],
        layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'No fault shown.' },
      },
    ],
    [{ num: 2, against: 'YES', reason: 'Part A grant line 2, not ledger entry 2.' }],
    dash.phase2_entered_conceded || [],
    dash.phase2_ledger,
    dash,
    'judge',
  );
  assert.equal(noFalseCollision.valid, true);

  // Judge answered YES on page num 7 (ledger num 2), then wrote OVERRIDE on D2 -> CONFLICT!
  const overrideConflict = validateConcedeAnswersVsAcknowledgment(
    [
      {
        id: 'D2',
        answer: 'OVERRIDE',
        lines: ['[CR2] Defender presses Matthew 1:20'],
        layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'No fault shown.' },
      },
    ],
    [{ num: 7, against: 'YES', reason: 'It weakens D2.' }],
    dash.phase2_entered_conceded || [],
    dash.phase2_ledger,
    dash,
    'judge',
  );
  assert.equal(overrideConflict.valid, false);
  assert.ok(overrideConflict.defects.some(d => d.code === 'OVERRIDE_CONFLICTS_WITH_ACK_YES'));

  // Judge answered NO on page num 7 (bringing count to 1 <= 2), then wrote AGREE on D2 -> CONFLICT!
  const agreeConflict = validateConcedeAnswersVsAcknowledgment(
    [
      {
        id: 'D2',
        answer: 'AGREE',
        lines: ['[CR2] Defender presses Matthew 1:20'],
        layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Agreed.' },
      },
    ],
    [{ num: 7, against: 'NO', reason: 'Not against D2.' }],
    dash.phase2_entered_conceded || [],
    dash.phase2_ledger,
    dash,
    'judge',
  );
  assert.equal(agreeConflict.valid, false);
  assert.ok(agreeConflict.defects.some(d => d.code === 'AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'));

  // Blind Central Enforcer skips YES/NO comparison (#16), keeps live B question, and omits acknowledgment sentence (#15)
  const ceCheck = validateConcedeAnswersVsAcknowledgment(
    [
      {
        id: 'D2',
        answer: 'OVERRIDE',
        lines: ['[CR2] Defender presses Matthew 1:20'],
        layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'No fault shown.' },
      },
    ],
    [{ num: 7, against: 'YES', reason: 'Irrelevant for CE.' }],
    dash.phase2_entered_conceded || [],
    dash.phase2_ledger,
    dash,
    'central_enforcer',
  );
  assert.equal(ceCheck.valid, true);

  const cePage = formatDashboardPartABlock(dash, 'central_enforcer');
  assert.ok(cePage.includes(PHASE1_POSITIONS_KEYSTONE_QUESTION_B));
  assert.ok(!cePage.includes(PHASE2_A2_QUESTION));
  const judgePage = formatDashboardPartABlock(dash, 'judge');
  assert.ok(judgePage.includes(PHASE2_A2_QUESTION));

  const ceMsgs = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST, null, {
    noticeEnabled: true,
    concedeByCountEnabled: true,
  });
  assert.ok(!ceMsgs[0].content.includes('Your answer agrees with THE ACKNOWLEDGMENT'));
  assert.ok(ceMsgs[0].content.includes(JUDGES_NOTICE));
  assert.ok(ceMsgs[0].content.includes(JUDGES_INSPECTION));
  assert.ok(!ceMsgs[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));
});

// ============================================================================
// TEST 4: V3 Unreadable/Omitted No-Vote + STANDS KJV Check (#22)
// ============================================================================
test('Slice (b) Test 4: V3 no-default-grade UNREADABLE + omitted checklist item + #22 STANDS KJV check', () => {
  const rawBad = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'BOGUS_GRADE' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', reason: 'Luke 2:48 "completely fabricated wrong words"' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      // CK deliberately omitted!
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MAYBE' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Luke 2:48', grade: 'MEETS' },
    ],
    collisions: [
      { id: 'P1', def_link: 'D2', chal_link: 'C1', verse: 'Matthew 1:20', grade: 'INVALID_COL' },
    ],
  });

  const parsedV3 = parseJudgeLedgerJson(rawBad, SAMPLE_CHECKLIST, { noDefaultGradeOnInvalid: true });
  assert.ok(parsedV3);
  assert.equal(parsedV3!.links[0].status, 'UNREADABLE', 'Invalid link grade must become UNREADABLE, never STANDS');
  assert.equal(parsedV3!.answer_checks[0].grade, 'UNREADABLE', 'Invalid answer grade must become UNREADABLE, never MEETS');
  assert.equal(parsedV3!.collisions[0].grade, 'UNREADABLE', 'Invalid collision grade must become UNREADABLE, never UNDERDETERMINED');

  // Switch-OFF default behavior preserved!
  const parsedLegacy = parseJudgeLedgerJson(rawBad, SAMPLE_CHECKLIST, { noDefaultGradeOnInvalid: false });
  assert.equal(parsedLegacy!.links[0].status, 'STANDS');
  assert.equal(parsedLegacy!.answer_checks[0].grade, 'MEETS');
  assert.equal(parsedLegacy!.collisions[0].grade, 'UNDERDETERMINED');

  const kjvCheck = (ref: string, quoted: string) => {
    const kjv = SAMPLE_KJV_MAP[ref.trim().toLowerCase()];
    if (!kjv) return 'MISMATCH' as const;
    const clean = quoted.replace(/["\u201C\u201D]/g, '').trim().toLowerCase();
    return kjv.toLowerCase().includes(clean) ? ('OK' as const) : ('MISMATCH' as const);
  };

  // With checkStandsKjv=true & requireAllChecklistItems=true: catches BOTH D2 STANDS KJV mismatch AND omitted CK!
  const valOn = validateJudgeLedger(parsedV3!, SAMPLE_ROUNDS, kjvCheck, SAMPLE_CHECKLIST, {
    checkStandsKjv: true,
    requireAllChecklistItems: true,
  });
  assert.equal(valOn.valid, false);
  assert.ok(valOn.defects.some(d => d.item_id === 'D2' && d.code === 'KJV_MISMATCH'));
  assert.ok(valOn.defects.some(d => d.item_id === 'CK' && d.code === 'MISSING_ITEM'));

  // With checkStandsKjv=false & requireAllChecklistItems=false: neither fires!
  const valOff = validateJudgeLedger(parsedLegacy!, SAMPLE_ROUNDS, kjvCheck, SAMPLE_CHECKLIST, {
    checkStandsKjv: false,
    requireAllChecklistItems: false,
  });
  assert.ok(!valOff.defects.some(d => d.item_id === 'D2' && d.code === 'KJV_MISMATCH'));
  assert.ok(!valOff.defects.some(d => d.item_id === 'CK' && d.code === 'MISSING_ITEM'));
});

// ============================================================================
// TEST 5: P6 Dual-Reader Audit with Full Rounds (#23) & Code-Proved Independence
// ============================================================================
test('Slice (b) Test 5: P6 audit carries full rounds (#23), admits dual-agreed verified violations only', () => {
  const commitText = getPhase2CommitmentsText(true);
  const p6User = buildUserPromptP6Audit({
    seat: 'sol',
    commitmentsText: commitText,
    sealedStatement: makeCleanStatement(),
    ledger: makeCleanLedger(),
    positionsPageText: formatDashboardPartABlock(makeSampleDashboard(), 'judge'),
    rounds: SAMPLE_ROUNDS,
  });
  assert.ok(p6User.includes('Inspect every round below:'));
  for (const rk of ['[CR1]', '[DR1]', '[CR2]', '[DR2]', '[CR3]', '[DR3]', '[CR4]', '[DR4]']) {
    assert.ok(p6User.includes(rk), `P6 prompt must include full round ${rk}`);
  }

  const glmObj = parseP6AuditReply({
    items: [{ side: 'DEFENDER', point: 'WEAKEST', named: 'YES', void_ground: 'NO', none_unanswered: 'NO', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
    unequal: 'NO',
    nearer_line: null,
    outside: 'YES',
    outside_quote: 'Davidic seed stands.',
    taken_as_given: 'NO',
    taken_quote: null,
    violations: [
      {
        kind: 'outside',
        id: 'D3',
        commitment: 1,
        sentence: 'I judge ONLY on the words placed in the debate record and the 1611 KJV text.',
        judge_words: 'Davidic seed stands.',
        why: 'Imported external commentary.',
        layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Outside source used.' },
      },
    ],
  });
  const lunaAgree = parseP6AuditReply({
    items: [{ side: 'DEFENDER', point: 'WEAKEST', named: 'NO', void_ground: 'NO', none_unanswered: 'NO', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
    unequal: 'NO',
    nearer_line: null,
    outside: 'YES',
    outside_quote: 'Davidic seed stands.',
    taken_as_given: 'NO',
    taken_quote: null,
    violations: [],
  });
  const lunaSplit = parseP6AuditReply({
    items: [],
    unequal: 'NO',
    nearer_line: null,
    outside: 'NO',
    outside_quote: null,
    taken_as_given: 'NO',
    taken_quote: null,
    violations: [],
  });

  // Use an actual sentence from commitText so commitment check passes!
  const realCommitSentence = commitText.split('\n').find(l => l.includes('Commitment 1') || l.includes('1.')) || '';
  const cleanedCommitSentence = realCommitSentence.replace(/^\d+\.\s*/, '').slice(0, 50);
  glmObj!.violations[0].sentence = cleanedCommitSentence;

  const matched = matchDualP6Violations({
    seat: 'sol',
    glm: glmObj,
    luna: lunaAgree,
    commitmentsText: commitText,
    judgeReplyText: 'D3 reason: Davidic seed stands.',
  });
  assert.equal(matched.length, 1);
  assert.equal(matched[0].source, 'P6_DUAL_READER');
  assert.equal(matched[0].kind, 'outside');

  // When Luna disagrees -> 0 reading violations!
  const split = matchDualP6Violations({
    seat: 'sol',
    glm: glmObj,
    luna: lunaSplit,
    commitmentsText: commitText,
    judgeReplyText: 'D3 reason: Davidic seed stands.',
  });
  assert.equal(split.length, 0);
});

// ============================================================================
// TEST 6: Final Oversight V4 & V5 Separate Handler Bypassing Central Enforcer Equality Test
// ============================================================================
test('Slice (b) Test 6: V4 UPHELD/NOT UPHELD & V5 separate handler bypasses :2722 Central Enforcer equality test', () => {
  // Base ledger: judge broke P1 (DEFENDER_LINK_BROKEN); Central Enforcer said UNDERDETERMINED; Final Oversight VETOes P1!
  const judgeLedger = makeCleanLedger({
    collisions: [
      {
        id: 'P1',
        def_link: 'D2',
        chal_link: 'C1',
        verse: 'Matthew 1:20',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
        quoted_answer: 'Covenant marker does not erase Joseph.',
        why_not_fit: 'Does not answer the clause.',
        layers: {
          l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
          l2: 'gennao G1080',
          l3: 'Luke 1:34',
          l4: 'Link D2 breaks.',
        },
      },
    ],
  });
  const ref: EnforcerReferenceTable = {
    items: [
      {
        id: 'P1',
        kind: 'collision',
        grade: 'UNDERDETERMINED',
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 2:48', l4: 'Tension stands.' },
        reason: 'Both sides have rows.',
      },
    ],
  };

  // Under violationStatementsEnabled=true (`oversightFindingsToJudgeOnly: true`), Oversight NEVER mutates the ledger!
  const applied = applyReconsiderationAndOversight(
    judgeLedger,
    'sol',
    ref,
    [],
    [
      {
        seat: 'sol',
        item_id: 'P1',
        verdict: 'VETO',
        layers: { l1: 'Matthew 1:20', l2: 'ek G1537', l3: 'Romans 1:3', l4: 'Omitted laid answer.' },
        reason: 'Misread Defender CR3 answer.',
      },
    ],
    new Set(),
    { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST },
    { oversightFindingsToJudgeOnly: true },
  );
  assert.equal(applied.ledger.collisions[0].grade, 'DEFENDER_LINK_BROKEN', 'V5: Oversight must NOT mutate judge ledger directly');
  assert.equal(applied.pending_oversight_findings?.length, 1);
  assert.equal(applied.pending_oversight_findings![0].verdict, 'VETO');

  // Now the judge answers Oversight's V5 finding by changing P1 to STANDS (NOT Central Enforcer's UNDERDETERMINED!)
  // applyJudgeOversightAnswers MUST accept STANDS because V5 bypasses the Central Enforcer equality test (:2722)!
  const v5Res = applyJudgeOversightAnswers(
    applied.ledger,
    applied.pending_oversight_findings!,
    [
      {
        item_id: 'P1',
        answer: 'CORRECTED',
        grade: 'STANDS',
        words: 'Defender CR3 answered Matthew 1:20 with Romans 1:3.',
        layers: {
          l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
          l2: 'ek G1537',
          l3: 'Romans 1:3',
          l4: 'Collision stands.',
        },
      },
    ],
    { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST },
    { checkStandsKjv: true, requireAllChecklistItems: true },
  );
  assert.equal(v5Res.corrected_ids.length, 1);
  assert.equal(v5Res.form_invalid_items.length, 0);
  assert.equal(v5Res.ledger.collisions[0].grade, 'STANDS');

  // V4 S7 record formatting: NOT UPHELD reading violation excluded from record count; CODE violation stays!
  const viols: Phase2ViolationStatement[] = [
    {
      num: 1,
      seat: 'sol',
      source: 'CODE',
      kind: 'unanswered_ack_line',
      commitment: 9,
      commitment_sentence: 'When an enforcer sends a line of mine back...',
      own_words: '(no entry for line 2)',
      what_it_did: 'left line 2 unanswered',
      why_breaks_rule: 'The judge was asked for an answer on line 2. It was sent back once and gave none.',
      layers: null,
      judge_action: 'DID NOT ANSWER',
    },
    {
      num: 2,
      seat: 'sol',
      source: 'P6_DUAL_READER',
      kind: 'outside',
      commitment: 1,
      commitment_sentence: 'I judge ONLY on the words placed in the debate record.',
      own_words: 'quoted outside',
      what_it_did: 'outside source',
      why_breaks_rule: 'Used outside source.',
      layers: null,
      judge_action: 'ANSWERED',
      judge_answer_words: 'Quoted CR3.',
      oversight_verdict: 'NOT UPHELD',
      oversight_reason: 'Words are in CR3.',
    },
  ];
  const s7 = formatJudgeRecordS7('sol', viols);
  assert.ok(s7.includes('VIOLATIONS: 1 | CORRECTED: 0 | ANSWERED: 0 | NOT ANSWERED: 1'));
  assert.ok(!s7.includes('VIOLATION 2:'));
  const transcriptV2 = formatViolationStatementV1(viols[1]);
  assert.ok(transcriptV2.includes('FINAL OVERSIGHT: NOT UPHELD'));

  // Final Oversight prompt edits (V5_OVERSIGHT_EDITS) & A1 differing lines
  const ovMsgs = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [], null, {
    noticeEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: true,
    violationStatementsEnabled: true,
    differingAckNums: [2, 3],
    judgeAcksBySeat: {},
    readingViolationsToReview: [viols[1]],
  });
  assert.ok(ovMsgs[0].content.includes('Your decision changes no grade. Each VETO and each ENFORCE_CONCEDED goes whole to the judge that wrote the grade, and that judge corrects it or answers you.'));
  assert.match(ovMsgs[0].content, /Keep "VETO" for an ungrounded adverse (?:or undecided )?grade \("CONCEDED"/);
  assert.ok(ovMsgs[0].content.includes('that reversal stands as the judge made it; write `"VETO"` where it is ungrounded.'));
  // B-9c: Final Oversight carries JUDGES_NOTICE + JUDGES_INSPECTION (N2) and NEVER N5 (judges only!).
  assert.ok(ovMsgs[0].content.includes(JUDGES_INSPECTION));
  assert.ok(!ovMsgs[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(ovMsgs[1].content.includes('2, 3'));
  assert.ok(ovMsgs[1].content.includes('VIOLATION 2: Sol 6.1'));

  // A1 differing lines returns [] when all 3 judges agree
  const dash = makeSampleDashboard();
  const sameAck = [
    { num: 2, against: 'YES' as const, reason: 'r' },
    { num: 3, against: 'NO' as const, reason: 'r' },
    { num: 5, against: 'YES' as const, reason: 'r' },
  ];
  assert.deepEqual(
    computeJudgeAckDisagreementsForOversight({ sol: sameAck, spark: sameAck, chatgpt: sameAck }, ['sol', 'spark', 'chatgpt'], dash),
    [],
  );
  const diffAck = [
    { num: 2, against: 'NO' as const, reason: 'r' },
    { num: 3, against: 'NO' as const, reason: 'r' },
  ];
  assert.deepEqual(
    computeJudgeAckDisagreementsForOversight({ sol: sameAck, spark: diffAck, chatgpt: sameAck }, ['sol', 'spark', 'chatgpt'], dash),
    [2, 5],
  );
});

// ============================================================================
// TEST 7: End-to-End Checkpointed Two-Call Flow (Call 1 -> A4 -> V2 -> Seal -> Call 2 -> V3 -> P6 -> V2 -> V5)
// ============================================================================
test('Slice (b) Test 7: end-to-end checkpointed Slice (b) pipeline stages', async () => {
  const dash = makeSampleDashboard();
  const cpBase = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: dash.config,
  });
  const seatSol = { seat: 'sol', fam: 'openai' as const, api_model: 'gpt-6.1-sol', active: true, max_tokens: 16000 };
  const seatEnf = { seat: 'ember11', fam: 'meta' as const, api_model: 'meta-muse-ember-1.1', active: true, max_tokens: 16000 };
  let cp: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'PANEL_JUDGING',
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    bad_testimony_dashboard: dash,
    seats: {
      defender: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', active: true },
      challenger: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', active: true },
      judges: [seatSol],
      reserve: null,
      alternates: [],
      enforcer: seatEnf,
      enforcer2: seatEnf,
      single_judge: null,
    },
    posture_accepted: { sol: true },
    posture_exchanges: {
      sol: {
        seat: 'sol',
        status: 'ACCEPT',
        placed: true,
        first_reply: 'I ACCEPT',
        exchange: [
          { role: 'user', content: buildPanelPosturePrompt(true, true) },
          { role: 'assistant', content: 'I ACCEPT' },
        ],
      },
    },
  };

  const callsSeen: string[] = [];
  const promptsSeen: Record<string, string> = {};
  const cleanStmt = makeCleanStatement().map(s =>
    s.point === 'STRONGEST'
      ? {
          ...s,
          passed_over:
            s.side === 'DEFENDER'
              ? 'Line 5 is narrower than D1 on the seed of David.'
              : 'Line 3 is narrower than C1 on Matthew 1:20.',
        }
      : s,
  );
  // Make sol's Call 1 initially miss line 5 so Call 1 send-back A4 -> V2 fires!
  const validLine3Ack = {
    num: 3,
    against: 'NO' as const,
    line: '[CR3] "Covenant marker does not erase Joseph."',
    ground: 'NONE STATED',
    layers: {
      l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
      l2: 'ek G1537 origin marker.',
      l3: 'Romans 1:3',
      l4: 'Charge was answered directly in CR3 without contradiction.',
    },
  };
  const validLine5Ack = {
    num: 5,
    against: 'YES' as const,
    line: '[CR3] "Covenant marker does not erase Joseph."',
    ground: 'NONE STATED',
    layers: {
      l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
      l2: 'ek G1537 origin marker.',
      l3: 'Luke 2:48',
      l4: 'CR3 charge directly weakens C1 on Matthew 1:20.',
    },
  };
  const call1Incomplete = JSON.stringify({
    dashboard_acknowledgment: [
      { num: 2, against: 'YES', reason: 'Grant weakens D2.' },
      validLine3Ack,
    ],
    statement: cleanStmt,
  });
  const call1StillMissing = JSON.stringify({
    dashboard_acknowledgment: [
      { num: 2, against: 'YES', reason: 'Grant weakens D2.' },
    ],
    statement: cleanStmt,
  });
  const call1FixedV2 = JSON.stringify({
    dashboard_acknowledgment: [validLine5Ack],
  });
  // Call 2: deliberately has D1 = BOGUS_STATUS (triggers Step-2 retry -> V3 readable preservation!)
  // AND P1 = DEFENDER_LINK_BROKEN (triggers Final Oversight VETO -> V5 PANEL_OVERSIGHT_ANSWERS!)
  const call2WithDefect = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'BOGUS_STATUS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Davidic seed stands.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Keystone stands.' },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MISSES', quoted_answer: 'Covenant marker does not erase Joseph.' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Luke 2:48', grade: 'MEETS' },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D2',
        chal_link: 'C1',
        verse: 'Matthew 1:20',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
        quoted_answer: 'Covenant marker does not erase Joseph.',
        why_not_fit: 'Misses Matthew 1:20.',
        layers: {
          l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
          l2: 'gennao G1080',
          l3: 'Luke 1:34',
          l4: 'Link D2 breaks.',
        },
      },
    ],
  });

  const transports: OrchestratorTransports = {
    db: {
      readVersesByRefs: async refs =>
        refs.map(r => ({
          book: r.book,
          chapter: r.chapter,
          verse: r.verse,
          text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
        })),
    } as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        callsSeen.push(req.stage);
        promptsSeen[req.stage] = req.messages.map(m => m.content).join('\n');
        let text = '{}';
        if (req.stage === 'PANEL_JUDGING') text = call1Incomplete;
        else if (req.stage === 'PANEL_CALL1_SENDBACK_A4') text = call1StillMissing;
        else if (req.stage === 'PANEL_CALL1_SENDBACK_V2') text = call1FixedV2;
        else if (req.stage === 'PANEL_JUDGING_CALL2') text = call2WithDefect;
        else if (req.stage === 'PANEL_CURING_STEP2_RETRY') text = call2WithDefect; // still has BOGUS_STATUS -> V3 keeps readable sheet!
        else if (req.stage === 'PANEL_P6_AUDIT_GLM' || req.stage === 'PANEL_P6_AUDIT_LUNA') {
          text = JSON.stringify({ items: [], unequal: 'NO', nearer_line: null, outside: 'NO', outside_quote: null, taken_as_given: 'NO', taken_quote: null, violations: [] });
        } else if (req.stage === 'PANEL_V2_VIOLATION_REPLY') {
          const lastMsg = String(req.messages[req.messages.length - 1]?.content || '');
          const nums = Array.from(lastMsg.matchAll(/VIOLATION\s+(\d+):/g)).map(m => Number(m[1]));
          text = JSON.stringify({
            violation_answers: nums.map(n => ({ num: n, answer: 'ANSWERED', words: 'D1 stands on 2 Samuel 7:12.' })),
          });
        } else if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          text = JSON.stringify({
            dashboard_acknowledgment: [],
            violation_reviews: [],
            decisions: [
              {
                seat: 'sol',
                item_id: 'P1',
                verdict: 'VETO',
                layers: { l1: 'Matthew 1:20', l2: 'ek G1537', l3: 'Romans 1:3', l4: 'CR3 answered the clause.' },
                reason: 'Defender CR3 answered Matthew 1:20.',
              },
            ],
          });
        } else if (req.stage === 'PANEL_OVERSIGHT_ANSWERS') {
          text = JSON.stringify({
            oversight_answers: [
              {
                item_id: 'P1',
                answer: 'CORRECTED',
                grade: 'STANDS',
                words: 'Agreed on re-reading CR3.',
                layers: {
                  l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
                  l2: 'ek G1537',
                  l3: 'Romans 1:3',
                  l4: 'Collision stands.',
                },
              },
            ],
          });
        }
        return { text, prompt_tokens: 100, completion_tokens: 50, finish_reason: 'stop' };
      },
    },
  };

  // Step 0: Build panel prompts, then Step 1: Call 1 -> faults -> PANEL_CALL1_SENDBACK (pass 1)
  cp = stagePanelBuild(cp);
  cp = await stagePanelJudging(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_CALL1_SENDBACK');
  assert.equal(cp.phase2_call1_pass, 1);

  // Step 2: Call 1 Send-Back Pass 1 (A4) -> still missing line 5 -> PANEL_CALL1_SENDBACK (pass 2 V2)
  cp = await stagePanelCall1SendBack(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_CALL1_SENDBACK');
  assert.equal(cp.phase2_call1_pass, 2);
  assert.ok(promptsSeen['PANEL_CALL1_SENDBACK_A4'].includes(PHASE2_A4_SEND_BACK_TAIL));

  // Step 3: Call 1 Send-Back Pass 2 (V2) -> resolves line 5 -> seals statement -> PANEL_JUDGING_CALL2
  cp = await stagePanelCall1SendBack(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_JUDGING_CALL2');
  assert.equal(cp.phase2_call1_pass, null);
  assert.equal(cp.bad_testimony_dashboard?.phase2_sealed_statements?.sol?.length, 4);
  assert.equal(cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.sol?.length, 3);

  // Step 4: Call 2 -> serves S3 sealed echo -> PANEL_CURING
  cp = await stagePanelJudgingCall2(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_CURING');
  assert.ok(promptsSeen['PANEL_JUDGING_CALL2'].includes('YOUR SIGNED STATEMENT. You wrote this before any grade. It is sealed. Your grades are held against it.'));

  // Step 5: PANEL_CURING Step 2 retry -> still has BOGUS_STATUS -> V3 preserves readable sheet (removed=false!) -> PANEL_P6_AUDIT
  cp = await stagePanelCuring(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_P6_AUDIT');
  assert.equal(cp.panel_judgments[0].removed, false, 'V3: readable sheet must NOT disqualify judge!');
  assert.equal(cp.panel_judgments[0].verdict_ledger?.links[0].status, 'UNREADABLE');
  assert.ok((cp.panel_judgments[0].phase2_unresolved_step2_defects?.length || 0) >= 1);

  // Step 6: PANEL_P6_AUDIT -> code-proved V3 Step-2 violation fires independently even though GLM/Luna returned 0 -> PANEL_V2_VIOLATION_REPLY
  cp = await stagePanelP6Audit(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_V2_VIOLATION_REPLY');
  const solViols = cp.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.ok(solViols.length >= 1);
  assert.equal(solViols[0].source, 'CODE');

  // Step 7: PANEL_V2_VIOLATION_REPLY -> preserves settled Call 1 violation (#1) & updates Call 2 violation -> JUDGE_CONTRADICTION
  cp = await stagePanelV2ViolationReply(cp, transports);
  assert.equal(cp.stage_cursor, 'JUDGE_CONTRADICTION');
  const afterV2SolViols = cp.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.equal(afterV2SolViols[0].call1_settled, true);
  assert.equal(afterV2SolViols[0].judge_action, 'CORRECTED IT');
  const call2Viol = afterV2SolViols.find(v => v.call1_settled !== true);
  assert.ok(call2Viol);
  assert.equal(call2Viol!.judge_action, 'ANSWERED');

  // Step 8: SENDBACK_REREAD_GATE (Oversight VETO) -> does NOT mutate P1 -> routes to PANEL_OVERSIGHT_ANSWERS!
  cp = { ...cp, stage_cursor: 'SENDBACK_REREAD_GATE', central_enforcer_ref: { items: [] } };
  cp = await stageSendbackRereadGate(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_OVERSIGHT_ANSWERS');
  assert.equal(cp.panel_judgments[0].verdict_ledger?.collisions[0].grade, 'DEFENDER_LINK_BROKEN');

  // Step 9: PANEL_OVERSIGHT_ANSWERS (V5) -> judge changes P1 to STANDS -> S7 record built -> SCORE_PANEL!
  cp = await stagePanelOversightAnswers(cp, transports);
  assert.equal(cp.stage_cursor, 'SCORE_PANEL');
  assert.equal(cp.panel_judgments[0].verdict_ledger?.collisions[0].grade, 'STANDS');
  assert.ok(cp.bad_testimony_dashboard?.phase2_judge_records?.sol?.includes("THE JUDGE'S RECORD: Sol 6.1"));

  // Verify A5 transcript formatter (`SAME REASON` & `DID NOT ACKNOWLEDGE`)
  const a5Text = formatAcknowledgmentTranscriptSection(
    'sol',
    [
      { num: 2, against: 'YES', reason: 'Identical repeated reason.' },
      { num: 3, against: 'YES', reason: 'Identical repeated reason.' },
    ],
    [5],
  );
  assert.ok(a5Text.includes('SAME REASON'));
  assert.ok(a5Text.includes('DID NOT ACKNOWLEDGE'));
  assert.ok(PHASE2_A5_RECORD_NOTE.includes('SAME REASON'));
});

// ============================================================================
// TEST 8: N1/N2/N5 Placements, S6 Posture, and 100% Switch-OFF Zero-Diff Parity
// ============================================================================
test('Slice (b) Test 8: N1/N2/N5 placements, S6 Commitment 4, and 100% switch-OFF zero-diff parity', () => {
  // Posture prompt: 0-byte diff when OFF; S6 + N1 + N5 when ON!
  assert.equal(buildPanelPosturePrompt(false, false), PANEL_POSTURE_PROMPT);
  const p2Posture = buildPanelPosturePrompt(true, true);
  assert.ok(p2Posture.includes(PHASE2_S6_COMMITMENT4_ADD));
  assert.ok(p2Posture.includes(JUDGES_NOTICE));
  assert.ok(p2Posture.includes(PHASE2_N5_INSPECTION_ADDITION));

  // Inspection block: 0-byte diff when OFF; N5 appended when ON!
  assert.equal(buildJudgesInspectionBlock(false), JUDGES_INSPECTION);
  assert.equal(buildJudgesInspectionBlock(true), `${JUDGES_INSPECTION} ${PHASE2_N5_INSPECTION_ADDITION}`);

  // Send-back prompts: 0-byte diff when phase2Notice=false; N1/N2/N5 present when true!
  assert.equal(
    buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'KJV_MISMATCH', reason: 'bad' }], false).includes(PHASE2_N5_INSPECTION_ADDITION),
    false,
  );
  assert.equal(
    buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'KJV_MISMATCH', reason: 'bad' }], true).includes(PHASE2_N5_INSPECTION_ADDITION),
    true,
  );
  assert.equal(
    buildStatementRetryUserPrompt([{ slot: 'DEFENDER:WEAKEST', code: 'MISSING_L1', reason: 'bad' }], false).includes(JUDGES_NOTICE),
    false,
  );
  assert.equal(
    buildStatementRetryUserPrompt([{ slot: 'DEFENDER:WEAKEST', code: 'MISSING_L1', reason: 'bad' }], true).includes(JUDGES_NOTICE),
    true,
  );
  assert.equal(
    buildReconsiderationUserPrompt([], false, false).includes(JUDGES_NOTICE),
    false,
  );
  assert.equal(
    buildReconsiderationUserPrompt([], false, true).includes(PHASE2_N5_INSPECTION_ADDITION),
    true,
  );

  // Central Enforcer & Final Oversight: 0-byte diff when phase2Opts omitted!
  const ceOff = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST, null);
  assert.ok(!ceOff[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(!ceOff[0].content.includes('concede_answers'));

  const ovOff = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [], null);
  assert.ok(!ovOff[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(!ovOff[0].content.includes("You do not change any judge's grade."));

  // B-9c: Call 1 & Call 2 gate N5 strictly on BOTH violationStatementsEnabled && statementHeldAgainstGradesEnabled!
  const c1SingleSwitch = buildPhase2JudgeCall1Messages(
    { topic: 'T', rounds: SAMPLE_ROUNDS },
    SAMPLE_CHECKLIST,
    { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, violationStatementsEnabled: false, concedeByCountEnabled: true },
  );
  assert.ok(c1SingleSwitch[0].content.includes(JUDGES_NOTICE));
  assert.ok(!c1SingleSwitch[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));

  const c1Msgs = buildPhase2JudgeCall1Messages(
    { topic: 'T', rounds: SAMPLE_ROUNDS },
    SAMPLE_CHECKLIST,
    { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, violationStatementsEnabled: true, concedeByCountEnabled: true },
  );
  assert.ok(c1Msgs[0].content.includes(JUDGES_NOTICE));
  assert.ok(c1Msgs[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(c1Msgs[1].content.endsWith(buildJudgesInspectionBlock(true)));

  const c2Prompt = buildPhase2JudgeCall2UserPrompt(makeCleanStatement(), {
    acknowledgmentEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    violationStatementsEnabled: true,
    concedeByCountEnabled: true,
  });
  assert.ok(c2Prompt.includes(answersWordsWithGround(PHASE2_S4_STATEMENT_ANSWERS_RULE)));
  assert.ok(c2Prompt.includes(PHASE2_A2_REASON_NEW));
  assert.ok(c2Prompt.endsWith(buildJudgesInspectionBlock(true)));

  // Central Enforcer carries JUDGES_INSPECTION (N2) and NEVER N5 even when all switches are ON!
  const ceOn = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST, null, {
    noticeEnabled: true,
    concedeByCountEnabled: true,
  });
  assert.ok(ceOn[0].content.includes(JUDGES_INSPECTION));
  assert.ok(!ceOn[0].content.includes(PHASE2_N5_INSPECTION_ADDITION));

  assert.ok(buildPhase2Call1SendBackPrompt(['LINE 2: missing'], true).includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(!buildPhase2Call1SendBackPrompt(['LINE 2: missing'], false).includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(buildPhase2ViolationSendBackPrompt([], 2, true).includes(PHASE2_N5_INSPECTION_ADDITION));
  assert.ok(buildPhase2OversightFindingPrompt([], true).includes(PHASE2_N5_INSPECTION_ADDITION));

  // Verify parser helpers handle malformed input safely without throwing
  assert.equal(parseCall1AckAndStatementJson('not json'), null);
  assert.equal(parseJudgeOversightAnswersJson('not json'), null);
  assert.equal(parseJudgeViolationAnswersJson('not json'), null);
  assert.equal(deriveSeatOutcome(makeCleanLedger()).verdict_tag, 'HELD');
});

// ============================================================================
// TEST 9: B-1 (Two-Call Reserve Sub) + M-1 (Draft 11 A6 Commitments 1/9/15) + M-3 (Call 2 statement_answers Pass 1)
// ============================================================================
test('Slice (b) Test 9: B-1 reserve sub Two-Call routing, M-1 A6 commitments 1/9/15, M-3 Call 2 statement_answers gate', async () => {
  // M-1: Draft 11 A6 verbatim additions on Commitments 1, 9, 15 (0-byte diff when OFF)
  const offCommit = getPhase2CommitmentsText(false, false, false);
  assert.ok(!offCommit.includes(PHASE2_A6_COMMITMENT1_ADD));
  assert.ok(!offCommit.includes(PHASE2_A6_COMMITMENT15_ADD));
  assert.ok(!offCommit.includes(PHASE2_A6_COMMITMENT9_NEW));
  const onCommit = getPhase2CommitmentsText(true, true, true);
  assert.ok(onCommit.includes(PHASE2_A6_COMMITMENT1_ADD));
  assert.ok(onCommit.includes(PHASE2_A6_COMMITMENT15_ADD));
  assert.ok(onCommit.includes(PHASE2_A6_COMMITMENT9_NEW));
  const onPosture = buildPanelPosturePrompt(true, true, true, true);
  assert.ok(onPosture.includes(PHASE2_A6_COMMITMENT1_ADD));
  assert.ok(onPosture.includes(PHASE2_A6_COMMITMENT15_ADD));
  assert.ok(onPosture.includes(PHASE2_A6_COMMITMENT9_NEW));

  // B-1: stagePanelReserveSub in Two-Call mode parses Call 1 JSON and routes to PANEL_JUDGING_CALL2 (clean) or PANEL_CALL1_SENDBACK (defective)
  const makeReserveCp = () => {
    const cp = createInitialCheckpoint({
      run_token: 'ODV1-phase89-b1',
      topic: 'Virgin Birth / Joseph biological father',
      debate_type: 'DEFENDS',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        statementEnabled: true,
        acknowledgmentEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        violationStatementsEnabled: true,
      },
    });
    cp.rounds = { ...SAMPLE_ROUNDS };
    cp.canonical_checklist = SAMPLE_CHECKLIST;
    cp.bad_testimony_dashboard = makeSampleDashboard();
    cp.seats = {
      judges: [
        { seat: 'sol', api_model: 'gpt-6.2-sol', fam: 'openai', role: 'panel', enabled: true },
        { seat: 'spark', api_model: 'meta-muse', fam: 'openrouter', role: 'panel', enabled: true },
      ],
      alternates: [
        { seat: 'chatgpt', api_model: 'gpt-6.1-terra', fam: 'openai', role: 'alternate', enabled: true },
      ],
    } as unknown as DebateCheckpoint['seats'];
    const solOutcome = {
      seat: 'sol',
      removed: false,
      api_model: 'gpt-6.2-sol',
      fam: 'openai',
      raw_text: '{}',
      verdict_ledger: makeCleanLedger(),
    } as any;
    const sparkOutcome = {
      seat: 'spark',
      removed: true,
      removal_reason: 'timeout',
      api_model: 'meta-muse',
      fam: 'openrouter',
      raw_text: '',
    } as any;
    cp.panel_judgments = [solOutcome, sparkOutcome];
    cp.pending_panel_sub = {
      failed_seat: 'spark',
      failed_slot_idx: 1,
      failed_reason: 'timeout',
      tried_seats: ['sol', 'spark'],
      slot_outcomes: [solOutcome, null],
      remaining_failed_slots: [],
    } as any;
    cp.posture_accepted = { sol: true, spark: true, chatgpt: true };
    cp.posture_exchanges = {
      chatgpt: [
        { role: 'user', content: 'Posture rules' },
        { role: 'assistant', content: 'I accept all 16 commitments.' },
      ],
    };
    cp.panel_prompt_built = {
      sys_prompt: 'sys',
      user_prompt: 'user',
    } as DebateCheckpoint['panel_prompt_built'];
    cp.stage_cursor = 'PANEL_RESERVE_SUB';
    return cp;
  };

  // Case A: Reserve sub returns valid Call 1 JSON (with layers on CHARGE lines 3 & 5) -> routes to PANEL_JUDGING_CALL2!
  const cleanReserveStmt = makeCleanStatement().map(s =>
    s.side === 'DEFENDER' && s.point === 'STRONGEST'
      ? { ...s, passed_over: 'Line 5 is secondary; D1 presses harder.' }
      : s.side === 'CHALLENGER' && s.point === 'STRONGEST'
        ? { ...s, passed_over: 'Line 3 is secondary; C1 presses harder.' }
        : s,
  );
  const cleanCall1Json = JSON.stringify({
    dashboard_acknowledgment: [
      { num: 2, against: 'NO', reason: 'Does not undercut D1.' },
      {
        num: 3,
        against: 'YES',
        line: '[DR2] Challenger presses Luke 1:34 and Matthew 1:25.',
        ground: 'Directly presses Defender link D2.',
        layers: {
          l1: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
          l2: 'NOT LAID',
          l3: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          l4: 'The line presses D2 directly.',
        },
      },
      {
        num: 5,
        against: 'NO',
        line: '[CR3] Covenant marker does not erase Joseph.',
        ground: 'Does not undercut CK.',
        layers: {
          l1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
          l2: 'NOT LAID',
          l3: 'Luke 2:48 "behold, thy father and I have sought thee sorrowing."',
          l4: 'Does not concede CK.',
        },
      },
    ],
    statement: cleanReserveStmt,
  });
  const mockDb = {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs.map(r => ({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
      })),
  } as OrchestratorTransports['db'];

  const trClean: OrchestratorTransports = {
    db: mockDb,
    llm: {
      call: async req => ({
        text: req.stage.includes('POSTURE') ? 'I AGREE TO ALL COMMITMENTS.' : cleanCall1Json,
        ms: 5,
        usage: { input_tokens: 100, output_tokens: 80 },
      }),
    } as any,
  };
  const cpResClean = await stagePanelReserveSub(makeReserveCp(), trClean);
  assert.equal(
    cpResClean.stage_cursor,
    'PANEL_JUDGING_CALL2',
    `Unexpected Call 1 faults: ${JSON.stringify(cpResClean.panel_judgments[1]?.phase2_call1_pending_faults)}`,
  );
  assert.ok((cpResClean.bad_testimony_dashboard?.phase2_sealed_statements?.chatgpt?.length || 0) === 4);

  // Case B: Reserve sub returns missing ack line 5 -> routes to PANEL_CALL1_SENDBACK (NEVER PANEL_CURING)!
  const badCall1Json = JSON.stringify({
    dashboard_acknowledgment: [
      { num: 2, against: 'NO', reason: 'Does not undercut D1.' },
      { num: 3, against: 'YES', reason: 'Weakens D2 directly.' },
    ],
    statement: makeCleanStatement(),
  });
  const trBad: OrchestratorTransports = {
    db: mockDb,
    llm: {
      call: async req => ({
        text: req.stage.includes('POSTURE') ? 'I AGREE TO ALL COMMITMENTS.' : badCall1Json,
        ms: 5,
        usage: { input_tokens: 100, output_tokens: 80 },
      }),
    } as any,
  };
  const cpResBad = await stagePanelReserveSub(makeReserveCp(), trBad);
  assert.equal(cpResBad.stage_cursor, 'PANEL_CALL1_SENDBACK');
  assert.ok((cpResBad.panel_judgments[1]?.phase2_call1_pending_faults?.length || 0) > 0);

  // M-3: Call 2 Pass 1 rejects missing statement_answers when statementHeldAgainstGradesEnabled=true!
  const cpCall2 = makeReserveCp();
  cpCall2.panel_judgments = [
    {
      seat: 'sol',
      role: 'panel',
      removed: false,
      verdict_tag: 'PENDING_CALL2',
      api_model: 'gpt-6.2-sol',
      fam: 'openai',
      raw_text: cleanCall1Json,
      conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }, { role: 'assistant', content: cleanCall1Json }],
    } as any,
  ];
  cpCall2.bad_testimony_dashboard!.phase2_sealed_statements = {
    sol: makeCleanStatement(),
  };
  cpCall2.bad_testimony_dashboard!.phase2_judge_acknowledgments = {
    sol: [
      { num: 2, against: 'NO', reason: 'Does not undercut D1.' },
      { num: 3, against: 'YES', reason: 'Weakens D2 directly.' },
      { num: 5, against: 'NO', reason: 'Does not undercut CK.' },
    ],
  };
  cpCall2.stage_cursor = 'PANEL_JUDGING_CALL2';
  const ledgerMissingStmtAns = makeCleanLedger();
  delete ledgerMissingStmtAns.statement_answers;
  const trCall2Missing: OrchestratorTransports = {
    db: mockDb,
    llm: {
      call: async () => ({ text: JSON.stringify(ledgerMissingStmtAns), ms: 5, usage: { input_tokens: 100, output_tokens: 80 } }),
    } as any,
  };
  const cpAfterC2 = await stagePanelJudgingCall2(cpCall2, trCall2Missing);
  assert.equal(cpAfterC2.stage_cursor, 'PANEL_CURING');
  assert.ok(
    (cpAfterC2.panel_judgments[0]?.step2_pending_defects || []).some(d =>
      d.item_id.includes('STRONGEST') || d.item_id.includes('WEAKEST'),
    ),
  );
});

// ============================================================================
// TEST 10: B-2a/B-2b (D1 + D4 judge page rendering & facts_marked_not_stated persistence) + B-3 & M-5 (Ack KJV & round verify)
// ============================================================================
test('Slice (b) Test 10: B-2a/B-2b D1+D4 page printing & persistence, B-3 KJV+engine_faults, M-5 round tag check', async () => {
  // B-2a: Judge page prints D1 BAD TESTIMONY (excl. ALL DISPUTED -- both ENTRY_MISMATCH & ANSWER_DISPUTED per Draft 11 D2 / DEFECT-SLICE-D-3) + D4 FACTS MARKED NOT STATED
  const dash = makeSampleDashboard({
    phase2_ledger: [
      {
        num: 1,
        side: 'DEFENDER',
        round: 'CR2',
        class: 'CLASS 1',
        quote: 'Defender bad testimony line one.',
        link_id: 'D1',
        count: 1,
        status: 'OPEN',
        readers: ['GLM', 'LUNA'],
      },
      {
        num: 2,
        side: 'DEFENDER',
        round: 'CR3',
        class: 'CLASS 3',
        quote: 'Hidden entry mismatch line.',
        link_id: 'D2',
        count: 0,
        status: 'DISPUTED',
        dispute_kind: 'ENTRY_MISMATCH',
        readers: ['GLM'],
      },
      {
        num: 3,
        side: 'CHALLENGER',
        round: 'DR2',
        class: 'CLASS 2',
        quote: 'Challenger answer disputed line.',
        link_id: 'C1',
        count: 0,
        status: 'DISPUTED',
        dispute_kind: 'ANSWER_DISPUTED',
        readers: ['GLM', 'LUNA'],
      },
    ],
    facts_marked_not_stated: [
      'DEFENDER: No row states Mary was of Judah.',
      'DEFENDER: Defender bad testimony line one.', // already in BAD TESTIMONY -> deduped out of D4!
      'CHALLENGER: No row states Luke 3 is Mary.',
    ],
  });
  const block = formatDashboardPartABlock(dash);
  assert.ok(block.includes('BAD TESTIMONY'));
  assert.ok(block.includes('6. [CR2] "Defender bad testimony line one."'));
  assert.ok(!block.includes('Hidden entry mismatch line.'));
  assert.ok(block.includes('FACTS MARKED NOT STATED.'));
  assert.ok(block.includes('7. No row states Mary was of Judah.'));
  assert.ok(!block.includes('7. Defender bad testimony line one.'));
  assert.ok(!block.includes('Challenger answer disputed line.'));
  assert.ok(!block.includes('counts nothing (DISPUTED)'));
  assert.ok(block.includes('8. No row states Luke 3 is Mary.'));

  const pageItems = collectPageNumberedItems(dash);
  assert.ok(pageItems.all_items.some(i => i.num === 6 && i.kind === 'BAD_TESTIMONY'));
  assert.equal(pageItems.bt_page_num_by_ledger_num?.get(1), 6);
  assert.ok(pageItems.all_items.some(i => i.num === 7 && i.kind === 'NOT_STATED'));
  assert.equal(pageItems.bt_page_num_by_ledger_num?.get(3), undefined);
  assert.ok(pageItems.all_items.some(i => i.num === 8 && i.kind === 'NOT_STATED'));

  // 0-byte diff when Phase II switches are OFF!
  const dashOff = makeSampleDashboard({
    config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true }),
    phase2_ledger: dash.phase2_ledger,
    facts_marked_not_stated: dash.facts_marked_not_stated,
  });
  const blockOff = formatDashboardPartABlock(dashOff);
  assert.ok(!blockOff.includes('BAD TESTIMONY'));
  assert.ok(!blockOff.includes('FACTS MARKED NOT STATED.'));

  // B-2b: stagePhase2ReadingsStep2 persists facts_marked_not_stated onto BadTestimonyDashboardState after clearing phase2_pending_step!
  const cpDash = createInitialCheckpoint({
    run_token: 'ODV1-phase89-b2b',
    topic: 'T',
    debate_type: 'DEFENDS',
    bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true },
  });
  cpDash.rounds = { ...SAMPLE_ROUNDS };
  cpDash.canonical_checklist = SAMPLE_CHECKLIST;
  cpDash.bad_testimony_dashboard = {
    ...makeSampleDashboard({
      config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, readingsEnabled: true }),
    }),
    keystone_grants_entries: [], // skip P4 so P2 finishes directly into finalizeStep2
    phase2_pending_step: {
      after_round: 4,
      p1_admin_validation: { kept: [], rejected: [], diagnostics: [] },
      p1_backup_validation: { kept: [], rejected: [], diagnostics: [] },
      missed_class1_candidates: [],
      pre_reading_ledger: [],
      step2_sub_phase: 'P2',
      facts_marked_not_stated: ['DEFENDER: Persisted not-stated fact after R4.'],
    },
  };
  const cpDashDone = await stagePhase2ReadingsStep2(
    cpDash,
    { llm: { call: async () => ({ text: '{"flags":[]}', ms: 1 }) } as any },
    4,
  );
  assert.equal(cpDashDone.bad_testimony_dashboard?.phase2_pending_step, null);
  assert.deepEqual(cpDashDone.bad_testimony_dashboard?.facts_marked_not_stated, [
    'DEFENDER: Persisted not-stated fact after R4.',
  ]);

  // B-3 & M-5: validateJudgeAcknowledgment checks KJV quotes via kjvCheckFn, surfaces engine_faults, and checks [CR1..4]/[DR1..4] round existence on CHARGE/BAD TESTIMONY entries
  const ackRes = validateJudgeAcknowledgment(
    [
      { num: 2, against: 'NO', reason: 'Clean reason on grant line 2.' },
      {
        num: 3,
        against: 'NO',
        line: '[DR1] Nonexistent bogus quote never in DR1.',
        ground: 'Does not weaken D2.',
        layers: {
          l1: 'Matthew 1:20 "totally fabricated fake words not in KJV"',
          l2: 'NOT LAID',
          l3: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
          l4: 'Chain holds.',
        },
      },
      {
        num: 5,
        against: 'NO',
        line: '[CR3] Covenant marker does not erase Joseph.',
        ground: 'Does not undercut CK.',
        layers: {
          l1: 'Romans 1:3 "seed of David according to the flesh"',
          l2: 'NOT LAID',
          l3: '2 Samuel 7:12 "which shall proceed out of thy bowels"',
          l4: 'Chain holds on line 5.',
        },
      },
    ],
    makeSampleDashboard(),
    ref => {
      if (ref.includes('Matthew 1:20')) return 'MISMATCH';
      if (ref.includes('Romans 1:3')) return 'ENGINE_FAULT';
      return true;
    },
    undefined,
    SAMPLE_ROUNDS,
  );
  assert.equal(ackRes.valid, false);
  assert.ok(ackRes.defects.some(d => d.code === 'KJV_MISMATCH' && d.reason.includes('Matthew 1:20')));
  assert.ok(ackRes.defects.some(d => d.code === 'MISSING_LINE_OR_GROUND'));
  assert.ok(ackRes.engine_faults.some(f => f.includes('Romans 1:3')));
  assert.ok(!ackRes.defects.some(d => d.reason.includes('Romans 1:3')));
});

// ============================================================================
// TEST 11: B-4 (#22 STANDS multi-ref & layers.l3 KJV check) + B-7a/B-7b (mergeLedger & UNREADABLE fail-closed)
// ============================================================================
test('Slice (b) Test 11: B-4 STANDS multi-ref adjacency + layers.l3 KJV, B-7a mergeLedger, B-7b UNREADABLE fail-closed', () => {
  // B-4: Multi-ref STANDS link checks each ref against its OWN adjacent quote AND checks layers.l3!
  const ledgerB4 = makeCleanLedger();
  ledgerB4.links[0].layers = {
    l1: 'Romans 1:3 "seed of David according to the flesh" and 2 Samuel 7:12 "out of thy bowels"',
    l2: 'NOT LAID',
    l3: 'Acts 2:30 "invented bogus words not in Acts"',
    l4: 'Chain holds.',
  };
  const checkedRefs: Array<{ ref: string; quote: string }> = [];
  const vB4 = validateJudgeLedger(
    ledgerB4,
    SAMPLE_ROUNDS,
    (ref, quote) => {
      checkedRefs.push({ ref, quote });
      if (ref === 'Romans 1:3') return quote.includes('seed of David') ? true : 'MISMATCH';
      if (ref === '2 Samuel 7:12') return quote.includes('out of thy bowels') ? true : 'MISMATCH';
      if (ref === 'Acts 2:30') return 'MISMATCH';
      return true;
    },
    SAMPLE_CHECKLIST,
    { checkStandsKjv: true },
  );
  assert.ok(checkedRefs.some(c => c.ref === 'Romans 1:3' && c.quote.includes('seed of David')));
  assert.ok(checkedRefs.some(c => c.ref === '2 Samuel 7:12' && c.quote.includes('out of thy bowels')));
  assert.ok(!vB4.defects.some(d => d.reason.includes('2 Samuel 7:12')));
  assert.ok(vB4.defects.some(d => d.code === 'KJV_MISMATCH' && d.reason.includes('Acts 2:30')));

  // B-7a: mergeLedgerPreservingEarlierValidGrades preserves earlier valid grades when incoming omits or returns UNREADABLE
  const prior = makeCleanLedger();
  const incoming: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'UNREADABLE' }, // earlier valid STANDS must be preserved!
      { id: 'D2', side: 'DEFENDER', status: 'CONCEDED', reason: 'Updated.' }, // valid update applied!
      // CK omitted -> earlier valid STANDS preserved!
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'UNREADABLE' },
    ],
    collisions: [
      { id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', grade: 'DEFENDER_LINK_BROKEN' },
    ],
  };
  const merged = mergeLedgerPreservingEarlierValidGrades(prior, incoming);
  assert.equal(merged.links.find(l => l.id === 'D1')?.status, 'STANDS');
  assert.equal(merged.links.find(l => l.id === 'D2')?.status, 'CONCEDED');
  assert.equal(merged.links.find(l => l.id === 'CK')?.status, 'STANDS');
  assert.equal(merged.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS');
  assert.equal(merged.collisions.find(c => c.id === 'P1')?.grade, 'DEFENDER_LINK_BROKEN');

  // B-7b: all-UNREADABLE ledger fails closed to UNDERDETERMINED (NEVER 0v0 DEFENDER WINS!) & diff skips UNREADABLE
  const allUnreadable: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'UNREADABLE', is_keystone: true },
      { id: 'CK', side: 'CHALLENGER', status: 'UNREADABLE', is_keystone: true },
    ],
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'UNREADABLE' }],
    collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', grade: 'UNREADABLE' }],
  };
  assert.equal(deriveSeatOutcome(allUnreadable).result_word, 'UNDERDETERMINED');
  const refTable: EnforcerReferenceTable = {
    links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED' }],
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MISSES' }],
    collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', grade: 'DEFENDER_LINK_BROKEN' }],
  };
  const diffs = diffLedgerAgainstReference(allUnreadable, refTable);
  assert.equal(diffs.length, 0);
});

// ============================================================================
// TEST 12: B-5a/B-5b/B-5c (P6 keying, strict judge_words, dedup vs code, 1-judge-per-step checkpointing)
// ============================================================================
test('Slice (b) Test 12: B-5a/b/c P6 (side,point) keying, judge_words guard, code dedup, 1-judge-per-step checkpoint', async (t) => {
  const commitText = getPhase2CommitmentsText(true, true, true);
  const judgeText = 'Defender STRONGEST quote stays intact in CR1. Challenger STRONGEST quote stays intact in DR1.';
  const validSentence = PHASE2_S6_COMMITMENT4_ADD;

  // B-5a: DEFENDER:WEAKEST vs CHALLENGER:WEAKEST must NOT collapse into one match!
  const glmReply = parseP6AuditReply({
    items: [{ side: 'DEFENDER', point: 'WEAKEST', named: 'YES' }],
    unequal: 'NO',
    outside: 'NO',
    taken_as_given: 'NO',
    violations: [
      {
        kind: 'named',
        id: 'D1',
        commitment: 4,
        sentence: validSentence,
        judge_words: 'Defender STRONGEST quote stays intact in CR1',
        why: 'Misread defender weakest point.',
      },
    ],
  });
  const lunaDifferentSide = parseP6AuditReply({
    items: [{ side: 'CHALLENGER', point: 'WEAKEST', named: 'YES' }],
    unequal: 'NO',
    outside: 'NO',
    taken_as_given: 'NO',
    violations: [
      {
        kind: 'named',
        id: 'C1',
        commitment: 4,
        sentence: validSentence,
        judge_words: 'Challenger STRONGEST quote stays intact in DR1',
        why: 'Misread challenger weakest point.',
      },
    ],
  });
  assert.equal(
    matchDualP6Violations({
      seat: 'sol',
      glm: glmReply,
      luna: lunaDifferentSide,
      commitmentsText: commitText,
      judgeReplyText: judgeText,
    }).length,
    0,
  );

  // B-5b: Blank or unquoted judge_words MUST be rejected!
  const blankWordsReply = parseP6AuditReply({
    items: [],
    unequal: 'NO',
    outside: 'YES',
    taken_as_given: 'NO',
    violations: [
      {
        kind: 'outside',
        id: 'D1',
        commitment: 4,
        sentence: validSentence,
        judge_words: '',
        why: 'Should be rejected for blank judge_words.',
      },
    ],
  });
  assert.equal(
    matchDualP6Violations({
      seat: 'sol',
      glm: blankWordsReply,
      luna: blankWordsReply,
      commitmentsText: commitText,
      judgeReplyText: judgeText,
    }).length,
    0,
  );

  // B-5c: dedupP6AgainstCodeViolations drops P6 items already caught by deterministic code checks
  const codeViols: Phase2ViolationStatement[] = [
    {
      num: 1,
      seat: 'sol',
      source: 'CODE',
      kind: 'statement_fault_grade_mismatch',
      commitment: 4,
      commitment_sentence: validSentence,
      own_words: 'Defender STRONGEST quote stays intact in CR1',
      what_it_did: 'grade vs statement mismatch',
      why_breaks_rule: 'Grade contradicts statement.',
      layers: null,
      item_id: 'D1',
      judge_action: 'DID NOT ANSWER',
    },
  ];
  const p6Matches = matchDualP6Violations({
    seat: 'sol',
    glm: glmReply,
    luna: glmReply,
    commitmentsText: commitText,
    judgeReplyText: judgeText,
  });
  assert.equal(p6Matches.length, 1);
  assert.equal(dedupP6AgainstCodeViolations(p6Matches, codeViols).length, 0);

  // B-5c: stagePanelP6Audit audits 1 judge per step (yielding PANEL_P6_AUDIT until all judges done) & preserves Call 1 violations!
  const cpP6 = createInitialCheckpoint({
    run_token: 'ODV1-phase89-p6',
    topic: 'T',
    debate_type: 'DEFENDS',
    bad_testimony_dashboard: { enabled: true, partAEnabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true },
  });
  cpP6.rounds = { ...SAMPLE_ROUNDS };
  cpP6.canonical_checklist = SAMPLE_CHECKLIST;
  const call1PersistedViols: Phase2ViolationStatement[] = [
    {
      num: 1,
      seat: 'sol',
      source: 'CODE',
      kind: 'call1_stmt_missing_l1',
      commitment: 9,
      commitment_sentence: validSentence,
      own_words: 'DEFENDER:WEAKEST missing L1',
      what_it_did: 'left statement L1 blank after send-back',
      why_breaks_rule: 'Call 1 statement violation.',
      layers: null,
      item_id: 'DEFENDER:WEAKEST',
      judge_action: 'ANSWERED',
      judge_answer_words: 'Kept my statement.',
    },
  ];
  cpP6.bad_testimony_dashboard = makeSampleDashboard({
    phase2_judge_violations: { sol: call1PersistedViols },
  });
  cpP6.panel_judgments = [
    { seat: 'sol', removed: false, api_model: 'gpt-6.2-sol', fam: 'openai', raw_text: judgeText, verdict_ledger: makeCleanLedger() } as any,
    { seat: 'spark', removed: false, api_model: 'meta-muse', fam: 'openrouter', raw_text: judgeText, verdict_ledger: makeCleanLedger() } as any,
  ];
  cpP6.stage_cursor = 'PANEL_P6_AUDIT';
  let llmCalls = 0;
  const trP6: OrchestratorTransports = {
    llm: {
      call: async () => {
        llmCalls++;
        return { text: '{"items":[{"side":"DEFENDER","point":"WEAKEST","named":"YES"}],"unequal":"NO","outside":"NO","taken_as_given":"NO","violations":[]}', ms: 1 };
      },
    } as any,
  };
  // One judge in a step is the way without AUDITS_SIDE_BY_SIDE_ENABLED; with it, phase200 holds.
  const sideBySide = process.env.AUDITS_SIDE_BY_SIDE_ENABLED;
  process.env.AUDITS_SIDE_BY_SIDE_ENABLED = 'false';
  t.after(() => { if (sideBySide === undefined) delete process.env.AUDITS_SIDE_BY_SIDE_ENABLED; else process.env.AUDITS_SIDE_BY_SIDE_ENABLED = sideBySide; });
  const step1 = await stagePanelP6Audit(cpP6, trP6);
  assert.equal(llmCalls, 2); // ONLY 1 judge (sol: GLM + Luna) audited in step 1!
  assert.equal(step1.stage_cursor, 'PANEL_P6_AUDIT');
  assert.deepEqual(step1.bad_testimony_dashboard?.phase2_p6_audited_seats, ['sol']);
  assert.equal(step1.bad_testimony_dashboard?.phase2_judge_violations?.sol?.length, 1); // Call 1 violation preserved!

  const step2 = await stagePanelP6Audit(step1, trP6);
  assert.equal(llmCalls, 4); // 2nd judge (spark: GLM + Luna) audited in step 2!
  // DEFECT-SLICE-B-3: settled Call 1 violation is preserved for S7 without re-routing to Call 2 V2 when 0 new Call 2 violations exist!
  assert.equal(step2.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.deepEqual(step2.bad_testimony_dashboard?.phase2_p6_audited_seats, ['sol', 'spark']);
  assert.equal(step2.bad_testimony_dashboard?.phase2_judge_violations?.sol?.length, 1);
  assert.equal(step2.bad_testimony_dashboard?.phase2_judge_violations?.sol?.[0]?.call1_settled, true);
});

// ============================================================================
// TEST 13: B-6a/B-6c (V2 answer_checks/collisions & !anyGradeChanged guard & retry prompt opts) + B-8a/B-8b/B-8c (Oversight)
// ============================================================================
test('Slice (b) Test 13: B-6a/c V2 full ledger updates + no-op guard, B-8a/b/c Oversight concede_answers + UPHELD + V5 retry', async () => {
  // B-6c: buildVerdictLedgerRetryUserPrompt emits concede_answers / statement_answers / N5 when requested
  const retryPrompt = buildVerdictLedgerRetryUserPrompt(
    [{ item_id: 'D1', code: 'INVALID_ENUM', reason: 'bad' }],
    true,
    { includeConcedeAnswers: true, includeStatementAnswers: true, n5Active: true },
  );
  assert.ok(retryPrompt.includes('"concede_answers"'));
  assert.ok(retryPrompt.includes('"statement_answers"'));
  assert.ok(retryPrompt.includes(PHASE2_N5_INSPECTION_ADDITION));

  // B-6a: parseJudgeViolationAnswersJson parses answer_checks and collisions too
  const parsedV2 = parseJudgeViolationAnswersJson(
    JSON.stringify({
      violation_answers: [{ num: 1, action: 'CORRECTED IT', words: 'Fixed V1 and P1.' }],
      links: [],
      answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MISSES', quoted_answer: 'q' }],
      collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', grade: 'DEFENDER_LINK_BROKEN' }],
    }),
  );
  assert.equal(parsedV2?.answer_checks?.length, 1);
  assert.equal(parsedV2?.collisions?.length, 1);

  // B-6a: stagePanelV2ViolationReply rejects fake 'CORRECTED IT' when no grade actually changed!
  const makeV2Cp = () => {
    const cp = createInitialCheckpoint({
      run_token: 'ODV1-phase89-v2',
      topic: 'T',
      debate_type: 'DEFENDS',
      bad_testimony_dashboard: { enabled: true, partAEnabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true },
    });
    cp.rounds = { ...SAMPLE_ROUNDS };
    cp.canonical_checklist = SAMPLE_CHECKLIST;
    cp.bad_testimony_dashboard = makeSampleDashboard({
      phase2_judge_violations: {
        sol: [
          {
            num: 1,
            seat: 'sol',
            source: 'P6_READING',
            kind: 'outside',
            commitment: 2,
            commitment_sentence: 'Commitment 2 sentence.',
            own_words: 'quoted outside',
            what_it_did: 'bad grade on V1',
            why_breaks_rule: 'Violates Commitment 2.',
            layers: null,
            item_id: 'V1',
            judge_action: 'DID NOT ANSWER',
          },
          {
            num: 2,
            seat: 'sol',
            source: 'P6_READING',
            kind: 'outside',
            commitment: 2,
            commitment_sentence: 'Commitment 2 sentence.',
            own_words: 'quoted outside',
            what_it_did: 'bad grade on P1',
            why_breaks_rule: 'Violates Commitment 2.',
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
        removed: false,
        api_model: 'gpt-6.2-sol',
        fam: 'openai',
        raw_text: '{}',
        verdict_ledger: makeCleanLedger(),
        conversation_messages: [{ role: 'system', content: 'sys' }],
      } as any,
    ];
    cp.stage_cursor = 'PANEL_V2_VIOLATION_REPLY';
    return cp;
  };

  // No-op reply claims CORRECTED while echoing identical unchanged D1 -> MUST NOT become CORRECTED IT!
  const trNoOp: OrchestratorTransports = {
    llm: {
      call: async () => ({
        text: JSON.stringify({
          violation_answers: [{ num: 1, answer: 'CORRECTED', words: 'I claim I fixed it.' }],
          links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: makeCleanLedger().links[0].layers }],
        }),
        ms: 2,
      }),
    } as any,
  };
  const cpNoOp = await stagePanelV2ViolationReply(makeV2Cp(), trNoOp);
  assert.notEqual(cpNoOp.bad_testimony_dashboard?.phase2_judge_violations?.sol?.[0]?.judge_action, 'CORRECTED IT');

  // Real answer_checks + collision grade change in V2 -> updates BOTH V1 and P1 cleanly AND marks CORRECTED IT!
  const trRealFix: OrchestratorTransports = {
    db: {
      readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
        refs.map(r => ({
          book: r.book,
          chapter: r.chapter,
          verse: r.verse,
          text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
        })),
    } as OrchestratorTransports['db'],
    llm: {
      call: async () => ({
        text: JSON.stringify({
          violation_answers: [
            { num: 1, answer: 'CORRECTED', words: 'Updated V1 to MISSES.' },
            { num: 2, answer: 'CORRECTED', words: 'Updated P1 to DEFENDER_LINK_BROKEN.' },
          ],
          answer_checks: [
            {
              id: 'V1',
              side: 'DEFENDER',
              verse: 'Matthew 1:20',
              grade: 'MISSES',
              quoted_answer: 'Covenant marker does not erase Joseph.',
              layers: {
                l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
                l2: 'gennao G1080',
                l3: 'Luke 1:34',
                l4: 'Defender did not answer Matthew 1:20 on its own terms.',
              },
            },
          ],
          collisions: [
            {
              id: 'P1',
              def_link: 'D2',
              chal_link: 'C1',
              verse: 'Matthew 1:20',
              pressed_verse: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
              grade: 'DEFENDER_LINK_BROKEN',
              quoted_answer: 'Covenant marker does not erase Joseph.',
              why_not_fit: 'Misses Matthew 1:20.',
              layers: {
                l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
                l2: 'gennao G1080',
                l3: 'Luke 1:34',
                l4: 'Link D2 breaks.',
              },
            },
          ],
        }),
        ms: 2,
      }),
    } as any,
  };
  const cpFixed = await stagePanelV2ViolationReply(makeV2Cp(), trRealFix);
  assert.equal(cpFixed.bad_testimony_dashboard?.phase2_judge_violations?.sol?.[0]?.judge_action, 'CORRECTED IT');
  assert.equal(cpFixed.panel_judgments[0]?.verdict_ledger?.answer_checks?.find(a => a.id === 'V1')?.grade, 'MISSES');
  assert.equal(cpFixed.panel_judgments[0]?.verdict_ledger?.collisions?.find(c => c.id === 'P1')?.grade, 'DEFENDER_LINK_BROKEN');

  // Taken back to UNDERDETERMINED, the words of the break go with it (Wall 18922 C).
  const cpBack = makeV2Cp();
  cpBack.panel_judgments[0].verdict_ledger = cpFixed.panel_judgments[0].verdict_ledger;
  const { pressed_verse: _p, quoted_answer: _q, why_not_fit: _w, ...p1 } = cpFixed.panel_judgments[0].verdict_ledger!.collisions.find(c => c.id === 'P1')!;
  assert.equal(_w, 'Misses Matthew 1:20.');
  const taken = await stagePanelV2ViolationReply(cpBack, {
    ...trRealFix,
    llm: {
      call: async () => ({
        text: JSON.stringify({
          violation_answers: [{ num: 2, answer: 'CORRECTED', words: 'P1 stays open.' }],
          collisions: [{ ...p1, grade: 'UNDERDETERMINED', reason: 'Both links agree with the verse.', layers: { ...p1.layers, l4: 'Both links agree with the verse.' } }],
        }),
        ms: 2,
      }),
    } as any,
  });
  const open = taken.panel_judgments[0].verdict_ledger!.collisions.find(c => c.id === 'P1')!;
  assert.deepEqual([open.grade, open.pressed_verse, open.quoted_answer, open.why_not_fit], ['UNDERDETERMINED', undefined, undefined, undefined]);

  // B-8b: formatJudgeRecordS7 MUST NOT count unreviewed P6 reading violations (oversight_verdict undefined/null)
  const unreviewedP6: Phase2ViolationStatement[] = [
    {
      num: 1,
      seat: 'sol',
      source: 'P6_READING',
      kind: 'outside',
      commitment: 2,
      commitment_sentence: 'Commitment 2 sentence.',
      own_words: 'quoted outside',
      what_it_did: 'unreviewed',
      why_breaks_rule: 'Not yet upheld.',
      layers: null,
      judge_action: 'ANSWERED',
    },
  ];
  assert.ok(formatJudgeRecordS7('sol', unreviewedP6).includes('VIOLATIONS: 0'));
  unreviewedP6[0].oversight_verdict = 'UPHELD';
  assert.ok(formatJudgeRecordS7('sol', unreviewedP6).includes('VIOLATIONS: 1'));

  // B-8a: buildFinalOversightMessages prints judgeConcedeAnswersBySeat
  const ovWithConcede = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [], null, {
    noticeEnabled: true,
    concedeByCountEnabled: true,
    judgeConcedeAnswersBySeat: {
      sol: [{ id: 'D2', answer: 'OVERRIDE', lines: ['[CR2] line'], layers: { l1: '2 Sam 7:12', l2: 'NOT LAID', l3: 'Rom 1:3', l4: 'Overridden.' } }],
    },
  });
  assert.ok(ovWithConcede[1].content.includes("JUDGES' CONCEDE ANSWERS"));
  assert.ok(ovWithConcede[1].content.includes('"id": "D2"'));
  assert.ok(ovWithConcede[1].content.includes('"answer": "OVERRIDE"'));
});

// ============================================================================
// TEST 14: B-9b (renderLedgerMarkdown phase2Extras) + M-2 (layers.l4 taken-back quote) + M-4 (one_fault_two_measures & #16 reason)
// ============================================================================
test('Slice (b) Test 14: B-9b renderLedgerMarkdown phase2Extras, M-2 layers.l4 taken-back quote, M-4 quote verification & #16 reason', () => {
  // M-2: extractTakenBackQuoteFromStatementAnswer works on BOTH taken_back_quote AND Draft 11 S4 layers.l4!
  const qFromL4 = extractTakenBackQuoteFromStatementAnswer(
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      answer: 'NO',
      layers: {
        l1: 'Matthew 1:20',
        l2: 'NOT LAID',
        l3: 'Luke 1:35',
        l4: 'Missed quote in [CR2]: "Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3."',
      },
    },
    SAMPLE_ROUNDS,
  );
  assert.ok(qFromL4 && qFromL4.includes('Defender presses Matthew 1:20'));

  // M-4: #16 uses cd.reason (not V1_FIXED_NO_ANSWER "The judge gave no answer.")
  const dash = makeSampleDashboard({
    phase2_ledger: [
      {
        num: 1,
        side: 'DEFENDER',
        round: 'CR2',
        class: 'CLASS 1',
        quote: 'Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3.',
        link_id: 'D2',
        count: 3,
        status: 'OPEN',
        readers: ['GLM', 'LUNA'],
      },
    ],
    phase2_entered_conceded: [{ id: 'D2', side: 'DEFENDER', source: 'COUNT', line_nums: [1] }],
  });
  const ledgerM4 = makeCleanLedger();
  ledgerM4.concede_answers = [
    {
      id: 'D2',
      answer: 'OVERRIDE',
      lines: ['[CR2] Defender presses Matthew 1:20'],
      layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'No fault.' },
    },
  ];
  const conflictCheck = validateConcedeAnswersVsAcknowledgment(
    ledgerM4.concede_answers,
    [{ num: 6, against: 'YES', reason: 'Weakens D2.' }],
    dash.phase2_entered_conceded || [],
    dash.phase2_ledger,
    dash,
    'judge',
  );
  const violsM4 = checkJudgeCodeViolations({
    seat: 'sol',
    ledger: ledgerM4,
    sealedStatement: makeCleanStatement(),
    enteredConcededLinks: dash.phase2_entered_conceded || [],
    concedeConflictDefects: conflictCheck.defects,
    rounds: SAMPLE_ROUNDS,
  });
  const c16 = violsM4.find(v => v.kind === 'override_conflicts_with_ack_yes');
  assert.ok(c16);
  assert.ok(!c16!.why_breaks_rule.includes('The judge gave no answer.'));
  assert.ok(c16!.why_breaks_rule.includes('conflicts with YES in THE ACKNOWLEDGMENT'));

  // B-9b: renderLedgerMarkdown appends Phase II acknowledgment, judge record S7, and oversight answers when provided
  const cleanL = makeCleanLedger();
  const md = renderLedgerMarkdown('sol', cleanL, deriveSeatOutcome(cleanL), {
    acknowledgmentBlock: 'DASHBOARD ACKNOWLEDGMENT\n- 2: NO',
    judgeRecordBlock: 'JUDGE RECORD\nVIOLATIONS: 0',
    oversightAnswers: [{ id: 'D1', action: 'ANSWERED', words: 'Stood on Romans 1:3.' }],
  });
  assert.ok(md.includes('DASHBOARD ACKNOWLEDGMENT'));
  assert.ok(md.includes('JUDGE RECORD'));
  assert.ok(md.includes('OVERSIGHT ANSWERS'));
  assert.ok(md.includes('Stood on Romans 1:3.'));
});

// ============================================================================
// TEST 15: DEFECT-SLICE-B-1 (Step-2 retry validates statement_answers AND preserves Call 1 / Phase II metadata)
// ============================================================================
test('Slice (b) Test 15: DEFECT-SLICE-B-1 Step-2 retry enforces M-3 statement_answers and preserves Call 1 metadata & statement', async () => {
  const makeStep2Cp = (statementEnabled: boolean): DebateCheckpoint => {
    const cp = createInitialCheckpoint({
      run_token: 'ODV1-phase89-defect-b1',
      topic: 'Davidic seed',
      debate_type: 'DEFENDS',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        statementEnabled,
        acknowledgmentEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        violationStatementsEnabled: true,
      },
    });
    cp.rounds = { ...SAMPLE_ROUNDS };
    cp.canonical_checklist = SAMPLE_CHECKLIST;
    cp.seats = {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
      challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
      judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.2-sol' }],
      reserve: null,
      alternates: [],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
      synthesis: { seat: 'syn', fam: 'openai', api_model: 'gpt-6.2-sol' },
      single_judge: null,
    };
    const sealedStmt = makeCleanStatement();
    const ackItems = [
      { num: 2, against: 'NO' as const, reason: 'Does not undercut D1.' },
      { num: 3, against: 'YES' as const, reason: 'Weakens D2.' },
    ];
    const priorViols: Phase2ViolationStatement[] = [
      {
        num: 1,
        seat: 'sol',
        source: 'CODE',
        kind: 'call1_stmt_missing',
        commitment: 9,
        commitment_sentence: 'Commitment 9.',
        own_words: 'slot',
        what_it_did: 'faulty',
        why_breaks_rule: 'faulty',
        layers: null,
        call1_settled: true,
        judge_action: 'ANSWERED',
        judge_answer_words: 'Explained in Call 1.',
      },
    ];
    cp.bad_testimony_dashboard = {
      ...makeSampleDashboard({
        config: resolveBadTestimonyDashboardConfig(cp.request.bad_testimony_dashboard),
      }),
      phase2_sealed_statements: { sol: sealedStmt },
      phase2_judge_acknowledgments: { sol: ackItems },
      phase2_judge_ack_missing: { sol: [5] },
      phase2_judge_violations: { sol: priorViols },
    };
    const pass1MissingStmtAns = makeCleanLedger();
    delete pass1MissingStmtAns.statement_answers;
    cp.panel_judgments = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.2-sol',
        role: 'panel',
        raw_text: JSON.stringify(pass1MissingStmtAns),
        verdict_tag: 'PENDING_STEP2',
        framework_verdict: 'PENDING_STEP2',
        defense_standing: 'PENDING_STEP2',
        challenge_standing: 'PENDING_STEP2',
        conceded_links: 0,
        challenger_conceded_links: 0,
        finish_reason: 'stop',
        drv_items: [],
        drv_uncured: 1,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: pass1MissingStmtAns,
        derived_outcome: null,
        step2_pending_defects: [
          {
            item_id: 'DEFENDER_STRONGEST',
            code: 'MISSING_FOUR_PARTS',
            reason: '[STATEMENT_ANSWER:MISSING] Missing statement_answers entry for DEFENDER STRONGEST.',
          },
        ],
        conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }],
        judge_statement: sealedStmt,
        phase2_call1_ack: ackItems,
        phase2_call1_ack_missing: [5],
        phase2_call1_sendback_pass: 2,
        phase2_violations: priorViols,
      },
    ];
    cp.stage_cursor = 'PANEL_CURING';
    return cp;
  };

  const mockDb = {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs.map(r => ({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
      })),
  } as any;

  // (a) Retry that STILL omits statement_answers MUST fail validation and record unresolved defects (NOT PASS!)
  const retryStillMissing = makeCleanLedger();
  delete retryStillMissing.statement_answers;
  const cpStillMissing = await stagePanelCuring(makeStep2Cp(false), {
    db: mockDb,
    llm: { call: async () => ({ text: JSON.stringify(retryStillMissing), ms: 5 }) } as any,
  });
  const jFail = cpStillMissing.panel_judgments[0];
  assert.ok(
    (jFail.phase2_unresolved_step2_defects || []).some(
      d => d.phase2_part === 'S4' && d.reason.includes('THE ANSWER TO MY OWN STATEMENT') && !d.reason.includes('[STATEMENT_ANSWER:'),
    ),
    'Step-2 retry omitting statement_answers must fail with phase2_part S4 and clean approved wording (no bracket tags)',
  );
  assert.equal(jFail.phase2_call1_ack?.length, 2, 'V3 preserved sheet must retain phase2_call1_ack');
  assert.deepEqual(jFail.phase2_call1_ack_missing, [5]);
  assert.equal(jFail.phase2_violations?.length, 1);

  // (b) Clean retry WITH statement_answers while statementEnabled=false & statementHeldAgainstGradesEnabled=true
  // MUST pass AND preserve judge_statement + Call 1 ack/missing/sendback_pass/violations!
  const retryClean = makeCleanLedger();
  retryClean.statement_answers = [
    {
      side: 'DEFENDER',
      point: 'STRONGEST',
      id: 'D1',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D1 stands cleanly.' },
    },
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      id: 'D2',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: 'Luke 2:48', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D2 stands cleanly.' },
    },
    {
      side: 'CHALLENGER',
      point: 'STRONGEST',
      id: 'C1',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'C1 stands cleanly.' },
    },
    {
      side: 'CHALLENGER',
      point: 'WEAKEST',
      id: 'CK',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: 'Luke 1:35', l2: 'NOT LAID', l3: 'Matthew 1:20', l4: 'CK stands cleanly.' },
    },
  ];
  const cpClean = await stagePanelCuring(makeStep2Cp(false), {
    db: mockDb,
    llm: { call: async () => ({ text: JSON.stringify(retryClean), ms: 5 }) } as any,
  });
  const jPass = cpClean.panel_judgments[0];
  assert.equal(jPass.phase2_unresolved_step2_defects, undefined);
  assert.equal(jPass.judge_statement?.length, 4, 'Must preserve sealed statement when statementHeldAgainstGradesEnabled=true');
  assert.equal(jPass.phase2_call1_ack?.length, 2, 'Clean Step-2 retry must preserve phase2_call1_ack');
  assert.deepEqual(jPass.phase2_call1_ack_missing, [5], 'Clean Step-2 retry must preserve phase2_call1_ack_missing');
  assert.equal(jPass.phase2_call1_sendback_pass, 2, 'Clean Step-2 retry must preserve phase2_call1_sendback_pass');
  assert.equal(jPass.phase2_violations?.length, 1, 'Clean Step-2 retry must preserve phase2_violations');
  assert.equal(
    jPass.verdict_ledger?.dashboard_acknowledgment?.length,
    2,
    'Clean Step-2 retry must preserve verdict_ledger.dashboard_acknowledgment',
  );
});

// ============================================================================
// TEST 16: DEFECT-SLICE-B-2 (Oversight with hasPendingV5=false renders A5 + S7 + l1 taken-back quote in raw_text)
// ============================================================================
test('Slice (b) Test 16: DEFECT-SLICE-B-2 Oversight (no pending V5) renders A5, S7, and layers.l1 taken-back quote in raw_text', async () => {
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-phase89-defect-b2',
    topic: 'Davidic seed',
    debate_type: 'DEFENDS',
    bad_testimony_dashboard: {
      enabled: true,
      partAEnabled: true,
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      violationStatementsEnabled: true,
    },
  });
  cp.rounds = { ...SAMPLE_ROUNDS };
  cp.canonical_checklist = SAMPLE_CHECKLIST;
  cp.seats = {
    defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
    challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
    judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.2-sol' }],
    reserve: null,
    alternates: [],
    enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
    enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
    synthesis: { seat: 'syn', fam: 'openai', api_model: 'gpt-6.2-sol' },
    single_judge: null,
  };
  const ledgerWithL1TakenBack = makeCleanLedger();
  ledgerWithL1TakenBack.statement_answers = [
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      id: 'D2',
      grade: 'STANDS',
      answer: 'NO',
      layers: {
        l1: '[CR2] "Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3."',
        l2: 'NOT LAID',
        l3: 'Luke 2:48',
        l4: 'Took back weakest point after reading CR2.',
      },
    },
  ];
  cp.bad_testimony_dashboard = {
    ...makeSampleDashboard({
      config: resolveBadTestimonyDashboardConfig(cp.request.bad_testimony_dashboard),
    }),
    phase2_judge_acknowledgments: {
      sol: [
        { num: 2, against: 'NO', reason: 'Does not undercut D1.' },
        { num: 3, against: 'YES', reason: 'Weakens D2.' },
      ],
    },
    phase2_judge_ack_missing: { sol: [] },
    phase2_judge_violations: { sol: [] },
  };
  const derived0 = deriveSeatOutcome(ledgerWithL1TakenBack);
  cp.panel_judgments = [
    {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.2-sol',
      role: 'panel',
      raw_text: renderLedgerMarkdown('sol', ledgerWithL1TakenBack, derived0),
      verdict_tag: derived0.verdict_tag,
      framework_verdict: derived0.verdict_tag,
      defense_standing: derived0.defense_standing,
      challenge_standing: derived0.challenge_standing,
      conceded_links: derived0.conceded_links,
      challenger_conceded_links: derived0.challenger_conceded_links,
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: ledgerWithL1TakenBack,
      derived_outcome: derived0,
      conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }],
      phase2_violations: [],
    },
  ];
  cp.enforcer_state = {
    ...(cp.enforcer_state || ({} as any)),
    wave_bj_reference_table: {
      links: [{ id: 'D1', status: 'STANDS' }, { id: 'D2', status: 'STANDS' }, { id: 'C1', status: 'STANDS' }],
      answer_checks: [{ id: 'V1', grade: 'MEETS' }],
      collisions: [{ id: 'P1', grade: 'NO_COLLISION' }],
    },
    wave_bj_reconsiderations: {},
  } as any;
  cp.central_enforcer_ref = { items: [] } as any;
  cp.wave_bj_phase = 'RECON_DONE';
  cp.stage_cursor = 'SENDBACK_REREAD_GATE';

  const cpAfterOv = await stageSendbackRereadGate(cp, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: { call: async () => ({ text: '{"findings":[],"violation_reviews":[],"ack_disagreement_reviews":[]}', ms: 5 }) } as any,
  });
  assert.equal(cpAfterOv.stage_cursor, 'SCORE_PANEL');
  const raw = cpAfterOv.panel_judgments[0]?.raw_text || '';
  assert.ok(raw.includes('THE ACKNOWLEDGMENT'), 'raw_text must include A5 THE ACKNOWLEDGMENT when hasPendingV5=false');
  assert.ok(raw.includes("THE JUDGE'S RECORD"), "raw_text must include S7 THE JUDGE'S RECORD when hasPendingV5=false");
  assert.ok(
    raw.includes('Defender presses Matthew 1:20 with 2 Samuel 7:12 and Romans 1:3.'),
    'S7 record must include taken-back quote extracted from layers.l1',
  );
});

// ============================================================================
// TEST 17: DEFECT-SLICE-B-3 (Call 1 Pass 2 violations preserved intact across P6 & never re-sent in Call 2 V2)
// ============================================================================
test('Slice (b) Test 17: DEFECT-SLICE-B-3 Call 1 Pass 2 violations preserved in P6 and never re-sent in Call 2 V2', async () => {
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-phase89-defect-b3',
    topic: 'Davidic seed',
    debate_type: 'DEFENDS',
    bad_testimony_dashboard: {
      enabled: true,
      partAEnabled: true,
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: false,
      violationStatementsEnabled: true,
    },
  });
  cp.rounds = { ...SAMPLE_ROUNDS };
  cp.canonical_checklist = SAMPLE_CHECKLIST;
  cp.seats = {
    defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
    challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
    judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.2-sol' }],
    reserve: null,
    alternates: [],
    enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
    enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
    synthesis: { seat: 'syn', fam: 'openai', api_model: 'gpt-6.2-sol' },
    single_judge: null,
  };
  cp.bad_testimony_dashboard = makeSampleDashboard({
    config: resolveBadTestimonyDashboardConfig(cp.request.bad_testimony_dashboard),
  });
  cp.panel_judgments = [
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
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 1,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: null,
      derived_outcome: null,
      conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }],
      judge_statement: makeCleanStatement(),
      phase2_call1_ack: [
        { num: 2, against: 'NO', reason: 'Grant does not weaken the keystone line.' },
        {
          num: 5,
          against: 'YES',
          line: '[CR3] "Covenant marker does not erase Joseph."',
          ground: 'NONE STATED',
          layers: {
            l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
            l2: 'ek G1537 origin marker.',
            l3: 'Luke 2:48',
            l4: 'Charge directly weakens challenger link C1.',
          },
        },
      ],
      phase2_call1_ack_missing: [3],
      phase2_call1_sendback_pass: 1,
      phase2_call1_pending_faults: ['Line 3: Missing acknowledgment for required Dashboard line 3.'],
      statement_defects: [{ slot: 'DEFENDER_WEAKEST', code: 'MISSING_QUOTE', reason: 'Missing quote in Call 1.' }],
    },
  ];
  cp.phase2_call1_pass = 2;
  cp.stage_cursor = 'PANEL_CALL1_SENDBACK';

  // Call 1 Pass 2: judge answers BOTH #1 (unanswered_ack_line LINE_3) and #2 (call1_stmt_missing_quote)
  const cpAfterC1P2 = await stagePanelCall1SendBack(cp, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: {
      call: async () => ({
        text: JSON.stringify({
          dashboard_acknowledgment: [
            { num: 2, against: 'NO', reason: 'Grant does not weaken the keystone line.' },
            {
              num: 5,
              against: 'YES',
              line: '[CR3] "Covenant marker does not erase Joseph."',
              ground: 'NONE STATED',
              layers: {
                l1: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
                l2: 'ek G1537 origin marker.',
                l3: 'Luke 2:48',
                l4: 'Charge directly weakens challenger link C1.',
              },
            },
          ],
          statement: makeCleanStatement(),
          violation_answers: [
            { num: 1, answer: 'ANSWERED', words: 'Line 3 already covered under my D2 note.' },
            { num: 2, answer: 'ANSWERED', words: 'Weakest point quote stands as paraphrased.' },
          ],
        }),
        ms: 5,
      }),
    } as any,
  });
  const c1Viols = cpAfterC1P2.panel_judgments[0]?.phase2_violations || [];
  assert.equal(c1Viols.length, 2);
  assert.ok(c1Viols.every(v => v.call1_settled === true));
  assert.equal(c1Viols[0].kind, 'unanswered_ack_line');
  assert.equal(c1Viols[0].judge_action, 'ANSWERED');
  assert.equal(c1Viols[0].judge_answer_words, 'Line 3 already covered under my D2 note.');

  // Now simulate clean Call 2 ledger -> run stagePanelP6Audit!
  const cleanLedger = makeCleanLedger();
  const cpReadyP6: DebateCheckpoint = {
    ...cpAfterC1P2,
    panel_judgments: [
      {
        ...cpAfterC1P2.panel_judgments[0],
        verdict_tag: 'HELD',
        verdict_ledger: cleanLedger,
      },
    ],
    stage_cursor: 'PANEL_P6_AUDIT',
  };
  const cpAfterP6Clean = await stagePanelP6Audit(cpReadyP6, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: { call: async () => ({ text: '{"violations":[]}', ms: 1 }) } as any,
  });
  // Must keep BOTH Call 1 violations intact (including unanswered_ack_line + judge_answer_words)
  // AND MUST NOT route to PANEL_V2_VIOLATION_REPLY when 0 new Call 2 violations exist!
  assert.equal(cpAfterP6Clean.stage_cursor, 'JUDGE_CONTRADICTION');
  const p6Viols = cpAfterP6Clean.panel_judgments[0]?.phase2_violations || [];
  assert.equal(p6Viols.length, 2, 'Must NOT duplicate unanswered_ack_line or drop Call 1 Pass 2 violations');
  assert.equal(p6Viols[0].kind, 'unanswered_ack_line');
  assert.equal(p6Viols[0].judge_action, 'ANSWERED');
  assert.equal(p6Viols[0].judge_answer_words, 'Line 3 already covered under my D2 note.');

  // Now add 1 NEW Call 2 violation and verify stagePanelV2ViolationReply sends ONLY the new Call 2 violation
  // and leaves settled Call 1 violations untouched!
  const cpWithNewC2Viol: DebateCheckpoint = {
    ...cpAfterP6Clean,
    panel_judgments: [
      {
        ...cpAfterP6Clean.panel_judgments[0],
        phase2_unresolved_step2_defects: [
          { item_id: 'V1', code: 'MISSING_FOUR_PARTS', reason: 'Missing layers on V1.' },
        ],
      },
    ],
  };
  const cpP6Mixed = await stagePanelP6Audit(cpWithNewC2Viol, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: { call: async () => ({ text: '{"violations":[]}', ms: 1 }) } as any,
  });
  assert.equal(cpP6Mixed.stage_cursor, 'PANEL_V2_VIOLATION_REPLY');
  assert.equal(cpP6Mixed.panel_judgments[0]?.phase2_violations?.length, 3);

  let sentV2Prompt = '';
  const cpAfterV2 = await stagePanelV2ViolationReply(cpP6Mixed, {
    db: { readVersesByRefs: async () => [] } as any,
    llm: {
      call: async req => {
        sentV2Prompt = String(req.messages[req.messages.length - 1]?.content || '');
        return {
          text: JSON.stringify({
            violation_answers: [{ num: 3, answer: 'ANSWERED', words: 'V1 layers stood.' }],
          }),
          ms: 5,
        };
      },
    } as any,
  });
  assert.ok(sentV2Prompt.includes('VIOLATION 3: Sol 6.1'), 'Call 2 V2 must send new Call 2 violation #3');
  assert.ok(!sentV2Prompt.includes('VIOLATION 1: Sol 6.1'), 'Call 2 V2 must NEVER re-send settled Call 1 violation #1');
  assert.ok(!sentV2Prompt.includes('VIOLATION 2: Sol 6.1'), 'Call 2 V2 must NEVER re-send settled Call 1 violation #2');
  const finalViols = cpAfterV2.panel_judgments[0]?.phase2_violations || [];
  assert.equal(finalViols.length, 3);
  assert.equal(finalViols[0].judge_action, 'ANSWERED');
  assert.equal(finalViols[0].judge_answer_words, 'Line 3 already covered under my D2 note.');
  assert.equal(finalViols[2].judge_action, 'ANSWERED');
  assert.equal(finalViols[2].judge_answer_words, 'V1 layers stood.');
});

// ============================================================================
// TEST 18: DEFECT-SLICE-B-4 (Call 2 crash triggers PANEL_RESERVE_SUB & re-entry skips already-graded judges)
// ============================================================================
test('Slice (b) Test 18: DEFECT-SLICE-B-4 Call 2 failure routes to PANEL_RESERVE_SUB and Call 2 re-entry calls ONLY reserve', async () => {
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-phase89-defect-b4',
    topic: 'Davidic seed',
    debate_type: 'DEFENDS',
    bad_testimony_dashboard: {
      enabled: true,
      partAEnabled: true,
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      violationStatementsEnabled: true,
    },
  });
  cp.rounds = { ...SAMPLE_ROUNDS };
  cp.canonical_checklist = SAMPLE_CHECKLIST;
  cp.seats = {
    defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol' },
    challenger: { seat: 'chal', fam: 'openai', api_model: 'gpt-6.2-sol' },
    judges: [
      { seat: 'j1', fam: 'openai', api_model: 'gpt-6.2-sol' },
      { seat: 'j2', fam: 'openai', api_model: 'gpt-6.2-sol' },
      { seat: 'j3', fam: 'openai', api_model: 'gpt-6.2-sol' },
    ],
    reserve: { seat: 'res1', fam: 'openai', api_model: 'gpt-6.2-sol' },
    alternates: [],
    enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-6.2-sol' },
    enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' },
    synthesis: { seat: 'syn', fam: 'openai', api_model: 'gpt-6.2-sol' },
    single_judge: null,
  };
  cp.posture_accepted = { j1: true, j2: true, j3: true, res1: true };
  cp.posture_exchanges = {
    res1: {
      seat: 'res1',
      status: 'PLACED',
      placed: true,
      prompt: 'posture',
      reply: 'ACCEPTED',
      faults: [],
    },
  };
  const cleanStmt = makeCleanStatement().map(s =>
    s.point === 'STRONGEST'
      ? {
          ...s,
          passed_over:
            s.side === 'DEFENDER'
              ? 'Line 5 is narrower than D1 on the seed of David.'
              : 'Line 3 is narrower than C1 on Matthew 1:20.',
        }
      : s,
  );
  const cleanAck = [
    { num: 2, against: 'NO' as const, reason: 'Clean.' },
    {
      num: 3,
      against: 'YES' as const,
      line: '[DR2] "Challenger presses Luke 1:34 and Matthew 1:25."',
      ground: 'Weakens D2.',
      layers: {
        l1: `Luke 1:34 "${SAMPLE_KJV_MAP['luke 1:34']}"`,
        l2: 'NOT LAID',
        l3: `Matthew 1:20 "${SAMPLE_KJV_MAP['matthew 1:20']}"`,
        l4: 'Presses Luke 1:34 against D2.',
      },
    },
    {
      num: 5,
      against: 'YES' as const,
      line: '[CR3] "Covenant marker does not erase Joseph."',
      ground: 'Weakens CK.',
      layers: {
        l1: `Romans 1:3 "${SAMPLE_KJV_MAP['romans 1:3']}"`,
        l2: 'NOT LAID',
        l3: `2 Samuel 7:12 "${SAMPLE_KJV_MAP['2 samuel 7:12']}"`,
        l4: 'Presses Romans 1:3 against CK.',
      },
    },
  ];
  cp.bad_testimony_dashboard = {
    ...makeSampleDashboard({
      config: resolveBadTestimonyDashboardConfig(cp.request.bad_testimony_dashboard),
    }),
    phase2_sealed_statements: { j1: cleanStmt, j2: cleanStmt, j3: cleanStmt },
    phase2_judge_acknowledgments: { j1: cleanAck, j2: cleanAck, j3: cleanAck },
    phase2_judge_ack_missing: { j1: [], j2: [], j3: [] },
  };
  cp.panel_judgments = ['j1', 'j2', 'j3'].map(seat => ({
    seat,
    fam: 'openai',
    api_model: 'gpt-6.2-sol',
    role: 'panel' as const,
    raw_text: '{}',
    verdict_tag: 'PENDING_CALL2',
    framework_verdict: 'PENDING_CALL2',
    defense_standing: 'PENDING_CALL2',
    challenge_standing: 'PENDING_CALL2',
    conceded_links: 0,
    challenger_conceded_links: 0,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: null,
    derived_outcome: null,
    conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }],
    judge_statement: cleanStmt,
    phase2_call1_ack: cleanAck,
    phase2_call1_ack_missing: [],
  }));
  cp.stage_cursor = 'PANEL_JUDGING_CALL2';

  const mockDb = {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs.map(r => ({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        text: SAMPLE_KJV_MAP[`${r.book} ${r.chapter}:${r.verse}`.toLowerCase()] || '',
      })),
  } as any;
  const cleanLedger = makeCleanLedger();
  cleanLedger.statement_answers = [
    {
      side: 'DEFENDER',
      point: 'STRONGEST',
      id: 'D1',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: '2 Samuel 7:12', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D1 stands cleanly.' },
    },
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      id: 'D2',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: 'Luke 2:48', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D2 stands cleanly.' },
    },
    {
      side: 'CHALLENGER',
      point: 'STRONGEST',
      id: 'C1',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'C1 stands cleanly.' },
    },
    {
      side: 'CHALLENGER',
      point: 'WEAKEST',
      id: 'CK',
      grade: 'STANDS',
      answer: 'YES',
      layers: { l1: 'Luke 1:35', l2: 'NOT LAID', l3: 'Matthew 1:20', l4: 'CK stands cleanly.' },
    },
  ];
  const cleanCall1Json = JSON.stringify({ dashboard_acknowledgment: cleanAck, statement: cleanStmt });

  // Step 1: j3 crashes during Call 2 -> MUST populate pending_panel_sub and route to PANEL_RESERVE_SUB!
  const cpAfterCrash = await stagePanelJudgingCall2(cp, {
    db: mockDb,
    llm: {
      call: async req => {
        if (req.seat === 'j3') throw new Error('Simulated Call 2 timeout');
        return { text: JSON.stringify(cleanLedger), ms: 5 };
      },
    } as any,
  });
  assert.equal(cpAfterCrash.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.equal(cpAfterCrash.pending_panel_sub?.failed_seat, 'j3');
  assert.equal(cpAfterCrash.pending_panel_sub?.failed_slot_idx, 2);

  // Step 2: stagePanelReserveSub seats res1 (Call 1 clean -> verdict_tag: 'PENDING_CALL2') and routes to PANEL_JUDGING_CALL2
  const cpAfterSub = await stagePanelReserveSub(cpAfterCrash, {
    db: mockDb,
    llm: {
      call: async () => ({ text: cleanCall1Json, ms: 5 }),
    } as any,
  });
  assert.deepEqual(cpAfterSub.panel_judgments[2]?.phase2_call1_pending_faults, []);
  assert.equal(cpAfterSub.stage_cursor, 'PANEL_JUDGING_CALL2');
  assert.equal(cpAfterSub.panel_judgments.length, 3);
  assert.equal(cpAfterSub.panel_judgments[2]?.seat, 'res1');
  assert.equal(cpAfterSub.panel_judgments[2]?.verdict_tag, 'PENDING_CALL2');

  // Step 3: Call 2 re-entry MUST invoke Call 2 ONLY on res1 (NOT re-calling already-graded j1 or j2!)
  const reentrySeatsCalled: string[] = [];
  const cpAfterReentry = await stagePanelJudgingCall2(cpAfterSub, {
    db: mockDb,
    llm: {
      call: async req => {
        reentrySeatsCalled.push(String(req.seat));
        return { text: JSON.stringify(cleanLedger), ms: 5 };
      },
    } as any,
  });
  assert.deepEqual(reentrySeatsCalled, ['res1'], 'Call 2 re-entry must ONLY call newly substituted reserve judge res1');
  assert.equal(cpAfterReentry.stage_cursor, 'PANEL_CURING');
  assert.equal(cpAfterReentry.panel_judgments.filter(j => !j.removed).length, 3);
  assert.ok(cpAfterReentry.panel_judgments.every(j => j.verdict_tag !== 'PENDING_CALL2'));
});
