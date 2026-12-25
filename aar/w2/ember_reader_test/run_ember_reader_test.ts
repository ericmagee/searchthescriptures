#!/usr/bin/env node
/**
 * PAID TEST: CAN ANOTHER MODEL DO THE WORK OF THE FIRST DASHBOARD READER, WHICH GLM 5.3 DOES NOW? (Wall 18849, 18852,
 * 18856) The model is named at the start: --reader ember (Ember 1.1) or --reader sol61 (Sol 6.1). Below, "the reader".
 * One process is one trial of one stored debate, on the live engine: the reading after Rounds 2, 3 and 4 as the engine
 * runs it, each step built from the reader's own replies, with Luna 6 asked fresh as the second reader; then the audit of
 * the three judges' stored sheets, where Luna 6's stored replies stand, because that request does not depend on the
 * first reader. GLM 5.3 is never called. Not asked again: the facts check (its stored result is handed in) and the sort
 * and question of the keystones, which are not work of this reader.
 * No word of any request is new. Every raw reply is saved before the engine reads it; a saved reply is not paid twice.
 * Free: without --live it builds; --walk plays the replies stored for the debate, GLM 5.3's in the first place, and must
 * end with the entries of that debate.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const arg = (f: string) => { const i = process.argv.indexOf(f); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : null; };
const HERE = path.dirname(new URL(import.meta.url).pathname);
assert(arg('--wt'), '--wt <engine worktree> is needed.');
const WT = path.resolve(arg('--wt')!);
const DEBATE = arg('--debate') || '';
const TRIAL = Number(arg('--trial') || 1);
assert(['first', 'second', 'third'].includes(DEBATE) && [1, 2, 3].includes(TRIAL), '--debate first|second|third and --trial 1..3');
const LIVE = process.argv.includes('--live');
const WALK = process.argv.includes('--walk');
assert(!(LIVE && WALK), '--live and --walk do not go together.');
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (LIVE) assert(arg('--expected-sha'), 'A live start names the commit of the live site: --expected-sha <sha>.');
if (arg('--expected-sha')) assert.equal(SHA, arg('--expected-sha'));
const CAP_USD = Number(arg('--cap') || 0);
assert(!LIVE || CAP_USD > 0, 'A live start names its money stop, for all trials together: --cap <usd>.');

Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true',
  ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true', ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
const BUILDS: string[] = putBuildsToWork(process.env);
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const { stagePhase2ReadingsStep1, stagePhase2ReadingsStep2 } = await load('orchestrator/stages_dashboard.ts');
const { stagePanelP6Audit } = await load('orchestrator/stages_panel.ts');
const { acceptReaderPostureForSeat } = await load('orchestrator/stages_intake.ts');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');
const { createLiveLlmTransport } = await load('orchestrator/transports.ts');
const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);

/** The most words are the limit each model has in its other work in the engine. */
const READERS: Record<string, { model: string; fam: string; max: number }> = {
  ember: { model: 'muse-ember-1.1', fam: 'meta', max: 64000 },
  sol61: { model: 'gpt-6.1-sol', fam: 'openai', max: 128000 },
};
const READER_NAME = arg('--reader') || '';
const READER = READERS[READER_NAME];
assert(READER, '--reader ember|sol61');
/** Without the judges' sheets: the readings after the rounds only. */
const SHEETS = !process.argv.includes('--no-sheets');
/** Dollars for a million tokens, table model_prices, read 08:5x CST 12-25. */
const PRICES: Array<[RegExp, { input: number; cache: number; output: number }]> = [
  [/^(?:meta\/)?muse-ember-1\.1$/, { input: 0.07, cache: 0.002, output: 0.35 }],
  [/^(?:openai\/)?gpt-6\.1-sol$/, { input: 2, cache: 0.1, output: 10 }],
  [/^(?:openai\/)?gpt-6-luna$/, { input: 0.1, cache: 0.005, output: 0.5 }],
];
const gz = (f: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'inputs', f))).toString('utf8'));
const input = gz(`${DEBATE}_debate.json.gz`);
const WORDS = gz('words.json.gz');
const { cp: base, dash, judges } = input;
const FACTS: string[] = dash.facts_marked_not_stated || [];
const OUT = WALK ? fs.mkdtempSync(path.join(os.tmpdir(), 'ember_reader_walk_')) : path.join(HERE, 'reports/raw');
const booked = (): number => (fs.existsSync(OUT) ? fs.readdirSync(OUT) : []).filter(f => f.endsWith('.raw.json')).reduce((sum, f) => {
  const usd = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')).booked_usd;
  assert(typeof usd === 'number' && Number.isFinite(usd), `${f}: no booked cost`);
  return sum + usd;
}, 0);

