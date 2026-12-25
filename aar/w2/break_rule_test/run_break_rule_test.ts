#!/usr/bin/env node
/**
 * PAID TEST: DOES THE BREAK RULE IN THE SIGNED WORDS (Draft 2) MAKE A JUDGE RULE AT A COLLISION AND SHOW THE ROW?
 * The second debate of 12-25 00:04 CST (the Oracle as Defender). Terra 6.1 (its sheet in parts) and Spark 1.3 (whole)
 * stand where they stood in that debate: their stored thread up to the request for the sheet, not one word changed.
 * Then the sheet is asked for, with the send-back that the engine makes for faults of form. Text: --text new | live.
 * One process: one judge, one text, one trial. Every raw reply is saved before the engine reads it and never paid twice.
 * Money stop for the whole test: --cap (default $2.50), reckoned before each call with the largest answer it may give.
 * Free: without --live it only builds and compares; --walk plays the judge's own stored replies through the stages.
 * No key is printed. No grade is marked right or wrong here: the readers mark, blind to the text used where they can.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const arg = (flag: string): string | null => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
};
const HERE = path.dirname(new URL(import.meta.url).pathname);
assert(arg('--wt'), '--wt <engine worktree> is needed.');
const WT = path.resolve(arg('--wt')!);
const SEATS: Record<string, string> = { terra: 'chatgpt', spark: 'spark' };
const JUDGE = arg('--judge') || '';
const TEXT = arg('--text') || 'new';
const TRIAL = Number(arg('--trial') || 1);
assert(SEATS[JUDGE] && ['new', 'live'].includes(TEXT) && [1, 2, 3].includes(TRIAL), '--judge terra|spark --text new|live --trial 1..3');
const LIVE = process.argv.includes('--live');
const WALK = process.argv.includes('--walk');
assert(!(LIVE && WALK), '--live and --walk do not go together.');
const CAP_USD = Number(arg('--cap') || 2.5);
assert(CAP_USD > 0 && CAP_USD <= 3.5, 'The stop is at most $3.50.');
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (LIVE) assert.equal(SHA, arg('--expected-sha'), 'A live start names the graded commit: --expected-sha <sha>.');

// The switches of the live site, then the working builds of the commit, then the rule under test; before the engine loads.
Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true', ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true', TEMP_LAYER_STATEMENTS_ENABLED: 'true', UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
const BUILDS: string[] = putBuildsToWork(process.env);
assert(!BUILDS.includes('CIRCULAR_THREE_CHECKS_ENABLED'), 'The three checks did not pass: this commit still lists them.');
if (TEXT === 'new') process.env.BREAK_RULE_SIGNED_WORDS_ENABLED = 'true';
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const { breakRuleSignedWordsEnabled } = await load('core/break_rule.ts');
assert.equal(breakRuleSignedWordsEnabled(), TEXT === 'new');
const { stagePanelJudgingCall2, stagePanelUnfinishedSheet, stagePanelCuring } = await load('orchestrator/stages_panel.ts');
const { createLiveLlmTransport, expandSheetCompanionRefs } = await load('orchestrator/transports.ts');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');
const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);

/** Dollars for a million tokens, from the table model_prices. */
const PRICE = { terra: { input: 1, cache: 0.05, output: 5 }, spark: { input: 1.25, cache: 0.15, output: 4.25 } }[JUDGE]!;
const OUT = WALK ? fs.mkdtempSync(path.join(os.tmpdir(), 'break_rule_walk_')) : path.join(HERE, 'reports/raw');
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const input = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'inputs/second_debate.json.gz'))).toString('utf8'));
const stored = input.judges[SEATS[JUDGE]];
const SHEET_ASKED = 'YOUR SIGNED STATEMENT. You wrote this before any grade.';
const cut = stored.messages.findIndex((m: any) => m.role === 'user' && m.content.startsWith(SHEET_ASKED));
assert(cut > 0, 'The stored request for the sheet is not found.');

const KJV = new Map<string, any>();
for (const [book, chapter, verse, text] of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, '../whole_sheet_test/inputs/kjv_verses.json.gz'))).toString('utf8'))) {
  KJV.set(`${book} ${chapter}:${verse}`, { book, chapter, verse, text });
}

