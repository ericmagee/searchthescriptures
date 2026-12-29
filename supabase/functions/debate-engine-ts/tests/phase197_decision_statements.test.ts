/** A statement at every decision, and the condition for answer checks (Walls 19207 to 19209, 19215, 19217, 19220). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANSWER_CHECK_CONDITION, CHECK_SHOWN_TOO, QUOTE_NOT_FOUND_LINE, quoteStandsInRounds, withCheckCondition } from '../core/answer_check_condition.ts';
import { JUDGE_STATEMENT_RULE, READER_STATEMENT_RULE } from '../core/decision_statements.ts';
import { getEffectiveOrder7SortSystemPrompt, resolveBadTestimonyDashboardConfig, resolveBadTestimonyPrompts } from '../core/bad_testimony_dashboard.ts';
import { applyReadersLayersRule, buildLayersSendBackPrompt, listDecisionsWithoutLayers, mergeLayersSendBackReply } from '../core/readers_layers_rule.ts';
import { mendClosingMarks } from '../core/sheet_mend.ts';
import {
  applyJudgeLayersSendBackReply, applyJudgeOversightAnswers, applyJudgesLeftOutLayersConsequence, applyReconsiderationAndOversight,
  deriveSeatOutcome, findJudgeDecisionsMissingLayers, parseJudgeLedgerJson, renderLedgerMarkdown,
} from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes, stageEnforcers, stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { buildFinalOversightMessages, buildJudgeLayersSendBackPrompt, buildPhase2JudgeCall2UserPrompt, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

const SWITCHES = ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];
/** All five on, or on without the ones named. */
async function on<T>(f: () => T | Promise<T>, ...off: string[]): Promise<T> {
  const was = SWITCHES.map(n => process.env[n]);
  SWITCHES.forEach(n => (process.env[n] = off.includes(n) ? 'false' : 'true'));
  try {
    return await f();
  } finally {
    SWITCHES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
}
const CONDITION = 'ANSWER_CHECK_CONDITION_ENABLED';
const LAYERS = { l1: 'Romans 1:3 "made of the seed of David according to the flesh"', l2: 'G4690 sperma: seed, offspring', l3: 'Acts 2:30 "of the fruit of his loins"', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the loins.' }, l4: 'The seed of David stands on both rows.' };
const SAID = 'The row names the seed of David, so the grade stands.';
const ANSWER = 'the seed of David is shown by the row and by the word itself';
const ROUNDS: Record<string, string> = {
  CR1: 'D1: x\n[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Acts 2:30 "of the fruit of his loins"', DR1: 'C1: y\n[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Acts 2:30 "of the fruit of his loins"',
  CR4: `[L4] Here ${ANSWER}.`, DR4: `[L4] Here ${ANSWER}.`,
};
const MEETS = `It answers with "${ANSWER}", which names whose seed he is.`;
const FALSE_QUOTE = 'It answers with "words that no one wrote in any round", and that meets it.';
const SIDES = [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const;
const sheet = (check: object, more: object = {}): string => JSON.stringify({
  links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: LAYERS, statement: SAID }, { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: LAYERS, statement: SAID }],
  answer_checks: [check], collisions: [], result_statement: 'Both keystones stand on their rows.', ...more,
});
const missing = (l: any) => findJudgeDecisionsMissingLayers(l, { rounds: ROUNDS }).map(m => `${m.id}:${m.codes.join('+')}`);

for (const [side, id] of SIDES) {
  const check = (over: object) => ({ id: 'V1', side, verse: 'Romans 1:3', ...over });

  test(`P197-1 ${side}: MEETS holds its sentence alone; MISSES and UNANSWERED hold four layers and a statement`, () => on(() => {
    const m = (over: object) => missing(parseJudgeLedgerJson(sheet(check(over))));
    assert.deepEqual(m({ grade: 'MEETS', statement: MEETS }), []);
    assert.deepEqual(m({ grade: 'MEETS' }), ['V1:MISSING_STATEMENT']);
    assert.deepEqual(m({ grade: 'MEETS', layers: LAYERS }), ['V1:MISSING_STATEMENT'], 'layers given beside it do not stand for the sentence');
    assert.deepEqual(m({ grade: 'MEETS', statement: FALSE_QUOTE }), ['V1:QUOTE_NOT_FOUND']);
    for (const grade of ['MISSES', 'UNANSWERED']) {
      assert.deepEqual(m({ grade, layers: LAYERS, statement: SAID }), []);
      assert.deepEqual(m({ grade, layers: LAYERS }), ['V1:MISSING_STATEMENT']);
      assert.ok(m({ grade, statement: MEETS })[0]?.includes('MISSING_L'), grade);
    }
  }));

  test(`P197-2 ${side}: what is missing is asked once more, the sentence alone; blank twice is as a decision without layers`, () => on(() => {
    const l = parseJudgeLedgerJson(sheet(check({ grade: 'MEETS' })));
    const items = findJudgeDecisionsMissingLayers(l, { rounds: ROUNDS });
    const page = buildJudgeLayersSendBackPrompt(items, true, '', { consequenceEnabled: true });
    assert.ok(page.includes(ANSWER_CHECK_CONDITION) && !page.includes('"l1"'), page);
    const back = (statement?: string) => applyJudgeLayersSendBackReply({ seat: 'sol', ledger: l, missingItems: items, rawReply: JSON.stringify({ answer_checks: [{ id: 'V1', ...(statement ? { statement } : {}) }] }), rounds: ROUNDS } as any).ledger;
    assert.deepEqual(missing(back(MEETS)), []);
    const end = (x: any) => applyJudgesLeftOutLayersConsequence({ ledger: x, rounds: ROUNDS }).ledger.answer_checks[0];
    assert.equal(end(back()).not_entered_no_layers, true);
    assert.match(applyJudgesLeftOutLayersConsequence({ ledger: back(), rounds: ROUNDS }).notCountedLine!, /\(only the statement is missing: V1\)/);
    const kept = end(back(FALSE_QUOTE));
    assert.deepEqual([kept.grade, kept.quote_not_found, kept.not_entered_no_layers], ['MEETS', true, undefined]);
    assert.match(renderLedgerMarkdown('sol', { ...l, answer_checks: [kept] } as any, deriveSeatOutcome(l)), /V1 .*MEETS.*QUOTE NOT FOUND/);
  }));

  test(`P197-3 ${side}: a link without a statement, or without layers, is asked for as before`, () => on(() => {
    const links = (over: object) => ({ links: [{ id, side, status: 'STANDS', ...over }] });
    const ok = check({ grade: 'MEETS', statement: MEETS });
    assert.deepEqual(missing(parseJudgeLedgerJson(sheet(ok, links({ layers: LAYERS })))), [`${id}:MISSING_STATEMENT`]);
    assert.ok(missing(parseJudgeLedgerJson(sheet(ok, links({ statement: SAID }))))[0].includes('MISSING_L'));
  }));

  test(`P197-4 ${side}: the quote is looked for in the four rounds of that side, through brackets, quotation marks and points`, () => {
    const p = side === 'DEFENDER' ? 'CR' : 'DR';
    const r = { [`${p}2`]: 'He said, "the seed [of David] is shown" by the row; and by the word itself.', [`${p === 'CR' ? 'DR' : 'CR'}2`]: 'only the other side wrote these words' };
    for (const q of ['"the seed of David is shown"', '\u201cthe seed [of David] is shown\u201d', '"the seed ... by the word itself"', '"He said, "the seed [of David] is shown" by the row"']) assert.equal(quoteStandsInRounds(`It says ${q}.`, side, r), true, q);
    for (const q of ['"only the other side wrote these words"', '"the seed"', 'the seed of David is shown', '"the seed ... of Solomon himself"']) assert.equal(quoteStandsInRounds(`It says ${q}.`, side, r), false, q);
  });

  // The second time with the live page that prints the whole answer and asks `shown`.
  for (const page of ['false', 'true']) test(`P197-5 ${side}, answers shown ${page}: at Reconsideration the grade that a judge ends on decides what it brings`, async t0 => {
    const before = process.env.RECON_ANSWERS_SHOWN_ENABLED;
    process.env.RECON_ANSWERS_SHOWN_ENABLED = page;
    t0.after(() => (before === undefined ? delete process.env.RECON_ANSWERS_SHOWN_ENABLED : (process.env.RECON_ANSWERS_SHOWN_ENABLED = before)));
    const round = side === 'DEFENDER' ? 'CR4' : 'DR4';
    const rounds = { ...ROUNDS, [round]: `ANSWER: Romans 1:3\n${ROUNDS[round]}` };
    const run = async (was: string, enforcer: string, answers: object[]) => {
      const items = [{ id: 'V1', kind: 'answer_check', side, verse: 'Romans 1:3', grade: enforcer, layers: LAYERS, reason: 'x' }];
      const cl: any = { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [{ id: 'V1', side, verse: 'Romans 1:3', target_link: id }], collisions: [] };
      const cp: any = { run_token: 't', rounds, canonical_checklist: cl, central_enforcer_ref: { items }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
      const seat = (name: string, grade: string): any => ({ seat: name, role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: { links: [], answer_checks: [{ id: 'V1', side, verse: 'Romans 1:3', grade, layers: grade === 'MEETS' ? { statement: 'first' } : { ...LAYERS, statement: 'first' } }], collisions: [] } });
      const me = seat('sol', was);
      const sent: string[] = [];
      const t: any = { llm: { async call(r: any) {
        sent.push(r.messages.at(-1).content);
        return { text: JSON.stringify({ replies: [answers[Math.min(sent.length, answers.length) - 1]] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
      } } };
      const res = await on(() => runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', enforcer)], t, Date.now() + 600_000));
      const out = await on(() => applyReconsiderationAndOversight(me.verdict_ledger, 'sol', { items } as any, res.repliesBySeat.sol, [], undefined, { rounds, checklist: cl } as any, { oversightFindingsToJudgeOnly: true }));
      return { sent, check: out.ledger.answer_checks[0] };
    };
    const reply = (over: object) => ({ item_id: 'V1', action: 'ACCEPT', shown: [{ words: `[${round}] "${ANSWER}"`, verse: 'Romans 1:3 "made of the seed of David"' }], ...over });
    // MISSES to MEETS brings the sentence and no layers.
    let r = await run('MISSES', 'MEETS', [reply({ new_grade: 'MEETS', reason: MEETS })]);
    assert.deepEqual([r.sent.length, r.check.grade, r.check.layers?.statement, r.check.layers?.l1], [1, 'MEETS', MEETS, undefined]);
    assert.ok(r.sent[0].includes(ANSWER_CHECK_CONDITION));
    assert.equal(r.sent[0].includes('`shown`') || r.sent[0].includes('"shown"'), page === 'true');
    assert.equal(r.sent[0].split(CHECK_SHOWN_TOO).length, page === 'true' ? 2 : 1);
    // A sentence left blank, or a quote that stands nowhere, is asked for once more.
    r = await run('MISSES', 'MEETS', [reply({ new_grade: 'MEETS' }), reply({ new_grade: 'MEETS', reason: MEETS })]);
    assert.deepEqual([r.sent.length, r.check.grade], [2, 'MEETS']);
    r = await run('MISSES', 'MEETS', [reply({ new_grade: 'MEETS' })]);
    assert.deepEqual([r.sent.length, r.check.grade], [2, 'MISSES'], 'blank twice: the first grade stands');
    r = await run('MISSES', 'MEETS', [reply({ new_grade: 'MEETS', reason: FALSE_QUOTE })]);
    assert.deepEqual([r.sent.length, r.check.grade, r.check.quote_not_found], [2, 'MEETS', true]);
    // MEETS to MISSES brings four layers.
    r = await run('MEETS', 'MISSES', [reply({ new_grade: 'MISSES', reason: 'It is not met.', layers: LAYERS })]);
    assert.deepEqual([r.check.grade, r.check.layers?.l4], ['MISSES', LAYERS.l4]);
    r = await run('MEETS', 'MISSES', [reply({ new_grade: 'MISSES', reason: MEETS })]);
    assert.equal(r.check.grade, 'MEETS', 'without layers it is not taken');
  });

  test(`P197-6 ${side}: a MEETS whose quote is not found goes to Final Oversight; its VETO is a finding to that judge, who decides`, () => on(() => {
    const l = parseJudgeLedgerJson(sheet(check({ grade: 'MEETS', statement: FALSE_QUOTE })));
    const veto = [{ seat: 'sol', item_id: 'V1', verdict: 'VETO', layers: LAYERS, reason: 'The answer does not meet it.' }];
    const ctx: any = { rounds: ROUNDS };
    const r = applyReconsiderationAndOversight(l, 'sol', { items: [] } as any, [], veto as any, undefined, ctx, { oversightFindingsToJudgeOnly: true });
    assert.equal(r.ledger.answer_checks[0].grade, 'MEETS');
    assert.deepEqual(r.pending_oversight_findings?.map(f => f.item_id), ['V1']);
    for (const bare of [{ layers: undefined }, { reason: '' }]) {
      const none = applyReconsiderationAndOversight(l, 'sol', { items: [] } as any, [], [{ ...veto[0], ...bare }] as any, undefined, ctx, { oversightFindingsToJudgeOnly: true });
      assert.deepEqual(none.pending_oversight_findings, [], 'a VETO without its layers or its statement is no finding');
    }
    const good = parseJudgeLedgerJson(sheet(check({ grade: 'MEETS', statement: MEETS })));
    // A MEETS whose quote stands in the rounds: no finding with the switch off, a finding with it on (Wall 20883 B).
    const was = process.env.CHANGED_CHECK_RETURNS_ENABLED;
    for (const [value, count] of [['false', 0], ['true', 1]] as const) {
      process.env.CHANGED_CHECK_RETURNS_ENABLED = value;
      assert.equal(applyReconsiderationAndOversight(good, 'sol', { items: [] } as any, [], veto as any, undefined, ctx, { oversightFindingsToJudgeOnly: true }).pending_oversight_findings?.length ?? 0, count);
    }
    if (was === undefined) delete process.env.CHANGED_CHECK_RETURNS_ENABLED;
    else process.env.CHANGED_CHECK_RETURNS_ENABLED = was;
    const answer = (a: object) => applyJudgeOversightAnswers(r.ledger, r.pending_oversight_findings!, [{ item_id: 'V1', ...a } as any], ctx);
    const seen = (a: object) => { const x = answer(a); return [x.corrected_ids, x.kept_ids, x.form_invalid_items.length, x.ledger.answer_checks[0].grade]; };
    assert.deepEqual(seen({ answer: 'KEPT', words: MEETS }), [[], ['V1'], 0, 'MEETS']);
    assert.deepEqual(seen({ answer: 'KEPT', words: '' }), [[], [], 1, 'MEETS']);
    assert.deepEqual(seen({ answer: 'CORRECTED', grade: 'MISSES', words: SAID, layers: LAYERS, quoted_answer: ANSWER, missed_half: 'The other half of the press.' }), [['V1'], [], 0, 'MISSES']);
    assert.equal(seen({ answer: 'CORRECTED', grade: 'MISSES', words: SAID, quoted_answer: ANSWER, missed_half: 'x' })[3], 'MEETS', 'without layers it is not taken');
  }));

  test(`P197-12 ${side}: the finding reaches the judge, and its answer stands in the sheet before the votes are counted`, async () => {
    const link = (x: string, s: string) => ({ id: x, side: s, status: 'STANDS', is_keystone: true, layers: { ...LAYERS, statement: SAID } });
    const run = async (answers: object[]) => {
      const ledger: any = { links: [link('D1', 'DEFENDER'), link('C1', 'CHALLENGER')], answer_checks: [{ id: 'V1', side, verse: 'Romans 1:3', grade: 'MEETS', layers: { statement: FALSE_QUOTE }, quote_not_found: true }], collisions: [] };
      const config = { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true };
      const cp: any = {
        run_token: 'T197', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', request: { topic: 'T', bad_testimony_dashboard: config }, flags: {}, rounds: ROUNDS, call_costs: [], enforcer_log: [], stage_times: {},
        canonical_checklist: { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a', is_keystone: true }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b', is_keystone: true }], pressed_verses: [{ id: 'V1', side, verse: 'Romans 1:3' }], collisions: [] },
        panel_judgments: [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', raw_text: '', removed: false, verdict_ledger: ledger, derived_outcome: deriveSeatOutcome(ledger), conversation_messages: [] }],
        bad_testimony_dashboard: { enabled: true, config, phase2_oversight_pending_findings: { sol: [{ seat: 'sol', item_id: 'V1', kind: 'answer_check', current_grade: 'MEETS', verdict: 'VETO', reason: 'It does not meet it.', layers: LAYERS }] } },
        seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm', active: true }], alternates: [], enforcer: null, enforcer2: null },
      };
      const sent: string[] = [];
      const llm = { async call(r: any) {
        sent.push(r.messages.at(-1).content);
        return { text: JSON.stringify({ oversight_answers: [{ item_id: 'V1', ...answers[Math.min(sent.length, answers.length) - 1] }], result_statement: 'Both keystones stand.' }), finish_reason: 'stop' };
      } };
      const out = await on(() => stagePanelOversightAnswers(cp, { llm, db: { readVersesByRefs: async () => [] } } as any));
      return { sent, check: out.panel_judgments[0].verdict_ledger!.answer_checks[0] };
    };
    const kept = await run([{ answer: 'KEPT', words: MEETS }]);
    // The kept sentence quotes the answer: it stands in the sheet, and the mark is gone. A false quote keeps the mark (Wall 19231 A 3).
    assert.deepEqual([kept.sent.length, kept.check.grade, kept.check.layers?.statement, kept.check.quote_not_found], [1, 'MEETS', MEETS, undefined]);
    const again = `Still: ${FALSE_QUOTE}`;
    const still = await run([{ answer: 'KEPT', words: again }]);
    assert.deepEqual([still.check.grade, still.check.layers?.statement, still.check.quote_not_found], ['MEETS', again, true]);
    assert.ok(kept.sent[0].includes(ANSWER_CHECK_CONDITION));
    const changed = await run([{ answer: 'CORRECTED', grade: 'MISSES', words: SAID, quoted_answer: ANSWER, missed_half: 'Whose seed he is.', layers: LAYERS }]);
    assert.deepEqual([changed.sent.length, changed.check.grade, changed.check.layers?.l4, changed.check.quote_not_found], [1, 'MISSES', LAYERS.l4, undefined]);
    const asked = await run([{ answer: 'KEPT', words: '' }, { answer: 'KEPT', words: MEETS }]);
    assert.deepEqual([asked.sent.length, asked.check.grade], [2, 'MEETS']);
    assert.ok(asked.sent[1].includes(ANSWER_CHECK_CONDITION));
  });
}

test('P197-7: the pages hold the words once each; with the condition off its words are nowhere, with both off nothing is new', async () => {
  const none: any = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] };
  const one = () => buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: ROUNDS, judgesLayersRuleEnabled: true } as any, none).map(m => m.content).join('\n');
  const two = () => buildPhase2JudgeCall2UserPrompt([], { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true, violationStatementsEnabled: true, judgesLayersRuleEnabled: true } as any);
  const pages = () => `${one()}\n${two()}`;
  for (const page of [one, two]) {
    const all = await on(page);
    assert.equal(all.split(ANSWER_CHECK_CONDITION).length, 2);
    assert.equal(all.split('Each entry of `links`, `concede_answers` and `statement_answers` holds `statement`, after its `layers`, and each entry of `answer_checks` holds it first:').length, 2);
    assert.ok(!all.includes(JUDGE_STATEMENT_RULE));
    assert.match(all, /"statement":"\.\.\.","grade":"MEETS"/);
    assert.match(all, /"statement":"\.\.\.","layers":\{[^\n]*?\},"grade":"MISSES"/);
  }
  const noCondition = await on(pages, CONDITION);
  assert.ok(!noCondition.includes('ANSWER CHECKS, A CONDITION') && noCondition.includes(JUDGE_STATEMENT_RULE));
  assert.ok(!(await on(pages, 'DECISION_STATEMENTS_ENABLED')).includes('`statement`'), 'the condition works only with the statements');
  assert.equal(withCheckCondition('x'), 'x');
});

test('P197-8: Final Oversight reads the condition and the mark beside the item', () => on(() => {
  const item = { seat: 'sol', item_id: 'V1', kind: 'answer_check', side: 'DEFENDER' as const, final_grade: 'MEETS', blind_majority_disagreed: false, reason: FALSE_QUOTE, quote_check: 'QUOTE NOT FOUND' };
  const [sys, user] = buildFinalOversightMessages(ROUNDS, [item], []);
  assert.ok(sys.content.includes(ANSWER_CHECK_CONDITION) && sys.content.includes(QUOTE_NOT_FOUND_LINE));
  assert.ok(user.content.includes('"quote_check": "QUOTE NOT FOUND"'));
}));

test('P197-9: the Central Enforcer gives a MEETS its sentence and no layers; nothing goes back for it, and it is entered', async () => {
  const V = (id: string, over: object) => ({ id, kind: 'answer_check', ...over });
  await on(() => {
    const o = { items: [V('V1', { grade: 'MEETS', reason: MEETS }), V('V2', { grade: 'MEETS' }), V('V3', { grade: 'MISSES', reason: 'x y' }), V('V4', { grade: 'MISSES', reason: 'x y', layers: LAYERS })] };
    const ids = listDecisionsWithoutLayers(o);
    assert.deepEqual(ids, ['items[1]', 'items[2]']);
    const page = buildLayersSendBackPrompt(ids, o);
    assert.match(page, /items\[1\]/);
    assert.ok(page.includes(ANSWER_CHECK_CONDITION));
    const r = mergeLayersSendBackReply(o, { 'items[1]': { statement: MEETS }, 'items[2]': { layers: LAYERS } } as any, ids);
    assert.deepEqual([[...r.filledIds].sort(), r.stillMissingIds], [['items[1]', 'items[2]'], []]);
    assert.equal((r.mergedObj.items as any[])[1].layers, undefined);
  });
  await on(() => assert.equal(listDecisionsWithoutLayers({ items: [V('V1', { grade: 'MEETS', reason: MEETS })] }).length, 1), CONDITION);

  const seat = (name: string, model: string) => ({ seat: name, fam: 'openai', api_model: model, family: 'openai', active: true, can_judge: true });
  const cp: any = createInitialCheckpoint({ topic: 't', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'opus', profile: 'plain' }, run_token: 'T197' } as any);
  Object.assign(cp, {
    seats: { ...cp.seats, enforcer: seat('sol62', 'openai/gpt-6.2-sol'), judges: [seat('sol', 'openai/gpt-6.1-sol')], alternates: [] }, model_catalog: [], rounds: ROUNDS,
    canonical_checklist: { defender_links: [], challenger_links: [], pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3' }, { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3' }], collisions: [] },
    panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] } }],
  });
  const stages: string[] = [];
  const llm = { async call(r: any) {
    stages.push(r.stage);
    return { text: JSON.stringify(/SENDBACK/.test(r.stage) ? { 'items[1]': { statement: MEETS } } : { items: [V('V1', { reason: MEETS, grade: 'MEETS' }), V('V2', { grade: 'MEETS' })] }), finish_reason: 'stop' };
  } };
  const after = await on(() => stageEnforcers(cp, { llm, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any));
  assert.deepEqual((after.central_enforcer_ref?.items || []).map((x: any) => [x.id, x.grade, x.reason]), [['V1', 'MEETS', MEETS], ['V2', 'MEETS', MEETS]]);
  assert.equal(stages.filter(s => /LAYERS_SENDBACK/.test(s)).length, 1);
});

