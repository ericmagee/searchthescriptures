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

// ---- Walls 20705 to 20707: each case on both sides ----
const OWN_WORDS = 'NARROWED TO: Christ had no biological father among men.';
const SAME_NUMBER = CR3.replace('4. LINK C1:', '4. LINK C4:');
const TWO_LINKS = `${CR3}\n${premise(1, 'C2', 'Luke 1:35').join('\n')}`;
const swapped = (t: string): string => t.replace(/\bC(\d)\b/g, 'D$1').replace(/CHALLENGER/g, 'DEFENDER').replace(/Challenger/g, 'Defender');
const bothSides = (heads: string[], list = CR3): [string[], string[]] => [
  narrowed(heads, { CR3: list, DR3: '' }),
  [...extractDeclaredNarrowedLinkIds(
    { CR1: swapped(DR1), CR2: '', CR3: '', CR4: swapped(['# Close', '', ...heads].join('\n\n')), DR1: '', DR2: swapped(list), DR3: '', DR4: '' }, 'DEFENDER',
  )].sort().map(id => id.replace('D', 'C')),
];
const alike = (heads: string[], want: string[], list = CR3): void => assert.deepEqual(bothSides(heads, list), [want, want], heads[0]);

// Wall 20722: the head that turns the reading may itself be a bare LINK head.
for (const [head, turn] of [['C', '### C6: SUPPORTED.'], ['LINK ', '### C6: SUPPORTED.'], ['LINK ', '### LINK 6: SUPPORTED.'], ['C', '### LINK 6: SUPPORTED.']]) {
  test(`head "${head}<n>", turned by "${turn}": premise and link of one number are the keystone: it is held, whatever the kept words`, () => {
    alike([`### ${head}4: ${OWN_WORDS}`, turn], ['C4'], SAME_NUMBER);
    alike([`### ${head}4: ${KEPT}`, turn], ['C4'], SAME_NUMBER);
  });
  test(`head "${head}<n>", turned by "${turn}": the premise of the keystone under another number: only the keystone's own words hold it`, () => {
    alike([`### ${head}1: ${OWN_WORDS}`, turn], ['C4']);
    alike([`### ${head}1: ${KEPT}`, turn], []);
    alike([`### ${head}3: ${KEPT}`, turn], []);
  });
  test(`head "${head}<n>", turned by "${turn}": a premise under two links holds nothing, a premise of another link holds that link`, () => {
    alike([`### ${head}1: ${OWN_WORDS}`, turn], [], TWO_LINKS);
    alike([`### ${head}2: ${KEPT}`, turn], ['C3']);
  });
}
test('a gloss in the head, or a head that stands alone, turns the reading; a round tag there does not', () => {
  for (const turn of ['### C6 (public reckoning): SUPPORTED.', '### C6 [premise 6]: SUPPORTED.', '### C6']) alike([`### C2: ${KEPT}`, turn], ['C3']);
  alike([`### C2: ${KEPT}`, 'C6 [CR4]: "a line"'.replace('CR4', 'DR4')], ['C2']);
  alike([`### C2: ${KEPT}`, 'C6 [CR4]: "a line"'], ['C2']);
});
test('the last round of a link follows a LINK head of such a close by the same map, both sides', () => {
  const heads = ['# Close', '', '### LINK 5: SUPPORTED.', '', '### C6: SUPPORTED.'].join('\n');
  const c = findLastRoundOfOwnLinks({ CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3: '', DR4: heads }, 'CHALLENGER');
  const d = findLastRoundOfOwnLinks({ CR1: swapped(DR1), CR2: '', CR3: '', CR4: swapped(heads), DR1: '', DR2: swapped(CR3), DR3: '', DR4: '' }, 'DEFENDER');
  assert.deepEqual([...c].sort(), [['C2', 4], ['C3', 4]]);
  assert.deepEqual([...d].sort(), [['D2', 4], ['D3', 4]]);
});
test('Round 3 is read as before: a LINK head there is not turned by the close', () => {
  const r = { CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3: `# Link round\n\n### LINK 3: ${KEPT}`, DR4: '# Close\n\n### C6: SUPPORTED.' };
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(r, 'CHALLENGER')], ['C4']);
});

