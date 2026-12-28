import test from 'node:test';
import assert from 'node:assert/strict';

import {
  passedOverNumbers,
  clearStaleGradeWordsOnChange,
  applyReconsiderationAndOversight,
  applyJudgeOversightAnswers,
  validateJudgeStatement,
} from '../core/verdict_ledger.ts';
import { keystoneFaults } from '../core/keystone_statement.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import type { DebateCheckpoint } from '../types.ts';

test('NEW-R84-1: passedOverNumbers expands inclusive ranges ("40-42", "40 to 42", "40 through 42") on STRONGEST & WEAKEST', () => {
  const s1 = passedOverNumbers('Lines 40-42 do not press harder than the keystone line.');
  assert.deepEqual([...s1].sort((a, b) => a - b), [40, 41, 42]);

  const s2 = passedOverNumbers('Lines 12 to 15 and 20 through 22 plus 30 thru 31 were weaker.');
  for (const n of [12, 13, 14, 15, 20, 21, 22, 30, 31]) assert.ok(s2.has(n), `missing ${n}`);

  // Guard: huge ranges > 50 are not blindly expanded, while endpoints remain parsed.
  const s3 = passedOverNumbers('1-500');
  assert.ok(s3.has(1) && s3.has(500) && !s3.has(250));

  // Guard: Scripture chapter:verse(-verse) references like "Matt 1:18-25" must not expand into fake line numbers.
  const s4 = passedOverNumbers('See Matt 1:18-25; line 40 was weaker.');
  assert.ok(s4.has(40) && !s4.has(18) && !s4.has(20) && !s4.has(25));

  // End-to-end validateJudgeStatement accepts "40-42" and "40 through 42" when listed items are [40, 41, 42].
  const layers = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'sperma (G4690)', l3: 'Acts 2:30', l4: 'Valid summary.' };
  const stmts = [
    { side: 'DEFENDER', point: 'STRONGEST', line: 'My own line', why: 'Strongest chain step.', layers, passed_over: 'Lines 40-42 are weaker than the direct keystone press because they target auxiliary steps.' },
    { side: 'DEFENDER', point: 'WEAKEST', line: 'Weak line', fault: 'NONE', why: 'No fault.', layers, passed_over: 'Lines 40 through 42 are already answered in the rounds and do not weaken the chain.' },
    { side: 'CHALLENGER', point: 'STRONGEST', line: 'Challenger line', why: 'Presses the premise.', layers },
    { side: 'CHALLENGER', point: 'WEAKEST', line: 'Challenger weak', fault: 'NONE', why: 'No fault.', layers },
  ] as any[];
  const val = validateJudgeStatement(stmts, { CR1: 'Romans 1:3 "made of the seed of David"' }, undefined, {
    phase2S1Enabled: true,
    listedPageItemsBySide: {
      CHALLENGER: { keystone_charges: [40, 41, 42], charges: [], bad_testimony: [], not_stated: [], textByNum: {} },
      DEFENDER: { keystone_charges: [], charges: [40, 41, 42], bad_testimony: [], not_stated: [], textByNum: {} },
    },
  } as any);
  assert.equal(val.defects.filter(d => d.code === 'PASSED_OVER_REQUIRED').length, 0);

  // Missing number in range still triggers PASSED_OVER_REQUIRED.
  const valMissing = validateJudgeStatement(
    [{ ...stmts[0], passed_over: 'Lines 40-41 are weaker than the direct keystone press because they target auxiliary steps.' }, ...stmts.slice(1)],
    { CR1: 'Romans 1:3 "made of the seed of David"' },
    undefined,
    {
      phase2S1Enabled: true,
      listedPageItemsBySide: {
        CHALLENGER: { keystone_charges: [40, 41, 42], charges: [], bad_testimony: [], not_stated: [], textByNum: {} },
        DEFENDER: { keystone_charges: [], charges: [40, 41, 42], bad_testimony: [], not_stated: [], textByNum: {} },
      },
    } as any,
  );
  assert.equal(valMissing.defects.filter(d => d.code === 'PASSED_OVER_REQUIRED').length, 1);
});

