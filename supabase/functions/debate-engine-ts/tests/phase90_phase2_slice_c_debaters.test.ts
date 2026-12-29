import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';

import {
  applyPhase2DebaterRoundUserPrompt,
  applyPhase2DebaterSystemPrompt,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  formatDebaterOpenEntriesBlock,
  formatEntryLayersFromCard,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_B2_KEYSTONE_CONCEDE_RULE,
  PHASE2_C1_DEBATERS_ADD,
  PHASE2_C1_DEBATERS_ADD_WITHOUT_DD2,
  PHASE2_C2_OPEN_ENTRIES_TEMPLATE,
  PHASE2_C3_ORACLE_ONLY,
  type BadTestimonyClaimCard,
  type BadTestimonyDashboardState,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import { addedTextsOf } from '../core/debater_added_texts.ts';
import type { CanonicalChecklist } from '../core/verdict_ledger.ts';
import { stageSingleRound, stageSingleRoundRetry } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, OrchestratorTransports, SeatResolution } from '../orchestrator/types.ts';
import { buildInitSystemPrompts, buildRoundUserPrompt, ORACLE_OPERATOR_ANCHOR } from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildEnforcerFollowupMessages,
  buildEnforcerSystemPrefix,
  buildFinalOversightMessages,
  buildJudgeEnforcerMessages,
  buildPanelPosturePrompt,
  buildPhase2JudgeCall1Messages,
  buildPhase2JudgeCall2UserPrompt,
  buildRereadMessages,
  getPhase2CommitmentsText,
  getPhase2EnforcerJagrText,
  JUDGE_ENFORCER_JAGR,
  PANEL_POSTURE_PROMPT,
  PHASE2_A6_COMMITMENT1_ADD,
  PHASE2_A6_COMMITMENT15_ADD,
  PHASE2_A6_COMMITMENT9_NEW,
  PHASE2_A6_COMMITMENT9_OLD,
  TWO_APPROVERS_COMMITMENT1_ADD,
  TWO_APPROVERS_COMMITMENT15_ADD,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';
import { overrideTwoApproversEnabled } from '../core/panel_pipeline.ts';

const ORACLE_ONLY_START = 'Where a line you hold stood on two lower layers, quote them, in open words';

