/** Two pieces of work side by side, joined as if one followed the other (list Wall 19248, guards 19262, 19263). No model is called. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKeystoneVsGrantsEntries, renderBadTestimonyDashboardTranscriptSection, formatDashboardPartABlock, formatDashboardPartBBlock } from '../core/bad_testimony_dashboard.ts';
import { joined } from '../core/side_by_side.ts';
import { stageGrantsBesideReadings } from '../orchestrator/stages_dashboard.ts';

test('P201-1: joined gives the record of one after the other', () => {
  const base: any = { a: 1, cursor: 'x', list: ['0'], names: ['n'], state: { notes: ['0'], log: [], checks: ['old'] }, gone: null };
  const first = (c: any) => ({ ...c, a: 2, list: [...c.list, 'f'], names: [...new Set([...c.names, 'p', 'q'])], state: { ...c.state, notes: [...c.state.notes, 'f'] } });
  const second = (c: any) => ({ ...c, cursor: 'y', list: [...c.list, 's', 'f'], names: [...new Set([...c.names, 'q', 'r'])], state: { ...c.state, log: ['s'], checks: ['new'] }, gone: { made: 1 } });
  const kept = JSON.stringify(base);
  assert.deepEqual(joined(base, first(base), second(base), ['names']), second(first(base)));
  assert.equal(JSON.stringify(base), kept);
  // A record that neither had at the start, and one that only the first wrote.
  assert.deepEqual(joined({} as any, { s: { a: ['f'], b: [] } }, { s: { a: [], b: ['s'] } }), { s: { a: ['f'], b: ['s'] } });
  assert.deepEqual(joined(base, first(base), { ...base }, ['names']), first(base));
});

test('P201-2: a reading that throws keeps nothing, and the readings of the round run in the next step, as before', async () => {
  const was = process.env.GRANTS_BESIDE_READINGS_ENABLED;
  const cp: any = {
    run_token: 'T', stage_cursor: 'MID_DEBATE_GRANTS_R2', rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd' }, call_costs: [], enforcer_log: [], warnings: [],
    request: { topic: 'T', bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true } }, seats: { judges: [] }, flags: {},
    // The dashboard of an earlier round that cannot be read: the reading throws before it asks anything.
    get bad_testimony_dashboard() { return this.broken; }, broken: { get phase2_ledger() { throw new Error('broken'); } },
  };
  try {
    process.env.GRANTS_BESIDE_READINGS_ENABLED = 'false';
    const off = await stageGrantsBesideReadings(cp, { db: {} } as any, 'R2');
    process.env.GRANTS_BESIDE_READINGS_ENABLED = 'true';
    const on = await stageGrantsBesideReadings(cp, { db: {}, llm: { call: async () => { throw new Error('none'); } } } as any, 'R2');
    assert.equal(on.stage_cursor, 'PHASE2_READINGS_R2_STEP1');
    assert.deepEqual(on.mid_debate_grants, off.mid_debate_grants);
    assert.deepEqual(on.enforcer_state, off.enforcer_state);
  } finally {
    was === undefined ? delete process.env.GRANTS_BESIDE_READINGS_ENABLED : (process.env.GRANTS_BESIDE_READINGS_ENABLED = was);
  }
});

test('P201-3: a note that names the judge of an audit leaves the page; the note of a failed reading stays; the record keeps both', async () => {
  const was = process.env.AUDIT_NOTES_OFF_PAGES_ENABLED;
  const NAMED = ['P6 AUDIT (sol, GLM): NOT COMPLETE.', 'P6 AUDIT (spark, Luna): NOT COMPLETE (error: no reply).'];
  const FAILED = 'The reading after Round 3 is NOT COMPLETE.';
  const state = (notes: string[]): any => ({
    enabled: true, status: 'COMPLETE', phase2_reading_notes: notes, phase2_ledger: [], final_entries: [], warnings: [], missed_class1_candidates: [], backup_audit_flags: [], admin_sendback_decisions: [], admin_sendback_missed_class1_decisions: [], sign_offs: [],
    keystone_grants_entries: buildKeystoneVsGrantsEntries({ CR1: '1. A line.', DR1: '1. Another line.' }),
    config: { enabled: true, partAEnabled: true, readingsEnabled: true, noticeEnabled: true, twoCallJudgesEnabled: true },
  });
  const page = (notes: string[], role?: any) => formatDashboardPartABlock(state(notes), role);
  try {
    process.env.AUDIT_NOTES_OFF_PAGES_ENABLED = 'false';
    const bare = page([]);
    const failedOnly = page([FAILED]);
    assert.ok(bare && failedOnly.endsWith(FAILED) && page([...NAMED, FAILED]).includes(NAMED[0]), 'as today');
    process.env.AUDIT_NOTES_OFF_PAGES_ENABLED = 'true';
    for (const role of [undefined, 'judge', 'central_enforcer', 'final_oversight']) {
      assert.equal(page([NAMED[0], FAILED, NAMED[1]], role), page([FAILED], role));
      assert.equal(page(NAMED, role), page([], role), 'no empty line is left');
    }
    assert.equal(page([FAILED]), failedOnly);
    const record = renderBadTestimonyDashboardTranscriptSection(state([...NAMED, FAILED]));
    for (const n of [...NAMED, FAILED]) assert.ok(record.includes(n), n);
  } finally {
    was === undefined ? delete process.env.AUDIT_NOTES_OFF_PAGES_ENABLED : (process.env.AUDIT_NOTES_OFF_PAGES_ENABLED = was);
  }
});

test('P201-4: every note that names the judge of an audit leaves the page of Part B too, in each form in which one is written', () => {
  const was = process.env.AUDIT_NOTES_OFF_PAGES_ENABLED;
  const NAMED = [
    'P6 GLM audit incomplete for sol: unparseable JSON', 'P6 LUNA audit failed for spark: no reply', 'P6 AUDIT (sol, GLM): NOT COMPLETE.',
    'LAYERS RULE (PANEL_P6_AUDIT_GLM, sol): HELD: SEND-BACK CALL FAILED on items[0].', 'LAYERS RULE VIOLATION (PANEL_P6_AUDIT_LUNA, spark): NOT ENTERED: NO LAYERS on items[0].',
  ];
  const OTHERS = ['The reading after Round 3 is NOT COMPLETE.', 'LAYERS RULE VIOLATION (WAVE_BJ_CENTRAL_ENFORCER, sol62): NOT ENTERED: NO LAYERS on items[0].'];
  const page = (warnings: string[]) => formatDashboardPartBBlock({ enabled: true, status: 'NOT_MADE', config: { enabled: true, partBEnabled: true }, final_entries: [], warnings } as any);
  try {
    process.env.AUDIT_NOTES_OFF_PAGES_ENABLED = 'false';
    assert.ok(NAMED.every(n => page([...NAMED, ...OTHERS]).includes(n)), 'as today');
    process.env.AUDIT_NOTES_OFF_PAGES_ENABLED = 'true';
    assert.equal(page([NAMED[0], OTHERS[0], ...NAMED.slice(1), OTHERS[1]]), page(OTHERS));
    assert.ok(OTHERS.every(n => page(OTHERS).includes(n)));
    assert.equal(page(NAMED), page([]));
  } finally {
    was === undefined ? delete process.env.AUDIT_NOTES_OFF_PAGES_ENABLED : (process.env.AUDIT_NOTES_OFF_PAGES_ENABLED = was);
  }
});
