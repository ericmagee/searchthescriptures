/**
 * A save, a load and the relay to the next step outlast a restart of the database.
 * Found in the debate of 12-28: HTTP 520 on a save and 521 on the write after it left the debate at "running".
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase297_checkpoint_retry.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseCheckpointStore, DATABASE_RESTART_DELAYS_MS, LAST_TRY_OF_A_STEP_MS } from '../orchestrator/transports.ts';
import type { DebateCheckpoint } from '../orchestrator/types.ts';

const TOKEN = 'ODV1-RESTART-1';
const cp = { run_token: TOKEN, stage_cursor: 'PANEL_JUDGING', done: false, error: null, debate_id: null } as unknown as DebateCheckpoint;

/** A database whose answers are refused in the given order (a number is a status, 'broken' a lost connection), then works. */
function database(refusals: Array<number | 'broken'>, row: { status: string; checkpoint: unknown } | null = { status: 'running', checkpoint: cp }) {
  const calls: string[] = [];
  const db = { row, writes: 0, calls, onRefusal: () => {} };
  const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
    const method = String(init?.method || 'GET');
    calls.push(method);
    const refusal = refusals.shift();
    if (refusal !== undefined) {
      db.onRefusal();
      if (refusal === 'broken') throw new TypeError('fetch failed');
      return new Response('', { status: refusal });
    }
    if (method === 'GET') return new Response(JSON.stringify(db.row ? [db.row] : []), { status: 200 });
    db.writes++;
    const body = JSON.parse(String(init?.body));
    if (db.row?.status !== 'cancelled') db.row = { status: body.status, checkpoint: body.checkpoint };
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  const store = createSupabaseCheckpointStore({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'svc-key',
    fetchImpl,
    retryDelaysMs: [0, 0, 0, 0, 0],
  });
  return { db, store };
}

test('P297-1 the refusals of 12-28 (520 on the save, 521 after it) no longer lose the step', async () => {
  for (const refusals of [[520, 521], [521, 521, 523], ['broken', 503]] as Array<Array<number | 'broken'>>) {
    const { db, store } = database([...refusals]);
    await store.save(TOKEN, { ...cp, stage_cursor: 'NEXT' } as DebateCheckpoint);
    assert.equal(db.writes, 1);
    assert.equal((db.row!.checkpoint as DebateCheckpoint).stage_cursor, 'NEXT');
  }
  // The status is read, the write itself is refused, and the next try reads the status again.
  const calls: string[] = [];
  let n = 0;
  const store = createSupabaseCheckpointStore({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'svc-key',
    retryDelaysMs: [0],
    fetchImpl: (async (_u: unknown, init?: RequestInit) => {
      calls.push(String(init?.method || 'GET'));
      n++;
      if (n === 2) return new Response('', { status: 520 });
      return calls.at(-1) === 'GET' ? new Response('[{"status":"running"}]', { status: 200 }) : new Response(null, { status: 204 });
    }) as typeof fetch,
  });
  await store.save(TOKEN, cp);
  assert.deepEqual(calls, ['GET', 'PATCH', 'GET', 'PATCH']);
});

test('P297-2 a debate cancelled while the save waits stays cancelled', async () => {
  const { db, store } = database([521]);
  db.onRefusal = () => {
    db.row = { status: 'cancelled', checkpoint: cp };
  };
  await store.save(TOKEN, cp);
  assert.equal(db.writes, 0);
  assert.equal(db.row!.status, 'cancelled');
});

test('P297-3 a load tries again; a debate that does not exist is still answered at once', async () => {
  const { db, store } = database([521, 'broken', 503]);
  assert.equal((await store.load(TOKEN))?.stage_cursor, 'PANEL_JUDGING');
  assert.equal(db.calls.length, 4);
  const none = database([], null);
  assert.equal(await none.store.load(TOKEN), null);
  assert.equal(none.db.calls.length, 1);
});

