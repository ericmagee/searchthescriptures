/** When a link is broken: the words of the winning page of 12-18 in place of the line of 12-20 (Walls 21639 to 21643, 21648, 21649). Each seat has its own words and setting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEVER_A_GROUND } from '../core/broken_link.ts';
import { CHALLENGER_BROKEN_LINK_WORDS as C, challengerBrokenLinkOn } from '../core/broken_link_challenger.ts';
import { DEFENDER_BROKEN_LINK_WORDS as D, defenderBrokenLinkOn } from '../core/broken_link_defender.ts';
import { getEffectiveIntakePosturePart2 } from '../core/undecided_presses.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildVerdictLedgerJudgeMessages, getEffectiveWaveBjL4FootingRule } from '../prompts/panel_prompts.ts';

type Any = any;
const BASE = { UNDECIDED_PRESSES_FINAL_ENABLED: 'true', BREAK_BY_MEANING_DEFENDER_ENABLED: 'true', BREAK_BY_MEANING_CHALLENGER_ENABLED: 'true', BREAK_RULE_SIGNED_WORDS_ENABLED: '', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: '', JUDGES_NEW_SIGNED_WORDS_ENABLED: '' };
const set = (d: string, c: string): void => void Object.assign(process.env, BASE, { BROKEN_LINK_WORDS_DEFENDER_ENABLED: d, BROKEN_LINK_WORDS_CHALLENGER_ENABLED: c });
const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
const text = (m: Any[]): string => m.map(z => z.content).join('\n');
const pages = (): string[] => [
  text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], [])), getEffectiveIntakePosturePart2(),
];
const has = (p: string, w: string): number => p.split(w).length - 1;
const ONLY = ' ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated';
const S1 = (g: string): string => `Grade a collision "${g}_LINK_BROKEN" when the link cannot agree with the meaning of the [L1]/[L2]/[L3] witnesses the other side exhibited against it, read together and shown with their layers (Commitment 3), and the broken side shows no fit, whether or not it answered them.`;
/** Each change of a page with both settings on: [now, before]. */
const PAIRS: Array<[string, string]> = [
  [`${S1('DEFENDER')} ${S1('CHALLENGER')} ${NEVER_A_GROUND}. Where the link is not so broken, weigh`, `Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN"${ONLY}. Where they do not, weigh`],
  ['cannot rule whether the link can agree with their meaning', 'cannot rule whether they exclude the link'],
  ['misses the press, and no row laid there has a meaning that the link cannot agree with.', 'misses the press, and no rows exclude the link.'],
  ['it need not show a row whose meaning the link cannot agree with.', 'it need not show that rows exclude the link.'],
  ['no row laid there has a meaning that the link cannot agree with, the press was answered', 'no rows exclude the link, the press was answered'],
  ['The break stands only where the link cannot agree with the meaning of the verses that are left, read together', 'The break stands only where the verses that are left, read together, contradict or exclude the link'],
  ['if a link cannot agree with the meaning of a pressed witness, as the debaters show that meaning with its layers, the link fails; the wording of one verse alone never decides a link', 'mere non-statement without proved textual contradiction or exclusion is not a break'],
  [`${D.veto} ${C.veto}`, 'VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.'],
  ['On a Defender link, "textual exclusion" means what', 'On a Defender link, "contradict or exclude the link" and "textual exclusion" mean what'],
  ['On a Challenger link, "textual exclusion" means what', 'On a Challenger link, "contradict or exclude the link" and "textual exclusion" mean what'],
];
const back = (p: string): string => PAIRS.reduceRight((t, [now, was]) => t.split(now).join(was), p);

test('BL-1 the words are those of the winning page; the two seats differ in the grade word alone', () => {
  assert.equal(D.grade, S1('DEFENDER'));
  assert.equal(C.grade, S1('CHALLENGER'));
  for (const k of ['grade', 'veto'] as const) assert.equal(D[k].replaceAll('DEFENDER', 'CHALLENGER'), C[k]);
  assert.equal(NEVER_A_GROUND, "That a single verse does not state a link or its contrary is never a ground for STANDS or UNDERDETERMINED, for either side. Scripture does not contradict itself: if a link cannot agree with the meaning of a pressed witness, as the debaters show that meaning with its layers, the link fails; the verse stands, and the link is the error. You weigh only the meaning the debaters show and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point");
});

