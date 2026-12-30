/** Wall 18565 R7 and R5, 18573 R10: three repairs of the record, both sides alike. */
import test from 'node:test';
import assert from 'node:assert/strict';

import { checkJudgeCodeViolations, extractDashboardSignOffFromReply, findStatementVsGradePartings, validateConcedeAnswersVsAcknowledgment } from '../core/bad_testimony_dashboard.ts';
import { latestWithdrawalOf, storedAnswerNums, withdrawalLine, withoutChargesNotAsked } from '../core/record_repairs.ts';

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
      links: [{ id: `${p}1`, side, status: grade }, { id: `${q}1`, side: other, status: otherGrade, reason: 'SHOWN: [L1]; NOT SHOWN: [L2], [L3].' }],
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

test('RR-2: the latest line that withdraws and quotes the entered line is named; an earlier one, a grant, or another line is not', () => {
  for (const r of ['CR', 'DR']) {
    const entered = { round: `${r}3`, line: 'It is sonship to David, which by my inference comes through Mary (Luke 1:42).' };
    const g = (num: number, n: number, quote: string) => ({ num, round: `${r}${n}`, quote });
    const quoteIt = 'I also withdraw "which by my inference comes through Mary".';
    withSwitch('KEYSTONE_LATEST_WITHDRAWAL_ENABLED', 'true', () => {
      assert.equal(latestWithdrawalOf(entered, [g(2, 2, quoteIt), g(9, 4, quoteIt), g(11, 4, 'I grant "which by my inference comes through Mary".')])?.num, 9);
      assert.equal(latestWithdrawalOf(entered, [g(2, 2, quoteIt)]), null);
      assert.equal(latestWithdrawalOf(entered, [g(9, 4, 'I withdraw "her words reach any man at all".'), g(10, 4, 'I withdraw "Mary".')]), null);
    });
    // Wall 18616 B: a refusal, a withdrawal of other words, and a request of the other side are named by none.
    const words = '"which by my inference comes through Mary"';
    withSwitch('KEYSTONE_LATEST_WITHDRAWAL_ENABLED', 'true', () => {
      for (const no of [
        `I withdraw nothing: ${words} stands.`,
        `I withdraw "A maid knows no man". I keep ${words}.`,
        `I withdraw "A maid knows no man." I keep ${words}.`,
        `You ask that I withdraw ${words}. I refuse.`,
        `You ask that I withdraw ${words}. It stands on two rows.`,
        `${words} is what I hold. I withdraw "A maid knows no man".`,
        `I withdraw ${words}? I do not.`,
      ]) assert.equal(latestWithdrawalOf(entered, [g(9, 4, no)]), null, no);
      const yes = `**[${r}3] "This is my inference that Mary is of David's line." I withdraw it.** I also withdraw what hangs on it: "So David's seed reaches him through her" and ${words}. I withdraw as well the route through a mother that I offered in [${r}2]. I will not lay any of them again.`;
      const hit = latestWithdrawalOf(entered, [g(10, 4, yes)]);
      assert.equal(hit?.num, 10);
      assert.ok(withdrawalLine(hit!).startsWith('FOR INFORMATION, line 10: that side later wrote of these words. ['));
      assert.doesNotMatch(withdrawalLine(g(10, 4, 'x')), /withdr/);
    });
    withSwitch('KEYSTONE_LATEST_WITHDRAWAL_ENABLED', 'false', () => assert.equal(latestWithdrawalOf(entered, [g(9, 4, quoteIt)]), null));
  }
});

test('RR-3: a charge answered in the first request is not written as passed over; one that was not answered still is', () => {
  const charge = (num: number, quote: string) => ({ num, round: 'DR2', rounds: ['DR2'], quote, verified_source_lines: [] });
  for (const side of ['DEFENDER', 'CHALLENGER']) {
    const state: any = {
      enabled: true, final_entries: [],
      config: { partAEnabled: true, partAKeystonePrompt: 'x', keystoneQuestionPrompt: 'x', signOffRetryPrompt: '' },
      keystone_grants_entries: [{
        side, keystone_id: 'D5', keystone_num: 1, keystone_line: 'k', grants: [], other_side_called_grants: [],
        later_restated_keystone_lines: [], other_link_charges: [],
        opponent_contradiction_charges: [charge(23, 'the first charge of the other side in whole words'), charge(24, 'the second charge of the other side in whole words')],
      }],
    };
    const read = (nums: number[]) => extractDashboardSignOffFromReply('{"links":[]}', 'sol', 'blind_judge', 'm', 'PANEL_JUDGING', state, false, 'PART_A', nums);
    if (read([]).required_entry_ids.length === 0) assert.fail('the fixture must require both charges');
    assert.deepEqual(read([]).missing_entry_ids, ['CHARGE 23', 'CHARGE 24']);
    assert.deepEqual(read([23]).missing_entry_ids, ['CHARGE 24']);
    const both = read([23, 24]);
    assert.deepEqual([both.status, both.missing_entry_ids, both.passed_over_lines], ['SIGNED_OFF', [], []]);
  }
  withSwitch('SIGNOFF_READS_STORED_ANSWERS_ENABLED', 'true', () => assert.deepEqual(storedAnswerNums([{ num: 23 }]), [23]));
  withSwitch('SIGNOFF_READS_STORED_ANSWERS_ENABLED', 'false', () => assert.deepEqual(storedAnswerNums([{ num: 23 }]), []));
});

