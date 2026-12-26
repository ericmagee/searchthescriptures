/** An answer that stands on two layers of its earlier round: AG's cases of Wall 19769 C 3, and W4's of 19762 B 6. Both sides alike. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { twoLayersStoodBefore } from '../core/refused_answer.ts';
import { decisionsGroundedOnSilence } from '../core/silence_ground.ts';

const on = <T>(fn: () => T): T => {
  const was = process.env.ANSWER_ON_TWO_LAYERS_ENABLED;
  process.env.ANSWER_ON_TWO_LAYERS_ENABLED = 'true';
  try { return fn(); } finally {
    if (was === undefined) delete process.env.ANSWER_ON_TWO_LAYERS_ENABLED; else process.env.ANSWER_ON_TWO_LAYERS_ENABLED = was;
  }
};
const LINE = 'So the seed came of a man of that house.';
const ACTS = 'Acts 2:30: "that of the fruit of his loins, according to the flesh"';
const FIRST = [
  `[L1] ${ACTS}`,
  '[L2] G3751 osphys: "the loin, hip"',
  '[L2] H5959 almah: "a lass, damsel", not H1330 bethulah: "a separated one"',
  '[L2] sperma (G4690) "seed, offspring" and karpos (G2590) "fruit"',
  `[L4] ${LINE}`,
].join('\n');

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  const stands = (l2: string, o: { charge?: string; first?: string } = {}): boolean => {
    const charge = o.charge ?? LINE;
    return on(() => twoLayersStoodBefore('the rows', [charge], `**Entry on my line [${p}2]:** ${charge}\n\nANSWERED.\n[L1] ${ACTS}\n${l2}\nSo the rows carry it.`, o.first ?? FIRST));
  };

  test(`P234-1 ${side}: a numbered row counts by a word that says something, not by "a" or "the"`, () => {
    for (const w of ['the loin, hip', 'loin', 'the loin']) assert.equal(stands(`[L2] G3751: "${w}"`), true, w);
    for (const w of ['the', 'a', 'of', 'an']) assert.equal(stands(`[L2] G3751: "${w}"`, { first: `${FIRST}\n[L2] G3751: "the a of an loin"` }), false, w);
    const greek = `[L1] ${ACTS}\n[L2] G3751: "\u1f40\u03c3\u03c6\u03cd\u03c2"\n[L2] H1: "\u05d0\u05d1"\n[L4] ${LINE}`;
    assert.equal(stands('[L2] G3751: "\u1f40\u03c3\u03c6\u03cd\u03c2"', { first: greek }), true, 'a Greek word');
    assert.equal(stands('[L2] H1: "\u05d0\u05d1"', { first: greek }), true, 'a Hebrew word of two letters');
  });

  test(`P234-2 ${side}: a word belongs to the number that stands beside it, and to no other number of that line`, () => {
    for (const [row, want] of [
      ['[L2] H5959: "a lass, damsel"', true], ['[L2] H1330: "a separated one"', true], ['[L2] H1330: "a lass, damsel"', false], ['[L2] H5959: "a separated one"', false],
      ['[L2] sperma (G4690): "seed, offspring"', true], ['[L2] G2590: "fruit"', true], ['[L2] G2590: "seed, offspring"', false], ['[L2] G4690: "fruit"', false],
      ['[L2] G3751: "seed, offspring"', false], ['[L2] "seed, offspring" (G4690)', true],
    ] as const) assert.equal(stands(row), want, row);
    const behind = `[L1] ${ACTS}\n[L2] "seed, offspring" (G4690) and "the loin, hip" (G3751)\n[L4] ${LINE}`;
    for (const [row, want] of [['[L2] G4690: "seed, offspring"', true], ['[L2] G3751: "the loin, hip"', true], ['[L2] G4690: "the loin, hip"', false], ['[L2] G3751: "seed, offspring"', false]] as const)
      assert.equal(stands(row, { first: behind }), want, `behind: ${row}`);
    const bare = `[L1] ${ACTS}\n[L2] G3751 osphys "the loin, hip", and "seed, offspring" G4690\n[L4] ${LINE}`;
    for (const [row, want] of [['[L2] G4690: "seed, offspring"', true], ['[L2] G3751: "the loin, hip"', true], ['[L2] G3751: "seed, offspring"', false]] as const)
      assert.equal(stands(row, { first: bare }), want, `without brackets: ${row}`);
    // The forms that stood in the debates of 12-24 and 12-25: the verse's word before its original, and the original first.
    const real = `[L1] ${ACTS}\n[L2] Synerchomai (G4905) is rendered "come (together)". "Was found" is heurisko (G2147), "to find".\n[L2] "just" is dikaios (G1342): "equitable, righteous." "make her a publick example" is paradeigmatizo (G3856): "to expose to infamy".\n[L2] dikaios (G1342, "being just") and me thelon (G3361 and G2309, "not willing") are two participles.\n[L4] ${LINE}`;
    for (const [row, want] of [
      ['[L2] "Was found" is heurisko (G2147), "to find"', true], ['[L2] G4905: "come (together)"', true], ['[L2] G4905: "to find"', false], ['[L2] G4905: "Was found"', false],
      ['[L2] "just" is dikaios (G1342): "equitable, righteous."', true], ['[L2] paradeigmatizo (G3856), "to expose to infamy"', true], ['[L2] G1342: "to expose to infamy"', false], ['[L2] G3856: "equitable, righteous"', false],
      ['[L2] dikaios (G1342, "being just")', true], ['[L2] me thelon (G3361 and G2309, "not willing")', true], ['[L2] G2309: "not willing"', true], ['[L2] G1342: "not willing"', false],
    ] as const) assert.equal(stands(row, { first: real }), want, `as in the debates: ${row}`);
    for (const row of real.split('\n').filter(l => l.startsWith('[L2]'))) assert.equal(stands(row, { first: real }), true, row);
    // The same row given again as it stood.
    for (const row of FIRST.split('\n').filter(l => l.startsWith('[L2]'))) assert.equal(stands(row), true, row);
  });

  test(`P234-3 ${side}: a number that never stood before is not carried in beside one that did`, () => {
    for (const row of ['[L2] G3751 and G9999: "the loin, hip"', '[L2] G9999, G3751: "loin"', '[L2] G3751: "the loin, hip" and G9999', '[L2] G3751 G4690: "the loin, hip"']) assert.equal(stands(row), false, row);
  });

  test(`P234-4 ${side}: a charged [L2] line is no ground for itself, whole or by its word`, () => {
    const charge = '[L2] G3751 osphys: "the loin, hip"';
    for (const row of [charge, '[L2] G3751: "loin"', '[L2] G3751 osphys: "the loin, hip" stands here']) assert.equal(stands(row, { charge }), false, row);
    assert.equal(stands('[L2] H5959: "a lass, damsel"', { charge }), true, 'another row is one');
  });

}

test('P234-7: "nowhere silent" is no silence', () => {
  const found = (reason: string): number => {
    const layers = { l1: 'x', l2: 'y', l3: 'z', l4: '', links: {} };
    return decisionsGroundedOnSilence({ links: [{ id: 'D1', side: 'DEFENDER', status: 'BROKEN', reason, layers }], collisions: [], answer_checks: [] } as never).length;
  };
  assert.equal(found('The text is silent.'), 1);
  assert.equal(found('The text nowhere is silent on it.'), 0);
});
