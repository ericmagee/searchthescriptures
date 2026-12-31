/** Where a pressed link STANDS (words: Walls 22101, 22102). Each seat has its own words and its own setting; no code sets a grade. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakShownLines } from '../core/break_shown_page.ts';
import { missGroundLines } from '../core/miss_ground_page.ts';
import { pressReasonLeft, pressReasonReturns } from '../core/press_reason.ts';
import { holdsWordsOfSide } from '../core/stands_shown.ts';
import * as C from '../core/stands_shown_challenger.ts';
import * as D from '../core/stands_shown_defender.ts';
import { getEffectiveIntakePosturePart2 } from '../core/undecided_presses.ts';
import { filterWaveBjReconDiffs } from '../orchestrator/stages_panel.ts';
import { buildVerdictLedgerJudgeMessages, getWaveBjL4FootingAndExclusionRule } from '../prompts/panel_prompts.ts';

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const NAMES = ['MISS_GROUND', 'MISSED_PRESS_WORDS', 'PRESS_REASON', 'BREAK_BY_MEANING', 'BROKEN_LINK_WORDS', 'GRANT_FOOTING'];
const seats = (d: boolean, c: boolean): void => void Object.assign(process.env, {
  DECISION_STATEMENTS_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', KEYSTONE_STATEMENT_ENABLED: 'true', ANSWER_CHECK_CONDITION_ENABLED: 'true',
  MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true', MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  ...Object.fromEntries(NAMES.flatMap(n => SIDES.map(s => [`${n}_${s}_ENABLED`, 'true']))),
  STANDS_SHOWN_DEFENDER_ENABLED: d ? 'true' : '', STANDS_SHOWN_CHALLENGER_ENABLED: c ? 'true' : '',
});
const only = (s: Side): void => seats(s === 'DEFENDER', s === 'CHALLENGER');
const other = (s: Side): Side => (s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');
const WORDS = {
  DEFENDER: { words: D.DEFENDER_STANDS_SHOWN_WORDS, oversight: D.DEFENDER_STANDS_SHOWN_OVERSIGHT, lines: D.DEFENDER_STANDS_SHOWN_LINES, none: D.DEFENDER_STANDS_WITHOUT_WORDS },
  CHALLENGER: { words: C.CHALLENGER_STANDS_SHOWN_WORDS, oversight: C.CHALLENGER_STANDS_SHOWN_OVERSIGHT, lines: C.CHALLENGER_STANDS_SHOWN_LINES, none: C.CHALLENGER_STANDS_WITHOUT_WORDS },
} as const;
const count = (text: string, part: string): number => text.split(part).length - 1;
const judgePage = (): string => buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, { links: [], pressed_verses: [], collisions: [] } as Any).map((m: Any) => m.content).join('\n');
const swapSides = (t: string): string =>
  t.replace(/Defender|Challenger/g, w => (w === 'Defender' ? 'Challenger' : 'Defender')).replace(/DEFENDER|CHALLENGER/g, w => (w === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER'));

test('SS-1 the words of the two seats differ in the names of the seats alone', () => {
  assert.equal(swapSides(WORDS.DEFENDER.words), WORDS.CHALLENGER.words);
  assert.equal(swapSides(WORDS.DEFENDER.oversight), WORDS.CHALLENGER.oversight);
  assert.equal(swapSides(JSON.stringify(WORDS.DEFENDER.lines)), JSON.stringify(WORDS.CHALLENGER.lines));
});

test('SS-2 the rule stands once on the page of its own seat, after its ground; the older lines of that seat are gone and the other seat keeps its own', () => {
  seats(false, false);
  const off = { grade: missGroundLines('', true).join('\n'), oversight: missGroundLines('', false).join('\n'), judge: breakShownLines('', 'judge').join('\n'), page: judgePage() };
  assert.doesNotMatch(Object.values(off).join('\n'), /WHERE A PRESSED/);
  for (const side of SIDES) {
    only(side);
    const w = WORDS[side];
    const grade = missGroundLines('', true).join('\n');
    const oversight = missGroundLines('', false).join('\n');
    assert.equal(count(grade, w.words), 1);
    assert.equal(count(grade, w.oversight), 0);
    assert.equal(count(oversight, `${w.words}\n${w.oversight}`), 1);
    for (const text of [grade, oversight]) assert.doesNotMatch(text, new RegExp(`WHERE A PRESSED ${other(side)} LINK`));
    const page = judgePage();
    for (const [from, to] of [...w.lines.ground, ...w.lines.reason, ...w.lines.break]) {
      assert.equal(count(off.page, from) >= 1, true, from);
      assert.equal(count(page, to), 1, to);
      assert.equal(count(page, from), count(off.page, from) - 1, from);
    }
    // One seat alone changes no line that names no seat.
    assert.match(getWaveBjL4FootingAndExclusionRule(), /The ground is that fit, shown in the layers;/);
    assert.equal(count(breakShownLines('', 'oversight').join('\n'), 'showed how the step pressed agrees'), 0);
  }
});

test('SS-3 Commitment 7 and the rule on collisions ask for the showing only with both seats on, and no older measure is left beside it', () => {
  const OLDER = [/that agrees with the meaning of every verse pressed there STANDS/, /The ground is that fit/, /has shown no fault in the link/, /Another reading that leaves the link agreeing/, /[Ww]here the inference of the link stands/, /Where the inference so stands/];
  seats(false, false);
  const before = [getWaveBjL4FootingAndExclusionRule(), getEffectiveIntakePosturePart2()];
  for (const side of SIDES) {
    only(side);
    assert.deepEqual([getWaveBjL4FootingAndExclusionRule(), getEffectiveIntakePosturePart2()], before);
  }
  seats(true, true);
  const [rule, signed] = [getWaveBjL4FootingAndExclusionRule(), getEffectiveIntakePosturePart2()];
  assert.match(rule, /Where the side that holds the link showed how it agrees with the meaning of the pressed verses, read together, the link "STANDS" at that point/);
  assert.match(signed, /a link STANDS there where the side that holds it showed how it agrees with the meaning of every verse pressed there/);
  const page = judgePage();
  for (const text of [rule, signed, page]) for (const old of OLDER) assert.doesNotMatch(text, old);
  for (const side of SIDES) assert.equal(count(page, WORDS[side].words), 1);
});

const KEPT = 'So I infer that the child that is named here came by the house of the father.';
const rounds: Record<string, string> = {
  CR1: '### DECLARED CHAIN\n1. The child is of the house of David by his father.', DR1: '### DECLARED CHAIN\n1. The child is of the house of David by his mother.',
  CR2: '', DR2: '', CR3: `ANSWER: Romans 1:3\n[L1] Romans 1:3 "made of the seed of David"\n[L4] ${KEPT}`, DR3: `ANSWER: Romans 1:3\n[L1] Romans 1:3 "made of the seed of David"\n[L4] ${KEPT}`,
};

test('SS-4 a "STANDS" whose reason holds no six words in a row of the side is asked for once, each seat by its own setting', () => {
  const press = (side: Side, reason: string): Any => ({ id: 'P1', grade: 'STANDS', side, reason });
  const bare = 'Romans 1:3 agrees with the link in every way that was pressed.';
  for (const side of SIDES) {
    only(side);
    const r = pressReasonReturns([press(side, bare)], rounds);
    assert.equal(r.length, 1);
    assert.ok(r[0].line.includes(WORDS[side].none) && r[0].line.includes(WORDS[side].lines.reason[0][1]) && r[0].line.endsWith('This return asks for no particular grade.'));
    assert.deepEqual(pressReasonReturns([press(side, `[R3] "${KEPT}"`)], rounds), []);
    assert.deepEqual(pressReasonReturns([press(other(side), bare), { ...press(side, bare), grade: 'UNDERDETERMINED' }], rounds), []);
    assert.deepEqual(pressReasonReturns([press(side, bare)]), []);
    assert.match(pressReasonLeft([{ item_id: 'P1', code: 'STANDS_REASON_RETURN', reason: r[0].line }]), /^; no words of the side given for "STANDS" on: P1$/);
  }
  seats(false, false);
  assert.deepEqual(pressReasonReturns([press('DEFENDER', bare), press('CHALLENGER', bare)], rounds), []);
  assert.ok(!holdsWordsOfSide('the child that is named', rounds, 'DEFENDER'));
});

const layers = (extra: object = {}): Any => ({ l1: 'Romans 1:3 "made of the seed of David"', l2: 'seed is offspring', l3: 'Hebrews 7:14 "sprang out of Juda"', l4: 'the step is not shown', ...extra });
/** The Enforcer alone grades the answer "MISSES" and the press "UNDERDETERMINED"; each judge gave "MEETS" and "STANDS". */
const sent = (side: Side, ground: object, eCollision = 'UNDERDETERMINED'): { ids: string[]; bare: boolean } => {
  const link = side === 'DEFENDER' ? 'D1' : 'C1';
  const cp: Any = { rounds, canonical_checklist: {
    links: [{ id: link, side, claim: 'The child is of the house of David' }],
    pressed_verses: [{ id: 'V1', side, verse: 'Romans 1:3', target_link: link, means: 'the seed of David is told of a man' }],
    collisions: [{ id: 'P1', verse: 'Romans 1:3', side, [side === 'DEFENDER' ? 'def_link' : 'chal_link']: link }],
  } };
  const ledger: Any = {
    links: [{ id: link, side, grade: 'STANDS' }],
    answer_checks: [{ id: 'V1', side, verse: 'Romans 1:3', grade: 'MEETS' }],
    collisions: [{ id: 'P1', verse: 'Romans 1:3', side, [side === 'DEFENDER' ? 'def_link' : 'chal_link']: link, grade: 'STANDS', reason: 'it fits', layers: layers() }],
  };
  const ref: Any = { items: [
    { id: 'V1', kind: 'answer_check', grade: 'MISSES', reason: 'x', layers: layers({ miss_ground: ground }) },
    { id: 'P1', kind: 'collision', grade: eCollision, reason: 'OPEN: (b)', layers: layers() },
  ] };
  const got = filterWaveBjReconDiffs([{ seat: 'judge1', verdict_ledger: ledger } as Any], ref, cp).diffsBySeat.get('judge1')!;
  return { ids: got.map(d => `${d.item_id}=${d.enforcer_grade}`).sort(), bare: got.some((d: Any) => d.ground_kept_back) };
};