const rawOf = (r: any) => r?.attempts?.[r.attempts.length - 1]?.raw_text;
/** The reply stored for this debate at a step: for the walk, and for Luna 6 in the audit of the sheets. */
function storedReply(stage: string, seat: string): string | undefined {
  const m = stage.match(/^BAD_TESTIMONY_P(\d)_R(\d)_(GLM|LUNA)$/);
  if (m) {
    const r = dash.phase2_readings_by_round[`R${m[2]}`];
    return rawOf(({ '1GLM': r.p1_admin, '1LUNA': r.p1_backup, '2LUNA': r.p2_backup_audit, '3GLM': r.p3_admin_sendback, '5GLM': r.p5_admin, '5LUNA': r.p5_backup } as any)[m[1] + m[3]]);
  }
  const p6 = stage.match(/^PANEL_P6_AUDIT_(GLM|LUNA)$/);
  if (p6) return dash.phase2_p6_audit_records[seat.replace(/^p6_(glm|luna)_/, '')]?.[p6[1].toLowerCase()]?.raw_text;
  if (/_LINK_Q_/.test(stage)) return rawOf(dash.class2_link_question_call);
  if (stage === 'ACCEPT_READER_POSTURE') return input.reader_posture_exchanges.btd_admin.first_reply;
  return undefined;
}

const lacks = { verses: new Set<string>(), numbers: new Set<string>() };
const db = {
  async readOriginalWords(refs: any[]) {
    const want = new Set(refs.map(r => `${r.book} ${r.chapter}:${r.verse}`));
    for (const v of want) if (!WORDS.verses.includes(v)) lacks.verses.add(v);
    return WORDS.original_words.filter((w: any) => want.has(`${w.book} ${w.chapter}:${w.verse}`));
  },
  async readLexiconWords(numbers: string[]) {
    for (const n of numbers) if (!WORDS.numbers.includes(n)) lacks.numbers.add(n);
    return WORDS.lexicon_words.filter((w: any) => numbers.includes(w.strongs_number));
  },
  async readKjvRenderings(numbers: string[]) { return WORDS.kjv_renderings.filter((w: any) => numbers.includes(w.strongs_number)); },
};

const calls: any[] = [];
let stopped: string | null = null;
/** How often this start has sent the same request: a second try is a new call, with its own saved reply. */
const sent = new Map<string, number>();

