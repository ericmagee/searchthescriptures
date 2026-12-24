/**
 * Phase 95b (`WALL-17177`, `WALL-17184`, `WALL-17208` C1..C4 & tests (a)..(d)):
 * Writer-Based `[L4]` Character Limit Split (`240` for judges, `130` for enforcers/oversight/readers).
 *
 * Covers ALL 4 required W4 checks (`WALL-17208 #4`):
 *   (a) Every judge prompt builder (`buildVerdictLedgerJudgeMessages`, `buildVerdictLedgerRetryUserPrompt`,
 *       `buildPhase2JudgeCall1Messages`, `buildReconsiderationUserPrompt`, plus judge posture/system/cure/
 *       send-back/gate builders) carries `L4 field length MAX is 240 char.` and NEVER carries `130` as an L4 limit.
 *   (b) Every enforcer / Central Enforcer / Final Oversight prompt keeps `L4 field length MAX is 130 char.`
 *       and NEVER carries `240` as its own L4 limit (while `JUDGE_ENFORCER_JAGR` and `JUDGE_ENFORCER_USER_ROLE_REMINDER`
 *       state the judge's `240` limit alongside the enforcer's own `130`).
 *   (c) A judge's `[L4]` of 200 chars PASSES at ledger/K-L4LEN/cure/gate, statement, acknowledgment,
 *       AGREE/OVERRIDE, and answer-to-my-statement; 241 chars FAILS at each with `240` reported.
 *   (d) The same 200-char `[L4]` FAILS for every enforcer / Central Enforcer / Final Oversight check
 *       (with `130` reported by validators, defect formatters, and `toPlainEnglishV3Fault`), while 130 chars PASSES.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  evaluateCureReplySubstance,
  JUDGE_L4_MAX_CHARS,
  JUDGE_L4_MAX_CHARS_RULE,
  L4_MAX_CHARS,
  L4_MAX_CHARS_RULE,
} from '../core/cure.ts';
import {
  checkSubstantiveL4Inference,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import { JUDGE_L4_CHECKER_LINE, readersLayersRuleEnabled } from '../core/readers_layers_rule.ts';
import {
  toPlainEnglishV3Fault,
  validateConcedeAnswersVsAcknowledgment,
  validateJudgeAcknowledgment,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import {
  extractCanonicalChecklist,
  TEMP_LAYER_STATEMENT_L4_MAX_CHARS,
  validateJudgeStatement,
  type JudgeStatementEntry,
} from '../core/verdict_ledger.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildGateUserPrompt,
  buildPhase2JudgeCall1Messages,
  buildReconsiderationUserPrompt,
  buildSendBackUserPrompt,
  buildStatementRetryUserPrompt,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOUR_LAYER_CORE,
  ENFORCER_POSTURE_PROMPT,
  formatPhase2Call1AckDefectLine,
  formatPhase2Call1StmtDefectLine,
  formatPhase2ConcedeDefectLine,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  JUDGE_FOUR_LAYER_CORE,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  PANEL_POSTURE_PROMPT,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';
import {
  buildMechanicalFormatRetryPrompt,
  isMechanicalCapOnlyRejection,
  isMechanicalValidatorRejection,
  stagePanelJudgingCall2,
} from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

function makeSubstantiveL4(targetLen: number): string {
  const base =
    'Matthew 1:20 names Joseph son of David and Mary thy wife while Romans 1:3 requires seed of David according to the flesh, so the quoted rows support the named line through Joseph without excluding the covenant marker in Matthew 1:20 or Acts 2:30.';
  assert.ok(base.length >= targetLen, `base length ${base.length} must cover ${targetLen}`);
  let out = base.slice(0, targetLen);
  if (out.endsWith(' ')) out = out.slice(0, targetLen - 1) + '.';
  assert.equal(out.length, targetLen);
  return out;
}

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1:
    'DECLARED CHAIN\n' +
    'D1. Joseph is named as Mary\'s husband of the house of David (Matthew 1:19, Matthew 1:20).\n' +
    'D2. Christ came of the seed of David according to the flesh (Romans 1:3, Acts 2:30).\n' +
    'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."\n' +
    'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  DR1:
    'DECLARED CHAIN\n' +
    'C1. Matthew 1:18 states before they came together she was found with child of the Holy Ghost.\n' +
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
  CR2:
    'Matthew 1:18 dates the finding before the taking into one household at Matthew 1:24.',
  DR2:
    'UNSUPPORTED-L4 PREMISES\n' +
    '1. LINK 1: "Joseph is named as Mary\'s husband of the house of David" -- PRESSED WITH: Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Mary was pregnant before union. -- [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
  CR3:
    'LINK 1: SUPPORTED. [L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:" [L3] Romans 1:3 "made of the seed of David according to the flesh;" [L4] Joseph is named husband.\n' +
    'CHALLENGER\'S UNSUPPORTED-L4 PREMISES\n' +
    '1. LINK 1: "Matthew 1:18 states before they came together" -- PRESSED WITH: Romans 1:3 "made of the seed of David according to the flesh;" -- MEANS: Flesh seed is Davidic. -- [L3] Acts 2:30 "of the fruit of his loins, according to the flesh"',
  DR3:
    'LINK 1: SUPPORTED. [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son:" [L4] Matthew 1:18 precedes union.',
  CR4: 'Defender closing statement resting on Matthew 1:20 and Romans 1:3.',
  DR4: 'Challenger closing statement resting on Matthew 1:18 and Matthew 1:25.',
};

function makeMinimalDashboard(): BadTestimonyDashboardState {
  return {
    enabled: true,
    config: {
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      enforceSignOffRetry: false,
      statementEnabled: true,
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      violationStatementsEnabled: false,
      concedeByCountEnabled: true,
      debatersEntriesEnabled: true,
      readingsEnabled: false,
      studentViewEnabled: false,
    },
    status: 'OK',
    warnings: [],
    calls: [],
    final_entries: [],
    sign_offs: [],
    part_a_positions: {
      generated_at: '2026-12-23T00:00:00Z',
      defender_side_label: 'DEFENDER',
      challenger_side_label: 'CHALLENGER',
      defender_links: [
        {
          num: 1,
          link_id: 'D1',
          round: 'CR1',
          text: "Joseph is named as Mary's husband of the house of David (Matthew 1:19, Matthew 1:20).",
          is_keystone: false,
        },
        {
          num: 2,
          link_id: 'D2',
          round: 'CR1',
          text: 'Christ came of the seed of David according to the flesh (Romans 1:3, Acts 2:30).',
          is_keystone: true,
        },
      ],
      challenger_links: [
        {
          num: 3,
          link_id: 'C1',
          round: 'DR1',
          text: 'Matthew 1:18 states before they came together she was found with child of the Holy Ghost.',
          is_keystone: true,
        },
      ],
      defender_charges: [
        {
          num: 4,
          source: 'ASSUME_CHECK',
          round: 'CR1',
          text: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
          ground: 'Unstated household date',
          link_id: 'D1',
        },
      ],
      challenger_charges: [],
      rendered_text: '',
    },
    phase2_entered_conceded: [
      {
        id: 'D1',
        side: 'DEFENDER',
        kind: 'COUNT',
        count: 3,
        is_keystone: false,
        entry_nums: [1, 2, 3],
      },
    ],
    phase2_ledger: [
      {
        entry_num: 1,
        side: 'DEFENDER',
        link_id: 'D1',
        round: 'CR1',
        quote: "Joseph is named as Mary's husband of the house of David (Matthew 1:19, Matthew 1:20).",
        category: 'BAD_TESTIMONY',
        ground: 'Entry 1 ground',
        l4: 'Entry 1 inference',
        page_num: 4,
      },
    ] as any,
  };
}

test('P95b-1: Core constants lock 240 for judges and 130 for enforcers/oversight/readers', () => {
  assert.equal(L4_MAX_CHARS, 130);
  assert.equal(L4_MAX_CHARS_RULE, 'L4 field length MAX is 130 char.');
  assert.equal(JUDGE_L4_MAX_CHARS, 240);
  assert.equal(JUDGE_L4_MAX_CHARS_RULE, 'L4 field length MAX is 240 char.');
  assert.equal(TEMP_LAYER_STATEMENT_L4_MAX_CHARS, 240);
  assert.ok(ENFORCER_FOUR_LAYER_CORE.includes(L4_MAX_CHARS_RULE));
  assert.ok(!ENFORCER_FOUR_LAYER_CORE.includes('240'));
  assert.ok(JUDGE_FOUR_LAYER_CORE.includes(JUDGE_L4_MAX_CHARS_RULE));
  assert.ok(!JUDGE_FOUR_LAYER_CORE.includes('130'));
});

test('P95b-2 (W4 Test a + C1 + C4): All 4 judge builders + judge posture/cure/sendback/gate carry 240 and ZERO 130 L4 limits', () => {
  const checklist = extractCanonicalChecklist(SAMPLE_ROUNDS);

  const ledgerMsgs = buildVerdictLedgerJudgeMessages(
    {
      topic: 'Did Jesus have a biological father?',
      rounds: SAMPLE_ROUNDS,
      statementEnabled: true,
      partAEnabled: true,
    },
    checklist,
  );
  const ledgerText = ledgerMsgs.map(m => m.content).join('\n');

  const retryPrompt = buildVerdictLedgerRetryUserPrompt(
    [{ item_id: 'D1', code: 'MISSING_FOUR_PARTS', reason: 'Missing layers' }],
    true,
  );

  const call1Msgs = buildPhase2JudgeCall1Messages(
    {
      topic: 'Did Jesus have a biological father?',
      rounds: SAMPLE_ROUNDS,
    },
    checklist,
    {
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      concedeByCountEnabled: true,
      violationStatementsEnabled: true,
    },
    'THE POSITIONS\n1. Line one.',
  );
  const call1Text = call1Msgs.map(m => m.content).join('\n');

  const reconPrompt = buildReconsiderationUserPrompt(
    [
      {
        item_id: 'D1',
        kind: 'link',
        side: 'DEFENDER',
        judge_grade: 'STANDS',
        enforcer_grade: 'CONCEDED',
        ref: {
          id: 'D1',
          kind: 'link',
          grade: 'CONCEDED',
          layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Short enforcer note.' },
          reason: 'Enforcer note.',
        },
      },
    ],
    false,
    true,
  );

  const sendBackPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', reason: 'Fix layers', four_layer_ok: true },
  ]);
  const gatePrompt = buildGateUserPrompt(
    [{ gid: 'G1', kind: 'E-GATE', src: 'E-GATE B', why: 'Fix layers', four_layer_ok: true }],
    true,
    false,
  );
  const stmtRetryPrompt = buildStatementRetryUserPrompt([
    { slot: 'DEFENDER:WEAKEST', side: 'DEFENDER', point: 'WEAKEST', code: 'L4_TOO_LONG', reason: 'Too long' },
  ]);
  const mechRetryPrompt = buildMechanicalFormatRetryPrompt('SENDBACK', [
    { id: 'S1', reason: 'L4 field length MAX is 240 char.', keepCapOnly: true },
  ]);

  const judgePrompts: Array<[string, string]> = [
    ['buildVerdictLedgerJudgeMessages', ledgerText],
    ['buildVerdictLedgerRetryUserPrompt', retryPrompt],
    ['buildPhase2JudgeCall1Messages', call1Text],
    ['buildReconsiderationUserPrompt', reconPrompt],
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['POSTURE_PART2', POSTURE_PART2],
    ['PANEL_POSTURE_PROMPT', PANEL_POSTURE_PROMPT],
    ['CURE_RULE_GENERAL', CURE_RULE_GENERAL],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['buildSendBackUserPrompt', sendBackPrompt],
    ['buildGateUserPrompt', gatePrompt],
    ['buildStatementRetryUserPrompt', stmtRetryPrompt],
    ['buildMechanicalFormatRetryPrompt', mechRetryPrompt],
  ];

  for (const [name, text] of judgePrompts) {
    assert.ok(
      text.includes(JUDGE_L4_MAX_CHARS_RULE),
      `${name} must include "${JUDGE_L4_MAX_CHARS_RULE}"`,
    );
    assert.equal(
      /\b130\b/.test(text),
      false,
      `${name} must NOT contain "130" anywhere as an L4 limit`,
    );
  }
});

test('P95b-3 (W4 Test b + C2 + C4): Central Enforcer, Final Oversight, and Enforcer prompts keep 130 and NEVER give 240 as their own cap', () => {
  const checklist = extractCanonicalChecklist(SAMPLE_ROUNDS);
  const ceMsgs = buildCentralEnforcerMessages(SAMPLE_ROUNDS, checklist, null, {
    noticeEnabled: true,
    concedeByCountEnabled: true,
  });
  const ceText = ceMsgs.map(m => m.content).join('\n');

  const foMsgs = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [], null, {
    noticeEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: true,
    violationStatementsEnabled: true,
    differingAckNums: [4],
    judgeAcksBySeat: {},
    readingViolationsToReview: [],
  });
  const foText = foMsgs.map(m => m.content).join('\n');

  const enforcerOwnOnlyPrompts: Array<[string, string]> = [
    ['ENFORCER_FOUR_LAYER_CORE', ENFORCER_FOUR_LAYER_CORE],
    ['ENFORCER_POSTURE_PROMPT', ENFORCER_POSTURE_PROMPT],
    ['ENFORCER_FOLLOWUP_RULES', ENFORCER_FOLLOWUP_RULES],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
    ['buildCentralEnforcerMessages', ceText],
    ['buildFinalOversightMessages', foText],
  ];

  for (const [name, text] of enforcerOwnOnlyPrompts) {
    assert.ok(
      text.includes(L4_MAX_CHARS_RULE),
      `${name} must include "${L4_MAX_CHARS_RULE}"`,
    );
    const checkerLineAllowed =
      readersLayersRuleEnabled() &&
      (name === 'buildCentralEnforcerMessages' || name === 'buildFinalOversightMessages');
    if (checkerLineAllowed) {
      assert.ok(
        text.includes(JUDGE_L4_CHECKER_LINE),
        `${name} must include "${JUDGE_L4_CHECKER_LINE}" when layers switch is ON`,
      );
      assert.equal(
        /\b240\b/.test(text.split(JUDGE_L4_CHECKER_LINE).join('')),
        false,
        `${name} must NOT contain "240" anywhere outside JUDGE_L4_CHECKER_LINE`,
      );
    } else {
      assert.equal(
        /\b240\b/.test(text),
        false,
        `${name} must NOT contain "240" as its own L4 limit`,
      );
    }
  }

  // W4 C2: Central Enforcer explicit JSON cap line stays 130
  assert.ok(ceText.includes('[L4] <= 130'), 'Central Enforcer prompt must keep [L4] <= 130');

  // W4 C4: JUDGE_ENFORCER_USER_ROLE_REMINDER keeps enforcer's own 130 AND states judge's 240
  assert.ok(JUDGE_ENFORCER_USER_ROLE_REMINDER.includes(L4_MAX_CHARS_RULE));
  assert.ok(JUDGE_ENFORCER_USER_ROLE_REMINDER.includes("a judge's L4 field length MAX is 240 char."));
});

test('P95b-4 (W4 Test c + C3): Judge [L4] of 200 chars PASSES and 241 chars FAILS across ledger/K-L4LEN/cure, statement, ack, concede, and statement_answers', async () => {
  const l4_200 = makeSubstantiveL4(200);
  const l4_240 = makeSubstantiveL4(240);
  const l4_241 = makeSubstantiveL4(241);
  const dash = makeMinimalDashboard();

  // 1) Judge K-L4LEN audit & cure (panel_cure_audit.ts + cure.ts)
  const makeJudgeLine = (l4: string) =>
    `D1 vs C1 (Matthew 1:20): CHALLENGER LINK BROKEN -- Grounded break -- GROUND: [L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:" | [L3] Romans 1:3 "made of the seed of David according to the flesh;" -- DECIDES [L4]: "${l4}" -- FROM: [L1] Matthew 1:20 | [L3] Romans 1:3`;
  const audit200 = runDeterministicCureAudit(makeJudgeLine(l4_200), SAMPLE_ROUNDS);
  assert.equal(
    audit200.items.some(it => it.rule === 'K-L4LEN'),
    false,
    'Judge K-L4LEN must PASS 200-char [L4]',
  );
  const audit240 = runDeterministicCureAudit(makeJudgeLine(l4_240), SAMPLE_ROUNDS);
  assert.equal(
    audit240.items.some(it => it.rule === 'K-L4LEN'),
    false,
    'Judge K-L4LEN must PASS 240-char [L4]',
  );
  const audit241 = runDeterministicCureAudit(makeJudgeLine(l4_241), SAMPLE_ROUNDS);
  const kL4Item = audit241.items.find(it => it.rule === 'K-L4LEN');
  assert.ok(kL4Item, 'Judge K-L4LEN must FAIL 241-char [L4]');
  assert.ok(String(kL4Item.why || '').includes(JUDGE_L4_MAX_CHARS_RULE));

  // Judge K-L4LEN cure reply check
  const cure200 = evaluateCureReplySubstance(
    [{ rule: 'K-L4LEN', link: '[L4] line #1', why: kL4Item.why }],
    `K-L4LEN ([L4] line #1): [L4] ${l4_200}`,
    { rounds: SAMPLE_ROUNDS },
  );
  assert.equal(cure200.items[0]?.status, 'CURED', 'Judge K-L4LEN cure reply must accept 200-char [L4]');
  const cure241 = evaluateCureReplySubstance(
    [{ rule: 'K-L4LEN', link: '[L4] line #1', why: kL4Item.why }],
    `K-L4LEN ([L4] line #1): [L4] ${l4_241}`,
    { rounds: SAMPLE_ROUNDS },
  );
  assert.equal(cure241.items[0]?.status, 'UNCURED', 'Judge K-L4LEN cure reply must reject 241-char [L4]');
  assert.ok(String(cure241.items[0]?.why || '').includes(JUDGE_L4_MAX_CHARS_RULE));

  // Judge substantive L4 check (gate/lay path passes JUDGE_L4_MAX_CHARS)
  const judgeSub200 = checkSubstantiveL4Inference(l4_200, 2, undefined, JUDGE_L4_MAX_CHARS);
  assert.equal(judgeSub200.ok, true, 'Judge checkSubstantiveL4Inference must accept 200 chars');
  const judgeSub241 = checkSubstantiveL4Inference(l4_241, 2, undefined, JUDGE_L4_MAX_CHARS);
  assert.equal(judgeSub241.ok, false, 'Judge checkSubstantiveL4Inference must reject 241 chars');
  assert.ok(judgeSub241.reason.includes(JUDGE_L4_MAX_CHARS_RULE));

  // 2) Judge statement (`validateJudgeStatement`)
  const mkStmt = (l4: string): JudgeStatementEntry[] => [
    {
      side: 'DEFENDER',
      point: 'STRONGEST',
      round: 'CR1',
      line: 'D1. Joseph is named as Mary\'s husband of the house of David (Matthew 1:19, Matthew 1:20).',
      layers: {
        l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
        l4,
      },
    },
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      round: 'CR2',
      line: 'Matthew 1:18 dates the finding before the taking into one household at Matthew 1:24.',
      layers: {
        l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
        l4: 'Short valid L4 inference on Matthew 1:20 and Romans 1:3.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'STRONGEST',
      round: 'DR1',
      line: 'C1. Matthew 1:18 states before they came together she was found with child of the Holy Ghost.',
      layers: {
        l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
        l2: 'NOT LAID',
        l3: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
        l4: 'Short valid L4 inference on Matthew 1:18 and Matthew 1:25.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'WEAKEST',
      round: 'DR1',
      line: 'C1. Matthew 1:18 states before they came together she was found with child of the Holy Ghost.',
      layers: {
        l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
        l2: 'NOT LAID',
        l3: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
        l4: 'Short valid L4 inference on Matthew 1:18 and Matthew 1:25.',
      },
    },
  ];
  assert.equal(validateJudgeStatement(mkStmt(l4_200), SAMPLE_ROUNDS).defects.some(d => d.code === 'L4_TOO_LONG'), false);
  assert.equal(validateJudgeStatement(mkStmt(l4_240), SAMPLE_ROUNDS).defects.some(d => d.code === 'L4_TOO_LONG'), false);
  const stmt241 = validateJudgeStatement(mkStmt(l4_241), SAMPLE_ROUNDS);
  const stmtDef = stmt241.defects.find(d => d.code === 'L4_TOO_LONG');
  assert.ok(stmtDef, 'Judge statement must fail 241 chars with L4_TOO_LONG');
  assert.ok(stmtDef.reason.includes('240'));
  assert.ok(formatPhase2Call1StmtDefectLine(stmtDef).includes(JUDGE_L4_MAX_CHARS_RULE));

  // 3) Judge acknowledgment (`validateJudgeAcknowledgment` role='judge')
  const mkAck = (l4: string) => [
    { num: 1, against: 'NO' as const, reason: 'Matches CR1 D1.' },
    {
      num: 4,
      against: 'YES' as const,
      line: '[CR1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
      ground: 'Unstated household date',
      layers: {
        l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
        l4,
      },
    },
  ];
  assert.equal(
    validateJudgeAcknowledgment(mkAck(l4_200), dash, undefined, [4], SAMPLE_ROUNDS, 'judge').defects.some(
      d => d.code === 'L4_TOO_LONG',
    ),
    false,
    'Judge acknowledgment must PASS 200-char [L4]',
  );
  const judgeAck241 = validateJudgeAcknowledgment(mkAck(l4_241), dash, undefined, [4], SAMPLE_ROUNDS, 'judge');
  const judgeAckDef = judgeAck241.defects.find(d => d.code === 'L4_TOO_LONG');
  assert.ok(judgeAckDef, 'Judge acknowledgment must FAIL 241-char [L4]');
  assert.ok(judgeAckDef.reason.includes('240'));
  assert.ok(formatPhase2Call1AckDefectLine(judgeAckDef, 'judge').includes(JUDGE_L4_MAX_CHARS_RULE));

  // 4) Judge AGREE/OVERRIDE (`validateConcedeAnswersVsAcknowledgment` role='judge')
  const mkConcede = (l4: string) => [
    {
      id: 'D1',
      answer: 'AGREE' as const,
      lines: ['[CR1] Joseph is named as Mary\'s husband of the house of David (Matthew 1:19, Matthew 1:20).'],
      layers: {
        l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
        l4,
      },
    },
  ];
  assert.equal(
    validateConcedeAnswersVsAcknowledgment(
      mkConcede(l4_200),
      mkAck(l4_200),
      dash.phase2_entered_conceded!,
      dash.phase2_ledger,
      dash,
      'judge',
    ).defects.some(d => d.code === 'MISSING_CONCEDE_LAYERS'),
    false,
    'Judge concede_answers must PASS 200-char [L4]',
  );
  const judgeCon241 = validateConcedeAnswersVsAcknowledgment(
    mkConcede(l4_241),
    mkAck(l4_200),
    dash.phase2_entered_conceded!,
    dash.phase2_ledger,
    dash,
    'judge',
  );
  const judgeConDef = judgeCon241.defects.find(d => d.code === 'MISSING_CONCEDE_LAYERS');
  assert.ok(judgeConDef, 'Judge concede_answers must FAIL 241-char [L4]');
  assert.ok(judgeConDef.reason.includes('240'));
  assert.ok(formatPhase2ConcedeDefectLine(judgeConDef, 'judge').includes(JUDGE_L4_MAX_CHARS_RULE));

  // 5) Judge answer-to-my-statement (`statement_answers` inside `stagePanelJudgingCall2`)
  const checklist = extractCanonicalChecklist(SAMPLE_ROUNDS);
  const sealedStmt = mkStmt(l4_200).map(e => ({ ...e, id: e.side === 'DEFENDER' ? 'D1' : 'C1' }));
  const runCall2WithStmtAnsL4 = async (stmtAnsL4: string) => {
    const call2Json = JSON.stringify({
      concede_answers: mkConcede(l4_200),
      statement_answers: sealedStmt.map(pt => ({
        side: pt.side,
        point: pt.point,
        id: pt.id,
        grade: 'STANDS',
        layers: {
          l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
          l2: 'NOT LAID',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
          l4: stmtAnsL4,
        },
      })),
      links: [...checklist.defender_links, ...checklist.challenger_links].map(l => ({
        id: l.id,
        side: l.side,
        status: 'STANDS',
      })),
      answer_checks: checklist.pressed_verses.map(a => ({ id: a.id, side: a.side, verse: a.verse, grade: 'MEETS' })),
      collisions: checklist.collisions.map(c => ({
        id: c.id,
        def_link: c.def_link,
        chal_link: c.chal_link,
        verse: c.verse,
        grade: 'UNDERDETERMINED',
        reason: 'Matthew 1:20 and Matthew 1:18 remain open.',
      })),
    });
    const cp: DebateCheckpoint = {
      run_token: 'test-p95b-call2',
      stage_cursor: 'PANEL_JUDGING_CALL2',
      done: false,
      cancelled: false,
      request: {
        topic: 'Did Jesus have a biological father?',
        bad_testimony_dashboard: {
          ...dash.config,
          violationStatementsEnabled: false,
        },
      } as any,
      rounds: SAMPLE_ROUNDS,
      canonical_checklist: checklist,
      bad_testimony_dashboard: {
        ...dash,
        phase2_judge_acknowledgments: { seat1: mkAck(l4_200) },
        phase2_sealed_statements: { seat1: sealedStmt },
      },
      seats: {
        judges: [{ seat: 'seat1', fam: 'openai', api_model: 'mock-judge' }],
        alternates: [],
      } as any,
      panel_judgments: [
        {
          seat: 'seat1',
          fam: 'openai',
          api_model: 'mock-judge',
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
          drv_uncured: 0,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
          conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }, { role: 'assistant', content: '{}' }],
          judge_statement: sealedStmt,
          phase2_call1_ack: mkAck(l4_200),
        } as any,
      ],
      call_costs: [],
      enforcer_log: [],
      flags: {} as any,
    } as any;
    const transports = {
      llm: {
        call: async () => ({
          text: call2Json,
          finish_reason: 'stop',
          prompt_tokens: 100,
          completion_tokens: 100,
          call_cost: 0,
        }),
      },
      db: {
        fetchKjvVerses: async () => new Map(),
      },
    } as unknown as OrchestratorTransports;
    return stagePanelJudgingCall2(cp, transports);
  };

  const out200 = await runCall2WithStmtAnsL4(l4_200);
  const s4Defects200 = (out200.panel_judgments[0]?.step2_pending_defects || []).filter(d => d.phase2_part === 'S4');
  assert.equal(s4Defects200.length, 0, 'Judge statement_answers must PASS 200-char [L4]');

  const out241 = await runCall2WithStmtAnsL4(l4_241);
  const s4Defects241 = (out241.panel_judgments[0]?.step2_pending_defects || []).filter(d => d.phase2_part === 'S4');
  assert.ok(s4Defects241.length > 0, 'Judge statement_answers must FAIL 241-char [L4]');
  assert.ok(s4Defects241.every(d => d.reason.includes('240')));
});

test('P95b-5 (W4 Test d + C3): Same 200-char [L4] FAILS for every enforcer / Central Enforcer / Final Oversight check with 130, while 130 PASSES', () => {
  const l4_130 = makeSubstantiveL4(130);
  const l4_200 = makeSubstantiveL4(200);
  const dash = makeMinimalDashboard();

  // 1) Enforcer default checkSubstantiveL4Inference
  const enfSub200 = checkSubstantiveL4Inference(l4_200, 2);
  assert.equal(enfSub200.ok, false, 'Enforcer default checkSubstantiveL4Inference must FAIL 200-char [L4]');
  assert.ok(enfSub200.reason.includes(L4_MAX_CHARS_RULE));
  const enfSub130 = checkSubstantiveL4Inference(l4_130, 2);
  assert.equal(enfSub130.ok, true, 'Enforcer default checkSubstantiveL4Inference must PASS 130-char [L4]');

  // 2) Enforcer pipeline checkEnforcerFourLayerSubstance (E-4L)
  const roundsText = Object.values(SAMPLE_ROUNDS).join('\n');
  const kjvMap = new Map<string, string>([
    [
      'matthew 1:20',
      'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
    ],
    [
      'romans 1:3',
      'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    ],
  ]);
  const makeEnforcerWhy = (l4: string) =>
    `[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:" | [L3] Romans 1:3 "made of the seed of David according to the flesh;" | [L4] ${l4}`;
  const e4l200 = checkEnforcerFourLayerSubstance(makeEnforcerWhy(l4_200), 'E-COL', roundsText, kjvMap, {
    verdict: 'AGREE',
  });
  assert.equal(e4l200.ok, false, 'Enforcer E-4L must FAIL 200-char [L4]');
  assert.ok(e4l200.missing.some(m => m.includes(L4_MAX_CHARS_RULE)));
  const e4l130 = checkEnforcerFourLayerSubstance(makeEnforcerWhy(l4_130), 'E-COL', roundsText, kjvMap, {
    verdict: 'AGREE',
  });
  assert.equal(e4l130.ok, true, `Enforcer E-4L must PASS 130-char [L4] (got: ${e4l130.reason})`);

  // 3) Final Oversight acknowledgment (`validateJudgeAcknowledgment` role='final_oversight')
  const mkAck = (l4: string) => [
    {
      num: 4,
      against: 'YES' as const,
      line: '[CR1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
      ground: 'Unstated household date',
      layers: {
        l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
        l4,
      },
    },
  ];
  const foAck200 = validateJudgeAcknowledgment(mkAck(l4_200), dash, undefined, [4], SAMPLE_ROUNDS, 'final_oversight');
  const foAckDef = foAck200.defects.find(d => d.code === 'L4_TOO_LONG');
  assert.ok(foAckDef, 'Final Oversight acknowledgment must FAIL 200-char [L4]');
  assert.ok(foAckDef.reason.includes('130'));
  assert.ok(formatPhase2Call1AckDefectLine(foAckDef, 'final_oversight').includes(L4_MAX_CHARS_RULE));
  assert.equal(
    validateJudgeAcknowledgment(mkAck(l4_130), dash, undefined, [4], SAMPLE_ROUNDS, 'final_oversight').defects.some(
      d => d.code === 'L4_TOO_LONG',
    ),
    false,
    'Final Oversight acknowledgment must PASS 130-char [L4]',
  );

  // 4) Central Enforcer & Final Oversight AGREE/OVERRIDE (`validateConcedeAnswersVsAcknowledgment`)
  const mkConcede = (l4: string) => [
    {
      id: 'D1',
      answer: 'AGREE' as const,
      lines: ['[CR1] Joseph is named as Mary\'s husband of the house of David (Matthew 1:19, Matthew 1:20).'],
      layers: {
        l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
        l4,
      },
    },
  ];
  for (const role of ['central_enforcer', 'final_oversight'] as const) {
    const res200 = validateConcedeAnswersVsAcknowledgment(
      mkConcede(l4_200),
      role === 'final_oversight' ? mkAck(l4_130) : null,
      dash.phase2_entered_conceded!,
      dash.phase2_ledger,
      dash,
      role,
    );
    const def200 = res200.defects.find(d => d.code === 'MISSING_CONCEDE_LAYERS');
    assert.ok(def200, `${role} concede_answers must FAIL 200-char [L4]`);
    assert.ok(def200.reason.includes('130'));
    assert.ok(formatPhase2ConcedeDefectLine(def200, role).includes(L4_MAX_CHARS_RULE));

    const res130 = validateConcedeAnswersVsAcknowledgment(
      mkConcede(l4_130),
      role === 'final_oversight' ? mkAck(l4_130) : null,
      dash.phase2_entered_conceded!,
      dash.phase2_ledger,
      dash,
      role,
    );
    assert.equal(
      res130.defects.some(d => d.code === 'MISSING_CONCEDE_LAYERS'),
      false,
      `${role} concede_answers must PASS 130-char [L4]`,
    );
  }

  // 5) Plain-English formatter & mechanical cap regexes handle BOTH 130 and 240 accurately
  assert.ok(toPlainEnglishV3Fault('L4_TOO_LONG', 'l4 <= 240 chars').includes('240'));
  assert.ok(toPlainEnglishV3Fault('L4_TOO_LONG', 'l4 <= 130 chars').includes('130'));
  assert.equal(toPlainEnglishV3Fault('L4_TOO_LONG', ''), 'Layer 4 exceeds its maximum character length');
  assert.equal(isMechanicalCapOnlyRejection('L4 field length MAX is 240 char.'), true);
  assert.equal(isMechanicalCapOnlyRejection('L4 field length MAX is 130 char.'), true);
  assert.equal(isMechanicalValidatorRejection('L4 field length MAX is 240 char.'), true);
  assert.equal(isMechanicalValidatorRejection('L4 field length MAX is 130 char.'), true);
});
