/** The send-back of a waiting override asks for `concede_answers`, and reads what the judge gives there (Walls 19274 M3, M9; 19282 point 8). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stagePanelOverrideCheck } from '../orchestrator/stages_panel.ts';

for (const n of ['OVERRIDE_KEYSTONE_FACT_ENABLED', 'OVERRIDE_TWO_APPROVERS_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED', 'DECISION_STATEMENTS_ENABLED']) process.env[n] = 'true';
const LAYERS = { l1: 'Romans 1:3 "made of the seed of David according to the flesh"', l2: 'G4690 sperma: seed, offspring', l3: 'Acts 2:30 "of the fruit of his loins"', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the loins.' }, l4: 'The seed of David stands on both rows.' };
const SAID = 'The rows laid do not lift the entered line, so the concede stands.';

for (const [side, id] of [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const) {
  const run = async (reply: object) => {
    const cp: any = createInitialCheckpoint({ topic: 't', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3 } as any, 'p207');
    cp.rounds = { CR1: 'D1: x', DR1: 'C1: y' };
    cp.seats = { judges: [], alternates: [] };
    cp.canonical_checklist = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] };
    cp.bad_testimony_dashboard = { enabled: true, config: { enabled: true, partAEnabled: true, phase2Enabled: true, concedeByCountEnabled: true }, keystone_grants_entries: [], phase2_ledger: [], phase2_entered_conceded: [{ id, side, source: 'COUNT', line_nums: [1] }] };
    const links = [['D1', 'DEFENDER'], ['C1', 'CHALLENGER']].map(([i, s]) => ({ id: i, side: s, status: 'STANDS', is_keystone: true, layers: LAYERS }));
    const waits = { id, answer: 'OVERRIDE', lines: ['x'], layers: LAYERS, override_ground_status: 'GROUND NOT SHOWN', override_waits: { for: 'SEND_BACK', send_line: 'Give the ground.' } };
    cp.panel_judgments = [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, conversation_messages: [], verdict_ledger: { links, answer_checks: [], collisions: [], concede_answers: [waits] } }];
    const sent: string[] = [];
    const next = await stagePanelOverrideCheck(cp, { llm: { async call(r: any) { sent.push(r.messages.at(-1).content); return { text: JSON.stringify(reply), finish_reason: 'stop' }; } }, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any);
    return { sent, ca: next.panel_judgments[0].verdict_ledger!.concede_answers![0] };
  };

  test(`P207-1 ${side}: the form holds concede_answers, and an answer in that form is heard`, async () => {
    const { sent, ca } = await run({ concede_answers: [{ id, answer: 'AGREE', layers: LAYERS, statement: SAID }], links: [], answer_checks: [], collisions: [] });
    assert.equal(sent.length, 1);
    assert.match(sent[0], /\{"concede_answers":\[\.\.\.\],"links":/);
    assert.deepEqual([ca.answer, ca.layers?.statement, ca.override_waits], ['AGREE', SAID, undefined]);
  });

  test(`P207-2 ${side}: an AGREE without its statement is asked once more; then the concede stands and the page says that no answer came`, async () => {
    const { sent, ca } = await run({ concede_answers: [{ id, answer: 'AGREE', layers: LAYERS }] });
    assert.deepEqual([sent.length, ca.answer, ca.override_ground_status], [2, 'OVERRIDE', 'NO ANSWER TO THE SEND-BACK']);
  });
}
