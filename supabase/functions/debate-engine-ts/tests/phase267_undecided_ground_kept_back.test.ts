/**
 * A return from STANDS to undecided goes only with its ground (Wall 20478, 20480 item 3). On 12-28 the Enforcer's
 * MISSES at V9, V14 and V16 were kept back, for no judge had seen a miss, and P3, P4 and P5 that rest on them were sent.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { filterWaveBjReconDiffs } from '../orchestrator/stages_panel.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const ask = (side: Side, o: { enforcerV?: string; judgeV?: string; from?: string; to?: string; conceded?: boolean; twoVerses?: boolean }) => {
  const link = side === 'DEFENDER' ? 'D3' : 'C3';
  const col = { id: 'P3', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Matthew 1:20' };
  const other: Side = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const seat = (name: string, v: string) => ({ seat: name, role: 'panel', verdict_ledger: {
    links: [{ id: link, side, status: o.conceded ? 'CONCEDED' : 'STANDS' }],
    answer_checks: [{ id: 'V9', side, verse: 'Matthew 1:20', grade: v }, { id: 'V10', side, verse: 'John 3:6', grade: 'MEETS' }, { id: 'V11', side: other, verse: 'Matthew 1:20', grade: 'MEETS' }],
    collisions: [{ ...col, grade: o.from || 'STANDS' }], concede_answers: [],
  } });
  const ref = { items: [
    { id: 'V9', kind: 'answer_check', grade: o.enforcerV || 'MISSES' },
    { id: 'V10', kind: 'answer_check', grade: o.twoVerses ? 'UNANSWERED' : 'MEETS' },
    { id: 'V11', kind: 'answer_check', grade: 'MEETS' },
    { id: 'P3', kind: 'collision', grade: o.to || 'UNDERDETERMINED' },
  ] };
  const cp = {
    canonical_checklist: { defender_links: [], challenger_links: [],
      pressed_verses: [{ id: 'V9', side, verse: 'Matthew 1:20' }, { id: 'V10', side, verse: 'John 3:6' }, { id: 'V11', side: other, verse: 'Matthew 1:20' }],
      collisions: [{ ...col, target_side: side, verses: ['Matthew 1:20', 'John 3:6'] }] },
    bad_testimony_dashboard: { config: { concedeByCountEnabled: true }, phase2_entered_conceded: o.conceded ? [{ id: link, side }] : [] },
  };
  const out = filterWaveBjReconDiffs([seat('one', 'MEETS'), seat('two', o.judgeV || 'MEETS')] as any, ref as any, cp as any);
  return (out.diffsBySeat.get('one') || []).some(d => d.item_id === 'P3');
};

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`${side}: undecided is kept back with the misses it rests on`, () => assert.equal(ask(side, {}), false));
  test(`${side}: one judge saw the miss, so ground and grade both go`, () => assert.equal(ask(side, { judgeV: 'MISSES' }), true));
  test(`${side}: a second verse the Enforcer found unanswered is sent, so the grade goes`, () => assert.equal(ask(side, { twoVerses: true }), true));
  test(`${side}: no miss of the Enforcer at that press, so nothing was kept back`, () => assert.equal(ask(side, { enforcerV: 'MEETS' }), true));
  test(`${side}: a break called undecided is returned as before`, () => assert.equal(ask(side, { from: `${side}_LINK_BROKEN` }), true));
  test(`${side}: undecided called STANDS is returned as before`, () => assert.equal(ask(side, { from: 'UNDERDETERMINED', to: 'STANDS' }), true));
  test(`${side}: a press on a link whose concede stands is not returned`, () => assert.equal(ask(side, { enforcerV: 'MEETS', conceded: true }), false));
}
