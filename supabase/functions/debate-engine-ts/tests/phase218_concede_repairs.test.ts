/** The answer to a concede: an approved ground is shown once to each judge who holds it, and an answer that parts from its own sheet goes back once (Wall 19376 B, 19363 A). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ownSheetQuestionsOn } from '../core/own_sheet_questions.ts';
import { AGREE_AFTER_A_REFUSAL, answerBesideAnotherGrade, sameGround } from '../core/concede_repairs.ts';
import { validateConcedeAnswersVsAcknowledgment } from '../core/bad_testimony_dashboard.ts';
import { parseConcedeAnswersArray, parseJudgeLedgerJson } from '../core/verdict_ledger.ts';
import { approvedGroundsOf, approvedGroundWaits, checkOverrides } from '../orchestrator/override_check.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runWaveBjReconPhaseForOutcomes, stagePanelOverrideCheck, takeGradeWithLayers } from '../orchestrator/stages_panel.ts';
import { buildApprovedGroundPrompt, buildPhase2B3RuleText, formatPhase2ConcedeDefectLine } from '../prompts/panel_prompts.ts';

for (const n of ['OVERRIDE_KEYSTONE_FACT_ENABLED', 'OVERRIDE_TWO_APPROVERS_ENABLED', 'FOUR_LAYERS_REQUIRED_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED', 'JUDGES_LAYERS_RULE_ENABLED', 'DECISION_STATEMENTS_ENABLED', 'CIRCULAR_STEP_DRAFT5_ENABLED', 'RECON_ANSWERS_SHOWN_ENABLED']) process.env[n] = 'true';
const on = (yes = true): void => { if (yes) process.env.CONCEDE_REPAIRS_ENABLED = 'true'; else delete process.env.CONCEDE_REPAIRS_ENABLED; };

const ACTS = 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const LINE = 'The oath is kept in Joseph, of his own body.';
const LAYERS = { l1: `Acts 2:30 "${ACTS}"`, l2: 'osphys (G3751), the loin', l3: `Romans 1:3 "${ROMANS}"`, links: { l1: 'The oath is of the fruit of his loins.', l2: 'The word is of the body.', l3: 'The seed is according to the flesh.' }, l4: 'The step is drawn from the rows.' };
const OWN = { ...LAYERS, l4: 'By my own reading the rows carry the step.' };
const SAID = 'Acts 2:30 and Romans 1:3 lead to the step, so the line is no fault.';
const GROUND = process.env.CIRCULAR_RULE_DRAFT3_ENABLED === 'true' && process.env.CIRCULAR_STEP_DRAFT5_ENABLED === 'true' ? "No row has to state it, and it is not circular because the other side reads a row in another way." : "The step is that side's answer, or an act by which that answer is true, and the rows are laid to reach it.";
const SHOWN = [{ row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'The rows are laid to reach it.' }];
const POSTURE = 'R1. I will use only the authorized sources.\nI ACCEPT THIS READER POSTURE';
const vote = (a: string) => JSON.stringify({ fault: 'It takes the answer as given.', affirms: 'x y', answer: a, needs: 'NOTHING', part: 'NONE', other: 'NOT ASKED', names: 'NOT ASKED', layers: LAYERS, statement: 'The rows lead there.' });
const RESULT = 'The DEFENDER holds D1 by Acts 2:30; the CHALLENGER holds C1 by Romans 1:3.';

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const id = side === 'DEFENDER' ? 'D1' : 'C1';
  const R = side === 'DEFENDER' ? 'CR2' : 'DR2';
  const item = (over: object = {}) => ({ num: 1, line: `[${R}] ${LINE}`, ground: GROUND, shown: SHOWN, layers: LAYERS, ...over });
  const approvedItem = { ...item(), outcome: 'APPROVED', checks: [{ checker_seat: 'btd_admin', checker_model: 'x', checker_name: 'Dashboard admin', answer: 'SHOWN' }, { checker_seat: 'sol62', checker_model: 'y', checker_name: 'Enforcer', answer: 'SHOWN' }] };
  const make = (more: { central?: boolean; first?: object } = {}) => {
    const cp: any = createInitialCheckpoint({ topic: 'Did Christ have a biological father?', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3 } as any, `p218-${side}`);
    cp.rounds = { CR1: 'D1: Seed of David.\nYes, he had a father.', DR1: 'C1: Holy Ghost.\nNo, he had none.', [R]: `LINK ONE\n[L1] Acts 2:30 "${ACTS}"\n[L3] Romans 1:3 "${ROMANS}"\n[L4] ${LINE}` };
    cp.seats = { judges: [], alternates: [], enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true } };
    cp.canonical_checklist = { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Seed of David.', is_keystone: true }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Holy Ghost.', is_keystone: true }], pressed_verses: [], collisions: [] };
    const entry = { num: 1, side, round: R, entered_after_round: 2, line_pos_in_round: 0, link_id: id, quote: LINE, class: 'CLASS 1', card: { l1_verse: 'Acts 2:30', l2_lexicon: {}, l3_support: 'NONE', l4_footing: {}, establishment: 'It takes the answer as given.' }, status: 'OPEN', count: 3, laid_in_rounds: [R], laid_quotes: [LINE] };
    const over = { id, answer: 'OVERRIDE', counts: [approvedItem], lines: ['x'], layers: LAYERS, override_ground_status: 'GROUND SHOWN' };
    cp.bad_testimony_dashboard = { enabled: true, config: { enabled: true, partAEnabled: true, phase2Enabled: true, concedeByCountEnabled: true }, keystone_grants_entries: [], phase2_ledger: [entry], phase2_entered_conceded: [{ id, side, source: 'COUNT', line_nums: [1] }], ...(more.central === false ? {} : { phase2_central_concede_answers: [over] }) };
    cp.central_enforcer_ref = { items: [] };
    const links = [['D1', 'DEFENDER'], ['C1', 'CHALLENGER']].map(([i, s]) => ({ id: i, side: s, status: i === id ? 'CONCEDED' : 'STANDS', is_keystone: true, layers: { ...LAYERS, statement: SAID } }));
    const agree = { id, answer: 'AGREE', lines: ['x'], layers: { ...LAYERS, statement: SAID } };
    cp.panel_judgments = [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, conversation_messages: [], verdict_ledger: { links, answer_checks: [], collisions: [], concede_answers: [more.first || agree], result_statement: 'an old one for both' } }];
    cp.stage_cursor = 'SENDBACK_REREAD_GATE';
    return { cp, over };
  };
  const go = async (cp: any, first: unknown, say: (r: any) => string = () => vote('SHOWN'), next_reply?: () => unknown) => {
    const asked: any[] = [];
    const next: any = await stagePanelOverrideCheck({ ...cp, stage_cursor: 'PANEL_OVERRIDE_CHECK', override_check_resume: cp.stage_cursor }, {
      llm: { async call(r: any) {
        asked.push(r);
        if (/^PANEL_APPROVED_GROUND(_LAYERS)?$/.test(r.stage)) { const reply = next_reply ? next_reply() : first; if (reply instanceof Error) throw reply; return { text: typeof reply === 'string' ? reply : JSON.stringify(reply), finish_reason: 'stop' }; }
        return { text: /POSTURE/.test(r.stage) ? POSTURE : say(r), finish_reason: 'stop' };
      } },
      db: { readVersesByRefs: async () => [{ book: 'Acts', chapter: 2, verse: 30, text: ACTS }, { book: 'Romans', chapter: 1, verse: 3, text: ROMANS }], readOriginalWords: async () => [], readLexiconWords: async () => [] },
    } as any);
    return { asked, next, j: next.panel_judgments[0], ca: next.panel_judgments[0].verdict_ledger.concede_answers[0], link: next.panel_judgments[0].verdict_ledger.links.find((l: any) => l.id === id) };
  };
  const lift = (over: object = {}, grade: object | null = {}) => ({
    concede_answers: [{ id, answer: 'OVERRIDE', counts: [item({ layers: OWN, ...over })], lines: ['x'], layers: OWN, statement: SAID }],
    links: grade ? [{ id, side, status: 'STANDS', layers: OWN, statement: SAID, ...grade }] : [], result_statement: RESULT,
  });

  test(`CR-1 ${side}: an enforcer's approved ground goes once to the judge who holds the concede, and names no judge`, async () => {
    on();
    const { cp } = make();
    assert.equal(approvedGroundWaits(cp), true);
    const { asked, next, ca, link, j } = await go(cp, lift());
    assert.deepEqual(asked.map(r => r.stage), ['PANEL_APPROVED_GROUND'], 'the same ground is not put to the approvers again');
    const page = asked[0].messages.at(-1).content;
    for (const s of [GROUND, LINE, SHOWN[0].words, LAYERS.l4, AGREE_AFTER_A_REFUSAL, 'Your vote stays your own.', 'On AGREE the link is graded CONCEDED.', 'The approval lets the ground be entered; it does not decide your answer.', 'An answer without its layers goes back once. A ground that is not approved is not asked again here.', 'With AGREE, the list of link grades is empty; your answer still has its `layers`, each with its link.']) assert.ok(page.includes(s), s);
    assert.doesNotMatch(page, /Sol 6|sol62|Terra|judge:|not shown is sent back once/);
    assert.deepEqual([ca.answer, ca.override_ground_status, ca.counts[0].outcome, ca.counts[0].layers.l4, link.status], ['OVERRIDE', 'GROUND SHOWN', 'APPROVED', OWN.l4, 'STANDS']);
    assert.equal(j.verdict_ledger.result_statement, RESULT);
    assert.equal(j.derived_outcome[side === 'DEFENDER' ? 'conceded_links' : 'challenger_conceded_links'], 0);
    assert.equal(next.stage_cursor, 'SENDBACK_REREAD_GATE');
    assert.equal(approvedGroundWaits(next), false, 'once');
  });

  test(`CR-2 ${side}: AGREE stays the judge's to give, and it is not asked again`, async () => {
    on();
    const { asked, next, ca, link } = await go(make().cp, { concede_answers: [{ id, answer: 'AGREE', lines: ['x'], layers: OWN, statement: SAID }], links: [] });
    assert.deepEqual([asked.length, ca.answer, ca.layers.l4, link.status, approvedGroundWaits(next)], [1, 'AGREE', OWN.l4, 'CONCEDED', false]);
  });

  test(`CR-3 ${side}: a new ground needs both approvals`, async () => {
    on();
    const other = { shown: [{ row: 'Romans 1:3', words: 'made of the seed of David according to the flesh', link: 'It leads to the step.' }] };
    const yes = await go(make().cp, lift(other));
    assert.equal(yes.asked.filter(r => /_ASK/.test(r.stage)).length, 2);
    assert.deepEqual([yes.ca.override_ground_status, yes.link.status], ['GROUND SHOWN', 'STANDS']);
    const no = await go(make().cp, lift(other), () => vote('NOT SHOWN'));
    assert.deepEqual([no.ca.answer, no.ca.override_ground_status, no.link.status], ['OVERRIDE', 'GROUND NOT SHOWN', 'CONCEDED'], 'refused: the concede stands and so does the grade');
    assert.equal(approvedGroundWaits(no.next), false);
  });

  test(`CR-4 ${side}: a reply that fails or is not whole leaves the first answer`, async () => {
    on();
    for (const reply of [new Error('lost'), 'no json', {}, { concede_answers: [{ id, answer: 'OVERRIDE', counts: [item()], layers: { l1: 'x' } }] }, lift({}, null), lift({}, { layers: { l1: 'x' } }), lift({}, { status: 'null' }), lift({}, { status: '-' })]) {
      const { ca, link, next } = await go(make().cp, reply);
      assert.deepEqual([ca.answer, link.status, approvedGroundWaits(next)], ['AGREE', 'CONCEDED', false], JSON.stringify(reply)?.slice(0, 160));
    }
  });

  test(`CR-13 ${side}: an answer without its layers goes back once; what is whole after it is entered, and nothing else`, async () => {
    on();
    const agree = (layers: unknown) => ({ concede_answers: [{ id, answer: 'AGREE', lines: ['x'], layers, statement: SAID }], links: [] });
    const twice = (one: unknown, two: unknown) => {
      let n = 0;
      return go(make().cp, one, () => vote('SHOWN'), () => (n++ === 0 ? one : two));
    };
    const stages = (r: any) => r.asked.map((x: any) => x.stage);
    const bare = [undefined, null, '', 'null', 'none', 'n/a', '-', '\u2013', {}, { ...OWN, links: undefined }, { ...OWN, l1: '-' }, { ...OWN, l4: 'x'.repeat(241) }];
    for (const layers of bare) {
      const r = await twice(agree(layers), agree(OWN));
      assert.deepEqual([stages(r), r.ca.answer, r.ca.layers.l4, r.link.status], [['PANEL_APPROVED_GROUND', 'PANEL_APPROVED_GROUND_LAYERS'], 'AGREE', OWN.l4, 'CONCEDED'], JSON.stringify(layers));
      assert.match(r.asked[1].messages.at(-1).content, new RegExp(`LINK ${id}: the (?:answer AGREE is missing required|\`l4\` of the answer is longer)`));
      const still = await twice(agree(layers), agree(layers));
      assert.deepEqual([still.asked.length, still.ca.layers.l4, still.link.status, approvedGroundWaits(still.next)], [2, LAYERS.l4, 'CONCEDED', false]);
    }
    // The item of a line, or the grade of the link, without its layers.
    for (const layers of [null, {}, 'n/a', { ...OWN, links: null }]) {
      const line = await twice(lift({ layers }), lift());
      assert.match(line.asked[1].messages.at(-1).content, /the item of line 1 is missing/);
      assert.deepEqual([line.asked.length, line.ca.answer, line.link.status], [2, 'OVERRIDE', 'STANDS']);
      const grade = await twice(lift({}, { layers }), { ...lift(), concede_answers: [] });
      assert.match(grade.asked[1].messages.at(-1).content, /the grade of the link is missing/);
      assert.deepEqual([grade.asked.length, grade.ca.answer, grade.link.status], [2, 'OVERRIDE', 'STANDS'], 'the grade alone is given again, the answer stands as given');
    }
    // The second reply is lost: what was whole in the first is entered.
    const lost = await twice(agree(null), new Error('lost'));
    assert.deepEqual([lost.asked.length, lost.ca.layers.l4, lost.link.status], [2, LAYERS.l4, 'CONCEDED']);
    // The judge turns in the second reply: that is its answer.
    const turned = await twice(lift({ layers: null }), agree(OWN));
    assert.deepEqual([turned.ca.answer, turned.link.status], ['AGREE', 'CONCEDED']);
    // Whole at once: no return, also where the ground is not approved.
    assert.equal((await go(make().cp, agree(OWN))).asked.length, 1);
    assert.equal(stages(await go(make().cp, lift({ ground: 'none of the rule' }), () => vote('NOT SHOWN'))).filter((s: string) => /LAYERS/.test(s)).length, 0);
  });

  test(`CR-14 ${side}: an OVERRIDE and its new grade have their statement, a grade that can be read, and an item for the line; each goes back once and is not entered without it`, async () => {
    on();
    const twice = (one: unknown, two: unknown) => {
      let n = 0;
      return go(make().cp, one, () => vote('SHOWN'), () => (n++ === 0 ? one : two));
    };
    const answerOf = (over: object) => ({ ...lift(), concede_answers: [{ ...lift().concede_answers[0], ...over }] });
    const blank = [undefined, null, '', 'null', 'none', 'n/a', '-', '\u2013', 'Shown'];
    const cases: Array<[unknown, RegExp]> = [
      ...blank.map((statement): [unknown, RegExp] => [answerOf({ statement }), /the answer OVERRIDE is missing required/]),
      ...blank.map((statement): [unknown, RegExp] => [lift({}, { statement }), /the grade of the link is missing required/]),
      ...[undefined, null, '', 'BROKEN', 'null', '-'].map((status): [unknown, RegExp] => [lift({}, { status }), /the grade of the link cannot be read/]),
      [lift({}, null), /the grade of the link is missing\./],
      ...[[], undefined, null, 'none'].map((counts): [unknown, RegExp] => [answerOf({ counts }), /has no item in `counts`/]),
      [answerOf({ layers: { ...OWN, l4: 'x '.repeat(121) } }), /the `l4` of the answer is longer than 240/],
      [lift({ layers: { ...OWN, l4: 'x '.repeat(121) } }), /the `l4` of the item of line 1 is longer than 240/],
      [lift({}, { layers: { ...OWN, l4: 'x '.repeat(121) } }), /the `l4` of the grade is longer than 240/],
    ];
    for (const [bad, line] of cases) {
      const name = `${line} ${JSON.stringify(bad)?.slice(0, 90)}`;
      const good = await twice(bad, lift());
      assert.equal(good.asked.length, 2, name);
      const page = good.asked[1].messages.at(-1).content;
      assert.match(page, line);
      if (/longer/.test(String(line))) assert.doesNotMatch(page, /is missing required/);
      assert.deepEqual([good.ca.answer, good.link.status], ['OVERRIDE', 'STANDS'], name);
      const still = await twice(bad, bad);
      assert.equal(still.link.status, 'CONCEDED', name);
      assert.equal(approvedGroundWaits(still.next), false);
    }
    // A link that gives a `reason` needs no other statement, as on the first sheet.
    assert.deepEqual([(await go(make().cp, lift({}, { statement: undefined, reason: 'The rows lead to it.' }))).link.status], ['STANDS']);
    // OVERRIDE beside CONCEDED: back once, by the same sentence; given so again, it is entered so and named so.
    const pair = lift({}, { status: 'CONCEDED' });
    const back = await twice(pair, pair);
    assert.match(back.asked[1].messages.at(-1).content, /your answer to the concede is OVERRIDE, and your grade of the link is CONCEDED\. On AGREE the link is graded CONCEDED\./);
    assert.deepEqual([back.asked.length, back.ca.answer, back.link.status], [2, 'OVERRIDE', 'CONCEDED']);
    const log = back.next.enforcer_log.at(-1).cure_reason;
    assert.match(log, /graded CONCEDED/);
    assert.doesNotMatch(log, /lifted/);
    assert.equal((await twice(pair, lift())).link.status, 'STANDS');
  });

  test(`CR-15 ${side}: the Central Enforcer's new grade is taken whole with its own statement or reason, or not at all`, () => {
    on();
    const old = { id, kind: 'link', grade: 'STANDS', layers: LAYERS, statement: 'the old statement', reason: 'the old reason' };
    const other = { id: side === 'DEFENDER' ? 'C1' : 'D1', kind: 'link', grade: 'STANDS', layers: LAYERS, reason: 'not asked' };
    const take = (...items: object[]): any[] => takeGradeWithLayers([old, other], { items }, [id]);
    const fresh = { id, grade: 'CONCEDED', layers: OWN };
    for (const own of [{ statement: SAID }, { reason: SAID }]) {
      const [got, rest] = take({ ...fresh, ...own }, { ...other, grade: 'CONCEDED', reason: SAID });
      assert.deepEqual(got, { kind: 'link', ...fresh, ...own }, 'nothing of the old entry stays');
      assert.equal(rest, other);
    }
    for (const name of [`LINK ${id}`, `link ${id.toLowerCase()}`, ` Link ${id} `]) assert.deepEqual(take({ ...fresh, id: name, statement: SAID })[0], { kind: 'link', ...fresh, statement: SAID }, name);
    assert.deepEqual(take({ link_id: `LINK ${id}`, grade: 'CONCEDED', layers: OWN, statement: SAID })[0].grade, 'CONCEDED');
    for (const blank of [undefined, null, '', 'null', 'none', 'n/a', '-', '\u2013'])
      assert.equal(take({ ...fresh, statement: blank, reason: blank })[0], old, `blank ${blank}`);
    for (const grade of [undefined, null, '', 'BROKEN', '-']) assert.equal(take({ ...fresh, grade, statement: SAID })[0], old, `grade ${grade}`);
    assert.equal(take({ ...fresh, layers: {}, statement: SAID })[0], old);
    assert.equal(take()[0], old);
    assert.equal(take({ ...fresh, statement: SAID }, { ...fresh, statement: SAID })[0], old, 'two answers for one link');
  });

  test(`CR-20 ${side}: the judge's answer and grade are read under "LINK ${id}" as well (Wall 19545 B)`, async () => {
    on();
    const named = lift({}, { id: `LINK ${id}` });
    named.concede_answers[0].id = `LINK ${id}`;
    const r = await go(make().cp, named);
    assert.deepEqual([r.asked.length, r.ca.answer, r.link.status], [1, 'OVERRIDE', 'STANDS']);
  });

  test(`CR-21 ${side}: every reader of the return takes "LINK ${id}:" and \`link_id\` for the link ${id} (AG, Wall 19551; our own line prints it so)`, async () => {
    const answers = (name: object) => parseConcedeAnswersArray([{ ...name, answer: 'OVERRIDE', layers: OWN, statement: SAID }])?.[0]?.id;
    const graded = (name: object) => parseJudgeLedgerJson(JSON.stringify({ links: [{ ...name, side, status: 'STANDS', layers: OWN, statement: SAID }], answer_checks: [], collisions: [] }), make().cp.canonical_checklist, { noDefaultGradeOnInvalid: true })?.links[0]?.id;
    const names = [`LINK ${id}`, `LINK ${id}:`, `link ${id.toLowerCase()} :`, `${id}:`, id].flatMap(n => [{ id: n }, { link_id: n }]);
    on();
    for (const name of names) {
      assert.deepEqual([answers(name), graded(name)], [id, id], JSON.stringify(name));
      assert.equal((takeGradeWithLayers([{ id, kind: 'link', grade: 'STANDS', layers: LAYERS, reason: 'old' }], { items: [{ ...name, grade: 'CONCEDED', layers: OWN, statement: SAID }] }, [id]) as any[])[0].grade, 'CONCEDED', JSON.stringify(name));
      const reply = lift({}, { id: undefined, ...name });
      reply.concede_answers[0] = { ...reply.concede_answers[0], id: undefined, ...name };
      const r = await go(make().cp, reply);
      assert.deepEqual([r.asked.length, r.ca.answer, r.link.status], [1, 'OVERRIDE', 'STANDS'], JSON.stringify(name));
    }
    on(false);
    assert.equal(graded({ id: `LINK ${id}` }), `LINK ${id}`, 'with the switch off the sheet is read as today');
    on();
  });

  test(`CR-16 ${side}: an AGREE kept after the return is charged by no later check; the first sheet still goes back (BUG-CR-1)`, () => {
    const check = (first: boolean, role: 'judge' | 'final_oversight' = 'judge') =>
      validateConcedeAnswersVsAcknowledgment([{ id, answer: 'AGREE', layers: LAYERS, statement: SAID } as any], [{ num: 1, against: 'NO' }] as any, [{ id, side, source: 'COUNT', line_nums: [1] }], make().cp.bad_testimony_dashboard.phase2_ledger, null, role, first).defects.map(d => d.code);
    on();
    assert.deepEqual([check(true), check(false), check(false, 'final_oversight')], [['AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'], [], ['AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2']]);
    on(false);
    assert.deepEqual([check(true), check(false)], [['AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'], ['AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2']]);
    on();
  });

  test(`CR-17 ${side}: an OVERRIDE whose item is not whole after the return leaves the first answer (BUG-CR-2 b)`, async () => {
    on();
    for (const over of [{ layers: null }, { layers: { ...OWN, l4: 'x '.repeat(121) } }, { layers: { ...OWN, links: {} } }]) {
      const bad = lift(over);
      const r = await go(make().cp, bad, () => vote('SHOWN'), () => bad);
      assert.deepEqual([r.asked.length, r.ca.answer, r.link.status], [2, 'AGREE', 'CONCEDED'], JSON.stringify(over).slice(0, 60));
    }
    const none = { ...lift(), concede_answers: [{ ...lift().concede_answers[0], counts: [] }] };
    assert.equal((await go(make().cp, none, () => vote('SHOWN'), () => none)).ca.answer, 'AGREE');
  });

  test(`CR-18 ${side}: a fact given as "null" is no fact, for the comparison and on the page (BUG-CR-3)`, async () => {
    on();
    for (const fact of ['null', 'NULL', 'none', 'n/a', '-', '', ['null']]) {
      assert.equal(sameGround({ ...item(), fact }, item()), true, String(fact));
      const { asked } = await go(make().cp, lift({ fact }));
      assert.deepEqual(asked.map(r => r.stage), ['PANEL_APPROVED_GROUND'], String(fact));
      const page = buildApprovedGroundPrompt([{ link_id: id, num: 1, kind: 'COUNT', line: LINE, item: { ...item(), fact } as any }]);
      assert.doesNotMatch(page, /FACT:/);
    }
    assert.equal(sameGround({ ...item(), fact: 'the oath' }, item()), false);
  });

  test(`CR-19 ${side}: the link of each layer is printed in whatever form it was given (BUG-CR-4)`, () => {
    on();
    const L = LAYERS.links;
    for (const links of [L, { L1: L.l1, L2: L.l2, L3: L.l3 }, [`l1: ${L.l1}`, `l2: ${L.l2}`, `l3: ${L.l3}`], `l1: ${L.l1}\nl2: ${L.l2}\nl3: ${L.l3}`]) {
      const page = buildApprovedGroundPrompt([{ link_id: id, num: 1, kind: 'COUNT', line: LINE, item: { ...item(), layers: { ...LAYERS, links } } as any }]);
      assert.doesNotMatch(page, /LINK: NONE/, JSON.stringify(links));
      for (const s of Object.values(L)) assert.ok(page.includes(s), s);
    }
  });

  test(`CR-5 ${side}: who is not asked: one whose own OVERRIDE stands, no approval, one with a send-back owed, before the Central Enforcer, the switch off`, () => {
    on();
    assert.equal(approvedGroundWaits(make({ first: make().over }).cp), false);
    assert.equal(approvedGroundWaits(make({ central: false }).cp), false);
    const early = make().cp; early.central_enforcer_ref = null;
    assert.equal(approvedGroundWaits(early), false);
    const owed = make().cp; owed.panel_judgments[0].step2_pending_defects = [{ item_id: id, code: 'MISSING_ITEM', reason: 'x' }];
    assert.equal(approvedGroundWaits(owed), false);
    const refused = make({ first: { ...make().over, counts: [{ ...approvedItem, outcome: 'REFUSED' }], override_ground_status: 'GROUND NOT SHOWN' } }).cp;
    assert.equal(approvedGroundWaits(refused), true, 'one that was refused on the line is shown the approved ground');
    const last = make().cp; last.stage_cursor = 'SCORE_PANEL';
    assert.equal(approvedGroundWaits(last), true, "a ground of Final Oversight's is shown before the count");
    on(false);
    assert.equal(approvedGroundWaits(make().cp), false);
    on();
  });

  test(`CR-6 ${side}: a ground of another judge is shown as well, the first on a line`, () => {
    on();
    const { cp, over } = make({ central: false });
    cp.panel_judgments.push({ ...cp.panel_judgments[0], seat: 'terra', verdict_ledger: { ...cp.panel_judgments[0].verdict_ledger, concede_answers: [over] } });
    assert.equal(approvedGroundsOf(cp).length, 1);
    assert.equal(approvedGroundWaits(cp), true);
  });

  test(`CR-7 ${side}: with the switch off an approved ground is no approval for another answer`, async () => {
    const { cp } = make();
    for (const yes of [true, false]) {
      on(yes);
      const asked: any[] = [];
      await checkOverrides({ cp, dash: cp.bad_testimony_dashboard, answers: [{ id, answer: 'OVERRIDE', counts: [item({ layers: OWN })], lines: ['x'], layers: OWN } as any], approved: approvedGroundsOf(cp), role: 'judge', model: 'm', stage: 's', costs: [], transports: { llm: { async call(r: any) { asked.push(r); return { text: /POSTURE/.test(r.stage) ? POSTURE : vote('SHOWN') }; } }, db: { readVersesByRefs: async () => [{ book: 'Acts', chapter: 2, verse: 30, text: ACTS }], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any });
      assert.equal(asked.filter(r => /_ASK/.test(r.stage)).length, yes ? 0 : 2);
    }
    on();
  });

  test(`CR-8 ${side}: AGREE with a grade other than CONCEDED, or OVERRIDE with CONCEDED, goes back once`, () => {
    on();
    const of = (answer: string, grade: unknown) => answerBesideAnotherGrade([{ id: `LINK ${id}`, answer }], () => grade, [{ id }]).map(d => d.link_id);
    assert.deepEqual(of('AGREE', 'STANDS'), [id]);
    assert.deepEqual(of('AGREE', 'NARROWED_SPARED'), [id]);
    for (const g of ['CONCEDED', 'UNREADABLE', '', null, undefined]) assert.deepEqual(of('AGREE', g), []);
    assert.deepEqual(of('OVERRIDE', 'CONCEDED'), [id]);
    for (const g of ['STANDS', 'UNFOOTED_L4', 'UNREADABLE', '', null, undefined]) assert.deepEqual(of('OVERRIDE', g), []);
    assert.match(answerBesideAnotherGrade([{ id, answer: 'OVERRIDE' }], () => 'CONCEDED', [{ id }])[0].send_line, /is OVERRIDE, and your grade of the link is CONCEDED\. On AGREE the link is graded CONCEDED\./);
    assert.deepEqual(answerBesideAnotherGrade([{ id, answer: 'AGREE' }], () => 'STANDS', []), [], 'a link that is not entered conceded');
    on(false);
    assert.deepEqual(of('AGREE', 'STANDS'), []);
    on();
  });

  test(`CR-9 ${side}: NO in the acknowledgment with AGREE goes back once, on the first reply only`, () => {
    const check = (acks: string[], first = true, nums = [8]) =>
      validateConcedeAnswersVsAcknowledgment([{ id, answer: 'AGREE', layers: LAYERS } as any], nums.map((num, i) => ({ num, against: acks[i] })) as any, [{ id, side, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: nums }], [], null, 'judge', first).defects;
    on();
    const [d] = check(['NO']);
    assert.equal(d.code, 'AGREE_WITH_ACK_NO');
    // With the question on the judge's own sheet (phase292) the agreed words of Wall 20680 A stand in the place of the older sentence.
    assert.match(formatPhase2ConcedeDefectLine(d), ownSheetQuestionsOn(side) ? /ONE QUESTION ON YOUR OWN SHEET\. On LINK [DC]1 you answered NO: .*Either answer is open to you; your vote stands as you now give it\./ : /answers NO on line 8, .*OVERRIDE with the ground and its layers, or AGREE with the reason the entry is right, each with its layers(?: and its statement)?\./);
    assert.deepEqual(check(['YES']), []);
    assert.deepEqual(check(['NO'], false), [], 'the second reply is a full answer');
    assert.deepEqual(check(['NO', 'YES'], true, [8, 9]), [], 'a line that has YES still concedes the keystone');
    assert.equal(check(['NO', 'NO'], true, [8, 9]).length, 1);
    on(false);
    assert.deepEqual(check(['NO']), []);
    on();
  });
}

test('CR-10: the page sentence is the one of Wall 19363 A 3, and the live one with the switch off', () => {
  const live = 'An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
  on();
  for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
    const t = buildPhase2B3RuleText(role);
    assert.equal(t.split(AGREE_AFTER_A_REFUSAL).length, role === 'central_enforcer' ? 1 : 2); // it gives no acknowledgment (L7-1)
    assert.ok(!t.includes(live));
  }
  on(false);
  assert.ok(buildPhase2B3RuleText('judge').includes(live));
  assert.ok(!buildPhase2B3RuleText('judge').includes(AGREE_AFTER_A_REFUSAL));
  on();
});

test('CR-11: the same ground is the same fact, ground and rows, in any order and with other marks', () => {
  const a = { ground: 'ROWS', fact: 'He knew her', shown: [{ row: 'Matthew 1:25', words: '"knew her not"' }, { row: 'Genesis 4:1', words: 'knew Eve' }] };
  assert.equal(sameGround(a, { ...a, fact: ['he knew her.'], shown: [...a.shown].reverse() }), true);
  assert.equal(sameGround(a, { ...a, shown: a.shown.slice(1) }), false);
  assert.equal(sameGround(a, { ...a, ground: 'ROW' }), false);
  assert.equal(sameGround({ ...a, shown: [{ ...a.shown[0], link: 'one way' }] }, { ...a, shown: [{ ...a.shown[0], link: 'another way' }] }), false, 'the same rows with another link are another ground');
  assert.equal(sameGround({ shown: [] }, { shown: [] }), false);
});

for (const [side, id] of [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const) {
  test(`CR-12 ${side}: a grade that is not entered: the statement of the result is asked for once more`, async () => {
    const run = async (yes: boolean, again: unknown) => {
      on(yes);
      const cp: any = createInitialCheckpoint({ topic: 't', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3 } as any, 'p218-r');
      cp.rounds = { CR1: `D1: x\n[L1] Acts 2:30 "${ACTS}"`, DR1: `C1: y\n[L1] Romans 1:3 "${ROMANS}"` };
      cp.seats = { judges: [], alternates: [] };
      cp.canonical_checklist = { defender_links: [], challenger_links: [], pressed_verses: [{ id: 'V1', side, verse: 'Acts 2:30' }], collisions: [] };
      cp.central_enforcer_ref = { items: [{ id: 'V1', kind: 'answer_check', side, verse: 'Acts 2:30', grade: 'MISSES', reason: 'r s', layers: LAYERS }] };
      const check = (seat: string, grade: string) => ({ seat, role: 'panel', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, conversation_messages: [], verdict_ledger: { links: [{ id, side, status: 'STANDS', is_keystone: true, layers: LAYERS }], answer_checks: [{ id: 'V1', side, verse: 'Acts 2:30', grade, quoted_answer: 'q', layers: LAYERS }], collisions: [] } });
      const stages: string[] = [];
      const prompts: string[] = [];
      const res: any = await runWaveBjReconPhaseForOutcomes(cp, [check('sol', 'MEETS'), check('spark', 'UNANSWERED')] as any, {
        llm: { async call(r: any) {
          if (r.seat !== 'sol') return { text: '{"replies":[]}' };
          stages.push(r.stage); prompts.push(r.messages.at(-1).content);
          if (r.stage === 'WAVE_BJ_RECONSIDERATION_RESULT_AGAIN') return { text: JSON.stringify(again) };
          return { text: JSON.stringify({ replies: [{ item_id: 'V1', action: 'ACCEPT', new_grade: 'MISSES', layers: LAYERS, statement: SAID, shown: [] }], result_statement: 'D1 and C1: the answer misses the verse.' }) };
        } },
        db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] },
      } as any);
      const j = res.outcomesWithThreads[0];
      return { stages, prompts, text: j.recon_result_statement, older: j.recon_result_statement_older };
    };
    const off = await run(false, {});
    if (!off.older) return assert.fail(`the case does not restore a grade: ${JSON.stringify(off.stages)}`);
    const anew = await run(true, { result_statement: RESULT });
    assert.deepEqual([anew.stages.filter(s => /AGAIN/.test(s)).length, anew.text, anew.older], [1, RESULT, undefined]);
    assert.match(anew.prompts.at(-1)!, /These grades stand on your sheet: V1 MEETS\./);
    for (const none of [{}, { result_statement: 'null' }, { result_statement: '-' }, { result_statement: 'D1 alone stands.' }]) {
      const left = await run(true, none);
      assert.deepEqual([left.stages.filter(s => /AGAIN/.test(s)).length, left.older], [1, true]);
    }
  });
}
