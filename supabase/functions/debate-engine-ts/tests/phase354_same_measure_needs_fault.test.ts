/** A YES of the same-fault test binds the two weakest links only where its point names a fault; each seat by its own setting (Walls 21880, 21881). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkJudgeCodeViolations, findStatementVsGradePartings } from '../core/bad_testimony_dashboard.ts';

type Any = any;
const D = 'SAME_MEASURE_NEEDS_FAULT_DEFENDER_ENABLED', C = 'SAME_MEASURE_NEEDS_FAULT_CHALLENGER_ENABLED';
const PAIR = 'D3_vs_C5', CIRCULAR = 'A circular step: "the seed of David comes through her" is the claim of the link itself.';
type P = [fault: string, weakens: 'YES' | 'NO', grade: string];
const paired = (d: P, c: P): boolean => {
  const pt = (side: string, id: string, [fault, weakens]: P): Any => ({ side, point: 'WEAKEST', id, fault, round: side === 'DEFENDER' ? 'CR3' : 'DR3', line: 'a line', layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' }, same_test: { line: 'x', weakens, why: 'x' } });
  const link = (side: string, id: string, [, , status]: P): Any => ({ id, side, status, reason: status === 'STANDS' ? '' : CIRCULAR, is_keystone: false });
  const st = [pt('DEFENDER', 'D3', d), pt('CHALLENGER', 'C5', c)];
  const ledger: Any = { links: [link('DEFENDER', 'D3', d), link('CHALLENGER', 'C5', c)], statement_answers: [], concede_answers: [] };
  const first = findStatementVsGradePartings(st, ledger, {}).some((q: Any) => q.item_id === PAIR);
  assert.equal(checkJudgeCodeViolations({ seat: 'chatgpt', ledger, sealedStatement: st, rounds: {} } as Any).some((v: Any) => v.item_id === PAIR), first, 'the check of the sheet and the report on the judge agree');
  return first;
};
const set = (d: string, c: string): void => void Object.assign(process.env, { [D]: d, [C]: c });
const SEATS = [
  { side: 'CHALLENGER', on: ['', 'true'], other: ['true', ''], play: (failed: P, spared: P) => paired(spared, failed) },
  { side: 'DEFENDER', on: ['true', ''], other: ['', 'true'], play: (failed: P, spared: P) => paired(failed, spared) },
] as const;
const FAIL = 'UNFOOTED_L4';

for (const s of SEATS) test(`SM-1 a failed ${s.side} link is not sent back with a link of the other side whose point names no fault`, () => {
  const stored: [P, P] = [['CIRCULAR', 'NO', FAIL], ['NONE', 'YES', 'STANDS']];
  set('', '');
  assert.equal(s.play(...stored), true, 'as it was');
  set(s.other[0], s.other[1]);
  assert.equal(s.play(...stored), true, 'the setting of the other seat does not speak for it');
  set(s.on[0], s.on[1]);
  assert.equal(s.play(...stored), false);
  for (const [failed, spared, why] of [
    [['CIRCULAR', 'NO', FAIL], ['CIRCULAR', 'NO', 'STANDS'], 'the same fault on both'],
    [['CIRCULAR', 'YES', FAIL], ['NONE', 'NO', 'STANDS'], 'the failed link names a fault and says YES'],
    [['CIRCULAR', 'YES', FAIL], ['NONE', 'YES', 'STANDS'], 'both say YES, one names a fault'],
    [['CIRCULAR', 'NO', FAIL], ['CHANGED', 'YES', 'STANDS'], 'the standing link names a fault and says YES'],
  ] as [P, P, string][]) assert.equal(s.play(failed, spared), true, why);
  assert.equal(s.play(['NONE', 'YES', FAIL], ['NONE', 'YES', 'STANDS']), false, 'NONE on both');
  assert.equal(s.play(['CIRCULAR', 'NO', FAIL], ['NONE', 'NO', 'STANDS']), false, 'no YES');
  assert.equal(s.play(['CIRCULAR', 'NO', FAIL], ['NONE', 'YES', FAIL]), false, 'one grade');
  assert.equal(s.play(['CIRCULAR', 'NO', FAIL], ['NONE', 'YES', 'NARROWED_SPARED']), false, 'neither stands: the seat opposite to the YES');
  set('', '');
});
