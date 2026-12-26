/** Answers of one round whose heads share a verse are read as one answer (Walls 19456, 19579 B 2). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPlyRequiredVerses, checkSight1826Luke134, checkSight32LukeSpan, evaluateOracleRequiredVerseResend, WALL_14431_REQ_3C } from '../core/round_audit.ts';

const row = (n: number, ref: string): string => `[L${n}] ${ref}: "the words of the row stand here"`;
const answer = (head: string, refs: string[], l4 = 'The step stands on these rows.', mark = '### '): string =>
  [`${mark}ANSWER: ${head}`, row(1, refs[0]), ...refs.slice(1).map(r => row(3, r)), `[L4] ${l4}`].join('\n');
const PROMISED = ['Luke 1:34', 'Luke 1:35', 'Luke 1:36', 'Luke 1:37', 'Genesis 18:14', 'Judges 13:3', '2 Kings 4:16', 'Luke 1:13', 'Luke 1:31'];
const SPAN = ['Luke 1:31', 'Luke 1:34', 'Luke 1:39', 'Luke 1:42', 'Luke 1:43'];
const req = (t: string): string[] => checkPlyRequiredVerses(t, [WALL_14431_REQ_3C]).map(f => `${f.ref} ${f.missing}`);

test('AV-1: rows laid under one head serve a second head at the same verse, before it and after it', () => {
  const whole = answer('Matthew 1:20', ['Matthew 1:20', 'Romans 1:3']);
  const second = answer('Matthew 1:20', ['Matthew 1:20', 'Luke 1:15']);
  assert.deepEqual(req(second), ['Matthew 1:20 Romans 1:3']);
  for (const t of [`${whole}\n\n${second}`, `${second}\n\n${whole}`, `${second}\n\n${second}\n\n${whole}`]) assert.deepEqual(req(t), []);
});

test('AV-2: a row that stands nowhere at the verse is still asked for, and rows of another verse do not serve', () => {
  const second = answer('Matthew 1:20', ['Matthew 1:20', 'Luke 1:15']);
  assert.deepEqual(req(`${second}\n\n${answer('Acts 2:30', ['Acts 2:30', 'Romans 1:3'])}`), ['Matthew 1:20 Romans 1:3']);
  // A mention inside the inference alone lays no row.
  assert.deepEqual(req(`${second}\n\n${answer('Matthew 1:20', ['Matthew 1:20'], 'Romans 1:3 says the seed is his.')}`), ['Matthew 1:20 Romans 1:3', 'Matthew 1:20 Romans 1:3']);
});

test('AV-3: Luke 1:34 and 1:35 under several heads are one answer where a head names both', () => {
  const whole = answer('Luke 1:34 and Luke 1:35 -- D3 --', PROMISED);
  for (const head of ['Luke 1:35', 'Luke 1:34', 'Luke 1:34-35']) {
    const second = answer(head, [head, 'Luke 1:36']);
    assert.equal(checkSight1826Luke134(second, [1826]).length, 1, head);
    assert.deepEqual(checkSight1826Luke134(`${whole}\n\n${second}`, [1826]), [], head);
    assert.deepEqual(checkSight1826Luke134(`${second}\n\n${whole}`, [1826]), [], head);
  }
  // Under heads that share no verse the pair is not laid in one answer.
  const apart = checkSight1826Luke134(`${answer('Luke 1:34', ['Luke 1:34'])}\n\n${answer('Luke 1:35', ['Luke 1:35'])}`, [1826]);
  assert.deepEqual(apart.map(f => f.paired_luke134_135), [false, false]);
});

test('AV-4: the span of Luke, under Matthew 1:18 in two answers', () => {
  const whole = answer('Matthew 1:18', ['Matthew 1:18', ...SPAN, 'John 3:6'], 'It is the covenant origin.');
  const second = answer('Matthew 1:18', ['Matthew 1:18', 'Matthew 1:24']);
  assert.deepEqual(checkSight32LukeSpan(second, [32]).map(f => [f.missing_refs.length, f.d4_spirit_missing]), [[5, true]]);
  assert.deepEqual(checkSight32LukeSpan(`${whole}\n\n${second}`, [32]), []);
});

test('AV-5: a later head keeps its own rule, and an answer on the time alone is not made one on the origin', () => {
  // The first head names 1:18 and speaks of time; the second begins at 1:20, whose rule always holds.
  const time = answer('Matthew 1:18', ['Matthew 1:18', 'Matthew 1:24'], 'The coming together is the taking home.');
  assert.deepEqual(req(time), []);
  assert.deepEqual(req(`${time}\n\n${answer('Matthew 1:20 and Matthew 1:18', ['Matthew 1:20'])}`), ['Matthew 1:20 Romans 1:3']);
  // Rows of a second answer that name the Holy Ghost do not turn the first into an answer on the origin.
  assert.deepEqual(req(`${time}\n\n${answer('Matthew 1:18', ['Matthew 1:18', 'Matthew 1:20 is of the Holy Ghost'], 'He took his wife home.')}`), []);
});

test('AV-6: a verse quoted in a head after its own verse joins nothing', () => {
  const second = answer('Matthew 1:20 MEANS: "Luke 1:35 names no man"', ['Matthew 1:20']);
  assert.deepEqual(req(`${second}\n\n${answer('Luke 1:35', ['Luke 1:35', 'Romans 1:3'])}`), ['Matthew 1:20 Romans 1:3']);
});

test('AV-7: the check of Round 3 is asked of the Oracle alone', () => {
  const t = answer('Matthew 1:20', ['Matthew 1:20']);
  assert.equal(evaluateOracleRequiredVerseResend(t, { round: 'D3', oracle: true }).findings.length, 1);
  assert.equal(evaluateOracleRequiredVerseResend(t, { round: 'D3', oracle: false }).findings.length, 0);
});
