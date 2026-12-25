/** Wall 19102 E 1: a finished reply whose last closing brackets stand in the wrong order is read. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { closeInOrder, extractDashboardJsonObject } from '../core/bad_testimony_dashboard.ts';

const HEAD = '{"items":[],"violations":[{"id":"C2","layers":{"l1":"x","l4":"a \\"quote\\" with ]} in it."';

test('P192-1: the stored shape "}]}]} is read, and the words stand unchanged', () => {
  const right = JSON.parse(HEAD + '}}]}');
  assert.deepEqual(extractDashboardJsonObject(HEAD + '}]}]}'), right);
  assert.deepEqual(extractDashboardJsonObject('```json\n' + HEAD + '}]}]}\n```'), right);
  assert.equal(right.violations[0].layers.l4, 'a "quote" with ]} in it.');
});
test('P192-2: a valid reply is read as before', () => {
  assert.deepEqual(extractDashboardJsonObject('{"a":[1,{"b":2}]}'), { a: [1, { b: 2 }] });
});
test('P192-3: a reply that was cut off, or broken elsewhere, is still not read', () => {
  for (const t of [HEAD, HEAD + '}', HEAD + '}}]', HEAD.slice(0, -4), '{"a":[1},"b":[2]}]}', '{"a" 1}]}', 'no object here', '']) {
    assert.equal(extractDashboardJsonObject(t), null, t);
  }
  assert.equal(closeInOrder(HEAD + '}}'), null);
});
