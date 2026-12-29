/**
 * THE CHALLENGER'S OWN CHECK ON A "MISSES" (Wall 20939): it fails its link only where its ground is shown. A ground not shown is asked
 * for once and then stands, marked, and fails no link. Nothing of it reaches the Defender.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGER_MISS_GROUND_WORDS, challengerMissGroundLacks, challengerMissGroundOn, challengerMissesWithoutGround } from '../core/miss_ground_challenger.ts';
import { groundKept, missGroundOf, missGroundText, withMissGround } from '../core/miss_ground_field.ts';
import { clearStaleGradeWordsOnChange, deriveSeatOutcome, parseJudgeLedgerJson, renderLedgerMarkdown } from '../core/verdict_ledger.ts';
import { missGroundCounts, missGroundMark } from '../core/miss_ground_page.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';
import { missGroundReturns } from '../core/miss_ground_returns.ts';
import { buildCentralEnforcerUndecidedReturnPrompt, findUndecidedPressesEnforcerReturns, findUndecidedPressesJudgeDefects } from '../core/undecided_presses.ts';
import { linkOfItsSide, sentencesThatHold, wordsStandIn } from '../core/miss_ground.ts';

import { layersOfReply } from '../core/decision_statements.ts';
import { findingSides } from '../core/finding_rules.ts';
import { mergeCentralEnforcerUndecidedReturn } from '../core/undecided_presses.ts';
import { applyJudgeLayersSendBackReply, applyJudgeOversightAnswers, applyReconsiderationAndOversight, mergeLedgerPreservingEarlierValidGrades, oversightAnswersOfReturn, parseJudgeOversightAnswersJson } from '../core/verdict_ledger.ts';
import { buildPhase2OversightFindingPrompt, buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';
type Any = any;
const ON = { MISS_GROUND_CHALLENGER_ENABLED: 'true', MISS_GROUND_DEFENDER_ENABLED: '',  MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' };
function withEnv<T>(env: Record<string, string>, f: () => T): T {
  const old = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  Object.assign(process.env, env);
  try { return f(); } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}

const ROUNDS: Any = {
  DR1: '## DECLARED CHAIN\nC1: The seed is of the loins of David (Acts 2:30).\n',
  CR2: 'LINK 1: Leviticus 19:19 "thou shalt not let thy cattle gender with a diverse kind" -- MEANS: the statute names cattle, field and garment, given to those who keep it.\n',
  DR2: [
    '## ANSWER: Leviticus 19:19',
    'MEANS [CR2]: "the statute names cattle, field and garment, given to those who keep it"',
    '[L1] Leviticus 19:19 "Ye shall keep my statutes."',
    '[L3] Genesis 1:11 "whose seed is in itself, upon the earth"; Genesis 1:24 "after his kind".',
    '[L4] That it names cattle, field and garment is so; the statute is God\'s enactment of his own order.',
    '', '## ANSWER: Acts 2:30', '[L1] Acts 2:30 "of the fruit of his loins".',
  ].join('\n'),
  DR3: '## ANSWER: Leviticus 19:19\n[L3] 1 Corinthians 15:39 "All flesh is not the same flesh".\nI withdraw the line that the statute binds the begetting.\n',
  DR4: '',
};
const PRESS = { id: 'V1', verse: 'Leviticus 19:19', means: 'the statute names cattle, field and garment, given to those who keep it' };
const ROWS = ['Genesis 1:11', 'Genesis 1:24', '1 Corinthians 15:39'];
const LINK = 'The seed is of the loins of David';
const lacks = (g: Any): string[] => challengerMissGroundLacks(g && { link_words: LINK, ...g }, PRESS, ROUNDS);

test('MGC-1 a miss without a ground, or with a fourth one, shows none', () => {
  for (const g of [undefined, { case: '' }, { case: 'WEAK', rows: ROWS }]) assert.match(lacks(g).join(), /names none of its three grounds/);
});

test('MGC-2 words that no answer takes up are a ground; words that stand in no press are none', () => {
  assert.deepEqual(lacks({ case: 'NOT TAKEN UP', press_words: 'given to those who keep it', rows: ROWS }), []);
  assert.match(lacks({ case: 'NOT TAKEN UP', press_words: 'given to the angels', rows: ROWS }).join(), /do not stand where the press says/);
  assert.match(lacks({ case: 'NOT TAKEN UP', press_words: '', rows: ROWS }).join(), /do not stand where the press says/);
});

test('MGC-3 words that an answer does hold are shown to the judge with the round and the sentence, and kept only with it', () => {
  const g = { case: 'NOT TAKEN UP', press_words: 'cattle, field and garment', rows: ROWS };
  assert.match(lacks(g).join(), /in ROUND 2: "\[L4\] That it names cattle, field and garment is so; the statute is God's enactment of his own order\."/);
  assert.deepEqual(lacks({ ...g, answer_words: 'That it names cattle, field and garment is so' }), []);
});

test('MGC-4 a withdrawal and an answer without its layers are quoted from the Challenger\'s own rounds', () => {
  const w = { case: 'WITHDRAWN', answer_words: "the statute is God's enactment of his own order", withdrawal: 'I withdraw the line that the statute binds the begetting', rows: ROWS };
  assert.deepEqual(lacks(w), []);
  assert.match(lacks({ ...w, withdrawal: 'I withdraw the whole link' }).join(), /`withdrawal` do not stand/);
  assert.match(lacks({ ...w, answer_words: 'the statute names cattle and nothing more' }).join(), /`answer_words` do not stand/);
  const f = { case: 'NOT FOOTED', answer_words: "the statute is God's enactment of his own order", rows: ROWS };
  assert.match(lacks(f).join(), /`not_shown` names no layer/);
  assert.deepEqual(lacks({ ...f, not_shown: 'the link from [L3] to [L4]' }), []);
});

test('MGC-5 every verse laid in the answers to that verse is named', () => {
  const g = { case: 'NOT TAKEN UP', press_words: 'given to those who keep it' };
  assert.match(lacks({ ...g, rows: ['Genesis 1:11'] }).join(), /does not name these verses.*Genesis 1:24, 1 Corinthians 15:39/);
  assert.match(lacks(g).join(), /Genesis 1:11/);
  assert.equal(/Acts 2:30/.test(lacks(g).join()), false);
});

const LAYERS = { l1: 'Leviticus 19:19 "Ye shall keep my statutes."', l2: 'chuqqah (H2708): a statute, an ordinance', l3: 'Leviticus 18:4 "Ye shall do my judgments, and keep mine ordinances"', links: { l1: 'The statutes of the verse are given to be kept.', l2: 'The word names a rule that is laid down.', l3: 'The same rule is given to the same people.' }, l4: 'The press speaks of those who keep the statutes.' };
const CHECKLIST: Any = {
  challenger_links: [1, 2].map(n => ({ id: `C${n}`, side: 'CHALLENGER', num: n, claim: 'x', is_keystone: n === 2 })),
  defender_links: [1, 2].map(n => ({ id: `D${n}`, side: 'DEFENDER', num: n, claim: 'x', is_keystone: n === 2 })),
  pressed_verses: [
    { ...PRESS, side: 'CHALLENGER', target_link: 'C1' },
    { id: 'V2', side: 'DEFENDER', verse: 'Hebrews 7:14', means: 'it is evident', target_link: 'D1' },
  ],
  collisions: [],
};
const GOOD = { miss_ground: { link_words: LINK, case: 'NOT TAKEN UP', press_words: 'given to those who keep it' }, rows_answered: [{ rows: ROWS, answer: 'They name kinds, and none speaks of the keepers.' }] };
const sheet = (v1: Any, v2: Any = {}): Any =>
  parseJudgeLedgerJson(JSON.stringify({
    links: ['D1', 'D2', 'C1', 'C2'].map(id => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status: 'STANDS', layers: LAYERS })),
    answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Leviticus 19:19', grade: 'MISSES', layers: LAYERS, ...v1 }, { id: 'V2', side: 'DEFENDER', verse: 'Hebrews 7:14', grade: 'MISSES', layers: LAYERS, ...v2 }],
    collisions: [],
  }), CHECKLIST);
const presses = (side: string): Any[] => CHECKLIST.pressed_verses.filter((p: Any) => p.side === side).map((p: Any) => ({ id: p.id, side, verse: p.verse, link: p.target_link, means: p.means }));
const derive = (s: Any, on = true): Any => deriveSeatOutcome(s, { challenger_presses_on_links: presses('CHALLENGER'), defender_presses_on_links: presses('DEFENDER'), ...(on ? { challenger_miss_ground_rounds: ROUNDS } : {}) });

test('MGC-6 a shown ground fails its link; one that is not shown fails none and is marked on the sheet', () =>
  withEnv(ON, () => {
    const good = derive(sheet(GOOD));
    assert.deepEqual([good.chal_breakdown.total, good.ground_not_shown], [1, undefined]);
    const s = sheet({});
    const bare = derive(s);
    assert.deepEqual([bare.chal_breakdown.total, bare.ground_not_shown.map((g: Any) => g.id)], [0, ['V1']]);
    assert.match(renderLedgerMarkdown('x', s, bare), /V1 \(CHALLENGER Leviticus 19:19\): MISSES \[GROUND NOT SHOWN: it fails no link\]/);
    assert.equal(derive(s, false).chal_breakdown.total, 1);
  }));

test('MGC-7 the Defender\'s own misses are neither asked for nor held back by it', () =>
  withEnv(ON, () => {
    const d = derive(sheet({}));
    assert.equal(d.def_breakdown.total, 1);
    const back = missGroundReturns(sheet({}).answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b);
    assert.deepEqual(back.map(b => b.id), ['V1']);
    assert.match(back[0].line, /^ANSWER CHECK V1, Leviticus 19:19, on a Challenger link, .*This return asks for no particular grade\.$/);
    assert.deepEqual(missGroundReturns(sheet(GOOD).answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b), []);
  }));

test('MGC-8 an "UNANSWERED" needs no ground and fails its link', () =>
  withEnv(ON, () => {
    const s = sheet({ grade: 'UNANSWERED' });
    assert.deepEqual([derive(s).chal_breakdown.total, missGroundReturns(s.answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b)], [1, []]);
  }));

test('MGC-9 the Central Enforcer is asked in the same words, for that check alone', () =>
  withEnv(ON, () => {
    const items = [{ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'x' }, { id: 'V2', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'x' }];
    const back = findUndecidedPressesEnforcerReturns(items, CHECKLIST, false, ROUNDS);
    assert.deepEqual(back.map(b => b.id), ['V1']);
    const page = buildCentralEnforcerUndecidedReturnPrompt(back, false);
    assert.match(page, /"kind":"answer_check","grade":"MEETS\|MISSES\|UNANSWERED","miss_ground"/);
    assert.equal(/collision/.test(page), false);
    assert.deepEqual(findUndecidedPressesEnforcerReturns([{ ...items[0], ...GOOD }], CHECKLIST, false, ROUNDS), []);
  }));

test('MGC-10 with the switch off, or without the ruling it belongs to, nothing is kept, asked or marked', () => {
  assert.equal(challengerMissGroundOn({ MISS_GROUND_CHALLENGER_ENABLED: 'true' }), false);
  const off = { ...ON, MISS_GROUND_CHALLENGER_ENABLED: '' , MISS_GROUND_DEFENDER_ENABLED: '' };
  withEnv(off, () => {
    assert.equal(withMissGround(LAYERS, GOOD), LAYERS);
    assert.equal('miss_ground' in sheet(GOOD).answer_checks[0].layers, false);
    assert.deepEqual(missGroundReturns(sheet({}).answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b), []);
  });
  assert.deepEqual(missGroundOf(GOOD)?.rows, ROWS);
});

test('MGC-20 a press that speaks to no words of its link fails nothing there, and is not asked again', () => {
  const presses: Any[] = [{ ...PRESS, side: 'CHALLENGER', link: 'C1' }];
  const check = (g: Any): Any => challengerMissesWithoutGround([{ id: 'V1', side: 'CHALLENGER', verse: PRESS.verse, grade: 'MISSES', layers: { miss_ground: g } }], presses, ROUNDS, (a, b) => a === b);
  assert.deepEqual(check({ link_words: 'NONE' }), [{ id: 'V1', verse: PRESS.verse, side: 'CHALLENGER', lacks: [], not_on_link: true }]);
  assert.match(lacks({ link_words: 'the seed is of the angels', case: 'NOT TAKEN UP', press_words: 'given to those who keep it', rows: ROWS }).join(), /`link_words` \("the seed is of the angels"\) do not stand in the rounds of the Challenger/);
  assert.match(missGroundMark('V1', check({ link_words: 'NONE' })), /NOT ON THIS LINK/);
  assert.match(missGroundMark('V1', check({ link_words: LINK })), /GROUND NOT SHOWN/);
  assert.match(missGroundCounts(check({ link_words: 'NONE' }))[0], /CHALLENGER ground not shown 0, not on this link 1/);
});

test('MGC-21 the words stand on each page that grades, once, and speak of no Defender link; off, every page is as before', () => {
  const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
  const text = (m: Any[]): string => m.map(x => x.content).join('\n');
  const pages = (): string[] => [text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], []))];
  const times = (t: string, x: string): number => t.split(x).length - 1;
  const off = withEnv({ ...ON, MISS_GROUND_CHALLENGER_ENABLED: '' }, pages), on = withEnv(ON, pages);
  on.forEach((p, i) => {
    assert.equal(times(p, CHALLENGER_MISS_GROUND_WORDS), 1);
    assert.equal(times(p, 'holds also: `"miss_ground"'), i === 2 ? 0 : 1);
    assert.doesNotMatch(p, /ON A DEFENDER LINK, given/);
    const before = off[i].split('\n'), added = p.split('\n').filter(x => !before.includes(x));
    assert.equal(added.length, i === 2 ? 1 : 2);
    assert.equal(p.split('\n').filter(x => before.includes(x)).join('\n'), off[i]);
  });
  assert.doesNotMatch(CHALLENGER_MISS_GROUND_WORDS, /Defender link|sentence of the Defender|answer of the Defender/);
  assert.ok(CHAPTER2_LAYER4_RULE_VERBATIM.includes('A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference.'));
});

test('MGC-22 words quoted from another place do not stand for the sentence that holds the point', () => {
  const g = { case: 'NOT TAKEN UP', press_words: 'cattle, field and garment', rows: ROWS };
  assert.match(lacks({ ...g, answer_words: 'of the fruit of his loins' }).join(), /in ROUND 2/);
});

test('MGC-23 a quote is read in its order, and no piece of it is one word', () => {
  assert.equal(wordsStandIn('the seed ... his loins', 'the seed is of his loins'), true);
  assert.equal(wordsStandIn('his loins ... the seed', 'the seed is of his loins'), false);
  assert.equal(wordsStandIn('the ... loins', 'the seed is of his loins'), false);
});

test('MGC-24 an answer is found on one line, under smaller headings, and by its row [L1] with no head above it', () => {
  const at = (text: string, round = '2'): number => sentencesThatHold('kinds of flesh', { [`DR${round}`]: text }, 'CHALLENGER', ['Leviticus 19:19']).length;
  assert.equal(at('ANSWER: Leviticus 19:19 -- it speaks of kinds of flesh.'), 1);
  assert.equal(at('## ANSWER: Leviticus 19:19\n### Layer 1\nIt speaks of kinds of flesh.'), 1);
  assert.equal(at('## ANSWER: Leviticus 19:19\nIt is so.\n## ANSWER: Acts 2:30\nIt speaks of kinds of flesh.'), 0);
  assert.equal(at('## ANSWER: Leviticus 19:19\nIt is so.\n## CLOSE\nIt speaks of kinds of flesh.'), 0);
  assert.equal(at('[L1] Leviticus 19:19 "Ye shall keep my statutes."\nIt speaks of kinds of flesh.', '3'), 1);
  assert.equal(at('LINK 1: Leviticus 19:19 -- MEANS: kinds of flesh.'), 0);
  const item = '# CLOSE\n- **Leviticus 19:19.** [L1] "Ye shall keep my statutes." [L4] It speaks of kinds of flesh.';
  assert.deepEqual([at(item, '4'), at(item, '2'), at('# CLOSE\n- **Acts 2:30.** [L1] "of his loins" [L3] Leviticus 19:19 [L4] It speaks of kinds of flesh.', '4')], [1, 0, 0]);
});

test('MGC-25 the words of the link are the words of this link: another link and an answer do not serve', () => {
  const rounds: Any = { DR1: '## DECLARED CHAIN\nC1: The seed is of the loins of David (Acts 2:30).\n[L4] He sprang up from Juda.\nC2: The Word was made flesh (John 1:14).\n', DR3: 'LINK 1: a press on the other side, never of this one.\nC1: The seed is of David after the flesh.' };
  const link = linkOfItsSide(rounds, 'CHALLENGER', 'C1');
  assert.equal(link.claim, 'The seed is of the loins of David (Acts 2:30).');
  for (const w of ['loins of David', 'sprang up from Juda', 'of David after the flesh']) assert.equal(wordsStandIn(w, link.text), true, w);
  for (const w of ['Word was made flesh', 'a press on the other side']) assert.equal(wordsStandIn(w, link.text), false, w);
  const g = { link_words: 'Word was made flesh', case: 'NOT TAKEN UP', press_words: 'given to those who keep it' };
  assert.match(challengerMissGroundLacks(g, { ...PRESS, link: 'C1' }, rounds).join(), /do not stand in C1, which reads: "The seed is of the loins of David/);
});

test('MGC-26 the ground goes when the grade leaves MISSES, and stands on the sheet while it holds', () =>
  withEnv(ON, () => {
    const s = sheet({ ...GOOD });
    const a = s.answer_checks.find((x: Any) => x.id === 'V1');
    assert.match(renderLedgerMarkdown('x', s, derive(s)), /GROUND OF THE MISS: NOT TAKEN UP; link words "/);
    clearStaleGradeWordsOnChange('answer_check', a, 'MISSES', 'MEETS');
    assert.equal('miss_ground' in a.layers, false);
    assert.equal(missGroundText(undefined), '');
  }));

test('MGC-27 nothing is kept for the other seat, and nothing without the count it belongs to', () => {
  withEnv(ON, () => {
    assert.equal(withMissGround(LAYERS, { ...GOOD, side: 'DEFENDER' }), LAYERS);
    assert.equal(missGroundOf(GOOD)?.case, withMissGround<Any>(LAYERS, { ...GOOD, side: 'CHALLENGER' }).miss_ground.case);
  });
  withEnv({ ...ON, MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: '' }, () => assert.equal(withMissGround(LAYERS, GOOD), LAYERS));
});

test('MGC-28 a press left open by case (b) is sent back where the only MISSES on its link is not on that link', () =>
  withEnv({ ...ON, MISSED_PRESS_WORDS_CHALLENGER_ENABLED: 'true' }, () => {
    const list = { ...CHECKLIST, collisions: [{ id: 'P1', target_side: 'CHALLENGER', chal_link: 'C1', verse: PRESS.verse }] };
    const row = 'the statute keeps each kind to its own kind';
    const WHOLE = { l1: 'Leviticus 19:19 "Ye shall keep my statutes."', l2: `H2708 chuqqah, a statute: ${row}`, l3: `Genesis 1:24 "after his kind": ${row}`, links: { l1: `[L1] names the statutes: ${row}`, l2: `[L2] gives the word: ${row}`, l3: `[L3] shows the kinds: ${row}` }, l4: `So ${row}.` };
    const items = (g: Any): Any[] => [
      { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', reason: 'OPEN: (b) the keepers are left unmet', layers: WHOLE },
      { id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'x', ...g },
    ];
    const asked = (g: Any): string[] => findUndecidedPressesEnforcerReturns(items(g), list, false, ROUNDS).map(b => b.id);
    assert.deepEqual(asked(GOOD), []);
    assert.deepEqual(asked({ miss_ground: { link_words: 'NONE' } }), ['P1']);
    assert.ok(asked({}).includes('V1'));
    assert.ok(!asked({ not_entered_no_layers: true }).includes('V1'), 'a check that is not entered fails no link and is not asked for');
  }));

test('MGC-29 without the setting for statements the check is off, for its words ask for one', () =>
  withEnv({ ...ON, DECISION_STATEMENTS_ENABLED: '' }, () => {
    assert.equal(challengerMissGroundOn(), false);
    assert.equal(withMissGround(LAYERS, { ...GOOD, side: 'CHALLENGER' }), LAYERS);
  }));

test('MGC-30 the side of a press is the side of the checklist: a check of the other seat keeps no ground, named with no side or with the wrong one', () =>
  withEnv(ON, () => {
    for (const side of [undefined, 'CHALLENGER']) assert.equal('miss_ground' in sheet({}, { ...GOOD, side }).answer_checks[1].layers, false, String(side));
    for (const side of [undefined, 'DEFENDER']) assert.equal(sheet({ ...GOOD, side }).answer_checks[0].layers.miss_ground.case, GOOD.miss_ground.case, String(side));
    assert.equal(withMissGround(LAYERS, GOOD), LAYERS);
    assert.equal(withMissGround(LAYERS, { ...GOOD, side: 'CHALLENGER', grade: 'MEETS' }), LAYERS);
  }));

test('MGC-31 with the setting on undecided presses off, no ground is kept', () =>
  withEnv({ ...ON, UNDECIDED_PRESSES_FINAL_ENABLED: '' }, () => assert.equal(withMissGround(LAYERS, { ...GOOD, side: 'CHALLENGER' }), LAYERS)));

test('MGC-32 a judge that comes to a MISSES by the finding of Final Oversight gives its ground there, and keeps it; the page of the other seat stays as it was', () =>
  withEnv(ON, () => {
    const finding = (id: string): Any => ({ seat: 'x', item_id: id, kind: 'answer_check', current_grade: 'MEETS', verdict: 'VETO', reason: 'r', layers: LAYERS });
    const own = sheet({ grade: 'MEETS' }), page = (id: string): string => buildPhase2OversightFindingPrompt([finding(id)], true, findingSides([finding(id)], own));
    assert.match(page('V1'), /holds also: `"miss_ground"/);
    assert.match(page('V1'), /"why_not_fit":"[^"]*","miss_ground":\{/);
    assert.equal(page('V2'), withEnv({ ...ON, MISS_GROUND_CHALLENGER_ENABLED: '' }, () => page('V2')));
    const reply = (x: Any): string => JSON.stringify({ oversight_answers: [{ item_id: 'V1', answer: 'CORRECTED', grade: 'MISSES', words: 'the answer leaves the keepers unmet', layers: LAYERS, ...x }] });
    const answers = parseJudgeOversightAnswersJson(reply(GOOD), CHECKLIST)!;
    const after = applyJudgeOversightAnswers(own, [finding('V1')], answers).ledger;
    assert.deepEqual([derive(after).chal_breakdown.total, derive(after).ground_not_shown], [1, undefined]);
    // What a return leaves out stands as it was given first; what it brings is taken.
    for (const [first, then] of [[GOOD, {}], [{}, GOOD]]) assert.equal((oversightAnswersOfReturn(reply(then), parseJudgeOversightAnswersJson(reply(first), CHECKLIST)!, CHECKLIST)[0].layers as Any).miss_ground.case, GOOD.miss_ground.case);
  }));

test('MGC-33 both pages of Reconsideration name the ground in the reply form too', () =>
  withEnv(ON, () => {
    const diff: Any = { item_id: 'V1', kind: 'answer_check', judge_grade: 'MEETS', enforcer_grade: 'MISSES', ref: { id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'r' } };
    for (const p of [buildReconsiderationUserPrompt([diff], false), buildReconsiderationUserPrompt([], true)]) assert.match(p.split('RETURN STRICT JSON')[1], /"miss_ground":\{"link_words"/);
    const off = withEnv({ ...ON, MISS_GROUND_CHALLENGER_ENABLED: '' }, () => buildReconsiderationUserPrompt([diff], false));
    assert.doesNotMatch(off, /miss_ground/);
  }));

test('MGC-34 the ground of a MISSES does not stay beside an answer of the Central Enforcer that brings none', () => {
  const was = { id: 'V1', kind: 'answer_check', grade: 'MISSES', ...GOOD };
  const now = (x: Any): Any => mergeCentralEnforcerUndecidedReturn([was], { items: [{ id: 'V1', ...x }] }, ['V1']).items[0];
  assert.deepEqual(['miss_ground' in now({ grade: 'MEETS' }), 'rows_answered' in now({ grade: 'MEETS' }), 'miss_ground' in now({ grade: 'MISSES', ...GOOD })], [false, false, true]);
});

test('MGC-35 a row [L1] on another verse ends an answer that a row [L1] opened', () => {
  const at = (text: string): number => sentencesThatHold('kinds of flesh', { DR3: text }, 'CHALLENGER', ['Leviticus 19:19']).length;
  assert.deepEqual([
    at('[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L4] It is so.\n[L1] Acts 2:30 "of his loins"\n[L4] It speaks of kinds of flesh.'),
    at('[L1] Acts 2:30 "of his loins"\n[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L4] It speaks of kinds of flesh.'),
    at('## ANSWER: Leviticus 19:19\n[L1] Genesis 1:24 "after his kind"\n[L4] It speaks of kinds of flesh.'),
  ], [0, 1, 1]);
});

test('MGC-37 the ground of a MISSES stays with the layers of a reply in Reconsideration, also where the reply keeps its statement', () => {
  const at = (side: string, keeps: boolean): Any => layersOfReply<Any>(LAYERS, { ...GOOD, side, new_grade: 'MISSES', reason: 'CIRCULAR: x' } as Any, keeps)?.miss_ground?.case;
  withEnv(ON, () => assert.deepEqual([at('CHALLENGER', true), at('CHALLENGER', false), at('DEFENDER', true)], [GOOD.miss_ground.case, GOOD.miss_ground.case, undefined]));
});

test('MGC-36 the words of a keystone that stands beside the chain are looked up in that keystone', () => {
  const rounds: Any = { DR1: '## DECLARED CHAIN\nC1: The seed is of the loins of David (Acts 2:30).\nC2: KEYSTONE: The Word was made flesh of that seed (John 1:14).\n' };
  const link = linkOfItsSide(rounds, 'CHALLENGER', 'CK');
  assert.deepEqual(['Word was made flesh', 'loins of David'].map(w => wordsStandIn(w, link.text)), [true, false]);
});

test('MGC-38 wherever a judge is asked again and stays on "MISSES", the ground it gave first stands beside what it gives now (Wall 20996, 3)', () =>
  withEnv(ON, () => {
    const own = sheet(GOOD), again = (x: Any): Any => sheet({ layers: LAYERS, ...x });
    const reply = (x: Any): string => JSON.stringify({ oversight_answers: [{ item_id: 'V1', answer: 'CORRECTED', words: 'the answer leaves the keepers unmet', ...x }] });
    const roads: Record<string, (x: Any) => Any> = {
      'the return of the first sheet': x => mergeLedgerPreservingEarlierValidGrades(own, again(x)),
      'the return for layers': x => applyJudgeLayersSendBackReply({ seat: 'x', ledger: own, missingItems: [{ id: 'V1', kind: 'answer_check' }] as Any, rawReply: JSON.stringify({ items: [{ id: 'V1', layers: LAYERS, ...x }] }) } as Any).ledger,
      'the return to the Central Enforcer': x => sheet(mergeCentralEnforcerUndecidedReturn([{ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, ...GOOD }], { items: [{ id: 'V1', grade: 'MISSES', layers: LAYERS, ...x }] }, ['V1']).items[0]),
      'a grade of its own at Reconsideration': x => applyReconsiderationAndOversight(own, 'x', { items: [{ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'r' }] } as Any, [{ item_id: 'V1', action: 'ACCEPT', own_grade: 'answer_check', new_grade: 'MISSES', layers: withMissGround<Any>(LAYERS, { ...x, side: 'CHALLENGER' }), reason: 'the answer leaves the keepers unmet' }] as Any, []).ledger,
      'the return to Final Oversight': x => ({ ...own, answer_checks: [{ ...own.answer_checks[0], layers: oversightAnswersOfReturn(reply(x), parseJudgeOversightAnswersJson(reply({ grade: 'MISSES', layers: LAYERS, ...GOOD }), CHECKLIST)!, CHECKLIST)[0].layers }] }),
      'the answer to Final Oversight': x => applyJudgeOversightAnswers(own, [{ seat: 'x', item_id: 'V1', kind: 'answer_check', current_grade: 'MEETS', verdict: 'VETO', reason: 'r', layers: LAYERS }] as Any, parseJudgeOversightAnswersJson(reply({ grade: 'MISSES', layers: LAYERS, ...x }), CHECKLIST)!).ledger,
    };
    const failed = (s: Any): number => derive(s).chal_breakdown.total;
    for (const [name, road] of Object.entries(roads)) {
      const bare = road({});
      assert.deepEqual([failed(bare), bare.answer_checks[0].layers.miss_ground, bare.answer_checks[0].layers.l3], [1, own.answer_checks[0].layers.miss_ground, LAYERS.l3], name);
      if (name === 'the return for layers') continue; // that page asks for layers alone
      const part = road({ miss_ground: { answer_words: 'That it names cattle' } }).answer_checks[0].layers.miss_ground;
      assert.deepEqual([part.case, part.answer_words, part.rows], ['NOT TAKEN UP', 'That it names cattle', ROWS], `${name}: what is given now is joined to it`);
    }
    const other = mergeLedgerPreservingEarlierValidGrades(own, again({ grade: 'MEETS' })) as Any;
    assert.equal(other.answer_checks[0].layers.miss_ground, undefined, 'another grade keeps none of it');
  }));

test('MGC-39 rows given alone are added to the rows given first; another case takes nothing of the first but its rows; with no ground nothing is touched', () => {
  const first: Any = { ...LAYERS, miss_ground: { case: 'NOT TAKEN UP', press_words: 'given to those', rows: ['Genesis 1:11'] } };
  const more = { rows_answered: [{ rows: ['Genesis 1:24'], answer: 'x' }] };
  assert.deepEqual((groundKept(first, undefined, more) as Any).miss_ground, { ...first.miss_ground, rows: ['Genesis 1:11', 'Genesis 1:24'] });
  assert.deepEqual((groundKept(first, { miss_ground: { case: 'WITHDRAWN' } } as Any) as Any).miss_ground, { case: 'WITHDRAWN', rows: ['Genesis 1:11'] });
  assert.equal(groundKept(LAYERS as Any, LAYERS as Any, more), LAYERS);
  assert.equal(groundKept(LAYERS as Any, undefined), undefined);
});
