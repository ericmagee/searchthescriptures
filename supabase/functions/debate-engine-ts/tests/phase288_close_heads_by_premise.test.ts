/**
 * A close whose heads keep the numbers of the pressed premises (Wall 20663 D; the debate of 12-27, 06:56).
 * The chain declares C1 to C4, the close heads C1 to C6: "C3: NARROWED TO" was read as a narrowing of the declared C3,
 * and a judge that graded C3 STANDS was told that STANDS is not open to it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractDeclaredNarrowedLinkIds, findLastRoundOfOwnLinks } from '../core/verdict_ledger.ts';

const DR1 = [
  '# Opening', '', '## Declared chain', '',
  '1. **C1:** The mother was a virgin when she conceived and was with child. Footing: Matthew 1:23 [L1].',
  '2. **C2:** The begetting was God\'s act by the Holy Ghost. Footing: Luke 1:35 [L1].',
  '3. **C3:** Joseph was his father as husband of his mother and by public reckoning. Footing: Luke 3:23 [L1].',
  '4. **C4:** Christ had no biological father among men. Footing: Matthew 1:20 [L1].',
].join('\n');
const premise = (n: number, link: string, verse: string): string[] => [
  `${n}. LINK ${link}: The line reads "a line of the Challenger, number ${n}."`,
  `STEP: a step -- ASSUMES: a fact -- ROWS GIVE: ${verse} "a row"`,
  'PRESSED WITH:', `${verse} "a row" -- MEANS: what it says. -- [L2] a word`, '',
];
const CR3 = [
  '# Link round', '', '## CHALLENGER\'S UNSUPPORTED-L4 PREMISES', '',
  ...premise(1, 'C4', 'Acts 2:30'), ...premise(2, 'C3', 'Hebrews 7:14'), ...premise(3, 'C4', 'Romans 1:3'),
  ...premise(4, 'C1', 'Isaiah 7:14'), ...premise(5, 'C2', 'Matthew 1:20'), ...premise(6, 'C3', 'Luke 2:48'),
].join('\n');
const DR3 = ['# Link round', '', ...[1, 2, 3, 4, 5, 6].map(n => `### LINK ${n}: SUPPORTED`)].join('\n');
const narrowed = (heads: string[], over: Record<string, string> = {}): string[] =>
  [...extractDeclaredNarrowedLinkIds(
    { CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3, DR4: ['# Close', '', ...heads].join('\n\n'), ...over }, 'CHALLENGER',
  )].sort();
const KEPT = 'NARROWED TO: he is made of the seed of David according to the flesh, and made of a woman.';

test('the debate of 12-27: the head C3 is premise 3, and falls neither on C3 nor, by its number, on the keystone C4', () => {
  assert.deepEqual(narrowed(['### C1: SUPPORTED.', `### C3: ${KEPT}`, '### C6: SUPPORTED.']), []);
});
test('on another link than the keystone the premise map is followed', () => {
  assert.deepEqual(narrowed([`### C2: ${KEPT}`, '### C5: SUPPORTED.']), ['C3']);
  assert.deepEqual(narrowed([`### C5: ${KEPT}`]), ['C2']);
});
test('the keystone is narrowed where the kept words are its own', () => {
  assert.deepEqual(narrowed(['### C1: NARROWED TO: Christ had no biological father.', '### C6: SUPPORTED.']), ['C4']);
});
test('a close that heads only declared numbers is read as before', () => {
  assert.deepEqual(narrowed([`### C3: ${KEPT}`, '### C4: SUPPORTED.']), ['C3']);
});
test('a number that no premise has does not turn the reading', () => {
  assert.deepEqual(narrowed([`### C3: ${KEPT}`, '### C9: SUPPORTED.']), ['C3']);
});
test('a number named in a sentence is no head', () => {
  assert.deepEqual(narrowed([`### C3: ${KEPT}`, 'C6 was pressed with Luke 2:48.']), ['C3']);
});
test('without a premise list there is nothing to turn to', () => {
  assert.deepEqual(narrowed([`### C3: ${KEPT}`, '### C6: SUPPORTED.'], { CR3: '# Link round' }), ['C3']);
});
test('a premise that the list sets under two links holds nothing', () => {
  const two = `${CR3}\n${premise(3, 'C2', 'Luke 1:35').join('\n')}`;
  assert.deepEqual(narrowed([`### C3: ${KEPT}`, '### C6: SUPPORTED.'], { CR3: two }), []);
});
test('the number of a line that only quotes the other side turns nothing', () => {
  assert.deepEqual(narrowed([`### C3: ${KEPT}`, 'C6: [CR4] "a line of the Defender"']), ['C3']);
});
test('the last round of a link is read by the same numbers', () => {
  const last = (heads: string[]): Array<[string, number]> => [...findLastRoundOfOwnLinks(
    { CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3: '', DR4: ['# Close', '', ...heads].join('\n\n') }, 'CHALLENGER')].sort();
  assert.deepEqual(last(['### C2: SUPPORTED.', '### C5: SUPPORTED.']), [['C2', 4], ['C3', 4]]);
  assert.deepEqual(last(['### C2: SUPPORTED.']), [['C2', 4]]);
});
test('both sides alike: the Defender counts by its links, and by the premises only where its close shows it', () => {
  const swap = (t: string): string => t.replace(/\bC(\d)\b/g, 'D$1').replace(/CHALLENGER/g, 'DEFENDER').replace(/Challenger/g, 'Defender');
  const of = (heads: string[]): string[] => [...extractDeclaredNarrowedLinkIds(
    { CR1: swap(DR1), CR2: '', CR3: '', CR4: ['# Close', '', ...heads].join('\n\n'), DR1: '', DR2: swap(CR3), DR3: '', DR4: '' }, 'DEFENDER')].sort();
  assert.deepEqual(of([`### D3: ${KEPT}`, '### D4: SUPPORTED.']), ['D3']);
  assert.deepEqual(of([`### D3: ${KEPT}`, '### D6: SUPPORTED.']), []);
  assert.deepEqual(of([`### D2: ${KEPT}`, '### D6: SUPPORTED.']), ['D3']);
});
test('the Defender answers under its own numbers, and nothing changes', () => {
  const r = { CR1: DR1.replace(/C(\d):/g, 'D$1:'), CR2: '', CR3: '', CR4: `# Close\n\n### D3: ${KEPT}\n\n### D6: SUPPORTED.`, DR1: '', DR2: '', DR3: '', DR4: '' };
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(r, 'DEFENDER')], ['D3']);
});