test('NEW-R84-2: keystone_statement plain() strips token-boundary single quotes (incl. adjacent pairs) while preserving interior apostrophes', () => {
  const rounds = {
    CR1: "Romans 1:3 says Christ was made of the seed of David's house according to the flesh, before they came together and took his wife.",
  };
  const lines = [
    { id: 'D1', side: 'DEFENDER' as const, verses: ['Romans 1:3'], grants: [] },
  ];
  const links = [
    {
      id: 'D1',
      keystone_lines: [
        {
          line: 'Romans 1:3',
          words: "'seed' ... 'David's' 'house' ... 'came together' 'and' 'took'",
          footing: { l1: 'Romans 1:3', l2: 'sperma G4690', l3: '' },
        },
        {
          line: 'Romans 1:3',
          words: "'seed','of','David's'",
          footing: { l1: 'Romans 1:3', l2: 'sperma G4690', l3: '' },
        },
      ],
    },
  ];
  const faults = keystoneFaults(links, lines, rounds);
  assert.equal(faults.length, 0, `expected 0 faults, got: ${JSON.stringify(faults)}`);
});

test('NEW-R84-5: grade changes clear stale reason / break fields across reconsideration, oversight veto, and oversight answers', () => {
  const validLayers = {
    l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
    l2: 'sperma (G4690) seed',
    l3: 'Acts 2:30 "of the fruit of his loins"',
    links: {
      l1: 'Romans 1:3 states Davidic seed according to the flesh.',
      l2: 'sperma (G4690) gives the lexical seed sense.',
      l3: 'Acts 2:30 confirms fruit of David loins.',
    },
    l4: 'Reconsidered grade stands on both lower layers.',
  };

  // Helper unit check: DEFENDER_LINK_BROKEN -> CHALLENGER_LINK_BROKEN wipes old-side break fields + reason,
  // while preserving both_agree when meanings stay (callers clear both_agree when replacement meanings omit it).
  const col: any = {
    grade: 'DEFENDER_LINK_BROKEN',
    pressed_verse: 'Matthew 1:20',
    quoted_answer: 'Old defender quote',
    why_not_fit: 'Old defender break text',
    both_agree: 'Both sides read Matthew 1:20 as speaking of conception.',
    meanings: [{ side: 'DEFENDER', meaning: 'Spirit origin' }],
    rows_answered: [{ verse: 'Matthew 1:20', rows: ['old'] }],
    reason: 'Old defender break reason',
  };
  clearStaleGradeWordsOnChange('collision', col, 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN');
  assert.equal(col.pressed_verse, undefined);
  assert.equal(col.quoted_answer, undefined);
  assert.equal(col.why_not_fit, undefined);
  assert.equal(col.both_agree, 'Both sides read Matthew 1:20 as speaking of conception.');
  assert.equal(col.rows_answered, undefined);
  assert.equal(col.reason, undefined);

  const ac: any = { grade: 'MEETS', quote_not_found: true, quoted_answer: 'Old quote', rows_answered: [{ verse: 'Matthew 1:20', rows: ['x'] }] };
  clearStaleGradeWordsOnChange('answer_check', ac, 'MEETS', 'UNANSWERED');
  assert.equal(ac.quote_not_found, undefined);
  assert.equal(ac.quoted_answer, undefined);
  assert.equal(ac.rows_answered, undefined);

  // Direct oversight VETO path (explicit oversightGoesToJudge: false) clears stale reason & why_not_fit
  // while keeping both_agree when meanings stay unchanged.
  const baseLedger: any = {
    links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'Old conceded text', layers: validLayers }],
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS', quoted_answer: 'Old quote', layers: validLayers }],
    collisions: [{
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:20',
      grade: 'DEFENDER_LINK_BROKEN',
      pressed_verse: 'Matthew 1:20',
      quoted_answer: 'Old quote',
      why_not_fit: 'Old break reason',
      both_agree: 'Shared text point on Matthew 1:20.',
      meanings: [{ side: 'DEFENDER', meaning: 'Spirit origin' }],
      reason: 'Stale break reason that must be cleared',
      layers: validLayers,
    }],
  };
  const vetoRes = applyReconsiderationAndOversight(
    baseLedger,
    'sol',
    { items: [] },
    [],
    [{ seat: 'sol', item_id: 'P1', verdict: 'VETO', layers: validLayers, reason: '' }],
    undefined,
    undefined,
    { oversightFindingsToJudgeOnly: false },
  );
  assert.equal(vetoRes.ledger.collisions[0].grade, 'UNDERDETERMINED');
  assert.equal(vetoRes.ledger.collisions[0].reason, undefined, 'Oversight VETO must clear stale col.reason');
  assert.equal(vetoRes.ledger.collisions[0].why_not_fit, undefined);
  assert.equal(vetoRes.ledger.collisions[0].both_agree, 'Shared text point on Matthew 1:20.');

  // Live switch-ON path via applyJudgeOversightAnswers:
  // (a) CORRECTED without replacement meanings keeps both_agree while clearing stale reason/why_not_fit;
  // (b) CORRECTED with replacement meanings omitting both_agree clears both_agree.
  const ovColKeep = applyJudgeOversightAnswers(
    baseLedger,
    [{ seat: 'sol', item_id: 'P1', kind: 'collision', current_grade: 'DEFENDER_LINK_BROKEN', verdict: 'VETO', reason: 'Rival meaning unweighed', layers: validLayers }],
    [{ item_id: 'P1', answer: 'CORRECTED', grade: 'UNDERDETERMINED', words: 'Rival readings remain open on Matthew 1:20.', layers: validLayers }],
  );
  assert.equal(ovColKeep.ledger.collisions[0].grade, 'UNDERDETERMINED');
  assert.equal(ovColKeep.ledger.collisions[0].reason, 'Rival readings remain open on Matthew 1:20.');
  assert.equal(ovColKeep.ledger.collisions[0].why_not_fit, undefined, 'CORRECTED must clear stale why_not_fit');
  assert.equal(ovColKeep.ledger.collisions[0].pressed_verse, undefined, 'CORRECTED must clear stale pressed_verse');
  assert.equal(ovColKeep.ledger.collisions[0].quoted_answer, undefined, 'CORRECTED must clear stale quoted_answer');
  assert.equal(ovColKeep.ledger.collisions[0].both_agree, 'Shared text point on Matthew 1:20.', 'both_agree must stay when meanings stay');

  const ovColReplace = applyJudgeOversightAnswers(
    baseLedger,
    [{ seat: 'sol', item_id: 'P1', kind: 'collision', current_grade: 'DEFENDER_LINK_BROKEN', verdict: 'VETO', reason: 'Rival meaning unweighed', layers: validLayers }],
    [{
      item_id: 'P1',
      answer: 'CORRECTED',
      grade: 'UNDERDETERMINED',
      words: 'Updated rival readings.',
      meanings: [{ side: 'DEFENDER', meaning: 'Updated defender reading' }, { side: 'CHALLENGER', meaning: 'Updated challenger reading' }],
      layers: validLayers,
    }],
  );
  assert.equal(ovColReplace.ledger.collisions[0].grade, 'UNDERDETERMINED');
  assert.equal(ovColReplace.ledger.collisions[0].both_agree, undefined, 'replacement meanings omitting both_agree must clear both_agree');

  // applyJudgeOversightAnswers changing answer_check MEETS -> UNANSWERED clears stale quoted_answer.
  const ovAnsRes = applyJudgeOversightAnswers(
    baseLedger,
    [{ seat: 'sol', item_id: 'V1', kind: 'answer_check', current_grade: 'MEETS', verdict: 'VETO', reason: 'Unanswered', layers: validLayers }],
    [{ item_id: 'V1', answer: 'CORRECTED', grade: 'UNANSWERED', words: 'No answer laid.', layers: validLayers }],
  );
  assert.equal(ovAnsRes.ledger.answer_checks[0].grade, 'UNANSWERED');
  assert.equal(ovAnsRes.ledger.answer_checks[0].quoted_answer, undefined, 'Changing to UNANSWERED must clear old quoted_answer');
});