test('P297-4 a refusal of another kind is thrown at once, and a lasting outage is thrown after the last try', async () => {
  for (const status of [400, 401, 404, 409, 413]) {
    const { db, store } = database([status]);
    await assert.rejects(store.save(TOKEN, cp), new RegExp(`HTTP ${status}`));
    assert.equal(db.calls.length, 1);
  }
  const { db, store } = database(Array(20).fill(521));
  await assert.rejects(store.load(TOKEN), /HTTP 521/);
  assert.equal(db.calls.length, 6);
});

test('P297-5 the waits outlast a minute, and the question whether a debate is cancelled asks once only', async () => {
  assert.equal(DATABASE_RESTART_DELAYS_MS.reduce((a, b) => a + b, 0), 67_000);
  const { db, store } = database([521]);
  await assert.rejects(store.isCancelled!(TOKEN), /HTTP 521/);
  assert.equal(db.calls.length, 1);
});

test('P297-6 the relay to the next step outlasts the same restart', async t => {
  const { buildVercelRouterOptions } = await import('../../../../vercel-dashboard/lib/vercel_adapter.ts');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const refusals = [521, 521, 520, 503];
  let asked = 0;
  const options = buildVercelRouterOptions(
    {
      env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc-key' },
      fetchImpl: (async () => {
        asked++;
        const status = refusals.shift();
        return new Response(status ? '' : 'null', { status: status ?? 200 });
      }) as typeof fetch,
    } as Parameters<typeof buildVercelRouterOptions>[0],
  );
  let done = false;
  const relay = Promise.resolve(options.onAutoChain!(TOKEN, 'https://engine.test/v1/debate/step', null, 'NEXT')).then(() => {
    done = true;
  });
  for (let i = 0; i < 200 && !done; i++) {
    await new Promise(r => setImmediate(r));
    t.mock.timers.tick(1_000);
  }
  await relay;
  assert.equal(asked, 5);
});

test('P297-7 a step near its end begins no new try, so the step is not cut while it waits (AG, Wall 20823 A)', async () => {
  let asked = 0;
  const at = (msAgo: number, retryDelaysMs = [5, 5]) =>
    createSupabaseCheckpointStore({
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'svc-key',
      retryDelaysMs,
      stepStartedAtMs: Date.now() - msAgo,
      fetchImpl: (async () => (asked++, new Response('', { status: 521 }))) as typeof fetch,
    });
  await assert.rejects(at(LAST_TRY_OF_A_STEP_MS).save(TOKEN, cp), /HTTP 521/);
  assert.equal(asked, 1);
  asked = 0;
  await assert.rejects(at(LAST_TRY_OF_A_STEP_MS - 10_000, [5, 20_000]).save(TOKEN, cp), /HTTP 521/);
  assert.equal(asked, 2, 'a wait that ends in time is taken, one that does not is left');
  assert.ok(LAST_TRY_OF_A_STEP_MS < 800_000);
});

test('P297-8 every request of the store has a time limit of its own', async () => {
  const signals: unknown[] = [];
  const store = createSupabaseCheckpointStore({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'svc-key',
    fetchImpl: (async (_u: unknown, init?: RequestInit) => {
      signals.push(init?.signal);
      return init?.method ? new Response(null, { status: 204 }) : new Response('[{"status":"running"}]', { status: 200 });
    }) as typeof fetch,
  });
  await store.save(TOKEN, cp);
  await store.load(TOKEN);
  assert.equal(signals.length, 3);
  assert.ok(signals.every(s => s instanceof AbortSignal));
});

test('P297-9 once a save has used up its tries, the mark of the failure gets one try, not the whole wait again (AG, Wall 20837 A)', async () => {
  let asked = 0;
  let down = true;
  const store = createSupabaseCheckpointStore({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'svc-key',
    retryDelaysMs: [5, 5],
    fetchImpl: (async (_u: unknown, init?: RequestInit) => {
      asked++;
      if (down) return new Response('', { status: 521 });
      return init?.method ? new Response(null, { status: 204 }) : new Response('[{"status":"running"}]', { status: 200 });
    }) as typeof fetch,
  });
  await assert.rejects(store.save(TOKEN, cp), /HTTP 521/);
  assert.equal(asked, 3);
  asked = 0;
  await assert.rejects(store.load(TOKEN), /HTTP 521/);
  await assert.rejects(store.save(TOKEN, cp), /HTTP 521/);
  assert.equal(asked, 2, 'one try each');
  down = false;
  await store.save(TOKEN, cp);
  down = true;
  asked = 0;
  await assert.rejects(store.save(TOKEN, cp), /HTTP 521/);
  assert.equal(asked, 3, 'after a save that arrived, the next has its tries again');
});

