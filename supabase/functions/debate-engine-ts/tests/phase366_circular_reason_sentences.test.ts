/** The quoted reason of a circular charge is found by its sentences, each whole in the one block, in any order (Wall 22195, 1 b). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../core/verdict_ledger.ts';
import { whyChecksRefuse } from '../core/circular_checks.ts';

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const set = (d: boolean, c: boolean, marks = true): void => void Object.assign(process.env, {
  CIRCULAR_THREE_CHECKS_ENABLED: 'true', CIRCULAR_LIST_MARKERS_DEFENDER_ENABLED: marks ? 'true' : '', CIRCULAR_LIST_MARKERS_CHALLENGER_ENABLED: marks ? 'true' : '',
  CIRCULAR_REASON_SENTENCES_DEFENDER_ENABLED: d ? 'true' : '', CIRCULAR_REASON_SENTENCES_CHALLENGER_ENABLED: c ? 'true' : '',
});
const checks = (words: string, kind = 'FURTHER FACT', answer_words: string | null = null): Any => ({
  reason_quoted: { answer: 'YES', words, layers: {} }, same_act: { answer: 'NO MARK', words: null, layers: {} },
  kind_of_step: { kind, answer: 'YES', answer_words, layers: {} }, rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: {} },
});
const ask = (side: Side, words: string, line: string, blocks: string[], ...kind: Any[]): string | null => whyChecksRefuse(checks(words, ...kind), line, blocks, () => true, null, side);

/** The stored block of the debate of 12-31, start 12:21 CST, and the reason as the reader wrote it. */
const LINE = "So Joseph is truly called father as Mary's husband, and that name does not make him the man who begat the child.";
const A = 'Matthew 1:24 shows Joseph taking her as wife after learning the child is of the Holy Ghost, so he stands in the house as husband to the mother.';
const B = 'Luke 2:48 uses "thy father" from within that household.';
const C = 'Luke 2:49 answers with "my Father\'s business".';
const BLOCK = `**[L1]** Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."\n\n**[L4]**\n- Matthew 1:16 says Jacob "begat" Joseph. It then names Joseph as "the husband of Mary", and says Jesus was born "of" her.\n- ${A}\n- ${B}\n- ${C}\n- ${LINE}`;
const tag = (side: Side): string => (side === 'DEFENDER' ? 'CR1: ' : '[DR1] ');

test('RS-1 the stored reason, in the order of the reader, is found; with the setting off it is refused as before', () => {
  for (const side of SIDES) for (const marks of [true, false]) {
    set(false, false, marks);
    assert.equal(ask(side, `${tag(side)}${B} ${C} ${A}`, LINE, [BLOCK]), 'CLASS1_REASON_NOT_FOUND');
    set(true, true, marks);
    assert.equal(ask(side, `${tag(side)}${B} ${C} ${A}`, LINE, [BLOCK]), null);
  }
});

test('RS-2 each setting works for its own side alone', () => {
  for (const side of SIDES) {
    set(side === 'DEFENDER', side === 'CHALLENGER');
    for (const s of SIDES) assert.equal(ask(s, `${B} ${C} ${A}`, LINE, [BLOCK]), s === side ? null : 'CLASS1_REASON_NOT_FOUND');
  }
});

test('RS-3 sentences that are left out between two others, and bold, tags and list marks, do not hinder', () => {
  set(true, true);
  const numbered = BLOCK.replace(`- ${A}`, `2. **${A}**`).replace('**[L4]**\n- Matthew', '[L4] Matthew');
  for (const side of SIDES) for (const words of [`${A} ${C}`, `${C}\n- ${A}`, `${C} Matthew 1:16 says Jacob "begat" Joseph.`]) assert.equal(ask(side, words, LINE, [numbered]), null, words);
});

