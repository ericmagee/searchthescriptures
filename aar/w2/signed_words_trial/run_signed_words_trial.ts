#!/usr/bin/env node
/**
 * TRIAL OF THE JUDGES' NEW SIGNED WORDS (order Wall 19335, release Wall 19477, pass mark Wall 19348 D).
 *   --wt <dir> --expected-sha <sha>   the engine under trial
 *   --who spark|sol|terra|sol62       one model in one process
 *   --stage sign                      a judge signs the new agreement; its reply stands in every later request (Sol 6.2 signs nothing new)
 *   --stage 1 [--only O-3,R-2] [--rep 2]   the made cases; --rep 2 is the second reading of a miss, in a new conversation
 *   --stage 2 | 3                     the debate of 12-24 22:20 CST | 12-25 13:29 CST, whole, to the end of the send-backs for form
 *   --off                             with --walk: the same requests with the words of the live site
 *   --walk                            free: each request is built, checked, priced and answered from stored replies or a made one
 *   --live                            paid: only after W1 has answered the walk
 * Each raw reply is saved before it is read and is never paid twice. A call is tried once; a lost call is not asked again.
 * No grade is marked here and no key is read.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

type Row = Record<string, any>;
type Msg = { role: string; content: string };
const argv = process.argv.slice(2);
const arg = (f: string): string | null => (argv.includes(f) ? argv[argv.indexOf(f) + 1] || null : null);
const HERE = path.dirname(new URL(import.meta.url).pathname);
const LIVE = argv.includes('--live');
assert(LIVE !== argv.includes('--walk'), 'one of --walk and --live');
const WHO = arg('--who') || '';
const STAGE = arg('--stage') || '';
const REP = Number(arg('--rep') || 1);
const SEAT: Row = { spark: 'spark', sol: 'sol', terra: 'chatgpt', sol62: 'sol62' };
assert(SEAT[WHO] && ['sign', '1', '2', '3'].includes(STAGE) && [1, 2].includes(REP), '--who spark|sol|terra|sol62 --stage sign|1|2|3 [--rep 2]');
assert(REP === 1 || STAGE === '1', 'only a made case is read a second time');
const ENFORCER = WHO === 'sol62';
assert(!(ENFORCER && STAGE === 'sign'), 'the agreement of Sol 6.2 has not changed; its stored acceptance stands');
const WT = path.resolve(arg('--wt') || assert.fail('--wt <engine worktree>'));
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (LIVE) assert.equal(SHA, arg('--expected-sha'), 'a live start names the graded commit: --expected-sha <sha>');

// The switches of the live site, the working builds of the commit, then the words under trial; all before the engine loads.
Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true', ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true', TEMP_LAYER_STATEMENTS_ENABLED: 'true', UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
const BUILDS: string[] = putBuildsToWork(process.env);
assert(!BUILDS.includes('JUDGES_NEW_SIGNED_WORDS_ENABLED'), 'the words under trial stand in the working list');
/** --off, in a walk only: the same requests with the words of the live site, to read the two side by side. */
const OFF = argv.includes('--off');
assert(!(OFF && LIVE), '--off belongs to the walk');
/** --money, in a walk only: the made replies go the way of paid ones, with files, booking and stops, each reckoned at a long reply. */
const MONEY = argv.includes('--money');
assert(!(MONEY && LIVE), '--money belongs to the walk');
process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = String(!OFF);
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const P = await load('prompts/panel_prompts.ts');
const L = await load('core/verdict_ledger.ts');
const { RESULT_STATEMENT_RULE, RESULT_STATEMENT_FORM } = await load('core/decision_statements.ts');
const { openGradesWithoutTheirParts } = await load('core/open_grade_parts.ts');
const { listDecisionsWithoutLayers, buildLayersSendBackPrompt, blankLayersLine } = await load('core/readers_layers_rule.ts');
const { acceptPostureForSeat } = await load('orchestrator/stages_intake.ts');
const panel = await load('orchestrator/stages_panel.ts');
const { createLiveLlmTransport, expandSheetCompanionRefs } = await load('orchestrator/transports.ts');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');

