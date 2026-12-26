/** A judge's ruling on a collision that comes without its `reason` goes back once, as a link does; blank twice, it is not entered (Wall 19692 E). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyJudgeLayersSendBackReply, applyJudgesLeftOutLayersConsequence, findJudgeDecisionsMissingLayers } from '../core/verdict_ledger.ts';
import { buildJudgeLayersSendBackPrompt } from '../prompts/panel_prompts.ts';

const LAYERS = { l1: 'Genesis 24:54 "And they did eat and drink, he and the men that [were] with him"', l2: 'ebed (H5650): servant', l3: 'Genesis 24:33 "I will not eat, until I have told mine errand"', links: { l1: 'It tells the meal.', l2: 'It names the man.', l3: 'It tells the errand first.' }, l4: 'The errand comes before the meal.' };
const SAID = 'The errand is told first, and then they eat, so both can be true.';
const with_ = (on: string, f: () => void) => {
  const names = ['DECISION_STATEMENTS_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED'];
  const was = names.map(n => process.env[n]);
  process.env[names[0]] = on;
  process.env[names[1]] = 'true';
  try { f(); } finally { names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
};

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const sheet = (grade: string, over: object): any => ({
    links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: LAYERS, reason: SAID }, { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: LAYERS, reason: SAID }],
    answer_checks: [],
    collisions: [{ id: 'P1', target_side: side, def_link: side === 'DEFENDER' ? 'D1' : null, chal_link: side === 'DEFENDER' ? null : 'C1', verse: 'Genesis 24:54', grade, layers: LAYERS, ...over }],
  });
  const find = (l: any) => findJudgeDecisionsMissingLayers(l, { consequenceEnabled: true });
  const GRADES = ['STANDS', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED'];

  test(`P226-1 ${side}: without a sentence it is found, at every grade; a reason or a statement is its sentence, and why_not_fit on a break only`, () => with_('true', () => {
    for (const g of GRADES) {
      for (const bare of [{}, { reason: '' }, { reason: '   ' }, { reason: '-' }, { reason: 'none' }]) assert.deepEqual(find(sheet(g, bare)).map(m => [m.id, m.codes]), [['P1', ['MISSING_STATEMENT']]], `${g} ${JSON.stringify(bare)}`);
      for (const said of [{ reason: SAID }, { layers: { ...LAYERS, statement: SAID } }]) assert.deepEqual(find(sheet(g, said)), [], g);
      for (const why of [SAID, 'It does not say how.', 'Not applicable']) assert.equal(find(sheet(g, { why_not_fit: why, reason: '' })).length, /_BROKEN$/.test(g) ? 0 : 1, `${g} ${why}`);
    }
    assert.match(buildJudgeLayersSendBackPrompt(find(sheet('STANDS', {}))), /P1 \([A-Z]+\)?[^\n]*missing `statement`/);
  }));

  test(`P226-2 ${side}: what comes back is entered, as reason or as statement; the grade stays`, () => with_('true', () => {
    for (const back of [{ statement: SAID }, { reason: SAID }, { statement: '', reason: SAID }]) for (const key of ['items', 'collisions']) {
      const l = sheet('STANDS', {});
      const r = applyJudgeLayersSendBackReply({ seat: 'sol', ledger: l, missingItems: find(l), rawReply: JSON.stringify({ [key]: [{ id: 'P1', grade: 'UNDERDETERMINED', ...back }] }), consequenceEnabled: true });
      assert.deepEqual([r.report.still_missing_ids, r.ledger.collisions![0].reason, r.ledger.collisions![0].grade], [[], SAID, 'STANDS']);
      assert.deepEqual(applyJudgesLeftOutLayersConsequence({ ledger: r.ledger }).notEnteredItems, []);
      assert.equal(r.ledger.collisions![0].layers!.statement, undefined, 'printed once');
      const k = sheet('STANDS', { reason: SAID });
      const link = k.links[side === 'DEFENDER' ? 0 : 1];
      delete link.reason;
      assert.deepEqual(find(k).map(m => m.id), [link.id]);
      const kr = applyJudgeLayersSendBackReply({ seat: 'sol', ledger: k, missingItems: find(k), rawReply: JSON.stringify({ items: [{ id: link.id, ...back }] }), consequenceEnabled: true });
      assert.deepEqual([kr.report.still_missing_ids, kr.ledger.links!.find(l => l.id === link.id)!.reason], [[], SAID], 'a link the same');
    }
  }));

  test(`P226-5 ${side}: the return may name the item as the list that was sent names it`, () => with_('true', () => {
    for (const [id, taken] of [['COLLISION P1', true], ['Collision  p1', true], ['P1', true], ['COLLISION D1', false], ['COLLISION P2', false]] as const) {
      const l = sheet('UNDERDETERMINED', {});
      const r = applyJudgeLayersSendBackReply({ seat: 'sol', ledger: l, missingItems: find(l), rawReply: JSON.stringify({ items: [{ id, reason: SAID }] }), consequenceEnabled: true });
      assert.deepEqual([r.report.still_missing_ids, r.ledger.links!.map(x => x.reason)], [taken ? [] : ['P1'], [SAID, SAID]], id);
    }
  }));

  test(`P226-3 ${side}: blank twice, it is not entered, and the page says what is missing`, () => with_('true', () => {
    for (const blank of [undefined, null, '', '-', 'none', 'n/a']) {
      const l = sheet('STANDS', {});
      const r = applyJudgeLayersSendBackReply({ seat: 'sol', ledger: l, missingItems: find(l), rawReply: JSON.stringify({ items: [{ id: 'P1', statement: blank, reason: blank }] }), consequenceEnabled: true });
      const c = applyJudgesLeftOutLayersConsequence({ ledger: r.ledger });
      assert.equal(c.ledger.collisions![0].not_entered_reason, 'NOT ENTERED: NO STATEMENT', String(blank));
      assert.deepEqual(side === 'DEFENDER' ? c.defNotEnteredIds : c.chalNotEnteredIds, ['P1']);
    }
  }));

  test(`P226-4 ${side}: with the switch of the statements off, as it was`, () => with_('false', () => {
    for (const g of GRADES) assert.deepEqual(find(sheet(g, {})), []);
  }));
}
