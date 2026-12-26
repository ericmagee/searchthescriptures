/** A right answer is not refused for one shortened gloss (Walls 19663 A 4, 19674 D). Both sides alike. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyP5ResponseUpdates } from '../core/bad_testimony_dashboard.ts';

const LINE = 'So the servant had no man of that house before the feast was set.';
const R1 = `The step.\n\n[L1] Genesis 24:54: "And they did eat and drink, he and the men that were with him, and tarried all night;"\n[L2] ebed (H5650, "servant, bondman")\n[L3] Genesis 24:33: "And there was set meat before him to eat: but he said, I will not eat."\n[L4] ${LINE}`;
const SUM = 'Set my answer aside, and these rows still give the order: he will not eat, and then they eat.';
const GOOD = `**Entry on my first line:** "${LINE}"\n\nANSWERED. The line stood on these layers in my first round.\n[L1] Genesis 24:54: "And they did eat and drink, he and the men that were with him, and tarried all night;"\n[L2] ebed (H5650): "a servant ... of the house"\n[L3] Genesis 24:33: "And there was set meat before him to eat: but he said, I will not eat."\n${SUM}`;

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  const other = p === 'CR' ? 'DR' : 'CR';
  const run = (copied: string, o: { cls?: string; reply?: string; first?: string; layersRound?: string; rounds?: Record<string, string>; on?: string } = {}) => {
    const was = process.env.ANSWER_ON_TWO_LAYERS_ENABLED;
    process.env.ANSWER_ON_TWO_LAYERS_ENABLED = o.on ?? 'true';
    try {
      const entry: any = {
        num: 4, side, round: `${p}1`, entered_after_round: 2, line_pos_in_round: 5, link_id: null, quote: LINE, class: o.cls ?? 'CLASS 1', card: {},
        status: 'OPEN', count: 1, laid_in_rounds: [`${p}1`], laid_quotes: [LINE],
      };
      const item: any = { num: 4, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: o.layersRound ?? `${p}1`, response_quote: copied, carries: 'both rows lead there', why: 'x' };
      const rounds = { [`${p}1`]: o.first ?? R1, [`${p}3`]: o.reply ?? GOOD, ...o.rounds };
      return applyP5ResponseUpdates([entry], [item], [item], 3, rounds)[0].status;
    } finally {
      if (was === undefined) delete process.env.ANSWER_ON_TWO_LAYERS_ENABLED;
      else process.env.ANSWER_ON_TWO_LAYERS_ENABLED = was;
    }
  };

  test(`P225-1 ${side}: the block copied whole, with one shortened gloss, is taken; so is a sentence copied from that reply`, () => {
    assert.equal(run(GOOD), 'ANSWERED');
    assert.equal(run(SUM), 'ANSWERED');
    assert.equal(run('The rows carry it, as the side says.'), 'ANSWERED', 'the reader copies in its own words');
    assert.equal(run(GOOD, { cls: 'CLASS 2' }), 'ANSWERED');
    assert.equal(run(GOOD, { on: 'false' }), 'OPEN', 'as it was before');
    assert.equal(run(SUM, { on: 'false' }), 'OPEN', 'as it was before');
  });

  test(`P225-2 ${side}: an answer whose layers did not stand there is still refused`, () => {
    const one = GOOD.replace(/\n\[L3\][^\n]*/, '');
    assert.equal(run(one, { reply: one }), 'OPEN', 'one layer');
    const twice = one.replace(/(\n\[L1\][^\n]*)/, '$1$1');
    assert.equal(run(twice, { reply: twice }), 'OPEN', 'one layer named twice');
    const made = GOOD.replace('And there was set meat before him to eat: but he said', 'And the damsel said unto him that night');
    assert.equal(run(made, { reply: made }), 'OPEN', 'words that did not stand in that round');
    assert.equal(run(GOOD, { first: `[L4] ${LINE}` }), 'OPEN', 'layers laid only in the later round');
    assert.equal(run(GOOD, { first: `[L4] ${LINE}`, rounds: { [`${other}1`]: R1 }, layersRound: `${other}1` }), 'OPEN', "the other side's round");
    const again = GOOD.replace(/\[L3\][^\n]*/, '[L3] Genesis 24:54: "And they did eat and drink, he and the men that were with him, and tarried all night;"').replace(/\n\[L2\][^\n]*/, '');
    assert.equal(run(SUM, { reply: again }), 'OPEN', 'one row under two marks');
    const mixed = GOOD.replace('but he said, I will not eat."', 'but he said, I will not eat." and "she was his wife"');
    assert.equal(run(mixed, { reply: mixed }), 'OPEN', 'a quotation beside it that did not stand there');
    assert.equal(run('No reply.', { reply: 'Of another matter.' }), 'OPEN', 'no reply to the entry');
    for (const blank of ['', 'null', 'none', 'n/a', '-']) assert.equal(run(blank), 'OPEN', blank);
  });

  test(`P225-4 ${side}: one row at two lengths, two parts of one verse, or the charge itself is no second layer (Wall 19700 A 3)`, () => {
    const L1 = '[L1] Genesis 24:54: "And they did eat and drink, he and the men that were with him, and tarried all night;"';
    const of = (l3: string) => `**Entry on my first line:** "${LINE}"\n\nANSWERED.\n${L1}\n[L3] ${l3}\n${SUM}`;
    for (const l3 of [
      'Genesis 24:54: "And they did eat and drink"', 'Genesis 24:54: "and tarried all night"', `"${LINE}"`, '"the servant had no man of that house"', 'Genesis 24:33: "no man of that house before the feast was set"',
      'Genesis 24:33: "And ... was ... meat ... before ... him ... eat"',
    ]) assert.equal(run(SUM, { reply: of(l3) }), 'OPEN', l3);
    const parts = of('Genesis 24:54: "and tarried all night"').replace(L1, '[L1] Genesis 24:54: "And they did eat and drink"');
    assert.equal(run(SUM, { reply: parts }), 'OPEN', 'two parts of one verse');
    assert.equal(run(SUM, { reply: of('Genesis 24:33: "And there was set meat before him to eat"') }), 'ANSWERED', 'another row');
    assert.equal(run(SUM, { reply: of('Genesis 24:54: "And they did eat and drink"; Genesis 24:33: "And there was set meat before him to eat"') }), 'ANSWERED', 'the first row again, and another beside it');
  });

  test(`P225-5 ${side}: a layer stood before only inside a quotation of a row, under its own verse (Walls 19714 A, 19717 A)`, () => {
    const L1 = '[L1] Genesis 24:54: "And they did eat and drink, he and the men that were with him, and tarried all night;"';
    const of = (l3: string) => `**Entry on my first line:** "${LINE}"\n\nANSWERED.\n${L1}\n${l3}\n${SUM}`;
    const PROSE = 'the feast was set by his brother and by his mother';
    const first = `${R1}\nI hold that ${PROSE}.\n[L4] I say "${PROSE}".\nRomans 1:3: "which was made of the seed of David according to the flesh"`;
    for (const [l3, want] of [
      [`[L3] "${PROSE}"`, 'OPEN'], [`[L3] Genesis 24:33: "${PROSE}"`, 'OPEN'], [`[L3] ${PROSE} "And they did eat and drink"`, 'OPEN'],
      ['[L3] Genesis 4:1: "which was made of the seed of David according to the flesh"', 'OPEN'],
      ['[L3] Romans 1:3: "which was made of the seed of David according to the flesh"', 'ANSWERED'],
      ['[L3] "which was made of the seed of David according to the flesh" (Romans 1:3)', 'ANSWERED'],
      ['[L3] "which was made of the seed of David according to the flesh"', 'ANSWERED'],
      ['[L3] "which was made of the seed of David according to the flesh" (Genesis 4:1)', 'OPEN'],
      ['[L2] Genesis 24:54: "and tarried all night"', 'OPEN'], ['[L2] "and tarried all night"', 'OPEN'],
      ['[L3] "and tarried all night" (Genesis 24:54)', 'OPEN'], ['[L3] "and tarried all night"', 'OPEN'],
      ['[L3] Genesis 24:53-54: "and tarried all night"', 'OPEN'],
      ['[L3] "And they did eat and drink" (Genesis 24:54); "And there was set meat before him to eat" (Genesis 24:33)', 'ANSWERED'],
    ] as const) assert.equal(run(SUM, { reply: of(l3), first }), want, l3);
    const short = of('[L3] Genesis 24:54: "and tarried all night"').replace(L1, '[L1] "And they did eat and drink" (Genesis 24:54)');
    assert.equal(run(SUM, { reply: short, first }), 'OPEN', 'one verse in two parts, its address behind it');
  });

  test(`P225-3 ${side}: an outside sense and a silent change keep their own rule`, () => {
    for (const cls of ['CLASS 3', 'CLASS 4']) assert.equal(run(GOOD, { cls }), 'OPEN', cls);
  });
}