test('SS-5 a MISSES of the Enforcer by ground (c) with its ground shown goes before the judge with the press that rests on it; one without it, and a break, do not', () => {
  const shown = (side: Side): object => ({ case: 'NOT FOOTED', link_words: side === 'DEFENDER' ? 'by his father' : 'by his mother', answer_words: KEPT, not_shown: 'the step that he came by the house of the father: [L2] and [L3]', rows: ['Romans 1:3'] });
  for (const side of SIDES) {
    only(side);
    assert.deepEqual(sent(side, shown(side)), { ids: ['P1=UNDERDETERMINED', 'V1=MISSES'], bare: false });
    assert.deepEqual(sent(side, { ...shown(side), not_shown: '' }).ids, []);
    assert.deepEqual(sent(side, { ...shown(side), answer_words: 'words that no round of the side holds' }).ids, []);
    assert.deepEqual(sent(side, { ...shown(side), case: 'WITHDRAWN', withdrawal: KEPT }).ids, []);
    assert.deepEqual(sent(side, shown(side), `${side}_LINK_BROKEN`).ids, ['V1=MISSES']);
    assert.deepEqual(sent(other(side), shown(other(side))).ids, []);
  }
  seats(false, false);
  for (const side of SIDES) assert.deepEqual(sent(side, shown(side)).ids, []);
});
