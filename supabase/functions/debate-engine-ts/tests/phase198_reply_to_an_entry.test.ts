/** What a side replies to an entry: not counted as the line laid again (Wall 19203 D 1). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates } from '../core/bad_testimony_dashboard.ts';

async function on<T>(name: string, f: () => T | Promise<T>, value = 'true'): Promise<T> {
  const was = process.env[name];
  process.env[name] = value;
  try {
    return await f();
  } finally {
    if (was === undefined) delete process.env[name];
    else process.env[name] = was;
  }
}
const LINE = 'So the act falls within the espousal of the two.';
const STEP = 'The act that brings the flesh to the child therefore belongs before the taking.';
const ROWS = '[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Matthew 1:24: "and took unto him his wife"';
const REPLY = `**Entry on my line:** "${LINE}"\n\n**ANSWERED.** The line stood on these layers.\n\n${ROWS}\n[L4] ${STEP}`;
const LAYERS = { l1: 'a', l2: 'b', l3: 'c', l4: 'd' };
const SIDES = [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const;
const entry = (side: string, p: string, over = {}): any => ({
  num: 6, side, round: `${p}3`, entered_after_round: 3, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1,
  laid_in_rounds: [`${p}3`], laid_quotes: [LINE], ...over,
});
const none = (laid_quote: string | null, over = {}): any => ({
  num: 6, laid_again: laid_quote ? 'YES' : 'NO', laid_quote, response: 'NONE', layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: 'the rows do not state the act', layers: LAYERS, ...over,
});

for (const [side, p] of SIDES) {
  const read = (text: string, a: any, b: any = a, e = entry(side, p)) => applyP5ResponseUpdates([e], [a], [b], 4, { [`${p}1`]: '[L4] First.', [`${p}3`]: LINE, [`${p}4`]: text } as any)[0];

  test(`P198-1 ${side}: words of the reply to the entry are not the line laid again; the same words elsewhere are`, () => on('ANSWER_NOT_LAID_AGAIN_ENABLED', () => {
    const text = `## Links\n\n${REPLY}\n\n## Next part\n\nOther words.`;
    assert.equal(read(text, none(STEP)).count, 1);
    assert.equal(read(text, none(LINE)).count, 1, 'the entry quoted in the reply');
    assert.equal(read(text.replace(/\n/g, '\r\n'), none(`[L4] ${STEP}`), none('The act that brings the flesh ... belongs before the taking')).count, 1);
    // The reply in one block, and the step relied on in another.
    const both = `${text}\n[L4] ${STEP}`;
    assert.deepEqual([read(both, none(STEP)).count, read(both, none(STEP)).laid_in_rounds], [2, [`${p}3`, `${p}4`]]);
    assert.equal(read(text, none('Other words.')).count, 2);
    // Laid again with no reply; and ANSWERED over a bare repeat, with no layers, or with one.
    assert.equal(read(`## Links\n\n[L4] ${LINE}`, none(LINE)).count, 2);
    assert.equal(read(`**Entry:** "${LINE}"\n**ANSWERED.** ${LINE}`, none(LINE)).count, 2);
    assert.equal(read(REPLY.replace(/\[L3\][^\n]*\n/, ''), none(STEP)).count, 2);
  }));

  test(`P198-2 ${side}: with the switch off the count is as before`, () => on('ANSWER_NOT_LAID_AGAIN_ENABLED', () => assert.equal(read(REPLY, none(STEP)).count, 2), 'false'));
}
