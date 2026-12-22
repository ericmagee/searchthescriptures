import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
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
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  mergeStatementEntries,
  parseJudgeLedgerJson,
  parseStatementOnlyJson,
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
import { stageBadTestimonyDashboard } from '../orchestrator/stages_dashboard.ts';
import { stagePanelBuild, stagePanelCuring, stagePanelJudging } from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');

function loadStoredCheckpoint(runKey: 'ts74' | 'ts75' | 'ts76'): DebateCheckpoint {
  const p = path.join(REPO_ROOT, 'inputs', runKey, 'checkpoint.json');
  const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as DebateCheckpoint & { checkpoint?: DebateCheckpoint };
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
        l1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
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
        l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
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
        l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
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
        l1: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
        l2: 'NOT LAID',
        l3: 'Matthew 1:18 "before they came together, she was found with child"',
        l4: 'Weakest point because L1 and L3 leave the sequence contested.',
      },
    },
  ];
}

function buildCleanLedgerPayload(cp: DebateCheckpoint, statement?: JudgeStatementEntry[]): Record<string, unknown> {
  const cl = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const base: Record<string, unknown> = {
    links: [
      ...cl.defender_links.map(l => ({
        id: l.id,
        side: 'DEFENDER',
        status: 'STANDS',
        ...(l.is_keystone ? { reason: 'Evaluated all laid lines and charges on the page.' } : {}),
      })),
      ...cl.challenger_links.map(l => ({
        id: l.id,
        side: 'CHALLENGER',
        status: 'STANDS',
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

  // Part A slots carry A & B; Part B & Sign-Off slots remain strictly empty pending Ruling 77 approval!
  assert.equal(DASHBOARD_JUDGE_HEADER_SLOT, EXACT_A);
  assert.equal(DASHBOARD_KEYSTONE_QUESTION_SLOT, EXACT_B);
  assert.equal(DASHBOARD_ADMIN_STEP1_PROMPT_SLOT, '');
  assert.equal(DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT, '');
  assert.equal(DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT, '');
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
    if (req.stage === 'PANEL_CURING_STATEMENT_RETRY') {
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
  // Zero grade-ledger retries fired; S5 fired ONLY for seat1 and seat2 (NOT seat0)
  assert.equal(step2RetryCalls.length, 0);
  assert.equal(stmtRetryPrompts.length, 2);
  assert.deepEqual(
    stmtRetryPrompts.map(p => p.seat).sort(),
    [seat1, seat2].sort(),
  );
  for (const p of stmtRetryPrompts) {
    assert.ok(p.prompt.includes(PHASE1_STATEMENT_RETRY_PROMPT_S5));
  }

  // Verify buildStatementRetryUserPrompt verbatim S5 tail
  const builtS5 = buildStatementRetryUserPrompt([
    { slot: 'DEFENDER:WEAKEST', code: 'LINE_NOT_IN_ROUND', reason: 'not in round' },
  ]);
  assert.ok(builtS5.endsWith(PHASE1_STATEMENT_RETRY_PROMPT_S5));

  const out0 = cpCured.panel_judgments.find(j => j.seat === seat0)!;
  const out1 = cpCured.panel_judgments.find(j => j.seat === seat1)!;
  const out2 = cpCured.panel_judgments.find(j => j.seat === seat2)!;

  // Seat 0: clean without retry
  assert.equal(out0.removed, false);
  assert.equal(out0.statement_retry_used ?? false, false);
  assert.deepEqual(out0.statement_defects, []);
  assert.equal(out0.judge_statement?.length, 4);

  // Seat 1: S5 partial-slot reply merged cleanly with Pass-1's 3 valid slots!
  assert.equal(out1.removed, false);
  assert.equal(out1.statement_retry_used, true);
  assert.deepEqual(out1.statement_defects, []);
  assert.equal(out1.judge_statement?.length, 4);
  assert.equal(validateJudgeStatement(out1.judge_statement, ts76.rounds).valid, true);
  assert.deepEqual(out1.derived_outcome, preDerivedBySeat.get(seat1));

  // Seat 2: S5 failed, passive defect recorded, NEVER disqualified, 0 grades altered!
  assert.equal(out2.removed, false, 'S5 failure MUST NEVER disqualify a judge!');
  assert.equal(out2.statement_retry_used, true);
  assert.ok((out2.statement_defects?.length || 0) >= 1);
  assert.equal(out2.statement_defects?.[0].code, 'MALFORMED_STATEMENT_JSON');
  assert.deepEqual(out2.derived_outcome, preDerivedBySeat.get(seat2));
  assert.ok(
    cpCured.enforcer_log.some(
      l => l.seat === seat2 && l.rule === 'PHASE1-STATEMENT' && l.cure_status === 'RECORD-ONLY',
    ),
  );
  // Pipeline advances cleanly without bench sub or FAILED!
  assert.notEqual(cpCured.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.notEqual(cpCured.stage_cursor, 'FAILED');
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
    if (req.stage === 'PANEL_CURING_STATEMENT_RETRY') {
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

  // Case A (seat0): grade retry ran, Pass-1 valid statement was PRESERVED, and 0 S5 calls were needed!
  assert.deepEqual(stageCallsBySeat.get(seat0), ['PANEL_JUDGING', 'PANEL_CURING_STEP2_RETRY']);
  const j0Post = cpCured.panel_judgments.find(j => j.seat === seat0)!;
  assert.equal(j0Post.removed, false);
  assert.equal(j0Post.judge_statement?.length, 4);
  assert.equal(j0Post.verdict_ledger?.statement?.length, 4);
  assert.deepEqual(j0Post.statement_defects, []);

  // Case B (seat1): grade retry ran FIRST, then S5 ran ONCE afterward because statement was missing!
  assert.deepEqual(stageCallsBySeat.get(seat1), [
    'PANEL_JUDGING',
    'PANEL_CURING_STEP2_RETRY',
    'PANEL_CURING_STATEMENT_RETRY',
  ]);
  const j1Post = cpCured.panel_judgments.find(j => j.seat === seat1)!;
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
