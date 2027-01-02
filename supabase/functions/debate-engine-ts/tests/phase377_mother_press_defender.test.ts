/**
 * The Oracle as Defender presses the seed of David by the mother in a numbered premise of its own (Wall 22540 A, 22545).
 * Round 3 on the topic of the biological father alone; every other page reads what it read before.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase377_mother_press_defender.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import { DEFENDER_ROUND_3 } from '../prompts/oracle_defender_page.ts';
import { PROMPT_SUMS } from '../prompts/prompt_sums.ts';
import { buildPressedWitnessLedger } from '../core/panel_artifacts.ts';
import { before377, NEW_1, NEW_4, NEW_SENTENCE, PARAGRAPH } from './mother_press_fixture.ts';

const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const times = (s: string, x: string): number => s.split(x).length - 1;
const page = (roundKey: string, isOracle: boolean, isBioFatherTopic: boolean): string =>
  buildRoundUserPrompt({ roundKey: roundKey as 'D1', topic: 'T', dpos: 'DP', cpos: 'CP', isOracle, isBioFatherTopic, rounds: { CR1: 'c1', CR2: 'c2', CR3: 'c3', DR1: 'd1', DR2: 'd2', DR3: 'd3' }, extras: { pv: 'PV', cv: 'CV', g1decl: 'GD', g1cl: 'GC', open: 'OP', owb: 'OW', ogrb_d: 'OD', mdg: 'MDG' } });

test('MPD-1 the approved words stand once each, and the page without them is the page of before, letter for letter', () => {
  for (const words of [NEW_1, PARAGRAPH, NEW_SENTENCE, NEW_4]) assert.equal(times(DEFENDER_ROUND_3, words), 1);
  assert.equal(sha(before377(DEFENDER_ROUND_3)), 'aa6a6552c23eee6b462babf713cb6df3676b6d9a83ee5004831491c7e84d4603');
});

test('MPD-2 the Oracle as Defender alone reads them, in Round 3, on this topic alone', () => {
  for (const r of ['D1', 'D2', 'D3', 'D4', 'C1', 'C2', 'C3', 'C4']) for (const oracle of [true, false]) for (const topic of [true, false]) {
    const want = r === 'D3' && oracle && topic ? 1 : 0;
    for (const words of [NEW_1, PARAGRAPH, NEW_SENTENCE, NEW_4]) assert.equal(times(page(r, oracle, topic), words), want, `${r} ${oracle} ${topic}`);
  }
  for (const defenderProfile of ['oracle', 'plain'] as const) {
    const s = buildInitSystemPrompts({ topic: 'T', defenderProfile, challengerProfile: defenderProfile === 'oracle' ? 'plain' : 'oracle', guardsText: '', conclusionsText: '', tensionsText: '', includeRev49SummaryTag: true });
    for (const words of [NEW_1, PARAGRAPH, NEW_SENTENCE, NEW_4]) assert.ok(!(s.dsys + s.csys).includes(words));
  }
});

test('MPD-3 the sum is renewed with his order of this text', () => {
  const sum = PROMPT_SUMS.find(s => s.name === 'DEFENDER_ROUND_3')!;
  assert.equal(sum.sha256, sha(DEFENDER_ROUND_3));
  assert.match(sum.order, /2027-01-01 21:45 CST: "Yes, as written"/);
});

test('MPD-4 the premise the words ask for is read whole: each verse under its link, each MEANS inside its limit', () => {
  const means = [...PARAGRAPH.matchAll(/the MEANS of [^:]+:\d+(?: in this premise)? is: "([^"]+)"/g)].map(m => m[1]);
  assert.equal(means.length, 2);
  for (const m of means) assert.ok(m.length <= 260, String(m.length)); // the engine cuts a MEANS there
  const lines = ["## CHALLENGER'S UNSUPPORTED-L4 PREMISES", '', "1. LINK C5: David's seed carried by Mary's fruit.", '"David\'s seed reached him in that fruit."', 'STEP: David\'s seed reached him in that fruit -- ASSUMES: Mary is of the seed of David -- ROWS GIVE: blessed is the fruit of thy womb', 'PRESSED WITH:',
    `Luke 1:27 "of the house of David" -- MEANS: ${means[0]}`, 'Luke 2:4 "he was of the house and lineage of David" -- MEANS: the house is stated of Joseph.', 'Luke 1:36 "thy cousin Elisabeth" -- MEANS: the cousin is named.',
    'Luke 1:5 "of the daughters of Aaron" -- MEANS: the house of the cousin is Aaron.', 'Numbers 1:2 "by the house of their fathers" -- MEANS: the count is by the fathers.', 'Numbers 1:18 "by the house of their fathers" -- MEANS: the pedigree is by the fathers.'];
  const got = buildPressedWitnessLedger({ CR1: '', DR1: 'C5. KEYSTONE: David\'s seed reached him in that fruit.', CR2: '', DR2: '', CR3: lines.join('\n'), DR3: '', CR4: '', DR4: '' } as any).entries.filter((e: any) => e.side === 'CHALLENGER');
  assert.deepEqual(got.map((e: any) => e.ref), ['Luke 1:27', 'Luke 2:4', 'Luke 1:36', 'Luke 1:5', 'Numbers 1:2', 'Numbers 1:18']);
});
