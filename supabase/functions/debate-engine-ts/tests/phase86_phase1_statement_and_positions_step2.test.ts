import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildKeystoneVsGrantsEntries,
  DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT,
  DASHBOARD_ADMIN_STEP1_PROMPT_SLOT,
  DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT,
  DASHBOARD_JUDGE_HEADER_SLOT,
  DASHBOARD_KEYSTONE_QUESTION_SLOT,
  DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  evaluatePhase1DashboardOutcome,
  evaluatePhase1StatementReport,
  formatDashboardPartABlock,
  formatDashboardPartBBlock,
  PHASE1_POSITIONS_HEADER_A,
  PHASE1_POSITIONS_KEYSTONE_QUESTION_B,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  extractStatementRecordVerseRefs,
  mergeStatementEntries,
  parseJudgeLedgerJson,
  parseStatementOnlyJson,
  renderLedgerMarkdown,
  validateJudgeLedger,
  validateJudgeStatement,
  type JudgeStatementEntry,
} from '../core/verdict_ledger.ts';
import {
  buildStatementRetryUserPrompt,
  buildVerdictLedgerJudgeMessages,
  PHASE1_POSITIONS_REASON_RULE_C,
  PHASE1_STATEMENT_COMPACTNESS_S2,
  PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4,
  PHASE1_STATEMENT_RETRY_PROMPT_S5,
  PHASE1_STATEMENT_RULE1_OPENING_S3,
  PHASE1_STATEMENT_RULE_S1,
} from '../prompts/panel_prompts.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import { stageBadTestimonyDashboard } from '../orchestrator/stages_dashboard.ts';
import {
  buildWaveBjKjvCheckFn,
  runWaveBjStatementRetryForOutcomes,
  stageAltCure,
  stagePanelBuild,
  stagePanelCuring,
  stagePanelDashboardSignOffRetry,
  stagePanelJudging,
  stagePanelReserveSub,
  stagePanelStatementRetry,
} from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');

function loadStoredCheckpoint(
  runKey: 'ts64' | 'ts65' | 'ts69' | 'ts70' | 'ts74' | 'ts75' | 'ts76',
): DebateCheckpoint {
  const p = path.join(REPO_ROOT, 'inputs', runKey, 'checkpoint.json');
  const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as unknown;
  const raw = (Array.isArray(parsed) ? parsed[0] : parsed) as DebateCheckpoint & {
    checkpoint?: DebateCheckpoint;
  };
  return (raw && typeof raw === 'object' && raw.checkpoint ? raw.checkpoint : raw) as DebateCheckpoint;
}

function makeMockTransports(
  llmHandler: (req: LlmCallRequest) => Promise<LlmCallResponse>,
): OrchestratorTransports {
  return {
    llm: { call: llmHandler },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 999, ok: true }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({}),
      recordPanelSubstitution: async () => ({}),
      recordPanelAlternates: async () => ({}),
      recordEnforcerLog: async () => {},
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER PREVAILS' }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'mock-file', name: 'mock.md' }),
    },
  };
}

function firstNonEmptyLine(roundText: string | null | undefined, minLen = 25): string {
  for (const raw of String(roundText || '').split(/\r?\n/)) {
    const t = raw.trim();
    if (t.length >= minLen && !t.startsWith('#') && !/^-{3,}$/.test(t)) return t;
  }
  return String(roundText || '').trim().split(/\r?\n/)[0]?.trim() || '';
}

function secondNonEmptyLine(roundText: string | null | undefined, exclude: string, minLen = 25): string {
  for (const raw of String(roundText || '').split(/\r?\n/)) {
    const t = raw.trim();
    if (t.length >= minLen && t !== exclude && !t.startsWith('#') && !/^-{3,}$/.test(t)) return t;
  }
  return exclude;
}

function buildValidStatementForCheckpoint(cp: DebateCheckpoint, variant = 0): JudgeStatementEntry[] {
  const cr1LineA = firstNonEmptyLine(cp.rounds.CR1);
  const cr2LineA = firstNonEmptyLine(cp.rounds.CR2);
  const cr2LineB = secondNonEmptyLine(cp.rounds.CR2, cr2LineA);
  const dr1LineA = firstNonEmptyLine(cp.rounds.DR1);
  const dr2LineA = firstNonEmptyLine(cp.rounds.DR2);
  const dr2LineB = secondNonEmptyLine(cp.rounds.DR2, dr2LineA);

  return [
    {
      side: 'DEFENDER',
      point: 'STRONGEST',
      round: variant === 0 ? 'CR1' : 'CR2',
      line: variant === 0 ? cr1LineA : cr2LineA,
      layers: {
        l1: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
        l2: 'G1080 gennao as laid in the record.',
        l3: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
        l4: 'Grounded on L1-L3 laid in the debate record.',
      },
    },
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      round: 'CR2',
      line: variant === 0 ? cr2LineA : cr2LineB,
      layers: {
        l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
        l2: 'NOT LAID',
        l3: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
        l4: 'Pressed hardest by the opposing side; evaluated strictly on L1 and L3.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'STRONGEST',
      round: variant === 0 ? 'DR1' : 'DR2',
      line: variant === 0 ? dr1LineA : dr2LineA,
      layers: {
        l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
        l2: 'G4690 sperma as laid in the record.',
        l3: '2 Samuel 7:12 "which shall proceed out of thy bowels"',
        l4: 'Strongest textual anchor raised in Challenger rounds from L1-L3.',
      },
    },
    {
      side: 'CHALLENGER',
      point: 'WEAKEST',
      round: 'DR2',
      line: variant === 0 ? dr2LineA : dr2LineB,
      layers: {
        l1: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
        l2: 'NOT LAID',
        l3: 'Matthew 1:18 "before they came together, she was found with child"',
        l4: 'Weakest point because L1 and L3 leave the sequence contested.',
      },
    },
  ];
}

/** Two layers of the side's own words, as a judge names them since data integrity is asked for. */
const restsOn = (l1: string, l3: string) => [
  { tag: 'L1', words: l1, leads_to: 'These words lead to the claim of the link.' },
  { tag: 'L3', words: l3, leads_to: 'These words bear the same claim out.' },
];

/** The claim of a link in two halves, for its two layers. */
const halves = (claim: string): ReturnType<typeof restsOn> => {
  const words = claim.replace(/["\u201c\u201d]/g, '').split(/\s+/);
  const mid = Math.ceil(words.length / 2);
  return restsOn(words.slice(0, mid).join(' '), words.slice(mid).join(' '));
};

function buildCleanLedgerPayload(cp: DebateCheckpoint, statement?: JudgeStatementEntry[]): Record<string, unknown> {
  const cl = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const base: Record<string, unknown> = {
    links: [
      ...cl.defender_links.map(l => ({
        id: l.id,
        side: 'DEFENDER',
        status: 'STANDS',
        rests_on: halves(l.claim),
        ...(l.is_keystone ? { reason: 'Evaluated all laid lines and charges on the page.' } : {}),
      })),
      ...cl.challenger_links.map(l => ({
        id: l.id,
        side: 'CHALLENGER',
        status: 'STANDS',
        rests_on: halves(l.claim),
        ...(l.is_keystone ? { reason: 'Evaluated all laid lines and charges on the page.' } : {}),
      })),
    ],
    answer_checks: cl.pressed_verses.map(v => ({
      id: v.id,
      side: v.side,
      verse: v.verse,
      grade: 'MEETS',
    })),
    collisions: cl.collisions.map(c => ({
      id: c.id,
      def_link: c.def_link,
      chal_link: c.chal_link,
      verse: c.verse,
      grade: 'UNDERDETERMINED',
      reason: `Pressed ${c.verse} and answering witness remain open.`,
    })),
  };
  if (statement !== undefined) {
    return { statement, ...base };
  }
  return base;
}

test('P86-1 (WALL-16732 CHAR-FOR-CHAR): Exact operator-approved S1..S5 and A, B, C wording parity + Part B slots strictly empty', () => {
  const EXACT_S1 =
    'THE STATEMENT (`statement`), written before any grade. For each side, name its strongest point and its weakest point in this debate. Each point quotes one line of that side whole, with its round tag, and gives `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your conclusion why the point is strong or weak, resting on at least two of the lower layers shown. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. That no quoted row states an [L4] is no ground for a weak point. Where you find no weak point on a side, quote the line the other side pressed hardest, whole with its round tag, and say in `l4` why it does not weaken that side. The statement is not a grade, changes no grade and names no side as holding.';
  const EXACT_S2 =
    'THE STATEMENT always carries `layers`, and the field lengths for `layers` apply to it.';
  const EXACT_S3 =
    'Emit THE STATEMENT and ONLY atomic grades in strict JSON';
  const EXACT_S4 =
    '"statement":[{"side":"DEFENDER","point":"STRONGEST","round":"CR1","line":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}],';
  const EXACT_S5 =
    'Correct ONLY the statement entries listed above and return the strict JSON object {"statement":[...]} and nothing else. This correction changes no grade.';
  const EXACT_A =
    'THE POSITIONS. Every line below is quoted whole from the round shown. A line headed CHARGE is the other side\'s words, not a finding. The lines it quotes, each with its round tag, are the words of the side charged.';
  const EXACT_B =
    'For each keystone: which numbered line, if any, speaks or agrees against it? Answer in `reason` on that keystone\'s link, by the line number and the line quoted whole. Name each line headed CHARGE against that keystone by its number and say whether the line it quotes speaks or agrees against the keystone. If none does, quote the nearest line whole, with its number, and say why it does not, from the words of the two lines. Where no line is listed under a keystone, quote the nearest line from that side\'s rounds whole, with its round, and say why it does not. A line that this page missed may be named, quoted whole with its round.';
  const EXACT_C =
    'On a keystone given any other grade, the lines quoted in answer to THE POSITIONS are given whole.';

  assert.equal(PHASE1_STATEMENT_RULE_S1, EXACT_S1);
  assert.equal(PHASE1_STATEMENT_COMPACTNESS_S2, EXACT_S2);
  assert.equal(PHASE1_STATEMENT_RULE1_OPENING_S3, EXACT_S3);
  assert.equal(PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4, EXACT_S4);
  assert.equal(PHASE1_STATEMENT_RETRY_PROMPT_S5, EXACT_S5);
  assert.equal(PHASE1_POSITIONS_HEADER_A, EXACT_A);
  assert.equal(PHASE1_POSITIONS_KEYSTONE_QUESTION_B, EXACT_B);
  assert.equal(PHASE1_POSITIONS_REASON_RULE_C, EXACT_C);

  // Part A slots carry A & B; Draft 11 Slice (a) slots carry operator-approved P1..P3; Slice (b) Sign-Off slot stays ''!
  assert.equal(DASHBOARD_JUDGE_HEADER_SLOT, EXACT_A);
  assert.equal(DASHBOARD_KEYSTONE_QUESTION_SLOT, EXACT_B);
  assert.equal(DASHBOARD_ADMIN_STEP1_PROMPT_SLOT, PHASE2_READER_P1_PROMPT);
  assert.equal(DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT, PHASE2_BACKUP_P2_PROMPT);
  assert.equal(DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT, PHASE2_SENDBACK_P3_PROMPT);
  assert.equal(DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT, '');

  // All switches default strictly OFF
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partAEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partBEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enforceSignOffRetry, false);
  assert.equal(resolveBadTestimonyDashboardConfig(undefined).statementEnabled, false);

  // S4 forms valid JSON when spliced before `"links"`
  const parsedForm = JSON.parse(`{${PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4}"links":[]}`) as Record<string, unknown>;
  assert.ok(Array.isArray(parsedForm.statement));
  assert.equal((parsedForm.statement as unknown[]).length, 1);
});

test('P86-2 (SWITCH-OFF ZERO-DIFF + SWITCH-ON EXACT PLACEMENT): Default OFF produces exact a9630ae4b judge prompts; ON injects S1..S4, C, and Part A A+B cleanly', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const cl = ts76.canonical_checklist || extractCanonicalChecklist(ts76.rounds);

  // Switch OFF (default / explicit false)
  const msgsDefault = buildVerdictLedgerJudgeMessages(
    { topic: ts76.request.topic, rounds: ts76.rounds },
    cl,
  );
  const msgsExplicitOff = buildVerdictLedgerJudgeMessages(
    { topic: ts76.request.topic, rounds: ts76.rounds, statementEnabled: false, partAEnabled: false },
    cl,
  );
  assert.deepEqual(msgsDefault, msgsExplicitOff);
  assert.ok(!msgsDefault[0].content.includes(PHASE1_STATEMENT_RULE_S1));
  assert.ok(!msgsDefault[0].content.includes(PHASE1_STATEMENT_COMPACTNESS_S2));
  assert.ok(!msgsDefault[0].content.includes(PHASE1_STATEMENT_RULE1_OPENING_S3));
  assert.ok(!msgsDefault[0].content.includes('"statement":['));
  assert.ok(!msgsDefault[0].content.includes(PHASE1_POSITIONS_REASON_RULE_C));
  assert.ok(msgsDefault[0].content.includes('1. Emit ONLY atomic grades in strict JSON -- do NOT compute totals'));

  // Switch ON (statementEnabled=true, partAEnabled=true)
  const msgsOn = buildVerdictLedgerJudgeMessages(
    { topic: ts76.request.topic, rounds: ts76.rounds, statementEnabled: true, partAEnabled: true },
    cl,
  );
  const sysOn = msgsOn[0].content;
  assert.ok(sysOn.includes(`ATOMIC VERDICT LEDGER RULES (Wave BJ v0.73.3):\n${PHASE1_STATEMENT_RULE_S1}\n1. ${PHASE1_STATEMENT_RULE1_OPENING_S3} -- do NOT compute totals`));
  assert.ok(
    sysOn.includes(
      `Emit full four-layer fields ONLY on adverse grades (\`CONCEDED\`, \`UNFOOTED_L4\`, \`MISSES\`, \`DEFENDER_LINK_BROKEN\`, \`CHALLENGER_LINK_BROKEN\`). ${PHASE1_STATEMENT_COMPACTNESS_S2} REASON RULE:`,
    ),
  );
  assert.ok(
    sysOn.includes(
      `On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE the two quotes are given whole. ${PHASE1_POSITIONS_REASON_RULE_C} The rest of \`reason\` after those quotes:`,
    ),
  );
  assert.ok(sysOn.includes(`{${PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4}"links":[`));

  // Verify live stagePanelJudging builds switch-OFF prompts identical to buildVerdictLedgerJudgeMessages(default)
  const capturedOff: LlmCallRequest[] = [];
  const offTransports = makeMockTransports(async req => {
    capturedOff.push(req);
    return { text: JSON.stringify(buildCleanLedgerPayload(ts76)) };
  });
  const cpOffReady = await stagePanelBuild({
    ...ts76,
    bad_testimony_dashboard: null,
    panel_judgments: [],
    request: { ...ts76.request, bad_testimony_dashboard: undefined },
    stage_cursor: 'PANEL_BUILD',
  });
  await stagePanelJudging(cpOffReady, offTransports);
  assert.equal(capturedOff.length, 3);
  for (const req of capturedOff) {
    assert.ok(!req.messages[0].content.includes(PHASE1_STATEMENT_RULE_S1));
    assert.ok(!req.messages[0].content.includes(PHASE1_POSITIONS_REASON_RULE_C));
    assert.ok(!req.messages[req.messages.length - 1].content.includes('THE POSITIONS. Every line below'));
  }

  // Verify Part A + Statement ON delivers S1..S4 + C in system prompt and approved A+B Part A page in user message
  const capturedOn: LlmCallRequest[] = [];
  const onTransports = makeMockTransports(async req => {
    capturedOn.push(req);
    return { text: JSON.stringify(buildCleanLedgerPayload(ts76, buildValidStatementForCheckpoint(ts76, 0))) };
  });
  const cpDash = await stageBadTestimonyDashboard({
    ...ts76,
    panel_judgments: [],
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        statementEnabled: true,
      },
    },
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
  });
  assert.equal(cpDash.bad_testimony_dashboard?.status, 'PART_A_ONLY');
  assert.equal(cpDash.bad_testimony_dashboard?.prompts_status, 'PART_A_APPROVED_PART_B_PENDING');
  const cpOnBuild = await stagePanelBuild(cpDash);
  await stagePanelJudging(cpOnBuild, onTransports);
  assert.equal(capturedOn.length, 3);
  for (const req of capturedOn) {
    assert.ok(req.messages[0].content.includes(PHASE1_STATEMENT_RULE_S1));
    assert.ok(req.messages[0].content.includes(PHASE1_STATEMENT_COMPACTNESS_S2));
    assert.ok(req.messages[0].content.includes(PHASE1_STATEMENT_RULE1_OPENING_S3));
    assert.ok(req.messages[0].content.includes(PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4));
    assert.ok(req.messages[0].content.includes(PHASE1_POSITIONS_REASON_RULE_C));
    const lastUser = req.messages[req.messages.length - 1].content;
    assert.ok(lastUser.includes(PHASE1_POSITIONS_HEADER_A));
    assert.ok(lastUser.includes(PHASE1_POSITIONS_KEYSTONE_QUESTION_B));
  }
});