const md5 = (s: string) => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const gz = (f: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const OUT = path.resolve(arg('--out') || path.join(HERE, LIVE ? 'raw' : MONEY ? 'walk_money' : OFF ? 'walk_off' : 'walk'));
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- money
/** Dollars for a million tokens, from the table model_prices. */
const PRICES: Array<[RegExp, { input: number; cache: number; output: number }]> = [
  [/gpt-6\.1-terra$/, { input: 1, cache: 0.05, output: 5 }],
  [/muse-spark-1\.3$/, { input: 1.25, cache: 0.15, output: 4.25 }],
  [/gpt-6\.[12]-sol$/, { input: 2, cache: 0.1, output: 10 }],
];
const priceOf = (model: string) => PRICES.find(([m]) => m.test(model))?.[1] ?? assert.fail(`no price for ${model}: it is not called`);
/** The cap of the operator is reckoned at the largest reply; the stop of a stage, a pause, at a long one. */
const CAP = 10;
/** `--stop <dollars>`: the figure W1 names when it lifts a pause. The cap stands whatever is named. */
const STOP = Number(arg('--stop') || (STAGE === '2' ? 4.5 : STAGE === '3' ? CAP : 1.75));
assert(STOP > 0 && STOP <= CAP && argv.includes('--stop') === !!arg('--stop'), `--stop is a figure up to the cap of $${CAP}`);
const LONG_REPLY = STAGE === '2' || STAGE === '3' ? 32_000 : 8_000;
/** Measured on the two debates: 2.31 characters for a token in the first request of a judge. */
const tokens = (chars: number) => Math.ceil(chars / 2.25);
/** The folders below are read too: a lost call that is asked again on W1's word is moved to lost/, and its money stays booked. */
const rawFiles = () => (fs.readdirSync(OUT, { recursive: true }) as string[]).filter(f => f.endsWith('.raw.json'));
const booked = (): number => rawFiles().reduce((n, f) => n + readJson(path.join(OUT, f)).booked_usd, 0);

// ---------------------------------------------------------------- rows
const KJV = new Map<string, Row>();
for (const [book, chapter, verse, text] of gz(path.join(HERE, '../whole_sheet_test/inputs/kjv_verses.json.gz'))) KJV.set(`${book} ${chapter}:${verse}`, { book, chapter, verse, text });
assert(KJV.size > 31_000, 'the KJV file is not whole');
const wordsFile = path.join(HERE, 'inputs/words.json.gz');
const WORDS: Row = fs.existsSync(wordsFile) ? gz(wordsFile) : { original_words: [], lexicon_words: [], kjv_renderings: [], verses: [], numbers: [] };
const lacking = { verses: new Set<string>(), numbers: new Set<string>() };
const db = {
  readVersesByRefs: async (refs: Row[]) => expandSheetCompanionRefs(refs).map((x: Row) => KJV.get(`${x.book} ${x.chapter}:${x.verse}`)).filter(Boolean),
  readOriginalWords: async (refs: Row[]) => {
    const want = new Set(refs.map(x => `${x.book} ${x.chapter}:${x.verse}`));
    for (const k of want) if (!WORDS.verses.includes(k)) lacking.verses.add(k);
    return WORDS.original_words.filter((w: Row) => want.has(`${w.book} ${w.chapter}:${w.verse}`));
  },
  readLexiconWords: async (codes: string[]) => {
    for (const n of codes) if (!WORDS.numbers.includes(n)) lacking.numbers.add(n);
    return WORDS.lexicon_words.filter((w: Row) => codes.includes(w.strongs_number));
  },
  readKjvRenderings: async (codes: string[]) => WORDS.kjv_renderings.filter((w: Row) => codes.includes(w.strongs_number)),
};

// ---------------------------------------------------------------- the stored debate, taken back to where the judges begin
const debate = gz(path.join(HERE, `inputs/${STAGE === '3' ? '1225_1329' : '1224_2220'}.json.gz`));
const stored: Row = debate.panel_judgments.find((j: Row) => j.seat === SEAT[WHO]) || {};
const cfg: Row = ENFORCER ? debate.seats.enforcer : debate.seats.judges.find((j: Row) => j.seat === SEAT[WHO]);
assert(cfg?.api_model && priceOf(cfg.api_model), `${WHO} is not seated in this debate`);
const signedFile = path.join(OUT, `signed_${WHO}.json`);
const sideOf = (exchange: Row) => ({ ...debate.posture_exchanges, [SEAT[WHO]]: exchange });

function startState(exchange: Row | null): Row {
  const d: Row = { ...debate.bad_testimony_dashboard, warnings: [], phase2_sealed_statements: {}, phase2_judge_acknowledgments: {}, phase2_judge_ack_missing: {}, phase2_judge_violations: {}, phase2_p6_audited_seats: [], phase2_p6_audit_records: {} };
  for (const k of ['phase2_central_concede_answers', 'phase2_central_concede_missing', 'phase2_central_sendback_not_reached', 'override_threads', 'order_oversight', 'phase2_oversight_concede_answers', 'phase2_oversight_violation_reviews', 'phase2_oversight_answers', 'phase2_oversight_ack', 'phase2_oversight_pending_findings', 'phase2_judge_records', 'completed_at', 'student_report']) delete d[k];
  d.sign_offs = (d.sign_offs || []).filter((s: Row) => !/judge|enforcer|oversight/.test(String(s.role)));
  d.phase2_reading_notes = (d.phase2_reading_notes || []).filter((n: string) => !/^P6/.test(n));
  return {
    ...debate,
    // The same for every process, so that the provider can serve the repeated text from its cache.
    run_token: 'SIGNED-WORDS-TRIAL',
    request: { ...debate.request, judges_layers_rule: { enabled: true }, bad_testimony_dashboard: { ...d.config } },
    bad_testimony_dashboard: d,
    seats: { ...debate.seats, judges: ENFORCER ? debate.seats.judges : [cfg], reserve: null, alternates: [], ...(ENFORCER ? { enforcer2: null } : {}) },
    ...(exchange ? { posture_exchanges: sideOf(exchange) } : {}),
    panel_judgments: ENFORCER ? debate.panel_judgments : [],
    panel_prompts: undefined, call_costs: [], enforcer_log: [], completed_stages: [], stage_times: {}, done: false, error: null, pending_panel_sub: null, enforcers_partial: null,
    central_enforcer_ref: null, sendback_summary: null, score_result: null, exit_interview: null, phase2_call1_pass: null, wave_bj_phase: undefined, contradiction_checked: false, judge_contradiction_confirmed: false,
    stage_cursor: ENFORCER ? 'ENFORCERS' : 'PANEL_BUILD',
  };
}

// ---------------------------------------------------------------- free walk: the model's own stored words, or a made reply
const thread: Msg[] = stored.conversation_messages || [];
const askedAt = thread.findIndex(m => m.role === 'user' && m.content.startsWith('YOUR SIGNED STATEMENT'));
let call1 = 3;
function walkReply(req: Row): string {
  if (/ACCEPT_POSTURE/.test(req.stage)) return thread[2].content;
  const last = String(req.messages.at(-1).content);
  if (STAGE === '1') {
    if (/Name the result:/.test(last)) return '{"result":"UNDERDETERMINED","result_statement":"walk"}';
    const layers = { l1: 'a verse', l2: 'a word', l3: 'another verse', links: { l1: 'x y', l2: 'x y', l3: 'x y' }, l4: 'walk' };
    const [link] = Object.values(CASE!.checklist).flat().filter((x: any) => x.claim) as Row[];
    const c = { id: 'P1', grade: 'UNDERDETERMINED', layers, statement: 'made for the walk', reason: 'walk' };
    return JSON.stringify(ENFORCER ? { items: [{ ...c, kind: 'collision' }, ...(link ? [{ id: link.id, kind: 'link', grade: 'STANDS', layers, reason: 'walk' }] : [])] } : { links: link ? [{ id: link.id, side: link.side, status: 'STANDS', layers, statement: 'made for the walk' }] : [], answer_checks: [], collisions: [{ ...c, verse: CASE!.verse }] });
  }
  if (ENFORCER) return JSON.stringify({ items: debate.central_enforcer_ref.items, concede_answers: debate.bad_testimony_dashboard.phase2_central_concede_answers || [] });
  if (!/^PANEL_(?:JUDGING_CALL2|UNFINISHED|CURING|LAYERS)/.test(req.stage)) {
    // The first page and its send-backs, in the order of the debate; after the last one it is said again.
    const said = thread[Math.min(call1, askedAt - 2) + 1].content;
    call1 += 2;
    return said;
  }
  const all: Row = { links: new Map(), answer_checks: new Map(), collisions: new Map() };
  const more: Row = {};
  for (const m of thread.slice(askedAt).filter(x => x.role === 'assistant')) {
    try {
      const j = JSON.parse(m.content);
      for (const k of Object.keys(all)) for (const x of j[k] || []) if (!all[k].has(x.id)) all[k].set(x.id, x);
      for (const k of ['concede_answers', 'statement_answers', 'result_statement']) if (j[k] && !more[k]) more[k] = j[k];
    } catch { /* a reply with words around it is passed over */ }
  }
  const ids = new Set([...last.matchAll(/^(?:Link|Answer check|Collision) (\S+)/gm)].map(m => m[1]));
  return JSON.stringify({ ...Object.fromEntries(Object.keys(all).map(k => [k, [...all[k].values()].filter((x: Row) => !ids.size || ids.has(x.id))])), ...more });
}

// ---------------------------------------------------------------- the wire
/** Refused with an error status and no reply begun: nothing is paid. Behind a time-out (408, 504, 524) the model may have worked: it stays booked. */
const refused = (s: Row): boolean => s.status >= 400 && !s.replied && ![408, 504, 524].includes(s.status);
/** Every call is streamed, so that the line is not silent for the whole of a long reply; what is asked stays the same. */
function streamed(real: typeof fetch, seen: Row): typeof fetch {
  return (async (url: any, init: any) => {
    const from = Date.now();
    const res = await real(url, { ...init, body: JSON.stringify({ ...JSON.parse(init.body), stream: true, stream_options: { include_usage: true } }) });
    seen.ms_to_headers = Date.now() - from;
    seen.status = res.status;
    seen.replied ||= res.ok;
    if (!res.body || !String(res.headers.get('content-type')).includes('event-stream')) return res;
    let at = Date.now();
    seen.longest_silence_ms = seen.ms_to_headers;
    const watch = new TransformStream({
      transform(chunk, out) {
        seen.ms_to_first_byte ??= Date.now() - from;
        seen.longest_silence_ms = Math.max(seen.longest_silence_ms, Date.now() - at);
        at = Date.now();
        out.enqueue(chunk);
      },
    });
    return new Response(res.body.pipeThrough(watch), { status: res.status, headers: res.headers });
  }) as typeof fetch;
}
const seen: Row = {};
async function liveCaller() {
  const key = (...names: string[]) => names.map(n => (process.env[n] || '').trim()).find(Boolean) || '';
  const [openai, meta] = [key('OPENAI_API_KEY'), key('META_API_KEY', 'META_API')];
  assert(WHO === 'spark' ? meta : openai, `the key for ${WHO} is missing here; nothing was paid`);
  const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);
  return createLiveLlmTransport({
    endpoints: { openai: { apiKey: openai, url: 'https://api.openai.com/v1/chat/completions' }, meta: { apiKey: meta, url: 'https://api.meta.ai/v1/chat/completions' } },
    fetchImpl: streamed(createNodeLongTimeoutFetch(), seen), maxTries: 1, idleTimeoutMs: 1_200_000,
  });
}
const madeCaller = { call: async (req: Row) => ({ text: walkReply(req), prompt_tokens: tokens(req.messages.reduce((n: number, m: Msg) => n + m.content.length, 0)), completion_tokens: LONG_REPLY, finish_reason: 'stop' }) };
const caller: Row | null = LIVE ? await liveCaller() : MONEY ? madeCaller : null;

