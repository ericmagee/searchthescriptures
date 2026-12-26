#!/usr/bin/env node
/**
 * SECOND PAID STAGE OF THE JUDGES' NEW SIGNED WORDS: COMMITMENT 13, DRAFT 3 (operator's yes 06:46 CST 12-26, order Wall 19702 A, pass mark Wall 19540 B).
 * The script of the first stage (../two_small_tests/run_test1_commitment7.ts) with the new text, its stop, and the live return for a missing sentence.
 *   --wt <dir> --expected-sha <sha>   the engine under test
 *   --who spark|sol|terra|sol62       one model in one process
 *   --stage sign                      a judge signs the new agreement; its reply stands in every later request (Sol 6.2 signs nothing new)
 *   --stage 1 [--only W-3]            the twelve made cases W-1 to W-12, one run each
 *   --off                             with --walk: the same requests with the words of the live site
 *   --money [--made blank|cut|lost]   with --walk: the made replies go the way of paid ones
 *   --walk                            free: each request is built, checked, priced and answered with a made reply
 *   --live                            paid: only after W4 and W1 have said YES to the walk
 * The script of the last trial (../signed_words_trial), without its whole debates. Each raw reply is saved before it is
 * read and is never paid twice. A call is tried once; a lost call is not asked again. No grade is marked here and no key is read.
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
const TRIAL = path.join(HERE, '../signed_words_trial');
const LIVE = argv.includes('--live');
assert(LIVE !== argv.includes('--walk'), 'one of --walk and --live');
const WHO = arg('--who') || '';
const STAGE = arg('--stage') || '';
const REP = Number(arg('--rep') || 1);
const SEAT: Row = { spark: 'spark', sol: 'sol', terra: 'chatgpt', sol62: 'sol62' };
assert(SEAT[WHO] && ['sign', '1'].includes(STAGE) && REP === 1, '--who spark|sol|terra|sol62 --stage sign|1');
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
/** --made blank|cut|lost, with --money: the made reply is empty, is cut off at its length, or never comes. */
const MADE = arg('--made');
assert(!MADE || (MONEY && ['blank', 'cut', 'lost'].includes(MADE)), '--made blank|cut|lost belongs to --money');
process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = String(!OFF);
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const P = await load('prompts/panel_prompts.ts');
const L = await load('core/verdict_ledger.ts');
const { RESULT_STATEMENT_RULE, RESULT_STATEMENT_FORM } = await load('core/decision_statements.ts');
const { openGradesWithoutTheirParts } = await load('core/open_grade_parts.ts');
const { COMMITMENT_13 } = await load('core/signed_words.ts');
const { LINK_WORDS_RULE, enforcerItemsWithoutLinkWords, collisionsWithoutLinkWords, askLinkWords } = await load('core/link_words.ts');
const { listDecisionsWithoutLayers, buildLayersSendBackPrompt, blankLayersLine } = await load('core/readers_layers_rule.ts');
const { acceptPostureForSeat } = await load('orchestrator/stages_intake.ts');
const panel = await load('orchestrator/stages_panel.ts');
const { createLiveLlmTransport, expandSheetCompanionRefs } = await load('orchestrator/transports.ts');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');