async function main() {
  const key = (...names: string[]) => names.map(n => (process.env[n] || '').trim()).find(Boolean) || '';
  if (LIVE) {
    assert(READER.fam !== 'meta' || key('META_API_KEY', 'META_API'), 'No Meta key here: Ember 1.1 cannot be asked. Nothing was paid.');
    assert(key('OPENAI_API_KEY'), 'No OpenAI key here: Luna 6 and Sol 6.1 cannot be asked. Nothing was paid.');
    fs.mkdirSync(OUT, { recursive: true });
  }
  const live = LIVE ? createLiveLlmTransport({
    endpoints: {
      meta: { apiKey: key('META_API_KEY', 'META_API'), url: process.env.META_API_URL || 'https://api.meta.ai/v1/chat/completions' },
      openai: { apiKey: key('OPENAI_API_KEY'), url: process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions' },
    },
    fetchImpl: createNodeLongTimeoutFetch(), maxTries: 1,
  }) : null;

  const transports: any = withFourLayers({ db, llm: { async call(req: any) {
    if (stopped) throw new Error(stopped);
    const stage = String(req.stage);
    if (/^(?:ASSUME_CHECK|ORDER7_|ACCEPT_READER_POSTURE_ORDER7)/.test(stage)) throw new Error('not asked in this test');
    for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) assert(!(k in req) && !(k in (req.extra_body || {})), `reasoning setting ${k}`);
    const price = PRICES.find(([re]) => re.test(String(req.model)))?.[1];
    assert(price, `No price for ${req.model}, so it is not called.`);
    // The names of the steps in the engine say GLM; the model that is asked stands beside them.
    const first = req.model === READER.model;
    assert.equal(first, !/LUNA|LINK_Q/.test(stage), `${stage} went to ${req.model}`);
    const text = req.messages.map((m: any) => String(m.content || '')).join('\n');
    const id = crypto.createHash('sha256').update(JSON.stringify([req.model, stage, req.messages])).digest('hex').slice(0, 10);
    const base1 = `${READER_NAME}_${DEBATE}_t${TRIAL}_${stage.replace(/[^\w.-]/g, '_')}_${String(req.seat || '').replace(/[^\w.-]/g, '_')}_${id}`;
    const nth = (sent.get(base1) || 0) + 1;
    sent.set(base1, nth);
    const tag = nth === 1 ? base1 : `${base1}_try${nth}`;
    const wasGiven = storedReply(stage, String(req.seat || ''));
    if (/^PANEL_P6_AUDIT_LUNA$/.test(stage)) {
      assert(wasGiven, `${tag}: no stored reply of Luna 6`);
      calls.push({ tag, model: req.model, stored_reply: true });
      return { text: wasGiven, prompt_tokens: 0, completion_tokens: 0, finish_reason: 'stop' };
    }
    if (!LIVE) {
      calls.push({ tag, model: req.model, chars: text.length, max_tokens: req.max_tokens, no_stored_reply: wasGiven === undefined || undefined });
      if (wasGiven === undefined) throw new Error(`walk: no stored reply for ${stage}`);
      return { text: wasGiven, prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' };
    }
    assert(lacks.verses.size + lacks.numbers.size === 0 || !/^PANEL_P6/.test(stage), `The served sheet lacks rows: ${[...lacks.verses, ...lacks.numbers].join(', ')}`);
    const file = path.join(OUT, `${tag}.raw.json`);
    if (fs.existsSync(file)) {
      const was = JSON.parse(fs.readFileSync(file, 'utf8'));
      calls.push({ tag, model: req.model, reused: true, booked_usd: was.booked_usd });
      if (was.error) throw new Error(was.error);
      return was.reply;
    }
    // The largest answer is booked while a call is out, so that calls side by side cannot pass the stop together.
    const most = ((text.length / 2.5) * price.input + Number(req.max_tokens || 131072) * price.output) / 1e6;
    const spent = booked();
    if (spent + most > CAP_USD) { stopped = `MONEY STOP before ${tag}: $${spent.toFixed(4)} booked, at most $${most.toFixed(4)} for this call, stop $${CAP_USD}.`; throw new Error(stopped); }
    const save = (x: object) => fs.writeFileSync(file, JSON.stringify({ tag, stage, model: req.model, engine_sha: SHA, at: new Date().toISOString(), request_chars: text.length, ...x }, null, 1));
    save({ booked_usd: most, error: 'the call was out when the process ended' });
    try {
      const res = await live!.call(req);
      const cached = Number(res.cache_read_tokens || 0);
      const usd = (Math.max(0, Number(res.prompt_tokens || 0) - cached) * price.input + cached * price.cache + Number(res.completion_tokens || 0) * price.output) / 1e6;
      save({ booked_usd: usd, reply: res });
      calls.push({ tag, model: req.model, booked_usd: usd, prompt_tokens: res.prompt_tokens, cached, completion_tokens: res.completion_tokens, finish_reason: res.finish_reason });
      console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${booked().toFixed(4)} | ${res.finish_reason}`);
      return res;
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      save({ booked_usd: most, error: why });
      calls.push({ tag, model: req.model, booked_usd: most, error: why.slice(0, 300) });
      if (/\b(401|402|403)\b|insufficient_quota|credit/i.test(why)) stopped = `STOPPED by the provider: ${why.slice(0, 200)}`;
      throw err;
    }
  } } } as any);

  const config = { ...dash.config, adminModel: READER.model, adminFam: READER.fam, adminMaxTokens: READER.max };
  let cp: any = {
    ...base, run_token: `FIRST-READER-${READER_NAME}-${DEBATE}-T${TRIAL}`, call_costs: [], enforcer_log: [], panel_judgments: [], assume_check: input.assume_check,
    request: { ...base.request, bad_testimony_dashboard: config },
  };
  if (!LIVE && !WALK) {
    console.log(JSON.stringify({ mode: 'BUILD ONLY', engine_sha: SHA, reader: READER.model, builds: BUILDS.length, debate: DEBATE, trial: TRIAL, facts: FACTS, booked_usd: booked() }, null, 1));
    return;
  }
  // The reader signs the readers' agreement itself, as the first reader does at the start of a debate.
  const signed = await acceptReaderPostureForSeat(cp, 'btd_admin', READER.model, READER.fam, READER.max, undefined, transports);
  cp.reader_posture_exchanges = { ...input.reader_posture_exchanges, btd_admin: signed.exchange };

  const roundNo = (r: string) => Number(String(r).slice(-1));
  const names: Record<number, [string, string]> = { 2: ['PHASE2_READINGS_R2_STEP1', 'PHASE2_READINGS_R2_STEP2'], 3: ['PHASE2_READINGS_R3_STEP1', 'PHASE2_READINGS_R3_STEP2'], 4: ['BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2'] };
  const ledgers: Record<string, any[]> = {};
  const short = (e: any) => ({ num: e.num, side: e.side, round: e.round, class: e.class, status: e.status, count: e.count, entered_after_round: e.entered_after_round, quote: e.quote, first_reader: e.glm_reading, luna: e.luna_reading });
  for (const after of [2, 3, 4]) {
    cp.stage_cursor = names[after][0];
    cp.bad_testimony_dashboard = {
      enabled: true, zero_verdict_authority: true, status: 'PART_A_ONLY', warnings: [], sign_offs: [], final_entries: [], keystone_grants_entries: [],
      phase2_ledger: [], phase2_reading_notes: [], phase2_refusal_notes: [], ...(cp.bad_testimony_dashboard || {}), config,
      // The words that the engine had looked up in the database for the rounds read so far.
      unnumbered_l2_added: (dash.unnumbered_l2_added || []).filter((w: any) => roundNo(w.round) <= after), word_form_lines: dash.word_form_lines || [],
    };
    for (let i = 0; i < 12 && !stopped; i++) {
      const at = names[after].indexOf(cp.stage_cursor);
      if (at < 0) break;
      // After Round 3 the stored result of the facts check is handed in, as the engine hands in its own.
      cp = at === 1 ? await stagePhase2ReadingsStep2(cp, transports, after) : await (after === 3 ? stagePhase2ReadingsStep1(cp, transports, 3, FACTS) : stagePhase2ReadingsStep1(cp, transports, after));
    }
    ledgers[`after_round_${after}`] = (cp.bad_testimony_dashboard.phase2_ledger || []).map(short);
  }
  // The judges' sheets with the page as the judges had it.
  let audit: any = { ...cp, panel_judgments: judges, stage_cursor: 'PANEL_P6_AUDIT', bad_testimony_dashboard: { ...dash, config, warnings: [], phase2_reading_notes: [], phase2_p6_audited_seats: [], phase2_p6_audit_records: {}, phase2_judge_violations: {} } };
  for (let i = 0; SHEETS && i < 6 && !stopped && audit.stage_cursor === 'PANEL_P6_AUDIT'; i++) audit = await stagePanelP6Audit(audit, transports);

  const d = cp.bad_testimony_dashboard;
  const list = (xs: any[]) => (xs || []).map((e: any) => ({ side: e.side, round: e.round, class: e.class, quote: e.quote, why: e.reject_reason ?? e.reason_code ?? undefined }));
  const report = {
    mode: LIVE ? 'LIVE' : 'WALK', engine_sha: SHA, reader: READER.model, debate: DEBATE, trial: TRIAL, stopped, booked_usd: booked(),
    signed: { status: signed.exchange.status, placed: signed.exchange.placed, faults: signed.exchange.faults },
    ledgers,
    first_reader: Object.fromEntries(Object.entries(d.phase2_readings_by_round || {}).map(([r, v]: any) => [r, {
      status: v.status, p1: v.p1_admin?.attempt_status, p1_tries: v.p1_admin?.attempts?.length, p1_without_layers: v.p1_admin?.decisions_without_layers, p1_kept: list(v.p1_admin_validation?.kept), p1_rejected: list(v.p1_admin_validation?.rejected),
      p3: v.p3_admin_sendback?.attempt_status, p3_decisions: v.p3_admin_decisions, p3_missed: v.p3_admin_missed_class1_decisions, p5: v.p5_admin?.attempt_status,
    }])),
    sheets: Object.fromEntries(Object.entries(audit.bad_testimony_dashboard.phase2_p6_audit_records || {}).map(([seat, v]: any) => [seat, {
      complete: v.complete, first_reader_ok: v.glm?.parsed_ok, error: v.glm?.error, violations: (audit.bad_testimony_dashboard.phase2_judge_violations?.[seat] || []).map((x: any) => ({ kind: x.kind, item: x.item_id })),
    }])),
    word_file_lacks: { verses: [...lacks.verses], numbers: [...lacks.numbers] },
    notes: d.phase2_reading_notes, refused: d.phase2_refusal_notes, warnings: [...(d.warnings || []), ...(audit.bad_testimony_dashboard.warnings || [])], calls,
  };
  fs.writeFileSync(path.join(OUT, `report_${READER_NAME}_${DEBATE}_t${TRIAL}.json`), JSON.stringify(report, null, 1));
  if (WALK) {
    const line = (e: any) => `${e.num} ${e.side} ${e.round} ${e.class} ${e.status} ${e.quote}`;
    assert.deepEqual(ledgers.after_round_4.map(line), dash.phase2_ledger.map(line), 'The walk with the stored replies must end with the entries of the debate.');
    if (SHEETS) assert(Object.values(report.sheets).length === judges.length && Object.entries(report.sheets).every(([seat, s]: any) => s.first_reader_ok === dash.phase2_p6_audit_records[seat].glm.parsed_ok), 'Every sheet reads as it read in the debate.');
  }
  console.log(JSON.stringify({ mode: report.mode, reader: READER.model, debate: DEBATE, trial: TRIAL, stopped, booked_usd: report.booked_usd, signed: report.signed, ledger: ledgers.after_round_4.map((e: any) => `${e.num} ${e.side} ${e.round} ${e.class} ${e.status}`), sheets: report.sheets, lacks: report.word_file_lacks, calls: calls.length, no_stored_reply: calls.filter(c => c.no_stored_reply).map(c => c.tag), warnings: report.warnings }, null, 1));
  console.log(`Written: ${OUT}`);
}
main().catch(err => { console.error('FATAL:', err instanceof Error ? err.message : String(err)); process.exit(1); });
