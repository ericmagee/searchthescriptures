/**
 * THE DEFENDER'S OWN CHECK ON A "MISSES" (Wall 20939): it fails its link only where its ground is shown. A ground not shown is asked
 * for once and then stands, marked, and fails no link. Nothing of it reaches the Challenger.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFENDER_MISS_GROUND_WORDS, defenderMissGroundLacks, defenderMissGroundOn, defenderMissesWithoutGround } from '../core/miss_ground_defender.ts';
import { missGroundOf, withMissGround } from '../core/miss_ground_field.ts';
import { deriveSeatOutcome, parseJudgeLedgerJson, renderLedgerMarkdown } from '../core/verdict_ledger.ts';
import { missGroundCounts, missGroundMark } from '../core/miss_ground_page.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';
import { missGroundReturns } from '../core/miss_ground_returns.ts';
import { buildCentralEnforcerUndecidedReturnPrompt, findUndecidedPressesEnforcerReturns } from '../core/undecided_presses.ts';

type Any = any;
const ON = { MISS_GROUND_DEFENDER_ENABLED: 'true', MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' };
function withEnv<T>(env: Record<string, string>, f: () => T): T {
  const old = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  Object.assign(process.env, env);
  try { return f(); } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}

const ROUNDS: Any = {
  CR1: '## DECLARED CHAIN\nD1: The seed is of the loins of David (Acts 2:30).\n',
  DR2: 'LINK 1: Leviticus 19:19 "thou shalt not let thy cattle gender with a diverse kind" -- MEANS: the statute names cattle, field and garment, given to those who keep it.\n',
  CR2: [
    '## ANSWER: Leviticus 19:19',
    'MEANS [DR2]: "the statute names cattle, field and garment, given to those who keep it"',
    '[L1] Leviticus 19:19 "Ye shall keep my statutes."',
    '[L3] Genesis 1:11 "whose seed is in itself, upon the earth"; Genesis 1:24 "after his kind".',
    '[L4] That it names cattle, field and garment is so; the statute is God\'s enactment of his own order.',
    '', '## ANSWER: Acts 2:30', '[L1] Acts 2:30 "of the fruit of his loins".',
  ].join('\n'),
  CR3: '## ANSWER: Leviticus 19:19\n[L3] 1 Corinthians 15:39 "All flesh is not the same flesh".\nI withdraw the line that the statute binds the begetting.\n',
  CR4: '',
};
const PRESS = { id: 'V1', verse: 'Leviticus 19:19', means: 'the statute names cattle, field and garment, given to those who keep it' };
const ROWS = ['Genesis 1:11', 'Genesis 1:24', '1 Corinthians 15:39'];
const LINK = 'The seed is of the loins of David';
const lacks = (g: Any): string[] => defenderMissGroundLacks(g && { link_words: LINK, ...g }, PRESS, ROUNDS);

test('MGD-1 a miss without a ground, or with a fourth one, shows none', () => {
  for (const g of [undefined, { case: '' }, { case: 'WEAK', rows: ROWS }]) assert.match(lacks(g).join(), /names none of its three grounds/);
});

test('MGD-2 words that no answer takes up are a ground; words that stand in no press are none', () => {
  assert.deepEqual(lacks({ case: 'NOT TAKEN UP', press_words: 'given to those who keep it', rows: ROWS }), []);
  assert.match(lacks({ case: 'NOT TAKEN UP', press_words: 'given to the angels', rows: ROWS }).join(), /do not stand where the press says/);
  assert.match(lacks({ case: 'NOT TAKEN UP', press_words: '', rows: ROWS }).join(), /do not stand where the press says/);
});

test('MGD-3 words that an answer does hold are shown to the judge with the round and the sentence, and kept only with it', () => {
  const g = { case: 'NOT TAKEN UP', press_words: 'cattle, field and garment', rows: ROWS };
  assert.match(lacks(g).join(), /in ROUND 2: "\[L4\] That it names cattle, field and garment is so; the statute is God's enactment of his own order\."/);
  assert.deepEqual(lacks({ ...g, answer_words: 'That it names cattle, field and garment is so' }), []);
});

test('MGD-4 a withdrawal and an answer without its layers are quoted from the Defender\'s own rounds', () => {
  const w = { case: 'WITHDRAWN', answer_words: "the statute is God's enactment of his own order", withdrawal: 'I withdraw the line that the statute binds the begetting', rows: ROWS };
  assert.deepEqual(lacks(w), []);
  assert.match(lacks({ ...w, withdrawal: 'I withdraw the whole link' }).join(), /`withdrawal` do not stand/);
  assert.match(lacks({ ...w, answer_words: 'the statute names cattle and nothing more' }).join(), /`answer_words` do not stand/);
  const f = { case: 'NOT FOOTED', answer_words: "the statute is God's enactment of his own order", rows: ROWS };
  assert.match(lacks(f).join(), /`not_shown` names no layer/);
  assert.deepEqual(lacks({ ...f, not_shown: 'the link from [L3] to [L4]' }), []);
});

test('MGD-5 every verse laid in the answers to that verse is named', () => {
  const g = { case: 'NOT TAKEN UP', press_words: 'given to those who keep it' };
  assert.match(lacks({ ...g, rows: ['Genesis 1:11'] }).join(), /does not name these verses.*Genesis 1:24, 1 Corinthians 15:39/);
  assert.match(lacks(g).join(), /Genesis 1:11/);
  assert.equal(/Acts 2:30/.test(lacks(g).join()), false);
});

const LAYERS = { l1: 'Leviticus 19:19 "Ye shall keep my statutes."', l2: 'x', l3: 'y', links: { l1: 'a', l2: 'b', l3: 'c' }, l4: 'z' };
const CHECKLIST: Any = {
  defender_links: [1, 2].map(n => ({ id: `D${n}`, side: 'DEFENDER', num: n, claim: 'x', is_keystone: n === 2 })),
  challenger_links: [1, 2].map(n => ({ id: `C${n}`, side: 'CHALLENGER', num: n, claim: 'x', is_keystone: n === 2 })),
  pressed_verses: [
    { ...PRESS, side: 'DEFENDER', target_link: 'D1' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Hebrews 7:14', means: 'it is evident', target_link: 'C1' },
  ],
  collisions: [],
};
const GOOD = { miss_ground: { link_words: LINK, case: 'NOT TAKEN UP', press_words: 'given to those who keep it' }, rows_answered: [{ rows: ROWS, answer: 'They name kinds, and none speaks of the keepers.' }] };
const sheet = (v1: Any, v2: Any = {}): Any =>
  parseJudgeLedgerJson(JSON.stringify({
    links: ['D1', 'D2', 'C1', 'C2'].map(id => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status: 'STANDS', layers: LAYERS })),
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Leviticus 19:19', grade: 'MISSES', layers: LAYERS, ...v1 }, { id: 'V2', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MISSES', layers: LAYERS, ...v2 }],
    collisions: [],
  }), CHECKLIST);
const presses = (side: string): Any[] => CHECKLIST.pressed_verses.filter((p: Any) => p.side === side).map((p: Any) => ({ id: p.id, side, verse: p.verse, link: p.target_link, means: p.means }));
const derive = (s: Any, on = true): Any => deriveSeatOutcome(s, { defender_presses_on_links: presses('DEFENDER'), challenger_presses_on_links: presses('CHALLENGER'), ...(on ? { defender_miss_ground_rounds: ROUNDS } : {}) });

test('MGD-6 a shown ground fails its link; one that is not shown fails none and is marked on the sheet', () =>
  withEnv(ON, () => {
    const good = derive(sheet(GOOD));
    assert.deepEqual([good.def_breakdown.total, good.ground_not_shown], [1, undefined]);
    const s = sheet({});
    const bare = derive(s);
    assert.deepEqual([bare.def_breakdown.total, bare.ground_not_shown.map((g: Any) => g.id)], [0, ['V1']]);
    assert.match(renderLedgerMarkdown('x', s, bare), /V1 \(DEFENDER Leviticus 19:19\): MISSES \[GROUND NOT SHOWN: it fails no link\]/);
    assert.equal(derive(s, false).def_breakdown.total, 1);
  }));

test('MGD-7 the Challenger\'s own misses are neither asked for nor held back by it', () =>
  withEnv(ON, () => {
    const d = derive(sheet({}));
    assert.equal(d.chal_breakdown.total, 1);
    const back = missGroundReturns(sheet({}).answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b);
    assert.deepEqual(back.map(b => b.id), ['V1']);
    assert.match(back[0].line, /^ANSWER CHECK V1, Leviticus 19:19, on a Defender link, .*This return asks for no particular grade\.$/);
    assert.deepEqual(missGroundReturns(sheet(GOOD).answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b), []);
  }));

test('MGD-8 an "UNANSWERED" needs no ground and fails its link', () =>
  withEnv(ON, () => {
    const s = sheet({ grade: 'UNANSWERED' });
    assert.deepEqual([derive(s).def_breakdown.total, missGroundReturns(s.answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b)], [1, []]);
  }));

test('MGD-9 the Central Enforcer is asked in the same words, for that check alone', () =>
  withEnv(ON, () => {
    const items = [{ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'x' }, { id: 'V2', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'x' }];
    const back = findUndecidedPressesEnforcerReturns(items, CHECKLIST, false, ROUNDS);
    assert.deepEqual(back.map(b => b.id), ['V1']);
    const page = buildCentralEnforcerUndecidedReturnPrompt(back, false);
    assert.match(page, /"kind":"answer_check","grade":"MEETS\|MISSES\|UNANSWERED","miss_ground"/);
    assert.equal(/collision/.test(page), false);
    assert.deepEqual(findUndecidedPressesEnforcerReturns([{ ...items[0], ...GOOD }], CHECKLIST, false, ROUNDS), []);
  }));

test('MGD-10 with the switch off, or without the ruling it belongs to, nothing is kept, asked or marked', () => {
  assert.equal(defenderMissGroundOn({ MISS_GROUND_DEFENDER_ENABLED: 'true' }), false);
  const off = { ...ON, MISS_GROUND_DEFENDER_ENABLED: '' , MISS_GROUND_CHALLENGER_ENABLED: '' };
  withEnv(off, () => {
    assert.equal(withMissGround(LAYERS, GOOD), LAYERS);
    assert.equal('miss_ground' in sheet(GOOD).answer_checks[0].layers, false);
    assert.deepEqual(missGroundReturns(sheet({}).answer_checks, CHECKLIST, ROUNDS, (a, b) => a === b), []);
  });
  assert.deepEqual(missGroundOf(GOOD)?.rows, ROWS);
});

test('MGD-20 a press that speaks to no words of its link fails nothing there, and is not asked again', () => {
  const presses: Any[] = [{ ...PRESS, side: 'DEFENDER', link: 'D1' }];
  const check = (g: Any): Any => defenderMissesWithoutGround([{ id: 'V1', side: 'DEFENDER', verse: PRESS.verse, grade: 'MISSES', layers: { miss_ground: g } }], presses, ROUNDS, (a, b) => a === b);
  assert.deepEqual(check({ link_words: 'NONE' }), [{ id: 'V1', verse: PRESS.verse, side: 'DEFENDER', lacks: [], not_on_link: true }]);
  assert.match(lacks({ link_words: 'the seed is of the angels', case: 'NOT TAKEN UP', press_words: 'given to those who keep it', rows: ROWS }).join(), /`link_words` \("the seed is of the angels"\) do not stand in the rounds of the Defender/);
  assert.match(missGroundMark('V1', check({ link_words: 'NONE' })), /NOT ON THIS LINK/);
  assert.match(missGroundMark('V1', check({ link_words: LINK })), /GROUND NOT SHOWN/);
  assert.match(missGroundCounts(check({ link_words: 'NONE' }))[0], /DEFENDER ground not shown 0, not on this link 1/);
});

test('MGD-21 the words stand on each page that grades, once, and speak of no Challenger link; off, every page is as before', () => {
  const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
  const text = (m: Any[]): string => m.map(x => x.content).join('\n');
  const pages = (): string[] => [text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], []))];
  const times = (t: string, x: string): number => t.split(x).length - 1;
  const off = withEnv({ ...ON, MISS_GROUND_DEFENDER_ENABLED: '' }, pages), on = withEnv(ON, pages);
  on.forEach((p, i) => {
    assert.equal(times(p, DEFENDER_MISS_GROUND_WORDS), 1);
    assert.equal(times(p, 'holds also: `"miss_ground"'), i === 2 ? 0 : 1);
    assert.doesNotMatch(p, /ON A CHALLENGER LINK, given/);
    const before = off[i].split('\n'), added = p.split('\n').filter(x => !before.includes(x));
    assert.equal(added.length, i === 2 ? 1 : 2);
    assert.equal(p.split('\n').filter(x => before.includes(x)).join('\n'), off[i]);
  });
  assert.doesNotMatch(DEFENDER_MISS_GROUND_WORDS, /Challenger link|sentence of the Challenger|answer of the Challenger/);
  assert.ok(CHAPTER2_LAYER4_RULE_VERBATIM.includes('A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference.'));
});
