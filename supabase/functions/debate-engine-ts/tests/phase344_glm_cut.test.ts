/**
 * Phase 344: GLM cut or running away (Wall 21580, pins 21581 B). An answer of nothing but blanks is stopped, a first
 * attempt leaves room for a second, the reading of the steps taken back has its own step, and its answers are kept.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBadTestimonyDashboardConfig, type BadTestimonyKeystoneGrantsEntry } from '../core/bad_testimony_dashboard.ts';
import type { CanonicalChecklist, FourLayers } from '../core/verdict_ledger.ts';
import { stepReportLines } from '../core/withdrawn_step_entry.ts';
import { stageAfterCloses } from '../orchestrator/after_closes.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { callDashboardModelWithRetry, READER_BLANK_RUN_LIMIT, type DashboardModelCallSpec } from '../orchestrator/stages_dashboard.ts';
import { buildDebateRowTokensPayload, createLiveLlmTransport, DEFAULT_PROVIDER_URLS } from '../orchestrator/transports.ts';
import type { CallCostEntry, DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';
import { readStepsTakenBack, STEP_FIRST_ATTEMPT_MS } from '../orchestrator/withdrawn_step.ts';

const NEEDS = ['BAD_TESTIMONY_DASHBOARD_ENABLED', 'BAD_TESTIMONY_READINGS_ENABLED', 'BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED', 'BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED', 'DECISION_STATEMENTS_ENABLED', 'OVERRIDE_KEYSTONE_FACT_ENABLED', 'OVERRIDE_TWO_APPROVERS_ENABLED', 'CIRCULAR_STEP_DRAFT5_ENABLED', 'JUDGES_LAYERS_RULE_ENABLED', 'CLASS2_LINK_QUESTION_ENABLED'];
const withEnv = async <T>(env: Record<string, string>, fn: () => Promise<T>): Promise<T> => {
  const was = Object.keys(env).map(k => [k, process.env[k]] as const);
  Object.assign(process.env, env);
  try { return await fn(); } finally { for (const [k, v] of was) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
};
const withSteps = <T>(value: string, fn: () => Promise<T>): Promise<T> =>
  withEnv({ ...Object.fromEntries(NEEDS.map(k => [k, 'true'])), WITHDRAWN_STEP_DEFENDER_ENABLED: value, WITHDRAWN_STEP_CHALLENGER_ENABLED: value }, fn);
/** The return for missing layers is another call; it is no matter of these tests. */
const noReturn = (fn: () => Promise<void>) => () => withEnv({ READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false' }, fn);
const enc = new TextEncoder();
const event = (content: string, finish: string | null = null): string => `data: ${JSON.stringify({ id: 'x', choices: [{ index: 0, delta: { content }, finish_reason: finish }] })}\n\n`;
/** Each reply is a list of pieces; `usage` is sent at the end only, as the provider does. A runaway reply never ends by itself. */
function streaming(replies: Array<{ pieces: string[]; runaway?: string }>) {
  const seen = { bodies: [] as Array<Record<string, unknown>>, blanks: 0, cancelled: 0 };
  const fetchImpl = (async (_u: unknown, init?: RequestInit) => {
    const r = replies[seen.bodies.length];
    seen.bodies.push(JSON.parse(String(init?.body)));
    let i = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (i < r.pieces.length) return c.enqueue(enc.encode(event(r.pieces[i++])));
        if (r.runaway) { seen.blanks += r.runaway.length; return c.enqueue(enc.encode(event(r.runaway))); }
        c.enqueue(enc.encode(`${event('', 'stop')}data: ${JSON.stringify({ id: 'x', choices: [], usage: { prompt_tokens: 100, completion_tokens: 50 } })}\n\ndata: [DONE]\n\n`));
        c.close();
      },
      cancel() { seen.cancelled++; },
    });
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
  return { seen, llm: createLiveLlmTransport({ fetchImpl, maxTries: 3, waitBetweenTriesMs: 1, endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'k' } } }) };
}
const spec = (over: Partial<DashboardModelCallSpec> = {}): DashboardModelCallSpec => ({
  role: 'ADMIN_STEP1', stage: 'BAD_TESTIMONY_P1_R2_GLM', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', maxTokens: 131072, temperature: 0, timeoutMs: 480_000,
  stream: true, systemPrompt: 'Read.', userPrompt: 'Page', requiredArrayKey: 'entries', ...over,
});
const cpOf = (): DebateCheckpoint => createInitialCheckpoint({ topic: 'T', defender_profile: 'plain', challenger_profile: 'plain' } as DebateCheckpoint['request'], 'p344');
const inPieces = (s: string, n: number): string[] => s.match(new RegExp(`[\\s\\S]{1,${n}}`, 'g')) || [];
async function ask(replies: Parameters<typeof streaming>[0], over: Partial<DashboardModelCallSpec> = {}) {
  const { seen, llm } = streaming(replies);
  const costs: CallCostEntry[] = [];
  const out = await callDashboardModelWithRetry(cpOf(), { llm, db: {} } as unknown as OrchestratorTransports, spec(over), costs, Date.now() + 600_000, []);
  return { ...out, costs, seen };
}
const WORDS = '{"entries": [{"side": "DEFENDER"';

