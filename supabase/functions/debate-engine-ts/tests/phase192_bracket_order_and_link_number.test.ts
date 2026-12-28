/** Wall 19102 E 1: a finished reply whose last closing brackets stand in the wrong order is read. Wall 19094 F: no link number on the Defender's premises. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { closeInOrder, extractDashboardJsonObject } from '../core/bad_testimony_dashboard.ts';
import { buildPressedWitnessLedger } from '../core/panel_artifacts.ts';

const HEAD = '{"items":[],"violations":[{"id":"C2","layers":{"l1":"x","l4":"a \\"quote\\" with ]} in it."';

test('P192-1: the stored shape "}]}]} and 1-short "}}] are read, and the words stand unchanged', () => {
  const right = JSON.parse(HEAD + '}}]}');
  assert.deepEqual(extractDashboardJsonObject(HEAD + '}]}]}'), right);
  assert.deepEqual(extractDashboardJsonObject('```json\n' + HEAD + '}]}]}\n```'), right);
  assert.deepEqual(extractDashboardJsonObject(HEAD + '}}]'), right);
  assert.equal(right.violations[0].layers.l4, 'a "quote" with ]} in it.');
});
test('P192-2: a valid reply is read as before', () => {
  assert.deepEqual(extractDashboardJsonObject('{"a":[1,{"b":2}]}'), { a: [1, { b: 2 }] });
});
test('P192-3: a reply that was cut off, or broken elsewhere, is still not read', () => {
  for (const t of [HEAD, HEAD + '}', HEAD.slice(0, -4), '{"a":[1},"b":[2]}]}', '{"a" 1}]}', 'no object here', '']) {
    assert.equal(extractDashboardJsonObject(t), null, t);
  }
  assert.equal(closeInOrder(HEAD + '}}'), null);
});

const press = (n: number): string => `${n}. PRESSED PREMISE: x\nPRESSED WITH: Luke 2:4 -- "the house and lineage of David" [L2] word -- MEANS: his house\n`;
test('P192-4: the link number stands on the Challenger\'s presses only', () => {
  const link = (n: number): string => `LINK ${n}: x\nPRESSED WITH: Luke 2:4 -- "the house and lineage of David" [L2] word -- MEANS: his house\n`;
  const out = buildPressedWitnessLedger({
    DR2: `DEFENDER'S UNSUPPORTED-L4 PREMISES:\n${link(2)}`,
    CR3: `CHALLENGER'S UNSUPPORTED-L4 PREMISES:\n${press(1)}\n${press(2)}`,
  });
  const text = JSON.stringify(out);
  assert.match(text, /- Premise 1 \(LINK 2\): Luke 2:4/);
  assert.match(text, /- Premise 2: Luke 2:4/);
  assert.equal(text.split('(LINK ').length, 2);
});