test('P86-3 (WALL-16719 Req 1): Independent statement parsing, validation (l2=NOT LAID allowed, quote check, 4 slots), grade parity, and Reconsideration/Oversight preservation', () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const cl = ts76.canonical_checklist || extractCanonicalChecklist(ts76.rounds);

  // Without statement -> exact parity (statement undefined, 0 defects)
  const rawNoStmt = JSON.stringify(buildCleanLedgerPayload(ts76));
  const parsedNoStmt = parseJudgeLedgerJson(rawNoStmt, cl);
  assert.ok(parsedNoStmt);
  assert.equal(parsedNoStmt.statement, undefined);
  assert.equal(validateJudgeLedger(parsedNoStmt, ts76.rounds, undefined, cl).valid, true);

  // With valid 4-slot statement -> parsed cleanly, grades & deriveSeatOutcome 100% identical
  const validStmt = buildValidStatementForCheckpoint(ts76, 0);
  const rawWithStmt = JSON.stringify(buildCleanLedgerPayload(ts76, validStmt));
  const parsedWithStmt = parseJudgeLedgerJson(rawWithStmt, cl);
  assert.ok(parsedWithStmt);
  assert.equal(parsedWithStmt.statement?.length, 4);
  assert.deepEqual(deriveSeatOutcome(parsedWithStmt), deriveSeatOutcome(parsedNoStmt));
  assert.deepEqual(parsedWithStmt.links, parsedNoStmt.links);
  assert.deepEqual(parsedWithStmt.answer_checks, parsedNoStmt.answer_checks);
  assert.deepEqual(parsedWithStmt.collisions, parsedNoStmt.collisions);

  // Statement validation accepts valid 4-slot statement including `l2 === "NOT LAID"`
  const valOk = validateJudgeStatement(parsedWithStmt.statement, ts76.rounds);
  assert.equal(valOk.valid, true, `Unexpected statement defects: ${JSON.stringify(valOk.defects)}`);
  assert.equal(valOk.defects.length, 0);

  // Statement validation catches missing slot, wrong-side round, fabricated line, missing l1/l2/l4
  const badStmt: JudgeStatementEntry[] = [
    {
      side: 'DEFENDER',
      point: 'STRONGEST',
      round: 'DR1', // wrong side round!
      line: firstNonEmptyLine(ts76.rounds.DR1),
      layers: { l1: 'no verse ref here', l2: '', l3: 'Luke 1:35', l4: '' },
    },
    {
      side: 'DEFENDER',
      point: 'WEAKEST',
      round: 'CR2',
      line: 'This completely fabricated line does not exist in CR2.',
      layers: { l1: 'Romans 1:3 "seed"', l2: 'NOT LAID', l3: '', l4: 'Weak point.' },
    },
  ];
  const valBad = validateJudgeStatement(badStmt, ts76.rounds);
  assert.equal(valBad.valid, false);
  const codes = valBad.defects.map(d => d.code);
  assert.ok(codes.includes('INVALID_ROUND_FOR_SIDE'));
  assert.ok(codes.includes('MISSING_L1'));
  assert.ok(codes.includes('MISSING_L2'));
  assert.ok(codes.includes('MISSING_L3'));
  assert.ok(codes.includes('MISSING_L4'));
  assert.ok(codes.includes('LINE_NOT_IN_ROUND'));
  assert.ok(codes.includes('MISSING_SLOT'));

  // Statement-only parser parses `{"statement":[...]}` without requiring links/answer_checks/collisions
  const onlyStmt = parseStatementOnlyJson(JSON.stringify({ statement: [validStmt[0]] }));
  assert.ok(onlyStmt);
  assert.equal(onlyStmt.length, 1);
  assert.equal(onlyStmt[0].side, 'DEFENDER');
  assert.equal(onlyStmt[0].point, 'STRONGEST');

  // Grader #5137 Defect 2: invalid/missing `side` or `point` MUST NOT silently coerce to DEFENDER/STRONGEST
  // and MUST NOT clobber a valid DEFENDER:STRONGEST slot during S5 merge!
  const bogusOnly = parseStatementOnlyJson(
    JSON.stringify({
      statement: [
        {
          side: 'BOGUS',
          point: 'WRONG',
          round: 'CR1',
          line: firstNonEmptyLine(ts76.rounds.CR1),
          layers: { l1: 'Matthew 1:20 "test"', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'bogus' },
        },
      ],
    }),
  );
  assert.equal(bogusOnly, null, 'All-invalid side/point entries in S5 reply must return null (MALFORMED_STATEMENT_JSON)');

  const mixedS5 = parseStatementOnlyJson(
    JSON.stringify({
      statement: [
        { side: '', point: '', round: 'CR1', line: 'SHOULD_NOT_OVERWRITE', layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'bad' } },
        validStmt[3],
      ],
    }),
  );
  assert.ok(mixedS5);
  assert.equal(mixedS5.length, 1);
  assert.equal(mixedS5[0].side, 'CHALLENGER');
  assert.equal(mixedS5[0].point, 'WEAKEST');
  const mergedNoClobber = mergeStatementEntries(validStmt, mixedS5);
  assert.equal(mergedNoClobber[0].line, validStmt[0].line, 'Valid DEFENDER:STRONGEST must never be clobbered by bogus side/point');

  // mergeStatementEntries merges partial S5 correction into prior statement
  const merged = mergeStatementEntries(badStmt, [validStmt[0], validStmt[1], validStmt[2], validStmt[3]]);
  assert.equal(validateJudgeStatement(merged, ts76.rounds).valid, true);

  // applyReconsiderationAndOversight preserves `ledger.statement`!
  const afterRecon = applyReconsiderationAndOversight(
    parsedWithStmt,
    'spark',
    { items: [] },
    [],
    [],
  );
  assert.equal(afterRecon.ledger.statement?.length, 4);
  assert.deepEqual(afterRecon.ledger.statement, parsedWithStmt.statement);
});

test('P86-4 (WALL-16719 Req 2): Dedicated non-disqualifying S5 statement-only retry path fires ONCE, merges partial fixes, and NEVER disqualifies or alters grades on S5 failure', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const validStmt = buildValidStatementForCheckpoint(ts76, 0);
  const faultyStmtSeat2: JudgeStatementEntry[] = [
    validStmt[0],
    {
      ...validStmt[1],
      line: 'Fabricated quote not found in CR2.',
    },
    validStmt[2],
    validStmt[3],
  ];

  const seatOrder = (ts76.seats?.judges || []).map(j => j.seat);
  assert.equal(seatOrder.length, 3);
  const [seat0, seat1, seat2] = seatOrder;

  const stmtRetryPrompts: Array<{ seat: string; prompt: string }> = [];
  const step2RetryCalls: string[] = [];

  const transports = makeMockTransports(async req => {
    if (req.stage === 'PANEL_JUDGING') {
      if (req.seat === seat0) {
        // Seat 0: clean 4-slot statement -> 0 S5 retries
        return { text: JSON.stringify(buildCleanLedgerPayload(ts76, validStmt)) };
      }
      if (req.seat === seat1) {
        // Seat 1: 1 faulty statement slot -> S5 fires once and succeeds with partial 1-slot JSON!
        return { text: JSON.stringify(buildCleanLedgerPayload(ts76, faultyStmtSeat2)) };
      }
      // Seat 2: missing statement entirely -> S5 fires once and STILL returns malformed garbage!
      return { text: JSON.stringify(buildCleanLedgerPayload(ts76)) };
    }
    if (req.stage === 'PANEL_STATEMENT_RETRY') {
      const lastUser = req.messages[req.messages.length - 1].content;
      stmtRetryPrompts.push({ seat: req.seat, prompt: lastUser });
      if (req.seat === seat1) {
        // Partial-slot return obeying S5 literally (NO links/answer_checks/collisions!)
        return { text: JSON.stringify({ statement: [validStmt[1]] }) };
      }
      // Seat 2 fails S5 with malformed non-JSON
      return { text: 'Sorry I cannot format JSON right now.' };
    }
    if (req.stage.includes('STEP2_RETRY')) {
      step2RetryCalls.push(req.seat);
    }
    return { text: '{}' };
  });

  const cpBuilt = await stagePanelBuild({
    ...ts76,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: false,
        partBEnabled: false,
        statementEnabled: true,
      },
    },
    stage_cursor: 'PANEL_BUILD',
  });

  const cpJudged = await stagePanelJudging(cpBuilt, transports);
  assert.equal(cpJudged.panel_judgments.length, 3);
  assert.equal(cpJudged.stage_cursor, 'PANEL_CURING');

  const preDerivedBySeat = new Map(cpJudged.panel_judgments.map(j => [j.seat, j.derived_outcome]));

  const cpCured = await stagePanelCuring(cpJudged, transports);
  // S-d: PANEL_CURING does NOT stack S5 inline; it transitions cleanly to dedicated PANEL_STATEMENT_RETRY!
  assert.equal(step2RetryCalls.length, 0);
  assert.equal(stmtRetryPrompts.length, 0, 'S-d: S5 must not run stacked inside PANEL_CURING');
  assert.equal(cpCured.stage_cursor, 'PANEL_STATEMENT_RETRY');

  const cpAfterStmt = await stagePanelStatementRetry(cpCured, transports);
  // Zero grade-ledger retries fired; S5 fired ONLY for seat1 and seat2 (NOT seat0)
  assert.equal(step2RetryCalls.length, 0);
  assert.equal(stmtRetryPrompts.length, 2);
  assert.deepEqual(
    stmtRetryPrompts.map(p => p.seat).sort(),
    [seat1, seat2].sort(),
  );
  for (const p of stmtRetryPrompts) {
    assert.ok(p.prompt.endsWith(`\n\n${PHASE1_STATEMENT_RETRY_PROMPT_S5}`), 'S-a: must end with verbatim S5');
    assert.ok(!p.prompt.includes('STATEMENT CHECK'), 'S-a: must have ZERO unapproved heading');
    assert.ok(!/\[[A-Z0-9_]{4,}\]/.test(p.prompt), 'S-a: must have ZERO internal defect code tokens');
  }

  // Verify buildStatementRetryUserPrompt S-a format: verbatim S1 clause + verbatim S5 tail, ZERO heading/codes
  const builtS5 = buildStatementRetryUserPrompt([
    { slot: 'DEFENDER:WEAKEST', code: 'LINE_NOT_IN_ROUND', reason: 'not in round' },
  ]);
  assert.ok(builtS5.startsWith('DEFENDER WEAKEST: '));
  assert.ok(builtS5.endsWith(`\n\n${PHASE1_STATEMENT_RETRY_PROMPT_S5}`));
  assert.ok(!builtS5.includes('LINE_NOT_IN_ROUND'));
  assert.ok(!builtS5.includes('STATEMENT CHECK'));

  const out0 = cpAfterStmt.panel_judgments.find(j => j.seat === seat0)!;
  const out1 = cpAfterStmt.panel_judgments.find(j => j.seat === seat1)!;
  const out2 = cpAfterStmt.panel_judgments.find(j => j.seat === seat2)!;

  // Seat 0: clean without retry; S-e whole statement printed in raw_text
  assert.equal(out0.removed, false);
  assert.equal(out0.statement_retry_used ?? false, false);
  assert.deepEqual(out0.statement_defects, []);
  assert.equal(out0.judge_statement?.length, 4);
  assert.ok(out0.raw_text.includes('THE STATEMENT'), 'S-e: raw_text must include THE STATEMENT whole');
  assert.ok(out0.raw_text.includes(validStmt[0].line));

  // Seat 1: S5 partial-slot reply merged cleanly with Pass-1's 3 valid slots + re-rendered in raw_text!
  assert.equal(out1.removed, false);
  assert.equal(out1.statement_retry_used, true);
  assert.deepEqual(out1.statement_defects, []);
  assert.equal(out1.judge_statement?.length, 4);
  assert.equal(validateJudgeStatement(out1.judge_statement, ts76.rounds).valid, true);
  assert.deepEqual(out1.derived_outcome, preDerivedBySeat.get(seat1));
  assert.ok(out1.raw_text.includes('THE STATEMENT'), 'S-e: re-rendered raw_text must include THE STATEMENT whole');
  assert.ok(out1.raw_text.includes(validStmt[1].line));

  // Seat 2: S5 failed, passive defect recorded, NEVER disqualified, 0 grades altered!
  assert.equal(out2.removed, false, 'S5 failure MUST NEVER disqualify a judge!');
  assert.equal(out2.statement_retry_used, true);
  assert.ok((out2.statement_defects?.length || 0) >= 1);
  assert.equal(out2.statement_defects?.[0].code, 'MALFORMED_STATEMENT_JSON');
  assert.deepEqual(out2.derived_outcome, preDerivedBySeat.get(seat2));
  assert.ok(
    cpAfterStmt.enforcer_log.some(
      l => l.seat === seat2 && l.rule === 'PHASE1-STATEMENT' && l.cure_status === 'RECORD-ONLY',
    ),
  );
  // Pipeline advances cleanly without bench sub or FAILED!
  assert.notEqual(cpAfterStmt.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.notEqual(cpAfterStmt.stage_cursor, 'FAILED');
});