for (const [name, blank] of [['one blank at a time', '\n'], ['mixed blanks', ' \t\n'], ['large pieces', ' '.repeat(3999)]] as const) {
  test(`GL-1 ${name}: the run of blanks is stopped at the limit, the second attempt is made, the charge is not known and never 0, the blanks are not kept`, async () => {
    const r = await ask([{ pieces: inPieces(WORDS, 3), runaway: blank }, { pieces: ['{"entries": []}'] }]);
    assert.equal(r.record.attempt_status, 'OK');
    assert.equal(r.seen.bodies.length, 2);
    assert.ok(r.seen.blanks <= READER_BLANK_RUN_LIMIT * 2 + 3 * blank.length, `${r.seen.blanks} blanks were read`);
    assert.equal(r.seen.cancelled, 1);
    const [first] = r.record.attempts;
    assert.equal(first.raw_text, WORDS);
    assert.equal(first.finish_reason, 'length');
    const at = Number(/after (\d+) characters/.exec(String(first.error))?.[1]);
    assert.ok(at >= WORDS.length + READER_BLANK_RUN_LIMIT && at < WORDS.length + 2 * READER_BLANK_RUN_LIMIT, String(first.error));
    assert.equal(r.costs[0].priced, false);
    assert.equal(r.costs[0].cost_usd, null);
    const row = (buildDebateRowTokensPayload('p344', [r.costs[0]]).p_calls as Array<Record<string, unknown>>)[0];
    assert.match(String(row.error), /^CHARGE NOT KNOWN: stopped in a run of blanks after \d+ characters$/);
    assert.ok(row.usd == null && row.b == null, JSON.stringify(row));
    assert.notEqual(r.costs[1].priced, false);
    for (const b of r.seen.bodies) assert.ok(!('blank_run_limit' in b), 'the limit is not sent');
  });
}

test('GL-2: a good reply with long indents passes whole, in pieces of any size; a run one short of the limit is not stopped', noReturn(async () => {
  const deep = `{"entries": [\n${' '.repeat(2500)}{\n${'\t'.repeat(300)}"side": "DEFENDER",${' '.repeat(READER_BLANK_RUN_LIMIT - 1)}"round": "CR2"}]}`;
  for (const n of [1, 7, 5000]) {
    const r = await ask([{ pieces: inPieces(deep, n) }]);
    assert.equal(r.seen.bodies.length, 1);
    assert.equal(r.record.attempts[0].raw_text, deep);
    assert.deepEqual(r.parsedObj, { entries: [{ side: 'DEFENDER', round: 'CR2' }] });
    assert.notEqual(r.costs[0].priced, false);
  }
}));