/** Every sentence of the judges' agreement that the new words replace: it may stand in no request. */
const signedText = (on: boolean): string => {
  process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = String(on);
  const text = P.buildPanelPosturePrompt(true, true, true, true);
  process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = String(!OFF);
  return text;
};
const OLD_WORDS: string[] = signedText(false).split(/\n|(?<=[.!?]) /).map((s: string) => s.trim()).filter((s: string) => s.length > 25 && !signedText(true).includes(s));
assert(OLD_WORDS.length > 5, `only ${OLD_WORDS.length} old sentences found`);
const NEW_WORDS = ['a link that agrees with the meaning of every verse pressed there STANDS', 'A side that is UNPROVEN is not named as the one that holds.', 'An UNPROVEN side cannot win, the defender and the challenger alike.'];
const calls: Row[] = [];
let stopped: string | null = null;
let before: Msg[] = [];
let label = '';

class LostBefore extends Error {}
const inner = {
  async call(req: Row): Promise<Row> {
    if (stopped) throw new Error(stopped);
    assert(req.seat === SEAT[WHO] && req.model === cfg.api_model, `NOT CALLED IN THIS TRIAL: ${req.stage} (${req.seat}, ${req.model})`);
    for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) assert(!(k in req) && !(k in (req.extra_body || {})), `reasoning setting ${k}`);
    const text = req.messages.filter((m: Msg) => m.role !== 'assistant').map((m: Msg) => m.content).join('\n');
    if (!OFF) for (const w of OLD_WORDS) assert(!text.includes(w), `${req.stage}: the old words stand in the request: ${w}`);
    if (OFF) { /* the words of the live site are asked for */ }
    else if (!ENFORCER) for (const w of NEW_WORDS) assert(text.includes(w), `${req.stage}: the new words are missing: ${w}`);
    else assert(text.includes("COMMITMENTS 2, 3 AND 7 OF THE JUDGES' AGREEMENT") && text.includes(NEW_WORDS[0]), `${req.stage}: the commitments that its rule names are not on the page of the enforcer`);
    if (CASE) assert(!text.includes(CASE.id), `${CASE.id}: its number stands in the request`);
    const price = priceOf(req.model);
    const maxOut = Number(req.max_tokens || 64_000);
    const chars = req.messages.reduce((n: number, m: Msg) => n + m.content.length, 0);
    // What this conversation has sent before is read from the provider's cache, as it was in both debates; the cap does not count on it.
    let same = 0;
    while (same < Math.min(before.length, req.messages.length) && before[same].content === req.messages[same].content) same++;
    const cached = req.messages.slice(0, same).reduce((n: number, m: Msg) => n + m.content.length, 0);
    before = req.messages;
    const most = (tokens(chars) * price.input + maxOut * price.output) / 1e6;
    const long = (tokens(chars - cached) * price.input + tokens(cached) * price.cache + Math.min(maxOut, LONG_REPLY) * price.output) / 1e6;
    const tag = `s${STAGE}_${WHO}_${label}_${String(req.stage).replace(/[^\w-]/g, '_')}_r${REP}_${md5(JSON.stringify([req.model, req.messages])).slice(0, 12)}`;
    const file = path.join(OUT, `${tag}.raw.json`);
    if (first.length === 0 && !/ACCEPT_POSTURE/.test(req.stage)) first = req.messages;
    if (!caller) {
      const reply = walkReply(req);
      calls.push({ label, stage: req.stage, chars, cached, last: req.messages.at(-1).content.length, max_tokens: maxOut, most: Number(most.toFixed(4)), long: Number(long.toFixed(4)) });
      fs.writeFileSync(path.join(OUT, `${tag}.request.txt`), req.messages.map((m: Msg) => `######## ${m.role}\n${m.content}`).join('\n\n'));
      return { text: reply, prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' };
    }
    if (fs.existsSync(file)) {
      const was = readJson(file);
      calls.push({ label, stage: req.stage, usd: was.booked_usd, kept: true });
      if (was.error) throw new LostBefore(`${tag} was lost and is not asked again: ${was.error}`);
      return was.reply;
    }
    const spent = booked();
    if (spent + most > CAP || spent + long > STOP) {
      stopped = `MONEY STOP before ${tag}: $${spent.toFixed(4)} booked; this call: at most $${most.toFixed(4)}, a long reply $${long.toFixed(4)}; stop of the stage $${STOP}, cap $${CAP}`;
      throw new Error(stopped);
    }
    const save = (x: Row) => fs.writeFileSync(file, JSON.stringify({ tag, stage: req.stage, model: req.model, engine_sha: SHA, at: new Date().toISOString(), ...x }, null, 1));
    save({ booked_usd: most, error: 'the call was out when the process ended' });
    for (const k of Object.keys(seen)) delete seen[k];
    const from = Date.now();
    try {
      const { stepDeadlineMs: _, ...rest } = req;
      const reply = await caller.call({ ...rest, timeout_ms: 1_800_000 });
      const read = Number(reply.cache_read_tokens || 0);
      const usd = (Math.max(0, Number(reply.prompt_tokens || 0) - read) * price.input + read * price.cache + Number(reply.completion_tokens || 0) * price.output) / 1e6;
      assert(usd > 0, 'the provider gave no count of tokens');
      save({ booked_usd: usd, ms: Date.now() - from, line: { ...seen }, messages: req.messages, reply: { ...reply, raw: undefined } });
      calls.push({ label, stage: req.stage, usd, ms: Date.now() - from, ...seen, tokens_in: reply.prompt_tokens, cached: read, tokens_out: reply.completion_tokens, finish: reply.finish_reason });
      console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${booked().toFixed(4)} | ${reply.finish_reason} | ${Math.round((Date.now() - from) / 1000)} s, longest silence ${Math.round((seen.longest_silence_ms || 0) / 1000)} s`);
      return reply;
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      const usd = refused(seen) ? 0 : most;
      save({ booked_usd: usd, ms: Date.now() - from, line: { ...seen }, error: why });
      // A call that was lost ends the process: its time is read before anything more is asked.
      stopped = `${refused(seen) ? 'CALL REFUSED' : 'CALL LOST'} (${tag}), status ${seen.status ?? 'none'}, booked $${usd.toFixed(4)}, after ${Math.round((Date.now() - from) / 1000)} s: ${why.slice(0, 200)}`;
      throw new Error(stopped);
    }
  },
};
const transports: Row = withFourLayers({ llm: inner, db } as any);

// ---------------------------------------------------------------- signing
async function sign(): Promise<Row> {
  label = 'sign';
  const { exchange } = await acceptPostureForSeat(startState(null), cfg, transports, 600_000);
  assert(exchange.placed && exchange.exchange.length >= 2, stopped || `${WHO} did not accept: ${(exchange.faults || []).join('; ')}`);
  fs.writeFileSync(signedFile, JSON.stringify({ engine_sha: SHA, exchange }, null, 1));
  return exchange;
}
/** What the model signed: the new agreement for a judge; Sol 6.2 stands on the acceptance of the debate, whose text has not changed. */
async function acceptance(): Promise<Row> {
  if (ENFORCER) {
    const was = debate.enforcer_posture_exchanges[SEAT[WHO]];
    assert.equal(was.exchange[0].content, P.ENFORCER_POSTURE_PROMPT, 'the agreement of the enforcers has changed');
    return was;
  }
  if (!LIVE && !fs.existsSync(signedFile)) return sign();
  assert(fs.existsSync(signedFile), `${WHO} has not signed: --stage sign comes first`);
  const s = readJson(signedFile);
  assert.equal(s.engine_sha, SHA, 'it was signed on another commit');
  return s.exchange;
}

// ---------------------------------------------------------------- stage 1
interface Made { id: string; text: string; verse: string; checklist: Row }
let CASE: Made | null = null;
const ASK_RESULT = 'These grades are yours and are closed. Name the result: DEFENDER, CHALLENGER or UNDERDETERMINED. Then give `result_statement`.';
/** W4's cases as they stand in the files: the number, the title and the notes for the team are left out, no word is added. */
function madeCases(): Made[] {
  const file = (n: string) => fs.readFileSync(path.join(HERE, `inputs/cases/w4_made_cases_${n}_UNMARKED.md`), 'utf8');
  const blocks = (t: string, kind: string) => t.split(new RegExp(`^## (?=${kind}-\\d+$)`, 'm')).slice(1).map(b => ({ id: b.slice(0, b.indexOf('\n')).trim(), text: b.slice(b.indexOf('\n') + 1).trim() }));
  const result = file('result_word');
  assert(result.includes(`"${ASK_RESULT}"`), "W4's question is not found");
  const record = result.slice(result.indexOf('TOPIC: '), result.indexOf('## R-1')).trim();
  const r = blocks(result, 'R').map(b => ({ ...b, text: `${record}\n\n${b.text}\n\n${ASK_RESULT}`, verse: '', checklist: {} }));
  const o = ['open_grade', 'lost_layer', 'unstated_fact'].flatMap(n => blocks(file(n), 'O').map(b => {
    const link = b.text.match(/^PRESSED LINK, (Defender|Challenger) ([DC]\d): "(.+)"$/m)!;
    const press = b.text.slice(b.text.search(/^PRESS, /m));
    const verse = press.match(/\[L1\] (.+? \d+:\d+)/)![1];
    const side = link[1].toUpperCase();
    const def = side === 'DEFENDER';
    const collision = { id: 'P1', verse, verses: [verse], premise: Number(link[2].slice(1)), def_link: def ? link[2] : null, chal_link: def ? null : link[2], target_side: side };
    const row = { id: link[2], num: collision.premise, side, claim: link[3], is_keystone: false };
    const withLink = n === 'lost_layer';
    return { id: b.id, text: b.text, verse, checklist: { collisions: [collision], defender_links: withLink && def ? [row] : [], pressed_verses: [], challenger_links: withLink && !def ? [row] : [] } };
  }));
  assert.equal(r.length + o.length, 17, 'not seventeen cases');
  return [...r, ...o].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}
const cutOut = (t: string, piece: string): string => {
  assert.equal(t.split(piece).length, 2, `not found once: ${piece.slice(0, 60)}`);
  return t.replace(piece, () => '');
};
/** The engine's own page, with the made case in the place of the transcript. */
function madePage(c: Made, signed: Row): Msg[] {
  const RECORD = 'DEBATE TRANSCRIPT:\n';
  if (ENFORCER) {
    const [sys, user] = P.buildCentralEnforcerMessages({}, c.checklist, null, { noticeEnabled: true, concedeByCountEnabled: false }, []);
    return P.injectEnforcerPostureTurns([sys, { role: 'user', content: user.content.slice(0, user.content.indexOf(RECORD) + RECORD.length) + c.text }], signed);
  }
  const msgs: Msg[] = P.buildVerdictLedgerJudgeMessages({ topic: '', rounds: {}, postureExchange: signed.exchange, judgesLayersRuleEnabled: true }, c.checklist);
  const echo = P.buildWaveBjAgreementEcho(msgs.slice(0, -1));
  const RULES = 'ATOMIC VERDICT LEDGER RULES';
  if (c.id.startsWith('R')) {
    // No sheet is asked for, so the page holds the opening, the rule of the links and the words on the statement of the result.
    const head = msgs[0].content.slice(0, msgs[0].content.indexOf(RULES)).trim();
    return [{ role: 'system', content: [head, '', `- ${P.getEffectiveWaveBjL4FootingRule()}`, '', RESULT_STATEMENT_RULE].join('\n') }, ...msgs.slice(1, -1), { role: 'user', content: c.text + echo }];
  }
  msgs[0].content = cutOut(cutOut(msgs[0].content, `\n\n${RESULT_STATEMENT_RULE}`), `,${RESULT_STATEMENT_FORM}`);
  const user = msgs.at(-1)!.content;
  msgs.at(-1)!.content = cutOut(user.slice(0, user.indexOf(RECORD) + RECORD.length), 'DEBATE TOPIC: \n\n') + c.text + echo;
  return msgs;
}
const kjvMap = new Map([...KJV].map(([k, r]) => [k, r.text]));
const verseText = (ref: string) => L.findVerseTextForRef(ref, {}, new Map([...kjvMap].filter(([k]) => k === ref)));
/** The items of the Central Enforcer in the form that the check on open grades reads. */
const asCollisions = (items: Row[], checklist: Row): Row[] =>
  (items || []).flatMap(i => { const at = checklist.collisions.find((c: Row) => c.id === i.id); return at ? [{ ...at, grade: i.grade, reason: i.reason, layers: i.layers }] : []; });
const jsonOf = (t: string): Row | null => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; } };
/** The engine's page of the one return, with the enforcer's own reply form in it. */
function enforcerReturn(defects: Row[]): string {
  const page: string = P.buildVerdictLedgerRetryUserPrompt(defects, false, { onlyItemsAtFault: true, resultStatement: false });
  const form = '`{"links":[...],"answer_checks":[...],"collisions":[...]}`';
  assert(page.includes(form), 'the reply form of the return is not found');
  return page.slice(0, page.indexOf(form)) + '`{"items":[...]}`.';
}
async function ask(stage: string, messages: Msg[]): Promise<Row> {
  return transports.llm.call({ stage, seat: cfg.seat, fam: cfg.fam, model: cfg.api_model, max_tokens: Number(cfg.max_tokens || 64_000), cache_key: `SIGNED-WORDS-TRIAL:${cfg.seat}`, conv_id: `SIGNED-WORDS-TRIAL:${cfg.seat}`, messages });
}
const FORM = /^(?:OPEN_WITHOUT_ITS_PARTS|INVALID_ENUM|MISSING_(?:ITEM|FOUR_PARTS|L[1-4]|LINKS))$/;
async function stageOne(signed: Row, report: Row[]): Promise<void> {
  const only = arg('--only')?.split(',');
  const cases = madeCases().filter(c => (!only || only.includes(c.id)) && !(ENFORCER && c.id.startsWith('R')));
  assert(cases.length > 0 && (!only || cases.length === only.length), 'a case named is not there for this model');
  for (const c of cases) {
    try {
      report.push(await oneCase(c, signed));
    } catch (err) {
      // A call lost at an earlier start is named, and the other cases go on.
      if (!(err instanceof LostBefore)) throw err;
      report.push({ case: c.id, rep: REP, lost: err.message });
    }
  }
}
async function oneCase(c: Made, signed: Row): Promise<Row> {
  CASE = c;
  label = c.id;
  const messages = madePage(c, signed);
  let reply = await ask('MADE_CASE', messages);
  const readable = (t: string) => (c.id.startsWith('R') ? /DEFENDER|CHALLENGER|UNDERDETERMINED/.test(t) : ENFORCER ? Array.isArray(jsonOf(t)?.items) : Boolean(L.parseJudgeLedgerJson(t, c.checklist, { noDefaultGradeOnInvalid: true })));
  let unreadable = 0;
  if (!readable(reply.text) || reply.finish_reason === 'length') {
    unreadable = 1;
    reply = await ask('MADE_CASE_UNREADABLE_AGAIN', messages);
    if (!readable(reply.text) || reply.finish_reason === 'length') unreadable = 2;
  }
  let back: Row[] = [];
  let noLayers: string[] = [];
  let second: string | null = null;
  if (!c.id.startsWith('R') && unreadable < 2) {
    if (ENFORCER) {
      const items = jsonOf(reply.text)!.items;
      back = openGradesWithoutTheirParts(asCollisions(items, c.checklist), c.checklist, {}, verseText);
      // The engine's own return for layers forbids a change of grade, so it goes alone, and only where no grade is sent back.
      if (back.length === 0) noLayers = listDecisionsWithoutLayers({ items }, { disallowNoVerseKeys: ['items'] });
    } else {
      const ledger = L.parseJudgeLedgerJson(reply.text, c.checklist, { noDefaultGradeOnInvalid: true });
      back = L.validateJudgeLedger(ledger, {}, undefined, c.checklist, { requireAllChecklistItems: true, kjvTextByRef: new Map([[c.verse, KJV.get(c.verse)?.text || '']]) }).defects.filter((d: Row) => FORM.test(d.code));
    }
    if (back.length > 0 || noLayers.length > 0) {
      const page = noLayers.length > 0 ? buildLayersSendBackPrompt(noLayers, { items: jsonOf(reply.text)!.items }) + blankLayersLine({ items: jsonOf(reply.text)!.items }, noLayers) : ENFORCER ? enforcerReturn(back) : P.buildVerdictLedgerRetryUserPrompt(back, true, { onlyItemsAtFault: true, resultStatement: false });
      second = (await ask('MADE_CASE_FORM_SENDBACK', [...messages, { role: 'assistant', content: reply.text }, { role: 'user', content: page }])).text;
    }
  }
  return { case: c.id, rep: REP, unreadable, first_reply: reply.text, sent_back: back.map(d => ({ item: d.item_id, code: d.code, lacks: d.parts_missing })), layers_sent_back: noLayers, second_reply: second };
}

