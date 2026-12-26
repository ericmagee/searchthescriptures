/** Work side by side (list Wall 19248, guards 19262 and 19263). No model is called. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stagePanelP6Audit } from '../orchestrator/stages_panel.ts';
import { paidBefore } from '../orchestrator/watched_calls.ts';

export const strip = (o: any): any =>
  Array.isArray(o) ? o.map(strip)
  : o && typeof o === 'object'
    ? Object.fromEntries(Object.entries(o).filter(([k]) => !/(^at|_at|elapsed_ms|^m)$/.test(k)).map(([k, v]) => [k, strip(v)]))
    : o;
const same = (a: unknown, b: unknown, what: string) => assert.equal(JSON.stringify(strip(a)), JSON.stringify(strip(b)), what);
const on = async <T>(name: string, value: string, f: () => Promise<T>): Promise<T> => {
  const was = process.env[name];
  process.env[name] = value;
  try { return await f(); } finally { was === undefined ? delete process.env[name] : (process.env[name] = was); }
};
/** Answers after a wait of its own, and keeps what was asked. */
const model = (reply: (r: any) => string, wait: (r: any) => number, sent: any[] = [], most = { now: 0, max: 0 }): any => ({
  db: new Proxy({}, { get: () => async () => [] }),
  llm: {
    async call(r: any) {
      sent.push(r);
      most.max = Math.max(most.max, ++most.now);
      await new Promise(done => setTimeout(done, wait(r)));
      most.now--;
      const text = reply(r);
      if (text === 'FAIL') throw new Error('no reply');
      return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 };
    },
  },
});

const SEATS = ['one', 'two', 'three'];
const auditCp = (): any => ({
  run_token: 'T', rounds: { cr1: 'D1. A line.', dr1: 'C1. A line.' }, call_costs: [], enforcer_log: [], warnings: [], contradiction_checked: true,
  request: { topic: 'T', bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true } },
  seats: { judges: SEATS.map(seat => ({ seat, fam: 'openai', api_model: seat })) },
  panel_judgments: SEATS.map(seat => ({
    seat, role: 'panel', fam: 'openai', api_model: seat, raw_text: '{}', verdict_tag: 'HELD', removed: false, judge_statement: [],
    verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] },
  })),
  bad_testimony_dashboard: { enabled: true, status: 'COMPLETE', warnings: ['earlier'], phase2_reading_notes: ['earlier note'], phase2_sealed_statements: {} },
});
const LAYERS = { l1: 'Acts 2:30 "of the fruit of his loins"', l2: 'osphys (G3751), the loin', l3: 'Romans 1:3 "of the seed of David"', links: { l1: 'It says of whom.', l2: 'It is of the body.', l3: 'It says the same.' }, l4: 'The rows lead there.' };
const ITEMS = JSON.stringify({
  items: [{ side: 'DEFENDER', point: 'STRONGEST', named: 'YES', layers: LAYERS }], violations: [],
  unequal: 'NO', unequal_layers: LAYERS, outside: 'NO', outside_layers: LAYERS, taken_as_given: 'NO', taken_as_given_layers: LAYERS,
});
const runAudits = async (value: string, wait: (r: any) => number, reply = (r: any) => (r.seat === 'p6_glm_two' ? '{"items":' : ITEMS)) => {
  const sent: any[] = [];
  const most = { now: 0, max: 0 };
  let cp = auditCp();
  let steps = 0;
  await on('AUDITS_SIDE_BY_SIDE_ENABLED', value, async () => {
    do cp = await stagePanelP6Audit(cp, model(reply, wait, sent, most));
    while (cp.stage_cursor === 'PANEL_P6_AUDIT' && ++steps < 9);
  });
  return { cp, sent, steps: steps + 1, max: most.max };
};

