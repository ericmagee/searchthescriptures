/**
 * A close that keeps the link numbers of [DR3] (Wall 20453, 3).
 * [DR1] declares C1 to C4; [DR3] answers the pressed premises 1 to 6; the close heads "C1: NARROWED TO" with the
 * words of C4. Read by its number alone, the close took STANDS from C1 on three sheets.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDeclaredNarrowedLinkIds,
  challengerPremiseMapForRounds,
} from '../core/verdict_ledger.ts';
import { filterWaveBjReconDiffs } from '../orchestrator/stages_panel.ts';

const DR1 = [
  '# Opening', '', '## Declared chain', '',
  '1. **C1:** What was in Mary was begotten of the Holy Ghost, so Christ had no biological father. Footing: Matthew 1:20 [L1].',
  '2. **C2:** The answer to her question is the act of God. Footing: Luke 1:35 [L1].',
  '3. **C3:** The line turns from Joseph to the birth of Mary. Footing: Matthew 1:16 [L1].',
  '4. **C4:** His flesh is of David\'s seed, by my inference through Mary. Footing: Romans 1:3 [L1].',
].join('\n');
const CR3 = [
  '# Link round', '', '## CHALLENGER\'S UNSUPPORTED-L4 PREMISES', '',
  '1. LINK C4: The line reads "His flesh is of David\'s seed, by my inference through Mary."',
  'STEP: David\'s flesh reaches the child through Mary -- ASSUMES: a line from David to Mary -- ROWS GIVE: Romans 1:3 "made of the seed of David according to the flesh"',
  'PRESSED WITH:',
  'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" -- MEANS: His flesh is of David\'s seed. -- [L2] sperma (G4690) (seed)',
  '',
  '2. LINK C1: The line reads "What was in Mary was begotten of the Holy Ghost, so Christ had no biological father."',
  'STEP: the Holy Ghost stands in the place of a father -- ASSUMES: that birth of the Spirit shuts out a man -- ROWS GIVE: Matthew 1:20 "of the Holy Ghost"',
  'PRESSED WITH:',
  'John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." -- MEANS: Flesh is born of flesh. -- [L2] sarx (G4561) (flesh)',
].join('\n');
const DR3 = [
  '# Link round', '',
  '## LINK 1: SUPPORTED (David\'s flesh reaches the child through Mary)', '', '[L1] Romans 1:3', '',
  '## LINK 2: SUPPORTED (the Holy Ghost)', '', '[L1] Matthew 1:20',
].join('\n');
const rounds = (dr4: string, over: Record<string, string> = {}) => ({
  CR1: '', CR2: '', CR3, CR4: '', DR1, DR2: '', DR3, DR4: `# Close\n\n${dr4}\n`, ...over,
});
const narrowed = (dr4: string, over: Record<string, string> = {}) =>
  [...extractDeclaredNarrowedLinkIds(rounds(dr4, over), 'CHALLENGER')].sort();

test('the premise map sends 1 to C4 and 2 to C1', () => {
  const map = challengerPremiseMapForRounds(rounds(''));
  assert.equal(map?.get(1), 'C4');
  assert.equal(map?.get(2), 'C1');
});
test('the words of C4 under the heading C1 are a narrowing of C4', () => {
  assert.deepEqual(narrowed('**C1: NARROWED TO: His flesh is real and of David\'s seed according to the flesh.**'), ['C4']);
});
test('the words of C1 under the heading C1 stay on C1', () => {
  assert.deepEqual(narrowed('**C1: NARROWED TO: what was in Mary was begotten of the Holy Ghost.**'), ['C1']);
});
test('words that fit neither link stay on the number written', () => {
  assert.deepEqual(narrowed('**C1: NARROWED TO: the limb I kept.**'), ['C1']);
});
test('two shared words are not enough', () => {
  assert.deepEqual(narrowed('**C1: NARROWED TO: his flesh is from David.**'), ['C1']);
});
test('a tie between the two links stays on the number written', () => {
  assert.deepEqual(narrowed('**C1: NARROWED TO: flesh, seed and David; begotten, Holy, Ghost.**'), ['C1']);
});
test('without a premise list there is no map, and the number written stands', () => {
  assert.deepEqual(narrowed('**C1: NARROWED TO: His flesh is real and of David\'s seed according to the flesh.**', { CR3: '# Link round' }), ['C1']);
});
test('a true replacement of C2 by the words of C4 is not moved: premise 2 goes to C1', () => {
  assert.deepEqual(narrowed('**C2: NARROWED TO: His flesh is real and of David\'s seed according to the flesh.**'), ['C2']);
});
test('the Defender: its link round keeps its own numbers, so nothing is moved', () => {
  const r = { CR1: DR1.replace(/C(\d):/g, 'D$1:'), DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', DR4: '',
    CR4: '# Close\n\n**D1: NARROWED TO: His flesh is real and of David\'s seed according to the flesh.**\n' };
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(r, 'DEFENDER')], ['D1']);
});

const seat = (grades: Record<string, string>) => ({
  seat: 'one', role: 'panel',
  verdict_ledger: { links: Object.entries(grades).map(([id, status]) => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status })), answer_checks: [], collisions: [] },
}) as any;
const layers = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'G4690 seed', l3: 'Acts 2:30 "fruit of his loins"', l4: 'It stands on both.' };
const ref = (grades: Record<string, string>) => ({ items: Object.entries(grades).map(([id, grade]) => ({ id, kind: 'link', grade, layers, reason: 'x' })) }) as any;
const returned = (dr4: string, ledger: Record<string, string>, enforcer: Record<string, string>, over: Record<string, string> = {}) => {
  const out = filterWaveBjReconDiffs([seat(ledger)], ref(enforcer), { rounds: rounds(dr4, over) } as any);
  return { sent: (out.diffsBySeat.get('one') || []).map((d: any) => `${d.item_id} ${d.enforcer_grade}`), kept: out.blockedZeroBlindBreaks.map(b => b.item_id) };
};
const C4_UNDER_C1 = '**C1: NARROWED TO: His flesh is real and of David\'s seed according to the flesh.**';
test('STANDS for C1 is returned, now that the close is read as C4', () => {
  assert.deepEqual(returned(C4_UNDER_C1, { C1: 'CONCEDED' }, { C1: 'STANDS' }), { sent: ['C1 STANDS'], kept: [] });
});
test('STANDS for the link that is headed NARROWED TO is not returned, and that is recorded', () => {
  assert.deepEqual(returned(C4_UNDER_C1, { C4: 'CONCEDED' }, { C4: 'STANDS' }), { sent: [], kept: ['C4'] });
});
test('another grade for that link is returned as before', () => {
  assert.deepEqual(returned(C4_UNDER_C1, { C4: 'CONCEDED' }, { C4: 'NARROWED_SPARED' }), { sent: ['C4 NARROWED_SPARED'], kept: [] });
});
test('the same for the Defender', () => {
  const cr4 = '# Close\n\n**D2: NARROWED TO: the kept limb.**\n';
  assert.deepEqual(returned('', { D2: 'CONCEDED', D3: 'CONCEDED' }, { D2: 'STANDS', D3: 'STANDS' }, { CR4: cr4 }), { sent: ['D3 STANDS'], kept: ['D2'] });
});