test('BL-2 both on: no reader holds the line of 12-20, and with the changes taken back each page is the page of today', () => {
  set('', '');
  const off = pages();
  set('true', 'true');
  const on = pages();
  for (const i of [0, 1, 2]) {
    for (const w of [D.grade, C.grade, NEVER_A_GROUND, 'Where the link is not so broken, weigh']) assert.equal(has(on[i], w), 1, `page ${i}: ${w.slice(0, 60)}`);
    for (const w of ['contradict or exclude', 'they exclude the link', 'no rows exclude the link', 'mere non-statement', 'Where they do not, weigh']) assert.equal(has(on[i], w), 0, `page ${i}: ${w}`);
  }
  assert.equal(has(on[2], D.veto) + has(on[2], C.veto), 2);
  for (const i of [0, 1]) assert.ok(on[i].includes(PAIRS[5][0]) && on[i].includes(PAIRS[6][0]), `page ${i}`);
  assert.ok(on[3].includes(PAIRS[1][0]) && on[3].includes(PAIRS[2][0]) && on[3] !== off[3] && !on[3].includes('exclude the link'));
  on.forEach((p, i) => assert.equal(back(p), off[i], `page ${i}`));
});

for (const [side, own, other, d, c] of [['DEFENDER', D, 'CHALLENGER', 'true', ''], ['CHALLENGER', C, 'DEFENDER', '', 'true']] as const) {
  test(`BL-3 the ${side} alone: its grade word has the new words, the other seat keeps the line of 12-20, and what names no seat does not move`, () => {
    set('', '');
    const off = pages();
    set(d, c);
    const on = pages();
    const old = `Grade "${other}_LINK_BROKEN"${ONLY}. Where they do not, weigh`;
    for (const i of [0, 1, 2]) {
      for (const w of [own.grade, NEVER_A_GROUND, old]) assert.equal(has(on[i], w), 1, `page ${i}`);
      for (const w of ['they exclude the link', 'no rows exclude the link']) assert.equal(has(on[i], w), has(off[i], w), `page ${i}: ${w}`);
      assert.ok(!on[i].includes(`Grade a collision "${other}_LINK_BROKEN"`));
    }
    assert.equal(has(on[2], own.veto), 1);
    assert.equal(has(on[2], `VETO any "${other}_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.`), 1);
    assert.equal(on[3], off[3]);
    const name = side === 'DEFENDER' ? 'Defender' : 'Challenger';
    assert.ok(on[0].includes(`On a ${name} link, "textual exclusion" means what`) && has(on[0], '"contradict or exclude the link" and "textual exclusion" mean what') === 1);
  });
}

test('BL-4 the words of a seat go only with its text on a break by meaning, and with the words on undecided presses', () => {
  set('true', 'true');
  assert.ok(defenderBrokenLinkOn() && challengerBrokenLinkOn());
  process.env.BREAK_BY_MEANING_DEFENDER_ENABLED = '';
  assert.ok(!defenderBrokenLinkOn() && challengerBrokenLinkOn());
  Object.assign(process.env, BASE, { BREAK_BY_MEANING_CHALLENGER_ENABLED: '' });
  assert.ok(defenderBrokenLinkOn() && !challengerBrokenLinkOn());
  Object.assign(process.env, BASE, { UNDECIDED_PRESSES_FINAL_ENABLED: '' });
  assert.ok(!defenderBrokenLinkOn() && !challengerBrokenLinkOn());
  assert.ok(getEffectiveWaveBjL4FootingRule().includes('contradict or exclude the link'));
  // The signed words on a break never run with them.
  Object.assign(process.env, { BREAK_RULE_SIGNED_WORDS_ENABLED: 'true' });
  assert.ok(getEffectiveWaveBjL4FootingRule().includes('COLLISIONS are graded by Commitment 7'));
});
