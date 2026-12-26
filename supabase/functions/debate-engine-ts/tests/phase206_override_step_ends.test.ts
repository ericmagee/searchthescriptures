/** The step of the waiting override checks ends, also where an enforcer's seat or thread is missing (Walls 19274 fault 1, 19282 point 1). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overrideChecksWait } from '../orchestrator/override_check.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stagePanelOverrideCheck } from '../orchestrator/stages_panel.ts';

Object.assign(process.env, { OVERRIDE_KEYSTONE_FACT_ENABLED: 'true', OVERRIDE_TWO_APPROVERS_ENABLED: 'true', JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' });
const LAYERS = { l1: 'a', l2: 'b', l3: 'c', l4: 'd' };
const THREAD = [{ role: 'user', content: 'the sheet' }, { role: 'assistant', content: 'the reply' }];
const SEAT = { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true };

for (const [side, id] of [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const) for (const role of ['central_enforcer', 'final_oversight'] as const) {
  const field = role === 'central_enforcer' ? 'phase2_central_concede_answers' : 'phase2_oversight_concede_answers';
  const run = async (waits: object, status: string, seats: object, thread?: object[]) => {
    const cp: any = createInitialCheckpoint({ topic: 't', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3 } as any, 'p206');
    cp.rounds = { CR1: 'D1: x', DR1: 'C1: y' };
    cp.seats = { judges: [], alternates: [], ...seats };
    cp.bad_testimony_dashboard = {
      enabled: true, config: { concedeByCountEnabled: true }, keystone_grants_entries: [], phase2_ledger: [],
      phase2_entered_conceded: [{ id, side, source: 'COUNT', line_nums: [1] }],
      [field]: [{ id, answer: 'OVERRIDE', lines: ['x'], layers: LAYERS, override_ground_status: status, override_waits: waits }],
      ...(thread ? { override_threads: { [role]: thread } } : {}),
    };
    Object.assign(cp, { stage_cursor: 'PANEL_OVERRIDE_CHECK', override_check_resume: 'DONE' });
    const stages: string[] = [];
    const next: any = await stagePanelOverrideCheck(cp, { llm: { async call(r: any) { stages.push(r.stage); return { text: '{}', finish_reason: 'stop' }; } }, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any);
    return { ca: next.bad_testimony_dashboard[field][0], waits: overrideChecksWait(next), cursor: next.stage_cursor, stages };
  };

  test(`P206 ${side} ${role}: nothing waits after the step, and the concede stands`, async () => {
    for (const [seats, thread] of [[{ enforcer: SEAT }, undefined], [{}, THREAD], [{}, undefined]] as const) {
      const back = await run({ for: 'SEND_BACK', send_line: 'Give the ground.' }, 'GROUND NOT SHOWN', seats, thread as any);
      assert.deepEqual([back.waits, back.cursor, back.stages], [false, 'DONE', []]);
      assert.deepEqual([back.ca.override_ground_status, back.ca.override_ground_note], ['NO ANSWER TO THE SEND-BACK', 'the seat could not be reached again']);
      for (const sent_back of [true, false]) {
        const check = await run({ for: 'CHECK', sent_back }, 'NOT CHECKED', seats, thread as any);
        assert.deepEqual([check.waits, check.cursor], [false, 'DONE']);
        assert.notEqual(check.ca.override_ground_status, 'GROUND SHOWN');
      }
    }
    // With both, the send-back goes out as before.
    const sent = await run({ for: 'SEND_BACK', send_line: 'Give the ground.' }, 'GROUND NOT SHOWN', { enforcer: SEAT }, THREAD);
    assert.deepEqual([sent.waits, sent.stages.includes('PANEL_WAITED_SENDBACK')], [false, true]);
  });
}
