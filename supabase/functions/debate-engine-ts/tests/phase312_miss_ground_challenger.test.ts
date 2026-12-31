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
import { runWaveBjReconPhaseForOutcomes, stageEnforcers, stagePanelV2ViolationReply } from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { applyJudgeLayersSendBackReply, applyJudgeOversightAnswers, applyReconsiderationAndOversight, applyTempLayerStatementReply, extractWholeLedgerReconFallback, mergeLedgerPreservingEarlierValidGrades, oversightAnswersOfReturn, parseJudgeOversightAnswersJson } from '../core/verdict_ledger.ts';
import { buildPhase2OversightFindingPrompt, buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';
// The words on where a pressed link STANDS replace lines that this file holds; phase363 holds them, and here they are off.
Object.assign(process.env, { STANDS_SHOWN_DEFENDER_ENABLED: '', STANDS_SHOWN_CHALLENGER_ENABLED: '' });
type Any = any;
const ON = { OPEN_WORDS_DEFENDER_ENABLED: '', OPEN_WORDS_CHALLENGER_ENABLED: '', MISS_GROUND_CHALLENGER_ENABLED: 'true', MISS_GROUND_DEFENDER_ENABLED: '',  MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' };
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
    assert.equal(withMissGround(LAYERS, GOOD, { side: 'CHALLENGER' }), LAYERS);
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
  // The paragraph on a grant stands inside these words when it is on: phase359.
  const WORDS_ALONE = { ...ON, GRANT_FOOTING_DEFENDER_ENABLED: '', GRANT_FOOTING_CHALLENGER_ENABLED: '' };
  const off = withEnv({ ...WORDS_ALONE, MISS_GROUND_CHALLENGER_ENABLED: '' }, pages), on = withEnv(WORDS_ALONE, pages);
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
    assert.equal(withMissGround(LAYERS, GOOD, { side: 'DEFENDER' }), LAYERS);
    assert.equal(missGroundOf(GOOD)?.case, withMissGround<Any>(LAYERS, GOOD, { side: 'CHALLENGER' }).miss_ground.case);
  });
  withEnv({ ...ON, MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: '' }, () => assert.equal(withMissGround(LAYERS, GOOD, { side: 'CHALLENGER' }), LAYERS));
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
    assert.equal(withMissGround(LAYERS, GOOD, { side: 'CHALLENGER' }), LAYERS);
  }));

test('MGC-30 the side of a press is the side of the checklist: a check of the other seat keeps no ground, named with no side or with the wrong one', () =>
  withEnv(ON, () => {
    for (const side of [undefined, 'CHALLENGER']) assert.equal('miss_ground' in sheet({}, { ...GOOD, side }).answer_checks[1].layers, false, String(side));
    for (const side of [undefined, 'DEFENDER']) assert.equal(sheet({ ...GOOD, side }).answer_checks[0].layers.miss_ground.case, GOOD.miss_ground.case, String(side));
    assert.equal(withMissGround(LAYERS, GOOD, {}), LAYERS);
    assert.equal(withMissGround(LAYERS, GOOD, { side: 'CHALLENGER', grade: 'MEETS' }), LAYERS);
  }));

test('MGC-31 with the setting on undecided presses off, no ground is kept', () =>
  withEnv({ ...ON, UNDECIDED_PRESSES_FINAL_ENABLED: '' }, () => assert.equal(withMissGround(LAYERS, GOOD, { side: 'CHALLENGER' }), LAYERS)));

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
  const at = (side: string, keeps: boolean): Any => layersOfReply<Any>(LAYERS, { ...GOOD, reason: 'CIRCULAR: x' }, { side, grade: 'MISSES' }, keeps)?.miss_ground?.case;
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
      'a grade of its own at Reconsideration': x => applyReconsiderationAndOversight(own, 'x', { items: [{ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'r' }] } as Any, [{ item_id: 'V1', action: 'ACCEPT', own_grade: 'answer_check', new_grade: 'MISSES', layers: withMissGround<Any>(LAYERS, x, { side: 'CHALLENGER' }), reason: 'the answer leaves the keepers unmet' }] as Any, []).ledger,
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