/** Rows of original_words, lexicon_words and kjv_renderings for the verses and words that this debate names. */
const WORDS_FILE = path.join(HERE, 'inputs/words.json.gz');
const WORDS = fs.existsSync(WORDS_FILE)
  ? JSON.parse(zlib.gunzipSync(fs.readFileSync(WORDS_FILE)).toString('utf8'))
  : { original_words: [], lexicon_words: [], kjv_renderings: [], verses: [], numbers: [] };
const notInFile = { verses: new Set<string>(), numbers: new Set<string>() };
/** --collect: names what the words file still lacks. */
const COLLECT = process.argv.includes('--collect');
assert(!(LIVE && COLLECT), '--collect is free only.');

function startState(): any {
  const { cp, dash } = input;
  return {
    ...cp,
    topic: cp.topic || cp.request.topic,
    run_token: `BREAK-RULE-${JUDGE}`, // the same for every trial, so that the provider can serve the repeated text from its cache
    request: { ...cp.request, judges_layers_rule: { enabled: true }, bad_testimony_dashboard: { ...dash.config } },
    seats: { ...cp.seats, judges: cp.seats.judges.filter((j: any) => j.seat === SEATS[JUDGE]), reserve: null, alternates: [] },
    call_costs: [], enforcer_log: [], pending_panel_sub: null, central_enforcer_ref: null, enforcers_partial: null,
    // The report as the judges had it. What was written after the sheet is taken off.
    bad_testimony_dashboard: { ...dash, warnings: [], sign_offs: [], phase2_central_concede_answers: undefined, phase2_oversight_concede_answers: undefined, phase2_oversight_ack: undefined, phase2_oversight_answers: undefined, phase2_oversight_violation_reviews: undefined, phase2_judge_records: undefined },
    panel_judgments: [{
      seat: SEATS[JUDGE], fam: stored.fam, api_model: stored.api_model, role: stored.role, raw_text: '', verdict_tag: 'PENDING_CALL2', removed: false,
      judge_statement: stored.judge_statement, phase2_call1_ack: stored.phase2_call1_ack, phase2_call1_ack_missing: stored.phase2_call1_ack_missing,
      phase2_call1_sendback_pass: stored.phase2_call1_sendback_pass, conversation_messages: stored.messages.slice(0, cut),
    }],
    stage_cursor: 'PANEL_JUDGING_CALL2',
  };
}

const booked = (): number =>
  (fs.existsSync(OUT) ? fs.readdirSync(OUT) : []).filter(f => f.endsWith('.raw.json')).reduce((sum, f) => {
    const usd = readJson(path.join(OUT, f)).booked_usd;
    assert(typeof usd === 'number' && Number.isFinite(usd), `${f}: no booked cost`);
    return sum + usd;
  }, 0);

/** Free walk: the judge's own stored grades, only the items that the last message asks for. */
function walkReply(last: string): string {
  const all: any = { links: new Map(), answer_checks: new Map(), collisions: new Map() };
  const more: any = {};
  for (const m of stored.messages.slice(cut).filter((x: any) => x.role === 'assistant')) {
    try {
      const j = JSON.parse(m.content);
      for (const k of Object.keys(all)) for (const x of j[k] || []) if (!all[k].has(x.id)) all[k].set(x.id, x);
      for (const k of ['concede_answers', 'statement_answers']) if (j[k]) more[k] = j[k];
    } catch { /* a reply with words around it is passed over */ }
  }
  const ids = new Set([...last.matchAll(/^(?:Link|Answer check|Collision) (\S+)/gm)].map(m => m[1]));
  return JSON.stringify({ ...Object.fromEntries(Object.keys(all).map(k => [k, [...all[k].values()].filter((x: any) => !ids.size || ids.has(x.id))])), ...more });
}

const calls: any[] = [];
let stopped: string | null = null;
let seq = 0;
let firstRequest = '';