test('NEW-R84-4: stepDebate sums elapsed_ms across multi-step stage runs and records STEP_1 / STEP_2', async t => {
  const mkLedger = () => ({
    links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true }],
    answer_checks: [],
    collisions: [],
    statement: [
      { side: 'DEFENDER', point: 'STRONGEST', line: 'D1', why: 'Strong' },
      { side: 'DEFENDER', point: 'WEAKEST', line: 'D1', fault: 'NONE', why: 'None' },
      { side: 'CHALLENGER', point: 'STRONGEST', line: 'C1', why: 'Strong' },
      { side: 'CHALLENGER', point: 'WEAKEST', line: 'C1', fault: 'NONE', why: 'None' },
    ],
  });
  const cp0 = {
    run_token: 'ODV1-r84-timing',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    stage_cursor: 'PANEL_P6_AUDIT',
    completed_stages: [],
    done: false,
    request: {
      topic: 'Timing test',
      defender: { engine: 'sonnet', profile: 'oracle', api_model: 'claude-sonnet-5-6' },
      challenger: { engine: 'sonnet', profile: 'plain', api_model: 'claude-sonnet-5-6' },
      bad_testimony_dashboard: {
        enabled: true,
        statementEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        violationStatementsEnabled: true,
      },
    },
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
    panel_judgments: [
      { seat: 'sol', removed: false, api_model: 'gpt-6.2-sol', fam: 'openai', raw_text: 'DERIVED SUMMARY', verdict_ledger: mkLedger() },
      { seat: 'spark', removed: false, api_model: 'meta-muse', fam: 'openrouter', raw_text: 'DERIVED SUMMARY', verdict_ledger: mkLedger() },
    ],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    stage_times: {},
    bad_testimony_dashboard: {
      entries: [],
      warnings: [],
      phase2_p6_audited_seats: [],
      phase2_judge_violations: {},
    },
  } as unknown as DebateCheckpoint;

  const transports = {
    llm: {
      call: async () => {
        await new Promise(r => setTimeout(r, 5));
        return {
          text: '{"items":[{"side":"DEFENDER","point":"WEAKEST","named":"YES"}],"unequal":"NO","outside":"NO","taken_as_given":"NO","violations":[]}',
          finish_reason: 'stop',
          prompt_tokens: 10,
          completion_tokens: 10,
          ms: 5,
        };
      },
    },
  } as any;

  // One audit a step: the sum of the steps is what is tested here.
  const beside = process.env.AUDITS_SIDE_BY_SIDE_ENABLED;
  process.env.AUDITS_SIDE_BY_SIDE_ENABLED = 'false';
  t.after(() => (beside === undefined ? delete process.env.AUDITS_SIDE_BY_SIDE_ENABLED : (process.env.AUDITS_SIDE_BY_SIDE_ENABLED = beside)));
  const cp1 = await stepDebate(cp0, transports);
  assert.equal(cp1.stage_cursor, 'PANEL_P6_AUDIT');
  const s1 = cp1.stage_times?.PANEL_P6_AUDIT_STEP_1;
  assert.ok(s1 && typeof s1.elapsed_ms === 'number' && Number.isFinite(s1.elapsed_ms), 'STEP_1 must record finite elapsed_ms');
  assert.equal((s1 as any).duration_ms, undefined);

  const cp2 = await stepDebate(cp1, transports);
  assert.notEqual(cp2.stage_cursor, 'PANEL_P6_AUDIT');
  const total = cp2.stage_times?.PANEL_P6_AUDIT;
  const st1 = cp2.stage_times?.PANEL_P6_AUDIT_STEP_1;
  const st2 = cp2.stage_times?.PANEL_P6_AUDIT_STEP_2;
  assert.ok(total && typeof total.elapsed_ms === 'number' && Number.isFinite(total.elapsed_ms), 'merged PANEL_P6_AUDIT must have finite elapsed_ms');
  assert.ok(st1 && typeof st1.elapsed_ms === 'number' && Number.isFinite(st1.elapsed_ms));
  assert.ok(st2 && typeof st2.elapsed_ms === 'number' && Number.isFinite(st2.elapsed_ms));
  assert.equal(total.elapsed_ms, st1.elapsed_ms + st2.elapsed_ms, 'merged elapsed_ms must equal STEP_1 + STEP_2');
  assert.equal((total as any).duration_ms, undefined);
});
