/**
 * A break that the Enforcer calls undecided on misses that were all kept back is returned without that ground: its reason,
 * its [L4] and the links to that [L4] are not printed (Wall 20820 C 2, 20829 D 1). On 12-28 MiniMax 4 took P1 and P6
 * over with the words of the misses at V3 and V10, which no judge had seen. Each case is asked for both sides.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase300_kept_back_ground_not_printed.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { filterWaveBjReconDiffs, runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';
import { buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const GROUND = ['THE REASON', 'THE INFERENCE', 'A FOOTING'];
const layers = { l1: 'THE FIRST ROW', l2: 'THE WORD', l3: 'THE OTHER ROWS', links: { l1: 'A FOOTING one', l2: 'A FOOTING two', l3: 'A FOOTING three' }, l4: 'THE INFERENCE' };
const setup = (side: Side, o: { enforcerV?: string; judgeV?: string } = {}) => {
  const link = side === 'DEFENDER' ? 'D3' : 'C3';
  const col = { id: 'P3', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Matthew 1:20' };
  const seat = (name: string, grade: string, v: string) => ({ seat: name, fam: 'openai', api_model: 'm', role: 'panel', removed: false, verdict_ledger: {
    links: [{ id: link, side, status: 'STANDS' }], answer_checks: [{ id: 'V9', side, verse: 'Matthew 1:20', grade: v }], collisions: [{ ...col, grade }], concede_answers: [],
  } });
  const cp = {
    run_token: 'ODV1-p300', rounds: {}, seats: {},
    canonical_checklist: { defender_links: [], challenger_links: [], pressed_verses: [{ id: 'V9', side, verse: 'Matthew 1:20' }], collisions: [{ ...col, target_side: side, verses: ['Matthew 1:20'] }] },
    central_enforcer_ref: { items: [
      { id: 'V9', kind: 'answer_check', grade: o.enforcerV || 'MISSES', layers, reason: 'the answer misses the press' },
      { id: 'P3', kind: 'collision', grade: 'UNDERDETERMINED', layers, reason: 'THE REASON' },
    ] },
  };
  return { cp: cp as any, seats: [seat('one', `${side}_LINK_BROKEN`, 'MEETS'), seat('two', 'STANDS', o.judgeV || 'MEETS')] as any };
};
/** The block of P3 on the page of the judge who broke it. */
const block = (side: Side, o: { enforcerV?: string; judgeV?: string } = {}): string => {
  const { cp, seats } = setup(side, o);
  const page = buildReconsiderationUserPrompt(filterWaveBjReconDiffs(seats, cp.central_enforcer_ref, cp).diffsBySeat.get('one')!, false);
  return page.slice(page.indexOf('ITEM P3 (collision)'), page.indexOf('RETURN STRICT JSON'));
};

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P300-1 ${side}: the return stays, with both grades and the quoted rows, and without the kept back ground`, () => {
    const b = block(side);
    assert.match(b, new RegExp(`^ITEM P3 \\(collision\\): YOUR GRADE = ${side}_LINK_BROKEN \\| CENTRAL ENFORCER = UNDERDETERMINED\n   ENFORCER LAYERS: \\[L1\\] THE FIRST ROW \\| \\[L2\\] THE WORD \\| \\[L3\\] THE OTHER ROWS\n`));
    for (const g of [...GROUND, 'ENFORCER REASON']) assert.ok(!b.includes(g), g);
  });
  test(`P300-2 ${side}: a miss that one judge saw is no kept back ground, so all is printed`, () => {
    const b = block(side, { judgeV: 'MISSES' });
    for (const g of ['THE REASON', 'THE INFERENCE', 'ENFORCER REASON']) assert.ok(b.includes(g), g);
  });
  test(`P300-3 ${side}: with no miss of the Enforcer at the press nothing was kept back, so all is printed`, () => {
    const b = block(side, { enforcerV: 'MEETS' });
    for (const g of ['THE REASON', 'THE INFERENCE']) assert.ok(b.includes(g), g);
  });
  test(`P300-4 ${side}: the log names what was left out, once, and the reference table keeps it`, async () => {
    const { cp, seats } = setup(side);
    const out = await runWaveBjReconPhaseForOutcomes(cp, seats);
    const rows = out.logs.filter(l => l.item === 'P3' && String(l.cure_reason).startsWith('Returned without'));
    assert.equal(rows.length, 1);
    assert.equal(cp.central_enforcer_ref.items[1].reason, 'THE REASON');
    assert.equal(cp.central_enforcer_ref.items[1].layers.l4, 'THE INFERENCE');
  });
}