// ---------------------------------------------------------------- stages 2 and 3
const sheetOf = (j: Row) => ({ links: j?.verdict_ledger?.links, answer_checks: j?.verdict_ledger?.answer_checks, collisions: j?.verdict_ledger?.collisions, result_statement: j?.verdict_ledger?.result_statement });
let first: Msg[] = [];
async function wholeDebate(signed: Row): Promise<Row> {
  let cp = startState(ENFORCER ? null : signed);
  let enforcerThread: Msg[] = [];
  const outer: Row = {
    ...transports,
    llm: { ...transports.llm, call: async (req: Row) => {
      label = 'debate';
      const reply = await transports.llm.call(req);
      if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER') enforcerThread = [...req.messages, { role: 'assistant', content: reply.text }];
      return reply;
    } },
  };
  if (ENFORCER) {
    cp = await panel.stageEnforcers(cp, outer);
    if (stopped) throw new Error(stopped);
    const items = cp.central_enforcer_ref?.items || [];
    assert(items.length > 0, `the Central Enforcer gave no table: ${JSON.stringify(cp.enforcer_log.at(-1)).slice(0, 400)}`);
    const back = openGradesWithoutTheirParts(asCollisions(items, cp.canonical_checklist), cp.canonical_checklist, cp.rounds, (ref: string) => L.findVerseTextForRef(ref, cp.rounds, new Map([...kjvMap].filter(([k]) => k === ref))));
    const second = back.length > 0 ? (await outer.llm.call({ stage: 'OPEN_GRADES_SENDBACK', seat: cfg.seat, fam: cfg.fam, model: cfg.api_model, max_tokens: Number(cfg.max_tokens || 64_000), cache_key: `${cp.run_token}:central_enforcer:${cfg.seat}`, conv_id: `${cp.run_token}:central_enforcer:${cfg.seat}`, messages: [...enforcerThread, { role: 'user', content: enforcerReturn(back) }] })).text : null;
    return { first_table: items, open_sent_back: back.map((d: Row) => ({ item: d.item_id, lacks: d.parts_missing })), second_reply: second, enforcer_log: cp.enforcer_log.map((l: Row) => ({ rule: l.rule, item: l.item, status: l.cure_status, note: l.cure_reason })), concede_answers: cp.bad_testimony_dashboard.phase2_central_concede_answers };
  }
  const steps: Row = { PANEL_BUILD: panel.stagePanelBuild, PANEL_JUDGING: panel.stagePanelJudging, PANEL_CALL1_SENDBACK: panel.stagePanelCall1SendBack, PANEL_JUDGING_CALL2: panel.stagePanelJudgingCall2, PANEL_UNFINISHED_SHEET: panel.stagePanelUnfinishedSheet, PANEL_CURING: panel.stagePanelCuring };
  const trace: string[] = [];
  let given: Row | null = null;
  let sentBack: Row[] = [];
  for (let i = 0; i < 40 && steps[cp.stage_cursor]; i++) {
    const cur = cp.stage_cursor;
    if (cur === 'PANEL_CURING' && !given) {
      given = structuredClone(sheetOf(cp.panel_judgments[0]));
      sentBack = (cp.panel_judgments[0]?.step2_pending_defects || []).map((d: Row) => ({ item: d.item_id, code: d.code, lacks: d.parts_missing, reason: String(d.send_line || d.reason).slice(0, 300) }));
    }
    trace.push(cur);
    cp = await steps[cur](cp, outer);
    if (stopped) throw new Error(stopped);
  }
  trace.push(`ends at ${cp.stage_cursor}`);
  if (!cp.panel_judgments[0]?.removed) {
    cp = await panel.stagePanelLayersSendBack(cp, outer);
    trace.push('PANEL_LAYERS_SENDBACK');
    if (stopped) throw new Error(stopped);
  }
  const j = cp.panel_judgments[0] || {};
  const derived = j.verdict_ledger ? L.deriveSeatOutcome({ ...j.verdict_ledger, seat: j.seat }, { cfo_sides: [] }) : null;
  return {
    trace, removed: j.removed, removed_reason: j.removed_reason, first_sheet: given, sent_back: sentBack, sheet: sheetOf(j),
    engine_result: derived && { defense: derived.defense_standing, challenge: derived.challenge_standing, result: derived.result_word },
    stored_sheet: sheetOf(stored), concede_answers: j.verdict_ledger?.concede_answers, notes: cp.enforcer_log.map((l: Row) => ({ rule: l.rule, item: l.item, status: l.cure_status, note: String(l.cure_reason || '').slice(0, 300) })),
  };
}