test('P200-1: the audits of three judges run in one step and leave the record of the audits one by one, whoever ends first', async () => {
  const one = await runAudits('false', () => 0);
  const lastFirst = await runAudits('true', r => (/one$/.test(r.seat) ? 30 : /two$/.test(r.seat) ? 15 : 1));
  const firstFirst = await runAudits('true', r => (/one$/.test(r.seat) ? 1 : /two$/.test(r.seat) ? 15 : 30));
  assert.deepEqual([one.steps, one.max, lastFirst.steps, lastFirst.max, firstFirst.steps], [3, 2, 1, 6, 1]);
  // Inside one audit the two readers' cost rows stand as they end, as today.
  const costs = (r: any) => r.cp.call_costs.map((c: any) => `${c.stage}|${c.seat}`);
  assert.deepEqual(costs(lastFirst), costs(one));
  assert.equal(costs(lastFirst).length, lastFirst.sent.length);
  same(lastFirst.cp, one.cp, 'last judge first');
  same(firstFirst.cp, one.cp, 'first judge first');
  assert.deepEqual(lastFirst.cp.bad_testimony_dashboard.phase2_p6_audited_seats, SEATS);
  assert.deepEqual(lastFirst.cp.bad_testimony_dashboard.phase2_reading_notes.length, 2);
  assert.equal(lastFirst.cp.bad_testimony_dashboard.warnings.filter((w: string) => /posture/.test(w)).length, 2);
});

test('P200-2: a lost audit is one judge\'s alone; a judge already audited, or out, is not asked again', async () => {
  const lost = await runAudits('true', () => 0, r => (/_three$/.test(r.seat) ? 'FAIL' : ITEMS));
  const rec = lost.cp.bad_testimony_dashboard.phase2_p6_audit_records;
  assert.deepEqual(SEATS.map(s => rec[s].complete), [true, true, false]);
  assert.equal(lost.cp.call_costs.length, 6);
  const cp = auditCp();
  cp.bad_testimony_dashboard.phase2_p6_audited_seats = ['one'];
  cp.panel_judgments[1].removed = true;
  const sent: any[] = [];
  await on('AUDITS_SIDE_BY_SIDE_ENABLED', 'true', () => stagePanelP6Audit(cp, model(() => ITEMS, () => 0, sent)));
  assert.deepEqual([...new Set(sent.map(r => r.seat))].sort(), ['p6_glm_three', 'p6_luna_three']);
});

test('P200-3: an audit that throws loses neither the finished audits beside it nor a cost row; it runs again alone', async () => {
  const cp = auditCp();
  let broken = true;
  // The sheet of the second judge cannot be read once its readers have answered.
  cp.panel_judgments[1].raw_text = { toString: () => { if (broken) throw new Error('broken'); return '{}'; } };
  const sent: any[] = [];
  const t = model(() => ITEMS, () => 0, sent);
  await on('AUDITS_SIDE_BY_SIDE_ENABLED', 'true', async () => {
    const first = await stagePanelP6Audit(cp, t);
    assert.equal(first.stage_cursor, 'PANEL_P6_AUDIT');
    assert.deepEqual(first.bad_testimony_dashboard!.phase2_p6_audited_seats, ['one', 'three']);
    assert.equal(first.call_costs.length, 6);
    await assert.rejects(stagePanelP6Audit(first, t), /broken/, 'alone it ends as one by one');
    broken = false;
    const second = await stagePanelP6Audit(first, t);
    assert.deepEqual([...second.bad_testimony_dashboard!.phase2_p6_audited_seats!].sort(), [...SEATS].sort());
    assert.notEqual(second.stage_cursor, 'PANEL_P6_AUDIT');
    // Where every audit throws, the step ends with the error and the cost rows.
    const none = auditCp();
    none.panel_judgments.forEach((j: any) => (j.raw_text = { toString: () => { throw new Error('all broken'); } }));
    await assert.rejects(stagePanelP6Audit(none, t), err => /all broken/.test(String(err)) && paidBefore(err).length === 6);
  });
});
