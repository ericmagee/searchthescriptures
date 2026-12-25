import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateConcedeAnswersVsAcknowledgment } from '../core/bad_testimony_dashboard.ts';

const NAME = 'OVERRIDE_HELD_TO_ENTERED_LINES_ENABLED';
function withSwitch(value: string | undefined, fn: () => void): void {
  const old = process.env[NAME];
  if (value === undefined) delete process.env[NAME]; else process.env[NAME] = value;
  try { fn(); } finally { if (old === undefined) delete process.env[NAME]; else process.env[NAME] = old; }
}
const l = { l1: 'Acts 2:30 "x"', l2: 'G3751 x', l3: 'Luke 1:42 "x"', links: { l1: 'a b c', l2: 'a b c', l3: 'a b c' }, l4: 'z' };
const run = (side: 'DEFENDER' | 'CHALLENGER', id: string, r: string, entered: string, other: string, source = 'KEYSTONE_SELF_CONCEDE') => {
  const row = { num: 37, side, link_id: id, count: 3, status: 'WITHDRAWN', quote: 'another line of that side', round: r, class: 'CLASS 1' } as any;
  const ec = source === 'KEYSTONE_SELF_CONCEDE' ? { side, id, source, page_line_nums: [8] } : { side, id, source, line_nums: [37] };
  return validateConcedeAnswersVsAcknowledgment(
    [{ id, answer: 'OVERRIDE', layers: l, lines: [] } as any],
    [{ num: 8, against: entered, layers: l }, { num: 37, against: other, layers: l }] as any, [ec as any], [row], null,
  ).defects;
};

test('EL-1: a YES on another charged line of the link does not send back an OVERRIDE of the keystone; a YES on the entered line does', () => {
  for (const [side, id, r] of [['DEFENDER', 'D5', 'CR3'], ['CHALLENGER', 'CK', 'DR3']] as const) {
    withSwitch('true', () => {
      assert.deepEqual(run(side, id, r, 'NO', 'YES'), [], side);
      const d = run(side, id, r, 'YES', 'NO');
      assert.deepEqual(d.map(x => x.code), ['OVERRIDE_CONFLICTS_WITH_ACK_YES'], side);
      assert.match(d[0].reason, /line\(s\) \[8\]/);
      assert.equal(d[0].send_line, undefined);
    });
    withSwitch(undefined, () => {
      const d = run(side, id, r, 'NO', 'YES');
      assert.deepEqual(d.map(x => x.code), ['OVERRIDE_CONFLICTS_WITH_ACK_YES'], side);
    });
  }
});

test('EL-2: an OVERRIDE of a concede by count is still held against the lines that make the count', () => {
  for (const [side, id, r] of [['DEFENDER', 'D3', 'CR3'], ['CHALLENGER', 'C2', 'DR3']] as const) {
    withSwitch('true', () => {
      assert.match(run(side, id, r, 'NO', 'YES', 'COUNT')[0].reason, /line\(s\) \[37\]/);
      assert.deepEqual(run(side, id, r, 'YES', 'NO', 'COUNT'), []);
    });
  }
});
