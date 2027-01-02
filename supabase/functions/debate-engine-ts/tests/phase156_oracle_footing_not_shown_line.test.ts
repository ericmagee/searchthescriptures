import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import { before377 } from './mother_press_fixture.ts';

const OLD = 'say in one sentence that the question is still open and name the fact.';
const NEW =
  'If the answers still show no such footing for the fact, name the fact and say in one [L4] sentence of that same block, after its [L1], [L2] and [L3], that its footing is not shown. Where your opponent has called it an inference, or has granted that no row states it, quote those words beside it. Do not write that the question is open, unless a drift guard above holds it open. On a line to David through Mary, write first what the rows state: the house of David is stated of Joseph (Luke 1:27, Luke 2:4). Then write: "A line of David through Mary is my opponent\'s own inference." Do not grant that both carriers stand. Keep this out of the STEP, ASSUMES and ROWS GIVE lines.';

const KEYS = ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'] as const;
const rounds = Object.fromEntries(['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'].map(k => [k, `text of ${k}`]));
const prompt = (roundKey: string, isOracle: boolean) =>
  buildRoundUserPrompt({ topic: 'Did Christ have a biological father?', roundKey, isOracle, rounds, extras: {} } as never);

// The Oracle as Challenger has its own prompt since 29 December 2026: tests/phase320_oracle_challenger_own_page.test.ts holds it.
test('FN-1: the Oracle as Defender reads the new line once in every round, and the old line nowhere', () => {
  for (const key of KEYS.filter(k => k.startsWith('D'))) {
    const text = before377(prompt(key, true)); // Round 3 carries more words since WALL-22540: phase377 holds them
    assert.equal(text.split(NEW).length - 1, 1, key);
    assert.ok(!text.includes(OLD), key);
  }
});

test('FN-2: a plain debater reads neither line', () => {
  for (const key of KEYS) {
    const text = prompt(key, false);
    assert.ok(!text.includes(NEW) && !text.includes(OLD), key);
  }
});