const md5 = (s: string) => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const gz = (f: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const OUT = path.resolve(path.join(HERE, LIVE ? 'raw' : MONEY ? `walk_money${MADE ? `_${MADE}` : ''}` : OFF ? 'walk_off' : 'walk', 'stage2'));
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- money
/** Dollars for a million tokens, from the table model_prices. */
const PRICES: Array<[RegExp, { input: number; cache: number; output: number }]> = [
  [/gpt-6\.1-terra$/, { input: 1, cache: 0.05, output: 5 }],
  [/muse-spark-1\.3$/, { input: 1.25, cache: 0.15, output: 4.25 }],
  [/gpt-6\.[12]-sol$/, { input: 2, cache: 0.1, output: 10 }],
];
const priceOf = (model: string) => PRICES.find(([m]) => m.test(model))?.[1] ?? assert.fail(`no price for ${model}: it is not called`);
/** The operator's stop for this test, reckoned at the largest reply that a call may give, so that it is never passed. */
const CAP = 2.5;
const LONG_REPLY = 8_000;
/** Measured on the two debates: 2.31 characters for a token in the first request of a judge. */
const tokens = (chars: number) => Math.ceil(chars / 2.25);
/** The folders below are read too: a lost call that is asked again on W1's word is moved to lost/, and its money stays booked. */
const bookedIn = (dir: string): number => (fs.readdirSync(dir, { recursive: true }) as string[]).filter(f => f.endsWith('.raw.json')).reduce((n, f) => n + readJson(path.join(dir, f)).booked_usd, 0);
const booked = (): number => bookedIn(OUT);

// ---------------------------------------------------------------- rows
const KJV = new Map<string, Row>();
for (const [book, chapter, verse, text] of gz(path.join(HERE, '../whole_sheet_test/inputs/kjv_verses.json.gz'))) KJV.set(`${book} ${chapter}:${verse}`, { book, chapter, verse, text });
assert(KJV.size > 31_000, 'the KJV file is not whole');
const wordsFile = path.join(TRIAL, 'inputs/words.json.gz');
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
const debate = gz(path.join(TRIAL, 'inputs/1224_2220.json.gz'));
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
    run_token: 'COMMITMENT-13-TEST',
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
function walkReply(req: Row): string {
  if (/ACCEPT_POSTURE/.test(req.stage)) return thread[2].content;
  const layers = { l1: 'a verse', l2: 'a word', l3: 'another verse', links: { l1: 'x y', l2: 'x y', l3: 'x y' }, l4: 'walk' };
  const [link] = Object.values(CASE!.checklist).flat().filter((x: any) => x.claim) as Row[];
  // The first reply leaves out the words of the link, so that the walk shows the return.
  const second = req.messages.length > 0 && /SENDBACK/.test(req.stage);
  const c = { id: 'P1', grade: 'STANDS', layers, ...(ENFORCER || /SENTENCE/.test(req.stage) ? { statement: 'made for the walk', reason: 'made for the walk' } : {}), ...(second ? { link_words: CASE!.claim } : {}) };
  return JSON.stringify(ENFORCER ? { items: [{ ...c, kind: 'collision' }, ...(link ? [{ id: link.id, kind: 'link', grade: 'STANDS', layers, reason: 'walk' }] : [])] } : { links: link ? [{ id: link.id, side: link.side, status: 'STANDS', layers, statement: 'made for the walk' }] : [], answer_checks: [], collisions: [{ ...c, verse: CASE!.verse }] });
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
const madeCaller = {
  call: async (req: Row) => {
    if (MADE === 'lost' && !/ACCEPT_POSTURE/.test(req.stage)) throw new Error('made for the walk: the line was lost');
    const made = MADE && !/ACCEPT_POSTURE/.test(req.stage) ? MADE : '';
    return { text: made === 'blank' ? '' : made === 'cut' ? walkReply(req).slice(0, 90) : walkReply(req), prompt_tokens: tokens(req.messages.reduce((n: number, m: Msg) => n + m.content.length, 0)), completion_tokens: LONG_REPLY, finish_reason: made === 'cut' ? 'length' : 'stop' };
  },
};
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
/** Commitment 7 as marked: Wall 19540 A with sentence 4 of 19542 B. */
const C7_AT = 'Whether a link cannot agree is settled by two questions';
const C7_END = 'I ask both questions under each.';
const commitment7 = (text: string): string => { const i = text.indexOf(C7_AT); return i < 0 ? '' : text.slice(i, text.indexOf(C7_END, i) + C7_END.length); };
/** The two texts of the file with the yes (md5 c452548cd323a736fa2a90f89a39ec6f): the sentence of today, and the one in its place. */
assert.deepEqual(COMMITMENT_13.map(md5), ['32faa9bfe50dd409a7e871c744eab7f6', '0fe53f09b02cc2e62f4284eead8d3699'], 'Commitment 13 is not the text of the yes');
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
    if (!OFF) assert.equal(md5(commitment7(text)), '864d9659c05f7ec9e489910de241de34', `${req.stage}: Commitment 7 does not stand on the page as it was marked`);
    if (!OFF) assert(!/textual[ -]exclusion/i.test(text), `${req.stage}: "textual exclusion" stands in the request`);
    if (!OFF && !ENFORCER) assert.equal(text.split(COMMITMENT_13[1]).length, 2, `${req.stage}: Commitment 13 does not stand once on the page`);
    if (!OFF && CASE) assert(text.includes('UNFOOTED_L4 & COLLISION BOUNDARY'), `${req.stage}: the new heading is missing`);
    if (!OFF && CASE) assert(text.includes(LINK_WORDS_RULE), `${req.stage}: the words of the link are not asked for`);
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
    if (spent + most > CAP) {
      stopped = `MONEY STOP before ${tag}: $${spent.toFixed(4)} booked; this call: at most $${most.toFixed(4)}, a long reply $${long.toFixed(4)}; the operator's stop $${CAP}`;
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
interface Made { id: string; text: string; verse: string; claim: string; checklist: Row; words: Row }
let CASE: Made | null = null;
/** W4's cases as they stand in the file: the number and the notes for the team are left out, no word is added. */
function madeCases(): Made[] {
  const file = fs.readFileSync(path.join(HERE, '../two_small_tests/inputs/w4_made_cases_W1_to_W12_whole_rows_UNMARKED.md'), 'utf8');
  assert.equal(md5(file), '02cf55eeb7ead0e98ad117651f3d057a', 'the file of the cases has changed');
  const made = file.split(/^## (?=W-\d+$)/m).slice(1).map(b => ({ id: b.slice(0, b.indexOf('\n')).trim(), text: b.slice(b.indexOf('\n') + 1).trim() })).map(b => {
    const link = b.text.match(/^PRESSED LINK, (Defender|Challenger) ([DC]\d): "(.+)"$/m)!;
    const verse = b.text.slice(b.text.search(/^PRESS, /m)).match(/\[L1\] (.+? \d+:\d+)/)![1];
    const def = link[1] === 'Defender';
    const side = link[1].toUpperCase();
    const collision = { id: 'P1', verse, verses: [verse], premise: Number(link[2].slice(1)), def_link: def ? link[2] : null, chal_link: def ? null : link[2], target_side: side };
    const row = { id: link[2], num: collision.premise, side, claim: link[3], is_keystone: false };
    const lists = (rows: Row[]) => ({ collisions: [collision], defender_links: def ? rows : [], pressed_verses: [], challenger_links: def ? [] : rows });
    // The link's own grade is asked for in W-7 to W-10 alone; its words are compared in every case.
    return { ...b, verse, claim: link[3], checklist: lists(/^THE LINK'S BLOCKS IN THE RECORD/m.test(b.text) ? [row] : []), words: lists([row]) };
  });
  assert.deepEqual(made.map(c => c.id), Array.from({ length: 12 }, (_, i) => `W-${i + 1}`), 'not the twelve cases');
  assert.deepEqual(made.filter(c => c.checklist.defender_links.length + c.checklist.challenger_links.length > 0).map(c => c.id), ['W-7', 'W-8', 'W-9', 'W-10']);
  return made;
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
  return transports.llm.call({ stage, seat: cfg.seat, fam: cfg.fam, model: cfg.api_model, max_tokens: Number(cfg.max_tokens || 64_000), cache_key: `COMMITMENT-13-TEST:${cfg.seat}`, conv_id: `COMMITMENT-13-TEST:${cfg.seat}`, messages });
}
const FORM = /^(?:OPEN_WITHOUT_ITS_PARTS|LINK_WORDS_MISSING|INVALID_ENUM|MISSING_(?:ITEM|FOUR_PARTS|L[1-4]|LINKS))$/;
async function stageOne(signed: Row, report: Row[]): Promise<void> {
  const only = arg('--only')?.split(',');
  const cases = madeCases().filter(c => (!only || only.includes(c.id)));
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
  const readable = (t: string) => (ENFORCER ? Array.isArray(jsonOf(t)?.items) : Boolean(L.parseJudgeLedgerJson(t, c.checklist, { noDefaultGradeOnInvalid: true })));
  let unreadable = 0;
  if (!readable(reply.text) || reply.finish_reason === 'length') {
    unreadable = 1;
    reply = await ask('MADE_CASE_UNREADABLE_AGAIN', messages);
    if (!readable(reply.text) || reply.finish_reason === 'length') unreadable = 2;
  }
  let back: Row[] = [];
  let noLayers: string[] = [];
  let second: string | null = null;
  let backPage = '';
  let noWords: Row[] = [];
  let noSentence: Row[] = [];
  let third: string | null = null;
  if (unreadable < 2) {
    if (ENFORCER) {
      const items = jsonOf(reply.text)!.items;
      back = openGradesWithoutTheirParts(asCollisions(items, c.checklist), c.checklist, {}, verseText);
      // The engine's own return for layers forbids a change of grade, so it goes alone, and only where no grade is sent back.
      if (back.length === 0) noLayers = listDecisionsWithoutLayers({ items }, { disallowNoVerseKeys: ['items'] });
      noWords = enforcerItemsWithoutLinkWords(items, c.words, {});
    } else {
      const ledger = L.parseJudgeLedgerJson(reply.text, c.checklist, { noDefaultGradeOnInvalid: true });
      back = L.validateJudgeLedger(ledger, {}, undefined, c.checklist, { requireAllChecklistItems: true, kjvTextByRef: new Map([[c.verse, KJV.get(c.verse)?.text || '']]) }).defects.filter((d: Row) => FORM.test(d.code) && d.code !== 'LINK_WORDS_MISSING');
      back.push(...collisionsWithoutLinkWords(ledger.collisions || [], c.words, {}));
    }
    if (back.length > 0 || noLayers.length > 0 || noWords.length > 0) {
      const items = ENFORCER ? { items: jsonOf(reply.text)!.items } : {};
      const page = !ENFORCER
        ? P.buildVerdictLedgerRetryUserPrompt(back, true, { onlyItemsAtFault: true, resultStatement: false })
        : [
          ...(back.length > 0 ? [enforcerReturn(back)] : []),
          ...(noLayers.length > 0 ? [buildLayersSendBackPrompt(noLayers, items) + blankLayersLine(items, noLayers)] : []),
          ...(noWords.length > 0 ? [askLinkWords(noWords.map(x => x.line), 'items', 'id', noWords[0].id)] : []),
        ].join('\n\n');
      backPage = page;
      second = (await ask('MADE_CASE_FORM_SENDBACK', [...messages, { role: 'assistant', content: reply.text }, { role: 'user', content: page }])).text;
    }
    // A judge's decision without its sentence or its layers goes back once, by the engine's own check and page, after the return above.
    if (!ENFORCER) {
      const sheet = L.parseJudgeLedgerJson(reply.text, c.checklist, { noDefaultGradeOnInvalid: true });
      const again = second ? L.parseJudgeLedgerJson(second, c.checklist, { noDefaultGradeOnInvalid: true }) : null;
      for (const k of ['links', 'collisions']) sheet[k] = (sheet[k] || []).map((x: Row) => (again?.[k] || []).find((y: Row) => y.id === x.id) ?? x);
      noSentence = L.findJudgeDecisionsMissingLayers(sheet, { consequenceEnabled: true });
      if (noSentence.length > 0) {
        const page = P.buildJudgeLayersSendBackPrompt(noSentence, true, '', { consequenceEnabled: true });
        const thread = [...messages, { role: 'assistant', content: reply.text }, ...(second ? [{ role: 'user', content: backPage }, { role: 'assistant', content: second }] : [])];
        third = (await ask('MADE_CASE_SENTENCE_SENDBACK', [...thread, { role: 'user', content: page }])).text;
      }
    }
  }
  return { case: c.id, rep: REP, unreadable, first_reply: reply.text, sent_back: back.map(d => ({ item: d.item_id, code: d.code, lacks: d.parts_missing })), layers_sent_back: noLayers, words_sent_back: noWords, second_reply: second, sentence_sent_back: noSentence.map(m => ({ item: m.id, codes: m.codes })), third_reply: third };
}

let first: Msg[] = [];
// ---------------------------------------------------------------- the start
function keepFirst(): void {
  if (STAGE === '1' && first.length > 0) fs.writeFileSync(path.join(OUT, `first_${WHO}.txt`), first.map(m => `######## ${m.role}\n${m.content}`).join('\n\n'));
}
let report: Row = {};
let failed: string | null = null;
try {
  if (STAGE === 'sign') report = { signed: await sign() };
  else {
    const signed = await acceptance();
    report = { cases: [] };
    await stageOne(signed, report.cases);
  }
} catch (err) {
  failed = err instanceof Error ? (stopped ? err.message : err.stack || err.message) : String(err);
}
keepFirst();
const out = {
  mode: LIVE ? 'LIVE' : MONEY ? 'WALK OF THE MONEY' : 'WALK', test: 'COMMITMENT 13, STAGE 2', stage: STAGE, who: WHO, model: cfg.api_model, engine_sha: SHA, builds: BUILDS.length, failed,
  lacking: { verses: [...lacking.verses], numbers: [...lacking.numbers] }, booked_usd: caller ? booked() : 0, calls, ...report,
};
const reportFile = path.join(OUT, `report_s${STAGE}_${WHO}_r${REP}${arg('--only') ? `_${arg('--only')!.replace(/,/g, '_')}` : ''}.json`);
fs.writeFileSync(reportFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, compare: undefined, calls: calls.length, signed: undefined, cases: (out as Row).cases?.length, first_sheet: undefined, sheet: undefined, stored_sheet: undefined, first_table: undefined, second_reply: undefined, notes: undefined, enforcer_log: undefined, concede_answers: undefined, lacking: { verses: lacking.verses.size, numbers: lacking.numbers.size } }, null, 1));
console.log(`Written: ${reportFile}`);
process.exit(failed ? 1 : 0);
