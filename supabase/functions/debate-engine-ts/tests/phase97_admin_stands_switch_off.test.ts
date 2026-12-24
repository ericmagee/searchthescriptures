import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  matchDualReaderEntries,
  PHASE2_ADMIN_STANDS_ENABLED,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_B1_ADMIN_STANDS_RULE,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_BACKUP_P2_PROMPT_LEGACY,
} from '../core/bad_testimony_dashboard.ts';

const md5 = (s: string) => createHash('md5').update(s, 'utf8').digest('hex');

test('switch off by default: the sentence served is the live one, and the approved one is kept', () => {
  assert.equal(PHASE2_ADMIN_STANDS_ENABLED, false);
  assert.ok(PHASE2_B1_BAD_TESTIMONY_RULE.includes('A line is entered when two readers, each alone, find it, and it counts one.'));
  assert.equal(md5(PHASE2_B1_ADMIN_STANDS_RULE), 'c02b593a266bc82fe779582dff825f65');
  assert.equal(PHASE2_BACKUP_P2_PROMPT, PHASE2_BACKUP_P2_PROMPT_LEGACY);
  assert.equal(md5(PHASE2_BACKUP_P2_PROMPT), 'ecd9e0c051e9c19289e3d8d485c82abe');
});

test('switch off: an admin entry the backup was shown and did not flag is DISPUTED and counts nothing', () => {
  const entry: any = {
    side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', opened_round: 'CR2', status_at_close: 'OPEN',
    quote: 'his flesh of David comes by his mother', reason: 'r', step1_idx: 0, orig_step1_idx: 0,
  };
  const rounds = { CR2: 'his flesh of David comes by his mother' };
  const ledger = matchDualReaderEntries([entry], [], [], 2, rounds, null, {
    ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
  });
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].status, 'DISPUTED');
  assert.equal(ledger[0].count, 0);
  const both = matchDualReaderEntries([entry], [{ ...entry }], [], 2, rounds, null, null);
  assert.equal(both[0].status, 'OPEN');
  assert.equal(both[0].count, 1);
});