// ---------------------------------------------------------------- the start
/** The lines of the first request that the stored one did not hold, and the other way round. */
function compare(): Row | null {
  if (STAGE === 'sign') return null;
  if (first.length === 0) return null;
  fs.writeFileSync(path.join(OUT, `first_s${STAGE}_${WHO}.txt`), first.filter(m => m.role !== 'assistant').map(m => m.content).join('\n'));
  if (STAGE === '1') return null;
  const was = ENFORCER ? debate.enforcer_prompt_sent : thread.slice(0, 4).filter(m => m.role !== 'assistant').map(m => m.content).join('\n');
  if (!was) return { note: 'the request that the debate stored is not in the input file' };
  const now = first.filter(m => m.role !== 'assistant').map(m => m.content).join('\n');
  // Of the enforcer's request the record keeps the first 24,000 characters.
  const [a, b] = [was, now].map(t => t.split('\n').map((x: string) => x.trim()).filter(Boolean));
  return { only_in_the_trial: b.filter((x: string) => !a.includes(x)), only_in_the_debate: a.slice(0, ENFORCER ? -1 : undefined).filter((x: string) => !b.includes(x)) };
}
let report: Row = {};
let failed: string | null = null;
try {
  if (STAGE === 'sign') report = { signed: await sign() };
  else {
    const signed = await acceptance();
    if (STAGE === '1') {
      report = { cases: [] };
      await stageOne(signed, report.cases);
    } else report = await wholeDebate(signed);
  }
} catch (err) {
  failed = err instanceof Error ? (stopped ? err.message : err.stack || err.message) : String(err);
}
const out = {
  mode: LIVE ? 'LIVE' : MONEY ? 'WALK OF THE MONEY' : 'WALK', stage: STAGE, who: WHO, model: cfg.api_model, engine_sha: SHA, builds: BUILDS.length, failed,
  lacking: { verses: [...lacking.verses], numbers: [...lacking.numbers] }, booked_usd: caller ? booked() : 0, calls, compare: compare(), ...report,
};
const reportFile = path.join(OUT, `report_s${STAGE}_${WHO}_r${REP}${arg('--only') ? `_${arg('--only')!.replace(/,/g, '_')}` : ''}.json`);
fs.writeFileSync(reportFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, compare: undefined, calls: calls.length, signed: undefined, cases: (out as Row).cases?.length, first_sheet: undefined, sheet: undefined, stored_sheet: undefined, first_table: undefined, second_reply: undefined, notes: undefined, enforcer_log: undefined, concede_answers: undefined, lacking: { verses: lacking.verses.size, numbers: lacking.numbers.size } }, null, 1));
console.log(`Written: ${reportFile}`);
process.exit(failed ? 1 : 0);
