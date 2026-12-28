/** The speed build of 12-26 joined on the version of 12-28: the lines and records that both had changed. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerRefused, answerRefusedLine } from '../core/entry_reply.ts';

for (const s of ['D', 'C']) {
  test(`P274-1 ${s}: the later round and the missing layer stand in one line`, () => {
    const entry = 'the child has no father named in the chapter';
    const words = `Entry 1: "${entry}" ANSWERED: [L1] Romans 1:3 "made of the seed of David according to the flesh".`;
    const no = { why: 'It does not meet the entry', response: 'NOT_ANSWERED', no_layer_named: true };
    const had = answerRefused(`${s}R3`, [entry], words, no, no);
    assert.equal(had.read_in, undefined);
    const now = answerRefused(`${s}R4`, [entry], 'Nothing on it.', { why: 'It lays no second row', response: 'NOT_ANSWERED' }, no, had);
    assert.deepEqual([now.round, now.read_in, now.words], [`${s}R3`, `${s}R4`, had.words]);
    const line = answerRefusedLine(now);
    assert.ok(line.includes(`ITS SIDE REPLIED IN [${s}R3]:`) && line.includes(`ON [${s}R4]: NOT TAKEN BY THE DASHBOARD ADMIN: It lays`), line);
    assert.ok(line.includes('NOT TAKEN BY THE BACKUP, NO LAYER NAMED: It does'), line);
  });
}
