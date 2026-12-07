import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const indexHtml = fs.readFileSync(path.join(ROOT, 'vercel-dashboard/public/index.html'), 'utf8');
const patchJs = fs.readFileSync(path.join(ROOT, 'vercel-dashboard/public/patch.js'), 'utf8');
const queueJs = fs.readFileSync(path.join(ROOT, 'vercel-dashboard/public/queue.js'), 'utf8');
const dashSql = fs.readFileSync(path.join(ROOT, 'candidate/queue_refresh_fix/update_dash_queue.sql'), 'utf8');
const typesTs = fs.readFileSync(path.join(ROOT, 'supabase/functions/debate-engine-ts/orchestrator/types.ts'), 'utf8');

let passed = 0;
function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`PASS: ${name}`);
    });
}

function makeSandbox(rpcImpl) {
  const dom = {
    ctl: { innerHTML: '' },
    qbtn: null,
  };
  let listHtml = '';
  const errors = [];
  const failCalls = [];
  let nextTimerId = 1;
  const activeTimers = new Map();
  const clearedTimers = [];

  const ctlProxy = {
    get innerHTML() {
      return dom.ctl.innerHTML;
    },
    set innerHTML(val) {
      dom.ctl.innerHTML = val;
      if (val.includes('id="qbtn"')) {
        dom.qbtn = { id: 'qbtn', disabled: false, textContent: 'Refresh queue' };
      } else {
        dom.qbtn = null;
      }
    },
  };

  const sandbox = {
    window: {},
    cur: 'queue',
    esc: (s) =>
      String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]),
    empty: () => '<div class="empty">Nothing here.</div>',
    listHTML: (h) => {
      listHtml = h;
    },
    showErr: (m) => {
      errors.push(m);
    },
    fail: (e) => {
      failCalls.push(e);
      listHtml = '';
    },
    go: function (t) {
      sandbox.cur = t;
    },
    lock: function () {
      sandbox.locked = true;
    },
    document: {
      getElementById: (id) => {
        if (id === 'ctl') return ctlProxy;
        if (id === 'qbtn') return dom.qbtn;
        return null;
      },
    },
    rpc: rpcImpl,
    setInterval: (fn, ms) => {
      const id = nextTimerId++;
      activeTimers.set(id, { fn, ms });
      return id;
    },
    clearInterval: (id) => {
      clearedTimers.push(id);
      activeTimers.delete(id);
    },
    Date,
    Promise,
    Number,
    String,
    renderQueue: null,
  };

  vm.createContext(sandbox);
  vm.runInContext(queueJs, sandbox, { filename: 'queue.js' });

  return {
    sandbox,
    dom,
    getListHtml: () => listHtml,
    errors,
    failCalls,
    activeTimers,
    clearedTimers,
  };
}

