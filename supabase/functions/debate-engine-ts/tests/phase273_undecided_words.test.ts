/** The undecided words agreed on Walls 20499 (Commitment 7) and 20509 A (the judges' and the enforcers' rule), on each page that has them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT_2_NEW, TEXT_4_NEW } from '../core/undecided_presses.ts';
import { getEffectiveWaveBjL4FootingRule, getPhase2CommitmentsText, getPhase2EnforcerJagrText } from '../prompts/panel_prompts.ts';
// The words on where a pressed link STANDS replace lines that this file holds; phase363 holds them, and here they are off.
Object.assign(process.env, { STANDS_SHOWN_DEFENDER_ENABLED: '', STANDS_SHOWN_CHALLENGER_ENABLED: '' });

const METHOD = 'The method is precept upon precept, line upon line (Isaiah 28:10): ';
const ORDER = (t: string, words: string[]) => words.map(w => t.indexOf(w));
const rising = (n: number[]) => n.every((x, i) => x >= 0 && (i === 0 || x > n[i - 1]));

test('the new words stand once, after the two cases and after the unanswered press where Commitment 5 rules', t => {
  // The words on a missed press stand inside this rule: tests/phase309 and phase310 hold them.
  for (const seat of ['DEFENDER', 'CHALLENGER']) delete process.env[`MISSED_PRESS_WORDS_${seat}_ENABLED`];
  // So do the words on a broken link: tests/phase347 holds them.
  for (const seat of ['DEFENDER', 'CHALLENGER']) delete process.env[`BROKEN_LINK_WORDS_${seat}_ENABLED`];
  process.env.UNDECIDED_PRESSES_FINAL_ENABLED = 'true';
  t.after(() => delete process.env.UNDECIDED_PRESSES_FINAL_ENABLED);
  const page = getEffectiveWaveBjL4FootingRule();
  assert.ok(page.includes(TEXT_4_NEW));
  assert.equal(page.split(METHOD).length, 2);
  assert.ok(rising(ORDER(TEXT_4_NEW, ['(a) Rows laid there', 'is ruled by Commitment 5.', 'begins with OPEN:', METHOD, 'neither (a) nor (b) holds, the link "STANDS" at that point.'])));
  for (const text of [getPhase2CommitmentsText(false, false, false), getPhase2EnforcerJagrText(false, false, false)]) {
    assert.ok(text.includes(TEXT_2_NEW));
    assert.equal(text.split(METHOD).length, 2);
  }
});

test('the open ground is asked for in one place only: the reason, and the layers show it', () => {
  assert.ok(!TEXT_4_NEW.includes('layers.l4'));
  assert.equal(TEXT_4_NEW.split('`reason`').length, 2);
});

test('an inference without two shown lower layers does not stand by these words, and neither side is named', () => {
  assert.ok(TEXT_4_NEW.includes('Where the inference so stands, no rows exclude the link, the press was answered, and neither (a) nor (b) holds'));
  for (const text of [TEXT_2_NEW, TEXT_4_NEW]) assert.doesNotMatch(text, /defender|challenger|oracle/i);
});

test('without the setting the pages are as before', () => {
  delete process.env.UNDECIDED_PRESSES_FINAL_ENABLED;
  assert.ok(!getEffectiveWaveBjL4FootingRule().includes(METHOD));
});
