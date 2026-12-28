import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveChallengerLabelMapRows } from '../core/verdict_ledger.ts';
import { challengerDeclaredChainPageBlock } from '../core/challenger_chain.ts';
import { computeRoundPromptExtras } from '../orchestrator/stages_rounds.ts';

const CR1 = `# Opening

## DECLARED CHAIN
1. The seed of David is according to the flesh.
2. Joseph begat him.
`;
// The heading before the chain also holds the words "declared chain", as in the debate of 12-28.
const DR1 = `# Opening

## My premises against the declared chain
The defender's second line has no footing.

## Declared chain
1. **C1 (keystone):** The child was begotten of the Holy Ghost.
2. The answer to Mary is the act of God.
3. The line of Matthew turns to Mary.
`;
const CR3 = `LINK 1: SUPPORTED

## CHALLENGER'S UNSUPPORTED-L4 PREMISES
1. LINK C3: The line reads "The line of Matthew turns to Mary."
PRESSED WITH:
Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." -- MEANS: The line is Joseph's. -- [L2] gennao (G1080) (begat)

2. LINK C1: The line reads "The child was begotten of the Holy Ghost."
PRESSED WITH:
Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: No man is shut out. -- [L2] gennao (G1080) (conceived)

3. LINK C1: The line reads "The child was begotten of the Holy Ghost."
PRESSED WITH:
Matthew 1:18 "she was found with child of the Holy Ghost." -- MEANS: The verse names no act. -- [L2] pneuma (G4151) (Ghost)
`;
const DR3 = `## LINK 1: SUPPORTED
Matthew 1:16.

## LINK 2: SUPPORTED
Matthew 1:20.

## LINK 3: NARROWED TO: the child was of the Holy Ghost
Matthew 1:18.
`;
const rounds: any = { CR1, DR1, CR2: 'x', DR2: 'y', CR3, DR3 };
const page = (key: 'D4' | 'C4', r: any): string => computeRoundPromptExtras(key, r, '', false).extras.g1cl || '';
const linkLines = (t: string) => [...t.matchAll(/^LINK (\d+): on (C\d+)$/gm)].map(m => `${m[1]}>${m[2]}`);

test('the challenger closes under the numbers of its own declared chain', () => {
  const t = page('C4', rounds);
  assert.match(t, /^YOUR DECLARED CHAIN -- your round 1 DECLARED CHAIN, read by the system\. Keep these numbers/);
  assert.match(t, /\n\*\*C1 \(keystone\):\*\* The child was begotten/);
  assert.match(t, /\nC2\. The answer to Mary/);
  assert.match(t, /\nC3\. The line of Matthew/);
  assert.match(t, /The LINK numbers of your Link Examination \[DR3\] follow the defender's premise list/);
  assert.doesNotMatch(t, /j-th block/);
});

test('the defender reads the same chain and the same LINK lines', () => {
  const t = page('D4', rounds);
  assert.match(t, /^THE CHALLENGER'S DECLARED CHAIN -- the challenger's round 1 DECLARED CHAIN/);
  assert.match(t, /The LINK numbers of the challenger's Link Examination \[DR3\]/);
  assert.deepEqual(linkLines(t), linkLines(page('C4', rounds)));
});

test('the page and the sheets read one map', () => {
  const sheet = resolveChallengerLabelMapRows(rounds).filter(r => r.round === 'DR3').map(r => `${r.linkNum}>${r.targetId}`);
  assert.deepEqual(sheet, ['1>C3', '2>C1', '3>C1']);
  assert.deepEqual(linkLines(page('C4', rounds)), sheet);
});

test('one LINK that meets two chain links has no line, and the others keep theirs', () => {
  const two = { ...rounds, DR3: `${DR3}\n## LINK 1 [premise 2]: SUPPORTED\nMatthew 1:20.\n` };
  assert.deepEqual(linkLines(page('C4', two)), ['2>C1', '3>C1']);
});

test('a LINK with no premise in the list has no line', () => {
  const none = { ...rounds, DR3: `${DR3}\n## LINK 9: SUPPORTED\nMatthew 1:20.\n` };
  assert.deepEqual(linkLines(page('C4', none)), ['1>C3', '2>C1', '3>C1']);
});

test('with no premise list in [CR3] the chain stands alone', () => {
  const t = page('C4', { ...rounds, CR3: 'LINK 1: SUPPORTED' });
  assert.match(t, /^YOUR DECLARED CHAIN/);
  assert.doesNotMatch(t, /LINK numbers of/);
});

test('where round 1 declared no chain the page is as it was', () => {
  const r = { ...rounds, DR1: '# Opening\nI press the defender.' };
  assert.equal(challengerDeclaredChainPageBlock(r, 'C4'), '');
  assert.match(page('C4', r), /^YOUR C NUMBERS -- the LINK blocks of your Link Examination \[DR3\], in its order/);
  assert.match(page('D4', r), /^THE C NUMBERS -- the LINK blocks of the challenger's Link Examination \[DR3\]/);
});
