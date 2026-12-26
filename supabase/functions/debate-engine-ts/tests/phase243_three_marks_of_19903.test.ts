/** The three code marks of Wall 19903 A. No model is called. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wordsWithdrawn } from '../core/withdrawn_answer.ts';
import { twoLayersStoodBefore } from '../core/refused_answer.ts';
import { expandExitInterviewRefs } from '../core/exit_interview.ts';

const ONE = 'So the line of David runs through his mother.';
const TWO = 'his line comes to him by her';

test('P243-1: the list after a blank line ends at the first line that is not only a quotation', () => {
  const head = 'I withdraw the same claim where I laid it elsewhere:';
  for (const mark of ['- ', '* ', '\u2022 ', '1. ', '1) ']) {
    for (const keeps of [`I do not withdraw "${TWO}".`, `I keep "${TWO}".`, `- I keep "${TWO}".`]) assert.deepEqual(wordsWithdrawn(head, `${mark}"${ONE}"\n${keeps}`), [ONE], mark + keeps);
    assert.deepEqual(wordsWithdrawn(head, `${mark}"${ONE}"\n${mark}[CR2] "${TWO}"`), [ONE, TWO], mark);
  }
  for (const none of ['', '-', `I keep "${TWO}".`, `The row says "${TWO}" and more.`]) assert.deepEqual(wordsWithdrawn(head, none), [], none);
});

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  test(`P243-2 ${side}: a charged row quoted in parts is the charged row still`, () => {
    const verse = 'Matthew 1:20: "fear not to take unto thee Mary thy wife"';
    const charge = '[L2] Matthew 1:20 G1080: "to procreate, properly, of the father"';
    const first = `[L1] ${verse}\n${charge}\n[L2] G1537: "a primary preposition denoting origin"\n[L4] So it is.`;
    const was = process.env.ANSWER_ON_TWO_LAYERS_ENABLED;
    process.env.ANSWER_ON_TWO_LAYERS_ENABLED = 'true';
    try {
      const stood = (l2: string) => twoLayersStoodBefore('the rows', [charge], `**Entry on my line [${p}2]:** ${charge}\n\nANSWERED.\n[L1] ${verse}\n${l2}\nSo the rows carry it.`, first);
      for (const words of ['to procreate, properly, of the father', 'to procreate ... of the father', 'to procreate \u2026 of the father', 'to procreate']) assert.equal(stood(`[L2] Matthew 1:20 G1080 "${words}"`), false, words);
      for (const words of ['a primary preposition denoting origin', 'a primary preposition ... origin']) assert.equal(stood(`[L2] G1537 "${words}"`), true, words);
    } finally {
      if (was === undefined) delete process.env.ANSWER_ON_TWO_LAYERS_ENABLED; else process.env.ANSWER_ON_TWO_LAYERS_ENABLED = was;
    }
  });
}

test('P243-3: every verse of a list of one book is kept, and none is made up', () => {
  for (const [said, want] of [
    ['Matthew 1:18, 1:24, and 1:25', 'Matthew 1:18; Matthew 1:24; Matthew 1:25'],
    ['Matthew 1:18, 1:24, & 1:25', 'Matthew 1:18; Matthew 1:24; Matthew 1:25'],
    ['Luke 1:27, 1:31, 1:32, 1:34, 1:35, 1:36, 1:37', 'Luke 1:27; Luke 1:31; Luke 1:32; Luke 1:34; Luke 1:35; Luke 1:36; Luke 1:37'],
    ['Numbers 1:2 and 1:18', 'Numbers 1:2; Numbers 1:18'], ['Luke 1:35, and Matthew 1:18', 'Luke 1:35, and Matthew 1:18'], ['', ''],
  ]) assert.equal(expandExitInterviewRefs(said), want, said);
});