test('P86-5 (WALL-16719 Req 3): Preserve first reply valid statement across grade-only retries (0 S5 needed); fire S5 afterward ONLY if statement still missing/faulty', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const validStmt = buildValidStatementForCheckpoint(ts76, 0);
  const cl = ts76.canonical_checklist || extractCanonicalChecklist(ts76.rounds);
  const [seat0, seat1, seat2] = (ts76.seats?.judges || []).map(j => j.seat);

  const stageCallsBySeat = new Map<string, string[]>();
  const recordStage = (seat: string, stage: string): void => {
    const arr = stageCallsBySeat.get(seat) || [];
    arr.push(stage);
    stageCallsBySeat.set(seat, arr);
  };

  // Helper to produce a Pass-1 payload with a deterministic Step-2 grade defect (`UNDECLARED_LINK_ID` on P1)
  const makeGradeDefectPayload = (stmt?: JudgeStatementEntry[]): Record<string, unknown> => {
    const base = buildCleanLedgerPayload(ts76, stmt);
    const cols = [...(base.collisions as Array<Record<string, unknown>>)];
    if (cols.length > 0) {
      cols[0] = {
        ...cols[0],
        def_link: 'D99',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: `${cl.collisions[0].verse} "exact words"`,
        quoted_answer: '',
        why_not_fit: '',
      };
    }
    return { ...base, collisions: cols };
  };

  const transports = makeMockTransports(async req => {
    recordStage(req.seat, req.stage);
    if (req.stage === 'PANEL_JUDGING') {
      if (req.seat === seat0) {
        // Case A: VALID Pass-1 statement + Step-2 grade defect!
        return { text: JSON.stringify(makeGradeDefectPayload(validStmt)) };
      }
      if (req.seat === seat1) {
        // Case B: MISSING Pass-1 statement + Step-2 grade defect!
        return { text: JSON.stringify(makeGradeDefectPayload(undefined)) };
      }
      // Seat 2: clean Pass-1 grades + valid statement
      return { text: JSON.stringify(buildCleanLedgerPayload(ts76, validStmt)) };
    }
    if (req.stage === 'PANEL_CURING_STEP2_RETRY') {
      // Grade-only retry returns ONLY `{links, answer_checks, collisions}` (NO `statement` key!)
      return { text: JSON.stringify(buildCleanLedgerPayload(ts76)) };
    }
    if (req.stage === 'PANEL_STATEMENT_RETRY') {
      // Case B S5 retry fills the missing statement afterward
      return { text: JSON.stringify({ statement: validStmt }) };
    }
    return { text: '{}' };
  });

  const cpBuilt = await stagePanelBuild({
    ...ts76,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: false,
        partBEnabled: false,
        statementEnabled: true,
      },
    },
    stage_cursor: 'PANEL_BUILD',
  });

  const cpJudged = await stagePanelJudging(cpBuilt, transports);
  // Both seat0 and seat1 have step2_pending_defects; seat0 already preserved Pass-1 statement!
  const j0Pre = cpJudged.panel_judgments.find(j => j.seat === seat0)!;
  assert.ok((j0Pre.step2_pending_defects?.length || 0) >= 1);
  assert.equal(j0Pre.judge_statement?.length, 4);

  const cpCured = await stagePanelCuring(cpJudged, transports);
  // S-d: PANEL_CURING runs grade retries first, then transitions to PANEL_STATEMENT_RETRY!
  assert.equal(cpCured.stage_cursor, 'PANEL_STATEMENT_RETRY');
  assert.deepEqual(stageCallsBySeat.get(seat0), ['PANEL_JUDGING', 'PANEL_CURING_STEP2_RETRY']);
  assert.deepEqual(stageCallsBySeat.get(seat1), ['PANEL_JUDGING', 'PANEL_CURING_STEP2_RETRY']);

  // Dispatch PANEL_STATEMENT_RETRY through runner stepDebate() (with done:false since ts76 is a stored completed checkpoint)
  const cpAfterStmt = await stepDebate({ ...cpCured, done: false }, transports);

  // Case A (seat0): grade retry ran, Pass-1 valid statement was PRESERVED, and 0 S5 calls were needed!
  assert.deepEqual(stageCallsBySeat.get(seat0), ['PANEL_JUDGING', 'PANEL_CURING_STEP2_RETRY']);
  const j0Post = cpAfterStmt.panel_judgments.find(j => j.seat === seat0)!;
  assert.equal(j0Post.removed, false);
  assert.equal(j0Post.judge_statement?.length, 4);
  assert.equal(j0Post.verdict_ledger?.statement?.length, 4);
  assert.deepEqual(j0Post.statement_defects, []);

  // Case B (seat1): grade retry ran FIRST, then S5 ran ONCE afterward in PANEL_STATEMENT_RETRY!
  assert.deepEqual(stageCallsBySeat.get(seat1), [
    'PANEL_JUDGING',
    'PANEL_CURING_STEP2_RETRY',
    'PANEL_STATEMENT_RETRY',
  ]);
  const j1Post = cpAfterStmt.panel_judgments.find(j => j.seat === seat1)!;
  assert.equal(j1Post.removed, false);
  assert.equal(j1Post.statement_retry_used, true);
  assert.equal(j1Post.judge_statement?.length, 4);
  assert.deepEqual(j1Post.statement_defects, []);
});

test('P86-6 (WALL-16715 PASSIVE REPORTING + ZERO VERDICT AUTHORITY): Detects missing/faulty statements, identical statements, opposite strong/weak calls, and unnamed keystone charges passively', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const stmtA = buildValidStatementForCheckpoint(ts76, 0);
  // Identical to stmtA:
  const stmtB = stmtA.map(e => ({ ...e, layers: { ...e.layers } }));
  // Opposite DEFENDER strong/weak call vs stmtA:
  const stmtC: JudgeStatementEntry[] = [
    { ...stmtA[1], point: 'STRONGEST' }, // names stmtA's WEAKEST as STRONGEST!
    { ...stmtA[0], point: 'WEAKEST' },   // names stmtA's STRONGEST as WEAKEST!
    stmtA[2],
    stmtA[3],
  ];

  const report = evaluatePhase1StatementReport(
    [
      { seat: 'spark', judge_statement: stmtA },
      { seat: 'sol', judge_statement: stmtB },
      { seat: 'chatgpt', judge_statement: stmtC },
      { seat: 'missing_seat', judge_statement: null },
    ],
    ts76.rounds,
  );
  assert.equal(report.has_findings, true);
  assert.ok(
    report.findings.some(f => f.kind === 'MISSING_OR_FAULTY_STATEMENT' && f.seats.includes('missing_seat')),
  );
  assert.ok(
    report.findings.some(
      f => f.kind === 'IDENTICAL_STATEMENT_ACROSS_JUDGES' && f.seats.includes('spark') && f.seats.includes('sol'),
    ),
  );
  assert.ok(
    report.findings.some(
      f =>
        f.kind === 'OPPOSITE_STRONG_WEAK_CALL' &&
        f.side === 'DEFENDER' &&
        f.seats.includes('spark') &&
        f.seats.includes('chatgpt'),
    ),
  );

  // Combined transcript section renders BOTH unnamed keystone charges AND statement passive findings
  const cpDash = await stageBadTestimonyDashboard({
    ...ts76,
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        statementEnabled: true,
      },
    },
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
  });
  const dash = cpDash.bad_testimony_dashboard!;
  const outcomesForRender = [
    {
      seat: 'spark',
      judge_statement: stmtA,
      verdict_ledger: {
        statement: stmtA,
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: 'Keystone stands.' }],
      },
    },
    {
      seat: 'sol',
      judge_statement: stmtB,
      verdict_ledger: {
        statement: stmtB,
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: 'Keystone stands.' }],
      },
    },
    {
      seat: 'chatgpt',
      judge_statement: stmtC,
      verdict_ledger: {
        statement: stmtC,
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: 'Keystone stands.' }],
      },
    },
  ];
  const p1Charges = evaluatePhase1DashboardOutcome(dash, outcomesForRender);
  assert.equal(p1Charges.phase1_failed, true);
  assert.ok(p1Charges.findings.some(f => f.trigger === 'PASSED_OVER_LAID_CHARGE'));

  const rendered = renderBadTestimonyDashboardTranscriptSection(dash, outcomesForRender, ts76.rounds);
  assert.ok(rendered.includes('### Phase I Read-Only Diagnostic Check'));
  assert.ok(rendered.includes('PASSED_OVER_LAID_CHARGE'));
  assert.ok(rendered.includes('#### Phase I Statement Passive Audit (zero standalone verdict authority)'));
  assert.ok(rendered.includes('IDENTICAL_STATEMENT_ACROSS_JUDGES'));
  assert.ok(rendered.includes('OPPOSITE_STRONG_WEAK_CALL'));

  // Grader #5137 Defect 1: standalone `statementEnabled=true` (`state === null` or `state.enabled === false`)
  // MUST still render `## Phase I Statement Passive Audit`, while disabled runs with NO statements still return `''`!
  const standaloneRendered = renderBadTestimonyDashboardTranscriptSection(null, outcomesForRender, ts76.rounds);
  assert.ok(standaloneRendered.includes('## Phase I Statement Passive Audit'));
  assert.ok(standaloneRendered.includes('IDENTICAL_STATEMENT_ACROSS_JUDGES'));
  assert.ok(standaloneRendered.includes('OPPOSITE_STRONG_WEAK_CALL'));
  assert.ok(!standaloneRendered.includes('## Bad Testimony Dashboard'));
  const disabledNoStmt = renderBadTestimonyDashboardTranscriptSection(
    null,
    [{ seat: 'spark', verdict_ledger: { links: [] } }],
    ts76.rounds,
  );
  assert.equal(disabledNoStmt, '', 'Disabled run with no statements/defects must still render empty string');
});

test('P86-7 (RENDERED SAMPLE PART A PAGE FOR RUN 76): Approved A+B wording + exact 7 WALL-16729 labels + consecutive numbering 1..29 + 0 letter IDs', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const cpDash = await stageBadTestimonyDashboard({
    ...ts76,
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        statementEnabled: true,
      },
    },
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
  });
  const dash = cpDash.bad_testimony_dashboard!;
  assert.equal(dash.status, 'PART_A_ONLY');
  const page = formatDashboardPartABlock(dash);
  assert.equal(formatDashboardPartBBlock(dash), '');

  // Starts directly with exact approved A followed by exact approved B (no duplicate THE POSITIONS stutter!)
  assert.ok(page.startsWith(`${PHASE1_POSITIONS_HEADER_A}\n${PHASE1_POSITIONS_KEYSTONE_QUESTION_B}\n`));
  assert.ok(!page.startsWith('THE POSITIONS\nTHE POSITIONS.'));

  // Exact finalized WALL-16729 labels present
  assert.ok(page.includes('\nDEFENDER KEYSTONE\n1. [CR1]'));
  assert.ok(page.includes('\nITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL\n'));
  assert.ok(page.includes('\nLINES THE OTHER SIDE CALLS GRANTS\n'));
  assert.ok(page.includes('\nITS KEYSTONE STATED LATER\n'));
  assert.ok(page.includes('\nCHARGE 23\n'));
  assert.ok(page.includes('\nOTHER CHARGES\n'));
  assert.ok(page.includes('\nCHALLENGER KEYSTONE\n29. [DR1]'));

  // Zero internal IDs, source kinds, or em/en dashes
  assert.ok(!page.includes('BT-K-'));
  assert.ok(!page.includes('CHANGED_LINE'));
  assert.ok(!page.includes('X_LINE'));
  assert.ok(!/[\u2014\u2013]/.test(page));
});