function md5Lf(text: string): string {
  return createHash('md5').update(text.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

function makeCard(overrides: Partial<BadTestimonyClaimCard> = {}): BadTestimonyClaimCard {
  return {
    l1_verse: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
    l2_lexicon: {
      strong: 'G1080',
      served_gloss_check: 'MATCHES_SHEET',
      served_gloss_snippet: 'to procreate',
    },
    l3_support: '1 Corinthians 7:5, Psalm 132:11',
    l4_footing: {
      tagged_l4: true,
      lower_layers_shown: 2,
      presupposes_final_answer: true,
      disputed_ground_used: '[CR1] "taking the disputed answer as given"',
    },
    establishment: 'Takes the matter in dispute as given.',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<Phase2LedgerEntry> = {}): Phase2LedgerEntry {
  return {
    num: 1,
    side: 'DEFENDER',
    round: 'CR1',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'Defender circular line one.',
    class: 'CLASS 1',
    card: makeCard(),
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR1'],
    laid_quotes: ['Defender circular line one.'],
    laid_line_positions: [10],
    ...overrides,
  };
}

function makeMinimalDashboardState(ledger: Phase2LedgerEntry[]): BadTestimonyDashboardState {
  return {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'READY',
    status: 'PART_A_ONLY',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      readingsEnabled: true,
      debatersEntriesEnabled: true,
      concedeByCountEnabled: true,
    },
    keystone_grants_entries: [],
    warnings: [],
    phase2_ledger: ledger,
  };
}

function makeSeats(): SeatResolution {
  return {
    defender: {
      seat: 'minimax',
      fam: 'openrouter',
      api_model: 'minimax/minimax-m4',
      max_tokens: 8192,
      role: 'defender',
    },
    challenger: {
      seat: 'sonnet',
      fam: 'anthropic',
      api_model: 'claude-sonnet-5-5',
      max_tokens: 8192,
      role: 'challenger',
    },
    panel: [],
    alternates: [],
    enforcer: {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.2-sol',
      max_tokens: 8192,
      role: 'enforcer',
    },
    enforcer2: {
      seat: 'ergo',
      fam: 'openrouter',
      api_model: 'amazon/ergo-1.0',
      max_tokens: 8192,
      role: 'enforcer2',
    },
    judge_order_id: 1,
    judge_order_label: 'test',
  };
}

function makeBaseCheckpoint(
  debatersEntriesEnabled: boolean,
  ledger: Phase2LedgerEntry[] = [],
): DebateCheckpoint {
  return {
    schema_version: '2.0',
    run_token: 'ODV1-slice-c-test',
    stage_cursor: 'ROUND_D3',
    created_at: '2026-12-23T00:00:00Z',
    updated_at: '2026-12-23T00:00:00Z',
    flags: { ply_resend: false, layb_resend: false } as DebateCheckpoint['flags'],
    request: {
      topic: 'Did Jesus have a biological father?',
      defender: { seat: 'minimax', profile: 'oracle' },
      challenger: { seat: 'sonnet', profile: 'plain' },
      defender_position: "the record's reading",
      challenger_position: 'the standard reading',
      bad_testimony_dashboard: debatersEntriesEnabled
        ? {
            enabled: true,
            readingsEnabled: true,
            debatersEntriesEnabled: true,
            concedeByCountEnabled: true,
          }
        : {
            enabled: false,
            readingsEnabled: false,
            debatersEntriesEnabled: false,
            concedeByCountEnabled: false,
          },
    },
    seats: makeSeats(),
    arsenal: {
      oracle_side: 'defender',
      guards: [{ rule_num: 8, priority: 'CRITICAL', subject: 'Bio Father', rule: 'Secret DG-8 guard text.' }],
      conclusions: [{ id: 76, sight_number: 32, kind: 'SIGHT', status: 'SIGHT/ESTABLISHED', summary: 'Secret Sight 32 summary.' }],
      tensions: [],
    },
    rounds: {
      CR1: 'DECLARED CHAIN:\nD1. Seed of David.\n[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L4] Defender circular line one.',
      DR1: 'Challenger opening.\n[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."\n[L4] Challenger unstated line one.',
      CR2: 'Defender rebuttal.\n[L1] Matthew 1:20 "Joseph, thou son of David"',
      DR2: 'Challenger rebuttal.\nUNSUPPORTED-L4 PREMISES:\nPREMISE 1 (LINK 1): "Defender circular line one." PRESSED WITH: Matthew 1:18',
      CR3: 'LINK 1: SUPPORTED.\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES:\nPREMISE 1 (LINK 1): "Challenger unstated line one." PRESSED WITH: Romans 1:3',
      DR3: 'LINK 1: SUPPORTED.',
    },
    verse_sheets: {},
    l2_sheets: {
      D2: 'G1080 gennao -- to procreate (properly, of the father, but by extension of the mother)\nG4905 synerchomai -- to convene, accompany',
    },
    conversation_history: { defender: [], challenger: [] },
    round_records: [],
    call_costs: [],
    enforcer_log: [],
    bad_testimony_dashboard: debatersEntriesEnabled ? makeMinimalDashboardState(ledger) : undefined,
  };
}

test('Slice (c) Test 1: all 5 verbatim Slice (c) constants + A6 match Draft 11 manifest MD5s byte-for-byte & switches default OFF', () => {
  const expected: Array<[string, string, number, string]> = [
    ['B1', PHASE2_B1_BAD_TESTIMONY_RULE, 2064, '2ba10d93c9fa2ecdb69092c545d60444'],
    ['B2', PHASE2_B2_KEYSTONE_CONCEDE_RULE, 191, '1771f2e50d1f4c8fc359674e61df35f3'],
    ['C1_DEBATERS_ADD', PHASE2_C1_DEBATERS_ADD, 111, '5ebe87db0524f983aaaa4b174d40cf4f'],
    ['C2_OPEN_ENTRIES', PHASE2_C2_OPEN_ENTRIES_TEMPLATE, 1357, '879fca1c81cafbddd415ae6d096ce31e'],
    ['C3_ORACLE_ONLY', PHASE2_C3_ORACLE_ONLY, 342, 'd72c7f45665807bca8d7e57e00421bd8'],
    ['A6_COMMITMENT1_ADD', PHASE2_A6_COMMITMENT1_ADD, 133, 'e2214ca6a1d70bab66cd17abf1d04fc0'],
    ['A6_COMMITMENT9_NEW', PHASE2_A6_COMMITMENT9_NEW, 62, '170e9ff4c722ccba58069410b3e6d69d'],
    ['A6_COMMITMENT15_ADD', PHASE2_A6_COMMITMENT15_ADD, 125, '29ed061dd79a351d44a046c0098d6188'],
  ];
  for (const [id, text, bytesLf, md5] of expected) {
    assert.equal(Buffer.byteLength(text, 'utf8'), bytesLf, `${id} byte length mismatch`);
    assert.equal(md5Lf(text), md5, `${id} MD5 mismatch`);
    assert.equal(text.includes('\r'), false, `${id} must not contain CR`);
  }

  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.debatersEntriesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.concedeByCountEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.acknowledgmentEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementHeldAgainstGradesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.violationStatementsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.studentViewEnabled, false);
});

test('Slice (c) Test 2: A6 Commitments 1/9/15 + S6 Commitment 4 land in exact Commitment sections in BOTH POSTURE_PART2 and JUDGE_ENFORCER_JAGR (0-byte diff when OFF)', () => {
  // 0-byte diff when OFF
  assert.equal(getPhase2CommitmentsText(false, false, false), POSTURE_PART2);
  assert.equal(buildPanelPosturePrompt(false, false, false, false), PANEL_POSTURE_PROMPT);
  assert.equal(getPhase2EnforcerJagrText(false, false, false), JUDGE_ENFORCER_JAGR);

  const rounds = { CR1: 'D1', DR1: 'C1' };
  assert.equal(buildEnforcerSystemPrefix(rounds), buildEnforcerSystemPrefix(rounds, undefined));
  assert.equal(
    buildEnforcerSystemPrefix(rounds),
    buildEnforcerSystemPrefix(rounds, {
      statementHeldAgainstGradesEnabled: false,
      concedeByCountEnabled: false,
      acknowledgmentEnabled: false,
    }),
  );

  // With two approvers for an OVERRIDE the same two places hold the sentences that name both approvals.
  const two = overrideTwoApproversEnabled();
  const c1Add = two ? TWO_APPROVERS_COMMITMENT1_ADD : PHASE2_A6_COMMITMENT1_ADD;
  const c15Add = two ? TWO_APPROVERS_COMMITMENT15_ADD : PHASE2_A6_COMMITMENT15_ADD;
  // Verify A6_COMMITMENT15_ADD lands inside Commitment 15 (strictly NOT Commitment 14!)
  for (const [label, patched] of [
    ['POSTURE_PART2', getPhase2CommitmentsText(true, true, true)],
    ['JUDGE_ENFORCER_JAGR', getPhase2EnforcerJagrText(true, true, true)],
  ] as const) {
    const idxC14 = patched.indexOf('### Commitment 14.');
    const idxC15 = patched.indexOf('### Commitment 15.');
    const idxC16 = patched.indexOf('### Commitment 16.');
    const idxA6C15 = patched.indexOf(c15Add);
    assert.ok(idxC14 > 0 && idxC15 > idxC14 && idxC16 > idxC15, `${label}: missing Commitment 14/15/16 headings`);
    assert.ok(
      idxA6C15 > idxC15 && idxA6C15 < idxC16,
      `${label}: A6_COMMITMENT15_ADD must land inside Commitment 15 (not Commitment 14)`,
    );
    assert.ok(patched.includes(c1Add), `${label}: missing A6 Commitment 1`);
    assert.ok(patched.includes(PHASE2_A6_COMMITMENT9_NEW), `${label}: missing A6 Commitment 9`);
    assert.equal(patched.includes(PHASE2_A6_COMMITMENT9_OLD), false, `${label}: old Commitment 9 still present`);
  }

  // Enforcer builders propagate Phase II flags when ON and stay byte-identical when OFF
  const onFlags = {
    statementHeldAgainstGradesEnabled: true,
    concedeByCountEnabled: true,
    acknowledgmentEnabled: true,
  };
  const jeOff = buildJudgeEnforcerMessages(rounds, 'ITEM 1');
  const jeOn = buildJudgeEnforcerMessages(rounds, 'ITEM 1', null, onFlags);
  assert.equal(jeOff[0].content.includes(c15Add), false);
  assert.ok(jeOn[0].content.includes(c15Add));

  const fuOff = buildEnforcerFollowupMessages('ITEM K1');
  const fuOn = buildEnforcerFollowupMessages('ITEM K1', onFlags);
  assert.equal(fuOff[0].content.includes(c1Add), false);
  assert.ok(fuOn[0].content.includes(c1Add));

  const rrOff = buildRereadMessages(rounds, 'ITEM R1');
  const rrOn = buildRereadMessages(rounds, 'ITEM R1', onFlags);
  assert.equal(rrOff[0].content.includes(PHASE2_A6_COMMITMENT9_NEW), false);
  assert.ok(rrOn[0].content.includes(PHASE2_A6_COMMITMENT9_NEW));
});

test('Slice (c) Test 3: B1 + B2 injected into Call 1, Call 2, Central Enforcer, and Final Oversight when concedeByCountEnabled=true and omitted when false', () => {
  const checklist: CanonicalChecklist = {
    defender_links: [{ id: 'D1', text: 'Seed of David', is_keystone: true }],
    challenger_links: [{ id: 'C1', text: 'Virgin conception', is_keystone: false }],
    defender_pressed_verses: [],
    challenger_pressed_verses: [],
    collisions: [],
    challenger_keystone: { id: 'CK', text: 'No biological father', is_keystone: true },
  };
  const rounds = { CR1: 'D1. Seed.', DR1: 'C1. Virgin.' };

  // Call 1
  const c1Off = buildPhase2JudgeCall1Messages(
    { topic: 'Topic', rounds },
    checklist,
    { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: false },
  );
  const c1On = buildPhase2JudgeCall1Messages(
    { topic: 'Topic', rounds },
    checklist,
    { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true },
  );
  assert.equal(c1Off[0].content.includes(PHASE2_B1_BAD_TESTIMONY_RULE), false);
  assert.equal(c1Off[0].content.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE), false);
  assert.ok(c1On[0].content.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(c1On[0].content.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));

  // Call 2
  const c2Off = buildPhase2JudgeCall2UserPrompt([], {
    acknowledgmentEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    concedeByCountEnabled: false,
  });
  const c2On = buildPhase2JudgeCall2UserPrompt([], {
    acknowledgmentEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    concedeByCountEnabled: true,
  });
  assert.equal(c2Off.includes(PHASE2_B1_BAD_TESTIMONY_RULE), false);
  assert.equal(c2Off.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE), false);
  assert.ok(c2On.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(c2On.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));

  // Central Enforcer
  const ceOff = buildCentralEnforcerMessages(rounds, checklist, null, {
    noticeEnabled: true,
    concedeByCountEnabled: false,
  });
  const ceOn = buildCentralEnforcerMessages(rounds, checklist, null, {
    noticeEnabled: true,
    concedeByCountEnabled: true,
  });
  assert.equal(ceOff[0].content.includes(PHASE2_B1_BAD_TESTIMONY_RULE), false);
  assert.equal(ceOff[0].content.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE), false);
  assert.ok(ceOn[0].content.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(ceOn[0].content.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));

  // Final Oversight
  const foOff = buildFinalOversightMessages(rounds, [], [], null, {
    noticeEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: false,
    violationStatementsEnabled: false,
    differingAckNums: [],
    judgeAcksBySeat: {},
    readingViolationsToReview: [],
  });
  const foOn = buildFinalOversightMessages(rounds, [], [], null, {
    noticeEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: true,
    violationStatementsEnabled: false,
    differingAckNums: [],
    judgeAcksBySeat: {},
    readingViolationsToReview: [],
  });
  assert.equal(foOff[0].content.includes(PHASE2_B1_BAD_TESTIMONY_RULE), false);
  assert.equal(foOff[0].content.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE), false);
  assert.ok(foOn[0].content.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(foOn[0].content.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
});

