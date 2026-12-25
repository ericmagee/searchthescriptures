import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractCanonicalChecklist } from '../core/verdict_ledger.ts';

const premises = (heads: string[]): string =>
  heads
    .map((h, i) => `${h} The opponent's step ${i + 1} is not stated.\nPRESSED WITH: Luke 3:2${i + 1}: "words ${i + 1}" [L2] ground -- MEANS: point ${i + 1}`)
    .join('\n\n');
const CR3 = (heads: string[]): string =>
  `## LINK 1: SUPPORTED\nText of the answer.\n\n## CHALLENGER'S UNSUPPORTED-L4 PREMISES\n\n${premises(heads)}\n\nPREMISE COUNT: ${heads.length}`;
const DR3 = (heads: string[]): string => heads.map((h, i) => `${h}\n[L4] Claim of block ${i + 1} stands on the rows.`).join('\n\n');
const DR2 = `Challenge.\n\nUNSUPPORTED-L4 PREMISES\n\n1. LINK 2: The defender's second step.\nPRESSED WITH: John 1:45: "son of Joseph" [L2] ground -- MEANS: named\n\nPREMISE COUNT: 1`;
const rounds = (list: string[], blocks: string[]) => ({
  CR1: 'DECLARED CHAIN\nLINK 1: First step.\nLINK 2: Last step.',
  DR1: 'DECLARED CHAIN\nLINK 1: One.\nLINK 2: Two.\nLINK 3: Three.',
  DR2,
  CR3: CR3(list),
  DR3: DR3(blocks),
});
const aim = (list: string[], blocks: string[]): string[] =>
  extractCanonicalChecklist(rounds(list, blocks))
    .collisions.filter(c => c.target_side === 'CHALLENGER')
    .map(c => `${c.premise}>${c.chal_link}`);
const plain = ['## LINK 1: SUPPORTED', '## LINK 2: SUPPORTED', '## LINK 3: SUPPORTED'];

test('AIM-1: a chain number after LINK does not aim the premise; the list number does', () => {
  assert.deepEqual(aim(['1. LINK 1:', '2. LINK 3:', '3. LINK 2:'], plain), ['1>C1', '2>C2', '3>C3']);
});
test('AIM-2: two premises on one chain link keep their own answers', () => {
  assert.deepEqual(aim(['1. LINK 3:', '2. LINK 3:', '3. LINK 1:'], plain), ['1>C1', '2>C2', '3>C3']);
});
test('AIM-3: a list without LINK, and one with LINK C n, are aimed as before', () => {
  assert.deepEqual(aim(['1.', '2.', '3.'], plain), ['1>C1', '2>C2', '3>C3']);
  assert.deepEqual(aim(['1. LINK C3:', '2. LINK C1:', '3. LINK C2:'], plain), ['1>C1', '2>C2', '3>C3']);
});
test('AIM-4: blocks tagged with their premise are found by the tag', () => {
  assert.deepEqual(
    aim(['1. LINK 3:', '2. LINK 1:', '3. LINK 3:'], ['## LINK 3 [premise 1]: SUPPORTED', '## LINK 1 [premise 2]: SUPPORTED', '## LINK 3 [premise 3]: SUPPORTED']),
    ['1>C1', '2>C2', '3>C3'],
  );
});
test('AIM-5: a premise without an answer block is aimed at no other link', () => {
  const r = aim(['1. LINK 1:', '2. LINK 3:', '3. LINK 1:'], ['## LINK 1: SUPPORTED', '## LINK 3: SUPPORTED']);
  assert.deepEqual(r, ['1>C1', '3>C3']);
});
test('AIM-6: the pressed verses carry the same link as their premise', () => {
  const c = extractCanonicalChecklist(rounds(['1. LINK 1:', '2. LINK 3:', '3. LINK 2:'], plain));
  const own = c.pressed_verses.filter(p => p.side === 'CHALLENGER').map(p => `${p.verse}>${p.target_link}`);
  assert.deepEqual(own, ['Luke 3:21>C1', 'Luke 3:22>C2', 'Luke 3:23>C3']);
});
test('AIM-7: the Defender side is untouched: the number after LINK names its declared link', () => {
  const c = extractCanonicalChecklist(rounds(['1.', '2.', '3.'], plain));
  assert.deepEqual(c.collisions.filter(x => x.target_side === 'DEFENDER').map(x => `${x.premise}>${x.def_link}`), ['1>D2']);
});
