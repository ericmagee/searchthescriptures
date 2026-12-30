/** The code that sets closing marks right knows each field of a sheet that holds objects: one `}` too many after such a field is mended (12-30, Spark 1.3; Wall 21748 C). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstFault, mendSheet } from '../core/sheet_mend.ts';

const LAYERS = '"layers":{"l1":"a","l2":"b","l3":"c","links":{"l1":"a","l2":"b"},"l4":"d"}';
const FIELDS: Record<string, string> = {
  weighed: '[{"side":"DEFENDER","pressed_verse":"Matthew 1:25","round":"CR3","row":"Matthew 1:23","words":"w"},{"side":"CHALLENGER","pressed_verse":"Matthew 1:25","round":"DR4","row":"Matthew 1:24","words":"w"}]',
  rows_answered: '[{"rows":["Matthew 1:25","Matthew 1:24"],"answer":"a"},{"rows":["Matthew 1:18"],"answer":"b"}]',
  miss_ground: '{"link_words":"a","case":"WITHDRAWN","press_words":"b","answer_words":"c","withdrawal":"d","not_shown":"e"}',
};
const sheet = (field: string, extra: string): string =>
  `{"links":[{"id":"D1","side":"DEFENDER","status":"STANDS",${LAYERS}}],"answer_checks":[],"collisions":[{"id":"P7","def_link":null,"chal_link":"C3","verse":"Matthew 1:25","${field}":${FIELDS[field]}${extra},"grade":"STANDS",${LAYERS},"reason":"r"},{"id":"P8","grade":"STANDS",${LAYERS}}]}`;

for (const field of Object.keys(FIELDS))
  test(`SM-1 a sheet with \`${field}\` reads whole, and one closing mark too many after it is taken out`, () => {
    assert.equal(firstFault(sheet(field, '')), null);
    const m = mendSheet(sheet(field, '}'));
    assert.deepEqual(JSON.parse(m!.text), JSON.parse(sheet(field, '')));
    assert.deepEqual(m!.marks.map(x => [x.change, x.mark, x.item]), [['TAKEN OUT', '}', 'P7']]);
  });

test('SM-2 the statement with `same_test` and the row shown for a "MEETS" are known too; a key of another form is still a fault', () => {
  const st = (x: string): string => `{"statement":[{"side":"DEFENDER","point":"WEAKEST","id":"D4","fault":"NONE","same_test":{"line":"a","weakens":"NO","why":"b"}${x},${LAYERS}}]}`;
  assert.equal(firstFault(st('')), null);
  assert.deepEqual(JSON.parse(mendSheet(st('}'))!.text), JSON.parse(st('')));
  assert.equal(firstFault(`{"answer_checks":[{"id":"V1","grade":"MEETS","shown":[{"part":"a","verse":"b","words":"c","means":"d"}]}]}`), null);
  assert.equal(firstFault(sheet('weighed', '').replace('"round":"CR3"', '"grade":"CR3"'))?.kind, 'PLACE');
});

test('SM-3 the same slip in two long items is mended in both, though the readings for two marks at one place run out (Wall 21755)', () => {
  const rows = Array.from({ length: 14 }, (_, n) => `{"side":"DEFENDER","pressed_verse":"Matthew 1:25","round":"CR3","row":"Matthew 1:${n + 1}","words":"w${n}"}`).join(',');
  const item = (id: string, extra: string): string =>
    `{"id":"${id}","verse":"Matthew 1:16","weighed":[${rows}],"grade":"STANDS",${LAYERS},"rows_answered":[{"rows":["Matthew 1:16","Luke 2:48"],"answer":"a"}]${extra},"reason":"r"}`;
  const long = (extra: string): string => `{"links":[],"answer_checks":[],"collisions":[${item('P5', extra)},${item('P6', '')},${item('P8', extra)}]}`;
  assert.equal(firstFault(long('')), null);
  const m = mendSheet(long('}'));
  assert.deepEqual(JSON.parse(m!.text), JSON.parse(long('')));
  assert.deepEqual(m!.marks.map(x => [x.change, x.mark, x.item]), [['TAKEN OUT', '}', 'P5'], ['TAKEN OUT', '}', 'P8']]);
});