test('P297-10 no request is left open past the end of the step', async t => {
  const given: number[] = [];
  const real = AbortSignal.timeout;
  t.mock.method(AbortSignal, 'timeout', (ms: number) => (given.push(ms), real.call(AbortSignal, ms)));
  const at = (msAgo: number) =>
    createSupabaseCheckpointStore({
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'svc-key',
      retryDelaysMs: [],
      stepStartedAtMs: Date.now() - msAgo,
      fetchImpl: (async () => new Response('', { status: 521 })) as typeof fetch,
    });
  await assert.rejects(at(0).load(TOKEN));
  await assert.rejects(at(LAST_TRY_OF_A_STEP_MS + 7_000).load(TOKEN));
  await assert.rejects(at(LAST_TRY_OF_A_STEP_MS + 14_500).load(TOKEN));
  await assert.rejects(at(LAST_TRY_OF_A_STEP_MS + 60_000).load(TOKEN), /no time is left/);
  const twice = at(0);
  await assert.rejects(twice.save(TOKEN, cp));
  await assert.rejects(twice.save(TOKEN, cp));
  assert.equal(given[0], 15_000);
  assert.ok(given[1] <= 8_000 && given[1] > 7_000, String(given[1]));
  assert.ok(given[2] <= 500 && given[2] > 0, String(given[2]));
  assert.deepEqual(given.slice(3), [15_000, 10_000]);
});