await test('index.html rpc() includes cache:no-store', () => {
  assert.match(indexHtml, /function rpc\(fn,args\)\{return fetch\(BASE\+'dash_api',\{method:'POST',cache:'no-store',/);
});

await test('patch.js loads /queue.js?v=20261207q', () => {
  assert.ok(patchJs.includes('/queue.js?v=20261207q'));
});

await test('Hygiene: zero CR or em/en dashes in queue.js, patch.js, update_dash_queue.sql', () => {
  for (const [name, txt] of [
    ['queue.js', queueJs],
    ['patch.js', patchJs],
    ['update_dash_queue.sql', dashSql],
  ]) {
    assert.ok(!txt.includes('\r'), `${name} contains CR`);
    assert.ok(!txt.includes('\u2014') && !txt.includes('\u2013'), `${name} contains em/en dash`);
  }
});

await test('queue.js renders RUNNING, FAILED, COMPLETE rows + stage_updated_at + 15s poll + button state', async () => {
  let resolveRpc;
  let rpcCount = 0;
  const ctx = makeSandbox(() => {
    rpcCount++;
    return new Promise((res) => {
      resolveRpc = res;
    });
  });

  const p1 = ctx.sandbox.renderQueue(false);
  assert.equal(ctx.sandbox.window.__qbusy, true);
  assert.equal(ctx.dom.qbtn.disabled, true);
  assert.equal(ctx.dom.qbtn.textContent, 'Refreshing...');

  // Overlapping call while in-flight must be ignored
  const pOverlap = ctx.sandbox.renderQueue(false);
  await pOverlap;
  assert.equal(rpcCount, 1);

  resolveRpc({
    running: 1,
    finished_24h: 3,
    rows: [
      {
        status: 'running',
        topic: 'Did Christ have a biological father?',
        sides: 'MiniMax M4 as The Oracle defends · Muse Spark 1.3 challenges',
        submitted_at: '2026-12-07 11:18',
        stage: 'Reread & Gate',
        calls_done: 37,
        elapsed_min: 63,
        stage_updated_at: '12:22:14',
        stage_elapsed_min: 2,
        run_token: 'ODV1-mxdjayas-h6dcfkin',
        result_id: null,
        error: null,
      },
      {
        status: 'failed',
        topic: 'Failed Run',
        sides: 'A defends · B challenges',
        submitted_at: '2026-12-07 08:04',
        stage: 'Failed',
        calls_done: 0,
        elapsed_min: 10,
        stage_updated_at: null,
        stage_elapsed_min: null,
        run_token: 'ODV1-fail',
        result_id: null,
        error: 'FAIL-CLOSED (REV13): unsupported provider',
      },
      {
        status: 'complete',
        topic: 'Completed Run',
        sides: 'A defends · B challenges',
        submitted_at: '2026-12-07 09:00',
        verdict: 'HELD',
        stage: null,
        calls_done: null,
        elapsed_min: null,
        stage_updated_at: null,
        stage_elapsed_min: null,
        run_token: 'ODV1-done',
        result_id: '96506074-8aac-410e-a80b-b8d3662a5e86',
        error: null,
      },
    ],
  });
  await p1;

  assert.equal(ctx.sandbox.window.__qbusy, false);
  assert.equal(ctx.dom.qbtn.disabled, false);
  assert.equal(ctx.dom.qbtn.textContent, 'Refresh queue');

  const html = ctx.getListHtml();
  assert.ok(html.includes('id="qstamp"'), 'missing qstamp');
  assert.ok(html.includes('Last updated <b>'), 'missing Last updated');
  assert.ok(html.includes('Auto-refreshing every 15s while a run is active'), 'missing auto-refresh label');
  assert.ok(html.includes('RUNNING \u00b7 Reread &amp; Gate \u00b7 37 calls'), 'missing RUNNING tag');
  assert.ok(html.includes('63m elapsed'), 'missing elapsed_min');
  assert.ok(html.includes('stage updated 12:22:14'), 'missing stage_updated_at');
  assert.ok(html.includes('(2m)'), 'missing stage_elapsed_min');
  assert.ok(html.includes('Error: FAIL-CLOSED (REV13): unsupported provider'), 'missing FAILED error');
  assert.ok(html.includes('Panel: HELD'), 'missing COMPLETE verdict');
  assert.ok(html.includes("odOpen('96506074-8aac-410e-a80b-b8d3662a5e86')"), 'missing COMPLETE onclick');

  assert.equal(ctx.activeTimers.size, 1, 'should start 15s interval');
  const timer = [...ctx.activeTimers.values()][0];
  assert.equal(timer.ms, 15000);

  // Leaving tab via go() clears interval
  ctx.sandbox.go('overview');
  assert.equal(ctx.activeTimers.size, 0, 'go() away from queue must clear interval');
  assert.equal(ctx.sandbox.window.__qpoll, null);
});

await test('queue.js clears interval when running === 0 and on lock()', async () => {
  let active = 1;
  const ctx = makeSandbox(() =>
    Promise.resolve({
      running: active,
      finished_24h: 1,
      rows: [],
    })
  );

  await ctx.sandbox.renderQueue(false);
  assert.equal(ctx.activeTimers.size, 1);

  // lock() clears interval
  ctx.sandbox.lock();
  assert.equal(ctx.activeTimers.size, 0);
  assert.equal(ctx.sandbox.window.__qpoll, null);

  // Start again, then transition to running=0
  await ctx.sandbox.renderQueue(false);
  assert.equal(ctx.activeTimers.size, 1);
  active = 0;
  await ctx.sandbox.renderQueue(true);
  assert.equal(ctx.activeTimers.size, 0, 'running === 0 must clear interval');
  assert.ok(!ctx.getListHtml().includes('Auto-refreshing every 15s'), 'auto-refresh text removed when idle');
});

await test('queue.js re-enables button on RPC failure (manual vs auto)', async () => {
  const ctx = makeSandbox(() => Promise.reject(new Error('network blip')));
  await ctx.sandbox.renderQueue(true);
  assert.equal(ctx.sandbox.window.__qbusy, false);
  assert.equal(ctx.dom.qbtn.disabled, false);
  assert.equal(ctx.errors.length, 1);
  assert.equal(ctx.failCalls.length, 0);

  await ctx.sandbox.renderQueue(false);
  assert.equal(ctx.sandbox.window.__qbusy, false);
  assert.equal(ctx.dom.qbtn.disabled, false);
  assert.equal(ctx.failCalls.length, 1);
});

await test('update_dash_queue.sql maps all 55 StageIds from types.ts, asserts prior hash, and is balanced', () => {
  const m = typesTs.match(/export type StageId =([\s\S]*?);/);
  assert.ok(m, 'could not parse StageId from types.ts');
  const stageIds = [...m[1].matchAll(/'([A-Z0-9_]+)'/g)].map((x) => x[1]);
  assert.ok(stageIds.length >= 50, `expected >= 50 StageIds, got ${stageIds.length}`);

  const missing = stageIds.filter((s) => !dashSql.includes(`WHEN '${s}' THEN`));
  assert.deepEqual(missing, [], `missing StageId mappings in update_dash_queue.sql: ${missing.join(', ')}`);

  assert.ok(dashSql.startsWith("BEGIN;\nSET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert.ok(dashSql.includes("v_expected text := '274f141f6e8126d2a97b0ca2d9e04ff7';"));
  assert.ok(dashSql.includes('SECURITY DEFINER'));
  assert.ok(dashSql.includes("SET search_path TO 'public'"));
  assert.ok(dashSql.includes("'stage_updated_at', t.stage_updated_at"));
  assert.ok(dashSql.includes("'stage_elapsed_min', t.stage_elapsed_min"));
  assert.ok(dashSql.trimEnd().endsWith('COMMIT;'), 'must end cleanly with COMMIT; and no trailing SELECT');

  let depth = 0;
  for (const ch of dashSql) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    assert.ok(depth >= 0, 'unbalanced closing parenthesis');
  }
  assert.equal(depth, 0, 'unbalanced parentheses in SQL');
});

console.log(`ALL ${passed} TESTS PASSED`);
