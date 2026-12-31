/** Phase 371: an answer that the readers name again after Round 4 stays under the round in which it was made (22199 F 1, Walls 22252 E, 22253). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyP5ResponseUpdates, type Phase2LedgerEntry, type Phase2P5ResponseItem } from '../core/bad_testimony_dashboard.ts';
import { openEntriesBefore } from '../core/withdrawn_step_entry.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const NAMES = { DEFENDER: 'CURE_ROUND_KEPT_DEFENDER_ENABLED', CHALLENGER: 'CURE_ROUND_KEPT_CHALLENGER_ENABLED' } as const;
const withSettings = (on: Side[], fn: () => void): void => {
  const before = Object.values(NAMES).map(k => [k, process.env[k]] as const);
  for (const s of ['DEFENDER', 'CHALLENGER'] as Side[]) process.env[NAMES[s]] = String(on.includes(s));
  try { fn(); } finally { for (const [k, v] of before) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
};

const LINE = 'The oath of Acts 2:30 names the loins of David himself.';
const TAKEN_3 = 'I withdraw the step on the loins of David in Acts 2:30.';
const TAKEN_4 = 'I now take that whole line on the oath back and rest nothing on it.';
const R = (side: Side, n: number): string => `${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`;

const entryOf = (side: Side): Phase2LedgerEntry => ({
  num: 1, side, class: 'CLASS 1', round: R(side, 1), quote: LINE, status: 'OPEN', count: 1, dispute_kind: null, entered_after_round: 2, link_id: `${side[0]}2`,
  laid_in_rounds: [R(side, 1)], laid_quotes: [LINE], line_pos_in_round: 0, glm_reading: 'x', luna_reading: 'x',
}) as unknown as Phase2LedgerEntry;
const says = (response: Phase2P5ResponseItem['response'], quote: string | null, laid: 'YES' | 'NO' = 'NO'): Phase2P5ResponseItem => ({
  num: 1, laid_again: laid, laid_quote: laid === 'YES' ? LINE : null, response, layers_round: null, response_quote: quote, carries: null, why: 'read',
});
const roundsOf = (side: Side, third: string, fourth: string) => ({ [R(side, 1)]: LINE, [R(side, 2)]: 'My chain stands.', [R(side, 3)]: third, [R(side, 4)]: fourth });
type Two = [Phase2P5ResponseItem, Phase2P5ResponseItem];
/** The entry after both readings, as the engine makes them: after Round 3, then after Round 4. */
const played = (side: Side, rounds: Record<string, string>, three: Two, four: Two): Phase2LedgerEntry => {
  const after3 = applyP5ResponseUpdates([entryOf(side)], [three[0]], [three[1]], 3, { ...rounds, [R(side, 4)]: undefined });
  return applyP5ResponseUpdates(after3, [four[0]], [four[1]], 4, rounds)[0];
};
const both = (r: Phase2P5ResponseItem['response'], q: string | null): Two => [says(r, q), says(r, q)];
const openBefore4 = (e: Phase2LedgerEntry): number => openEntriesBefore([e], e.side, R(e.side as Side, 4) as never).length;

for (const side of ['DEFENDER', 'CHALLENGER'] as Side[]) {
  const other: Side = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const only3 = roundsOf(side, `[L4] ${TAKEN_3}`, 'The steps that I took back stay back.');

  test(`${side}: withdrawn in Round 3 and only named again after Round 4 stays under Round 3, and was not open before Round 4`, () => {
    withSettings([side], () => {
      const e = played(side, only3, both('WITHDRAWN', TAKEN_3), both('WITHDRAWN', TAKEN_3));
      assert.deepEqual([e.status, e.response_round, e.response_quote, e.count], ['WITHDRAWN', R(side, 3), TAKEN_3, 1]);
      assert.equal(openBefore4(e), 0);
    });
  });

  test(`${side}: with its setting off the round reads as before, also while the other seat's setting is on`, () => {
    withSettings([other], () => {
      const e = played(side, only3, both('WITHDRAWN', TAKEN_3), both('WITHDRAWN', TAKEN_3));
      assert.equal(e.response_round, R(side, 4));
      assert.equal(openBefore4(e), 1);
    });
  });

  test(`${side}: withdrawn new in Round 4 stands under Round 4, and was open before it`, () => {
    withSettings([side], () => {
      const e = played(side, roundsOf(side, 'My line stands.', TAKEN_4), both('NONE', null), both('WITHDRAWN', TAKEN_4));
      assert.deepEqual([e.status, e.response_round], ['WITHDRAWN', R(side, 4)]);
      assert.equal(openBefore4(e), 1);
    });
  });

  test(`${side}: narrowed in Round 3 and withdrawn in new words of Round 4 stands under Round 4`, () => {
    withSettings([side], () => {
      const e = played(side, roundsOf(side, TAKEN_3, TAKEN_4), both('NARROWED', TAKEN_3), both('WITHDRAWN', TAKEN_4));
      assert.deepEqual([e.status, e.response_round, e.response_quote], ['WITHDRAWN', R(side, 4), TAKEN_4]);
    });
  });

  test(`${side}: laid again and answered anew in Round 4 with other words stands under Round 4`, () => {
    withSettings([side], () => {
      const e = played(side, roundsOf(side, TAKEN_3, `${LINE} ${TAKEN_4}`), both('WITHDRAWN', TAKEN_3), [says('WITHDRAWN', TAKEN_4, 'YES'), says('WITHDRAWN', TAKEN_4, 'YES')]);
      assert.equal(e.response_round, R(side, 4));
    });
  });

  test(`${side}: the same words in both rounds stay under the earlier round`, () => {
    withSettings([side], () => {
      const e = played(side, roundsOf(side, TAKEN_3, `As I said: ${TAKEN_3}`), both('WITHDRAWN', TAKEN_3), both('WITHDRAWN', `[${R(side, 4)}] ${TAKEN_3}`));
      assert.equal(e.response_round, R(side, 3));
      assert.equal(openBefore4(e), 0);
    });
  });

  test(`${side}: the round is the one that holds the words filed, also where the second reader quotes the later mention (stored case of 12-26, 08:49 CST)`, () => {
    withSettings([side], () => {
      const r = roundsOf(side, TAKEN_3, 'I withdrew my inference on the oath, and I do not lay it again.');
      const e = played(side, r, both('WITHDRAWN', TAKEN_3), [says('WITHDRAWN', TAKEN_3), says('WITHDRAWN', 'I withdrew my inference on the oath, and I do not lay it again.')]);
      assert.deepEqual([e.response_round, e.response_quote], [R(side, 3), TAKEN_3]);
    });
  });

  test(`${side}: a quotation that names a round inside its words is found (stored case of 12-31, 12:21 CST)`, () => {
    withSettings([side], () => {
      const said = `I withdraw the line. I also withdraw the same step in [${R(side, 1)}], on the loins of David.`;
      assert.equal(played(side, roundsOf(side, said, 'It stays back.'), both('WITHDRAWN', said), both('WITHDRAWN', said)).response_round, R(side, 3));
    });
  });

  test(`${side}: without a quotation it reads as before`, () => {
    withSettings([side], () => {
      assert.equal(played(side, roundsOf(side, TAKEN_3, TAKEN_4), both('WITHDRAWN', TAKEN_3), both('WITHDRAWN', null)).response_round, R(side, 4));
    });
  });
}