test('MGC-40 a judge that answers a violation and stays on "MISSES" may give the rows alone: they join the ground it gave first', async () => {
  const old = Object.fromEntries(Object.keys(ON).map(k => [k, process.env[k]])); Object.assign(process.env, ON);
  try {
    const own = sheet({ ...GOOD, rows_answered: [{ rows: ROWS.slice(0, 2), answer: 'They name kinds.' }] });
    assert.equal(derive(own).chal_breakdown.total, 0, 'one laid row is not named yet');
    const cp: Any = createInitialCheckpoint({ topic: 'T', side: 'framework', challenger_model: 'a', defender_model: 'b', bad_testimony_dashboard: { enabled: true, acknowledgmentEnabled: true, statementEnabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true } } as Any);
    const seat = { seat: 'x', fam: 'openai', api_model: 'gpt-6.2-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: own, derived_outcome: null, conversation_messages: [{ role: 'system', content: 'sys' }] };
    const violation = { num: 1, seat: 'x', source: 'CODE', kind: 'unanswered_dispute', commitment: 4, commitment_sentence: 's', own_words: 'w', what_it_did: 'd', why_breaks_rule: 'r', layers: null, item_id: 'V1', judge_action: 'DID NOT ANSWER' };
    const reply = (x: Any): string => JSON.stringify({ violation_answers: [{ num: 1, answer: 'ANSWERED', words: 'the rows are named' }], answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Leviticus 19:19', grade: 'MISSES', ...x }] });
    const after = async (x: Any): Promise<Any> => (await stagePanelV2ViolationReply({ ...cp, rounds: ROUNDS, canonical_checklist: CHECKLIST, bad_testimony_dashboard: { side_a: {}, side_b: {}, disputes: [], phase2_judge_violations: { x: [violation] } }, panel_judgments: [seat] }, { db: { readVersesByRefs: async () => [] }, llm: { call: async () => ({ text: reply(x), ms: 1 }) } } as Any) as Any).panel_judgments[0].verdict_ledger;
    const last = { rows_answered: [{ rows: ROWS.slice(2), answer: 'It names kinds of flesh.' }] };
    for (const [name, x] of Object.entries({ 'the rows alone': last, 'with an empty layer beside them': { ...last, layers: { l1: '' } } })) {
      const got = (await after(x)).answer_checks[0].layers;
      assert.deepEqual([got.miss_ground.case, got.miss_ground.rows, got.l1, got.l4], ['NOT TAKEN UP', ROWS, LAYERS.l1, LAYERS.l4], name);
      assert.equal(derive(await after(x)).chal_breakdown.total, 1, name);
    }
  } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});

test('MGC-41 a row given twice to the Central Enforcer stands once, and a "MISSES" of the statement round keeps its ground', () =>
  withEnv(ON, () => {
    const raw = { id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, ...GOOD };
    const back: Any = mergeCentralEnforcerUndecidedReturn([raw], { items: [{ id: 'V1', grade: 'MISSES', layers: LAYERS, rows_answered: GOOD.rows_answered }] }, ['V1']).items[0];
    assert.deepEqual([back.rows_answered, back.miss_ground.case], [GOOD.rows_answered, 'NOT TAKEN UP']);
    const was = sheet({ grade: 'MEETS', quoted_answer: 'the statute is God\'s enactment of his own order' });
    const said = JSON.stringify({ statements: [{ id: 'V1', grade: 'MISSES', quoted_answer: 'the statute is God\'s enactment of his own order', layers: LAYERS, ...GOOD }] });
    const round = applyTempLayerStatementReply({ seat: 'x', ledger: was, targets: [{ id: 'V1', kind: 'answer_check', side: 'CHALLENGER', link_label: 'C1', verse: 'Leviticus 19:19', first_grade: 'MEETS' }], targetVerses: ['Leviticus 19:19'], rawReply: said, rounds: ROUNDS, checklist: CHECKLIST } as Any) as Any;
    assert.deepEqual([round.report.entries[0].change_rejected_reason ?? null, round.ledger.answer_checks[0].grade, round.ledger.answer_checks[0].layers.miss_ground?.rows], [null, 'MISSES', ROWS]);
  }));

test('MGC-42 a judge that holds or keeps its "MISSES" and brings the ground with that reply has it on its sheet (Wall 21004 C)', () =>
  withEnv(ON, () => {
    const word = 'the answer leaves the keepers unmet', ref: Any = { items: [{ id: 'V1', kind: 'answer_check', grade: 'MEETS', layers: LAYERS, reason: 'r' }] };
    const kept = (own: Any, x: Any): Any => applyJudgeOversightAnswers(own, [{ seat: 'x', item_id: 'V1', kind: 'answer_check', current_grade: own.answer_checks[0].grade, verdict: 'VETO', reason: 'r', layers: LAYERS }] as Any, parseJudgeOversightAnswersJson(JSON.stringify({ oversight_answers: [{ item_id: 'V1', answer: 'KEPT', words: word, layers: LAYERS, ...x }] }), CHECKLIST)!).ledger;
    const held = (own: Any, x: Any, items = ref): Any => applyReconsiderationAndOversight(own, 'x', items, [{ item_id: 'V1', action: 'HOLD', layers: withMissGround<Any>(LAYERS, x, { side: 'CHALLENGER' }), ...(x.rows_answered ? { rows_answered: x.rows_answered } : {}), reason: word }] as Any, []).ledger;
    const whole = (own: Any, x: Any): Any => {
      const again = { ...own, answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Leviticus 19:19', grade: 'MISSES', layers: LAYERS, statement: word, ...x }] };
      const replies = extractWholeLedgerReconFallback(again, [{ item_id: 'V1', kind: 'answer_check', judge_grade: own.answer_checks[0].grade, enforcer_grade: 'MEETS', ref: ref.items[0] }], CHECKLIST);
      return applyReconsiderationAndOversight(own, 'x', ref, replies, []).ledger;
    };
    const roads: Record<string, (own: Any, x: Any) => Any> = {
      'HOLD at Reconsideration': held, 'HOLD at the review of 0 against 0': (o, x) => held(o, x, { items: [] } as Any), 'the whole sheet at Reconsideration': whole,
      'KEPT at Final Oversight': kept, 'KEPT with its grade': (o, x) => kept(o, { grade: 'MISSES', ...x }),
    };
    const OTHER = { ...LAYERS, l4: 'Another sentence of the judge.' };
    for (const [name, road] of Object.entries(roads)) {
      const none = sheet({ layers: OTHER }), after = road(none, GOOD), a = after.answer_checks[0];
      assert.deepEqual([derive(none).chal_breakdown.total, derive(after).chal_breakdown.total, a.layers.miss_ground?.rows, a.layers.l4], [0, 1, ROWS, OTHER.l4], name);
      assert.deepEqual(road(none, {}).answer_checks, none.answer_checks, `${name}: no ground given, nothing touched`);
      const part = sheet({ ...GOOD, rows_answered: [{ rows: ROWS.slice(0, 2), answer: 'x' }] });
      if (name !== 'the whole sheet at Reconsideration') assert.deepEqual(road(part, { rows_answered: [{ rows: ROWS.slice(2), answer: 'y' }] }).answer_checks[0].layers.miss_ground.rows, ROWS, `${name}: rows alone`);
    }
    const meets = sheet({ grade: 'MEETS' });
    assert.equal(kept(meets, GOOD).answer_checks[0].layers?.miss_ground, undefined);
    assert.equal(held(meets, GOOD).answer_checks[0].layers?.miss_ground, undefined);
  }));

test('MGC-43 another grade named beside a "MISSES" that its judge keeps drops no ground, and the whole sheet may give the rows alone (Wall 21009 C)', async () => {
  const word = 'the answer leaves the keepers unmet', OTHER = { ...LAYERS, l4: 'Another sentence of the judge.' };
  const none = (): Any => withEnv(ON, () => sheet({ layers: OTHER })), rowsOf = (l: Any): Any => l.answer_checks[0].layers.miss_ground?.rows;
  withEnv(ON, () => {
    assert.deepEqual(rowsOf(sheet({ ...GOOD, new_grade: 'MEETS' })), ROWS, 'on the sheet');
    const answers = parseJudgeOversightAnswersJson(JSON.stringify({ oversight_answers: [{ item_id: 'V1', answer: 'KEPT', grade: 'MEETS', words: word, layers: LAYERS, ...GOOD }] }), CHECKLIST)!;
    assert.deepEqual(rowsOf(applyJudgeOversightAnswers(none(), [{ seat: 'x', item_id: 'V1', kind: 'answer_check', current_grade: 'MISSES', verdict: 'VETO', reason: 'r', layers: LAYERS }] as Any, answers).ledger), ROWS, 'KEPT');
    const part = sheet({ ...GOOD, rows_answered: [{ rows: ROWS.slice(0, 2), answer: 'x' }] });
    const asked = (own: Any, first: Any, then: Any): Any => {
      const read = (x: Any): string => JSON.stringify({ oversight_answers: [{ item_id: 'V1', answer: 'KEPT', ...x }] });
      const back = oversightAnswersOfReturn(read(then), parseJudgeOversightAnswersJson(read(first), CHECKLIST)!, CHECKLIST);
      return rowsOf(applyJudgeOversightAnswers(own, [{ seat: 'x', item_id: 'V1', kind: 'answer_check', current_grade: 'MISSES', verdict: 'VETO', reason: 'r', layers: LAYERS }] as Any, back).ledger);
    };
    for (const [g1, g2] of [['MISSES', 'MEETS'], ['MEETS', 'MISSES'], ['MEETS', undefined], [undefined, undefined]]) {
      assert.deepEqual(asked(none(), { grade: g1, layers: LAYERS, ...GOOD }, { grade: g2, words: word }), ROWS, `KEPT, asked again for its words: ${g1}, ${g2}`);
      assert.deepEqual(asked(part, { grade: g1, layers: LAYERS, rows_answered: [{ rows: ROWS.slice(2), answer: 'y' }] }, { grade: g2, words: word, layers: LAYERS, rows_answered: [{ rows: ROWS.slice(0, 1), answer: 'z' }] }), ROWS, `KEPT, the rows of both replies: ${g1}, ${g2}`);
    }
    const again = (on: Record<string, string>): Any => withEnv(on, () => extractWholeLedgerReconFallback({ ...part, answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Leviticus 19:19', grade: 'MISSES', layers: LAYERS, statement: word, rows_answered: [{ rows: ROWS.slice(2), answer: 'y' }] }] }, [], CHECKLIST, part));
    assert.deepEqual(rowsOf(applyReconsiderationAndOversight(part, 'x', { items: [] } as Any, again({}), []).ledger), ROWS, 'the whole sheet, rows alone');
    assert.deepEqual(again({ MISS_GROUND_CHALLENGER_ENABLED: '' }), [], 'with the check off the whole sheet holds nothing');
  });
  const old = Object.fromEntries(Object.keys(ON).map(k => [k, process.env[k]]));
  Object.assign(process.env, ON);
  try {
    const cp: Any = { ...createInitialCheckpoint({ topic: 't' } as Any), rounds: ROUNDS, canonical_checklist: CHECKLIST, seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel' }], alternates: [], enforcer: { seat: 'glm', fam: 'zai', api_model: 'm', role: 'enforcer' } } };
    const run = async (refGrade: string, ...replies: Any[]): Promise<Any> => {
      let i = 0;
      const own = none(), ref: Any = { items: [...own.links.map((l: Any) => ({ id: l.id, kind: 'link', grade: l.status, layers: LAYERS, reason: 'r' })), ...own.answer_checks.map((a: Any) => ({ id: a.id, kind: 'answer_check', grade: a.id === 'V1' ? refGrade : a.grade, layers: LAYERS, reason: 'r' }))] };
      cp.central_enforcer_ref = ref;
      const out = await runWaveBjReconPhaseForOutcomes(cp, [{ seat: 'sol', pool_seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '{}', derived_outcome: { ...derive(own), dual_self_supported_alarm: true }, verdict_ledger: own, conversation_messages: [{ role: 'user', content: 'x' }], audit_marks: [] } as Any],
        { llm: { call: async () => ({ text: JSON.stringify({ replies: [replies[Math.min(i++, replies.length - 1)]] }), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 }) }, db: { lookupKjvVerses: async () => ({}) } } as Any);
      return [i, rowsOf(applyReconsiderationAndOversight(own, 'sol', ref, out.repliesBySeat.sol, []).ledger)];
    };
    const hold = { item_id: 'V1', action: 'HOLD', new_grade: 'MEETS', layers: LAYERS, reason: word, ...GOOD };
    for (const [name, refGrade] of [['Reconsideration', 'MEETS'], ['the review of 0 against 0', 'MISSES']]) {
      assert.deepEqual((await run(refGrade, hold))[1], ROWS, name);
      const { reason: _, ...bare } = hold;
      for (const given of [{ action: 'HOLD', new_grade: 'MISSES' }, { action: 'HOLD', new_grade: 'MEETS' }, { action: 'HOLD' }, { new_grade: 'MISSES' }, { grade: 'MISSES' }, {}])
        assert.deepEqual(await run(refGrade, bare, { item_id: 'V1', ...given, reason: word }), [2, ROWS], `${name}, asked again for its sentence: ${JSON.stringify(given)}`);
      const [, taken] = await run(refGrade, bare, { item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', reason: word, quoted_answer: 'the statute is God\'s enactment of his own order' });
      assert.equal(taken, undefined, `${name}: with the other grade no ground goes with it`);
    }
  } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});

test('MGC-44 the ground is read by the grade its entry ends on: a grade named beside it drops none, wherever a reply is read (Wall 21014)', async () => {
  const word = 'the answer leaves the keepers unmet', OTHER = { ...LAYERS, l4: 'Another sentence of the judge.' }, beside = { grade: 'MEETS', new_grade: 'MEETS', side: 'DEFENDER' };
  const finding = (current_grade: string): Any => ({ seat: 'x', item_id: 'V1', kind: 'answer_check', current_grade, verdict: 'VETO', reason: 'r', layers: LAYERS });
  const caseOf = (x: Any): Any => x?.miss_ground?.case, HAS = GOOD.miss_ground.case;
  withEnv(ON, () => {
    assert.equal(caseOf(withMissGround<Any>(LAYERS, { ...GOOD, ...beside }, { side: 'CHALLENGER', grade: 'MISSES' })), HAS);
    assert.equal(caseOf(withMissGround<Any>(LAYERS, { ...GOOD, grade: 'MISSES' }, { side: 'CHALLENGER', grade: 'MEETS' })), undefined);
    const read = (x: Any): string => JSON.stringify({ oversight_answers: [{ item_id: 'V1', ...x }] });
    // The judge comes to a "MISSES" at Final Oversight.
    const own = sheet({ grade: 'MEETS' }), after = applyJudgeOversightAnswers(own, [finding('MEETS')], parseJudgeOversightAnswersJson(read({ answer: 'CORRECTED', words: word, layers: LAYERS, ...GOOD, grade: 'MISSES', new_grade: 'MEETS' }), CHECKLIST)!).ledger;
    assert.deepEqual([derive(own).chal_breakdown.total, derive(after).chal_breakdown.total, derive(after).ground_not_shown], [0, 1, undefined], 'CORRECTED');
    // It keeps its "MISSES" there and is asked again; each reply names a grade of its own.
    const none = sheet({ layers: OTHER });
    for (const [g1, g2] of [['MEETS', 'MISSES'], ['MISSES', 'MEETS'], ['MEETS', 'UNANSWERED'], ['UNANSWERED', 'MEETS']])
      for (const [first, then] of [[{ layers: LAYERS }, { words: word, ...GOOD }], [{ ...GOOD }, { words: word, layers: LAYERS }], [{ words: word, ...GOOD }, { layers: LAYERS }]]) {
        const back = oversightAnswersOfReturn(read({ answer: 'KEPT', grade: g2, ...then }), parseJudgeOversightAnswersJson(read({ answer: 'KEPT', grade: g1, ...first }), CHECKLIST)!, CHECKLIST);
        const out = applyJudgeOversightAnswers(none, [finding('MISSES')], back);
        assert.deepEqual([out.kept_ids, out.form_invalid_items, caseOf(out.ledger.answer_checks[0].layers)], [['V1'], [], HAS], `KEPT: ${g1}, ${g2}, ${Object.keys(first)}`);
      }
    // The layers it is asked for once more.
    const bare = { ...none, answer_checks: none.answer_checks.map((a: Any) => (a.id === 'V1' ? { ...a, layers: undefined } : a)) };
    const filled = (x: Any, on = bare): Any => applyJudgeLayersSendBackReply({ seat: 'x', ledger: on, missingItems: [{ id: 'V1', kind: 'answer_check', grade: 'MISSES', reason: 'r' }] as Any, rawReply: JSON.stringify({ items: [{ id: 'V1', layers: LAYERS, statement: word, ...x }] }), checklist: CHECKLIST }).ledger.answer_checks[0].layers;
    for (const x of [GOOD, { ...GOOD, ...beside }]) assert.equal(caseOf(filled(x)), HAS, 'the layers asked for');
    assert.equal(caseOf(filled({ ...GOOD, grade: 'MISSES' }, { ...bare, answer_checks: bare.answer_checks.map((a: Any) => ({ ...a, grade: 'MEETS' })) })), undefined, 'the sheet says MEETS');
  });
  // The Central Enforcer.
  const old = Object.fromEntries(Object.keys(ON).map(k => [k, process.env[k]]));
  Object.assign(process.env, ON);
  try {
    const seat = (name: string, model: string): Any => ({ seat: name, fam: 'openai', api_model: model, family: 'openai', active: true, can_judge: true });
    const cp: Any = createInitialCheckpoint({ topic: 't', challenger: { engine: 'claude', profile: 'plain' }, defender: { engine: 'opus', profile: 'plain' }, run_token: 'T44' } as Any), own = none();
    Object.assign(cp, { seats: { ...cp.seats, enforcer: seat('sol62', 'openai/gpt-6.2-sol'), judges: [seat('sol', 'openai/gpt-6.1-sol')], alternates: [] }, model_catalog: [], rounds: ROUNDS, canonical_checklist: CHECKLIST,
      panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: own }] });
    const items = own.answer_checks.map((a: Any) => ({ id: a.id, kind: 'answer_check', layers: LAYERS, statement: word, reason: word, ...(a.id === 'V1' ? { ...GOOD, ...beside, grade: 'MISSES' } : { grade: a.grade }) }));
    const done = await stageEnforcers(cp, { llm: { call: async () => ({ text: JSON.stringify({ items }), finish_reason: 'stop' }) }, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as Any);
    assert.equal(caseOf(done.central_enforcer_ref?.items.find((x: Any) => x.id === 'V1')?.layers), HAS, 'the Central Enforcer');
  } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  function none(): Any { return withEnv(ON, () => sheet({ layers: OTHER })); }
});