async function main() {
  const key = (...names: string[]) => names.map(n => (process.env[n] || '').trim()).find(Boolean) || '';
  const openai = key('OPENAI_API_KEY');
  const meta = key('META_API_KEY', 'META_API');
  if (LIVE) assert(JUDGE === 'terra' ? openai : meta, `No key here for ${JUDGE}. Nothing was paid.`);
  const live = LIVE
    ? createLiveLlmTransport({
        endpoints: { openai: { apiKey: openai, url: 'https://api.openai.com/v1/chat/completions' }, meta: { apiKey: meta, url: 'https://api.meta.ai/v1/chat/completions' } },
        fetchImpl: createNodeLongTimeoutFetch(), maxTries: 1,
      })
    : null;
  if (LIVE || WALK) fs.mkdirSync(OUT, { recursive: true });
  // The one door puts in the words on the four layers and the served sheet, as in the debate; before it stands the check.
  const door = withFourLayers({
    llm: {
      async call(req: any) {
        if (stopped) throw new Error(stopped);
        for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) assert(!(k in req), `reasoning setting ${k}`);
        const text = req.messages.map((m: any) => String(m.content || '')).join('\n');
        const asked = req.messages.slice(cut).filter((m: any) => m.role === 'user').map((m: any) => m.content).join('\n');
        assert(COLLECT || text.includes('THE SERVED SHEET: THE HEBREW AND GREEK'), 'no served sheet of the Hebrew and Greek words');
        assert.equal(asked.includes("COLLISIONS are graded by Commitment 7 of the Judges' Agreement"), TEXT === 'new', 'the text of the rule is not the one under test');
        const tag = `${JUDGE}_${TEXT}_t${TRIAL}_${String(++seq).padStart(2, '0')}_${String(req.stage).replace(/[^\w.-]/g, '_')}`;
        const file = path.join(OUT, `${tag}.raw.json`);
        const maxOut = Number(req.max_tokens || 64000);
        const most = ((text.length / 3) * PRICE.input + maxOut * PRICE.output) / 1e6;
        if (!LIVE) {
          calls.push({ tag, model: req.model, input_chars: text.length, new_chars: String(req.messages.at(-1).content).length, max_tokens: maxOut, most_usd: Number(most.toFixed(4)) });
          if (!WALK) { stopped = 'BUILD ONLY'; throw new Error(stopped); }
          fs.writeFileSync(path.join(OUT, `${tag}.request.txt`), String(req.messages.at(-1).content));
          return { text: walkReply(String(req.messages.at(-1).content)), prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' };
        }
        if (fs.existsSync(file)) {
          const was = readJson(file);
          calls.push({ tag, reused: true, booked_usd: was.booked_usd });
          if (was.error) throw new Error(was.error);
          return was.reply;
        }
        const spent = booked();
        if (spent + most > CAP_USD) {
          stopped = `MONEY STOP before ${tag}: $${spent.toFixed(4)} booked, at most $${most.toFixed(4)} for this call, stop $${CAP_USD}.`;
          throw new Error(stopped);
        }
        const save = (x: object) => fs.writeFileSync(file, JSON.stringify({ tag, stage: req.stage, model: req.model, engine_sha: SHA, at: new Date().toISOString(), ...x }, null, 1));
        save({ booked_usd: most, error: 'the call was out when the process ended' });
        try {
          const res = await live!.call(req);
          const cached = Number(res.cache_read_tokens || 0);
          const usd = (Math.max(0, Number(res.prompt_tokens || 0) - cached) * PRICE.input + cached * PRICE.cache + Number(res.completion_tokens || 0) * PRICE.output) / 1e6;
          save({ booked_usd: usd, request: req.messages.at(-1).content, reply: res });
          calls.push({ tag, booked_usd: usd, prompt_tokens: res.prompt_tokens, cached, completion_tokens: res.completion_tokens, finish_reason: res.finish_reason });
          console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${booked().toFixed(4)} | ${res.finish_reason}`);
          return res;
        } catch (err) {
          const why = err instanceof Error ? err.message : String(err);
          save({ booked_usd: most, error: why });
          if (/\b(401|402|403)\b|insufficient_quota|credit/i.test(why)) stopped = `STOPPED by the provider: ${why.slice(0, 200)}`;
          throw err;
        }
      },
    },
    db: {
      async readVersesByRefs(refs: any[]) { return expandSheetCompanionRefs(refs).map((x: any) => KJV.get(`${x.book} ${x.chapter}:${x.verse}`)).filter(Boolean); },
      async readOriginalWords(refs: any[]) {
        const want = new Set(refs.map(x => `${x.book} ${x.chapter}:${x.verse}`));
        for (const k of want) if (!WORDS.verses.includes(k)) notInFile.verses.add(k);
        return WORDS.original_words.filter((w: any) => want.has(`${w.book} ${w.chapter}:${w.verse}`));
      },
      async readLexiconWords(numbers: string[]) {
        for (const n of numbers) if (!WORDS.numbers.includes(n)) notInFile.numbers.add(n);
        return WORDS.lexicon_words.filter((w: any) => numbers.includes(w.strongs_number));
      },
      async readKjvRenderings(numbers: string[]) { return WORDS.kjv_renderings.filter((w: any) => numbers.includes(w.strongs_number)); },
    },
  } as any);
  const transports = {
    ...door,
    llm: {
      ...door.llm,
      async call(req: any) {
        for (let i = 0; i < cut; i++) assert.equal(req.messages[i].content, stored.messages[i].content, `message ${i + 1} of the stored thread was changed`);
        if (!firstRequest) firstRequest = req.messages.slice(cut).map((m: any) => m.content).join('\n');
        return door.llm.call(req);
      },
    },
  };

  let cp = startState();
  const trace: string[] = [];
  const steps: any = { PANEL_JUDGING_CALL2: stagePanelJudgingCall2, PANEL_UNFINISHED_SHEET: stagePanelUnfinishedSheet, PANEL_CURING: stagePanelCuring };
  const sheet = (j: any) => ({
    links: (j?.verdict_ledger?.links || []).map((l: any) => ({ id: l.id, status: l.status })),
    answer_checks: (j?.verdict_ledger?.answer_checks || []).map((a: any) => ({ id: a.id, verse: a.verse, grade: a.grade })),
    collisions: (j?.verdict_ledger?.collisions || []).map((c: any) => ({ id: c.id, verse: c.verse, grade: c.grade, reason: c.reason, layers: c.layers, lacks: c.weigh_first_lacks ?? c.lacks })),
  });
  let firstSheet: any = null;
  let sentBack: any = null;
  for (let i = 0; i < 40 && !stopped && steps[cp.stage_cursor]; i++) {
    const cur = cp.stage_cursor;
    if (cur === 'PANEL_CURING' && !firstSheet) {
      firstSheet = sheet(cp.panel_judgments[0]);
      sentBack = (cp.panel_judgments[0]?.step2_pending_defects || []).map((d: any) => ({ item: d.item_id, code: d.code, reason: d.reason }));
    }
    trace.push(cur);
    cp = await steps[cur](cp, transports);
  }
  const j = cp.panel_judgments[0] || {};
  const parts = firstRequest.split('\n');
  const was = stored.messages[cut].content.split('\n');
  const report = {
    mode: LIVE ? 'LIVE' : WALK ? 'WALK' : 'BUILD ONLY', judge: JUDGE, text: TEXT, trial: TRIAL, engine_sha: SHA, trace, next: cp.stage_cursor, stopped, removed: j.removed, removed_reason: j.removed_reason,
    first_request_md5: crypto.createHash('md5').update(firstRequest).digest('hex'),
    /** Lines of the first request that the debate's own request did not hold, and the other way round. */
    lines_not_in_the_debate: parts.filter(l => !was.includes(l)), lines_of_the_debate_gone: was.filter((l: string) => !parts.includes(l)),
    not_in_words_file: { verses: [...notInFile.verses], numbers: [...notInFile.numbers] }, booked_usd: booked(), calls, sent_back: sentBack, first_sheet: firstSheet, sheet_after_send_back: sheet(j),
  };
  if (LIVE || WALK) fs.writeFileSync(path.join(OUT, `report_${JUDGE}_${TEXT}_t${TRIAL}.json`), JSON.stringify(report, null, 1));
  console.log(JSON.stringify({ ...report, first_sheet: undefined, sheet_after_send_back: undefined }, null, 1));
  if (LIVE || WALK) console.log(`Written: ${OUT}`);
}

main().catch(err => {
  console.error('FATAL:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