test('Slice (c) Test 4: Debaters R1 system prompts -- B1+B2+C1 on BOTH sides, C3 on Oracle ONLY (NEVER Plain, Rulings 382/383/120), 0-byte diff when OFF', () => {
  // Orientation 1: Oracle Defender vs Plain Challenger
  const baseDefOracle = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8] Private guard.',
    conclusionsText: 'HELD CONCLUSIONS:\nC#76 Private conclusion.',
  });
  // Switch OFF -> exact 0-byte diff on BOTH sides
  assert.equal(
    applyPhase2DebaterSystemPrompt(baseDefOracle.dsys, 'oracle', false, ORACLE_OPERATOR_ANCHOR),
    baseDefOracle.dsys,
  );
  assert.equal(
    applyPhase2DebaterSystemPrompt(baseDefOracle.csys, 'plain', false, ORACLE_OPERATOR_ANCHOR),
    baseDefOracle.csys,
  );

  // Switch ON -> Oracle Defender gets B1 + B2 + C1 + C3 (inside operator anchors)
  const defOracleSysOn = applyPhase2DebaterSystemPrompt(baseDefOracle.dsys, 'oracle', true, ORACLE_OPERATOR_ANCHOR);
  assert.ok(defOracleSysOn.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(defOracleSysOn.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
  assert.ok(defOracleSysOn.includes(PHASE2_C1_DEBATERS_ADD));
  assert.ok(defOracleSysOn.includes(PHASE2_C3_ORACLE_ONLY));
  assert.ok(defOracleSysOn.endsWith('\n\n' + ORACLE_OPERATOR_ANCHOR));

  // Plain Challenger gets B1 + B2 + C1, and NEVER C3 or corpus
  const chalPlainSysOn = applyPhase2DebaterSystemPrompt(baseDefOracle.csys, 'plain', true, ORACLE_OPERATOR_ANCHOR);
  assert.ok(chalPlainSysOn.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(chalPlainSysOn.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
  assert.ok(chalPlainSysOn.includes(PHASE2_C1_DEBATERS_ADD));
  assert.equal(chalPlainSysOn.includes(PHASE2_C3_ORACLE_ONLY), false, 'Plain Challenger MUST NEVER receive C3_ORACLE_ONLY');
  assert.equal(chalPlainSysOn.includes('Private guard'), false);
  assert.equal(chalPlainSysOn.includes('Private conclusion'), false);

  // Orientation 2 (Side Swap): Plain Defender vs Oracle Challenger
  const baseChalOracle = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8] Private guard.',
    conclusionsText: 'HELD CONCLUSIONS:\nC#76 Private conclusion.',
  });
  const defPlainSysOn = applyPhase2DebaterSystemPrompt(baseChalOracle.dsys, 'plain', true, ORACLE_OPERATOR_ANCHOR);
  const chalOracleSysOn = applyPhase2DebaterSystemPrompt(baseChalOracle.csys, 'oracle', true, ORACLE_OPERATOR_ANCHOR);
  // Plain Defender gets B1 + B2 + C1, and NEVER C3
  assert.ok(defPlainSysOn.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(defPlainSysOn.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
  assert.ok(defPlainSysOn.includes(PHASE2_C1_DEBATERS_ADD));
  assert.equal(defPlainSysOn.includes(PHASE2_C3_ORACLE_ONLY), false, 'Plain Defender MUST NEVER receive C3_ORACLE_ONLY');
  // Oracle Challenger gets B1 + B2 + C1 + C3
  assert.ok(chalOracleSysOn.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
  assert.ok(chalOracleSysOn.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
  assert.ok(chalOracleSysOn.includes(PHASE2_C1_DEBATERS_ADD));
  assert.ok(chalOracleSysOn.includes(PHASE2_C3_ORACLE_ONLY));
  assert.ok(chalOracleSysOn.endsWith('\n\n' + ORACLE_OPERATOR_ANCHOR));
});

test('Slice (c) Test 5: Trap #1 formatEntryLayersFromCard resolves leading KJV refs & Strongs lexicon lines cleanly', () => {
  const kjvMap = new Map<string, string>([
    ['Matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream...'],
    ['1 Corinthians 7:5', 'Defraud ye not one the other, except it be with consent for a time...'],
    ['Psalms 132:11', 'The LORD hath sworn in truth unto David; he will not turn from it...'],
  ]);
  const lexMap = new Map<string, string>([
    ['G1080', 'G1080 gennao -- to procreate (properly, of the father, but by extension of the mother)'],
  ]);

  const card = makeCard({
    l1_verse: 'Matthew 1:20 "that which is conceived in her..."',
    l2_lexicon: {
      strong: 'G01080 (gennao)',
      served_gloss_check: 'MATCHES_SHEET',
      served_gloss_snippet: 'short snippet',
    },
    l3_support: '1 Corinthians 7:5 "come together", Psalm 132:11 "fruit of thy body"',
    establishment: 'Takes the matter in dispute as given.',
  });

  const layers = formatEntryLayersFromCard(card, kjvMap, lexMap);
  assert.equal(
    layers.l1,
    'Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream..."',
  );
  assert.equal(
    layers.l2,
    'G1080 gennao -- to procreate (properly, of the father, but by extension of the mother)',
  );
  assert.ok(layers.l3.includes('1 Corinthians 7:5: "Defraud ye not one the other'));
  assert.ok(layers.l3.includes('Psalms 132:11: "The LORD hath sworn in truth unto David'));
  assert.equal(layers.l4, 'Takes the matter in dispute as given.');

  const noneCard = makeCard({
    l1_verse: 'NONE_CITED',
    l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
    l3_support: 'NONE_CITED',
    establishment: 'No verse laid.',
  });
  const noneLayers = formatEntryLayersFromCard(noneCard, kjvMap, lexMap);
  assert.equal(noneLayers.l1, 'NOT LAID');
  assert.equal(noneLayers.l2, 'NOT LAID');
  assert.equal(noneLayers.l3, 'NOT LAID');
  assert.equal(noneLayers.l4, 'No verse laid.');
});

test('Slice (c) Test 6: C2 formatDebaterOpenEntriesBlock enforces strict side & OPEN isolation, class labels, count tails (1/2/3+), R3 vs R4, and NONE case', () => {
  const kjvMap = new Map<string, string>([
    ['Matthew 1:20', 'But while he thought on these things...'],
    ['Romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
  ]);
  const lexMap = new Map<string, string>([
    ['G1080', 'G1080 gennao -- to procreate'],
  ]);

  const ledger: Phase2LedgerEntry[] = [
    // Defender OPEN #1 (CLASS 1)
    makeEntry({
      num: 1,
      side: 'DEFENDER',
      round: 'CR1',
      link_id: 'D1',
      quote: 'Defender circular claim.',
      class: 'CLASS 1',
      status: 'OPEN',
      count: 1,
      laid_in_rounds: ['CR1'],
      laid_line_positions: [10],
    }),
    // Defender WITHDRAWN (cured, stays at count=1, MUST NOT appear as open line, MUST count toward COUNT)
    makeEntry({
      num: 2,
      side: 'DEFENDER',
      round: 'CR2',
      link_id: 'D2',
      quote: 'Defender withdrawn claim.',
      class: 'CLASS 2',
      status: 'WITHDRAWN',
      count: 1,
      laid_in_rounds: ['CR2'],
      laid_line_positions: [20],
    }),
    // Defender ANSWERED (cleared, count=0, MUST NOT appear)
    makeEntry({
      num: 3,
      side: 'DEFENDER',
      round: 'CR2',
      link_id: 'D2',
      quote: 'Defender answered claim.',
      class: 'CLASS 3',
      status: 'ANSWERED',
      count: 0,
    }),
    // Defender DISPUTED (MUST NOT appear)
    makeEntry({
      num: 4,
      side: 'DEFENDER',
      round: 'CR2',
      link_id: 'D2',
      quote: 'Defender disputed claim.',
      class: 'CLASS 4',
      status: 'DISPUTED',
      dispute_kind: 'ENTRY_MISMATCH',
      count: 0,
    }),
    // Challenger OPEN (MUST NEVER appear in Defender's block!)
    makeEntry({
      num: 5,
      side: 'CHALLENGER',
      round: 'DR1',
      link_id: 'C1',
      quote: 'Challenger secret open claim.',
      class: 'CLASS 3',
      status: 'OPEN',
      count: 1,
      card: makeCard({ l1_verse: 'Romans 1:3', l3_support: 'NONE_CITED', establishment: 'Outside gloss.' }),
    }),
  ];

  const state = makeMinimalDashboardState(ledger);

  // Defender R3: count = 2 (1 OPEN + 1 WITHDRAWN), only 1 OPEN line printed, count=2 warning tail, NO R4 sentence
  const defR3 = formatDebaterOpenEntriesBlock(state, 'DEFENDER', 3, kjvMap, lexMap);
  assert.ok(defR3.startsWith('YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown.'));
  assert.ok(defR3.includes('[CR1] "Defender circular claim." | circular | LINK D1 | counts 1'));
  assert.ok(defR3.includes('[L1] Matthew 1:20: "But while he thought on these things..."'));
  assert.ok(defR3.includes('[L2] G1080 gennao -- to procreate'));
  assert.equal(defR3.includes('Defender withdrawn claim.'), false, 'WITHDRAWN entry must not be listed as OPEN');
  assert.equal(defR3.includes('Defender answered claim.'), false, 'ANSWERED entry must not be listed');
  assert.equal(defR3.includes('Defender disputed claim.'), false, 'DISPUTED entry must not be listed');
  assert.equal(defR3.includes('Challenger secret open claim.'), false, 'Opponent entry MUST NEVER leak');
  assert.ok(defR3.includes('COUNT: 2 of 2 allowed. The next one concedes the link it stands on.'));
  assert.equal(
    defR3.includes('The lower layers are verses already laid, and responding to an entry is not a new answer.'),
    false,
    'Round 3 must NOT carry the Round 4 sentence',
  );

  // Defender R4 with 3rd count conceding LINK D3: carries count>=3 warning AND Round 4 extra sentence
  const ledger3: Phase2LedgerEntry[] = [
    ...ledger,
    makeEntry({
      num: 6,
      side: 'DEFENDER',
      round: 'CR3',
      link_id: 'D3',
      quote: 'Defender silent change claim.',
      class: 'CLASS 4',
      status: 'OPEN',
      count: 1,
      laid_in_rounds: ['CR3'],
      laid_line_positions: [30],
    }),
  ];
  const defR4 = formatDebaterOpenEntriesBlock(makeMinimalDashboardState(ledger3), 'DEFENDER', 4, kjvMap, lexMap);
  assert.ok(defR4.includes('[CR3] "Defender silent change claim." | silent change | LINK D3 | counts 1'));
  assert.ok(
    defR4.includes(
      'COUNT: 3 of 2 allowed. LINK D3 is conceded unless entries are cleared until the count is 2. A withdrawal, a narrowing or a layer added now clears none.',
    ),
  );
  assert.ok(
    defR4.endsWith('The lower layers are verses already laid, and responding to an entry is not a new answer.'),
  );

  // Challenger R3: sees ONLY Challenger OPEN (outside sense) with COUNT: 1 of 2 allowed.
  const chalR3 = formatDebaterOpenEntriesBlock(state, 'CHALLENGER', 3, kjvMap, lexMap);
  assert.ok(chalR3.includes('[DR1] "Challenger secret open claim." | outside sense | LINK C1 | counts 1'));
  assert.equal(chalR3.includes('Defender circular claim.'), false);
  assert.ok(chalR3.includes('COUNT: 1 of 2 allowed.'));
  assert.equal(chalR3.includes('The next one concedes'), false);

  // Empty OPEN entries for a side -> exact NONE line
  const emptyDef = formatDebaterOpenEntriesBlock(makeMinimalDashboardState([ledger[4]]), 'DEFENDER', 3, kjvMap, lexMap);
  assert.equal(emptyDef, 'YOUR OPEN ENTRIES: NONE.');

  // applyPhase2DebaterRoundUserPrompt injects open_entries ONLY on D3/C3/D4/C4, NEVER on D1/C1/D2/C2
  const commonPromptInput = {
    topic: 'Topic',
    dpos: 'dpos',
    cpos: 'cpos',
    isOracle: false,
    rounds: { CR1: 'r1', DR1: 'r1', CR2: 'r2', DR2: 'r2', CR3: 'r3', DR3: 'r3', CR4: 'r4' },
  };
  for (const rk of ['D1', 'C1', 'D2', 'C2'] as const) {
    const base = buildRoundUserPrompt({ ...commonPromptInput, roundKey: rk });
    const out = applyPhase2DebaterRoundUserPrompt(base, rk, 'YOUR OPEN ENTRIES: NONE.');
    assert.equal(out, base, `${rk} must never include YOUR OPEN ENTRIES`);
  }
  for (const rk of ['D3', 'C3', 'D4', 'C4'] as const) {
    const base = buildRoundUserPrompt({ ...commonPromptInput, roundKey: rk });
    const out = applyPhase2DebaterRoundUserPrompt(base, rk, 'YOUR OPEN ENTRIES: NONE.');
    assert.ok(out.includes('YOUR OPEN ENTRIES: NONE.'), `${rk} must include open_entries when supplied`);
    assert.equal(
      applyPhase2DebaterRoundUserPrompt(base, rk, ''),
      base,
      `${rk} must have 0-byte diff when open_entries absent`,
    );
  }
});

test('Slice (c) Test 7: End-to-end stageSingleRound (D1/C1/D3/C3/D4/C4) & stageSingleRoundRetry (D3B) wire B1+B2+C1[+C3] & C2 with strict isolation & 0-byte switch-OFF parity', async () => {
  const capturedCalls: Array<{ stage: string; messages: Array<{ role: string; content: string }> }> = [];

  const transports: OrchestratorTransports = {
    db: {
      readVersesByRefs: async refs =>
        refs.map(r => ({
          book: r.book,
          chapter: r.chapter,
          verse: r.verse,
          text:
            r.book === 'Matthew' && r.chapter === 1 && r.verse === 20
              ? 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream...'
              : r.book === 'Romans' && r.chapter === 1 && r.verse === 3
                ? 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'
                : `${r.book} ${r.chapter}:${r.verse} text.`,
        })),
      readVersesForTopic: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    } as unknown as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        capturedCalls.push({ stage: req.stage, messages: req.messages });
        return {
          text: 'LINK 1: SUPPORTED.\n[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L4] Standing on rows.',
          usage: { input_tokens: 100, output_tokens: 50 },
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    } as unknown as OrchestratorTransports['llm'],
  };

  const ledger: Phase2LedgerEntry[] = [
    makeEntry({
      num: 1,
      side: 'DEFENDER',
      round: 'CR1',
      link_id: 'D1',
      quote: 'Defender-only-open-bt-entry-XYZ.',
      class: 'CLASS 1',
      status: 'OPEN',
      count: 1,
      card: makeCard({ l1_verse: 'Matthew 1:20 "that which is conceived..."' }),
    }),
    makeEntry({
      num: 2,
      side: 'CHALLENGER',
      round: 'DR1',
      link_id: 'C1',
      quote: 'Challenger-only-open-bt-entry-ABC.',
      class: 'CLASS 2',
      status: 'OPEN',
      count: 1,
      card: makeCard({ l1_verse: 'Romans 1:3', l3_support: 'NONE_CITED', establishment: 'Unstated fact.' }),
    }),
  ];

  // 1. Switch OFF: D3 and C3 carry ZERO B1/B2/C1/C3 and ZERO YOUR OPEN ENTRIES
  const cpOff = makeBaseCheckpoint(false, ledger);
  await stageSingleRound(cpOff, transports, 'D3');
  await stageSingleRound(cpOff, transports, 'C3');
  assert.equal(capturedCalls[0].messages[0].content.includes('BAD TESTIMONY (both sides):'), false);
  assert.equal(capturedCalls[0].messages[capturedCalls[0].messages.length - 1].content.includes('YOUR OPEN ENTRIES'), false);
  assert.equal(capturedCalls[1].messages[0].content.includes('BAD TESTIMONY (both sides):'), false);
  assert.equal(capturedCalls[1].messages[capturedCalls[1].messages.length - 1].content.includes('YOUR OPEN ENTRIES'), false);

  capturedCalls.length = 0;

  // 2. Switch ON: D1, C1, D3, C3, D4, C4 (with Challenger cleared in C4)
  const cpOn = makeBaseCheckpoint(true, ledger);
  await stageSingleRound(cpOn, transports, 'D1');
  await stageSingleRound(cpOn, transports, 'C1');
  const afterD3 = await stageSingleRound(cpOn, transports, 'D3');
  await stageSingleRound(cpOn, transports, 'C3');
  await stageSingleRound(cpOn, transports, 'D4');

  const cpOnC4Empty = makeBaseCheckpoint(true, [ledger[0]]);
  await stageSingleRound(cpOnC4Empty, transports, 'C4');

  const byStage = new Map(capturedCalls.map(c => [c.stage, c]));

  // The words each seat reads are its own fixed file (phase324).
  const oracleRules = addedTextsOf('defender', 'oracle').STANDING_RULES;
  const plainRules = String(addedTextsOf('challenger', 'plain').STANDING_RULES_PAGE_WITHOUT_DD2);
  // D1 (Oracle Defender): B1+B2+C1+C3 in system, ZERO YOUR OPEN ENTRIES in user
  const d1Sys = byStage.get('ROUND_D1')!.messages[0].content;
  const d1User = byStage.get('ROUND_D1')!.messages[byStage.get('ROUND_D1')!.messages.length - 1].content;
  assert.ok(d1Sys.includes(oracleRules));
  assert.ok(d1Sys.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
  assert.ok(d1Sys.includes(PHASE2_C1_DEBATERS_ADD));
  assert.equal(d1User.includes('YOUR OPEN ENTRIES'), false);

  // C1 (Plain Challenger): B1+B2+C1 in system, NEVER C3, ZERO YOUR OPEN ENTRIES in user
  const c1Sys = byStage.get('ROUND_C1')!.messages[0].content;
  const c1User = byStage.get('ROUND_C1')!.messages[byStage.get('ROUND_C1')!.messages.length - 1].content;
  assert.ok(c1Sys.includes(plainRules));
  assert.ok(c1Sys.includes(PHASE2_B2_KEYSTONE_CONCEDE_RULE));
  // The plain page of the round holds no DD-2, so the line names none (A7 of Part 11, Wall 19827 A).
  assert.ok(c1Sys.includes(PHASE2_C1_DEBATERS_ADD_WITHOUT_DD2) && !c1Sys.includes(PHASE2_C1_DEBATERS_ADD));
  assert.equal(c1Sys.includes(ORACLE_ONLY_START), false);
  assert.equal(c1User.includes('YOUR OPEN ENTRIES'), false);

  // D3 (Oracle Defender): own OPEN entry with hydrated KJV verse text + served lexicon, ZERO Challenger entry, NO R4 sentence
  const d3User = byStage.get('ROUND_D3')!.messages[byStage.get('ROUND_D3')!.messages.length - 1].content;
  assert.ok(d3User.includes('YOUR OPEN ENTRIES. Each line below is your own words'));
  assert.ok(d3User.includes('[CR1] "Defender-only-open-bt-entry-XYZ." | circular | LINK D1 | counts 1'));
  assert.ok(d3User.includes('Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream..."'));
  assert.ok(d3User.includes('G1080 gennao -- to procreate'));
  assert.equal(d3User.includes('Challenger-only-open-bt-entry-ABC.'), false);
  assert.equal(d3User.includes('The lower layers are verses already laid'), false);

  // C3 (Plain Challenger): own OPEN entry ONLY, ZERO Defender entry, ZERO corpus leakage
  const c3User = byStage.get('ROUND_C3')!.messages[byStage.get('ROUND_C3')!.messages.length - 1].content;
  assert.ok(c3User.includes('[DR1] "Challenger-only-open-bt-entry-ABC." | unstated fact | LINK C1 | counts 1'));
  assert.ok(c3User.includes('Romans 1:3: "Concerning his Son Jesus Christ our Lord'));
  assert.equal(c3User.includes('Defender-only-open-bt-entry-XYZ.'), false);
  assert.equal(c3User.includes('Secret DG-8'), false);
  assert.equal(c3User.includes('Secret Sight 32'), false);
  assert.equal(c3User.includes(ORACLE_ONLY_START), false);

  // D4: includes R4 extra sentence
  const d4User = byStage.get('ROUND_D4')!.messages[byStage.get('ROUND_D4')!.messages.length - 1].content;
  assert.ok(d4User.includes('The lower layers are verses already laid, and responding to an entry is not a new answer.'));

  // C4 with 0 Challenger OPEN entries -> YOUR OPEN ENTRIES: NONE.
  const c4User = byStage.get('ROUND_C4')!.messages[byStage.get('ROUND_C4')!.messages.length - 1].content;
  assert.ok(c4User.includes('YOUR OPEN ENTRIES: NONE.'));
  assert.equal(c4User.includes('Defender-only-open-bt-entry-XYZ.'), false);

  // 3. stageSingleRoundRetry (D3B) preserves B1+B2+C1+C3 system prompt AND YOUR OPEN ENTRIES in retry messages
  const d3Msgs = byStage.get('ROUND_D3')!.messages;
  const cpRetry: DebateCheckpoint = {
    ...cpOn,
    prompt_lock: afterD3.prompt_lock,
    stage_cursor: 'ROUND_D3B',
    pending_round_retry: {
      round_key: 'D3',
      map_key: 'CR3',
      side: 'defender',
      next_stage: 'ROUND_C3',
      first_text: 'Draft D3 needing retry.',
      user_prompt: d3User,
      call_messages: d3Msgs,
      retry_user_msg: { role: 'user', content: 'Please fix formatting.' },
      side_hist: [],
      sheet_rows: [],
      l2_sheet_text: '',
      resend_reasons: ['PIN'],
      lay_suppressed: false,
      lay_check: { pass: true, hits: [] },
      bar_check: { pass: true, hits: [] },
      pin_misses: ['Matthew 1:18'],
      round_audit_notes: [],
      presses: [],
      grants: [],
    },
  };
  await stageSingleRoundRetry(cpRetry, transports, 'D3');
  const d3bCall = capturedCalls.find(c => c.stage === 'ROUND_D3B');
  assert.ok(d3bCall, 'ROUND_D3B should have been called');
  assert.ok(d3bCall!.messages[0].content.includes('BAD TESTIMONY (both sides):'));
  assert.ok(d3bCall!.messages[0].content.includes(ORACLE_ONLY_START));
  assert.ok(d3bCall!.messages.some(m => m.content.includes('YOUR OPEN ENTRIES. Each line below is your own words')));
});
