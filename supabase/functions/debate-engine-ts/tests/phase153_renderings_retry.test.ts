/**
 * The KJV renderings of a word are asked for again when the database does not answer in time (Wall 18485, 4).
 * No model and no database is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveDbTransport } from '../orchestrator/transports.ts';
import { rememberWords, wordIsKnown } from '../core/original_words.ts';

const timedOut = { ok: false, status: 500, text: async () => '{"code":"57014","message":"canceling statement due to statement timeout"}' };
function dbThat(answer: (numbers: string[], call: number) => unknown) {
  let calls = 0;
  const fetchImpl = (async (_url: string, init: { body: string }) => {
    calls += 1;
    return answer(JSON.parse(init.body).p_numbers, calls);
  }) as any;
  const db = createLiveDbTransport({ supabaseUrl: 'http://db', anonKey: 'a', serviceRoleKey: 's', fetchImpl, writeRetryDelayMs: 0 });
  return { read: (n: string[]) => db.readKjvRenderings!(n), calls: () => calls };
}
const rows = (numbers: string[]) => ({ ok: true, status: 200, text: async () => JSON.stringify(numbers.map(n => ({ strongs_number: n, renderings: { word: 1 } }))) });

test('RR-1: a first call that runs out of time is made again, and its renderings are given', async () => {
  const db = dbThat((numbers, call) => (call === 1 ? timedOut : rows(numbers)));
  assert.deepEqual((await db.read(['G1537', 'H5959'])).map(r => r.strongs_number), ['G1537', 'H5959']);
  assert.equal(db.calls(), 2);
});

test('RR-2: a batch that keeps failing does not take the others with it', async () => {
  const numbers = Array.from({ length: 301 }, (_, i) => `G${i + 1}`);
  const db = dbThat(n => (n.length === 300 ? timedOut : rows(n)));
  assert.deepEqual((await db.read(numbers)).map(r => r.strongs_number), ['G301']);
  assert.equal(db.calls(), 4);
});

test('RR-3: a number whose renderings were not read is not held as known, so it is asked for again', () => {
  rememberWords([{ strongs_number: 'G9001', transliteration: 'x' }], []);
  assert.equal(wordIsKnown('G9001'), false);
  rememberWords([], [{ strongs_number: 'G9001', renderings: { word: 1 } }]);
  assert.equal(wordIsKnown('G9001'), true);
});
