/** An entered concede that no valid OVERRIDE lifts is not put to the judge for another grade (Wall 18992, 18993, 18995 C). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { concedesThatStand, deriveSeatOutcome, renderLedgerMarkdown } from '../core/verdict_ledger.ts';
import { filterWaveBjReconDiffs } from '../orchestrator/stages_panel.ts';

const L = {
  l1: 'Matthew 1:20 "conceived in her is of the Holy Ghost"', l2: 'gennao, G1080, to procreate', l3: 'Romans 1:3 "made of the seed of David"', l4: 'The rows carry the claim.',
  links: { l1: 'It names the origin.', l2: 'It is the begetting verb.', l3: 'It names the seed.' },
};
const ledger = (status: string, answers: any[] = [{ id: 'D2', answer: 'AGREE', layers: L }, { id: 'C2', answer: 'AGREE', layers: L }]): any => ({
  links: [['D1', 'DEFENDER'], ['D2', 'DEFENDER'], ['C1', 'CHALLENGER'], ['C2', 'CHALLENGER']].map(([id, side]) => ({ id, side, status: id.endsWith('2') ? status : 'STANDS', layers: L })),
  answer_checks: [], collisions: [], concede_answers: answers,
});
const entered: any[] = [{ id: 'D2', side: 'DEFENDER', source: 'COUNT', line_nums: [1] }, { id: 'C2', side: 'CHALLENGER', source: 'COUNT', line_nums: [2] }];
const cp = (list: any[] = entered): any => ({ enforcer_log: [], bad_testimony_dashboard: { config: { concedeByCountEnabled: true }, phase2_entered_conceded: list, entries: [] } });
const sent = (l: any, grade: string, state: any = cp()): string[] => {
  const ref: any = { items: ['D1', 'D2', 'C1', 'C2'].map(id => ({ id, kind: 'link', grade: id.endsWith('2') ? grade : 'NARROWED_SPARED', layers: L, reason: 'r' })) };
  return (filterWaveBjReconDiffs([{ seat: 'sol', verdict_ledger: l } as any], ref, state).diffsBySeat.get('sol') || []).map(d => d.item_id);
};

test('both sides alike: the settled links are not sent, the others are', () => {
  assert.deepEqual(sent(ledger('CONCEDED'), 'STANDS'), ['D1', 'C1']);
  assert.deepEqual(sent(ledger('CONCEDED'), 'NARROWED_SPARED'), ['D1', 'C1']);
  assert.deepEqual(sent(ledger('CONCEDED'), 'STANDS', cp([])), ['D1', 'D2', 'C1', 'C2'], 'nothing entered: as today');
});

test('the Enforcer\'s CONCEDED is still put to a judge that graded otherwise', () => {
  assert.deepEqual(sent(ledger('STANDS'), 'CONCEDED'), ['D1', 'D2', 'C1', 'C2']);
});

test('a valid OVERRIDE, or one whose check still waits, is sent as today', () => {
  const over = (o: object) => [{ id: 'D2', answer: 'OVERRIDE', layers: L, override_ground_status: 'GROUND SHOWN', ...o }, { id: 'C2', answer: 'AGREE', layers: L }];
  assert.deepEqual(sent(ledger('STANDS', over({})), 'NARROWED_SPARED'), ['D1', 'D2', 'C1']);
  assert.deepEqual(sent(ledger('STANDS', over({ layers: null })), 'NARROWED_SPARED'), ['D1', 'C1'], 'without layers it lifts nothing');
  assert.deepEqual(sent(ledger('STANDS', over({ layers: null, override_ground_status: undefined, override_waits: { for: 'CHECK' } })), 'NARROWED_SPARED'), ['D1', 'D2', 'C1']);
  const facts: any[] = [{ ...entered[0], facts: ['a fact'] }];
  assert.deepEqual([...concedesThatStand(facts, over({ override_ground_status: undefined }) as any)], ['D2']);
  assert.deepEqual([...concedesThatStand(facts, over({ override_ground_status: 'GROUND SHOWN' }) as any)], []);
});

test('the sheet says of such a link that it counts as conceded, and nothing where the grade says it', () => {
  const opts = { entered_conceded_links: entered, concede_answers: [] };
  const page = (status: string, o: any) => renderLedgerMarkdown('sol', ledger(status), deriveSeatOutcome(ledger(status), o));
  assert.match(page('STANDS', opts), /DEFENDER D2: STANDS \[ENTERED CONCEDED: IT COUNTS AS CONCEDED\][\s\S]+CHALLENGER C2: STANDS \[ENTERED CONCEDED: IT COUNTS AS CONCEDED\]/);
  assert.doesNotMatch(page('CONCEDED', opts), /IT COUNTS AS CONCEDED/);
  assert.doesNotMatch(page('STANDS', {}), /IT COUNTS AS CONCEDED/);
});
