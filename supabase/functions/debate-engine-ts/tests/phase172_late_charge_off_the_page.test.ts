import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentBadTestimonyReportJson,
  collectPageNumberedItems,
  formatDashboardPartABlock,
  renderStudentBadTestimonyReportSection,
  resolveBadTestimonyDashboardConfig,
} from '../core/bad_testimony_dashboard.ts';

const LATE = 'Joseph is the man whose body gave the child';
const EARLY = 'the law of the land made him the father';
const entry = (num: number, side: string, status: string, quote: string, more: object = {}) => ({
  num, side, round: side === 'DEFENDER' ? 'CR2' : 'DR2', class: 'CLASS 1', link_id: null, status, count: status === 'NOT_SHOWN' ? 0 : 1, quote,
  card: { establishment: '' }, laid_in_rounds: [side === 'DEFENDER' ? 'CR2' : 'DR2'], ...more,
});
const state = (side: string, lateStatus = 'NOT_SHOWN', facts: string[] = []): any => ({
  enabled: true, status: 'COMPLETED', warnings: [], final_entries: [],
  config: resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true, acknowledgmentEnabled: true, studentViewEnabled: true } as any),
  keystone_grants_entries: [
    { side: 'DEFENDER', keystone_num: 1, keystone_id: 'D1', keystone_line: 'He had a father', grants: [], other_side_called_grants: [], later_restated_keystone_lines: [], opponent_contradiction_charges: [], other_link_charges: [], asked_off_page: [] },
    { side: 'CHALLENGER', keystone_num: 2, keystone_id: 'C1', keystone_line: 'He had no father', grants: [], other_side_called_grants: [], later_restated_keystone_lines: [], opponent_contradiction_charges: [], other_link_charges: [], asked_off_page: [] },
  ],
  phase2_ledger: [entry(1, side, lateStatus, LATE), entry(2, side, 'OPEN', EARLY)],
  facts_marked_not_stated: facts,
});

for (const side of ['DEFENDER', 'CHALLENGER']) {
  test(`P172-1 ${side}: a line questioned after the last round has no number and no line on the judges' page`, () => {
    const st = state(side);
    const page = formatDashboardPartABlock(st) as string;
    assert.ok(!page.includes(LATE));
    assert.ok(!page.includes('NOT SHOWN |'));
    assert.ok(page.includes(EARLY), 'a charge that the side could answer stays');
    const nums = collectPageNumberedItems(st).required_for_judges.map((i: any) => i.text);
    assert.ok(!nums.some((t: string) => t.includes(LATE)));
    assert.ok(nums.some((t: string) => t.includes(EARLY)));
  });

  test(`P172-2 ${side}: the same fact does not come back under the facts marked not stated; another fact does`, () => {
    const page = formatDashboardPartABlock(state(side, 'NOT_SHOWN', [`${side}: ${LATE}`, `${side}: a wholly other matter altogether`])) as string;
    assert.ok(!page.includes(LATE));
    assert.ok(page.includes('a wholly other matter altogether'));
  });

  test(`P172-3 ${side}: the saved report keeps the line, and names no fault`, () => {
    const st = state(side);
    const item = (buildStudentBadTestimonyReportJson(st) as any).items[0];
    assert.equal(item.quote, LATE);
    assert.equal(item.second_line, 'This line was questioned after the last round. The side had no turn to answer it, and nothing is counted for it.');
    assert.equal(item.fault_line, null);
    const text = renderStudentBadTestimonyReportSection(st);
    assert.equal(text.split('What is wrong with it:').length, 2, 'only the open line is called wrong');
  });

  test(`P172-4 ${side}: every other state is printed as before`, () => {
    for (const status of ['OPEN', 'WITHDRAWN', 'NARROWED', 'LAYERS_SHOWN']) {
      assert.ok((formatDashboardPartABlock(state(side, status)) as string).includes(LATE), status);
    }
  });

  test(`P172-5 ${side}: the report says how many lines were left off, for each side, also where there is none`, () => {
    const label = side === 'DEFENDER' ? 'Defender' : 'Challenger';
    const text = renderStudentBadTestimonyReportSection(state(side));
    assert.ok(text.includes(`${label}, lines questioned after the last round and not shown to the judges: 1`));
    const other = side === 'DEFENDER' ? 'Challenger' : 'Defender';
    assert.ok(text.includes(`${other}, lines questioned after the last round and not shown to the judges: 0`));
    assert.ok(renderStudentBadTestimonyReportSection(state(side, 'OPEN')).includes(`${label}, lines questioned after the last round and not shown to the judges: 0`));
    const none = renderStudentBadTestimonyReportSection({ ...state(side), phase2_ledger: undefined });
    assert.ok(none.includes('lines questioned after the last round: not counted, this debate holds no ledger'));
    assert.ok(!none.includes('not shown to the judges'));
  });
}
