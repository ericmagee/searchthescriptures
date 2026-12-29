/**
 * A judge's own statement takes the grade that the judge gives a link at Reconsideration, for both sides.
 * Found in the debate of 12-29 11:04: Terra 6.1 changed D4 to NARROWED_SPARED and its statement still said CONCEDED.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase322_statement_follows_recon.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyReconsiderationAndOversight, type EnforcerReferenceTable, type ReconsiderationReply, type VerdictLedger } from '../core/verdict_ledger.ts';

const old = { l1: 'Matthew 1:18 old', l2: 'an old word', l3: 'Isaiah 28:10 old', l4: 'the old inference' };
const fresh = { l1: 'Matthew 1:20 "for that which is conceived in her"', l2: 'gennao G1080, begotten', l3: 'Luke 1:35 "that holy thing"', l4: 'the kept words of the link still carry it', links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' } };

function run(p: 'C' | 'D', on: boolean, action: 'ACCEPT' | 'HOLD' = 'ACCEPT') {
  const side = p === 'D' ? 'DEFENDER' : 'CHALLENGER';
  const name = 'STATEMENT_FOLLOWS_RECON_ENABLED';
  const before = process.env[name];
  process.env[name] = String(on);
  try {
    const ledger = {
      links: [
        { id: `${p}3`, side, status: 'CONCEDED', layers: old, reason: 'old' },
        { id: `${p}4`, side, status: 'CONCEDED', layers: old, reason: 'old' },
      ],
      answer_checks: [],
      collisions: [],
      statement_answers: [
        { side, point: 'WEAKEST', id: `${p}4`, grade: 'CONCEDED', layers: old },
        { side, point: 'STRONGEST', id: `${p}3`, grade: 'CONCEDED', layers: old },
      ],
    } as unknown as VerdictLedger;
    const ref = { items: [{ id: `${p}4`, kind: 'link', grade: 'STANDS', layers: fresh, reason: 'kept' }] } as unknown as EnforcerReferenceTable;
    const reply = { item_id: `${p}4`, action, new_grade: 'STANDS', layers: fresh, reason: 'The kept words carry the link.' } as unknown as ReconsiderationReply;
    const out = applyReconsiderationAndOversight(ledger, 'chatgpt', ref, [reply], []);
    assert.equal(ledger.statement_answers![0].grade, 'CONCEDED', 'the sheet handed in is not written on');
    return out.ledger;
  } finally {
    if (before === undefined) delete process.env[name];
    else process.env[name] = before;
  }
}

for (const p of ['D', 'C'] as const) {
  test(`P322-1 ${p}: the statement takes the new grade with its layers, and no other link moves`, () => {
    const l = run(p, true);
    assert.equal(l.links[1].status, 'STANDS');
    assert.deepEqual(l.statement_answers!.map(x => `${x.id} ${x.grade}`), [`${p}4 STANDS`, `${p}3 CONCEDED`]);
    assert.equal(l.statement_answers![0].layers.l4, fresh.l4);
    assert.equal(l.statement_answers![1].layers.l4, old.l4);
  });
  test(`P322-2 ${p}: a grade that is kept leaves the statement as it is; off, all is as before`, () => {
    assert.equal(run(p, true, 'HOLD').statement_answers![0].grade, 'CONCEDED');
    const off = run(p, false);
    assert.equal(off.links[1].status, 'STANDS');
    assert.equal(off.statement_answers![0].grade, 'CONCEDED');
  });
}
