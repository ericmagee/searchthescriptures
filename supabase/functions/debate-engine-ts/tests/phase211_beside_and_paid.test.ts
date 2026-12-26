/** Work that runs beside other work: its costs, its end with the step, and a stop by the operator (Wall 19300, 19301 B). No model is called. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastReadingRunsBeside, stageAfterCloses } from '../orchestrator/after_closes.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { paidBefore, sideBySide, toItsEnd, watchCalls } from '../orchestrator/watched_calls.ts';

const SWITCH = 'LAST_READING_AFTER_CLOSE_ENABLED';
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const cpAt = (over: any = {}): any => ({
  stage_cursor: 'SYNTHESIS', call_costs: [], warnings: [], flags: {}, assume_check: { skipped: false }, completed_stages: [],
  request: { bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true } }, ...over,
});
/** Each stage makes one call and writes its name; the clock is ours and moves with the calls. */
function make(o: { took?: Record<string, number>; end?: Record<string, (deadline: number, now: number) => void> } = {}) {
  const real = Date.now;
  let clock = 1_000_000;
  Date.now = () => clock;
  const asked: any[] = [];
  const transports: any = {
    db: {},
    llm: { call: async (r: any) => {
      asked.push(r);
      await wait(2);
      clock += o.took?.[r.stage] ?? 0;
      if (clock >= r.stepDeadlineMs) throw new Error('step_deadline_exceeded');
      return { text: 'x', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 };
    } },
  };
  const stage = (name: string, next: string) => async (cp: any, t: any, deadline: number) => {
    let words = name;
    const call_costs = [...cp.call_costs];
    try {
      await t.llm.call({ stage: name, seat: 's', model: 'm', messages: [] });
      call_costs.push({ stage: name });
    } catch (err) {
      if (o.end?.[name]) throw err;
      call_costs.push({ stage: name });
      words = `${name}: lost`;
    }
    o.end?.[name]?.(deadline, Date.now());
    return { ...cp, stage_cursor: next, warnings: [...cp.warnings, words], call_costs };
  };
  return {
    asked, transports, back: () => { Date.now = real; }, move: (ms: number) => { clock += ms; },
    checks: { SYNTHESIS: stage('SYNTHESIS', 'GROUNDING'), GROUNDING: stage('GROUNDING', 'BAD_TESTIMONY_DASHBOARD') } as any,
    reading: { BAD_TESTIMONY_DASHBOARD: stage('BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2'), BAD_TESTIMONY_DASHBOARD_STEP2: stage('BAD_TESTIMONY_DASHBOARD_STEP2', 'PANEL_BUILD') } as any,
  };
}
type Made = ReturnType<typeof make>;
async function withMade(o: Parameters<typeof make>[0], f: (m: Made) => Promise<void>) {
  const was = process.env[SWITCH];
  process.env[SWITCH] = 'true';
  const m = make(o);
  try { await f(m); } finally {
    m.back();
    was === undefined ? delete process.env[SWITCH] : (process.env[SWITCH] = was);
  }
}
const stages = (costs: any[]) => costs.map(c => c.stage).sort();

test('P211-1: where the first check throws, the paid calls of the reading beside it and its own go with the error', async () => {
  await withMade({ end: { SYNTHESIS: () => { throw new Error('broken'); } } }, async m => {
    await assert.rejects(stageAfterCloses(cpAt(), m.transports, m.checks, m.reading), err => {
      assert.match(String(err), /broken/);
      assert.deepEqual(stages(paidBefore(err)), stages(m.asked));
      assert.ok(m.asked.some(r => r.stage === 'BAD_TESTIMONY_DASHBOARD'));
      return true;
    });
  });
});