test('Wall 20722: a close of LINK heads alone gives no link that was never declared, both sides', () => {
  const heads = ['# Close', '', '### LINK 5: SUPPORTED.', '', '### LINK 6: SUPPORTED.'].join('\n');
  const c = findLastRoundOfOwnLinks({ CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3: '', DR4: heads }, 'CHALLENGER');
  const d = findLastRoundOfOwnLinks({ CR1: swapped(DR1), CR2: '', CR3: '', CR4: heads, DR1: '', DR2: swapped(CR3), DR3: '', DR4: '' }, 'DEFENDER');
  assert.deepEqual([...c].sort(), [['C2', 4], ['C3', 4]]);
  assert.deepEqual([...d].sort(), [['D2', 4], ['D3', 4]]);
});
test('LINK heads: the premise named in the head goes before the number, and a round tag turns nothing', () => {
  alike([`### LINK 2: ${OWN_WORDS}`, '### LINK 2 [premise 6]: SUPPORTED.'], ['C3']);
  const d = (turn: string): string[] => bothSides([`### LINK 2: ${KEPT}`, turn])[1];
  assert.deepEqual(d('### LINK 6 [premise 2]: SUPPORTED.'), ['C2']);
  assert.deepEqual(d('LINK 6 [CR4]: "a line"'), ['C2']);
  assert.deepEqual(d('LINK 6: [CR4] "a line"'), ['C2']);
});
test('Wall 20717 E 1: a LINK head that names its chain link is that link, both sides, and its number still shows the count', () => {
  alike([`### LINK 3 (chain C1): ${KEPT}`], ['C1']);
  alike([`### LINK 3 (chain C1): ${KEPT}`, '### LINK 6: SUPPORTED.'], ['C1']);
  alike([`### LINK 1: ${KEPT}`, '### LINK 6 (chain C3): SUPPORTED.'], []);
  alike([`### LINK 2: ${KEPT}`, '### LINK 6 (chain C3): SUPPORTED.'], ['C3']);
  assert.deepEqual(bothSides([`### LINK 3 (chain C9): ${KEPT}`])[1], ['C3']);
  assert.deepEqual(bothSides([`### LINK 3 (chain C1 to C4): ${KEPT}`])[1], ['C3']);
  alike([`### LINK 2: ${KEPT} (premise 2, chain C1)`, '### LINK 6: SUPPORTED.'], ['C1']); // the gloss may stand at the end of the head
  const heads = ['# Close', '', '### LINK 5: SUPPORTED.', '', '### LINK 6 (chain C1): SUPPORTED.'].join('\n');
  const c = findLastRoundOfOwnLinks({ CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3: '', DR4: heads }, 'CHALLENGER');
  const d = findLastRoundOfOwnLinks({ CR1: swapped(DR1), CR2: '', CR3: '', CR4: swapped(heads), DR1: '', DR2: swapped(CR3), DR3: '', DR4: '' }, 'DEFENDER');
  assert.deepEqual([...c].sort(), [['C1', 4], ['C2', 4]]);
  assert.deepEqual([...d].sort(), [['D1', 4], ['D2', 4]]);
});

test('Wall 20737 A: both readers take the chain link that a LINK head names, in Rounds 3 and 4, turned or not, both sides', () => {
  const at = (round: 'R3' | 'R4', lines: string[]): Array<[string[], Array<[string, number]>]> => (['CHALLENGER', 'DEFENDER'] as const).map(side => {
    const own = side === 'CHALLENGER' ? 'D' : 'C';
    const text = ['# Round', '', ...lines].join('\n\n');
    const r: Record<string, string> = side === 'CHALLENGER'
      ? { CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3: '', DR4: '' }
      : { CR1: swapped(DR1), CR2: '', CR3: '', CR4: '', DR1: '', DR2: swapped(CR3), DR3: '', DR4: '' };
    r[`${own}${round}`] = side === 'CHALLENGER' ? text : swapped(text);
    const c = (id: string): string => id.replace('D', 'C');
    return [[...extractDeclaredNarrowedLinkIds(r, side)].map(c).sort(), [...findLastRoundOfOwnLinks(r, side)].map(([id, n]): [string, number] => [c(id), n]).sort()];
  });
  for (const [round, n] of [['R3', 3], ['R4', 4]] as const) {
    for (const head of [`### LINK 3 (chain C1): ${KEPT}`, `### LINK 3 [premise 3, chain C1]: ${KEPT}`, `### LINK 3: ${KEPT} (premise 3, chain C1)`, `### LINK 3: ${KEPT} (premise 3, chain C1).`]) {
      for (const [ids, last] of at(round, [head])) assert.deepEqual([ids, last], [['C1'], [['C1', n]]], `${round} ${head}`);
    }
    // No gloss names the link: both readers fall back to the same number, and a sentence that speaks of a chain names none.
    for (const [ids, last] of at(round, [`### LINK 3: ${KEPT} It stands with chain C1.`])) assert.deepEqual(last.map(([id]) => id), ids);
  }
  for (const head of [`### LINK 2 (chain C1): ${KEPT}`, `### LINK 2: ${KEPT} (premise 2, chain C1)`]) {
    for (const [ids, last] of at('R4', [head, '### LINK 6: SUPPORTED.'])) assert.deepEqual([ids, last], [['C1'], [['C1', 4], ['C3', 4]]], head);
  }
});
