/**
 * In the reason of a grade, a round's words beside a verse are not checked as the words of that verse (Walls 20486
 * item 4, 20487 item 5). By the count of 20486, 28 of 28 such charges in 11 debates were false.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateJudgeLedger } from '../core/verdict_ledger.ts';

const LUKE = 'Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.';
const KJV: Record<string, string> = { 'luke 2:48': LUKE, 'romans 1:3': 'which was made of the seed of David according to the flesh;' };
const check = (verse: string, quoted: string): any =>
  (KJV[verse.toLowerCase()] || '').includes(quoted.replace(/^"|"$/g, '')) ? 'OK' : 'MISMATCH';
const L1 = `Luke 2:48 "${LUKE}"`;
const L3 = `Romans 1:3 "${KJV['romans 1:3']}"`;

const charges = (kind: 'link' | 'press', side: 'DEFENDER' | 'CHALLENGER', o: { reason?: string; l1?: string; l3?: string }): number => {
  const link = side === 'DEFENDER' ? 'D1' : 'C1';
  const row = { reason: o.reason || 'plain words', layers: { l1: o.l1 || L1, l2: 'NOT LAID', l3: o.l3 || L3, l4: 'The rows carry the link.' } };
  const plain = { reason: 'plain words', layers: { l1: L1, l2: 'NOT LAID', l3: L3, l4: 'The rows carry the link.' } };
  const ledger: any = {
    links: [{ id: link, side, status: 'STANDS', ...(kind === 'link' ? row : plain) }],
    answer_checks: [],
    collisions: [{ id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Luke 2:48', grade: 'STANDS', ...(kind === 'press' ? row : plain) }],
  };
  const rounds = { CR1: 'D1', DR1: 'C1' };
  return validateJudgeLedger(ledger, rounds, check, undefined, { checkStandsKjv: true }).defects.filter(d => d.code === 'KJV_MISMATCH').length;
};

for (const kind of ['link', 'press'] as const) {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const at = `${side} ${kind}`;
    test(`${at}: a tag between the verse and the quotation`, () => {
      assert.equal(charges(kind, side, { reason: 'Luke 2:48: [CR3] "Mary names him his father to his face."' }), 0);
      assert.equal(charges(kind, side, { reason: 'Luke 2:48 [DR3] \u201Cthe word is one of household\u201D' }), 0);
    });
    test(`${at}: a verse that ends a quotation, with the tag inside the words taken`, () => {
      assert.equal(charges(kind, side, { reason: '[CR3] "Mary says so at Luke 2:48". 36 [DR3] "the word is one of household"' }), 0);
    });
    test(`${at}: a misquoted verse without a tag is charged`, () => {
      assert.equal(charges(kind, side, { reason: 'Luke 2:48 "thy guardian and I have sought thee"' }), 1);
      assert.equal(charges(kind, side, { reason: '"thy guardian and I have sought thee" (Luke 2:48)' }), 1);
    });
    test(`${at}: a misquoted verse before a tagged quotation is charged`, () => {
      assert.equal(charges(kind, side, { reason: 'Luke 2:48 "thy guardian and I have sought thee", as [CR3] "she names him" lays it' }), 1);
    });
    test(`${at}: a right quotation is not charged`, () => {
      assert.equal(charges(kind, side, { reason: 'Luke 2:48 "thy father and I have sought thee sorrowing"' }), 0);
    });
    test(`${at}: Layer 1 and Layer 3 are checked as before, tag or no tag`, () => {
      assert.equal(charges(kind, side, { l1: 'Luke 2:48 [CR3] "thy guardian and I have sought thee"' }), 1);
      assert.equal(charges(kind, side, { l3: 'Romans 1:3 [CR3] "made of the line of David"' }), 1);
    });
  }
}
