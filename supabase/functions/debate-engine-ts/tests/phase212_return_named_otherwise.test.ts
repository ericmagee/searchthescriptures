/** A return that names its item without the star, with or without LINK, or in capitals is matched where one item alone bears that name (Wall 19329 C 2). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeLayersSendBackReply } from '../core/readers_layers_rule.ts';

const LAYERS = { l1: 'Romans 1:3 "made of the seed of David according to the flesh"', l2: 'G4690 sperma: seed, offspring', l3: 'Acts 2:30 "of the fruit of his loins"', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the loins.' }, l4: 'The seed of David stands on both rows.' };
const SAID = 'The row names the seed of David, so the link holds.';
const with_ = (orig: object, back: object, missing: string[]): any => {
  const was = process.env.DECISION_STATEMENTS_ENABLED;
  process.env.DECISION_STATEMENTS_ENABLED = 'true';
  try {
    return mergeLayersSendBackReply(orig as any, back as any, missing);
  } finally {
    if (was === undefined) delete process.env.DECISION_STATEMENTS_ENABLED;
    else process.env.DECISION_STATEMENTS_ENABLED = was;
  }
};

for (const s of ['D', 'C']) {
  const grade = (id: string) => ({ id, grade: 'STANDS' });
  test(`P212-1 ${s}: a grade of the Central Enforcer`, () => {
    for (const [is, said] of [[`${s}1*`, `${s}1`], [`${s}1`, `${s}1*`], [`LINK ${s}1`, `${s}1`], [`${s}1 *`, `link ${s.toLowerCase()}1`]]) {
      const r = with_({ items: [grade(is), grade(`${s}2`), grade(`${s}11`)] }, { items: [{ id: said, reason: SAID, layers: LAYERS }] }, ['items[0]']);
      assert.deepEqual([r.filledIds, r.mergedObj.items[0].statement, r.mergedObj.items[1].statement, r.mergedObj.items[2].statement], [['items[0]'], SAID, undefined, undefined], `${is} | ${said}`);
    }
  });

  test(`P212-2 ${s}: two items with that name, or one that bears it whole: nothing is guessed`, () => {
    const two = with_({ items: [grade(`${s}1*`), grade(`LINK ${s}1`)] }, { items: [{ id: `${s}1`, reason: SAID, layers: LAYERS }] }, ['items[0]', 'items[1]']);
    assert.deepEqual(two.filledIds, []);
    const whole = with_({ items: [grade(`${s}1*`), grade(`${s}1`)] }, { items: [{ id: `${s}1`, reason: SAID, layers: LAYERS }] }, ['items[0]', 'items[1]']);
    assert.deepEqual(whole.filledIds, ['items[1]']);
  });

  test(`P212-3 ${s}: a decision and a review of Final Oversight, the seat in capitals`, () => {
    const d = (seat: string, item_id: string) => ({ seat, item_id, verdict: 'VETO' });
    const r = with_({ decisions: [d('sol', `${s}1`), d('spark', `${s}1`)] }, { decisions: [{ seat: 'Spark', item_id: `${s}1*`, reason: SAID, layers: LAYERS }] }, ['decisions[0]', 'decisions[1]']);
    assert.deepEqual(r.filledIds, ['decisions[1]']);
    const v = (seat: string, num: number) => ({ seat, num, verdict: 'UPHELD' });
    const n = with_({ violation_reviews: [v('sol', 1), v('spark', 1), v('spark', 2)] }, { violation_reviews: [{ seat: 'SPARK', num: 1, reason: SAID, layers: LAYERS }] }, ['violation_reviews[0]', 'violation_reviews[1]', 'violation_reviews[2]']);
    assert.deepEqual(n.filledIds, ['violation_reviews[1]']);
  });
}