test('P197-10: the readers: a statement with the keystone sort and an entry let stand; plain readings ask none (Wall 19215)', () => on(() => {
  const L = { ...LAYERS };
  const o = { concede_answers: [{ id: 'D2', answer: 'AGREE', layers: L }, { id: 'D3', answer: 'AGREE', layers: L, statement: SAID }, { id: 'D4', answer: 'OVERRIDE', layers: L }] };
  assert.deepEqual(listDecisionsWithoutLayers(o), ['concede_answers[0]']);
  assert.ok(buildLayersSendBackPrompt(['concede_answers[0]'], o).includes(READER_STATEMENT_RULE));
  assert.ok(getEffectiveOrder7SortSystemPrompt(true).includes('"statement":"..."'));
  const { prompts } = resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true } as any));
  assert.match(applyReadersLayersRule(prompts.backupAuditSystemPrompt, 'P2'), /"stands":\[\{"step1_idx".*?"statement":"\.\.\."\}\]/);
  assert.ok(!applyReadersLayersRule(String(prompts.responseP5Prompt), 'P5').includes('"statement":'));
}));

test('P197-11: a sheet with one closing mark too many or one missing is mended with the new field, and `statement` in an item is not the list `statement`', () => on(() => {
  const whole = sheet({ id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3', grade: 'MEETS', statement: MEETS });
  const want = parseJudgeLedgerJson(whole);
  assert.equal(want.answer_checks[0].layers?.statement, MEETS);
  const cut = whole.replace('}],"collisions"', '}}],"collisions"');
  const open = whole.replace(`"statement":"${SAID}"},{"id":"C1"`, `"statement":"${SAID}",{"id":"C1"`);
  assert.ok(cut !== whole && open !== whole);
  for (const bad of [cut, open]) {
    const got = parseJudgeLedgerJson(mendClosingMarks(bad)!.text);
    assert.deepEqual([got.links.map(l => l.layers?.statement), got.answer_checks[0]?.layers?.statement], [[SAID, SAID], MEETS]);
  }
}));
