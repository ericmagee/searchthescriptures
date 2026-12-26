/** "I retract" and "I no longer rely on" take words back as "I withdraw" does (Walls 19591 C 3, 19596 E). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replyIn } from '../core/entry_reply.ts';
import { reconPrints } from '../core/recon_shown.ts';
import { latestWithdrawalOf } from '../core/record_repairs.ts';
import { wordsWithdrawn } from '../core/withdrawn_answer.ts';

const W = 'So the line of David runs through his mother.';
const VERBS = ['withdraw', 'retract', 'no longer rely on', 'no longer rely upon', 'can no longer rely on'];
function on<T>(names: string[], f: () => T): T {
  const was = names.map(n => process.env[n]);
  names.forEach(n => { process.env[n] = 'true'; });
  try {
    return f();
  } finally {
    names.forEach((n, i) => { if (was[i] === undefined) delete process.env[n]; else process.env[n] = was[i]; });
  }
}

for (const verb of VERBS) {
  test(`TB-1 "I ${verb}": the quoted words are taken back, in the sentence, before it and in its list`, () => {
    assert.deepEqual(wordsWithdrawn(`I ${verb} "${W}"`), [W]);
    assert.deepEqual(wordsWithdrawn(`Therefore, I now ${verb} "${W}"`), [W]);
    assert.deepEqual(wordsWithdrawn(`**"${W}"** CURED: I ${verb} it.`), [W]);
    assert.deepEqual(wordsWithdrawn(`I ${verb} these words where I laid them:`, `- [CR2] "${W}"`), [W]);
  });
  test(`TB-2 "I ${verb}": a denial, the other side's words and a condition take back nothing`, () => {
    for (const x of [`I ${verb} nothing: "${W}" stands.`, `He wrote: "I ${verb} it as a claim." and "${W}" stands.`, `I never ${verb} "${W}"`, `The Challenger says I ${verb} "${W}"`, `If I ${verb} "${W}", the row still stands.`])
      assert.deepEqual(wordsWithdrawn(x), [], x);
  });
  for (const p of ['CR', 'DR'])
    test(`TB-3 "I ${verb}": the later line stands beside the line a keystone was entered on (${p})`, () => on(['KEYSTONE_LATEST_WITHDRAWAL_ENABLED'], () => {
      const own = [{ num: 7, round: `${p}4`, quote: `I ${verb} "${W}"` }];
      assert.equal(latestWithdrawalOf({ round: `${p}2`, line: W }, own)?.num, 7);
      assert.equal(latestWithdrawalOf({ round: `${p}2`, line: W }, [{ ...own[0], quote: `I ${verb} nothing of "${W}"` }]), null);
    }));
  test(`TB-4 "I ${verb}": a line quoted with it is a reply to the entry, and the line alone is not`, () => {
    const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    assert.notEqual(replyIn(`"${W}"\n\nI ${verb} it.`, W, norm), '');
    assert.equal(replyIn(`"${W}"\n\nThe row gives it.`, W, norm), '');
  });
}

for (const verb of VERBS)
  test(`TB-7 "I ${verb}" as an item of a list takes the words back; set after ">" it may be another's words (Wall 19653 B 3)`, () => on(['KEYSTONE_LATEST_WITHDRAWAL_ENABLED'], () => {
    for (const [mark, n] of [['- ', 1], ['* ', 1], ['\u2022 ', 1], ['1. ', 1], ['2) ', 1], ['- **', 1], ['> ', 0]] as const) {
      const x = `${mark}I ${verb} "${W}"`;
      assert.equal(wordsWithdrawn(x).length, n, x);
      assert.equal(latestWithdrawalOf({ round: 'CR2', line: W }, [{ num: 7, round: 'CR4', quote: x }]) !== null, n === 1, x);
      assert.deepEqual(wordsWithdrawn(`${mark}I ${verb} nothing: "${W}" stands.`), []);
    }
  }));

test('TB-5 "I do not rely on" and "retract" of another take back nothing', () => {
  assert.deepEqual(wordsWithdrawn(`I do not rely on "${W}"`), []);
  assert.deepEqual(wordsWithdrawn(`I ask him to retract "${W}"`), []);
  const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  assert.equal(replyIn(`"${W}"\n\nLet him retract his press.`, W, norm), '');
});

for (const [side, p, id] of [['DEFENDER', 'CR', 'D5'], ['CHALLENGER', 'DR', 'C5']] as const)
  for (const verb of VERBS)
    test(`TB-6 "I ${verb}": a retraction said again does not lay the words again (${side})`, () => on(['RECON_ANSWERS_SHOWN_ENABLED'], () => {
      const rounds: Record<string, string> = { CR1: 'x', CR2: 'x', CR3: 'x', CR4: 'x', DR1: 'x', DR2: 'x', DR3: 'x', DR4: 'x' };
      rounds[`${p}2`] = `## Romans 1:3\n\n**[L1]** Romans 1:3: "made of the seed of David according to the flesh;"\n**[L4]** ${W}`;
      rounds[`${p}3`] = `I ${verb} "${W}"`;
      rounds[`${p}4`] = `As I said, I ${verb} these words: ${W}`;
      const checklist: any = { defender_links: [{ id: 'D5', side: 'DEFENDER', num: 5, claim: 'a' }], challenger_links: [{ id: 'C5', side: 'CHALLENGER', num: 5, claim: 'b' }], pressed_verses: [], collisions: [] };
      const asked: any = [{ item_id: id, kind: 'link', judge_grade: 'STANDS', enforcer_grade: 'UNFOOTED_L4', ref: { reason: `CIRCULAR: "${W}"` } }];
      const print = (r: Record<string, string>) => reconPrints(r, checklist, asked)[0].blocks.filter(b => b.text.includes(W)).length;
      assert.equal(print(rounds), 0);
      // So does one that stands as the [L4] of a set of layers, with any space between its words (Wall 19660 A 2).
      for (const said of [`I ${verb}`, `I  now ${verb.replaceAll(' ', '  ')}`])
        assert.equal(print({ ...rounds, [`${p}4`]: `**[L1]** Romans 1:3: "made of the seed of David according to the flesh;"\n**[L4]** ${said} "${W}"` }), 0, said);
      assert.equal(print({ ...rounds, [`${p}3`]: 'x', [`${p}4`]: 'x' }), 1);
    }));