test('GL-3: a list that is whole and lacks only its last brace is still repaired, without a second call; with no attempt left the reading has no result', noReturn(async () => {
  const fixed = await ask([{ pieces: ['{"entries": [{"side": "DEFENDER"}]'], runaway: '\n' }]);
  assert.equal(fixed.seen.bodies.length, 1);
  assert.deepEqual(fixed.parsedObj, { entries: [{ side: 'DEFENDER' }] });
  assert.equal(fixed.record.repair_note, 'closing brace added by code');
  const lost = await ask([{ pieces: [WORDS], runaway: '\n' }, { pieces: [WORDS], runaway: '\n' }]);
  assert.equal(lost.record.attempt_status, 'NO_RESULT');
  assert.equal(lost.parsedObj, null);
}));

const V = (r: string, t: string): string => `${r} "${t}"`;
const ACTS = 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const LAYERS: FourLayers = {
  l1: V('Acts 2:30', ACTS), l2: 'osphys (G3751), the loin', l3: V('Romans 1:3', ROMANS),
  links: { l1: 'The oath is of the fruit of his loins.', l2: 'The word is of the body.', l3: 'The seed is according to the flesh.' }, l4: 'The step laid on Acts 2:30 is given up whole.',
};
const STEP = 'The oath of Acts 2:30 names the loins of David himself.';
const TAKES = 'I withdraw the step that the oath of Acts 2:30 names the loins of David himself.';
/** GLM runs to the end of its time as often as `runs` says; the clock moves with it. */
async function steps(side: 'DEFENDER' | 'CHALLENGER', runs: number) {
  const [R, L] = side === 'DEFENDER' ? ['CR', 'D'] : ['DR', 'C'];
  const cp = cpOf();
  const rounds = { [`${R}2`]: `## LINK ${L}1\n[L1] ${V('Acts 2:30', ACTS)}\n[L4] ${STEP}`, [`${R}3`]: `## LINK ${L}1\n${TAKES}\nThe rest I keep.` };
  cp.rounds = rounds as DebateCheckpoint['rounds'];
  const links = [1, 2].map(n => ({ id: `${L}${n}`, side, num: n, claim: ['The oath', 'The answer'][n - 1], is_keystone: n === 2 }));
  const item = { num: 7, kind: 'WITHDRAWN', step: `[${R}2] ${STEP}`, laid_under: [`${L}1`], cure: 'NO', layers: LAYERS, statement: 'The words give the whole step up; nothing of it is kept.' };
  const real = Date.now;
  let clock = real();
  Date.now = () => clock;
  const asked: LlmCallRequest[] = [];
  const llm = { call: async (req: LlmCallRequest) => {
    asked.push(req);
    if (req.seat === 'btd_admin' && asked.filter(r => r.seat === 'btd_admin').length <= runs) {
      await new Promise(done => setTimeout(done, 1));
      clock += req.timeout_ms!;
      throw new Error(`Provider timed out after ${req.timeout_ms}ms`);
    }
    return { text: JSON.stringify({ items: [item] }), prompt_tokens: 10, completion_tokens: 10, finish_reason: 'stop' };
  } };
  try {
    const out = await readStepsTakenBack({
      cp, transports: { llm, db: {} } as unknown as OrchestratorTransports, cfg: resolveBadTestimonyDashboardConfig(), ledger: [],
      keystoneGrantsEntries: [{ side, keystone_id: `${L}2`, keystone_line: 'The answer', grants: [{ num: 7, round: `${R}3`, quote: TAKES }], other_side_called_grants: [], later_restated_keystone_lines: [] }] as unknown as BadTestimonyKeystoneGrantsEntry[],
      checklist: { defender_links: side === 'DEFENDER' ? links : [], challenger_links: side === 'CHALLENGER' ? links : [], pressed_verses: [], collisions: [] } as unknown as CanonicalChecklist,
      rounds, addedCosts: [], warnings: [], stepDeadlineMs: clock + 700_000,
    });
    return { state: out[side]!, glm: asked.filter(r => r.seat === 'btd_admin'), luna: asked.filter(r => r.seat === 'btd_backup') };
  } finally { Date.now = real; }
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`GL-4 ${side}: GLM's first attempt is held to 330 s and a fresh one has as long; where both are lost the reading is INCOMPLETE and enters nothing`, () => withSteps('true', async () => {
    const saved = await steps(side, 1);
    assert.equal(saved.glm[0].timeout_ms, STEP_FIRST_ATTEMPT_MS);
    assert.ok(saved.glm[1].timeout_ms! >= STEP_FIRST_ATTEMPT_MS, String(saved.glm[1].timeout_ms));
    assert.ok(saved.luna[0].timeout_ms! > STEP_FIRST_ATTEMPT_MS || saved.luna[0].timeout_ms === resolveBadTestimonyDashboardConfig().backupTimeoutMs);
    assert.equal(saved.state.status, 'COMPLETED');
    assert.equal(saved.state.entered.length, 1);
    const lost = await steps(side, 2);
    assert.equal(lost.glm.length, 2);
    assert.equal(lost.state.status, 'INCOMPLETE');
    assert.deepEqual([lost.state.entered, lost.state.disputed, lost.state.cures], [[], [], []]);
    // Both readers' answers are kept, also where the reading is not whole, and none stands in the report to the judges.
    assert.deepEqual(lost.state.answers!.map(a => a.stage).sort(), [`STEP_TAKEN_BACK_${side}_GLM`, `STEP_TAKEN_BACK_${side}_LUNA`]);
    assert.equal(lost.state.answers!.find(a => /GLM/.test(a.stage))!.record.attempts.length, 2);
    assert.ok(lost.state.answers!.find(a => /LUNA/.test(a.stage))!.record.attempts[0].raw_text.includes(STEP));
    for (const s of [saved.state, lost.state]) assert.deepEqual(stepReportLines(s, side), stepReportLines({ ...s, answers: undefined }, side));
  }));
}

