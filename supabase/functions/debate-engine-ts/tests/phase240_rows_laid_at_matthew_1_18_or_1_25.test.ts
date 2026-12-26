/** Rule 4c and the five Luke verses: rows laid once at Matthew 1:18 or 1:25 count (Walls 19799 B 2, 19804, 19805 A, 19806 A). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { buildWall14520RequiredVerseRules, checkPlyRequiredVerses, checkSight32LukeSpan } from '../core/round_audit.ts';

const row = (n: number, ref: string): string => `[L${n}] ${ref}: "the words of the row stand here"`;
const answer = (head: string, refs: string[], l4 = 'The step stands on these rows.'): string =>
  [`### ANSWER: ${head}`, row(1, refs[0]), ...refs.slice(1).map(r => row(3, r)), `[L4] ${l4}`].join('\n');
const SPAN = ['Luke 1:31', 'Luke 1:34', 'Luke 1:39', 'Luke 1:42', 'Luke 1:43'];
const RULE = buildWall14520RequiredVerseRules({ servedSightIds: [32, 519], oppRounds: ['Matthew 1:25 says he knew her not.'] }).filter(r => r.rule === '4c');
const req = (t: string): string[] => checkPlyRequiredVerses(t, RULE).map(f => `${f.ref} ${f.missing}`);
const span = (t: string): Array<[string, string[], boolean]> => checkSight32LukeSpan(t, [32]).map(f => [f.ref, f.missing_refs, f.d4_spirit_missing]);
const ALL = 'Matthew 1:18,Matthew 1:24,Matthew 1:25';

test('R4C-1: both heads of the rule, rows laid at Matthew 1:18 or 1:25, before and after', () => {
  assert.equal(RULE.length, 1);
  for (const head of ['Matthew 1:23', 'Isaiah 7:14']) {
    const b = answer(head, [head, 'Luke 1:34']);
    assert.deepEqual(req(b), [`${head} ${ALL}`]);
    for (const at of ['Matthew 1:18', 'Matthew 1:25', 'Matthew 1:18-25']) {
      const laid = answer(at, ['Matthew 1:18', 'Matthew 1:24', 'Matthew 1:25']);
      for (const t of [`${b}\n\n${laid}`, `${laid}\n\n${b}`, `${b}\n\n${b}\n\n${laid}`]) assert.deepEqual(req(t), [], `${head} ${at}`);
    }
    // Split over the two heads, and as the joined words.
    assert.deepEqual(req([b, answer('Matthew 1:18', ['Matthew 1:18']), answer('Matthew 1:25', ['Matthew 1:25', 'Matthew 1:24'])].join('\n\n')), []);
    assert.deepEqual(req(`${b}\n\n${answer('Matthew 1:18', ['Matthew 1:18', 'Matthew 1:24-25'])}`), []);
  }
});

test('R4C-2: what is not laid there is still asked for, by name', () => {
  const b = answer('Matthew 1:23', ['Matthew 1:23', 'Luke 1:34']);
  assert.deepEqual(req(`${b}\n\n${answer('Matthew 1:18', ['Matthew 1:18', 'Matthew 1:25'])}`), ['Matthew 1:23 Matthew 1:24']);
  // Rows at another verse, in an inference, or named on a line of [L2] do not count.
  assert.deepEqual(req(`${b}\n\n${answer('Luke 2:5', ['Luke 2:5', 'Matthew 1:18', 'Matthew 1:24', 'Matthew 1:25'])}`), [`Matthew 1:23 ${ALL}`]);
  assert.deepEqual(req(`${b}\n\n${answer('Matthew 1:18', ['Luke 1:31'], 'Matthew 1:24: "took unto him his wife", and Matthew 1:25: "knew her not till"')}`), [`Matthew 1:23 ${ALL}`]);
  assert.deepEqual(req(`${b}\n\n### ANSWER: Matthew 1:18\n${row(1, 'Matthew 1:18')}\n[L2] G4905: Matthew 1:24 has another word\n[L4] So.`), ['Matthew 1:23 Matthew 1:24,Matthew 1:25']);
  // A row written without quotation marks, as in a stored round of an earlier debate.
  assert.deepEqual(req(`${b}\n\n### ANSWER: Matthew 1:18\n[L1] Matthew 1:18 Now the birth of Jesus Christ was on this wise\n[L1] Matthew 1:24 Then Joseph being raised from sleep\n[L1] Matthew 1:25 And knew her not\n[L4] So.`), []);
  // A row on the line below its layer mark.
  assert.deepEqual(req(`${b}\n\n### ANSWER: Matthew 1:18\n${row(1, 'Matthew 1:18')}\n[L3]\n- Matthew 1:24: "took unto him his wife"\n- Matthew 1:25: "And knew her not till"\n[L4] So.`), []);
});

test('R4C-3: the other rules keep their own answers', () => {
  const rule4a = buildWall14520RequiredVerseRules({ servedSightIds: [32] }).filter(r => r.rule === '4a').map(r => ({ ...r, when: undefined, heads: ['Matthew 1:25'], req: ['Matthew 1:18'] }));
  const t = `${answer('Matthew 1:25', ['Matthew 1:25'])}\n\n${answer('Matthew 1:18', ['Matthew 1:18'])}`;
  assert.deepEqual(checkPlyRequiredVerses(t, rule4a).map(f => f.missing), [['Matthew 1:18']]);
});

test('SPAN-1: whole under one of the two heads it counts for both, also where the other lays some of the five', () => {
  const of = (at: string, refs: string[]): string => answer(at, [at, ...refs, 'John 3:6'], 'It is the covenant origin.');
  for (const [whole, other] of [['Matthew 1:18', 'Matthew 1:25'], ['Matthew 1:25', 'Matthew 1:18']]) {
    for (const some of [[], ['Luke 1:31'], SPAN.slice(1)]) {
      assert.deepEqual(span(`${of(whole, SPAN)}\n\n${of(other, some)}`), []);
      assert.deepEqual(span(`${of(other, some)}\n\n${of(whole, SPAN)}`), []);
    }
  }
});

test('SPAN-2: two halves are not the whole, and the Spirit rows stay asked at Matthew 1:18', () => {
  const at18 = answer('Matthew 1:18', ['Matthew 1:18', ...SPAN.slice(0, 2), 'John 3:6'], 'It is the covenant origin.');
  const at25 = answer('Matthew 1:25', ['Matthew 1:25', ...SPAN.slice(2)]);
  assert.deepEqual(span(`${at18}\n\n${at25}`), [['Matthew 1:18', SPAN.slice(2), false], ['Matthew 1:25', SPAN.slice(0, 2), false]]);
  assert.deepEqual(span(`${answer('Matthew 1:18', ['Matthew 1:18'])}\n\n${answer('Matthew 1:25', ['Matthew 1:25', ...SPAN])}`), [['Matthew 1:18', [], true]]);
  // Whole at another verse only: both are asked for.
  assert.deepEqual(span(`${answer('Matthew 1:25', ['Matthew 1:25'])}\n\n${answer('Luke 1:34', SPAN)}`), [['Matthew 1:25', SPAN, false]]);
});

test('DRAFT-1: the stored first draft of Round 3, debate of 12-26 08:49 CST (Worker_E, Wall 19810): sent back for both, now met', () => {
  const draft = fs.readFileSync(new URL('./fixtures/round3_first_draft_1226_answers.txt', import.meta.url), 'utf8');
  assert.deepEqual(req(draft), []);
  assert.deepEqual(span(draft), []);
  // The same draft with the rows gone from its answers at Matthew 1:18 and 1:25 is asked for them.
  const at = draft.indexOf('### ANSWER: Matthew 1:23');
  const end = draft.indexOf('### ANSWER: Matthew 1:25');
  assert.deepEqual(req(draft.slice(at, end)), Array(3).fill(`Matthew 1:23 ${ALL}`));
  assert.deepEqual(span(draft.slice(0, end)).map(f => f[1]), Array(4).fill(SPAN));
});
