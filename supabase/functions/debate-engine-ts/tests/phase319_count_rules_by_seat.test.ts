/**
 * Each seat is counted by its own record of rules (Walls 20904 C, 20924 2, 20926 B 2). Today both hold the same values, and
 * a rule changed in one record moves nothing of the other seat, in the count, the link summary or the standing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGER_COUNT_RULES } from '../core/count_rules_challenger.ts';
import { DEFENDER_COUNT_RULES } from '../core/count_rules_defender.ts';
import { deriveSeatOutcome } from '../core/verdict_ledger.ts';

type Any = any;
const LAYERS = { l1: 'Genesis 1:1 "In the beginning"', l2: 'x', l3: 'y', l4: 'z' };
/** Five links a side, the fifth the keystone, one press on each: link 1 broken, 2 undecided, 3 and 4 narrowed; `more` sets a status. */
function sheet(more: Record<string, string> = {}): Any {
  const sides = [['DEFENDER', 'D'], ['CHALLENGER', 'C']];
  return {
    links: sides.flatMap(([side, x]) => [1, 2, 3, 4, 5].map(n => ({ id: `${x}${n}`, side, status: more[`${x}${n}`] || (n === 3 || n === 4 ? 'NARROWED_SPARED' : 'STANDS'), is_keystone: n === 5, layers: LAYERS }))),
    collisions: sides.flatMap(([side, x]) => [1, 2, 3, 4, 5].map(n => ({
      id: `P${x}${n}`, target_side: side, verse: 'Acts 2:30', def_link: x === 'D' ? `D${n}` : null, chal_link: x === 'C' ? `C${n}` : null,
      grade: n === 1 ? `${side}_LINK_BROKEN` : n === 2 ? 'UNDERDETERMINED' : 'STANDS', layers: LAYERS }))),
    answer_checks: [], concede_answers: [],
  };
}
const seat = (d: Any, side: string): Any => side === 'DEFENDER' ? [d.def_breakdown, d.def_links_summary, d.def_chain_failed] : [d.chal_breakdown, d.chal_links_summary, d.chal_chain_failed];
const RECORDS: Any = { DEFENDER: DEFENDER_COUNT_RULES, CHALLENGER: CHALLENGER_COUNT_RULES };

test('CRS-1 both records hold the same values, save the seat itself and the Challenger line CK', () => {
  const { side: _a, brokenGrade: g1, linkOf: l1, ownKeystoneLineCountsOnce: k1, ...d } = DEFENDER_COUNT_RULES;
  const { side: _b, brokenGrade: g2, linkOf: l2, ownKeystoneLineCountsOnce: k2, ...c } = CHALLENGER_COUNT_RULES;
  assert.deepEqual(d, c);
  assert.deepEqual([g1, g2, k1, k2], ['DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN', false, true]);
  const both = { def_link: 'D1', chal_link: 'C1' };
  assert.deepEqual([l1(both), l2(both)], ['D1', 'C1']);
});

test('CRS-2 the two seats are counted alike today', () => {
  const d = deriveSeatOutcome(sheet()) as Any;
  assert.deepEqual([d.def_breakdown.total, d.chal_breakdown.total], [1, 1]);
  assert.deepEqual([d.def_links_summary.open_links, d.chal_links_summary.open_links], [['D2'], ['C2']]);
  assert.deepEqual([d.def_chain_failed, d.chal_chain_failed], [false, false]);
});

test('CRS-3 a rule changed in the record of one seat moves that seat and nothing of the other', () => {
  const changes: Any[] = [
    { narrowingsAllowed: 1 }, { failedLinksThatFailTheChain: 1 }, { undecidedGrades: [] }, { brokenGrade: 'NONE' },
    { countsAs: { NARROWED_SPARED: 'conceded' } }, { unfinishedGrades: ['', 'UNREADABLE', 'NOT_ENTERED', 'STANDS'] },
  ];
  for (const [side, rest] of [['DEFENDER', 'CHALLENGER'], ['CHALLENGER', 'DEFENDER']]) {
    for (const change of changes) {
      const before = deriveSeatOutcome(sheet()) as Any;
      const was = { ...RECORDS[side] };
      let after: Any;
      try { Object.assign(RECORDS[side], change); after = deriveSeatOutcome(sheet()); } finally { Object.assign(RECORDS[side], was); }
      const name = `${side} ${JSON.stringify(change)}`;
      assert.notDeepEqual(seat(after, side), seat(before, side), name);
      // The keystone line prints HELD for the side that won, so it follows the result; the count itself stays.
      const count = (d: Any): Any => { const [bd, { keystone_status: _k, ...links }, failed] = seat(d, rest); return [bd, links, failed]; };
      assert.deepEqual(count(after), count(before), name);
      assert.deepEqual(seat(deriveSeatOutcome(sheet()), side), seat(before, side));
    }
  }
});
