/** A verse that a side lays only to support another point is no answer to the press on it (Wall 18910 D). Shape: debate of 12-21, Luke 1:27. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { sideAnsweredPressedVerse, validateJudgeLedger } from '../core/verdict_ledger.ts';

const MEANS = '"of the house of David" follows Joseph';
const press = (side: 'DEFENDER' | 'CHALLENGER') =>
  [
    side === 'CHALLENGER' ? "## CHALLENGER'S UNSUPPORTED-L4 PREMISES" : '## UNSUPPORTED-L4 PREMISES',
    'LINK 2: the seed comes by the woman',
    'PRESSED WITH:',
    `Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David" -- MEANS: ${MEANS} -- [L2] aner (G435, a man) | [L3] Luke 2:4 "of the house and lineage of David"`,
  ].join('\n');
const SUPPORT =
  '## LINK 6: SUPPORTED\n[L1] Isaiah 7:14: "Behold, a virgin shall conceive"\n[L3] Luke 1:27: "To a virgin espoused to a man"\n[L4] Footed on Isaiah 7:14 and Luke 1:27: the sign is a virgin.';

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const [own, opp, pressed] = side === 'DEFENDER' ? ['CR', 'DR', 'DR2'] : ['DR', 'CR', 'CR3'];
  const rounds = (more: Record<string, string> = {}) => ({
    [`${own}1`]: '[L3] Luke 1:27 describes her as "a virgin espoused".',
    [`${own}2`]: '## G. THE SIGN OF LUKE 1:27\n[L1] Luke 1:27 "To a virgin"',
    [pressed]: press(side),
    [`${own}3`]: SUPPORT,
    [`${own}4`]: SUPPORT,
    ...more,
  });
  const answered = (more?: Record<string, string>) => sideAnsweredPressedVerse(rounds(more), side, 'Luke 1:27');

  test(`P176-1 ${side}: a verse laid as support, or before the press, is no answer`, () => {
    assert.equal(answered(), false);
    assert.equal(answered({ [`${opp}4`]: 'ANSWER: Luke 1:27 -- the other side\n[L1] Luke 1:27 "x"' }), false, "the other side's block is not read");
    assert.equal(answered({ [`${own}4`]: 'ANSWER: Luke 1:26 --\n[L3] Luke 1:27 "x"' }), false, 'a head on another verse');
  });

  test(`P176-2 ${side}: every form of a real answer is seen`, () => {
    for (const text of [
      'ANSWER: Luke 1:27 -- D2 --', '**ANSWER: Luke 1:27 --**', '### ANSWER: Luke 1:27', '**ANSWER: Luke 1:26 and Luke 1:27 -- (one block)**',
      '## Luke 1:27 and the house', '[L1] Luke 1:27: "To a virgin"', '**[L1]** Luke 1:27: "To a virgin"', `**MEANS [${opp}3] P2: "${MEANS}"**\nI answer.`,
    ]) assert.equal(answered({ [`${own}4`]: text }), true, text);
    assert.equal(answered({ [`${own}2`]: 'ANSWER: Luke 1:27 --\n[L1] Luke 1:27 "x"' }), true, 'an answer to an earlier press on the verse');
  });

  test(`P176-3 ${side}: the sheet check takes a true UNANSWERED and sends back a false one`, () => {
    const layers = { l1: 'Luke 1:27 "To a virgin espoused to a man"', l2: 'aner (G435, a man)', l3: 'Luke 2:4', l4: 'PRESSED UNANSWERED: the side laid no answer.', links: { l1: 'The press rests on this verse.', l2: 'The word names the man of the house.', l3: 'This row says the same of him.' } };
    const id = side === 'DEFENDER' ? 'D2' : 'C2';
    const ledger: any = {
      links: [], answer_checks: [{ id: 'V1', side, verse: 'Luke 1:27', grade: 'UNANSWERED', layers }],
      collisions: [{ id: 'P1', grade: `${side}_LINK_BROKEN`, verse: 'Luke 1:27', def_link: 'D2', chal_link: 'C2', broken_link: id, pressed_verse: 'Luke 1:27', quoted_answer: '', why_not_fit: 'PRESSED UNANSWERED', layers }],
    };
    const codes = (r: any) => validateJudgeLedger(ledger, r).defects.filter(d => d.code === 'FALSE_UNANSWERED' || d.code === 'MISSING_FOUR_PARTS').map(d => `${d.item_id}:${d.code}`);
    assert.deepEqual(codes(rounds()), []);
    assert.deepEqual(codes(rounds({ [`${own}4`]: '**ANSWER: Luke 1:27 --**\n[L1] Luke 1:27 "x"' })), ['V1:FALSE_UNANSWERED', 'P1:MISSING_FOUR_PARTS', 'P1:FALSE_UNANSWERED']);
  });
}