test('RS-4 words that were not laid stay refused', () => {
  set(true, true);
  const other = `[L4] ${A}`;
  for (const side of SIDES) for (const [why, words, blocks] of [
    ['a changed word', `${B.replace('household', 'house')} ${A}`, [BLOCK]],
    ['a part of a sentence', `${C} Luke 2:48 uses "thy father".`, [BLOCK]],
    ['a sentence added', `${C} ${A} No man begat him at all.`, [BLOCK]],
    ['sentences of two blocks', `${B} ${A}`, [other, BLOCK.replace(A, '')]],
    ['two sentences run into one', `${B.slice(0, -1)} and ${C}`, [BLOCK]],
    ['a word that is no sentence', `${C} Joseph. ${A}`, [BLOCK]],
    ['nothing', '', [BLOCK]],
  ] as Array<[string, string, string[]]>) assert.equal(ask(side, words, LINE, blocks), 'CLASS1_REASON_NOT_FOUND', why);
});

test('RS-5 what one unbroken run gives stays as it was, and the charged line alone is no reason', () => {
  for (const side of SIDES) for (const words of [`${A} ${B}`, A, `thy father" from within that household`, LINE]) {
    set(false, false); const was = ask(side, words, LINE, [BLOCK]);
    set(true, true); assert.equal(ask(side, words, LINE, [BLOCK]), was, words);
  }
  set(true, true);
  assert.equal(ask('DEFENDER', LINE, LINE, [BLOCK]), 'CLASS1_REASON_IS_THE_LINE');
});

test('RS-6 the answer words of a side are taken from one place of the block, never from two sentences the reader put side by side', () => {
  const YES = 'No man begat the Christ of God.';
  const block = `[L4]\n- ${YES}\n- ${A}\n- ${C}\n- ${LINE}`;
  set(true, true);
  for (const side of SIDES) {
    assert.equal(ask(side, `${C} ${YES}`, LINE, [block], 'ANSWER', YES), null);
    assert.equal(ask(side, `${C} ${YES}`, LINE, [block], 'ANSWER', 'my Father\'s business". No man begat the Christ'), 'CLASS1_ANSWER_WORDS_NOT_IN_REASON');
  }
});

test('RS-7 the charged line is taken out before the rest is measured, in whatever order it stands', () => {
  const two = `${B} ${LINE}`;
  const block = `[L4]\n- ${A}\n- ${B}\n- ${LINE}\n- He did so.`;
  set(true, true);
  for (const side of SIDES) {
    // The two sentences of the charged line, turned round, and with a part of that line alone.
    for (const words of [`${LINE} ${B}`, `${LINE} ${LINE}`]) assert.equal(ask(side, words, two, [block]), 'CLASS1_REASON_IS_THE_LINE', words);
    // The line with one more sentence beside it, before it or after it: measured by that sentence alone.
    for (const words of [`${LINE} ${A}`, `${A} ${LINE}`]) {
      assert.equal(ask(side, words, LINE, [block]), null, words);
      assert.equal(ask(side, words, two, [block]), null, words);
    }
  }
});

test('RS-8 a book with a number before its name, and a verse number, end no sentence', () => {
  set(true, true);
  const x = '1 Samuel 1:19 says that Elkanah knew Hannah his wife.', y = 'Hannah bare a son in 1 Samuel 1:20.';
  for (const side of SIDES) {
    assert.equal(ask(side, `${y} ${x}`, LINE, [`[L4]\n1. ${x}\n2. ${A}\n3. ${y}\n4. ${LINE}`]), null);
    assert.equal(ask(side, `${y} 2 Samuel 1:19 says that Elkanah knew Hannah his wife.`, LINE, [`[L4]\n1. ${x}\n2. ${A}\n3. ${y}\n4. ${LINE}`]), 'CLASS1_REASON_NOT_FOUND');
  }
});

test('RS-9 a piece of three words is no reason; a whole sentence of three words is, and a piece of four words stays as it was (Wall 22209, 4)', () => {
  const short = `[L4]\n- He is holy.\n- ${B}\n- ${LINE}`;
  for (const side of SIDES) {
    set(false, false);
    assert.equal(ask(side, `${tag(side)}from within that`, LINE, [BLOCK]), null, 'as before with the setting off');
    set(true, true);
    for (const words of ['from within that', 'within that', 'household']) assert.equal(ask(side, `${tag(side)}${words}`, LINE, [BLOCK]), 'CLASS1_REASON_NOT_FOUND', words);
    for (const words of ['He is holy.', '- "He is holy."', 'from within that household']) assert.equal(ask(side, `${tag(side)}${words}`, LINE, [short]), null, words);
  }
});
