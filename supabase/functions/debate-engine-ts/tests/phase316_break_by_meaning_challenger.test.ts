/**
 * THE CHALLENGER'S OWN RULE ON A BREAK BY MEANING (Walls 20947 A, 20948, 20952 D, 20955 B): a "MEETS" at the verse no longer locks the break;
 * a break that does not show it is asked for once, stands marked and fails no link. Nothing of it reaches the Defender.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGER_BREAK_WORDS as W, challengerBreakShownOn, challengerBreaksNotShown } from '../core/break_shown_challenger.ts';
import { findingRuleLines, findingSides, withFindingFields } from '../core/finding_rules.ts';
import { layersOfReply } from '../core/decision_statements.ts';
import { withBreakRows } from '../core/miss_ground_field.ts';
import { applyJudgeLayersSendBackReply, applyJudgeOversightAnswers, applyReconsiderationAndOversight, clearStaleGradeWordsOnChange, mergeLedgerPreservingEarlierValidGrades, oversightAnswersOfReturn, parseJudgeOversightAnswersJson, deriveSeatOutcome, parseJudgeLedgerJson, pressStandsAsCast, renderLedgerMarkdown, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

type Any = any;
const ON = { BREAK_BY_MEANING_CHALLENGER_ENABLED: 'true', BREAK_BY_MEANING_DEFENDER_ENABLED: '', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' };
const OFF = { ...ON, BREAK_BY_MEANING_CHALLENGER_ENABLED: '' };
function withEnv<T>(env: Record<string, string>, f: () => T): T {
  const old = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  Object.assign(process.env, env);
  try { return f(); } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}

const SAID = 'the statute is of cattle and bars no begetting of men';
const ROUNDS: Any = {
  DR1: '## DECLARED CHAIN\nC1: The begetting is of two kinds (Luke 1:35).\nC2: So the topic stands (Acts 2:30).\n',
  CR2: 'LINK 1: Leviticus 19:19 "thou shalt not let thy cattle gender with a diverse kind" -- MEANS: a begetting of two kinds is barred.\n',
  DR2: `## ANSWER: Leviticus 19:19\n[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L3] Genesis 1:24 "after his kind".\n[L4] ${SAID}.\n`,
  DR3: '## ANSWER: Leviticus 19:19\n[L3] 1 Corinthians 15:39 "All flesh is not the same flesh".\n',
  DR4: '',
};
const ROWS = ['Genesis 1:24', '1 Corinthians 15:39'];
const LAYERS = { l1: 'Leviticus 19:19 "Ye shall keep my statutes."', l2: 'H3610 kilayim, two kinds', l3: 'Genesis 1:11 "whose seed is in itself"', links: { l1: 'names the statutes', l2: 'names two kinds', l3: 'shows the seed in its kind' }, l4: 'The link joins what the verse holds apart.' };
const CHECKLIST: Any = {
  defender_links: [1, 2].map(k => ({ id: `D${k}`, side: 'DEFENDER', num: k, claim: 'x', is_keystone: k === 2 })),
  challenger_links: [1, 2].map(k => ({ id: `C${k}`, side: 'CHALLENGER', num: k, claim: 'x', is_keystone: k === 2 })),
  pressed_verses: [{ id: 'V1', side: 'CHALLENGER', verse: 'Leviticus 19:19', target_link: 'C1' }],
  collisions: [{ id: 'P1', target_side: 'CHALLENGER', chal_link: 'C1', verse: 'Leviticus 19:19' }, { id: 'P2', target_side: 'CHALLENGER', chal_link: 'C2', verse: 'Leviticus 19:19' }],
};
const SHOWN = { rows_answered: [{ rows: ROWS, answer: 'They name kinds of flesh, and none joins two.' }] };
const breaks = (p: Any = {}, id = 'P1', link = 'C1'): Any => ({
  id, grade: 'CHALLENGER_LINK_BROKEN', chal_link: link, def_link: null, verse: 'Leviticus 19:19', pressed_verse: 'Leviticus 19:19 "Ye shall keep my statutes."',
  quoted_answer: SAID, why_not_fit: 'The meaning shown is that a begetting of two kinds is barred; the link is such a begetting.', layers: LAYERS, ...p,
});
const stands = (id: string, link: string): Any => ({ ...breaks({}, id, link), grade: 'STANDS' });
const sheet = (cols: Any[], v1 = 'MEETS'): Any =>
  parseJudgeLedgerJson(JSON.stringify({
    links: ['D1', 'D2', 'C1', 'C2'].map(id => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status: 'STANDS', layers: LAYERS })),
    answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Leviticus 19:19', grade: v1, quoted_answer: SAID, layers: LAYERS }],
    collisions: cols,
  }), CHECKLIST);
const faults = (s: Any): Any[] => validateJudgeLedger(s, ROUNDS, undefined, CHECKLIST).defects.filter((d: Any) => /INTERNAL_CONTRADICTION|BREAK_NOT_SHOWN_RETURN/.test(d.code));
const derive = (s: Any): Any => deriveSeatOutcome(s, challengerBreakShownOn() ? { challenger_break_rounds: ROUNDS } : {});
const failed = (s: Any): number => derive(s).chal_breakdown.breaks;

test('BMC-1 a shown break at a verse graded "MEETS" stands and fails its link; before, the sheet was refused for it', () => {
  withEnv(OFF, () => assert.deepEqual(faults(sheet([breaks(SHOWN), stands('P2', 'C2')])).map(d => d.code), ['INTERNAL_CONTRADICTION']));
  withEnv(ON, () => {
    const s = sheet([breaks(SHOWN), stands('P2', 'C2')]);
    assert.deepEqual(faults(s), []);
    assert.deepEqual([failed(s), derive(s).breaks_not_shown], [1, undefined]);
  });
});

test('BMC-2 a break that leaves out a laid row, its reason or the answer is asked for once, stands marked and fails no link', () =>
  withEnv(ON, () => {
    const some = { rows_answered: [{ rows: ROWS.slice(0, 1), answer: 'It names kinds.' }] };
    const s = sheet([breaks(some), stands('P2', 'C2')]);
    const f = faults(s);
    assert.deepEqual(f.map(d => [d.item_id, d.code]), [['P1', 'BREAK_NOT_SHOWN_RETURN']]);
    assert.match(f[0].send_line, /^COLLISION P1 breaks the Challenger link C1 at Leviticus 19:19, where you graded .*: 1 Corinthians 15:39\. Give this collision once more, whole, or grade it again by Commitment 7, with its layers\. This return asks for no particular grade\.$/);
    assert.equal(failed(s), 0);
    assert.equal(pressStandsAsCast(f[0], s, s), true);
    assert.equal(pressStandsAsCast(f[0], s, s, [{ idKey: 'P1' }]), false, 'a later change that itself brings in such a break is refused, and the grade before it stands');
    const text = renderLedgerMarkdown('x', s, derive(s));
    assert.match(text, /P1: .*CHALLENGER_LINK_BROKEN \[BREAK NOT SHOWN: it fails no link\]/);
    assert.match(text, /BREAKS that fail no link, not shown: CHALLENGER 1/);
    const lacks = (p: Any): string => challengerBreaksNotShown(sheet([breaks({ ...SHOWN, ...p })]), ROUNDS)[0]?.lacks.join() || '';
    assert.match(lacks({ why_not_fit: '' }), /`why_not_fit` is empty/);
    assert.match(lacks({ quoted_answer: '' }), /`quoted_answer` is empty/);
    assert.match(lacks({ rows_answered: [{ rows: ROWS, answer: '' }] }), /Genesis 1:24, 1 Corinthians 15:39/);
  }));

test('BMC-3 each link is read by itself: a break on one, the same verse open on another', () =>
  withEnv(ON, () => {
    const s = sheet([breaks(SHOWN), { ...stands('P2', 'C2'), grade: 'UNDERDETERMINED', reason: 'OPEN: (a)' }]);
    assert.deepEqual([faults(s), failed(s)], [[], 1]);
    const both = sheet([breaks({}), breaks(SHOWN, 'P2', 'C2')]);
    assert.deepEqual([faults(both).map(d => d.item_id), failed(both)], [['P1'], 1]);
  }));

test('BMC-4 an [L1] verse that is not the pressed one and is graded "MEETS" opens the same rule', () => {
  const col = breaks({ ...SHOWN, verse: 'Deuteronomy 22:9', pressed_verse: 'Deuteronomy 22:9 "divers seeds"' });
  withEnv(OFF, () => assert.deepEqual(faults(sheet([col])).map(d => d.code), ['INTERNAL_CONTRADICTION']));
  withEnv(ON, () => {
    assert.deepEqual(faults(sheet([col])), []);
    assert.equal(faults(sheet([{ ...col, why_not_fit: '', layers: LAYERS }])).some(d => d.code === 'INTERNAL_CONTRADICTION'), false);
  });
});

test('BMC-5 where the answer is graded "MISSES" or the verse stands unanswered, the rule asks nothing', () =>
  withEnv(ON, () => {
    for (const g of ['MISSES', 'UNANSWERED']) assert.deepEqual(challengerBreaksNotShown(sheet([breaks({})], g), ROUNDS), [], g);
    assert.equal(failed(sheet([breaks({})], 'MISSES')), 1);
  }));

test('BMC-6 a break of a Defender link is untouched', () =>
  withEnv(ON, () => {
    const other: Any = JSON.parse(JSON.stringify(sheet([])));
    other.answer_checks = [{ id: 'V1', side: 'DEFENDER', verse: 'Leviticus 19:19', grade: 'MEETS', layers: LAYERS }];
    other.collisions = [{ ...breaks({}), grade: 'DEFENDER_LINK_BROKEN', chal_link: null, def_link: 'D1' }];
    assert.deepEqual(challengerBreaksNotShown(other, ROUNDS), []);
    assert.deepEqual(faults(other).map(d => d.code), ['INTERNAL_CONTRADICTION']);
    assert.equal(withBreakRows(LAYERS, { grade: 'DEFENDER_LINK_BROKEN', ...SHOWN }), LAYERS);
  }));

test('BMC-7 the rows go with the layers of a break by every route, and leave with the grade', () => {
  withEnv(ON, () => {
    for (const g of ['grade', 'new_grade']) assert.deepEqual(withBreakRows<Any>(LAYERS, { [g]: 'CHALLENGER_LINK_BROKEN', ...SHOWN }).rows_answered, ROWS);
    assert.equal(withBreakRows(LAYERS, { grade: 'STANDS', ...SHOWN }), LAYERS);
    const c = { layers: { ...LAYERS, rows_answered: ROWS } } as Any;
    clearStaleGradeWordsOnChange('collision', c, 'STANDS', 'CHALLENGER_LINK_BROKEN');
    assert.deepEqual(c.layers.rows_answered, ROWS);
    clearStaleGradeWordsOnChange('collision', c, 'CHALLENGER_LINK_BROKEN', 'STANDS');
    assert.equal('rows_answered' in c.layers, false);
  });
  withEnv(OFF, () => assert.equal(withBreakRows(LAYERS, { grade: 'CHALLENGER_LINK_BROKEN', ...SHOWN }), LAYERS));
});

test('BMC-8 each reader has its own words, once, and none on a Defender link; off, every page is as before', () => {
  const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
  const text = (m: Any[]): string => m.map(x => x.content).join('\n');
  const pages = (): string[] => [text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], []))];
  const off = withEnv(OFF, pages), on = withEnv(ON, pages);
  [W.judge, W.enforcer, W.oversight].forEach((w, i) => {
    assert.equal(on[i].split(w).length, 2);
    const before = off[i].split('\n'), lines = on[i].split('\n');
    assert.equal(lines.filter(x => !before.includes(x)).length, i === 0 ? 2 : 1);
    assert.equal(lines.filter(x => before.includes(x)).join('\n'), off[i]);
    assert.doesNotMatch(w, /Defender link|DEFENDER LINK/);
  });
  assert.equal(challengerBreakShownOn({ BREAK_BY_MEANING_DEFENDER_ENABLED: 'true' }), false);
});

test('BMC-9 the words quoted from the agreement stand in it', async () => {
  const { getPhase2CommitmentsText } = await import('../prompts/panel_prompts.ts');
  const signed = getPhase2CommitmentsText(true, true, true);
  for (const q of ["If a debater's link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, the link fails", 'must meet each step of the answer laid at that point']) {
    assert.ok(signed.includes(q), q);
    assert.ok(W.judge.includes(q) && W.enforcer.includes(q));
  }
});

const with2 = (col: Any, checks: Any[], more: Any = {}): Any => ({ ...sheet([col]), answer_checks: checks, ...more });
const check = (verse: string, grade: string, p: Any = {}): Any => ({ id: 'V1', side: 'CHALLENGER', verse, grade, quoted_answer: SAID, layers: LAYERS, ...p });
const lacking = (s: Any, noGround: string[] = []): string[] => challengerBreaksNotShown(s, ROUNDS, noGround).map((b: Any) => b.at);

test('BMC-10 a break that rests on another [L1] verse graded "MEETS" is asked for the rows of that verse, by its name', () =>
  withEnv(ON, () => {
    const col = breaks({ verse: 'Deuteronomy 22:9', pressed_verse: 'Deuteronomy 22:9 "divers seeds"' });
    const s = with2(col, [check('Leviticus 19:19', 'MEETS')]);
    assert.deepEqual(lacking(s), ['Leviticus 19:19, where you graded the answer "MEETS"']);
    assert.match(challengerBreaksNotShown(s, ROUNDS)[0].lacks.join(), /laid in its answers to Leviticus 19:19: Genesis 1:24, 1 Corinthians 15:39/);
    assert.deepEqual(lacking(with2({ ...col, ...SHOWN, layers: { ...LAYERS, rows_answered: ROWS } }, [check('Leviticus 19:19', 'MEETS')])), []);
  }));

test('BMC-11 "UNDERDETERMINED" on another link, with no answer check, asks for the same showing', () =>
  withEnv(ON, () => {
    const open = { ...stands('P2', 'C2'), grade: 'UNDERDETERMINED', reason: 'OPEN: (a)' };
    const s = with2(breaks(), []);
    assert.deepEqual(lacking({ ...s, collisions: [...s.collisions, open] }), ['Leviticus 19:19, where you graded the press on another link "UNDERDETERMINED"']);
    assert.deepEqual(lacking(s), [], 'nothing locks it');
  }));

test('BMC-12 a "MISSES" that is not entered, or whose ground is not shown, carries no break; one that is shown carries it', () =>
  withEnv(ON, () => {
    const both = [check('Leviticus 19:19', 'MEETS'), check('Genesis 1:11', 'MISSES', { id: 'V2', not_entered_no_layers: true })];
    assert.equal(lacking(with2(breaks(), both)).length, 1);
    assert.equal(lacking(with2(breaks(), [both[0], { ...both[1], not_entered_no_layers: false }])).length, 0);
    const miss = with2(breaks(), [check('Leviticus 19:19', 'MISSES')]);
    assert.deepEqual(lacking(miss), []);
    assert.deepEqual(lacking(miss, ['v1']), ['Leviticus 19:19, where you graded the answer "MISSES" with no ground that fails the link']);
    withEnv({ MISS_GROUND_CHALLENGER_ENABLED: 'true', MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true' }, () =>
      assert.equal(lacking(with2(breaks(), [check('Leviticus 19:19', 'MISSES', { layers: { ...LAYERS, miss_ground: { link_words: 'NONE', case: '' } } })])).length, 1, 'the judge says that the press does not speak to the link'));
  }));

test('BMC-13 a conceded or unfooted link is failed already: its break is asked for nothing', () =>
  withEnv(ON, () => {
    for (const status of ['CONCEDED', 'UNFOOTED_L4']) {
      const s = sheet([breaks()]);
      s.links = s.links.map((l: Any) => (l.id === 'C1' ? { ...l, status } : l));
      assert.deepEqual(lacking(s), [], status);
    }
  }));

test('BMC-14 with the check on a "MISSES" on, a miss with no ground does not carry the break past this rule', () =>
  withEnv({ ...ON, MISS_GROUND_CHALLENGER_ENABLED: 'true', MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true' }, () => {
    const codes = validateJudgeLedger(sheet([breaks()], 'MISSES'), ROUNDS, undefined, CHECKLIST).defects.map((d: Any) => d.code);
    assert.ok(codes.includes('MISS_GROUND_RETURN') && codes.includes('BREAK_NOT_SHOWN_RETURN'), codes.join());
  }));

test('BMC-15 the page that carries a finding of Final Oversight names the rule and its field for a break on a link of this seat alone', () => {
  const s = sheet([breaks()]);
  const page = (id: string): Any => findingSides([{ kind: 'collision', item_id: id }], s, CHECKLIST);
  withEnv(ON, () => {
    assert.ok(findingRuleLines(page('P1')).join('\n').includes(W.judge));
    assert.match(withFindingFields('{"why_not_fit":"<words>",}', page('P1')), /"rows_answered"/);
    const other = { checks: [], collisions: ['DEFENDER'] } as Any;
    assert.deepEqual([findingRuleLines(other), withFindingFields('{"why_not_fit":"<words>",}', other)], [[], '{"why_not_fit":"<words>",}']);
  });
  withEnv(OFF, () => assert.deepEqual(findingRuleLines(page('P1')), []));
});

test('BMC-16 an entry that is not entered neither locks, carries nor contradicts: a check, a link and a collision', () =>
  withEnv(ON, () => {
    const out = { not_entered_no_layers: true };
    for (const status of ['CONCEDED', 'UNFOOTED_L4']) {
      const s = sheet([breaks()]);
      s.links = s.links.map((l: Any) => (l.id === 'C1' ? { ...l, status, ...out } : l));
      assert.deepEqual([lacking(s).length, failed(s)], [1, 0], status);
    }
    const open = { ...stands('P2', 'C2'), grade: 'UNDERDETERMINED', reason: 'OPEN: (a)', ...out };
    assert.deepEqual(lacking(with2(breaks(), [], { collisions: [breaks(), open] })), []);
    const s = with2(breaks(SHOWN), [check('Leviticus 19:19', 'MEETS', out)]);
    assert.deepEqual([lacking(s), faults(s)], [[], []]);
  }));

test('BMC-17 with two checks at one verse, the check on the press of the broken link is read, in either order', () =>
  withEnv({ ...ON, MISS_GROUND_CHALLENGER_ENABLED: '', MISS_GROUND_DEFENDER_ENABLED: '' }, () => {
    const presses = ['C1', 'C2'].map((link, i) => ({ id: `V${i + 1}`, side: 'CHALLENGER', verse: 'Leviticus 19:19', link })) as Any;
    const list = { ...CHECKLIST, pressed_verses: presses.map((p: Any) => ({ ...p, target_link: p.link })) };
    for (const [v1, v2, asked] of [['MISSES', 'MEETS', 0], ['MEETS', 'MISSES', 1]] as Any[]) {
      const two = [check('Leviticus 19:19', v1), check('Leviticus 19:19', v2, { id: 'V2' })];
      for (const checks of [two, [...two].reverse()]) {
        const s = with2(breaks(), checks);
        assert.equal(challengerBreaksNotShown(s, ROUNDS, [], presses).length, asked, `${v1} ${v2}`);
        assert.equal(deriveSeatOutcome(s, { challenger_break_rounds: ROUNDS, challenger_presses_on_links: presses } as Any).chal_breakdown.breaks, 1 - asked);
        assert.equal(validateJudgeLedger(s, ROUNDS, undefined, list).defects.filter((d: Any) => /INTERNAL_CONTRADICTION|BREAK_NOT_SHOWN_RETURN/.test(d.code)).length, asked);
        assert.equal(lacking(s).length, 1, 'with no press known, the check that locks is read');
      }
    }
  }));

test('BMC-18 the rows of a break stay with the layers of a reply in Reconsideration, also where the reply keeps its statement', () =>
  withEnv(ON, () => {
    for (const keeps of [true, false]) assert.deepEqual((layersOfReply<Any>(LAYERS, { new_grade: 'CHALLENGER_LINK_BROKEN', reason: 'CIRCULAR: x', ...SHOWN } as Any, keeps) as Any).rows_answered, ROWS);
  }));

test('BMC-19 with the count of missed presses off, what the judge is asked and what is counted read the same check', () =>
  withEnv({ ...ON, MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: '', MISS_GROUND_CHALLENGER_ENABLED: '' }, () => {
    const presses = ['C1', 'C2'].map((link, i) => ({ id: `V${i + 1}`, side: 'CHALLENGER', verse: 'Leviticus 19:19', link })) as Any;
    const list = { ...CHECKLIST, pressed_verses: presses.map((p: Any) => ({ ...p, target_link: p.link })) };
    for (const [v1, v2, asked] of [['MISSES', 'MEETS', 0], ['MEETS', 'MISSES', 1]] as Any[]) {
      const s = with2(breaks(), [check('Leviticus 19:19', v1), check('Leviticus 19:19', v2, { id: 'V2' })]);
      const seat = deriveSeatOutcome(s, { challenger_break_rounds: ROUNDS, challenger_break_presses: presses } as Any).chal_breakdown;
      assert.deepEqual([validateJudgeLedger(s, ROUNDS, undefined, list).defects.filter((d: Any) => d.code === 'BREAK_NOT_SHOWN_RETURN').length, seat.breaks, seat.total], [asked, 1 - asked, 1 - asked], `${v1} ${v2}`);
    }
  }));

test('BMC-20 wherever a judge is asked again and stays on its break, the rows it gave first stand beside what it gives now (Wall 20996, 3)', () =>
  withEnv(ON, () => {
    const grade = 'CHALLENGER_LINK_BROKEN', own = sheet([breaks(SHOWN)]), first = breaks(SHOWN), b = breaks();
    const reply = (x: Any): string => JSON.stringify({ oversight_answers: [{ item_id: 'P1', answer: 'CORRECTED', words: 'the answer names kinds and joins none', ...x }] });
    const whole = { grade, pressed_verse: b.pressed_verse, quoted_answer: b.quoted_answer, why_not_fit: b.why_not_fit, layers: b.layers };
    const finding = { seat: 'x', item_id: 'P1', kind: 'collision', current_grade: 'STANDS', verdict: 'VETO', reason: 'r', layers: LAYERS };
    const onReturn = (x: Any): Any => ({ ...own, collisions: [{ ...own.collisions[0], layers: oversightAnswersOfReturn(reply(x), parseJudgeOversightAnswersJson(reply({ ...whole, ...SHOWN }), CHECKLIST)!, CHECKLIST)[0].layers }] });
    const roads: Record<string, (x: Any) => Any> = {
      'the return of the first sheet': x => mergeLedgerPreservingEarlierValidGrades(own, sheet([breaks(x)])),
      'the return for layers': x => applyJudgeLayersSendBackReply({ seat: 'x', ledger: own, missingItems: [{ id: 'P1', kind: 'collision' }] as Any, rawReply: JSON.stringify({ items: [{ id: 'P1', grade, layers: LAYERS, ...x }] }) } as Any).ledger,
      'a grade of its own at Reconsideration': x => applyReconsiderationAndOversight(own, 'x', { items: [{ id: 'P1', kind: 'collision', grade, layers: LAYERS, reason: 'r' }] } as Any, [{ item_id: 'P1', action: 'ACCEPT', own_grade: 'collision', ...whole, new_grade: grade, layers: withBreakRows<Any>(LAYERS, { grade, ...x }), reason: 'the answer names kinds and joins none' }] as Any, []).ledger,
      'the return to Final Oversight': onReturn,
      'the return to Final Oversight, with the grade': x => onReturn({ grade, ...x }),
      'the answer to Final Oversight': x => applyJudgeOversightAnswers(own, [finding] as Any, parseJudgeOversightAnswersJson(reply({ ...whole, ...x }), CHECKLIST)!).ledger,
    };
    const rows = (s: Any): Any => s.collisions[0].layers.rows_answered;
    for (const [name, road] of Object.entries(roads)) {
      assert.deepEqual([rows(road({})), road({}).collisions[0].layers.l3, failed(road({}))], [ROWS, first.layers.l3, 1], name);
      assert.deepEqual(rows(road({ rows_answered: [{ rows: ['Acts 2:30'], answer: 'x' }] })), [...ROWS, 'Acts 2:30'], `${name}: what is given now is joined to it`);
    }
    // The first answer gave no rows and the return gives them with no grade beside them.
    const late = oversightAnswersOfReturn(reply({ ...SHOWN }), parseJudgeOversightAnswersJson(reply(whole), CHECKLIST)!, CHECKLIST)[0];
    assert.deepEqual([late.grade, (late.layers as Any).rows_answered], [grade, ROWS]);
    const other = oversightAnswersOfReturn(JSON.stringify({ oversight_answers: [{ item_id: 'P1', answer: 'KEPT', words: 'x' }] }), parseJudgeOversightAnswersJson(reply(whole), CHECKLIST)!, CHECKLIST)[0];
    assert.equal(other.grade, null, 'another answer takes nothing of the first');
    assert.equal(rows(mergeLedgerPreservingEarlierValidGrades(own, sheet([{ ...breaks(), grade: 'STANDS' }]))), undefined, 'another grade keeps none of them');
  }));
