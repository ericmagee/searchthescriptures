import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stageInitSeats } from '../orchestrator/stages_intake.ts';

const init = (d: string, c: string, extra: Record<string, unknown> = {}) =>
  stageInitSeats({
    run_token: 'ODV1-p144',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'claude', profile: d },
      challenger: { engine: 'opus', profile: c },
      ...extra,
    },
  } as any);

test('P144-1 the engine refuses plain against plain, takes the Oracle on either side, and leaves a regrade alone', () => {
  assert.throws(() => init('plain', 'plain'), /one side must be The Oracle/);
  assert.throws(() => init('oracle', 'oracle'), /cannot assign oracle profile to both/);
  assert.equal(init('oracle', 'plain').stage_cursor, 'PRE_CHECKS');
  assert.equal(init('plain', 'oracle').stage_cursor, 'PRE_CHECKS');
  assert.equal(init('plain', 'plain', { regrade_run_token: 'ODV1-my0tazdb-pcaba481' }).stage_cursor, 'PRE_CHECKS');
});

test('P144-2 the launch page: choosing one part sets the other, and plain against plain is not sent', () => {
  const src = fs.readFileSync(new URL('../../../../vercel-dashboard/public/odv1.js', import.meta.url), 'utf8');
  const els: Record<string, any> = {
    odtopic: { value: 'Did Christ have a biological father?' },
    oddeng: { value: 'claude' }, odceng: { value: 'opus' },
    oddprof: { value: 'oracle' }, odcprof: { value: 'plain' }, odbtn: {},
  };
  const sent: any[] = [];
  const errs: string[] = [];
  const pick = (name: string) => {
    const m = src.match(new RegExp(`^function ${name}\\([\\s\\S]*?^(?=function |/\\*)`, 'm'));
    assert.ok(m, name);
    return m![0];
  };
  const ctx: any = vm.createContext({
    document: { getElementById: (id: string) => els[id] },
    odVal: (id: string) => els[id].value,
    showErr: (m: string) => errs.push(m),
    clrErr: () => {}, ODV1_NOKEY: {}, window: {},
    rpc: (_n: string, a: any) => { sent.push(a); return { then: () => ({ catch: () => {} }) }; },
  });
  vm.runInContext(pick('odOracle') + pick('launchOdv1'), ctx);
  els.oddprof.value = 'plain';
  ctx.odOracle('oddprof', 'odcprof');
  assert.equal(els.odcprof.value, 'oracle');
  els.odcprof.value = 'plain';
  ctx.odOracle('odcprof', 'oddprof');
  assert.equal(els.oddprof.value, 'oracle');
  els.oddprof.value = 'plain';
  ctx.launchOdv1();
  assert.equal(sent.length, 0);
  assert.deepEqual(errs, ['One side must be The Oracle.']);
  els.oddprof.value = 'oracle';
  ctx.launchOdv1();
  assert.equal(sent.length, 1);
});
