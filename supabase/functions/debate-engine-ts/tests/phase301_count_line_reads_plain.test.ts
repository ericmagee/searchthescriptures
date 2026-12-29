/** The count line: a link that nobody challenged stands in neither number, so no full count reads as a lost link. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { formatStandingDisplay } from '../core/verdict_ledger.ts';

const js = fs.readFileSync(path.resolve(import.meta.dirname, '../../../../vercel-dashboard/public/odv1.js'), 'utf8');
const from = js.indexOf('var OD_STAND_DEF');
const to = js.indexOf('function odLedgerDetail');
assert.ok(from >= 0 && to > from);
const box: any = {};
vm.createContext(box);
vm.runInContext(js.slice(from, to), box);

const CASES: Array<[string, number, number, number, string | null, string]> = [
  ['SELF-SUPPORTED', 5, 6, 1, null, 'SELF-SUPPORTED, 5/5 LINKS SUSTAINED, 1 NOT CHALLENGED'],
  ['COLLAPSED', 3, 5, 0, null, 'COLLAPSED, 3/5 LINKS SUSTAINED'],
  ['COLLAPSED', 0, 4, 2, null, 'COLLAPSED, 0/2 LINKS SUSTAINED, 2 NOT CHALLENGED'],
  ['UNBROKEN', 3, 5, 2, null, 'UNBROKEN, 3/3 LINKS SUSTAINED, 2 NOT CHALLENGED'],
  ['SELF-SUPPORTED', 0, 3, 3, null, 'SELF-SUPPORTED, 3 LINKS NOT CHALLENGED'],
  ['SELF-SUPPORTED', 0, 1, 1, null, 'SELF-SUPPORTED, 1 LINK NOT CHALLENGED'],
  ['KEYSTONE NULL', 1, 3, 1, 'NULL', 'KEYSTONE NULL, 1/2 OTHER LINKS SUSTAINED, 1 NOT CHALLENGED'],
  ['KEYSTONE NULL', 0, 2, 2, 'NULL', 'KEYSTONE NULL, 2 OTHER LINKS NOT CHALLENGED'],
];

test('CL-1: the engine and the dashboard print the same count line, and it holds no unchallenged link in its second number', () => {
  for (const [label, sust, tot, nc, ks, want] of CASES) {
    const e = formatStandingDisplay(label, { sustainedLinks: sust, totalLinks: tot, notChallengedLinks: nc, keystoneStatus: ks, includeDefinition: false });
    assert.equal(e, want);
    assert.equal(box.odFormatStand(label, sust, tot, ks, false, false, nc), want);
  }
});

test('CL-2: no count, no numbers', () => {
  assert.equal(formatStandingDisplay('UNBROKEN', { notChallengedLinks: 2, includeDefinition: false }), 'UNBROKEN');
  assert.equal(box.odFormatStand('UNBROKEN', null, null, null, false, false, 2), 'UNBROKEN');
});
