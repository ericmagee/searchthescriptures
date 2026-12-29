/** Walls 19037 and 19049 D: the press on the seed of David, word for word, on the Oracle's Challenger pages and on no other. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildRoundUserPrompt, ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS as PRESS } from '../prompts/intake_prompts.ts';

const md5 = (t: string): string => createHash('md5').update(t).digest('hex');
const lines = PRESS.split('\n');
const at = (start: string): number => {
  const hits = lines.map((l, i) => (l.startsWith(start) ? i : -1)).filter(i => i >= 0);
  assert.equal(hits.length, 1, start);
  return hits[0];
};
const page = (k: string, isOracle: boolean, father = true): string =>
  buildRoundUserPrompt({ roundKey: k, topic: 'Did Christ have a biological father?', rounds: {}, isOracle, isBioFatherTopic: father, dpos: 'd', cpos: 'c', extras: {} } as any);

test('P191-1: each added text is the approved one by string (md5 of the Wall text) and stands under its own round line', () => {
  const r2 = at('ROUND 2:');
  assert.equal(md5(lines[r2 + 1]), 'b713882fb85aaed4cfc92a303441ca80');
  const r3 = at('ROUND 3:');
  assert.equal(md5(lines.slice(r3 + 1, r3 + 9).join('\n')), '9ae9d23dadff5e341bc775c549de273d');
  assert.equal(md5(lines[r3 + 9]), '1148f51a17d8640032aa9d95fe463bd3');
  const cl = at('CLOSE:');
  assert.equal(cl, r3 + 10);
  assert.equal(md5(lines[cl + 1]), 'ce1346fdd57ccce577bddd98e48b77b0');
});
test('P191-2: the lines that stood before stand unchanged and in order', () => {
  const r3 = at('ROUND 3:');
  const added = new Set([at('ROUND 2:') + 1, ...Array.from({ length: 9 }, (_, i) => r3 + 1 + i), at('CLOSE:') + 1]);
  assert.equal(md5(lines.filter((_, i) => !added.has(i)).join('\n')), 'e14e0e3cd6b7c8a5bbd5b18e099df48e');
});
// The Oracle as Challenger has its own prompt since 29 December 2026: tests/phase320_oracle_challenger_own_page.test.ts holds it.
test('P191-3: the Challenger prompt of the Oracle, restored 29 December 2026, does not hold it', () => {
  for (const k of ['C1', 'C2', 'C3', 'C4']) {
    assert.equal(page(k, true).includes('IT GRANTS THE SEED'), false, k);
    assert.equal(page(k, true, false).includes('IT GRANTS THE SEED'), false, k);
  }
});
test('P191-4: no plain page and no Defender page reads it', () => {
  for (const k of ['D1', 'D2', 'D3', 'D4', 'C1', 'C2', 'C3', 'C4']) assert.equal(page(k, false).includes('IT GRANTS THE SEED'), false, k);
  for (const k of ['D1', 'D2', 'D3', 'D4']) assert.equal(page(k, true).includes(PRESS.trim().split('\n')[0]), false, k);
});
