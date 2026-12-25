/** The quoted answer of an ANSWER CHECK is the graded side's own (Wall 18922 B). Shape: the reply on V24, debate of 12-20 20:29. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateJudgeLedger } from '../core/verdict_ledger.ts';

const D = 'The sign is given to the house of David, and "virgin" stands at [DR3]\'s own verse.';
const C = 'The row says "knew her not till", so it bounds the not-knowing at the birth.';
const rounds = {
  CR1: '## DECLARED CHAIN\n1. No man begot the child.\n## LINK D1\n[L4] Footed.', CR3: `ANSWER: Matthew 1:25 -- D2 --\n[L4] **${D}**`,
  DR1: '## DECLARED CHAIN\n1. Joseph begot the child.\n## LINK C1\n[L4] Footed.', DR4: `ANSWER: Matthew 1:25 -- C2 --\n[L4] ${C.replace('"knew', '\u201cknew').replace('till"', 'till\u201d')}`,
};
for (const [side, own, other, chain, tag] of [['DEFENDER', D, C, 'No man begot the child.', 'CR3'], ['CHALLENGER', C, D, 'Joseph begot the child.', 'DR4']] as const) {
  const found = (quoted_answer: string | undefined, grade = 'MISSES', r: any = rounds) =>
    validateJudgeLedger({ links: [], collisions: [], answer_checks: [{ id: 'V1', side, verse: 'Matthew 1:25', grade, quoted_answer }] } as any, r)
      .defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').map(d => d.reason);

  test(`P178-1 ${side}: words of the other side, of the declared chain or of nobody go back, under either grade`, () => {
    const line = `V1 quoted_answer is not found verbatim in ${side}'s non-conclusion rounds`;
    for (const grade of ['MEETS', 'MISSES']) for (const q of [other, chain, 'Words that nobody wrote.']) assert.deepEqual(found(q, grade), [line], `${grade} ${q}`);
  });
  test(`P178-2 ${side}: the side's own words pass, with or without their round tag; no quote is no fault`, () => {
    for (const q of [own, `[${tag}] "${own}"`, `${tag}: ${own}`, own.slice(4, 40), '', 'NONE', undefined]) assert.deepEqual(found(q), [], String(q));
    assert.deepEqual(found(own, 'MISSES', {}), [], 'no rounds, nothing to compare');
  });
}
