/** The keystone readings after Round 4 beside the first readings of that round (Walls 20543, 20554 item 4). No model is called. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKeystoneVsGrantsEntries, READER_POSTURE_ACCEPT_LINE } from '../core/bad_testimony_dashboard.ts';
import { stageBadTestimonyDashboard, stageBadTestimonyDashboardStep2 } from '../orchestrator/stages_dashboard.ts';

const NAMES = ['KEYSTONE_BESIDE_READINGS_ENABLED', 'KEYSTONE_OWN_WORDS_CONCEDE_ENABLED'];
const GIVEN_UP = 'I no longer hold that no man begat him. On that point I carry no claim.';
const D6 = 'Christ had no biological father: no man begat him.';
const C6 = 'Yes, Christ had a biological father, Joseph of the house of David.';
const ROUNDS: Record<string, string> = {
  CR1: `## DECLARED CHAIN\n1. D6: ${D6}\n## LINK D6\n[L1] Luke 1:34 "seeing I know not a man?"\n[L4] No man begat him.`,
  DR1: `## DECLARED CHAIN\n1. C6: ${C6}\n## LINK C6\n[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L4] Joseph is the father.`,
  CR2: 'Defender answers.', DR2: 'Challenger answers.', CR3: GIVEN_UP, DR3: 'Challenger holds.', CR4: 'I grant the name father.', DR4: 'Challenger closing.',
};
const CHECKLIST: any = {
  defender_links: [{ id: 'D6', side: 'DEFENDER', num: 6, claim: D6, is_keystone: true }],
  challenger_links: [{ id: 'C6', side: 'CHALLENGER', num: 6, claim: C6, is_keystone: true }],
  pressed_verses: [], collisions: [],
};
const LAYERS = {
  l1: 'Luke 1:34 "seeing I know not a man?"', l2: 'NOT LAID', l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
  links: { l1: 'the row the keystone stands on', l3: 'the row the other side lays' }, l4: 'The line gives up what the keystone states.',
};
const keystoneReply = (side: string) => {
  const ke = buildKeystoneVsGrantsEntries(ROUNDS, CHECKLIST).find(e => e.side === side)!;
  const lines = [...ke.grants, ...ke.other_side_called_grants, ...ke.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line }))];
  return { items: lines.map(l => ({ num: l.num, answer: l.quote === GIVEN_UP ? 'YES' : 'NO', grants: 'NO', fact: null, line: `[${l.round}] "${l.quote}"`, layers: LAYERS, statement: 'The line gives it up.', note: 'n' })) };
};
const makeCp = (more: any = {}): any => ({
  run_token: 'T276', stage_cursor: 'BAD_TESTIMONY_DASHBOARD', completed_stages: [], flags: {}, model_catalog: [], seats: { judges: [] },
  request: { topic: 'Did Christ have a biological father?', bad_testimony_dashboard: { enabled: true, partAEnabled: true, partBEnabled: false, readingsEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, order7LayersEnforcementEnabled: true } },
  rounds: ROUNDS, round_records: [], verse_sheets: { all: [] }, canonical_checklist: CHECKLIST, panel_judgments: [], call_costs: [], enforcer_log: [], done: false,
  assume_check: { skipped: false, advisory_only: true, both_not_stated: [], press_checks: [] },
  ...more,
});
type Down = (stage: string) => string | null;
/** Runs the whole reading after Round 4; gives its end, the calls, and the calls of each step. */
async function run(on: boolean, more: any = {}, down: Down = () => null) {
  const was = NAMES.map(n => process.env[n]);
  process.env[NAMES[0]] = String(on);
  process.env[NAMES[1]] = 'true';
  const calls: any[] = [];
  const steps: string[][] = [];
  const t: any = { db: {}, llm: { call: async (req: any) => {
    calls.push(req);
    steps.at(-1)!.push(req.stage);
    await new Promise(r => setTimeout(r, 2));
    const err = down(req.stage);
    if (err) throw new Error(err);
    const text = req.stage.startsWith('ACCEPT_') ? READER_POSTURE_ACCEPT_LINE
      : req.stage.startsWith('ORDER7_KEYSTONE_') ? JSON.stringify(keystoneReply(req.stage.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER'))
      : JSON.stringify({ entries: [], items: [], flags: [], decisions: [] });
    return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0.001, latency_ms: 1 };
  } } };
  try {
    let cp = makeCp(more);
    const held: boolean[] = [];
    for (let i = 0; i < 9 && cp.stage_cursor.startsWith('BAD_TESTIMONY_DASHBOARD'); i++) {
      steps.push([]);
      cp = await (cp.stage_cursor.endsWith('STEP2') ? stageBadTestimonyDashboardStep2 : stageBadTestimonyDashboard)(cp, t);
      held.push(Boolean(cp.bad_testimony_dashboard?.order7_beside));
      cp = JSON.parse(JSON.stringify(cp));
    }
    return { cp, dash: cp.bad_testimony_dashboard, calls, steps, held };
  } finally {
    NAMES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
}
const isKeystone = (s: string): boolean => s.startsWith('ORDER7_KEYSTONE_');
const TIMES = /^(?:completed_at|started_at|finished_at|created_at|latency_ms|elapsed_ms|at|ts)$/;
const plain = (v: any): any => JSON.parse(JSON.stringify(v, (k, x) => (TIMES.test(k) ? undefined : x)));
const asked = (r: any): string[] => r.calls.map((c: any) => `${c.stage}\n${JSON.stringify(c.messages)}`).sort();
const costs = (r: any): string[] => r.cp.call_costs.map((c: any) => c.stage).sort();
/** Every page and the whole record are those of one after the other. */
const same = (a: any, b: any): void => {
  assert.equal(b.cp.stage_cursor, 'PANEL_BUILD');
  assert.deepEqual(plain(b.dash), plain(a.dash));
  assert.deepEqual(asked(b), asked(a));
  assert.deepEqual(costs(b), costs(a));
  assert.equal(b.cp.call_costs.length, b.calls.length);
};

test('P276-1: the same pages, record, concede and cost rows; the keystone is read in the first step and enters in its own place', async () => {
  const [off, on] = [await run(false), await run(true)];
  assert.ok(off.dash.phase2_entered_conceded.some((e: any) => e.source === 'KEYSTONE_SELF_CONCEDE'), 'the material enters a concede');
  same(off, on);
  assert.ok(!off.steps[0].some(isKeystone) && on.steps[0].some(isKeystone));
  assert.ok(on.steps.slice(1).flat().every(s => !isKeystone(s)));
  assert.ok(on.held[0] && !on.held.at(-1) && off.held.every(h => !h));
});

test('P276-2: a lost keystone reading leaves the same notes, with the words on the entries only where these were entered', async () => {
  const lostKeystone: Down = s => (isKeystone(s) ? 'down' : null);
  const lostBoth: Down = s => (isKeystone(s) || s.startsWith('BAD_TESTIMONY_P1_') ? 'down' : null);
  for (const [down, entered] of [[lostKeystone, true], [lostBoth, false]] as Array<[Down, boolean]>) {
    const [off, on] = [await run(false, {}, down), await run(true, {}, down)];
    same(off, on);
    const notes: string[] = on.dash.phase2_reading_notes.filter((n: string) => n.startsWith('KEYSTONE CHECK AFTER ROUND 4'));
    assert.ok(notes.length > 0);
    for (const n of notes) assert.equal(n.includes('The entries of that reading were entered'), entered, n);
  }
});

test('P276-3: a reading that the end of the step cut is thrown away and made at its own place; its calls keep their rows', async () => {
  let cut = 0;
  const [off, on] = [await run(false), await run(true, {}, s => (isKeystone(s) && cut++ < 2 ? 'step_deadline_exceeded' : null))];
  assert.deepEqual(plain(on.dash), plain(off.dash));
  assert.ok(on.held.every(h => !h) && on.steps.slice(1).flat().some(isKeystone));
  assert.equal(on.cp.call_costs.length, on.calls.length);
});

test('P276-4: without the assumption check of Round 3, on a regrade, or while the answers of the sides are read, it waits as before', async () => {
  const none = { skipped: true, both_not_stated: [], press_checks: [] };
  for (const more of [{ assume_check: none }, { flags: { regrade: true } }]) {
    const on = await run(true, more);
    same(await run(false, more), on);
    assert.ok(!on.steps[0].some(isKeystone));
  }
  const open = { num: 1, side: 'DEFENDER', class: 'CLASS 3', status: 'OPEN', entered_after_round: 2, quote: 'Defender answers.', round: 'DR2', link_id: 'D6', dispute_kind: null, count: 1, laid_in_rounds: ['CR2'], laid_quotes: [],
    card: { l1_verse: 'Luke 1:34', l2_lexicon: {}, l3_support: 'n', l4_footing: {}, establishment: 'e' } };
  const dash = { enabled: true, status: 'PART_A_ONLY', phase2_ledger: [open], phase2_reading_notes: [], warnings: [], keystone_grants_entries: [], config: undefined };
  const on = await run(true, { bad_testimony_dashboard: dash });
  same(await run(false, { bad_testimony_dashboard: dash }), on);
  assert.ok(on.steps[0].some(s => s.startsWith('BAD_TESTIMONY_P5_')) && !on.steps[0].some(isKeystone));
});
