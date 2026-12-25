/** The rows of a keystone are those its line names and those of the links the line names by number (Wall 18896 E 2, 18899 C). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateOrder7KeystoneJoin, extractOrder7KeystoneRefs, order7RowLaidWords, order7RowsOfKeystone } from '../core/bad_testimony_dashboard.ts';

const chain = (p: string, key: string) =>
  `## DECLARED CHAIN\n1. ${p}1: One (2 Samuel 7:12).\n2. ${p}2: Two (Hebrews 2:16; Romans 1:3).\n3. ${p}3: Three (Matthew 1:20).\n4. ${p}4: Four (Genesis 4:1).\n5. ${p}5: Five (John 6:42).\n6. ${key}`;
const rows = (side: 'DEFENDER' | 'CHALLENGER', key: string, round?: string) => {
  const [p, r1] = side === 'DEFENDER' ? ['D', 'CR1'] : ['C', 'DR1'];
  const k = key.replaceAll('OWN', p);
  return order7RowsOfKeystone({ side, keystone_line: `6. ${k}`, keystone_round: (round || r1) as any }, { [r1]: chain(p, k) }).map(r => r.ref).join('; ');
};

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P175-1 ${side}: ranges, lists and the word link`, () => {
    assert.equal(rows(side, 'OWN6: Yes (Acts 2:30; OWN1 through OWN5).'), 'Acts 2:30; 2 Samuel 7:12; Hebrews 2:16; Romans 1:3; Matthew 1:20; Genesis 4:1; John 6:42');
    assert.equal(rows(side, 'Keystone: No. OWN1 to OWN2 carry this; OWN4 and OWN5 show the rest.'), '2 Samuel 7:12; Hebrews 2:16; Romans 1:3; Genesis 4:1; John 6:42');
    assert.equal(rows(side, 'No. Luke 1:35 (link 2); Matthew 1:18 (link 3).'), 'Luke 1:35; Matthew 1:18; Hebrews 2:16; Romans 1:3; Matthew 1:20');
    assert.equal(rows(side, 'No, by links 1, 2 and 4.'), '2 Samuel 7:12; Hebrews 2:16; Romans 1:3; Genesis 4:1');
  });

  test(`P175-2 ${side}: no other number is read as a link`, () => {
    assert.equal(rows(side, 'OWN6: Yes (Acts 2:30; OWN1, 2 Samuel 7:14).'), 'Acts 2:30; 2 Samuel 7:14; 2 Samuel 7:12');
    assert.equal(rows(side, 'OWN6: Yes, by link 3, 1 Kings 8:19.'), '1 Kings 8:19; Matthew 1:20');
    assert.equal(rows(side, 'OWN6: Yes (Acts 2:30 with G3751).'), 'Acts 2:30');
    const other = side === 'DEFENDER' ? 'C' : 'D';
    assert.equal(rows(side, `OWN6: Yes (Acts 2:30), against ${other}1 to ${other}4.`), 'Acts 2:30');
    assert.equal(rows(side, 'OWN6: Yes (Acts 2:30; OWN1 to OWN5).', side === 'DEFENDER' ? 'CR3' : 'DR3'), 'Acts 2:30', 'a later round has numbers of its own');
  });

  test(`P175-3 ${side}: a line that both readers join to a fact on a row of a named link is entered; one on no row of the keystone is not`, () => {
    const otherSide = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
    const [p, r1, own] = otherSide === 'DEFENDER' ? ['D', 'CR1', 'DR'] : ['C', 'DR1', 'CR'];
    const key = `${p}6: Yes (Acts 2:30; ${p}1 through ${p}5).`;
    const LINE = 'His flesh is of the seed of David, and I infer that it reached him through her.';
    const KEY = 'No man begat him.';
    const rounds: any = { [r1]: chain(p, key), [`${own}1`]: `${KEY}\n${LINE}` };
    const refs = order7RowsOfKeystone({ side: otherSide, keystone_line: `6. ${key}`, keystone_round: r1 as any }, rounds);
    const item = (l1: string, l3 = 'NOT LAID') => ({
      num: 1, line: LINE, answer: 'NO', grants: 'YES', fact: 1,
      layers: { l1, l2: 'sperma (G4690), seed', l3, l4: 'The line holds the row; the fact carries it.', links: { l1: 'The row says it.', l2: 'The word says it.', ...(l3 === 'NOT LAID' ? {} : { l3: 'This row too.' }) } },
    });
    const run = (c: any, d: any, otherKeystoneRefs: any, whole = false): any[] =>
      evaluateOrder7KeystoneJoin({
        side, keystoneEntry: { side, keystone_id: 'K', keystone_line: KEY, keystone_round: `${own}1`, grants: [], other_side_called_grants: [], later_restated_keystone_lines: [] } as any,
        candidateLines: [{ num: 1, round: `${own}1` as any, quote: LINE }], lineFacts: ["Mary is of David's seed"], rounds, terraCStatus: 'OK', terraDStatus: 'OK',
        terraCItems: [c], terraDItems: [d], otherKeystoneRefs, enforceLayers: true,
      }).sideState.joined_lines.map(j => (whole ? j : j.row_ref));
    const words = (j: any) => order7RowLaidWords(j);
    const romans = item('Romans 1:3 "made of the seed of David according to the flesh"');
    assert.deepEqual(run(romans, romans, refs), ['Romans 1:3']);
    assert.deepEqual(run(romans, romans, extractOrder7KeystoneRefs(`6. ${key}`)), [], 'the rows of the line alone refused it');
    const both = item('Romans 1:3 "x"', 'Acts 2:30 "y"');
    assert.deepEqual(run(both, both, refs), ['Acts 2:30'], 'a row of the line itself is printed first');
    // The words that a judge reads name the link, or the keystone where the row stands in its line.
    const n = refs.find(r => r.ref === 'Romans 1:3')!.from_link;
    const inLink = `Romans 1:3 says, a row laid in ${p}${n}, a link the other side's keystone names`;
    assert.equal(words(run(romans, romans, refs, true)[0]), inLink);
    assert.equal(words(run(both, both, refs, true)[0]), "Acts 2:30 says, a row laid in the other side's keystone");
    const acts = item('Acts 2:30 "y"');
    assert.equal(words(run(romans, acts, refs, true)[0]), `${inLink}, and what Acts 2:30 says, a row laid in the other side's keystone`);
    const none = item('Galatians 4:4 "made of a woman"');
    assert.deepEqual(run(romans, none, refs), []);
  });
}