test('P86-8 (STEP 2 REV 3: S-a..S-f + W4 POLISH 2/3): Verbatim S1 retry clauses, round-tag tolerance, targetSlots lock, no-op PANEL_STATEMENT_RETRY, whole-statement render, KJV L1 check, unnamed keystone charges, switch-OFF strip, and no consecutive user messages', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const validStmt = buildValidStatementForCheckpoint(ts76, 0);

  // S-a: Every StatementDefect code maps to a verbatim clause inside PHASE1_STATEMENT_RULE_S1 with ZERO heading and ZERO [CODE] tokens!
  const allCodes: Array<{ slot: string; code: Parameters<typeof buildStatementRetryUserPrompt>[0][number]['code'] }> = [
    { slot: 'STATEMENT', code: 'MISSING_STATEMENT' },
    { slot: 'STATEMENT', code: 'MALFORMED_STATEMENT_JSON' },
    { slot: 'DEFENDER:STRONGEST', code: 'MISSING_SLOT' },
    { slot: 'DEFENDER:STRONGEST', code: 'DUPLICATE_SLOT' },
    { slot: 'DEFENDER:WEAKEST', code: 'INVALID_ROUND_FOR_SIDE' },
    { slot: 'DEFENDER:WEAKEST', code: 'LINE_NOT_IN_ROUND' },
    { slot: 'CHALLENGER:STRONGEST', code: 'MISSING_L1' },
    { slot: 'CHALLENGER:STRONGEST', code: 'L1_VERSE_TEXT_MISMATCH' },
    { slot: 'CHALLENGER:WEAKEST', code: 'MISSING_L2' },
    { slot: 'CHALLENGER:WEAKEST', code: 'MISSING_L3' },
    { slot: 'CHALLENGER:WEAKEST', code: 'MISSING_L4' },
  ];
  for (const item of allCodes) {
    const prompt = buildStatementRetryUserPrompt([{ slot: item.slot, code: item.code, reason: 'internal debug reason' }]);
    assert.ok(prompt.endsWith(`\n\n${PHASE1_STATEMENT_RETRY_PROMPT_S5}`), `S-a(${item.code}): must end with verbatim S5`);
    assert.ok(!prompt.includes(item.code), `S-a(${item.code}): must NOT leak internal code token`);
    assert.ok(!prompt.includes('STATEMENT CHECK'), `S-a(${item.code}): must NOT add an unapproved heading`);
    assert.ok(!prompt.includes('internal debug reason'), `S-a(${item.code}): must NOT leak prose defect reason`);
    const prefixLine = prompt.split('\n\n')[0];
    const clauseText =
      prefixLine.includes(': ') && item.slot !== 'STATEMENT'
        ? prefixLine.slice(prefixLine.indexOf(': ') + 2)
        : prefixLine;
    for (const part of clauseText.split('; ')) {
      assert.ok(
        PHASE1_STATEMENT_RULE_S1.includes(part),
        `S-a(${item.code}): clause "${part}" must appear verbatim in PHASE1_STATEMENT_RULE_S1`,
      );
    }
  }

  // S-b: Matching leading [CR1] / CR2: round tag accepted; mismatched [CR1] on CR2 rejected; truncated line with [CR2] rejected
  const withMatchingTags: JudgeStatementEntry[] = [
    { ...validStmt[0], line: `[${validStmt[0].round}] ${validStmt[0].line}` },
    { ...validStmt[1], line: `${validStmt[1].round}: ${validStmt[1].line}` },
    validStmt[2],
    validStmt[3],
  ];
  assert.equal(validateJudgeStatement(withMatchingTags, ts76.rounds).valid, true, 'S-b: matching [CR1]/CR2: tag must be accepted');
  const withWrongTag: JudgeStatementEntry[] = [
    validStmt[0],
    { ...validStmt[1], line: `[CR1] ${validStmt[1].line}` },
    validStmt[2],
    validStmt[3],
  ];
  assert.ok(
    validateJudgeStatement(withWrongTag, ts76.rounds).defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.code === 'LINE_NOT_IN_ROUND'),
    'S-b: mismatched [CR1] tag on CR2 entry must be rejected',
  );
  const withTruncatedTag: JudgeStatementEntry[] = [
    validStmt[0],
    { ...validStmt[1], line: `[CR2] ${validStmt[1].line.slice(0, 15)}` },
    validStmt[2],
    validStmt[3],
  ];
  assert.ok(
    validateJudgeStatement(withTruncatedTag, ts76.rounds).defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.code === 'LINE_NOT_IN_ROUND'),
    'S-b: truncated line with [CR2] tag must still be rejected',
  );

  // S-c: mergeStatementEntries(prior, updates, targetSlots) NEVER overwrites already-valid slots!
  const modifiedStrongest: JudgeStatementEntry = {
    ...validStmt[0],
    line: 'UNAUTHORIZED OVERWRITE OF VALID SLOT',
  };
  const fixedWeakest: JudgeStatementEntry = {
    ...validStmt[1],
    line: validStmt[1].line,
  };
  const faultyWeakestPrior: JudgeStatementEntry[] = [
    validStmt[0],
    { ...validStmt[1], line: 'BROKEN LINE' },
    validStmt[2],
    validStmt[3],
  ];
  const mergedLocked = mergeStatementEntries(
    faultyWeakestPrior,
    [modifiedStrongest, fixedWeakest],
    ['DEFENDER:WEAKEST'],
  );
  assert.equal(
    mergedLocked.find(e => e.side === 'DEFENDER' && e.point === 'STRONGEST')?.line,
    validStmt[0].line,
    'S-c: already-valid DEFENDER:STRONGEST must NEVER be overwritten when only DEFENDER:WEAKEST was faulty',
  );
  assert.equal(
    mergedLocked.find(e => e.side === 'DEFENDER' && e.point === 'WEAKEST')?.line,
    validStmt[1].line,
    'S-c: faulty DEFENDER:WEAKEST must be updated from retry',
  );

  // S-f(1): Exact KJV verse text check on statement l1 (PASS + FAIL via kjvCheckFn, offline fallback, AND DB fault -> KJV-ENGINE-FAULT)
  const kjvPassCheck = validateJudgeStatement(validStmt, ts76.rounds, () => 'OK');
  assert.equal(kjvPassCheck.valid, true, 'S-f(1) PASS: exact KJV statement must pass via kjvCheckFn ("OK")');
  assert.deepEqual(kjvPassCheck.defects, []);

  const alteredKjvStmt: JudgeStatementEntry[] = [
    {
      ...validStmt[0],
      layers: {
        ...validStmt[0].layers,
        l1: 'Matthew 1:20 "this quote is fabricated and does not match 1611 KJV text"',
      },
    },
    validStmt[1],
    validStmt[2],
    validStmt[3],
  ];
  const kjvChecked = validateJudgeStatement(alteredKjvStmt, ts76.rounds, (ref, quoted) => {
    if (ref === 'Matthew 1:20' && quoted.includes('fabricated')) return 'MISMATCH';
    return 'OK';
  });
  assert.equal(kjvChecked.valid, false);
  assert.ok(
    kjvChecked.defects.some(d => d.slot === 'DEFENDER:STRONGEST' && d.code === 'L1_VERSE_TEXT_MISMATCH'),
    'S-f(1) FAIL: altered KJV quote must trigger L1_VERSE_TEXT_MISMATCH via kjvCheckFn',
  );
  const offlineChecked = validateJudgeStatement(alteredKjvStmt, ts76.rounds);
  assert.equal(offlineChecked.valid, false);
  assert.ok(
    offlineChecked.defects.some(d => d.slot === 'DEFENDER:STRONGEST' && d.code === 'L1_VERSE_TEXT_MISMATCH'),
    'S-f(1) FAIL: altered quote must also trigger L1_VERSE_TEXT_MISMATCH offline against debate rounds',
  );

  // WALL-16764 Item 1 (`S-f(1)` DB fault): DB read error MUST be recorded as `KJV-ENGINE-FAULT` (`RECORD-ONLY`),
  // and NEVER charged to the judge as `L1_VERSE_TEXT_MISMATCH`!
  const dbFaultTransports: OrchestratorTransports = {
    ...makeMockTransports(async () => ({ text: '{}' })),
    db: {
      ...makeMockTransports(async () => ({ text: '{}' })).db,
      readVersesByRefs: async () => {
        throw new Error('simulated DB read timeout');
      },
    },
  };
  const dbFaultCp: DebateCheckpoint = {
    ...ts76,
    verse_sheets: undefined,
    request: {
      ...ts76.request,
      bad_testimony_dashboard: { enabled: true, partAEnabled: false, partBEnabled: false, statementEnabled: true },
    },
  };
  const dbFaultLedger = parseJudgeLedgerJson(JSON.stringify(buildCleanLedgerPayload(ts76, validStmt)))!;
  const dbFaultOutcome = {
    seat: 'spark',
    fam: 'meta' as const,
    api_model: 'meta/muse-spark-1.3',
    role: 'panel' as const,
    raw_text: '',
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: 'HELD',
    challenge_standing: 'BROKEN',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: dbFaultLedger,
    derived_outcome: deriveSeatOutcome(dbFaultLedger, 'DEFENDER'),
    judge_statement: validStmt,
    statement_defects: [],
    conversation_messages: [],
  };
  const dbFaultRes = await runWaveBjStatementRetryForOutcomes(
    dbFaultCp,
    [dbFaultOutcome],
    dbFaultTransports,
    'PANEL_STATEMENT_RETRY',
  );
  assert.equal(dbFaultRes.ranCount, 0, 'S-f(1) DB fault must NOT trigger judge S5 retry');
  assert.deepEqual(
    dbFaultRes.updatedOutcomes[0].statement_defects,
    [],
    'S-f(1) DB fault must NOT charge L1_VERSE_TEXT_MISMATCH to the judge',
  );
  assert.ok(
    dbFaultRes.logs.some(
      l =>
        l.seat === 'spark' &&
        l.rule === 'KJV-ENGINE-FAULT' &&
        l.item === 'ENGINE_FAULT' &&
        l.cure_status === 'RECORD-ONLY',
    ),
    'S-f(1) DB fault MUST record KJV-ENGINE-FAULT (RECORD-ONLY) in enforcer_log',
  );

  // S-e: renderLedgerMarkdown renders THE STATEMENT whole when present, and 0-byte diff when absent
  const baseLedger = parseJudgeLedgerJson(JSON.stringify(buildCleanLedgerPayload(ts76)))!;
  const stmtLedger = parseJudgeLedgerJson(JSON.stringify(buildCleanLedgerPayload(ts76, validStmt)))!;
  const derivedBase = deriveSeatOutcome(baseLedger, 'DEFENDER');
  const mdOff = renderLedgerMarkdown('spark', baseLedger, derivedBase);
  const mdOn = renderLedgerMarkdown('spark', stmtLedger, derivedBase);
  assert.ok(!mdOff.includes('THE STATEMENT'), 'S-e: absent statement must not alter renderLedgerMarkdown');
  assert.ok(mdOn.includes('THE STATEMENT'), 'S-e: present statement must render THE STATEMENT whole');
  for (const e of validStmt) {
    assert.ok(mdOn.includes(e.line), `S-e: renderLedgerMarkdown must include whole line for ${e.side}:${e.point}`);
    assert.ok(mdOn.includes(`[L1] ${e.layers.l1}`));
    assert.ok(mdOn.includes(`[L4] ${e.layers.l4}`));
  }

  // S-f(2) + S-e: evaluatePhase1StatementReport flags STATEMENT_UNNAMED_KEYSTONE_CHARGES + transcript renders whole statements
  const cpDash = await stageBadTestimonyDashboard({
    ...ts76,
    request: {
      ...ts76.request,
      bad_testimony_dashboard: { enabled: true, partAEnabled: true, partBEnabled: false, statementEnabled: true },
    },
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
  });
  const dash = cpDash.bad_testimony_dashboard!;
  const repUnnamed = evaluatePhase1StatementReport([{ seat: 'spark', judge_statement: validStmt }], ts76.rounds, dash);
  assert.ok(
    repUnnamed.findings.some(f => f.kind === 'STATEMENT_UNNAMED_KEYSTONE_CHARGES' && f.seats.includes('spark')),
    'S-f(2): statement not naming keystone CHARGE numbers must be flagged passively',
  );
  const stmtNamingCharges: JudgeStatementEntry[] = [
    {
      ...validStmt[0],
      layers: { ...validStmt[0].layers, l4: 'Addresses CHARGE 23, CHARGE 24, CHARGE 25, and CHARGE 26 on L1-L3.' },
    },
    validStmt[1],
    validStmt[2],
    validStmt[3],
  ];
  const repNamed = evaluatePhase1StatementReport([{ seat: 'spark', judge_statement: stmtNamingCharges }], ts76.rounds, dash);
  assert.ok(
    !repNamed.findings.some(f => f.kind === 'STATEMENT_UNNAMED_KEYSTONE_CHARGES'),
    'S-f(2): statement naming all keystone CHARGE numbers must clear STATEMENT_UNNAMED_KEYSTONE_CHARGES',
  );
  const transcriptFull = renderBadTestimonyDashboardTranscriptSection(
    dash,
    [{ seat: 'spark', judge_statement: validStmt, verdict_ledger: { statement: validStmt, links: [] } }],
    ts76.rounds,
  );
  assert.ok(transcriptFull.includes('- **spark THE STATEMENT:**'), 'S-e: transcript must print statements whole');
  assert.ok(transcriptFull.includes(validStmt[0].line));
  assert.ok(transcriptFull.includes('STATEMENT_UNNAMED_KEYSTONE_CHARGES'));
  const transcriptStandalone = renderBadTestimonyDashboardTranscriptSection(
    null,
    [{ seat: 'spark', judge_statement: validStmt, verdict_ledger: { statement: validStmt, links: [] } }],
    ts76.rounds,
  );
  assert.ok(transcriptStandalone.includes('- **spark THE STATEMENT:**'), 'S-e: standalone transcript must also print statements whole');
  assert.ok(transcriptStandalone.includes(validStmt[3].line));

  // W4 Polish 2 + S-d no-op: When statementEnabled=false, spontaneous `"statement"` in Pass-1 JSON is NOT stored,
  // and stagePanelStatementRetry is a 0-LLM-call clean pass-through!
  let offCalls = 0;
  const offTransports = makeMockTransports(async req => {
    offCalls++;
    if (req.stage === 'PANEL_JUDGING') {
      // Judge spontaneously emits "statement" even though statementEnabled=false!
      return { text: JSON.stringify(buildCleanLedgerPayload(ts76, validStmt)) };
    }
    return { text: '{}' };
  });
  const cpOffBuilt = await stagePanelBuild({
    ...ts76,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
    request: { ...ts76.request, bad_testimony_dashboard: undefined },
    stage_cursor: 'PANEL_BUILD',
  });
  const cpOffJudged = await stagePanelJudging(cpOffBuilt, offTransports);
  for (const j of cpOffJudged.panel_judgments) {
    assert.equal(j.judge_statement, undefined, 'W4 Polish 2: judge_statement must stay undefined when statementEnabled=false');
    assert.equal(j.statement_defects, undefined, 'W4 Polish 2: statement_defects must stay undefined when statementEnabled=false');
    assert.equal(j.verdict_ledger?.statement, undefined, 'W4 Polish 2: verdict_ledger.statement must be stripped when statementEnabled=false');
    assert.ok(!j.raw_text.includes('THE STATEMENT'), 'W4 Polish 2: raw_text must not render THE STATEMENT when OFF');
  }
  const callsBeforeNoop = offCalls;
  const cpOffNoop = await stagePanelStatementRetry({ ...cpOffJudged, stage_cursor: 'PANEL_STATEMENT_RETRY' }, offTransports);
  assert.equal(offCalls, callsBeforeNoop, 'S-d: PANEL_STATEMENT_RETRY must fire 0 LLM calls when statementEnabled=false');
  assert.notEqual(cpOffNoop.stage_cursor, 'PANEL_STATEMENT_RETRY');

  // W4 Polish 3: Transport error during S5 retry MUST NOT leave two consecutive user messages in conversation_messages!
  const [seat0] = (ts76.seats?.judges || []).map(j => j.seat);
  const errTransports = makeMockTransports(async req => {
    if (req.stage === 'PANEL_JUDGING') {
      // Missing statement triggers S5
      return { text: JSON.stringify(buildCleanLedgerPayload(ts76)) };
    }
    if (req.stage === 'PANEL_STATEMENT_RETRY') {
      throw new Error('HTTP 503 upstream timeout during S5');
    }
    return { text: '{}' };
  });
  const cpErrBuilt = await stagePanelBuild({
    ...ts76,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
    request: {
      ...ts76.request,
      bad_testimony_dashboard: { enabled: true, partAEnabled: false, partBEnabled: false, statementEnabled: true },
    },
    stage_cursor: 'PANEL_BUILD',
  });
  const cpErrJudged = await stagePanelJudging(cpErrBuilt, errTransports);
  const cpErrCured = await stagePanelCuring(cpErrJudged, errTransports);
  assert.equal(cpErrCured.stage_cursor, 'PANEL_STATEMENT_RETRY');
  const cpErrAfter = await stagePanelStatementRetry(cpErrCured, errTransports);
  const jErr = cpErrAfter.panel_judgments.find(j => j.seat === seat0)!;
  assert.equal(jErr.removed, false);
  assert.equal(jErr.statement_retry_used, true);
  const msgs = jErr.conversation_messages || [];
  for (let i = 1; i < msgs.length; i++) {
    assert.ok(
      !(msgs[i - 1].role === 'user' && msgs[i].role === 'user'),
      `W4 Polish 3: failed S5 retry must never leave consecutive user messages (index ${i - 1}, ${i})`,
    );
  }
});

