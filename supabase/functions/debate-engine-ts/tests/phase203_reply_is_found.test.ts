/** A reply to an entry is found by the labels of the page, by the word Entry, and where its quote runs over a line (Walls 19274 fault 7, 19282 point 7). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates } from '../core/bad_testimony_dashboard.ts';
import { answerRefusedLine } from '../core/entry_reply.ts';

// `fails` alone is tested here; the two fields beside it have their own settings and stand in phase329.
for (const side of ['DEFENDER', 'CHALLENGER']) for (const k of ['READ_TOGETHER', 'GROUND']) process.env[`ANSWER_${k}_${side}_ENABLED`] = 'false';
process.env.ANSWER_NOT_LAID_AGAIN_ENABLED = 'true';
process.env.REFUSED_ANSWER_KEPT_ENABLED = 'true';
const LINE = 'So the act falls within the espousal of the two.';
const STEP = 'The act that brings the flesh to the child therefore belongs before the taking.';
const ROWS = '[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Matthew 1:24: "and took unto him his wife"';
const LAYERS = { l1: 'a', l2: 'b', l3: 'c', l4: 'd' };
/** The layer that a refusal names (switch REFUSED_ANSWER_NAMES_LAYER_ENABLED, tested in phase224). */
const FAILS = { layer: 'Romans 1:3', words: 'made of the seed of David' };
const SPLIT = LINE.replace('within the ', 'within the\n');

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  const entry: any = { num: 6, side, round: `${p}3`, entered_after_round: 3, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1, laid_in_rounds: [`${p}3`], laid_quotes: [LINE] };
  const says = (laid_quote: string): any => ({ num: 6, laid_again: 'YES', laid_quote, response: 'NONE', layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: 'the rows do not state the act', layers: LAYERS, fails: FAILS });
  const read = (text: string, laid = STEP) => applyP5ResponseUpdates([entry], [says(laid)], [says(laid)], 4, { [`${p}1`]: '[L4] First.', [`${p}3`]: LINE, [`${p}4`]: text } as any)[0];
  const isReply = (text: string, words: string) => {
    const e = read(`## Links\n\nOther words.\n\n${text}\n\n## Next part\n\nMore.`);
    assert.deepEqual([e.count, e.answer_refused!.words], [1, words], text);
  };

  test(`P203-1 ${side}: every label of the page makes a reply`, () => {
    for (const label of ['ANSWERED', 'LAYERS SHOWN', 'NOT CIRCULAR', 'CURED', 'WITHDRAWN', 'NARROWED']) {
      const text = `**[${p}3]** "${LINE}"\n\n**${label}:**\n${ROWS}\n[L4] ${STEP}`;
      isReply(text, text);
    }
  });

  test(`P203-2 ${side}: a line that begins with Entry makes a reply, also where the quote stands on the next line or runs over`, () => {
    for (const head of [`**Entry on my [${p}3] line:** "${LINE}"`, `**Entry on my [${p}3] line:**\n"${LINE}"`, `> Entry: "${SPLIT}"`, `**Entry on my [${p}3] line:**\n\n"${SPLIT}"`]) {
      const text = `${head}\n\n${ROWS}\n[L4] ${STEP}`;
      isReply(text, text);
    }
    const over = `"${SPLIT}"\n**LAYERS SHOWN**\n${ROWS}\n[L4] ${STEP}`;
    isReply(over, over);
  });

  test(`P203-4 ${side}: a quoted or listed entry ends where the next one begins; its own layers alone are its layers`, () => {
    for (const m of ['> ', '- ', '* ', '**', '']) {
      const first = `${m}Entry 1: "${LINE}"\n${m === '> ' ? '> ' : ''}No layers.`;
      const e = read(`${first}\n${m}Entry 2: "Another line."\n${ROWS}\n[L4] ${STEP}`, LINE);
      assert.deepEqual([e.count, e.answer_refused!.words], [2, first], m);
      const whole = read(`${m}Entry 2: "Another line."\n${ROWS}\n${m}Entry 1: "${LINE}"\n${ROWS}\n[L4] ${STEP}`, LINE);
      assert.equal(whole.count, 1, `${m}: with layers of its own it is a reply`);
      const marked = read(`${m}Entry 1: "${LINE}"\n${ROWS.replace(/^/gm, '> ')}\n> [L4] ${STEP}`, LINE);
      assert.equal(marked.count, 1, `${m}: layers behind a quotation mark count too`);
    }
  });

  test(`P203-5 ${side}: "Entry" in running words is no reply and ends none`, () => {
    for (const prose of [`Entry into the covenant: "${LINE}"`, `Entry is by the seed. ${LINE}`, `Entry no longer stands: "${LINE}"`, `Entry (as used in Gen 12): "${LINE}"`, `Entry [G1529] is to go in: "${LINE}"`]) {
      const e = read(`${prose}\n${ROWS}`, LINE);
      assert.deepEqual([e.count, answerRefusedLine(e.answer_refused!)], [2, 'NO REPLY FOUND TO THIS LINE.'], prose);
    }
    const text = `**Entry on my [${p}3] line:** "${LINE}"\n${ROWS}\nEntry into the covenant is by the seed.\n[L4] ${STEP}`;
    isReply(text, text);
    for (const head of ['Entry #6', 'Entry 6', 'Entry **6**', '**Entry:**', `Entry [${p}3]:`, `Entry (${p}3):`, `Entry **(${p}3)**:`, '> **Entry No. 2:**', 'Entry no 2:', `Entry on my [${p}3] line:`]) isReply(`${head} "${LINE}"\n${ROWS}\n[L4] ${STEP}`, `${head} "${LINE}"\n${ROWS}\n[L4] ${STEP}`);
  });

  test(`P203-3 ${side}: a line laid again with its layers and no label still counts`, () => {
    for (const text of [
      `**LINK 2**\n${ROWS}\n[L4] ${LINE}`,
      `**LINK 2**\n[L4] ${LINE}\n${ROWS}`,
      `**LINK 2**\n[L4] ${SPLIT}\n${ROWS}`,
      // The label belongs to the next part, which answers another entry.
      `[L4] ${LINE}\n**Entry on my [${p}2] line:** "Another line."\n**ANSWERED.**\n${ROWS}`,
      // Laid again inside the reply to another entry.
      `**Entry on my [${p}2] line:** "Another line."\n**ANSWERED.**\n${ROWS}\n[L4] ${LINE}`,
    ]) {
      const e = read(`## Links\n\n${text}`, LINE);
      assert.deepEqual([e.count, e.laid_in_rounds, answerRefusedLine(e.answer_refused!)], [2, [`${p}3`, `${p}4`], 'NO REPLY FOUND TO THIS LINE.'], text);
    }
  });
}