test('GL-5: the reading of the steps taken back begins with a step of its own; with the rule off, and for an earlier part, it runs beside as before', async () => {
  const CHECK = 'SYNTHESIS'; const [ONE, TWO] = ['BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2'];
  const real = Date.now;
  let clock = real();
  Date.now = () => clock;
  const run = async (after: number | null) => {
    const deadlines: number[] = [];
    const checks = { [CHECK]: async (cp: DebateCheckpoint) => ({ ...cp, stage_cursor: ONE }) } as never;
    const reading = {
      [ONE]: async (cp: DebateCheckpoint) => { await new Promise(done => setTimeout(done, 2)); clock += 247_000; return { ...cp, stage_cursor: TWO, bad_testimony_dashboard: { phase2_pending_step: after === null ? null : { after_round: after } } }; },
      [TWO]: async (cp: DebateCheckpoint, _t: unknown, end?: number) => { deadlines.push(end! - clock); return { ...cp, stage_cursor: 'PANEL_BUILD' }; },
    } as never;
    const cp = { ...cpOf(), stage_cursor: CHECK } as DebateCheckpoint;
    const out = await stageAfterCloses(cp, {} as OrchestratorTransports, checks, reading);
    return { cursor: out.stage_cursor, deadlines, pending: out.bad_testimony_dashboard?.phase2_pending_step };
  };
  try {
    const own = await withSteps('true', () => run(4));
    assert.equal(own.cursor, TWO);
    assert.deepEqual(own.deadlines, []);
    assert.deepEqual(own.pending, { after_round: 4 });
    for (const beside of [await withSteps('false', () => run(4)), await withSteps('true', () => run(null))]) {
      assert.equal(beside.cursor, 'PANEL_BUILD');
      assert.equal(beside.deadlines.length, 1);
      assert.ok(beside.deadlines[0] < 460_000);
    }
  } finally { Date.now = real; }
});