test('RR-4: a charge Final Oversight was not asked for is NOT ASKED; one it was asked for and left out is still passed over', () => {
  const rec = (missing: string[]) => ({
    required_entry_ids: ['CHARGE 44', 'CHARGE 45'], missing_entry_ids: missing, passed_over_lines: ['Line 5 (CHALLENGER [DR1])', 'CHARGE 44 (CHALLENGER [CR3])'],
    status: 'PASSED_OVER', reviewed: false, note: 'x',
  });
  withSwitch('SIGNOFF_READS_STORED_ANSWERS_ENABLED', 'true', () => {
    const none = withoutChargesNotAsked(rec(['CHARGE 44', 'CHARGE 45']), [6, 7]);
    assert.deepEqual([none.status, none.missing_entry_ids, none.required_entry_ids, none.passed_over_lines, none.reviewed], ['DELIVERED', [], [], [], false]);
    assert.match(none.note, /^NOT ASKED: CHARGE 44, CHARGE 45/);
    const one = withoutChargesNotAsked(rec(['CHARGE 44', 'CHARGE 45']), [44]);
    assert.deepEqual([one.status, one.missing_entry_ids], ['PASSED_OVER', ['CHARGE 44']]);
    assert.match(one.note, /missing=\[CHARGE 44\]\. NOT ASKED: CHARGE 45/);
    const answered = withoutChargesNotAsked(rec(['CHARGE 45']), [44]);
    assert.deepEqual([answered.status, answered.reviewed, answered.required_entry_ids], ['SIGNED_OFF', true, ['CHARGE 44']]);
    assert.equal(withoutChargesNotAsked(rec(['CHARGE 44']), [44, 45, 5]).status, 'PASSED_OVER');
    assert.deepEqual(withoutChargesNotAsked(rec(['CHARGE 44']), null), rec(['CHARGE 44']));
  });
  withSwitch('SIGNOFF_READS_STORED_ANSWERS_ENABLED', 'false', () => assert.deepEqual(withoutChargesNotAsked(rec(['CHARGE 44']), [5]), rec(['CHARGE 44'])));
});

test('RR-5: a keystone conceded by count and by its own words is held against both kinds of lines', () => {
  const l = { l1: 'Acts 2:30 "x"', l2: 'G3751 x', l3: 'Luke 1:42 "x"', links: { l1: 'a b c', l2: 'a b c', l3: 'a b c' }, l4: 'z' };
  for (const { side, p } of SIDES) {
    const row = { num: 37, side, link_id: `${p}5`, count: 3, status: 'WITHDRAWN', quote: 'a counted line', round: `${p === 'D' ? 'CR' : 'DR'}3`, class: 'CLASS 1' } as any;
    const codes = (answer: string, own: string, counted: string, both = true) =>
      validateConcedeAnswersVsAcknowledgment(
        [{ id: `${p}5`, answer, layers: l, lines: [] } as any], [{ num: 8, against: own, layers: l }, { num: 37, against: counted, layers: l }] as any,
        [{ side, id: `${p}5`, source: 'COUNT', line_nums: [37], ...(both ? { page_line_nums: [8] } : {}) }], [row], null, 'judge', true, // the first sheet: a kept AGREE is charged by no later check
      ).defects.map(d => d.code);
    withSwitch('CONCEDE_BY_BOTH_KEEPS_OWN_WORDS_ENABLED', 'true', () => {
      assert.deepEqual(codes('OVERRIDE', 'YES', 'NO'), ['OVERRIDE_CONFLICTS_WITH_ACK_YES'], side);
      assert.deepEqual(codes('OVERRIDE', 'NO', 'YES'), ['OVERRIDE_CONFLICTS_WITH_ACK_YES'], side);
      assert.deepEqual(codes('OVERRIDE', 'NO', 'NO'), [], side);
      assert.deepEqual(codes('AGREE', 'YES', 'NO'), [], side);
      assert.deepEqual(codes('AGREE', 'YES', 'NO', false), ['AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'], side);
    });
    withSwitch('CONCEDE_BY_BOTH_KEEPS_OWN_WORDS_ENABLED', 'false', () => {
      assert.deepEqual(codes('OVERRIDE', 'YES', 'NO'), [], side);
      assert.deepEqual(codes('AGREE', 'YES', 'NO'), ['AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'], side);
    });
  }
});
