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
const aimCaseB = (list: string[], blocks: string[]): string[] =>
  extractCanonicalChecklist({ ...rounds(list, blocks), DR1: '' })
    .collisions.filter(c => c.target_side === 'CHALLENGER')
    .map(c => `${c.premise}>${c.chal_link}`);
const plain = ['## LINK 1: SUPPORTED', '## LINK 2: SUPPORTED', '## LINK 3: SUPPORTED'];

test('AIM-1 (A5 Case A + Case B): declared [DR1] chain aims by explicit LINK n; Case B (no [DR1] chain) aims by list number', () => {
  assert.deepEqual(aim(['1. LINK 1:', '2. LINK 3:', '3. LINK 2:'], plain), ['1>C1', '2>C3', '3>C2']);
  assert.deepEqual(aimCaseB(['1. LINK 1:', '2. LINK 3:', '3. LINK 2:'], plain), ['1>C1', '2>C2', '3>C3']);
});
test('AIM-2 (A5): two premises on one declared [DR1] chain link both aim at that declared link', () => {
  assert.deepEqual(aim(['1. LINK 3:', '2. LINK 3:', '3. LINK 1:'], plain), ['1>C3', '2>C3', '3>C1']);
});
test('AIM-3 (A5): a list without LINK falls back to premise number (never keystone); LINK C n aims at declared C n', () => {
  // WALL-20120 #1: fallback may never land on the keystone (C3* is the keystone of DR1's 3-link chain),
  // so unlabeled premise 3 falls back to the last non-keystone link C2, while explicit LINK C3 still targets C3.
  assert.deepEqual(aim(['1.', '2.', '3.'], plain), ['1>C1', '2>C2', '3>C2']);
  assert.deepEqual(aim(['1. LINK C3:', '2. LINK C1:', '3. LINK C2:'], plain), ['1>C3', '2>C1', '3>C2']);
});
test('AIM-4 (A5): declared [DR1] chain aims by explicit LINK n regardless of DR3 [premise m] tags', () => {
  assert.deepEqual(
    aim(['1. LINK 3:', '2. LINK 1:', '3. LINK 3:'], ['## LINK 3 [premise 1]: SUPPORTED', '## LINK 1 [premise 2]: SUPPORTED', '## LINK 3 [premise 3]: SUPPORTED']),
    ['1>C3', '2>C1', '3>C3'],
  );
  assert.deepEqual(
    aimCaseB(['1. LINK 3:', '2. LINK 1:', '3. LINK 3:'], ['## LINK 3 [premise 1]: SUPPORTED', '## LINK 1 [premise 2]: SUPPORTED', '## LINK 3 [premise 3]: SUPPORTED']),
    ['1>C1', '2>C2', '3>C3'],
  );
});
test('AIM-5 (A5): Case A resolves against declared [DR1] chain even if DR3 omits a block; Case B omits premise without DR3 block', () => {
  assert.deepEqual(aim(['1. LINK 1:', '2. LINK 3:', '3. LINK 1:'], ['## LINK 1: SUPPORTED', '## LINK 3: SUPPORTED']), ['1>C1', '2>C3', '3>C1']);
  assert.deepEqual(aimCaseB(['1. LINK 1:', '2. LINK 3:', '3. LINK 1:'], ['## LINK 1: SUPPORTED', '## LINK 3: SUPPORTED']), ['1>C1', '3>C3']);
});
test('AIM-6 (A5): pressed verses carry the same declared link as their premise', () => {
  const c = extractCanonicalChecklist(rounds(['1. LINK 1:', '2. LINK 3:', '3. LINK 2:'], plain));
  const own = c.pressed_verses.filter(p => p.side === 'CHALLENGER').map(p => `${p.verse}>${p.target_link}`);
  assert.deepEqual(own, ['Luke 3:21>C1', 'Luke 3:22>C3', 'Luke 3:23>C2']);
});
test('AIM-7: the Defender side is untouched: the number after LINK names its declared link', () => {
  const c = extractCanonicalChecklist(rounds(['1.', '2.', '3.'], plain));
  assert.deepEqual(c.collisions.filter(x => x.target_side === 'DEFENDER').map(x => `${x.premise}>${x.def_link}`), ['1>D2']);
});
