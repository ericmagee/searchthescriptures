/**
 * One entered line is narrowed under a heading that names no link; each side reads its own words.
 * Found in the debate of 12-29 11:04: "C3: NARROWED TO:" over the cure of one line narrowed the whole link.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase321_cure_line.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDebaterOpenEntriesBlock, type BadTestimonyDashboardState } from '../core/bad_testimony_dashboard.ts';
import { extractDeclaredNarrowedLinkIds } from '../core/verdict_ledger.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const NAMES = ['CURE_LINE_DEFENDER_ENABLED', 'CURE_LINE_CHALLENGER_ENABLED'];
function page(side: Side, on: string[], round: 3 | 4 = 4): string {
  const before = NAMES.map(n => process.env[n]);
  for (const n of NAMES) process.env[n] = String(on.includes(n));
  try {
    const p = side === 'DEFENDER' ? 'D' : 'C';
    const entry = { id: 'E1', side, status: 'OPEN', class: 'CLASS 1', link_id: `${p}3`, round: `${p}R1`, quote: 'a line of mine', count: 1, card: {} };
    return formatDebaterOpenEntriesBlock({ phase2_ledger: [entry] } as unknown as BadTestimonyDashboardState, side, round);
  } finally {
    NAMES.forEach((n, i) => (before[i] === undefined ? delete process.env[n] : (process.env[n] = before[i])));
  }
}
function holds(side: Side, letter: 'C' | 'D'): void {
  const own = `CURE_LINE_${side}_ENABLED`;
  const other: Side = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const words = `To narrow an entered line, write THE ENTERED LINE, NARROWED TO: and then the line as it now stands. The heading ${letter}3: NARROWED TO: or LINK 3: NARROWED TO: narrows the whole of that link.`;
  for (const round of [3, 4] as const) {
    const off = page(side, [], round);
    assert.ok(!off.includes('THE ENTERED LINE'));
    assert.equal(page(side, [own], round), off.replace(' A line laid again with none', () => ` ${words} A line laid again with none`));
  }
  assert.equal(page(other, [own]), page(other, []), 'the page of the other side does not change');
  const at = side === 'DEFENDER' ? 'CR' : 'DR';
  const read = (close: string) =>
    [...extractDeclaredNarrowedLinkIds({ CR1: 'DECLARED CHAIN:\nD1: a\nD2: b\nD3: c\nD4: d', DR1: 'DECLARED CHAIN:\nC1: a\nC2: b\nC3: c\nC4: d', [`${at}4`]: close }, side)].map(String);
  assert.deepEqual(read('THE ENTERED LINE, NARROWED TO: a lesser line'), []);
  assert.ok(read(`${letter}3: NARROWED TO: a lesser line`).some(x => x.includes(`${letter}3`)));
}

test('P321-1 DEFENDER: its own words, on its own page alone, and the heading they give narrows no link', () => holds('DEFENDER', 'D'));
test('P321-2 CHALLENGER: its own words, on its own page alone, and the heading they give narrows no link', () => holds('CHALLENGER', 'C'));
