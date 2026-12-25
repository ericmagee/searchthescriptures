/**
 * "ITS KEYSTONE STATED LATER" (Wall 18789, limit): a line stands there only if it says the side's own keystone again or
 * keeps it by name. The false lines below are from stored debates; each is tried on both sides.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKeystoneVsGrantsEntries } from '../core/bad_testimony_dashboard.ts';

const YES = 'Yes, Christ had a biological father, Joseph, of whose seed he was made according to the flesh as the seed of David';
const NO = 'No, Christ had no biological father: no man begat him';
const chain = (p: string, claim: string) => `## DECLARED CHAIN\n1. ${p}1: Joseph is of the house of David. [L1] Luke 1:27\n6. ${p}6: ${claim}. [L1] Romans 1:3`;

function later(side: 'DEFENDER' | 'CHALLENGER', claim: string, line: string): string[] {
  const [own, other] = side === 'DEFENDER' ? ['CR', 'DR'] : ['DR', 'CR'];
  const [p, o] = side === 'DEFENDER' ? ['D', 'C'] : ['C', 'D'];
  const rounds = { [`${own}1`]: chain(p, claim), [`${other}1`]: chain(o, claim === YES ? NO : YES), [`${own}4`]: line.replaceAll('OWN', p).replaceAll('OTHER', o) };
  const e = buildKeystoneVsGrantsEntries(rounds).find(x => x.side === side)!;
  assert.match(e.keystone_line, new RegExp(`${p}6: `));
  return e.later_restated_keystone_lines.map(l => l.line);
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P169-1 ${side}: a line that does not say the keystone is not listed as the keystone`, () => {
    for (const [claim, line] of [
      [YES, 'STEP: David\'s seed reaches the child\'s flesh through Mary -- ASSUMES: Mary is of David\'s seed -- ROWS GIVE: Luke 1:27 "a man whose name was Joseph, of the house of David"; Romans 1:3 "made of the seed of David according to the flesh"'],
      [YES, 'The rows are laid whole: Luke 1:27 "a man whose name was Joseph, of the house of David"; Romans 1:3 "made of the seed of David according to the flesh".'],
      [NO, '[L4] The oath is kept: the child is of David\'s seed and is given David\'s throne. The oath concerns David\'s body, and OWN6 leaves it whole.'],
      [YES, 'None of them supplies a stated carrier for the exclusion OTHER6 declares. The keystone\'s kept sentence still reads "Christ had no biological father".'],
      [YES, '[L4] The stated family of David beside Mary is Joseph\'s. The kept keystone cannot agree with these two rows.'],
    ]) assert.deepEqual(later(side, claim, line), [], line);
  });

  test(`P169-2 ${side}: a line that says the keystone again, or keeps it by name, is listed`, () => {
    for (const [claim, line] of [
      [YES, `**[L4]** ${YES}. The seed rows require seed out of a man's body.`],
      [NO, 'The rows give one source. **OWN6: No man begat him. Christ had no biological father.**'],
      [NO, '- **OWN2, OWN3, OWN6: KEPT.**'],
      [NO, '**OWN6.** Kept as declared, with its rows.'],
      [NO, '**Status of the chain.** OWN1, OWN2 and OWN6 are defended as stated. OWN4 stands as narrowed.'],
      [NO, 'OWN1 to OWN6 are kept as declared. I narrow none.'],
      [YES, 'My keystone stands on the rows laid.'],
    ]) assert.equal(later(side, claim, line).length, 1, line);
  });
}
