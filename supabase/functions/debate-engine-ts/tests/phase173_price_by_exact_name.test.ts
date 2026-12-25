/** Only a price row of exactly the stored name gives a price; any other call has none, and the report names the model (Wall 18862 item 3). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDebateMarkdown, priceRowName, resolveCallCostUsd } from '../orchestrator/stages_persist.ts';

const ROWS = [
  { model: 'glm-5.3', input_per_m: 1.4, output_per_m: 4.4, cache_read_per_m: 0.26 },
  { model: 'gpt-6.1-sol', input_per_m: 2, output_per_m: 10, cache_read_per_m: 0.1 },
  { model: 'claude-sonnet-5-6', input_per_m: 2, output_per_m: 10, cache_read_per_m: 0.1 },
  { model: 'minimax/minimax-m4', input_per_m: 0.8, output_per_m: 3.1, cache_read_per_m: 0.05 },
  { model: 'gemini-helium', input_per_m: 1.5, output_per_m: 7.5, cache_read_per_m: 0.075 },
];
const call = (m: string, more: Record<string, unknown> = {}) => ({ stage: 'X', seat: 's', model: m, m, i: 1000, o: 100, cr: 0, w5: 0, w1: 0, ...more }) as any;

test('P173-1 a longer name does not take the price of a shorter one', () => {
  assert.deepEqual(resolveCallCostUsd(call('glm-5.3-flashx-legal'), ROWS), { usd: null, src: 'unpriced' });
  assert.deepEqual(resolveCallCostUsd(call('gpt-6.1-sol-mini'), ROWS), { usd: null, src: 'unpriced' });
});

test('P173-2 the exact name is priced, with the vendor and the form of the number read as the database reads them', () => {
  for (const [m, usd] of [['glm-5.3', 0.00184], ['openai/gpt-6.1-sol', 0.003], ['anthropic/claude-sonnet-5.6', 0.003], ['google/gemini-helium', 0.00225], ['minimax/minimax-m4', 0.00111]] as const) {
    assert.deepEqual(resolveCallCostUsd(call(m), ROWS), { usd, src: 'price list' }, m);
  }
  assert.equal(priceRowName('z-ai/glm-5.3'), 'z-ai/glm-5.3');
  assert.deepEqual(resolveCallCostUsd(call('z-ai/glm-5.3'), ROWS), { usd: null, src: 'unpriced' });
  assert.deepEqual(resolveCallCostUsd(call(''), ROWS), { usd: null, src: 'unpriced' });
});

test('P173-3 a billed call keeps its bill, with or without a row', () => {
  assert.deepEqual(resolveCallCostUsd(call('tencent/hy4', { b: 0.02 }), ROWS), { usd: 0.02, src: 'billed' });
});

const report = (calls: any[], prices: any) =>
  formatDebateMarkdown({
    run_token: 'T', request: { topic: 'Did Christ have a biological father?', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'chatgpt', profile: 'plain' } }, flags: {}, model_catalog: [], seats: { defender: {}, challenger: {}, judges: [] },
    rounds: { d1: '', c1: '', d2: '', c2: '', d3: '', c3: '', d4: '', c4: '' }, round_records: [], verse_sheets: { all: [] }, panel_judgments: [], alt1_judgments: [], alt2_judgments: [],
    call_costs: calls, enforcer_log: [], done: true,
  } as any, false, { modelPrices: prices });

test('P173-4 the report names the model without a price, and only that one', () => {
  const md = report([call('gpt-6.1-sol'), call('glm-5.3-flashx-legal'), call('glm-5.3-flashx-legal'), call('glm-5.3', { priced: false })], ROWS);
  assert.match(md, /no price in the price list for glm-5\.3-flashx-legal \(2 calls\)\)/);
  assert.match(report([call('gpt-6.1-sol'), call('glm-5.3-flashx-legal')], ROWS), /glm-5\.3-flashx-legal \(1 call\)/);
  assert.match(md, /3 unpriced; actual cost higher than recorded figure/);
});

test('P173-5 all priced, or no price list read: no model is named', () => {
  assert.doesNotMatch(report([call('gpt-6.1-sol')], ROWS), /no price in the price list/);
  assert.doesNotMatch(report([call('gpt-6.1-sol')], null), /no price in the price list/);
});