test('P86-9 (STEP 2 REV 5: Q1 + Q2 + Q3 + W4 ADDENDUM): Stored-defects transcript parity (Run 75 Matt 1:22 & DB fault), dedicated ALT_CURE STMT_DONE pass with mock clock, whole-verse KJV check (margin optional; bare/cut/ellipsis faulted), and rounds range/list/continuation ref checks across ts64/ts65/ts70/ts75/ts76', async () => {
  const ts64 = loadStoredCheckpoint('ts64');
  const ts65 = loadStoredCheckpoint('ts65');
  const ts70 = loadStoredCheckpoint('ts70');
  const ts75 = loadStoredCheckpoint('ts75');
  const ts76 = loadStoredCheckpoint('ts76');

  const MATT_1_20_NO_MARGIN =
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.';
  const MATT_1_20_WITH_MARGIN = `${MATT_1_20_NO_MARGIN} [conceived: Gr. begotten]`;
  const MATT_1_22_WHOLE =
    'Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet, saying,';
  const MATT_1_23_WITH_MARGIN =
    'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [they...: or, his name shall be called]';
  const MATT_1_25_WHOLE =
    'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.';
  const LUKE_1_33_WHOLE =
    'And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end.';
  const JUDGES_13_5_WHOLE =
    'For, lo, thou shalt conceive, and bear a son; and no rasor shall come on his head: for the child shall be a Nazarite unto God from the womb: and he shall begin to deliver Israel out of the hand of the Philistines.';
  const JUDGES_13_7_WHOLE =
    'But he said unto me, Behold, thou shalt conceive, and bear a son; and now drink no wine nor strong drink, neither eat any unclean thing: for the child shall be a Nazarite to God from the womb to the day of his death.';
  const EXODUS_22_17_WHOLE =
    'If her father utterly refuse to give her unto him, he shall pay money according to the dowry of virgins.';
  const HOSEA_1_6_WHOLE =
    'And she conceived again, and bare a daughter. And God said unto him, Call her name Loruhamah: for I will no more have mercy upon the house of Israel; but I will utterly take them away.';
  const LEV_20_16_WHOLE =
    'And if a woman approach unto any beast, and lie down thereto, thou shalt kill the woman, and the beast: they shall surely be put to death; their blood shall be upon them.';
  const GEN_1_1_WHOLE = 'In the beginning God created the heaven and the earth.';

  // =========================================================================
  // Q1 (WALL-16776 T1 / WALL-16778 Q1 / WALL-16780):
  // (1) Run 75 Matthew 1:22 quoted whole (debater laid only part in rounds):
  //     PASS in stage (`statement_defects: []`) AND 0 faults in transcript!
  // =========================================================================
  const stmt75 = buildValidStatementForCheckpoint(ts75, 0).map(e => ({
    ...e,
    layers: { ...e.layers, l1: `Matthew 1:22 "${MATT_1_22_WHOLE}"` },
  }));
  const kjv75 = buildWaveBjKjvCheckFn(ts75);
  assert.ok(kjv75, 'ts75 verse_sheets must provide live KJV map');
  const val75Stage = validateJudgeStatement(stmt75, ts75.rounds, kjv75);
  assert.equal(val75Stage.valid, true, 'Q1/Q3 PASS: Run 75 Matthew 1:22 whole must pass stage KJV validation');
  assert.deepEqual(val75Stage.defects, []);

  const rep75Transcript = evaluatePhase1StatementReport(
    [{ seat: 'spark', judge_statement: stmt75, statement_defects: val75Stage.defects }],
    ts75.rounds,
  );
  assert.equal(
    rep75Transcript.findings.some(f => f.kind === 'MISSING_OR_FAULTY_STATEMENT'),
    false,
    'Q1 PASS: transcript MUST trust stored empty statement_defects=[] and NOT falsely charge L1_VERSE_TEXT_MISMATCH on Run 75 Matt 1:22',
  );
  const md75Transcript = renderBadTestimonyDashboardTranscriptSection(
    null,
    [{ seat: 'spark', judge_statement: stmt75, statement_defects: val75Stage.defects }],
    ts75.rounds,
  );
  assert.ok(!md75Transcript.includes('L1_VERSE_TEXT_MISMATCH'));

  // (2) Q1 DB fault: after KJV-ENGINE-FAULT (`statement_defects: []`), 0 charges in transcript!
  const dbFaultTransports: OrchestratorTransports = {
    ...makeMockTransports(async () => ({ text: '{}' })),
    db: {
      ...makeMockTransports(async () => ({ text: '{}' })).db,
      readVersesByRefs: async () => {
        throw new Error('simulated DB read timeout');
      },
    },
  };
  const dbFaultCp75: DebateCheckpoint = {
    ...ts75,
    verse_sheets: undefined,
    request: {
      ...ts75.request,
      bad_testimony_dashboard: { enabled: true, partAEnabled: false, partBEnabled: false, statementEnabled: true },
    },
  };
  const dbFaultLedger75 = parseJudgeLedgerJson(JSON.stringify(buildCleanLedgerPayload(ts75, stmt75)))!;
  const dbFaultRes75 = await runWaveBjStatementRetryForOutcomes(
    dbFaultCp75,
    [
      {
        seat: 'spark',
        fam: 'meta',
        api_model: 'meta/muse-spark-1.3',
        role: 'panel',
        raw_text: '',
        verdict_tag: 'HELD',
        framework_verdict: 'HELD',
        defense_standing: 'HELD',
        challenge_standing: 'BROKEN',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: dbFaultLedger75,
        derived_outcome: deriveSeatOutcome(dbFaultLedger75, 'DEFENDER'),
        judge_statement: stmt75,
        statement_defects: undefined,
        conversation_messages: [],
      },
    ],
    dbFaultTransports,
    'PANEL_STATEMENT_RETRY',
  );
  assert.equal(dbFaultRes75.ranCount, 0);
  assert.deepEqual(dbFaultRes75.updatedOutcomes[0].statement_defects, []);
  assert.ok(dbFaultRes75.logs.some(l => l.rule === 'KJV-ENGINE-FAULT' && l.cure_status === 'RECORD-ONLY'));
  const repDbFaultTranscript = evaluatePhase1StatementReport(dbFaultRes75.updatedOutcomes, ts75.rounds);
  assert.equal(
    repDbFaultTranscript.findings.some(f => f.kind === 'MISSING_OR_FAULTY_STATEMENT'),
    false,
    'Q1 DB FAULT PASS: transcript must NOT charge judge after DB fault when statement_defects=[] is stored',
  );

  // (3) Q1 FAILING CONTROL: unstored `statement_defects: undefined` with bad quote STILL caught in transcript!
  const badStmt75 = [
    { ...stmt75[0], layers: { ...stmt75[0].layers, l1: 'Matthew 1:22 "fabricated words not in KJV or rounds"' } },
    stmt75[1],
    stmt75[2],
    stmt75[3],
  ];
  const repUnstoredBad = evaluatePhase1StatementReport(
    [{ seat: 'spark', judge_statement: badStmt75, statement_defects: undefined }],
    ts75.rounds,
  );
  assert.ok(
    repUnstoredBad.findings.some(
      f => f.kind === 'MISSING_OR_FAULTY_STATEMENT' && f.detail.includes('L1_VERSE_TEXT_MISMATCH'),
    ),
    'Q1 CONTROL: unstored statement_defects=undefined with bad quote must still be caught in transcript',
  );

  // =========================================================================
  // Q3 + W1 + W4 ADDENDUM (WALL-16776 T2 / 16778 Q3 / 16780 / 16782):
  // =========================================================================
  const makeCustomKjvFn = (extraRows: Record<string, string>) => {
    const kjvMap = new Map<string, string>();
    for (const [k, v] of Object.entries(extraRows)) {
      kjvMap.set(k.toLowerCase(), v);
    }
    return buildWaveBjKjvCheckFn(ts76, {
      kjvMap,
      hydrateFailed: false,
      hydrateAttempted: true,
      engineFaults: [],
    })!;
  };

  const baseStmt76 = buildValidStatementForCheckpoint(ts76, 0);
  const fullMap = {
    'matthew 1:20': MATT_1_20_WITH_MARGIN,
    'matthew 1:22': MATT_1_22_WHOLE,
    'matthew 1:23': MATT_1_23_WITH_MARGIN,
    'matthew 1:25': MATT_1_25_WHOLE,
    'romans 1:3':
      'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    'luke 1:33': LUKE_1_33_WHOLE,
    'judges 13:5': JUDGES_13_5_WHOLE,
    'judges 13:7': JUDGES_13_7_WHOLE,
    'exodus 22:17': EXODUS_22_17_WHOLE,
    'hosea 1:6': HOSEA_1_6_WHOLE,
    'leviticus 20:16': LEV_20_16_WHOLE,
    'genesis 1:1': GEN_1_1_WHOLE,
  };
  const fullKjvFn = makeCustomKjvFn(fullMap);

  // (a) Matthew 1:20 whole WITHOUT margin AND WITH margin, plus Matthew 1:23 WITH margin containing `...` -> ALL PASS!
  for (const [label, l1Val] of [
    ['Matt 1:20 whole no-margin', `Matthew 1:20 "${MATT_1_20_NO_MARGIN}"`],
    ['Matt 1:20 whole with-margin', `Matthew 1:20 "${MATT_1_20_WITH_MARGIN}"`],
    ['Matt 1:23 whole with-margin-ellipsis', `Matthew 1:23 "${MATT_1_23_WITH_MARGIN}"`],
  ]) {
    const s = [{ ...baseStmt76[0], layers: { ...baseStmt76[0].layers, l1: l1Val } }, ...baseStmt76.slice(1)];
    const r = validateJudgeStatement(s, ts76.rounds, fullKjvFn);
    assert.equal(r.valid, true, `Q3 PASS (${label}): ${JSON.stringify(r.defects)}`);
  }

  // (b) Range & list & continuation stored-round PASS cases:
  //   - Run 65: Luke 1:33 inside "Luke 1:31-34"
  //   - Run 70: Judges 13:5, Judges 13:7 inside "Judges 13:3, 5, 7"; Exodus 22:17 inside "Exodus 22:16, 17"
  //   - Run 76: Hosea 1:6 inside "Hosea 1:3, 1:6"
  //   - Run 64: Leviticus 20:16 inside "Leviticus 18:23 and 20:16"
  //   - Synthetic "Matthew 1:18, 20 and 25" -> Matthew 1:25
  for (const [label, cpTarget, l1Val] of [
    ['Run 65 Luke 1:33 (range)', ts65, `Luke 1:33 "${LUKE_1_33_WHOLE}"`],
    ['Run 70 Judges 13:5 (list)', ts70, `Judges 13:5 "${JUDGES_13_5_WHOLE}"`],
    ['Run 70 Judges 13:7 (list)', ts70, `Judges 13:7 "${JUDGES_13_7_WHOLE}"`],
    ['Run 70 Exodus 22:17 (list)', ts70, `Exodus 22:17 "${EXODUS_22_17_WHOLE}"`],
    ['Run 76 Hosea 1:6 (same-book ch:v)', ts76, `Hosea 1:6 "${HOSEA_1_6_WHOLE}"`],
    ['Run 64 Leviticus 20:16 (and ch:v)', ts64, `Leviticus 20:16 "${LEV_20_16_WHOLE}"`],
  ] as const) {
    const st = buildValidStatementForCheckpoint(cpTarget, 0).map((e, idx) =>
      idx === 0 ? { ...e, layers: { ...e.layers, l1: l1Val } } : e,
    );
    // Keep slots 1..3 valid on cpTarget's own refs by checking slot 0 specifically!
    const r = validateJudgeStatement(st, cpTarget.rounds, fullKjvFn);
    const slot0Defects = r.defects.filter(d => d.slot === 'DEFENDER:STRONGEST');
    assert.deepEqual(slot0Defects, [], `Q3 PASS (${label}) must have 0 defects on DEFENDER:STRONGEST`);
  }
  const andListRefs = extractStatementRecordVerseRefs({ CR1: 'Matthew 1:18, 20 and 25.' });
  assert.equal(andListRefs.has('matthew 1:25'), true, 'W4 addendum: "Matthew 1:18, 20 and 25" must include matthew 1:25');
  // Grader #5175 regressions (3+ comma ch:v lists, prose-followed single-digit trailing verses, zero digit-backtracking hallucinations):
  // 1) Real stored Run 76 `"Hosea 1:3, 1:6, 1:8"` -> hosea 1:8 PASSES and hosea 1:1 is NOT hallucinated!
  const ts76Refs = extractStatementRecordVerseRefs(ts76.rounds);
  assert.equal(ts76Refs.has('hosea 1:3'), true, '#5175: ts76 must include hosea 1:3');
  assert.equal(ts76Refs.has('hosea 1:6'), true, '#5175: ts76 must include hosea 1:6');
  assert.equal(ts76Refs.has('hosea 1:8'), true, '#5175: ts76 must include hosea 1:8 from "Hosea 1:3, 1:6, 1:8"');
  assert.equal(ts76Refs.has('hosea 1:1'), false, '#5175: ts76 must NOT hallucinate hosea 1:1');
  const hosea3Refs = extractStatementRecordVerseRefs({ CR1: 'Hosea 1:3, 1:6, 1:8.' });
  assert.deepEqual([...hosea3Refs].sort(), ['hosea 1:3', 'hosea 1:6', 'hosea 1:8']);
  // 2) 4-item comma ch:v list `"Matthew 1:18, 1:20, 1:24, 1:25"` -> all 4 extracted, 1:1 absent!
  const matt4Refs = extractStatementRecordVerseRefs({ CR1: 'Matthew 1:18, 1:20, 1:24, 1:25.' });
  assert.deepEqual([...matt4Refs].sort(), ['matthew 1:18', 'matthew 1:20', 'matthew 1:24', 'matthew 1:25']);
  // 3) Prose-followed single-digit trailing verses!
  const judgesProseRefs = extractStatementRecordVerseRefs({ CR1: 'Judges 13:3, 5, and 7 establish the pattern.' });
  assert.deepEqual([...judgesProseRefs].sort(), ['judges 13:3', 'judges 13:5', 'judges 13:7']);
  const actsProseRefs = extractStatementRecordVerseRefs({ CR1: 'Acts 1:1 and 8 prove it.' });
  assert.deepEqual([...actsProseRefs].sort(), ['acts 1:1', 'acts 1:8']);
  // 4) Zero digit-backtracking hallucinations on `ch:v and ch:v`!
  const levRefs = extractStatementRecordVerseRefs({ CR1: 'Leviticus 18:23 and 20:16.' });
  assert.deepEqual([...levRefs].sort(), ['leviticus 18:23', 'leviticus 20:16']);
  const mattPairRefs = extractStatementRecordVerseRefs({ CR1: 'Matthew 1:18 and 10:28.' });
  assert.deepEqual([...mattPairRefs].sort(), ['matthew 10:28', 'matthew 1:18']);
  const lukePairRefs = extractStatementRecordVerseRefs({ CR1: 'Luke 1:35 and 11:22.' });
  assert.deepEqual([...lukePairRefs].sort(), ['luke 11:22', 'luke 1:35']);
  const samPairRefs = extractStatementRecordVerseRefs({ CR1: '2 Samuel 7:12 and 12:11.' });
  assert.deepEqual([...samPairRefs].sort(), ['2 samuel 12:11', '2 samuel 7:12']);
  // 5) W1 WALL-16784: numbered book after "and" MUST keep its own name and NEVER be mangled into the prior book!
  const numberedBookRefs = extractStatementRecordVerseRefs({ CR1: 'Acts 2:30 and 2 Samuel 7:12.' });
  assert.deepEqual([...numberedBookRefs].sort(), ['2 samuel 7:12', 'acts 2:30']);
  const numberedBookKjvFn = makeCustomKjvFn({
    '2 samuel 7:12':
      'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
  });
  const numberedBookRes = validateJudgeStatement(
    [
      {
        side: 'DEFENDER',
        point: 'STRONGEST',
        round: 'CR1',
        line: 'Acts 2:30 and 2 Samuel 7:12.',
        layers: {
          l1: '2 Samuel 7:12 "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."',
          l2: 'NOT LAID',
          l3: 'Acts 2:30',
          l4: 'Grounded on L1.',
        },
      },
    ],
    { CR1: 'Acts 2:30 and 2 Samuel 7:12.' },
    numberedBookKjvFn,
  );
  assert.deepEqual(
    numberedBookRes.defects.filter(d => d.slot === 'DEFENDER:STRONGEST'),
    [],
    'WALL-16784 PASS: 2 Samuel 7:12 in "Acts 2:30 and 2 Samuel 7:12" quoted whole must pass',
  );
  const andListRes = validateJudgeStatement(
    [
      {
        side: 'DEFENDER',
        point: 'STRONGEST',
        round: 'CR1',
        line: 'Matthew 1:18, 20 and 25.',
        layers: {
          l1: `Matthew 1:25 "${MATT_1_25_WHOLE}"`,
          l2: 'NOT LAID',
          l3: 'Matthew 1:18',
          l4: 'Grounded on L1.',
        },
      },
    ],
    { CR1: 'Matthew 1:18, 20 and 25.' },
    fullKjvFn,
  );
  assert.deepEqual(
    andListRes.defects.filter(d => d.slot === 'DEFENDER:STRONGEST'),
    [],
    'W4 addendum PASS: "Matthew 1:18, 20 and 25" -> Matt 1:25 whole must pass',
  );

  // (c) Q3 FAILING cases (ALL must fault as L1_VERSE_TEXT_MISMATCH, mapping to exact S1 l1 clause):
  for (const [label, badL1] of [
    ['Genesis 1:1 not laid in Run 76', `Genesis 1:1 "${GEN_1_1_WHOLE}"`],
    ['Bare reference Matthew 1:20 with no words', 'Matthew 1:20'],
    ['Cut/partial Matthew 1:20', 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."'],
    [
      'Ellipsis-spliced Matthew 1:20',
      'Matthew 1:20 "But while he thought on these things ... is of the Holy Ghost."',
    ],
  ]) {
    const s = [{ ...baseStmt76[0], layers: { ...baseStmt76[0].layers, l1: badL1 } }, ...baseStmt76.slice(1)];
    const r = validateJudgeStatement(s, ts76.rounds, fullKjvFn);
    assert.equal(r.valid, false, `Q3 FAIL (${label}): must be rejected`);
    const def0 = r.defects.find(d => d.slot === 'DEFENDER:STRONGEST' && d.code === 'L1_VERSE_TEXT_MISMATCH');
    assert.ok(def0, `Q3 FAIL (${label}): must fault with L1_VERSE_TEXT_MISMATCH`);
    const retryPrompt = buildStatementRetryUserPrompt([def0]);
    assert.ok(
      retryPrompt.includes('`l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole'),
      `Q3 FAIL (${label}): must map to exact S1 l1 clause`,
    );
  }

  // =========================================================================
  // Q2 (WALL-16778 Q2 / WALL-16780):
  // Dedicated `ALT_CURE` pass (`wave_bj_phase: 'STMT_DONE'`) with mock transport + controlled clock!
  // =========================================================================
  const realDateNow = Date.now;
  let fakeNow = 1_700_000_000_000;
  Date.now = () => fakeNow;
  try {
    const cleanLedger76 = parseJudgeLedgerJson(JSON.stringify(buildCleanLedgerPayload(ts76)))!;
    const cl76 = ts76.canonical_checklist || extractCanonicalChecklist(ts76.rounds);
    const altSeat = ts76.seats?.judges?.[0] || {
      seat: 'spark',
      fam: 'meta' as const,
      api_model: 'meta/muse-spark-1.3',
    };
    const makeAltCp = (statementEnabled: boolean, withReconDisagree: boolean): DebateCheckpoint => {
      // If `withReconDisagree=true`, give Central Enforcer a differing grade on link D1 so Recon fires a real LLM call!
      const refItems = withReconDisagree
        ? [
            {
              id: cl76.defender_links?.[0]?.id || 'D1',
              kind: 'link' as const,
              grade: 'CONCEDED',
              layers: { l1: 'Matthew 1:20', l2: 'G1080', l3: 'Luke 1:35', l4: 'Test disagree.' },
              reason: 'Simulated enforcer disagreement for Recon timing test.',
            },
          ]
        : [];
      return {
        ...ts76,
        canonical_checklist: cl76,
        call_costs: [],
        enforcer_log: [],
        central_enforcer_ref: { items: refItems },
        request: {
          ...ts76.request,
          bad_testimony_dashboard: {
            enabled: statementEnabled,
            partAEnabled: false,
            partBEnabled: false,
            statementEnabled,
          },
        },
        stage_cursor: 'ALT_CURE',
        active_alt_pass: {
          pass_num: 1,
          stage_name: 'ALTERNATE_PASS_1',
          seats: [altSeat],
          outcomes: [
            {
              seat: altSeat.seat,
              fam: altSeat.fam,
              api_model: altSeat.api_model,
              role: 'alternate',
              raw_text: '',
              verdict_tag: 'HELD',
              framework_verdict: 'HELD',
              defense_standing: 'HELD',
              challenge_standing: 'BROKEN',
              conceded_links: 0,
              challenger_conceded_links: 0,
              drv_items: [],
              drv_uncured: 0,
              cure_skipped_trial_only: false,
              cure_llm_called: false,
              fum_called: false,
              removed: false,
              verdict_ledger: cleanLedger76,
              derived_outcome: {
                ...deriveSeatOutcome(cleanLedger76, 'DEFENDER'),
                dual_self_supported_alarm: false,
              },
              // Missing statement triggers S5 when statementEnabled=true
              judge_statement: statementEnabled ? null : undefined,
              statement_defects: statementEnabled
                ? [{ slot: 'STATEMENT', code: 'MISSING_STATEMENT', reason: 'missing' }]
                : undefined,
              conversation_messages: [
                { role: 'system', content: 'sys' },
                { role: 'user', content: 'prompt' },
                { role: 'assistant', content: '{}' },
              ],
            },
          ],
          enforcer_seats_used: [],
          pending_late: [],
          completed_sub_stages: ['ALT_JUDGE'],
          wave_bj_phase: null,
        },
      };
    };

    // (1) Q2 FAILING-CASE REGRESSION (W4 exact scenario: 500s statement retry, recon asks nothing, Oversight runs):
    //     Pass 1 MUST run ONLY statement retry and return `wave_bj_phase: 'STMT_DONE'` (elapsed = 500s < 800s);
    //     Pass 2 runs Recon (0 calls) + Final Oversight in its OWN fresh step (never stacked with 500s statement retry!).
    const step1Stages: string[] = [];
    const step2Stages: string[] = [];
    let activeStepLog = step1Stages;
    const altTransports = makeMockTransports(async req => {
      activeStepLog.push(req.stage);
      if (req.stage.includes('STATEMENT_RETRY')) {
        fakeNow += 500_000; // W4's exact 500s slow statement retry!
        return { text: JSON.stringify({ statement: baseStmt76 }) };
      }
      if (req.stage.includes('OVERSIGHT')) {
        fakeNow += 500_000; // W4's exact 500s Oversight call!
        return {
          text: JSON.stringify({
            decisions: [{ seat: altSeat.seat, item_id: 'D6', verdict: 'APPROVE', reason: 'Keystone stands.' }],
          }),
        };
      }
      return { text: JSON.stringify({ responses: [] }) };
    });

    const t0Pass1 = fakeNow;
    const afterAltPass1 = await stageAltCure(makeAltCp(true, false), altTransports);
    const pass1Elapsed = fakeNow - t0Pass1;
    assert.equal(afterAltPass1.stage_cursor, 'ALT_CURE', 'Q2: slow alt statement retry must checkpoint back to ALT_CURE');
    assert.equal(afterAltPass1.active_alt_pass?.wave_bj_phase, 'STMT_DONE', 'Q2: must stamp wave_bj_phase=STMT_DONE');
    assert.ok(step1Stages.every(s => s.includes('STATEMENT_RETRY')), 'Q2: Pass 1 must run ONLY statement retry, NEVER Oversight');
    assert.equal(pass1Elapsed, 500_000, 'Q2: Pass 1 stays within 800s ceiling (500s, not 1000s+)');

    activeStepLog = step2Stages;
    const t0Pass2 = fakeNow;
    const afterAltPass2 = await stageAltCure(afterAltPass1, altTransports);
    const pass2Elapsed = fakeNow - t0Pass2;
    assert.equal(afterAltPass2.stage_cursor, 'ALT_FINALIZE', 'Q2: Pass 2 completes Recon (0 calls) + Oversight cleanly');
    assert.ok(!step2Stages.some(s => s.includes('STATEMENT_RETRY')), 'Q2: Pass 2 must NOT re-run statement retry');
    assert.ok(pass2Elapsed < 800_000, 'Q2: Pass 2 stays cleanly within its own 800s step ceiling');

    // (2) Q2 PASSING-CASE TEST (W4 exact requirement):
    //     When Recon DOES have a question, Recon receives the EXACT same time budget with switch ON as with switch OFF!
    let reconBudgetSwitchOff = -1;
    let reconBudgetSwitchOn = -1;
    const offAltTransports = makeMockTransports(async req => {
      if (req.stage.includes('RECON')) {
        reconBudgetSwitchOff = (req.stepDeadlineMs || 0) - fakeNow;
        return { text: JSON.stringify({ responses: [] }) };
      }
      return { text: JSON.stringify({ rulings: [] }) };
    });
    const offAltRes = await stageAltCure(makeAltCp(false, true), offAltTransports);
    assert.equal(offAltRes.active_alt_pass?.wave_bj_phase, 'RECON_DONE', 'Q2 OFF: goes straight to RECON_DONE with 0 extra passes');

    const onAltTransports = makeMockTransports(async req => {
      if (req.stage.includes('STATEMENT_RETRY')) {
        fakeNow += 500_000;
        return { text: JSON.stringify({ statement: baseStmt76 }) };
      }
      if (req.stage.includes('RECON')) {
        reconBudgetSwitchOn = (req.stepDeadlineMs || 0) - fakeNow;
        return { text: JSON.stringify({ responses: [] }) };
      }
      return { text: JSON.stringify({ rulings: [] }) };
    });
    const onAltPass1 = await stageAltCure(makeAltCp(true, true), onAltTransports);
    assert.equal(onAltPass1.active_alt_pass?.wave_bj_phase, 'STMT_DONE');
    const onAltPass2 = await stageAltCure(onAltPass1, onAltTransports);
    assert.equal(onAltPass2.active_alt_pass?.wave_bj_phase, 'RECON_DONE');
    assert.ok(reconBudgetSwitchOff > 0 && reconBudgetSwitchOn > 0);
    assert.equal(
      reconBudgetSwitchOn,
      reconBudgetSwitchOff,
      'Q2 PASS: Reconsideration MUST receive the exact same time budget with statementEnabled=true as with false!',
    );
  } finally {
    Date.now = realDateNow;
  }
});

test('P86-10 (STEP 2 REV 6: U1 + U3 -- WALL-16789/16791/16793/16794): Optional Psalm verse-1 title, 7-stop trailing margin notes + Romans 11:7 fallback, in-body supplied words required (Isaiah 6:13 & Job 36:5), round-scoped bare ch:v (Run 69, Leviticus parens, 1 Cor 15:37), word-ordinal books, and Genesis 1:1 still faults on Run 76', () => {
  const ts69 = loadStoredCheckpoint('ts69');
  const ts76 = loadStoredCheckpoint('ts76');

  const makeKjvFn = (entries: Record<string, string>) => {
    const kjvMap = new Map<string, string>(
      Object.entries(entries).map(([k, v]) => [k.toLowerCase(), v]),
    );
    return buildWaveBjKjvCheckFn(ts76, {
      kjvMap,
      hydrateFailed: false,
      hydrateAttempted: true,
      engineFaults: [],
    })!;
  };

  const PS_110_1_KJV =
    '[A Psalm of David.] The LORD said unto my Lord, Sit thou at my right hand, until I make thine enemies thy footstool.';
  const PS_110_1_NO_TITLE =
    'The LORD said unto my Lord, Sit thou at my right hand, until I make thine enemies thy footstool.';
  const PS_18_1_KJV =
    '[To the chief Musician, [A Psalm] of David, the servant of the LORD, who spake unto the LORD the words of this song in the day [that] the LORD delivered him from the hand of all his enemies, and from the hand of Saul: And he said,] I will love thee, O LORD, my strength.';
  const PS_18_1_NO_TITLE = 'I will love thee, O LORD, my strength.';
  const PS_145_1_KJV =
    "[David's [Psalm] of praise.] I will extol thee, my God, O king; and I will bless thy name for ever and ever.";
  const PS_145_1_NO_TITLE = 'I will extol thee, my God, O king; and I will bless thy name for ever and ever.';
  const PS_2_1_KJV =
    'Why do the heathen rage, and the people imagine a vain thing? [rage: or, tumultuously assemble] [imagine: Heb. meditate]';
  const PS_2_1_NO_NOTES = 'Why do the heathen rage, and the people imagine a vain thing?';
  const PS_2_1_NOTE1_ONLY =
    'Why do the heathen rage, and the people imagine a vain thing? [rage: or, tumultuously assemble]';
  const PS_2_1_NOTE2_ONLY =
    'Why do the heathen rage, and the people imagine a vain thing? [imagine: Heb. meditate]';
  const PS_2_1_FAKE_NOTE =
    'Why do the heathen rage, and the people imagine a vain thing? [fake: invented note]';
  const HEB_12_15_KJV =
    'Looking diligently lest any man fail of the grace of God; lest any root of bitterness springing up trouble you, and thereby many be defiled; [fail...; or, fall from]';
  const HEB_12_15_NO_NOTE =
    'Looking diligently lest any man fail of the grace of God; lest any root of bitterness springing up trouble you, and thereby many be defiled;';
  const COR1_5_7_KJV =
    'Purge out therefore the old leaven, that ye may be a new lump, as ye are unleavened. For even Christ our passover is sacrificed for us: [is sacrificed; or, is slain]';
  const COR1_5_7_NO_NOTE =
    'Purge out therefore the old leaven, that ye may be a new lump, as ye are unleavened. For even Christ our passover is sacrificed for us:';
  const MIC_5_4_KJV =
    'And he shall stand and feed in the strength of the LORD, in the majesty of the name of the LORD his God; and they shall abide: for now shall he be great unto the ends of the earth. [feed or, rule]';
  const MIC_5_4_NO_NOTE =
    'And he shall stand and feed in the strength of the LORD, in the majesty of the name of the LORD his God; and they shall abide: for now shall he be great unto the ends of the earth.';
  const LUKE_10_22_KJV =
    'All things are delivered to me of my Father: and no man knoweth who the Son is, but the Father; and who the Father is, but the Son, and he to whom the Son will reveal him. [Many ancient copies add these words, And turning to his disciples, he said,]';
  const LUKE_10_22_NO_NOTE =
    'All things are delivered to me of my Father: and no man knoweth who the Son is, but the Father; and who the Father is, but the Son, and he to whom the Son will reveal him.';
  const LUKE_17_36_KJV =
    'Two men shall be in the field; the one shall be taken, and the other left. [This 36th verse is wanting in most of the Greek copies.]';
  const LUKE_17_36_NO_NOTE =
    'Two men shall be in the field; the one shall be taken, and the other left.';
  const ROM_11_7_KJV =
    'What then? Israel hath not obtained that which he seeketh for; but the election hath obtained it, and the rest were blinded [blinded: or, hardened]';
  const ROM_11_7_NO_NOTE =
    'What then? Israel hath not obtained that which he seeketh for; but the election hath obtained it, and the rest were blinded';
  const ISA_6_13_KJV =
    'But yet in it shall be a tenth, and it shall return, and shall be eaten: as a teil tree, and as an oak, whose substance [is] in them, when they cast [their leaves: so] the holy seed [shall be] the substance thereof.';
  const ISA_6_13_NO_BRACKETS =
    'But yet in it shall be a tenth, and it shall return, and shall be eaten: as a teil tree, and as an oak, whose substance is in them, when they cast their leaves: so the holy seed shall be the substance thereof.';
  const ISA_6_13_OMIT_SUPPLIED =
    'But yet in it shall be a tenth, and it shall return, and shall be eaten: as a teil tree, and as an oak, whose substance is in them, when they cast the holy seed shall be the substance thereof.';
  const JOB_36_5_KJV =
    'Behold, God [is] mighty, and despiseth not [any: he is] mighty in strength [and] wisdom.';
  const JOB_36_5_NO_BRACKETS =
    'Behold, God is mighty, and despiseth not any: he is mighty in strength and wisdom.';
  const JOB_36_5_OMIT_SUPPLIED =
    'Behold, God is mighty, and despiseth not mighty in strength and wisdom.';
  const COR1_7_4_KJV =
    'The wife hath not power of her own body, but the husband: and likewise also the husband hath not power of his own body, but the wife.';
  const SAM1_2_20_KJV =
    'And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home. [loan...: or, petition which she asked, etc.]';
  const SAM1_2_20_NO_NOTE =
    'And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home.';
  const LEV_18_23_KJV =
    'Neither shalt thou lie with any beast to defile thyself therewith: neither shall any woman stand before a beast to lie down thereto: it is confusion.';
  const LEV_19_19_KJV =
    'Ye shall keep my statutes. Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed: neither shall a garment mingled of linen and woollen come upon thee.';
  const LEV_20_16_KJV =
    'And if a woman approach unto any beast, and lie down thereto, thou shalt kill the woman, and the beast: they shall surely be put to death; their blood shall be upon them.';
  const COR1_15_37_KJV =
    'And that which thou sowest, thou sowest not that body that shall be, but bare grain, it may chance of wheat, or of some other grain:';
  const GEN_1_1_KJV = 'In the beginning God created the heaven and the earth.';

  const u1KjvFn = makeKjvFn({
    'psalms 110:1': PS_110_1_KJV,
    'psalms 18:1': PS_18_1_KJV,
    'psalms 145:1': PS_145_1_KJV,
    'psalms 2:1': PS_2_1_KJV,
    'hebrews 12:15': HEB_12_15_KJV,
    '1 corinthians 5:7': COR1_5_7_KJV,
    'micah 5:4': MIC_5_4_KJV,
    'luke 10:22': LUKE_10_22_KJV,
    'luke 17:36': LUKE_17_36_KJV,
    'romans 11:7': ROM_11_7_KJV,
    'isaiah 6:13': ISA_6_13_KJV,
    'job 36:5': JOB_36_5_KJV,
    '1 corinthians 7:4': COR1_7_4_KJV,
    '1 samuel 2:20': SAM1_2_20_KJV,
    'leviticus 18:23': LEV_18_23_KJV,
    'leviticus 19:19': LEV_19_19_KJV,
    'leviticus 20:16': LEV_20_16_KJV,
    '1 corinthians 15:37': COR1_15_37_KJV,
    'genesis 1:1': GEN_1_1_KJV,
  });

  const checkSingleL1 = (roundLine: string, l1: string, roundsOverride?: Record<string, string>) => {
    const rounds = roundsOverride || { CR1: roundLine };
    const res = validateJudgeStatement(
      [
        {
          side: 'DEFENDER',
          point: 'STRONGEST',
          round: 'CR1',
          line: roundLine,
          layers: {
            l1,
            l2: 'NOT LAID',
            l3: 'Psalm 110:1',
            l4: 'Grounded on L1.',
          },
        },
      ],
      rounds,
      u1KjvFn,
    );
    return res.defects.filter(d => d.slot === 'DEFENDER:STRONGEST');
  };

  // =========================================================================
  // U1 PASSING CASES (ALL MUST HAVE 0 DEFECTS ON DEFENDER:STRONGEST)
  // =========================================================================
  const u1PassCases: Array<[string, string, string]> = [
    ['Psalm 110:1 WITH title', 'Psalm 110:1 is cited.', `Psalm 110:1 "${PS_110_1_KJV}"`],
    ['Psalm 110:1 WITHOUT title', 'Psalm 110:1 is cited.', `Psalm 110:1 "${PS_110_1_NO_TITLE}"`],
    ['V1 Psalm 18:1 WITH nested-bracket title', 'Psalm 18:1 is cited.', `Psalm 18:1 "${PS_18_1_KJV}"`],
    ['V1 Psalm 18:1 WITHOUT nested-bracket title', 'Psalm 18:1 is cited.', `Psalm 18:1 "${PS_18_1_NO_TITLE}"`],
    ['V1 Psalm 145:1 WITH nested-bracket title', 'Psalm 145:1 is cited.', `Psalm 145:1 "${PS_145_1_KJV}"`],
    ['V1 Psalm 145:1 WITHOUT nested-bracket title', 'Psalm 145:1 is cited.', `Psalm 145:1 "${PS_145_1_NO_TITLE}"`],
    ['V2 Psalm 2:1 WITH both notes', 'Psalm 2:1 is cited.', `Psalm 2:1 "${PS_2_1_KJV}"`],
    ['V2 Psalm 2:1 WITH first note only', 'Psalm 2:1 is cited.', `Psalm 2:1 "${PS_2_1_NOTE1_ONLY}"`],
    ['V2 Psalm 2:1 WITH second note only', 'Psalm 2:1 is cited.', `Psalm 2:1 "${PS_2_1_NOTE2_ONLY}"`],
    ['V2 Psalm 2:1 WITHOUT notes', 'Psalm 2:1 is cited.', `Psalm 2:1 "${PS_2_1_NO_NOTES}"`],
    ['Hebrews 12:15 WITH ellipsis margin note', 'Hebrews 12:15 is cited.', `Hebrews 12:15 "${HEB_12_15_KJV}"`],
    ['Hebrews 12:15 WITHOUT margin note', 'Hebrews 12:15 is cited.', `Hebrews 12:15 "${HEB_12_15_NO_NOTE}"`],
    ['1 Corinthians 5:7 WITH colon-less note after :', '1 Corinthians 5:7 is cited.', `1 Corinthians 5:7 "${COR1_5_7_KJV}"`],
    ['1 Corinthians 5:7 WITHOUT margin note', '1 Corinthians 5:7 is cited.', `1 Corinthians 5:7 "${COR1_5_7_NO_NOTE}"`],
    ['Micah 5:4 WITH colon-less note after .', 'Micah 5:4 is cited.', `Micah 5:4 "${MIC_5_4_KJV}"`],
    ['Micah 5:4 WITHOUT margin note', 'Micah 5:4 is cited.', `Micah 5:4 "${MIC_5_4_NO_NOTE}"`],
    ['Luke 10:22 WITH plain note after .', 'Luke 10:22 is cited.', `Luke 10:22 "${LUKE_10_22_KJV}"`],
    ['Luke 10:22 WITHOUT note', 'Luke 10:22 is cited.', `Luke 10:22 "${LUKE_10_22_NO_NOTE}"`],
    ['Luke 17:36 WITH plain note after .', 'Luke 17:36 is cited.', `Luke 17:36 "${LUKE_17_36_KJV}"`],
    ['Luke 17:36 WITHOUT note', 'Luke 17:36 is cited.', `Luke 17:36 "${LUKE_17_36_NO_NOTE}"`],
    ['Romans 11:7 WITH no-stop trailing colon note', 'Romans 11:7 is cited.', `Romans 11:7 "${ROM_11_7_KJV}"`],
    ['Romans 11:7 WITHOUT no-stop trailing colon note', 'Romans 11:7 is cited.', `Romans 11:7 "${ROM_11_7_NO_NOTE}"`],
    ['Isaiah 6:13 WITH supplied words and NO brackets', 'Isaiah 6:13 is cited.', `Isaiah 6:13 "${ISA_6_13_NO_BRACKETS}"`],
    ['Isaiah 6:13 WITH supplied words and brackets', 'Isaiah 6:13 is cited.', `Isaiah 6:13 "${ISA_6_13_KJV}"`],
    ['Job 36:5 WITH supplied words and NO brackets', 'Job 36:5 is cited.', `Job 36:5 "${JOB_36_5_NO_BRACKETS}"`],
    ['Job 36:5 WITH supplied words and brackets', 'Job 36:5 is cited.', `Job 36:5 "${JOB_36_5_KJV}"`],
  ];
  for (const [label, line, l1] of u1PassCases) {
    assert.deepEqual(checkSingleL1(line, l1), [], `U1 PASS (${label}) must have 0 defects`);
  }

  // =========================================================================
  // U1 FAILING CASES (ALL MUST FAULT WITH L1_VERSE_TEXT_MISMATCH)
  // =========================================================================
  const u1FailCases: Array<[string, string, string]> = [
    [
      'Psalm 110:1 cut last words',
      'Psalm 110:1 is cited.',
      'Psalm 110:1 "The LORD said unto my Lord, Sit thou at my right hand."',
    ],
    [
      'Psalm 110:1 title only (no verse body)',
      'Psalm 110:1 is cited.',
      'Psalm 110:1 "[A Psalm of David.]"',
    ],
    [
      'Isaiah 6:13 omitting in-body supplied words "their leaves: so"',
      'Isaiah 6:13 is cited.',
      `Isaiah 6:13 "${ISA_6_13_OMIT_SUPPLIED}"`,
    ],
    [
      'Job 36:5 omitting in-body supplied words "any: he is"',
      'Job 36:5 is cited.',
      `Job 36:5 "${JOB_36_5_OMIT_SUPPLIED}"`,
    ],
    [
      'Hebrews 12:15 body ellipsis even with trailing note',
      'Hebrews 12:15 is cited.',
      'Hebrews 12:15 "Looking diligently ... and thereby many be defiled; [fail...; or, fall from]"',
    ],
    [
      'V1 Psalm 145:1 nested title only (no verse body)',
      'Psalm 145:1 is cited.',
      'Psalm 145:1 "[David\'s [Psalm] of praise.]"',
    ],
    [
      'V2 Psalm 2:1 with invented trailing note',
      'Psalm 2:1 is cited.',
      `Psalm 2:1 "${PS_2_1_FAKE_NOTE}"`,
    ],
  ];
  for (const [label, line, l1] of u1FailCases) {
    const defs = checkSingleL1(line, l1);
    assert.ok(
      defs.some(d => d.code === 'L1_VERSE_TEXT_MISMATCH'),
      `U1 FAIL (${label}) must fault with L1_VERSE_TEXT_MISMATCH`,
    );
  }

  // =========================================================================
  // U3 PASSING & FAILING CASES (RUN 69, ORDINAL, PAREN, BARE CH:V, RUN 76)
  // =========================================================================
  // 1) Real stored Run 69 (`inputs/ts69/checkpoint.json`): 1 Corinthians 7:4 & 1 Samuel 2:20 whole -> PASS!
  const ts69Refs = extractStatementRecordVerseRefs(ts69.rounds);
  assert.equal(ts69Refs.has('1 corinthians 7:4'), true, 'U3: Run 69 must include 1 corinthians 7:4');
  assert.equal(ts69Refs.has('1 samuel 2:20'), true, 'U3: Run 69 must include 1 samuel 2:20');
  const cr2Line69 = String(ts69.rounds.CR2 || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.includes('7:4 carries'))!;
  assert.ok(cr2Line69, 'Run 69 CR2 line with 7:4 must exist');
  const run69Res = validateJudgeStatement(
    [
      {
        side: 'DEFENDER',
        point: 'STRONGEST',
        round: 'CR2',
        line: cr2Line69,
        layers: {
          l1: `1 Corinthians 7:4 "${COR1_7_4_KJV}"`,
          l2: 'NOT LAID',
          l3: '1 Corinthians 7:3',
          l4: 'Grounded on L1.',
        },
      },
      {
        side: 'DEFENDER',
        point: 'WEAKEST',
        round: 'CR2',
        line: cr2Line69,
        layers: {
          l1: `1 Samuel 2:20 "${SAM1_2_20_NO_NOTE}"`,
          l2: 'NOT LAID',
          l3: '1 Samuel 2:21',
          l4: 'Grounded on L1.',
        },
      },
    ],
    ts69.rounds,
    u1KjvFn,
  );
  assert.deepEqual(
    run69Res.defects.filter(d => d.slot === 'DEFENDER:STRONGEST' || d.slot === 'DEFENDER:WEAKEST'),
    [],
    'U3 PASS: Run 69 1 Corinthians 7:4 and 1 Samuel 2:20 whole must pass with 0 defects',
  );

  // 2) Word-ordinal `"First Samuel 2:20"` -> PASS!
  assert.deepEqual(
    checkSingleL1('First Samuel 2:20 names her husband Elkanah.', `1 Samuel 2:20 "${SAM1_2_20_NO_NOTE}"`),
    [],
    'U3 PASS: "First Samuel 2:20" must pass',
  );

  // 3) Parenthesized `"Leviticus (18:23; 19:19; 20:16)"` -> all 3 PASS!
  const levParenLine = 'Leviticus (18:23; 19:19; 20:16) lays down the rule.';
  assert.deepEqual(checkSingleL1(levParenLine, `Leviticus 18:23 "${LEV_18_23_KJV}"`), []);
  assert.deepEqual(checkSingleL1(levParenLine, `Leviticus 19:19 "${LEV_19_19_KJV}"`), []);
  assert.deepEqual(checkSingleL1(levParenLine, `Leviticus 20:16 "${LEV_20_16_KJV}"`), []);

  // 4) Parenthesized continuation `"1 Corinthians 15:38-39 (and 15:37"` -> 1 Corinthians 15:37 PASS!
  assert.deepEqual(
    checkSingleL1(
      '1 Corinthians 15:38-39 (and 15:37 sets bare grain).',
      `1 Corinthians 15:37 "${COR1_15_37_KJV}"`,
    ),
    [],
    'U3 PASS: "1 Corinthians 15:38-39 (and 15:37" must pass for 1 Corinthians 15:37',
  );

  // 5) Genesis 1:1 in Run 76 -> STILL FAULT! (And book-attached `John 1:1` next to `Genesis 2:7` must NOT leak `genesis 1:1`!)
  assert.equal(
    extractStatementRecordVerseRefs(ts76.rounds).has('genesis 1:1'),
    false,
    'U3 FAIL GUARD: Run 76 must STILL NOT contain genesis 1:1',
  );
  const crossBookRefs = extractStatementRecordVerseRefs({ CR1: 'Genesis 2:7 and John 1:1.' });
  assert.equal(
    crossBookRefs.has('genesis 1:1'),
    false,
    'U3 FAIL GUARD: book-attached John 1:1 must NOT leak into genesis 1:1',
  );
  const gen76Line = String(ts76.rounds.CR1 || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.length > 30)!;
  const gen76Defs = checkSingleL1(gen76Line, `Genesis 1:1 "${GEN_1_1_KJV}"`, ts76.rounds as Record<string, string>);
  assert.ok(
    gen76Defs.some(d => d.code === 'L1_VERSE_TEXT_MISMATCH'),
    'U3 FAIL GUARD: Genesis 1:1 in Run 76 must STILL fault as L1_VERSE_TEXT_MISMATCH',
  );
});

test('P86-11 (NON-WORDING FOUNDATION: BUG-TS77-1..3 + 32768 CAP + PARALLEL SIGNOFF RETRY): Line 36 & I-hold Part A fixes, L4<=130 statement cap, 0/0 recon guard, 32768 output ceiling, and checkpointed parallel PANEL_DASHBOARD_SIGNOFF_RETRY', async () => {
  // 1) BUG-TS77-2a & 2b: exact Run 77 failing lines
  const run77SampleRounds = {
    CR1: '## DECLARED CHAIN\n1. Christ had no human biological father.\n2. Therefore no man begat him.',
    CR2: '**[L4]** I grant that Genesis 4:1 joins "knew" with "conceived".',
    CR3: [
      '- Luke 2:48: "thy father and I have sought thee sorrowing." His mother calls Joseph his father, and I grant it.',
      '- Romans 1:3: "made of the seed of David according to the flesh". I hold this, and answer it under Link 5.',
      '- Hebrews 7:14: "For [it is] evident that our Lord sprang out of Juda". This is plain, and I hold it. anatello states the tribe he sprang from.',
    ].join('\n'),
    CR4: '[L4] The name is real, as I granted.',
    DR1: '## DECLARED CHAIN\n1. Joseph was the biological father of Christ.\n2. Therefore Christ had a biological father.',
    DR2: 'Opponent D5 takes the disputed matter as given.',
    DR3: '[L4] The name "father" is now granted as real. The limb "not of begetting" therefore rests wholly on the conception rows that are in dispute.',
    DR4: 'Summary close.',
  };
  const partA77 = buildKeystoneVsGrantsEntries(run77SampleRounds, null);
  const def77 = partA77.find(e => e.side === 'DEFENDER')!;
  const chal77 = partA77.find(e => e.side === 'CHALLENGER')!;
  assert.equal(chal77.grants.length, 0, 'BUG-TS77-2a: Run 77 Challenger Line 36 ("is now granted") must NOT be harvested as Challenger own grant');
  assert.equal(def77.grants.length, 3, 'BUG-TS77-2b: Run 77 Defender keeps 3 real grants and drops both CR3 "I hold" affirmations');
  assert.ok(!def77.grants.some(g => g.quote.includes('I hold this, and answer it')), 'BUG-TS77-2b: CR3 #6 "I hold this, and answer it" dropped');
  assert.ok(!def77.grants.some(g => g.quote.includes('This is plain, and I hold it.')), 'BUG-TS77-2b: CR3 #7 "This is plain, and I hold it." dropped');

  // 2) BUG-TS77-3 + 240/130 writer split (WALL-17177/17208): judge statement layers.l4 cap is 240 chars
  //    (131 chars and 240 chars PASS for a judge; 241 chars FAILS with L4_TOO_LONG).
  const sol131L4 =
    "Romans 1:3 and Galatians 4:4 support descent and motherhood; assigning David's line through Mary depends on the conception reading.";
  assert.equal(sol131L4.length, 131);
  const judge241L4 = (sol131L4 + ' ' + sol131L4).slice(0, 241);
  assert.equal(judge241L4.length, 241);
  const ts76 = loadStoredCheckpoint('ts76');
  const baseLine = String(ts76.rounds.CR1 || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.length > 30)!;
  const baseChalLine = String(ts76.rounds.DR1 || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.length > 30)!;
  const mkEntry = (side: 'DEFENDER' | 'CHALLENGER', point: 'STRONGEST' | 'WEAKEST', l4: string): JudgeStatementEntry => ({
    side,
    point,
    round: side === 'DEFENDER' ? 'CR1' : 'DR1',
    line: side === 'DEFENDER' ? baseLine : baseChalLine,
    layers: {
      l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
      l2: 'NOT LAID',
      l3: 'Galatians 4:4',
      l4,
    },
  });
  const stmt131 = [
    mkEntry('DEFENDER', 'STRONGEST', 'Short valid L4 summary.'),
    mkEntry('DEFENDER', 'WEAKEST', sol131L4),
    mkEntry('CHALLENGER', 'STRONGEST', 'Short valid L4 summary.'),
    mkEntry('CHALLENGER', 'WEAKEST', 'Short valid L4 summary.'),
  ];
  const val131 = validateJudgeStatement(stmt131, ts76.rounds as Record<string, string>);
  assert.ok(
    !val131.defects.some(d => d.code === 'L4_TOO_LONG'),
    '240/130 writer split: 131-char judge layers.l4 must pass L4_TOO_LONG check',
  );
  const stmt240 = [
    mkEntry('DEFENDER', 'STRONGEST', 'Short valid L4 summary.'),
    mkEntry('DEFENDER', 'WEAKEST', judge241L4.slice(0, 240)),
    mkEntry('CHALLENGER', 'STRONGEST', 'Short valid L4 summary.'),
    mkEntry('CHALLENGER', 'WEAKEST', 'Short valid L4 summary.'),
  ];
  const val240 = validateJudgeStatement(stmt240, ts76.rounds as Record<string, string>);
  assert.ok(
    !val240.defects.some(d => d.code === 'L4_TOO_LONG'),
    '240/130 writer split: 240-char judge layers.l4 must pass L4_TOO_LONG check',
  );
  const stmt241 = [
    mkEntry('DEFENDER', 'STRONGEST', 'Short valid L4 summary.'),
    mkEntry('DEFENDER', 'WEAKEST', judge241L4),
    mkEntry('CHALLENGER', 'STRONGEST', 'Short valid L4 summary.'),
    mkEntry('CHALLENGER', 'WEAKEST', 'Short valid L4 summary.'),
  ];
  const val241 = validateJudgeStatement(stmt241, ts76.rounds as Record<string, string>);
  assert.ok(
    val241.defects.some(d => d.slot === 'DEFENDER:WEAKEST' && d.code === 'L4_TOO_LONG'),
    '240/130 writer split: 241-char judge layers.l4 must fail with L4_TOO_LONG',
  );

  // 3) Checkpointed parallel PANEL_DASHBOARD_SIGNOFF_RETRY + 32768 output ceiling:
  //    (a) Default OFF / empty retry prompt slot -> 0-call no-op pass-through!
  let offCalls = 0;
  const offTransports = makeMockTransports(async () => {
    offCalls++;
    return { text: '{}' };
  });
  const cpDash = await stageBadTestimonyDashboard({
    ...ts76,
    done: false,
    cancelled: false,
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        statementEnabled: false,
        enforceSignOffRetry: false,
      },
    },
  });
  const noOpRes = await stagePanelDashboardSignOffRetry(
    { ...cpDash, stage_cursor: 'PANEL_DASHBOARD_SIGNOFF_RETRY' },
    offTransports,
  );
  assert.equal(offCalls, 0, 'PANEL_DASHBOARD_SIGNOFF_RETRY must fire 0 LLM calls when enforceSignOffRetry=false');
  assert.notEqual(noOpRes.stage_cursor, 'PANEL_DASHBOARD_SIGNOFF_RETRY');

  //    (b) Enabled with mock retry prompt + 2 incomplete seats -> runs BOTH retries in parallel with max_tokens >= 32768!
  const dashState = cpDash.bad_testimony_dashboard!;
  const reqCharges = dashState.keystone_grants_entries
    .flatMap(e => e.opponent_contradiction_charges)
    .map(c => `CHARGE ${c.num}`);
  assert.ok(reqCharges.length >= 1);
  const capturedMaxTokens: number[] = [];
  const retriedSeats: string[] = [];
  const retryTransports = makeMockTransports(async req => {
    capturedMaxTokens.push(Number(req.max_tokens || 0));
    retriedSeats.push(String(req.seat || ''));
    return {
      text: `Acknowledged ${reqCharges.join(', ')}.`,
      finish_reason: 'stop',
    };
  });
  const cpForRetry: DebateCheckpoint = {
    ...cpDash,
    done: false,
    cancelled: false,
    stage_cursor: 'PANEL_DASHBOARD_SIGNOFF_RETRY',
    panel_judgments: (ts76.panel_judgments || []).slice(0, 2).map(j => ({
      ...j,
      removed: false,
      conversation_messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'prompt' },
        { role: 'assistant', content: 'Skipped all charges.' },
      ],
    })),
    bad_testimony_dashboard: {
      ...dashState,
      config: {
        ...dashState.config,
        enforceSignOffRetry: true,
        prompts: { signOffRetryPrompt: 'MOCK_APPROVED_RETRY_PROMPT' },
      },
      sign_offs: (ts76.panel_judgments || []).slice(0, 2).map(j => ({
        seat: j.seat,
        role: 'blind_judge' as const,
        model: j.api_model,
        stage: 'PANEL_JUDGING',
        reviewed: false,
        retry_used: false,
        required_entry_ids: reqCharges,
        acknowledged_entry_ids: [],
        missing_entry_ids: reqCharges,
        passed_over_lines: [],
        status: 'UNANSWERED' as const,
        note: 'missing',
        at: new Date().toISOString(),
      })),
    },
  };
  const afterParallelRetry = await stagePanelDashboardSignOffRetry(cpForRetry, retryTransports);
  assert.equal(retriedSeats.length, 2, 'Parallel PANEL_DASHBOARD_SIGNOFF_RETRY must retry both incomplete seats');
  assert.ok(
    capturedMaxTokens.every(mt => mt >= 32768),
    `DEFAULT_PANEL_MAX_TOKENS floor must be >= 32768 (got ${JSON.stringify(capturedMaxTokens)})`,
  );
  assert.ok(
    (afterParallelRetry.bad_testimony_dashboard?.sign_offs || []).every(s => s.status === 'SIGNED_OFF' && s.retry_used),
    'Parallel PANEL_DASHBOARD_SIGNOFF_RETRY must cure both seats to SIGNED_OFF with retry_used=true',
  );
});

