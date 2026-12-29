import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoundUserPrompt } from '../prompts/intake_prompts.ts';

// The words of Wall 18768 item 3, in both places of the Oracle's page.
const KEPT =
  'A step that you have answered in place, at the pressed verse, with its layers, is not dropped in a later round: answer LINK n: SUPPORTED and exhibit its footing again. Before you narrow a link, set the words you keep beside its Round 1 position: where they do not carry it without the dropped step, do not narrow.';
const rounds = { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g' };
const page = (roundKey: any, isOracle: boolean) =>
  buildRoundUserPrompt({ topic: 'Did Christ have a biological father?', dpos: 'x', cpos: 'y', rounds, roundKey, isOracle } as any);
const KEYS = ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'];

// The Oracle as Challenger has its own prompt since 29 December 2026: tests/phase320_oracle_challenger_own_page.test.ts holds it.
test('P170-1: the Oracle reads the words in Round 3 as Defender, once', () => {
  const read = KEYS.filter(k => page(k, true).includes(KEPT));
  console.log('Oracle pages with the words:', read.join(' '));
  assert.ok(read.includes('D3') && !read.some(k => k.startsWith('C')));
  for (const k of read) assert.equal(page(k, true).split(KEPT).length, 2, `${k}: once`);
  for (const k of KEYS.filter(k => k.startsWith('D'))) assert.ok(!page(k, true).includes('(never to a guard-held reading)'), k);
});

test('P170-2: a plain debater never reads them', () => {
  for (const k of KEYS) assert.ok(!page(k, false).includes('is not dropped in a later round'), k);
});