/** A database behind the Vercel router: `answer(url, method, n)` gives a status, or null for a request that never answers. */
async function router(answer: (url: string, method: string, n: number) => number | null, signals: unknown[] = [], chainRetryDelaysMs: number[] | undefined = [0, 0, 0, 0, 0]) {
  const { buildVercelRouterOptions } = await import('../../../../vercel-dashboard/lib/vercel_adapter.ts');
  const calls: string[] = [];
  const fetchImpl = (async (u: string | URL | Request, init?: RequestInit) => {
    const method = String(init?.method || 'GET');
    calls.push(`${method} ${String(u).replace(/^.*\/rest\/v1\//, '').replace(/\?.*$/, '')}`);
    signals.push(init?.signal);
    const status = answer(String(u), method, calls.length);
    if (status === null) {
      const open = setInterval(() => {}, 1_000); // the timer of an AbortSignal alone does not keep the test running
      return new Promise((_r, no) => init!.signal!.addEventListener('abort', () => (clearInterval(open), no(init!.signal!.reason))));
    }
    if (status !== 200) return new Response('', { status });
    return method === 'GET' ? new Response(JSON.stringify([{ status: 'running', checkpoint: cp }]), { status: 200 }) : new Response(null, { status: 204 });
  }) as typeof fetch;
  const options = buildVercelRouterOptions(
    { env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc-key' }, fetchImpl, chainRetryDelaysMs } as Parameters<typeof buildVercelRouterOptions>[0],
  );
  return { options, calls, fetchImpl };
}

test('P297-11 every request of the relay has a time limit, and a relay that never answers ends in the record of the failure (AG, Wall 20885 C 1)', async t => {
  const given: number[] = [];
  const real = AbortSignal.timeout;
  t.mock.method(AbortSignal, 'timeout', (ms: number) => (given.push(ms), real.call(AbortSignal, 5)));
  const signals: unknown[] = [];
  const { options, calls } = await router(url => (url.includes('/rpc/') ? null : 200), signals);
  await assert.rejects(Promise.resolve(options.onAutoChain!(TOKEN, 'https://engine.test/step', null, 'NEXT')));
  assert.deepEqual(calls, [...Array(6).fill('POST rpc/odv1_chain_ts_step'), 'POST debate_errors', 'PATCH debate_checkpoints']);
  assert.ok(signals.every(s => s instanceof AbortSignal));
  assert.deepEqual(given, [...Array(6).fill(15_000), 10_000, 10_000]);
});

test('P297-12 past the end of the step the relay and the store send nothing', async t => {
  const { options, calls, fetchImpl } = await router(() => 200);
  const late = Date.now() + 796_000;
  const store = createSupabaseCheckpointStore({ supabaseUrl: 'https://example.supabase.co', serviceRoleKey: 'svc-key', fetchImpl });
  t.mock.method(Date, 'now', () => late);
  await assert.rejects(Promise.resolve(options.onAutoChain!(TOKEN, 'https://engine.test/step', null, 'NEXT')), /no time is left/);
  await assert.rejects(store.save(TOKEN, cp), /no time is left/);
  assert.deepEqual(calls, []);
});

test('P297-13 the mark of a failure has one try for each request and one time for all, also when the database comes and goes (AG, Wall 20885 C 2)', async t => {
  const given: number[] = [];
  const real = AbortSignal.timeout;
  t.mock.method(AbortSignal, 'timeout', (ms: number) => (given.push(ms), real.call(AbortSignal, ms)));
  // The step itself was saved, so no try is used up when the mark begins.
  const { db, store } = database([]);
  await store.save(TOKEN, cp);
  db.calls.length = given.length = 0;
  store.beginLastWord!();
  await store.load(TOKEN);
  const start = Date.now();
  t.mock.method(Date, 'now', () => start + 14_000);
  await store.save(TOKEN, { ...cp, done: true, error: 'AUTO_CHAIN' } as DebateCheckpoint);
  assert.equal(db.row!.status, 'failed');
  assert.equal(given[0], 10_000);
  assert.ok(given.slice(1).every(ms => ms <= 6_000 && ms > 5_000), String(given));
  t.mock.method(Date, 'now', () => start + 21_000);
  await assert.rejects(store.load(TOKEN), /no time is left/);
  // Down for the whole save, up for one read, down again.
  const refusals: number[] = Array(6).fill(521);
  const flap = database(refusals);
  await assert.rejects(flap.store.save(TOKEN, cp), /HTTP 521/);
  assert.equal(flap.db.calls.length, 6);
  flap.store.beginLastWord!();
  await flap.store.load(TOKEN);
  refusals.push(521, 521, 521);
  await assert.rejects(flap.store.save(TOKEN, cp), /HTTP 521/);
  assert.equal(flap.db.calls.length, 8, 'one read, then one try of the save');
});

test('P297-14 a step saves and relays through an outage of 4 minutes 9 seconds; a load and the start of a debate wait about a minute (W4, Wall 20886 B 3)', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const run = async (work: Promise<unknown>) => {
    let end: number | null = null;
    let failed: unknown = null;
    work.then(() => (end = Date.now()), e => ((end = Date.now()), (failed = e)));
    for (let i = 0; i < 1_000 && end === null; i++) {
      await new Promise(r => setImmediate(r));
      t.mock.timers.tick(1_000);
    }
    return { seconds: (end! - 1_000_000) / 1_000, failed };
  };
  const down = (from: number, to: number) => () => (Date.now() >= 1_000_000 + from * 1_000 && Date.now() < 1_000_000 + to * 1_000 ? 521 : 200);
  const live = async (outage: () => number, loadFirst: boolean) => {
    t.mock.timers.setTime(1_000_000);
    const { options, calls, fetchImpl } = await router(outage, [], null as unknown as undefined);
    const store = createSupabaseCheckpointStore({ supabaseUrl: 'https://example.supabase.co', serviceRoleKey: 'svc-key', fetchImpl });
    if (loadFirst) await store.load(TOKEN);
    return { options, calls, store };
  };
  const step = await live(down(1, 250), true);
  t.mock.timers.setTime(1_001_000);
  const saved = await run(step.store.save(TOKEN, cp));
  assert.equal(saved.failed, null);
  assert.ok(saved.seconds >= 250 && saved.seconds <= 285, String(saved.seconds));
  const relay = await live(down(0, 249), false);
  const relayed = await run(Promise.resolve(relay.options.onAutoChain!(TOKEN, 'https://engine.test/step', null, 'NEXT')));
  assert.equal(relayed.failed, null);
  assert.ok(relayed.seconds >= 249 && relayed.seconds <= 285, String(relayed.seconds));
  assert.ok(relay.calls.every(c => c === 'POST rpc/odv1_chain_ts_step'));
  for (const what of ['load', 'save'] as const) {
    const start = await live(down(0, 249), false);
    const waited = await run(what === 'load' ? start.store.load(TOKEN) : start.store.save(TOKEN, cp));
    assert.match(String(waited.failed), /HTTP 521/);
    assert.ok(waited.seconds >= 67 && waited.seconds < 80, `${what} ${waited.seconds}`);
  }
  const never = await live(down(1, 5_000), true);
  t.mock.timers.setTime(1_001_000);
  const lost = await run(never.store.save(TOKEN, cp));
  assert.match(String(lost.failed), /HTTP 521/);
  assert.ok(lost.seconds > 740 && lost.seconds <= 781, String(lost.seconds));
});

