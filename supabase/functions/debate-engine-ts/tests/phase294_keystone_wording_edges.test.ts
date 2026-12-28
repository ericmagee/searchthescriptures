/** Phase 294 -- the edges AG and W4 found in the frozen keystone (Walls 20749 C and 20750 B), each for both sides. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { checkKeystoneLine, declaredFooting, declaredKeystone, keystoneClaimOf, saysItChangesTheKeystone, withReturnedKeystone, withoutKeystoneHeading } from '../core/frozen_keystone.ts';
import { quoteFault, withMendedChanges } from '../core/keystone_rounds_whole.ts';
import { FROZEN_BLOCK, FROZEN_BLOCK_DEBATERS } from '../core/frozen_keystone_words.ts';

const SIDES = [{ d: 'D', up: 'DEFENDER', first: 'CR1', third: 'CR3', other: 'DR2' }, { d: 'C', up: 'CHALLENGER', first: 'DR1', third: 'DR3', other: 'CR3' }] as const;
const CLAIM = 'Christ had a biological father, Joseph.';
const chain = (d: string, last: string): string => `DECLARED CHAIN\n${d}1: The first claim. [L1] Romans 1:3\n${d}2: ${last}`;

test('P294-1: a returned chain with a blank keystone is no return', () => {
  for (const s of SIDES) {
    for (const last of ['KEYSTONE:', 'KEYSTONE: **', 'KEYSTONE: Footing: [L1] Romans 1:3']) assert.equal(withReturnedKeystone(chain(s.d, CLAIM), chain(s.d, last), s.up), null, last);
  }
});

test('P294-2: the heading is taken off a quote also where it stands on its own line', () => {
  for (const head of ['MY KEYSTONE, AS DECLARED:', '**MY KEYSTONE, AS DECLARED:**', '- **MY KEYSTONE, AS DECLARED:**', '## MY KEYSTONE, AS DECLARED:']) {
    assert.equal(withoutKeystoneHeading(`${head}\n${CLAIM}`), CLAIM);
    assert.equal(withoutKeystoneHeading(`${head} ${CLAIM}`), CLAIM);
  }
});

test('P294-3: words of the other side on lines quoted with ">" are not the side\'s own', () => {
  const words = 'Joseph was his father only in the law';
  for (const s of SIDES) {
    const rounds = (third: string) => ({ [s.first]: chain(s.d, CLAIM), [s.other]: `We say: ${words}.`, [s.third]: third });
    const fault = (third: string) => quoteFault({ quote: words, round: s.third } as never, s.up, rounds(third) as never);
    assert.equal(fault(`They wrote:\n> ${words}.\nIt is false.`), "THE OTHER SIDE'S WORDS");
    assert.equal(fault(`${words}.\n> A quoted line.`), '');
    assert.equal(fault(`> ${words}.\nYea: ${words}.`), '');
  }
});

test('P294-4: a word of a change in a no, or of a death, is none; one the claim has only in part is one', () => {
  for (const no of ['He gave up the ghost (Luke 23:46).', 'I give nothing up.', 'I do not narrow my keystone or abandon it.', 'I do not give up my keystone or drop it.', 'It is not narrowed, changed or withdrawn.'])
    assert.equal(saysItChangesTheKeystone(CLAIM, no), false, no);
  for (const yes of ['I give up my keystone.', 'I take it back.', 'I give it up.', 'It is not withdrawn, narrowed to Joseph.'])
    for (const claim of [CLAIM, 'God did give and take, and Joseph begat him.']) assert.equal(saysItChangesTheKeystone(claim, yes), true, yes);
  assert.equal(saysItChangesTheKeystone('He gave up the throne.', 'He gave up the throne.'), false);
});

test('P294-5: a mended answer goes by its number, or by its place where it counts from 1', () => {
  const layers = (n: number) => ({ l1: `Romans ${n}:3`, l2: `G${n}`, l3: `Luke ${n}:1`, links: {}, l4: `Inference ${n}.` });
  const list = [2, 3, 4].map(num => ({ num, round: 'CR3', quote: `Sentence ${num} of it.`, act: 'NARROWS', layers: layers(9) })) as never as Parameters<typeof withMendedChanges>[0];
  const bad = [list[0], list[2]];
  const after = (...nums: Array<number | null>) =>
    withMendedChanges(list, bad, { changes: nums.map((num, i) => ({ ...(num == null ? {} : { num }), layers: layers(i + 1) })) }).map(c => c.layers.l4);
  assert.deepEqual(after(2, 4), ['Inference 1.', 'Inference 9.', 'Inference 2.']);
  assert.deepEqual(after(4, 2), ['Inference 2.', 'Inference 9.', 'Inference 1.']);
  assert.deepEqual(after(1, 2), ['Inference 1.', 'Inference 9.', 'Inference 2.']);
  assert.deepEqual(after(null, null), ['Inference 1.', 'Inference 9.', 'Inference 2.']);
  assert.deepEqual(after(4, 99), ['Inference 9.', 'Inference 9.', 'Inference 1.']);
  assert.deepEqual(after(null), ['Inference 9.', 'Inference 9.', 'Inference 9.']);
});

test('P294-6: the bracket before the footing is no part of the claim; the footing is what the side wrote', () => {
  for (const s of SIDES) {
    const r1 = `${chain(s.d, `KEYSTONE: ${CLAIM.slice(0, -1)} ([L1] Romans 1:3).`)}\n[L2] sperma (G4690)\n[L3] Luke 1:32\n\nAnother part.`;
    assert.equal(declaredKeystone(r1, s.up).claim, CLAIM.slice(0, -1));
    assert.equal(declaredFooting(r1, s.up), '[L1] Romans 1:3.\n[L2] sperma (G4690)\n[L3] Luke 1:32');
    assert.equal(declaredFooting(chain(s.d, `KEYSTONE: ${CLAIM} Footing: ${s.d}1.`), s.up), `${s.d}1.`);
    assert.equal(declaredFooting(chain(s.d, `KEYSTONE: ${CLAIM}`), s.up), '');
  }
});

test('P294-7: the debaters do not read of the KEPT-LIMB RULE; the judges do', () => {
  assert.ok(!FROZEN_BLOCK_DEBATERS.includes('KEPT-LIMB') && FROZEN_BLOCK_DEBATERS.includes('no kept words spare it, and no cure and no row lifts it'));
  assert.ok(FROZEN_BLOCK.includes('the KEPT-LIMB RULE does not spare it'));
});

test('P294-8: every file that knows the standing KEYSTONE BROKEN knows KEYSTONE NULL', () => {
  const root = new URL('../', import.meta.url);
  let seen = 0;
  for (const dir of ['core', 'handlers', 'orchestrator', 'prompts', 'schemas']) {
    for (const f of readdirSync(new URL(`${dir}/`, root)).filter(n => n.endsWith('.ts'))) {
      const text = readFileSync(new URL(`${dir}/${f}`, root), 'utf8');
      if (!/(?:'|\|)KEYSTONE BROKEN(?:'|\|)/.test(text)) continue;
      seen++;
      assert.match(text, /KEYSTONE NULL/, `${dir}/${f}`);
    }
  }
  assert.ok(seen >= 10, String(seen));
});

test('P294-9: a layer mark inside the sentence cuts nothing: the whole sentence is the claim, and all of it is frozen (Wall 20769 A)', () => {
  const FOOT = 'Footing: [L1] Romans 1:3 with [L3] Acts 2:30';
  for (const s of SIDES) {
    for (const claim of [`By my inference [L4], ${CLAIM}`, `Conclusion [L4]: ${CLAIM}`, `[L4] ${CLAIM}`, `As the text says [L1], ${CLAIM}`]) {
      const line = `KEYSTONE: ${claim} ${FOOT}`;
      const { claim: read } = declaredKeystone(chain(s.d, line), s.up);
      assert.equal(read, claim);
      assert.equal(declaredFooting(chain(s.d, line), s.up), FOOT.replace('Footing: ', ''));
      const state = (typed: string): string => checkKeystoneLine(line, `MY KEYSTONE, AS DECLARED: ${typed}`).state;
      assert.deepEqual([claim, `${claim} ${FOOT}`, claim.replace(/\s*\[L\d\]/, '')].map(state), ['SAME', 'SAME', 'SAME'], claim);
      assert.deepEqual([`${claim} So it is written.`, claim.replace('father, Joseph', 'line'), claim.slice(0, claim.length / 2)].map(state), ['DIFFERENT', 'DIFFERENT', 'DIFFERENT'], claim);
    }
    // The same without the word Footing:, also with the row inside the mark.
    for (const line of ['By my inference [L4], Christ had a father, Joseph.', 'Christ had a father [L1: Romans 1:3], Joseph by name.', 'As the text says [L1], Christ had a father.']) {
      assert.equal(keystoneClaimOf(`KEYSTONE: ${line}`), line);
      assert.equal(checkKeystoneLine(`KEYSTONE: ${line}`, 'MY KEYSTONE, AS DECLARED: Christ had a father.').state, 'DIFFERENT');
    }
    // Behind the sentence the mark opens the footing, as before.
    for (const foot of ['[L4]', '[L4] (grounded on Acts 2:30 with 2 Samuel 7:12)', '([L1] Romans 1:3; [L2] G4690)', '[L1 Acts 2:30; L3 Luke 1:27]']) assert.equal(keystoneClaimOf(`KEYSTONE: ${CLAIM} ${foot}`), CLAIM, foot);
  }
});

test('P294-10: a quoted heading over two lines is no change of the line', () => {
  for (const q of ['> MY KEYSTONE, AS DECLARED:\n> #', '> MY KEYSTONE, AS DECLARED:\n#', '> **MY KEYSTONE, AS DECLARED:**\n#', '"MY KEYSTONE, AS DECLARED:\n#']) {
    assert.equal(withoutKeystoneHeading(q.replace('#', CLAIM)), CLAIM, q);
    assert.notEqual(withoutKeystoneHeading(q.replace('#', 'Christ was of the seed of David.')), CLAIM, q);
  }
});
