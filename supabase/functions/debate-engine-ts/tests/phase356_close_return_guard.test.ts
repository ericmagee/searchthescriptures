/** The guard of a Challenger's first Close at ROUND_C4B (Walls 21939 (b), (c), 21943 C). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lostInReturnedClose, xLines } from '../core/close_return_guard.ts';
import { guardRetryRoundReplacement } from '../orchestrator/stages_rounds.ts';

const on = (v: string): void => void (process.env.CLOSE_RETURN_GUARD_CHALLENGER_ENABLED = v);
const block = (n: number): string => `## C${n}: the flesh is of David\n[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L4] The flesh is of David's seed.\n`;
const GRANTS = 'OPPONENT\'S GRANTS\nG1 [CR2] "I grant that he is of David\'s seed." SUPPORTS: C1\n';
const X = 'OPPONENT\'S CONTRADICTIONS:\nX1 LINK 4 | EARLIER [CR2] "a" | CLOSING [CR4] "b"\n';
const NO_X = 'OPPONENT\'S CONTRADICTIONS:\nNone entered.\n';
const CLOSE = GRANTS + X + block(1) + block(2);
const back = (first: string, ret: string, round = 'C4') => guardRetryRoundReplacement(round as never, first, ret);

test('CG-1 a returned Close that keeps all takes the place of the first, longer or shorter', () => {
  on('true');
  for (const ret of [CLOSE, `${CLOSE}\nMore.`, CLOSE.replace('## C1:', '**C1.**'), `${GRANTS + X}X2 LINK 1 | EARLIER [CR1] "c" | CLOSING [CR4] "d"\n${block(2)}${block(1)}`]) {
    assert.deepEqual([back(CLOSE, ret).text, back(CLOSE, ret).preserved], [ret, false]);
  }
  assert.equal(back(GRANTS + NO_X + block(1), GRANTS + X + block(1)).preserved, false, 'an X line gained');
});

test('CG-2 the first Close stays where the return loses its length, its grants section, a C block or an X line, and the log says which', () => {
  on('true');
  const cases: Array<[string, RegExp]> = [
    ['X1 LINK 4 | EARLIER [CR2] "a" | CLOSING [CR4] "b"', /characters of/],
    [X + block(1) + block(2) + 'z'.repeat(80), /GRANTS section/],
    [GRANTS + X + block(1) + 'z'.repeat(200), /no block of C2/],
    [GRANTS + NO_X + block(1) + block(2), /0 X line\(s\) of 1/],
  ];
  for (const [ret, why] of cases) {
    const g = back(CLOSE, ret);
    assert.deepEqual([g.text, g.preserved], [CLOSE, true]);
    assert.match(String(g.reason), why);
  }
});

test('CG-3 with the setting off, and at any other round, nothing changes', () => {
  on('');
  assert.equal(back(CLOSE, 'X1 alone').text, 'X1 alone');
  on('true');
  for (const round of ['C1', 'D1', 'D2', 'D4']) assert.equal(back(CLOSE, 'short', round).text, 'short', round);
  assert.equal(back(CLOSE, '').text, CLOSE);
});

test('CG-4 the forms of a C block in the stored Closes are read; a sentence that names a link is not a block', () => {
  for (const head of ['## C1: a', '**C1**: a', 'C1 (LINK 1): a', 'C1 SUPPORTED', 'C1 SUPPORTED -- a', 'C1 remains. a', '### C1. a', 'C1 — a', 'LINK C1: a']) {
    assert.match(String(lostInReturnedClose(`${head}\nwords words`, 'words '.repeat(20))), /C1/, head);
  }
  assert.equal(lostInReturnedClose('C1 and C4 agree with it.', 'words '.repeat(20)), null);
  assert.equal(xLines('**X1** LINK 1 | a\n- X2 LINK 2 | b\nSee X1.'), 2);
});
