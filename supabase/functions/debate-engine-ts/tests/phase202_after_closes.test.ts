/** The last dashboard reading beside the steps after the last close (list Wall 19248 A 5, guards 19262, 19263). No model is called. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastReadingRunsBeside, stageAfterCloses } from '../orchestrator/after_closes.ts';

const CHECKS = ['SYNTHESIS', 'GROUNDING', 'PRE_PANEL_ASSUME_AND_SYN', 'PRE_PANEL_CLOSE_DEF', 'PRE_PANEL_CLOSE_CHAL', 'EARLY_SAVE'];
const READING = ['BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2'];
const makeCp = (over: any = {}): any => ({
  stage_cursor: 'SYNTHESIS', call_costs: ['before'], warnings: ['before'], notes: { a: ['before'] }, dash: null, flags: {}, assume_check: { skipped: false },
  request: { bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true } }, ...over,
});
/** Made stages: each writes its name in two lists, one inside a record; the reading writes its own field too. The clock moves by `takes`. */
function make(takes: (s: string) => number = () => 0, end: Record<string, (cp: any) => any> = {}) {
  const real = Date.now;
  let clock = 0;
  Date.now = () => 1_000_000 + clock;
  const ran: string[] = [];
  const stage = (name: string, next: string) => async (cp: any) => {
    assert.ok(READING.includes(name) || cp.dash === null, `${name} was given the early reading`);
    ran.push(name);
    await new Promise(done => setTimeout(done, takes(name) / 1_000));
    clock += takes(name);
    if (end[name]) return end[name](cp);
    const more = READING.includes(name) ? { dash: [...(cp.dash || []), name] } : {};
    return { ...cp, ...more, stage_cursor: next, call_costs: [...cp.call_costs, name], warnings: [...cp.warnings, name], notes: { ...cp.notes, a: [...cp.notes.a, name] } };
  };
  const chain = (names: string[], last: string): any => Object.fromEntries(names.map((n, i) => [n, stage(n, names[i + 1] || last)]));
  return { ran, checks: chain(CHECKS, READING[0]), reading: chain(READING, 'PANEL_BUILD'), back: () => { Date.now = real; } };
}
/** Steps as the runner takes them, each saved and read again. With the switch off, one stage for each step. */
async function run(cp: any, on: boolean, takes?: (s: string) => number, end?: Record<string, (cp: any) => any>) {
  const was = process.env.LAST_READING_AFTER_CLOSE_ENABLED;
  process.env.LAST_READING_AFTER_CLOSE_ENABLED = String(on);
  const m = make(takes, end);
  let steps = 0;
  try {
    while (m.checks[cp.stage_cursor] || m.reading[cp.stage_cursor]) {
      cp = JSON.parse(JSON.stringify(lastReadingRunsBeside(cp, m.checks) ? await stageAfterCloses(cp, {} as any, m.checks, m.reading) : await (m.checks[cp.stage_cursor] || m.reading[cp.stage_cursor])(cp)));
      steps++;
    }
  } finally {
    m.back();
    was === undefined ? delete process.env.LAST_READING_AFTER_CLOSE_ENABLED : (process.env.LAST_READING_AFTER_CLOSE_ENABLED = was);
  }
  const { stage_times, call_costs, completed_stages, ...record } = cp;
  return { record, stage_times, costs: [...call_costs].sort(), ran: m.ran, steps };
}

test('P202-1: the record is that of today in both orders of finishing and with the chains cut at every step end', async () => {
  const off = await run(makeCp(), false);
  assert.equal(off.steps, 8);
  const slow = (names: string[], ms: number) => (s: string) => (names.includes(s) ? ms : 0);
  const cases: Array<[string, (s: string) => number, number?]> = [
    ['the reading ends last', slow(READING, 40_000), 1],
    ['the checks end last', slow(CHECKS, 30_000), 1],
    ['each check is cut', slow(CHECKS, 310_000), 6],
    ['each stage of the reading is cut', slow(READING, 310_000), 2],
    ['both are cut', () => 310_000, 6],
    ...[...CHECKS, ...READING].map(s => [`cut after ${s}`, slow([s], 310_000)] as [string, (s: string) => number]),
  ];
  for (const [name, takes, steps] of cases) {
    const on = await run(makeCp(), true, takes);
    assert.deepEqual(on.record, off.record, name);
    assert.deepEqual(on.costs, off.costs, name);
    assert.deepEqual([...on.ran].sort(), [...off.ran].sort(), `${name}: each stage ran once`);
    assert.deepEqual(Object.keys(on.stage_times).sort(), [...CHECKS, ...READING].sort().filter(s => on.stage_times[s]), name);
    if (steps) assert.equal(on.steps, steps, name);
    assert.ok(!('early_last_reading' in on.record), name);
  }
});

test('P202-2: a forfeit or a failure throws the reading away, in the same step or a later one; its cost rows stay', async () => {
  for (const cursor of ['PERSIST_AND_DRIVE', 'FAILED']) {
    for (const ms of [0, 310_000]) {
      const end = { PRE_PANEL_CLOSE_CHAL: (cp: any) => ({ ...cp, stage_cursor: cursor, forfeit: 1, call_costs: [...cp.call_costs, 'PRE_PANEL_CLOSE_CHAL'] }) };
      const off = await run(makeCp(), false, undefined, end);
      const on = await run(makeCp(), true, s => (s === 'GROUNDING' ? ms : 0), end);
      assert.deepEqual(on.record, off.record);
      assert.equal(on.record.dash, null);
      assert.deepEqual(on.costs, ['before', ...on.ran].sort());
      assert.ok(on.ran.includes(READING[0]));
    }
  }
});

test('P202-3: a stage that throws runs again: the first check throws as today, a later one ends the step before it, the reading at its own place', async () => {
  const once = (stage: string) => {
    let thrown = false;
    return { [stage]: (cp: any) => { if (!thrown) { thrown = true; throw new Error('lost'); } return { ...cp, stage_cursor: [...CHECKS, ...READING, 'PANEL_BUILD'][[...CHECKS, ...READING].indexOf(stage) + 1], again: stage }; } };
  };
  await assert.rejects(run(makeCp(), true, undefined, once('SYNTHESIS')), /lost/);
  for (const stage of ['GROUNDING', 'EARLY_SAVE', ...READING]) {
    const on = await run(makeCp(), true, undefined, once(stage));
    assert.equal(on.record.again, stage);
    assert.equal(on.record.stage_cursor, 'PANEL_BUILD');
    assert.equal(on.steps, stage === READING[0] ? 3 : 2);
    assert.equal(on.ran.filter(s => s === stage).length, 2);
  }
});

test('P202-4: without the check of Round 3, on a regrade, with no readings or with the switch off, one after the other as today', async () => {
  const one = (over: any, on = true) => run(makeCp(over), on).then(r => r.steps);
  assert.equal(await one({}), 1);
  assert.equal(await one({}, false), 8);
  assert.equal(await one({ assume_check: null }), 8);
  assert.equal(await one({ assume_check: { skipped: true } }), 8);
  assert.equal(await one({ flags: { regrade: true } }), 8);
  assert.equal(await one({ request: { bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: false } } }), 8);
  // A debate that is past the first of these steps when the build goes live keeps the order it began with.
  assert.equal(await one({ stage_cursor: 'GROUNDING' }), 7);
});