test('P297-15 a whole step whose relay fails is marked as failed with one try for each request (AG, Wall 20885 C 2a)', async () => {
  const { dispatchVercelDebateRequest } = await import('../../../../vercel-dashboard/lib/vercel_adapter.ts');
  const { createMockTransports } = await import('../orchestrator/transports.ts');
  const { transports } = createMockTransports();
  const rows = new Map<string, { status: string; checkpoint: DebateCheckpoint }>();
  let down = false;
  const calls: string[] = [];
  const fetchImpl = (async (u: string | URL | Request, init?: RequestInit) => {
    const url = String(u);
    const method = String(init?.method || 'GET');
    if (url.includes('/rpc/odv1_chain_ts_step')) down = true;
    calls.push(`${method} ${url.replace(/^.*\/rest\/v1\//, '').replace(/\?.*$/, '')}`);
    if (down) return new Response('', { status: 521 });
    if (method === 'GET') return new Response(JSON.stringify([...rows.values()]), { status: 200 });
    const body = JSON.parse(String(init?.body));
    rows.set('run', { status: body.status, checkpoint: body.checkpoint });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  const waits: Promise<unknown>[] = [];
  const hooks = {
    env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc-key' },
    fetchImpl,
    chainRetryDelaysMs: [0, 0],
    waitUntil: (p: Promise<unknown>) => void waits.push(p),
  };
  const store = () => createSupabaseCheckpointStore({ supabaseUrl: 'https://example.supabase.co', serviceRoleKey: 'svc-key', fetchImpl, retryDelaysMs: [0, 0, 0] });
  const post = (path: string, body: object) =>
    dispatchVercelDebateRequest(
      new Request(`https://truth-app-dashboard.vercel.app/api/debate/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-odv1-key': 'k' }, body: JSON.stringify(body) }),
      hooks as Parameters<typeof dispatchVercelDebateRequest>[1],
      { authToken: 'k', transports: { ...transports, checkpoints: store() } },
    );
  const started = (await (await post('start', {
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'oracle_def', profile: 'oracle' },
    challenger: { engine: 'plain_chal', profile: 'plain' },
    auto_chain: false,
  })).json()) as { run_token: string };
  await post('step', { run_token: started.run_token, expected_stage: 'PRE_CHECKS', auto_chain: true, async: true });
  while (waits.length) await waits.shift();
  const after = calls.slice(calls.indexOf('POST rpc/odv1_chain_ts_step'));
  assert.deepEqual(after, [
    ...Array(3).fill('POST rpc/odv1_chain_ts_step'),
    'POST debate_errors',
    'PATCH debate_checkpoints',
    'GET debate_checkpoints',
  ]);
});
