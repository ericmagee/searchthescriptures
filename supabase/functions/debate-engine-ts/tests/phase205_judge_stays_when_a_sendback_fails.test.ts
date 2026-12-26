/** A judge whose sheet lacks only a found quote, or has an [L4] that is too long, is not removed when the send-back fails twice (Walls 19274 fault 4, 19282 point 4). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveSeatOutcome, parseJudgeLedgerJson } from '../core/verdict_ledger.ts';
import { runWaveBjLayersSendBackForOutcomes } from '../orchestrator/stages_panel.ts';

for (const n of ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED']) process.env[n] = 'true';
const LAYERS = { l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"', l2: 'G4690 sperma: seed, offspring', l3: 'Acts 2:30 "of the fruit of his loins"', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the loins.' }, l4: 'The seed of David stands on both rows.' };
const VERSES = [{ book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' }, { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' }];
const SAID = 'The row names the seed of David, so the grade stands.';
const ROWS = '[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Acts 2:30 "of the fruit of his loins"';
const rounds = { CR1: `D1: x\n${ROWS}`, DR1: `C1: y\n${ROWS}`, CR4: '[L4] Here the seed of David is shown by the row.', DR4: '[L4] Here the seed of David is shown by the row.' };
const GOOD = 'It answers with "the seed of David is shown by the row", which meets it.';
const FALSE_QUOTE = 'It answers with "words that no one wrote in any round", and that meets it.';

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const run = async (check: object, d1: object = {}) => {
    const link = (id: string, s: string, over = {}) => ({ id, side: s, status: 'STANDS', is_keystone: true, layers: LAYERS, statement: SAID, ...over });
    const mine = side === 'DEFENDER' ? 'D1' : 'C1';
    const ledger = parseJudgeLedgerJson(JSON.stringify({
      links: [link('D1', 'DEFENDER', mine === 'D1' ? d1 : {}), link('C1', 'CHALLENGER', mine === 'C1' ? d1 : {})],
      answer_checks: [{ id: 'V1', side, verse: 'Romans 1:3', ...check }], collisions: [], result_statement: 'Both keystones stand on their rows.',
    }))!;
    const judge: any = { seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', raw_text: 'sheet', removed: false, verdict_ledger: ledger, derived_outcome: deriveSeatOutcome(ledger), conversation_messages: [] };
    const cp: any = { run_token: 't', rounds, request: { judges_layers_rule: { enabled: true, consequence_enabled: true } }, seats: { judges: [], alternates: [] }, call_costs: [], enforcer_log: [],
      canonical_checklist: { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [{ id: 'V1', side, verse: 'Romans 1:3' }], collisions: [] } };
    let calls = 0;
    const res = await runWaveBjLayersSendBackForOutcomes(cp, [judge], { llm: { async call() { calls++; throw new Error('no answer'); } }, db: { readVersesByRefs: async () => VERSES } } as any, 'PANEL_LAYERS_SENDBACK', Date.now() + 600_000);
    return { calls, j: res.updatedOutcomes[0], log: res.logs.at(-1)!, before: judge.derived_outcome };
  };

  test(`P205-1 ${side}: a MEETS whose quote is not found keeps its mark, and the judge its vote`, async () => {
    const r = await run({ grade: 'MEETS', statement: FALSE_QUOTE });
    assert.deepEqual([r.calls, r.j.removed, r.j.framework_verdict, r.log.cure_status], [2, false, r.before.verdict_tag, 'ERROR']);
    const c = r.j.verdict_ledger!.answer_checks[0];
    assert.deepEqual([c.grade, c.quote_not_found, c.not_entered_no_layers], ['MEETS', true, undefined]);
  });

  test(`P205-2 ${side}: an [L4] that is too long keeps its grade, and the judge its vote`, async () => {
    const r = await run({ grade: 'MEETS', statement: GOOD }, { layers: { ...LAYERS, l4: `The seed of David stands on both rows. ${'It is so. '.repeat(40)}` } });
    assert.deepEqual([r.calls, r.j.removed, r.j.framework_verdict], [2, false, r.before.verdict_tag]);
  });

  test(`P205-3 ${side}: a ruling without layers still ends the judge as before, with or without its statement`, async () => {
    for (const d of [{ layers: undefined }, { layers: undefined, statement: undefined }]) {
      const r = await run({ grade: 'MEETS', statement: GOOD }, d);
      assert.deepEqual([r.calls, r.j.removed, r.j.framework_verdict], [2, true, 'UNKNOWN']);
    }
  });

  test(`P205-4 ${side}: a ruling that lacks only its statement is not entered, and the judge keeps its seat (Wall 19312, 2)`, async () => {
    const check = await run({ grade: 'MISSES', layers: LAYERS });
    assert.deepEqual([check.calls, check.j.removed, check.log.cure_status], [2, false, 'NOT_ENTERED_NO_LAYERS']);
    const c = check.j.verdict_ledger!.answer_checks[0];
    assert.deepEqual([c.grade, c.not_entered_no_layers, c.not_entered_reason], ['MISSES', true, 'NOT ENTERED: NO STATEMENT']);
    const link = await run({ grade: 'MEETS', statement: GOOD }, { statement: undefined });
    assert.equal(link.j.removed, false);
    const l = link.j.verdict_ledger!.links.find((x: any) => x.id === (side === 'DEFENDER' ? 'D1' : 'C1'))!;
    assert.deepEqual([l.status, l.not_entered_no_layers, l.not_entered_reason], ['STANDS', true, 'NOT ENTERED: NO STATEMENT']);
  });
}