test('P86-12: #5249 DEFECT-PART2-1 (reserve-seated sign-off) and DEFECT-PART2-2 (Step-2 retry sign-off refresh)', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const cpDashBase = await stageBadTestimonyDashboard({
    ...ts76,
    done: false,
    cancelled: false,
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        statementEnabled: false,
        enforceSignOffRetry: true,
        prompts: { signOffRetryPrompt: 'MOCK_APPROVED_RETRY_PROMPT' },
      },
    },
  });
  const dashBase = cpDashBase.bad_testimony_dashboard!;
  const reqCharges = dashBase.keystone_grants_entries
    .flatMap(e => e.opponent_contradiction_charges)
    .map(c => `CHARGE ${c.num}`);
  assert.ok(reqCharges.length >= 1, 'ts76 must have at least 1 Part A CHARGE for sign-off tests');

  // The stored sheets are older than `rests_on`: each kept link is given it from its own claim.
  const lists = ts76.canonical_checklist || extractCanonicalChecklist(ts76.rounds);
  const claims = new Map([...lists.defender_links, ...lists.challenger_links].map(l => [l.id, l.claim]));
  const panel3 = (ts76.panel_judgments || []).slice(0, 3).map(j => ({
    ...j,
    verdict_ledger: j.verdict_ledger && {
      ...j.verdict_ledger,
      links: j.verdict_ledger.links.map(l => (claims.has(l.id) && l.status !== 'CONCEDED' ? { ...l, rests_on: halves(claims.get(l.id)!) } : l)),
    },
    removed: false,
    step2_pending_defects: [],
    statement_retry_used: true,
    statement_defects: [],
  }));
  assert.equal(panel3.length, 3);
  const templateLedger = panel3[0].verdict_ledger!;
  assert.ok(templateLedger, 'ts76 judge 0 must have a stored Wave BJ verdict_ledger');

  const stripCharges = (obj: unknown): unknown =>
    JSON.parse(JSON.stringify(obj).replace(/\bCHARGE\s+\d+\b/gi, 'ITEM_X'));

  const withCharges = (ledger: typeof templateLedger): typeof templateLedger => {
    const clone = JSON.parse(JSON.stringify(ledger)) as typeof templateLedger;
    const ackLine = ` Acknowledged ${reqCharges.join(', ')}.`;
    if (Array.isArray(clone.links) && clone.links.length > 0) {
      clone.links[0].reason = `${clone.links[0].reason || 'Reason'}${ackLine}`;
    }
    return clone;
  };

  const makeSignedOffRecord = (j: (typeof panel3)[number]) => ({
    seat: j.seat,
    role: 'blind_judge' as const,
    model: j.api_model,
    stage: 'PANEL_JUDGING',
    reviewed: true,
    retry_used: false,
    required_entry_ids: reqCharges,
    acknowledged_entry_ids: reqCharges,
    missing_entry_ids: [],
    passed_over_lines: [],
    status: 'SIGNED_OFF' as const,
    note: 'complete',
    at: new Date().toISOString(),
  });

  // (a) DEFECT-PART2-1: Reserve judge seated in PANEL_RESERVE_SUB gets deterministic Part A sign-off recorded
  //     and enters PANEL_DASHBOARD_SIGNOFF_RETRY via PANEL_CURING when it skips required CHARGEs.
  const reserveCand = ts76.seats!.reserve || ts76.seats!.alternates[0];
  assert.ok(reserveCand && reserveCand.seat, 'ts76 must have a reserve/alternate candidate');
  const reserveNoChargeJson = JSON.stringify(stripCharges(panel3[2].verdict_ledger!));
  let reserveCalls = 0;
  const reserveTransports = makeMockTransports(async () => {
    reserveCalls++;
    return { text: reserveNoChargeJson, finish_reason: 'stop' };
  });

  const cpAtReserve: DebateCheckpoint = {
    ...cpDashBase,
    done: false,
    cancelled: false,
    stage_cursor: 'PANEL_RESERVE_SUB',
    panel_judgments: [panel3[0], panel3[1]],
    posture_accepted: {
      ...(ts76.posture_accepted || {}),
      [reserveCand.seat]: true,
    },
    posture_exchanges: {
      ...(ts76.posture_exchanges || {}),
      [reserveCand.seat]: {
        seat: reserveCand.seat,
        status: 'PLACED',
        placed: true,
        prompt: 'posture',
        reply: 'ACCEPTED',
        lines: [],
        at: new Date().toISOString(),
      },
    },
    pending_panel_sub: {
      failed_slot_idx: 2,
      failed_seat: panel3[2].seat,
      failed_reason: 'TEST_PRIMARY_TIMEOUT',
      succeeded_outcomes: [panel3[0], panel3[1]],
      slot_outcomes: [panel3[0], panel3[1], null],
      remaining_failed_slots: [],
      tried_seats: [],
      rejected_subs: [],
    },
    bad_testimony_dashboard: {
      ...dashBase,
      sign_offs: [makeSignedOffRecord(panel3[0]), makeSignedOffRecord(panel3[1])],
    },
  };

  const afterReserve = await stagePanelReserveSub(cpAtReserve, reserveTransports);
  assert.equal(reserveCalls, 1, 'stagePanelReserveSub must execute 1 judge call for the reserve seat');
  assert.equal(afterReserve.stage_cursor, 'PANEL_CURING');
  const reserveSignOffs = (afterReserve.bad_testimony_dashboard?.sign_offs || []).filter(
    r => r.seat === reserveCand.seat && r.stage === 'PANEL_JUDGING',
  );
  assert.equal(
    reserveSignOffs.length,
    1,
    `DEFECT-PART2-1: reserve seat ${reserveCand.seat} must have a recorded PANEL_JUDGING sign-off`,
  );
  assert.equal(
    reserveSignOffs[0].missing_entry_ids.length,
    reqCharges.length,
    'DEFECT-PART2-1: reserve seat skipping all CHARGEs must record all required entries as missing',
  );
  assert.notEqual(reserveSignOffs[0].status, 'SIGNED_OFF');

  let curingCallsAfterReserve = 0;
  const noCallTransports = makeMockTransports(async () => {
    curingCallsAfterReserve++;
    return { text: '{}', finish_reason: 'stop' };
  });
  const afterReserveCuring = await stagePanelCuring(afterReserve, noCallTransports);
  assert.equal(curingCallsAfterReserve, 0);
  assert.equal(
    afterReserveCuring.stage_cursor,
    'PANEL_DASHBOARD_SIGNOFF_RETRY',
    'DEFECT-PART2-1: reserve-seated judge with incomplete sign-off must route to PANEL_DASHBOARD_SIGNOFF_RETRY',
  );

  // (b1) DEFECT-PART2-2 (cure direction): Pass-1 incomplete judge that cures all CHARGEs during Step-2 retry
  //      must have its sign-off refreshed to SIGNED_OFF and SKIP PANEL_DASHBOARD_SIGNOFF_RETRY.
  const curedStep2Json = JSON.stringify(withCharges(templateLedger));
  let step2CureCalls = 0;
  const step2CureTransports = makeMockTransports(async () => {
    step2CureCalls++;
    return { text: curedStep2Json, finish_reason: 'stop' };
  });
  const cpStep2Cure: DebateCheckpoint = {
    ...cpDashBase,
    done: false,
    cancelled: false,
    stage_cursor: 'PANEL_CURING',
    contradiction_checked: false,
    panel_judgments: [
      {
        ...panel3[0],
        step2_pending_defects: [
          { item_id: 'D-L1', code: 'MISSING_FOUR_PARTS', reason: 'test step2 cure' },
        ],
      },
      panel3[1],
      panel3[2],
    ],
    bad_testimony_dashboard: {
      ...dashBase,
      sign_offs: [
        {
          seat: panel3[0].seat,
          role: 'blind_judge',
          model: panel3[0].api_model,
          stage: 'PANEL_JUDGING',
          reviewed: false,
          retry_used: false,
          required_entry_ids: reqCharges,
          acknowledged_entry_ids: [],
          missing_entry_ids: reqCharges,
          passed_over_lines: [],
          status: 'UNANSWERED',
          note: 'pass1 missed all charges',
          at: new Date().toISOString(),
        },
        makeSignedOffRecord(panel3[1]),
        makeSignedOffRecord(panel3[2]),
      ],
    },
  };
  const afterStep2Cure = await stagePanelCuring(cpStep2Cure, step2CureTransports);
  assert.equal(step2CureCalls, 1, 'Step-2 retry must execute once for seat 0');
  const seat0CuredSignOffs = (afterStep2Cure.bad_testimony_dashboard?.sign_offs || []).filter(
    r => r.seat === panel3[0].seat && r.stage === 'PANEL_JUDGING',
  );
  assert.equal(seat0CuredSignOffs.length, 1, 'DEFECT-PART2-2: sign_offs must replace in place with 0 duplicates');
  assert.equal(
    seat0CuredSignOffs[0].status,
    'SIGNED_OFF',
    'DEFECT-PART2-2: Step-2 retry that adds all CHARGEs must refresh sign-off to SIGNED_OFF',
  );
  assert.equal(seat0CuredSignOffs[0].missing_entry_ids.length, 0);
  assert.equal(
    afterStep2Cure.stage_cursor,
    'JUDGE_CONTRADICTION',
    'DEFECT-PART2-2: cured Step-2 sign-off must skip unnecessary PANEL_DASHBOARD_SIGNOFF_RETRY',
  );

  // (b2) DEFECT-PART2-2 (drop direction): Pass-1 SIGNED_OFF judge that DROPS CHARGEs during Step-2 retry
  //      must have its sign-off refreshed to incomplete and ENTER PANEL_DASHBOARD_SIGNOFF_RETRY.
  const droppedStep2Json = JSON.stringify(stripCharges(templateLedger));
  let step2DropCalls = 0;
  const step2DropTransports = makeMockTransports(async () => {
    step2DropCalls++;
    return { text: droppedStep2Json, finish_reason: 'stop' };
  });
  const cpStep2Drop: DebateCheckpoint = {
    ...cpDashBase,
    done: false,
    cancelled: false,
    stage_cursor: 'PANEL_CURING',
    contradiction_checked: false,
    panel_judgments: [
      {
        ...panel3[0],
        step2_pending_defects: [
          { item_id: 'D-L1', code: 'MISSING_FOUR_PARTS', reason: 'test step2 drop' },
        ],
      },
      panel3[1],
      panel3[2],
    ],
    bad_testimony_dashboard: {
      ...dashBase,
      sign_offs: [
        makeSignedOffRecord(panel3[0]),
        makeSignedOffRecord(panel3[1]),
        makeSignedOffRecord(panel3[2]),
      ],
    },
  };
  const afterStep2Drop = await stagePanelCuring(cpStep2Drop, step2DropTransports);
  assert.equal(step2DropCalls, 1, 'Step-2 retry must execute once for seat 0');
  const seat0DroppedSignOffs = (afterStep2Drop.bad_testimony_dashboard?.sign_offs || []).filter(
    r => r.seat === panel3[0].seat && r.stage === 'PANEL_JUDGING',
  );
  assert.equal(seat0DroppedSignOffs.length, 1, 'DEFECT-PART2-2: sign_offs must replace in place with 0 duplicates');
  assert.equal(
    seat0DroppedSignOffs[0].missing_entry_ids.length,
    reqCharges.length,
    'DEFECT-PART2-2: Step-2 retry dropping all CHARGEs must refresh missing_entry_ids',
  );
  assert.notEqual(seat0DroppedSignOffs[0].status, 'SIGNED_OFF');
  assert.equal(
    afterStep2Drop.stage_cursor,
    'PANEL_DASHBOARD_SIGNOFF_RETRY',
    'DEFECT-PART2-2: dropped Step-2 CHARGEs must route to PANEL_DASHBOARD_SIGNOFF_RETRY',
  );
});
