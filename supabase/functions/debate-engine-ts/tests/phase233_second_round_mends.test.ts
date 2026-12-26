/** The faults that AG named in the second round of repairs (Walls 19769 C, 19772 A). Both sides alike. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyP5ResponseUpdates } from '../core/bad_testimony_dashboard.ts';
import { notCarried } from '../core/refused_answer.ts';

const LINE = 'So the seed came of a man of that house.';
const ACTS = 'Acts 2:30: "that of the fruit of his loins, according to the flesh"';

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  test(`P233-1 ${side}: NOT CARRIED with its reason refuses the answer in every class`, () => {
    const rounds = { [`${p}1`]: `[L1] ${ACTS}\n[L2] G3751: "the loin, hip"\n[L4] ${LINE}`, [`${p}3`]: `**Entry on my line:** "${LINE}"\n\nANSWERED.\n[L1] ${ACTS}\n[L2] G3751: "the loin, hip"` };
    const status = (cls: string, carries: string): string => {
      const entry: any = { num: 4, side, round: `${p}1`, entered_after_round: 2, line_pos_in_round: 5, link_id: null, quote: LINE, class: cls, card: {}, status: 'OPEN', count: 1, laid_in_rounds: [`${p}1`], laid_quotes: [LINE] };
      const item: any = { num: 4, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: `${p}1`, response_quote: `[L1] ${ACTS}`, carries, why: 'x' };
      return applyP5ResponseUpdates([entry], [item], [item], 3, rounds as any)[0].status;
    };
    for (const cls of ['CLASS 1', 'CLASS 2', 'CLASS 3', 'CLASS 4']) {
      for (const no of ['NOT CARRIED: the row is of another word', 'NOT CARRIED - no link', 'NOT CARRIED (the row is of another word)', 'Not carried, the row is short', 'NOT CARRIED because the row is of another word', '"NOT CARRIED"'])
        assert.equal(status(cls, no), 'OPEN', `${cls} ${no}`);
      assert.equal(status(cls, 'both rows lead there'), 'ANSWERED', cls);
    }
  });
}

test('P233-2: `carries` that says the layers carry the line is no refusal', () => {
  for (const yes of ['the row says his loins', 'the oath was not carried out by the men, and both rows lead there', 'Not carried out by men, but by the Lord: both rows lead there']) assert.equal(notCarried(yes), false, yes);
});

test('P233-3: the reason of a second look is its `reason`; `why_not_fit` stands only for a break', () => {
  const src = readFileSync(new URL('../core/verdict_ledger.ts', import.meta.url), 'utf8');
  assert.ok(!/c\.why_not_fit \|\| c\.reason/.test(src));
});

test('P233-4: the check of an answer on two layers is not among the builds that work (Wall 19772 A 3)', () => {
  const src = readFileSync(new URL('../../../../vercel-dashboard/lib/working_builds.ts', import.meta.url), 'utf8');
  assert.ok(src.includes("'REFUSED_ANSWER_NAMES_LAYER_ENABLED'"));
  assert.ok(!src.includes('ANSWER_ON_TWO_LAYERS_ENABLED'));
});