test('P211-2: a later stage that the end of the step cut is not kept: its paid call is, and it runs again with the whole time', async () => {
  // The reading's second stage begins at 290 s and would take 450 s: cut at 700 s, though the stage itself forgives a lost call.
  const took = { BAD_TESTIMONY_DASHBOARD: 290_000, BAD_TESTIMONY_DASHBOARD_STEP2: 450_000 } as Record<string, number>;
  await withMade({ took }, async m => {
    const first = await stageAfterCloses(cpAt(), m.transports, m.checks, m.reading);
    assert.equal(first.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
    assert.ok(!first.warnings.some((w: string) => /lost/.test(w)), first.warnings.join());
    assert.deepEqual(stages(first.call_costs), stages(m.asked));
    assert.ok(!first.completed_stages.includes('BAD_TESTIMONY_DASHBOARD_STEP2'));
    assert.equal(first.stage_times!.BAD_TESTIMONY_DASHBOARD_STEP2, undefined);
    const again = await m.reading.BAD_TESTIMONY_DASHBOARD_STEP2(first, m.transports, Date.now() + 700_000);
    assert.equal(again.stage_cursor, 'PANEL_BUILD');
    assert.deepEqual(again.warnings, ['SYNTHESIS', 'GROUNDING', 'BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2']);
  });
});

test('P211-3: every call of both chains ends with the step they share', async () => {
  await withMade({ took: { SYNTHESIS: 100_000, BAD_TESTIMONY_DASHBOARD: 100_000 } }, async m => {
    const start = Date.now();
    await stageAfterCloses(cpAt(), m.transports, m.checks, m.reading);
    assert.equal(m.asked.length, 4);
    for (const r of m.asked) assert.equal(r.stepDeadlineMs, start + 700_000, r.stage);
  });
});

test('P211-4: a debate that the operator has stopped begins no further stage of either chain', async () => {
  await withMade({}, async m => {
    const cp = await stageAfterCloses(cpAt(), m.transports, m.checks, m.reading, async () => true);
    assert.deepEqual(stages(m.asked), ['BAD_TESTIMONY_DASHBOARD', 'SYNTHESIS']);
    assert.equal(cp.stage_cursor, 'GROUNDING');
    assert.equal(cp.early_last_reading!.cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
    assert.deepEqual(stages(cp.call_costs), stages(m.asked));
  });
});

test('P211-5: a reading begun with the switch on is brought to its end with the switch off; no new one begins', async () => {
  await withMade({ took: { SYNTHESIS: 310_000 } }, async m => {
    const cut = await stageAfterCloses(cpAt(), m.transports, m.checks, m.reading);
    assert.ok(cut.early_last_reading);
    process.env[SWITCH] = 'false';
    assert.equal(lastReadingRunsBeside(cut, m.checks), true);
    assert.equal(lastReadingRunsBeside(cpAt(), m.checks), false);
    const end = await stageAfterCloses(cut, m.transports, m.checks, m.reading);
    assert.ok(!('early_last_reading' in end));
    assert.deepEqual(end.warnings, ['SYNTHESIS', 'GROUNDING', 'BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2']);
    assert.equal(m.asked.length, 4, 'nothing was asked twice');
  });
});

test('P211-6: a watched call has one cost row, whatever became of it, and never a later end than the step', async () => {
  const seen: any[] = [];
  const t: any = { db: {}, llm: { call: async (r: any) => {
    seen.push(r.stepDeadlineMs);
    if (r.stage === 'A') return { text: 'x', finish_reason: 'stop' };
    if (r.stage === 'B') return { text: 'x', finish_reason: 'max_tokens' };
    throw new Error(r.stage === 'C' ? 'HTTP 500' : 'step_deadline_exceeded');
  } } };
  const end = Date.now() + 50_000;
  const w = watchCalls(t, end);
  const ask = (stage: string, stepDeadlineMs?: number) => w.transports.llm.call({ stage, seat: 's', model: 'm', messages: [], stepDeadlineMs } as any).catch(() => null);
  await ask('A', end + 9_000);
  assert.deepEqual([w.lost, w.cut], [0, false]);
  await ask('B', end - 9_000);
  assert.deepEqual([w.lost, w.cut], [1, false]);
  await ask('C');
  assert.deepEqual([w.lost, w.cut], [2, false]);
  await ask('D');
  assert.deepEqual([w.lost, w.cut], [3, true]);
  assert.deepEqual(seen, [end, end - 9_000, end, end]);
  assert.deepEqual(w.paid.map(c => c.stage), ['A', 'B', 'C', 'D']);
});

/** A debate after its last close, by the runner itself. */
async function byRunner(o: { noWriter?: boolean; stopAfter?: number } = {}) {
  const was = process.env[SWITCH];
  process.env[SWITCH] = 'true';
  const calls: string[] = [];
  const cp: any = createInitialCheckpoint({
    topic: 'T', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'grok', profile: 'plain' }, panel_size: 3,
    bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true },
  } as any, 'p211');
  const seat = { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', max_tokens: 1000 };
  cp.seats = { ...cp.seats, enforcer: null, enforcer2: null, judges: [], alternates: [], synthesis: o.noWriter ? null : seat };
  Object.assign(cp, { stage_cursor: 'SYNTHESIS', assume_check: { skipped: false, press_checks: [], m524_vq: [], both_not_stated: [], advisory_only: true } });
  cp.rounds = { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' };
  const t: any = {
    db: new Proxy({}, { get: () => async () => [] }),
    llm: { call: async (r: any) => { calls.push(r.stage); await wait(1); return { text: 'A text.', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 }; } },
    drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
    checkpoints: { isCancelled: async () => calls.length >= (o.stopAfter ?? Infinity), save: async () => {}, load: async () => null },
  };
  try { return { cp: await stepDebate(cp, t), calls }; } finally {
    was === undefined ? delete process.env[SWITCH] : (process.env[SWITCH] = was);
  }
}

test('P211-7: the runner keeps the cost row of every call, where the first check throws and where the debate is stopped', async () => {
  const whole = await byRunner();
  assert.ok(whole.calls.includes('SYNTHESIS') && whole.calls.some(s => /BAD_TESTIMONY/.test(s)));
  assert.deepEqual(stages(whole.cp.call_costs), [...whole.calls].sort());
  const thrown = await byRunner({ noWriter: true });
  assert.ok(thrown.calls.length > 0 && !thrown.calls.includes('SYNTHESIS'));
  assert.match(String(thrown.cp.error), /no model seat/);
  assert.deepEqual(stages(thrown.cp.call_costs), [...thrown.calls].sort());
  const stopped = await byRunner({ stopAfter: 1 });
  assert.equal(stopped.cp.cancelled, true);
  assert.ok(stopped.calls.length < whole.calls.length);
  assert.deepEqual(stages(stopped.cp.call_costs), [...stopped.calls].sort());
});

test('P211-8: whichever of two pieces of work throws, the cost rows of both go with the error (Wall 19344 A 4)', async () => {
  const row = (stage: string): any => ({ stage });
  const no = () => Promise.reject(new Error('broken'));
  const paidOf = (p: Promise<unknown>) => p.then(() => assert.fail('it throws'), err => stages(paidBefore(err)));
  assert.deepEqual(await paidOf(sideBySide(no(), Promise.resolve(1), () => [row('a')], () => [row('b')])), ['a', 'b']);
  assert.deepEqual(await paidOf(sideBySide(Promise.resolve('done'), no(), v => (v === 'done' ? [row('a')] : []), () => [row('b')])), ['a', 'b']);
  assert.deepEqual(await sideBySide(Promise.resolve(1), Promise.resolve(2), () => [], () => []), [1, 2]);
});

test('P211-9: where a piece of work throws while calls of it are still out, they are waited for and each leaves its cost row (Wall 19471)', async () => {
  const llm = { call: async (r: any) => {
    await wait(r.stage === 'FIRST' ? 1 : 25);
    if (r.stage === 'LOST') throw new Error('socket hang up');
    return { text: 'x', finish_reason: 'stop' };
  } };
  const ask = (t: any, stage: string) => t.llm.call({ stage, seat: 's', model: 'm', messages: [] });
  const broken = async (t: any) => {
    await Promise.all([
      ask(t, 'FIRST').then(() => { throw new Error('broken'); }),
      ask(t, 'SECOND').then(() => ask(t, 'AFTER IT')),
      ask(t, 'LOST'),
    ]);
  };
  const all = ['AFTER IT', 'FIRST', 'LOST', 'SECOND'];
  const w = watchCalls({ db: {}, llm } as any);
  await assert.rejects(toItsEnd(broken(w.transports), w), /broken/);
  assert.deepEqual(stages(w.paid), all);
  assert.equal(w.lost, 1);
  // Work that ends well is not held up, and one that made no call neither.
  const none = watchCalls({ db: {}, llm } as any);
  assert.equal(await toItsEnd(Promise.resolve(7), none), 7);
  await assert.rejects(toItsEnd(Promise.reject(new Error('early')), none), /early/);
  // In the chains after the last close: the first check throws, or a stage of the reading does.
  for (const breaks of ['SYNTHESIS', 'BAD_TESTIMONY_DASHBOARD']) {
    await withMade({}, async m => {
      const stage = async (_cp: any, t: any) => { await broken(t); return _cp; };
      const [checks, reading] = [{ ...m.checks }, { ...m.reading }];
      (breaks === 'SYNTHESIS' ? checks : reading)[breaks] = stage;
      const run = stageAfterCloses(cpAt(), { db: {}, llm } as any, checks, reading);
      const costs = breaks === 'SYNTHESIS' ? await run.then(() => assert.fail('it throws'), err => paidBefore(err)) : (await run).call_costs;
      assert.deepEqual(stages(costs).filter(s => all.includes(s)), all, breaks);
    });
  }
});
