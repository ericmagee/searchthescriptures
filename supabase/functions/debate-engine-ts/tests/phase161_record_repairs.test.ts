/** Wall 18565 R7 and R5, 18573 R10: three repairs of the record, both sides alike. */
import test from 'node:test';
import assert from 'node:assert/strict';

import { checkJudgeCodeViolations, findStatementVsGradePartings } from '../core/bad_testimony_dashboard.ts';

const SIDES = [
  { side: 'DEFENDER' as const, p: 'D', other: 'CHALLENGER' as const, q: 'C' },
  { side: 'CHALLENGER' as const, p: 'C', other: 'DEFENDER' as const, q: 'D' },
];
function withSwitch(name: string, value: string, fn: () => void): void {
  const before = process.env[name];
  process.env[name] = value;
  try { fn(); } finally { if (before === undefined) delete process.env[name]; else process.env[name] = before; }
}
const layers = { l1: 'x', l2: 'x', l3: 'x', l4: 'x' };
const point = (side: string, id: string, fault: string) =>
  ({ side, point: 'WEAKEST', id, fault, round: 'CR3', line: 'x', same_test: { line: 'x', weakens: 'NO', why: 'x' }, layers }) as any;

test('RR-1: a link entered conceded and graded CONCEDED is no violation; without the entry, or graded otherwise, it still is', () => {
  for (const { side, p, other, q } of SIDES) {
    const st = [point(side, `${p}1`, 'CIRCULAR'), point(other, `${q}1`, 'CIRCULAR')];
    const ledger = (grade: string, otherGrade = 'UNFOOTED_L4'): any => ({
      links: [{ id: `${p}1`, side, status: grade }, { id: `${q}1`, side: other, status: otherGrade }],
      answer_checks: [], collisions: [], statement_answers: [],
    });
    const entered = [{ side, id: `${p}1`, source: 'COUNT' as const }];
    const kinds = (grade: string, e: any[], otherGrade?: string) =>
      checkJudgeCodeViolations({ seat: 'sol', ledger: ledger(grade, otherGrade), sealedStatement: st, enteredConcededLinks: e })
        .map(v => v.kind).filter(k => /fault/.test(k));
    withSwitch('ENTERED_CONCEDE_SETTLES_FAULT_ENABLED', 'true', () => {
      assert.deepEqual(kinds('CONCEDED', entered), []);
      assert.deepEqual(findStatementVsGradePartings(st, ledger('CONCEDED'), undefined, entered), []);
      // The entry excuses the entered link only (W4, Wall 18592 B).
      assert.ok(kinds('CONCEDED', entered, 'STANDS').includes('one_fault_two_measures'));
      assert.ok(findStatementVsGradePartings(st, ledger('CONCEDED', 'STANDS'), undefined, entered).some(d => d.item_id.includes('_vs_')));
      assert.ok(!kinds('CONCEDED', entered, 'CONCEDED').includes('one_fault_two_measures'));
      assert.deepEqual(kinds('CONCEDED', []), ['statement_fault_grade_mismatch', 'one_fault_two_measures']);
      assert.ok(kinds('STANDS', entered).includes('statement_fault_grade_mismatch'));
      assert.equal(findStatementVsGradePartings(st, ledger('STANDS'), undefined, entered).length, 2);
    });
    withSwitch('ENTERED_CONCEDE_SETTLES_FAULT_ENABLED', 'false', () =>
      assert.deepEqual(kinds('CONCEDED', entered), ['statement_fault_grade_mismatch', 'one_fault_two_measures']));
  }
});
