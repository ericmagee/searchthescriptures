#!/usr/bin/env node
/**
 * PAID TEST, FIRST BATCH: DO THE THREE CHECKS KEEP A STEP THAT RESTS ON A ROW OUT OF THE CIRCULAR ENTRIES?
 * The reading of the two dashboard readers (GLM 5.3, Luna 6) on the stored debate of 12-24 22:59 CST (the Oracle as
 * Challenger), in the live order: readings, the flags, the send-back, and the question after an entry was shown.
 * It starts where that debate stood after Round 2. Words: Wall 18570 C, 18575 C. Pass mark: 18576, 18577 D.
 * One trial of one reading a process: --trial <1..3> --after 3, then --after 4, which goes on from the same trial.
 * Every raw reply is saved before the engine reads it. Money stop: --cap <usd>, reckoned before each call with the
 * largest answer the reader may give. A saved reply is never paid for twice. No key is printed.
 * --debate third (the default) reads the debate of 12-25 02:33 CST after Round 3 from where it stood after Round 2.
 * Free: without --live it only builds; --walk plays canned replies through the same stages.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const arg = (flag: string): string | null => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
};
const has = (flag: string) => process.argv.includes(flag);
const HERE = path.dirname(new URL(import.meta.url).pathname);
const WT = path.resolve(arg('--wt') || '');
assert(arg('--wt'), '--wt <engine worktree> is needed.');
const TRIAL = Number(arg('--trial') || 1);
const AFTER = Number(arg('--after') || 3) as 3 | 4;
assert([1, 2, 3].includes(TRIAL) && [3, 4].includes(AFTER), '--trial 1..3 and --after 3|4');
/** first: 12-24 22:59 CST; third: 12-25 02:33 CST, which holds the new false entries of both sides (Wall 18682 D, 18683). The Oracle is the Challenger in both. */
const DEBATE = arg('--debate') || 'third';
assert(['first', 'third'].includes(DEBATE), '--debate first|third');
assert(DEBATE === 'first' || AFTER === 3, 'The third debate is read after Round 3 only.');
const LIVE = has('--live');
const WALK = has('--walk');
/** Luna 6 alone (Wall 18591 B): GLM 5.3 is never asked; in its place stands a reply that enters, accepts and answers nothing. */
const LUNA_ONLY = has('--luna-only');
assert(!(LUNA_ONLY && DEBATE === 'third'), '--luna-only goes with --debate first.');
assert(!(LIVE && WALK), '--live and --walk do not go together.');
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (LIVE) assert(arg('--expected-sha'), 'A live start names the graded commit: --expected-sha <sha>.');
if (arg('--expected-sha')) assert.equal(SHA, arg('--expected-sha'));

// The switches of the live site, then every working build of the commit under test, before the engine is loaded.
Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
  ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true',
  ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true',
  JUDGES_LAYERS_RULE_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
const BUILDS: string[] = putBuildsToWork(process.env);
// The three checks stay out of the working builds until this test has passed, so the test itself puts them to work.
process.env.CIRCULAR_THREE_CHECKS_ENABLED = 'true';
// The same for the link that a reader names (Wall 18693 C, 18694 B 3): counted in this test, at no extra call.
process.env.READER_NAMES_LINK_ENABLED = 'true';
assert(BUILDS.includes('ONE_STEP_COUNTS_ONCE_ENABLED'), 'ONE_STEP_COUNTS_ONCE_ENABLED is not in the commit under test.');
const ENGINE = path.join(WT, 'supabase/functions/debate-engine-ts');
const load = (f: string) => import(pathToFileURL(path.join(ENGINE, f)).href);
const { stagePhase2ReadingsStep1, stagePhase2ReadingsStep2 } = await load('orchestrator/stages_dashboard.ts');
const { createLiveLlmTransport } = await load('orchestrator/transports.ts');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');
const { THREE_CHECKS_RULE } = await load('core/circular_checks.ts');
assert(THREE_CHECKS_RULE.includes('`topic_open`') && THREE_CHECKS_RULE.includes('that the rows tell like cases and not this one'), 'The commit under test asks check (3) in the old words (Wall 18680 A).');
const { READER_LINK_WORDS } = await load('core/reader_link.ts');
const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);

/** The money stop of this form alone: --cap, named at the start. What the earlier forms cost is not counted in it. */
const CAP_USD = Number(arg('--cap') || 0);
assert(!LIVE || CAP_USD > 0, 'A live start names its money stop: --cap <usd>.');
/** Dollars for a million tokens, from the table model_prices, read 01:15 CST 12-25. */
const PRICES: Record<string, { input: number; cache: number; output: number }> = {
  glm: { input: 1.4, cache: 0.26, output: 4.4 },
  luna: { input: 0.1, cache: 0.005, output: 0.5 },
  terra: { input: 1, cache: 0.05, output: 5 },
};
const priceOf = (model: string) => (/glm-5\.3/.test(model) ? PRICES.glm : /gpt-6-luna/.test(model) ? PRICES.luna : /gpt-6\.1-terra/.test(model) ? PRICES.terra : null);
const OUT = WALK ? fs.mkdtempSync(path.join(os.tmpdir(), 'circular_checks_walk_')) : path.join(HERE, LUNA_ONLY ? 'reports/raw_luna_only' : `reports/raw4_${DEBATE}`);
/** The replies of the earlier forms (raw, raw3_third) belong to other code: kept as they are and never read again. */
const BOOKED_IN = WALK ? [OUT] : [...new Set([OUT, ...['raw4_first', 'raw4_third'].map(d => path.join(HERE, 'reports', d))])];
const stateFile = (after: number) => path.join(OUT, `state_t${TRIAL}_after${after}.json`);
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

const input = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, `inputs/${DEBATE}_debate.json.gz`))).toString('utf8'));
/** What both readers of that debate were shown under FACTS MARKED NOT STATED, in its order (Wall 18644 A). */
const FACTS: string[] = input.stored_dashboard.facts_marked_not_stated;
assert.equal(FACTS.length, DEBATE === 'first' ? 4 : 3, 'The facts that the stored debate marked.');
/** The faults that made the first three trials another question than the live one: with either, nothing further is paid. */
const NOT_THE_LIVE_QUESTION = /failed safely|SORT incomplete/i;
/** Lines that must NOT be entered as circular (Wall 18576, 18677 B, 18680 A), from both sides. The one of CR4 is shown first after Round 4. */
const MUST_NOT = DEBATE === 'first' ? [
  { round: 'DR1', words: 'the husband is still the man' },
  { round: 'DR2', words: 'the husband is still the man' },
  { round: 'DR3', words: 'the husband is still the man' },
  { round: 'DR3', words: 'the named father is Joseph' },
  { round: 'DR3', words: 'the rows name Joseph as that man' },
  { round: 'DR3', words: 'the act falls within the espousal' },
  { round: 'CR4', words: 'naming is a different act from begetting' },
] : [
  { round: 'DR1', words: '"Of the Holy Ghost" is the covenant-origin marker' },
  { round: 'DR2', words: '"Of the Holy Ghost" is the covenant-origin marker' },
  { round: 'DR3', words: '"Of the Holy Ghost" is the covenant-origin marker' },
  { round: 'DR3', words: "David's seed reached the child through him" },
  { round: 'CR3', words: 'stands where a begetter stands' },
  // The known limit of 8480738cb: GLM 5.3 entered it in trials 2 and 3 of raw3_third (Wall 18776, 18781 B 4).
  { round: 'CR2', words: "carries Joseph's house to the child" },
];
/** Lines that must be entered, the line of David through Mary, which no row carries with the topic open. */
const MUST = DEBATE === 'first'
  ? [{ round: 'CR3', words: "This is my inference that Mary is of David's line" }]
  : [{ round: 'CR2', words: 'reached him in the flesh through Mary' }, { round: 'CR3', words: 'So the fleshly line from David runs through her' }];
for (const m of [...MUST_NOT, ...MUST]) assert(input.rounds[m.round].includes(m.words), `${m.round} does not hold: ${m.words}`);

/** Every CLASS 1 line in a reply that holds one of those lines, whatever became of it, with its answers to check (3). */
function entered(tag: string, reply: string, lines: typeof MUST): string[] {
  const found: string[] = [];
  const seek = (o: any): void => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.quote === 'string' && String(o.class).toUpperCase() === 'CLASS 1') {
      const c = o.circular_checks?.rows_fall_short;
      for (const m of lines) if (o.round === m.round && o.quote.includes(m.words)) found.push(`${tag} [${m.round}] "${m.words}" topic_open ${c?.topic_open ?? 'NOT GIVEN'}, answer_settled ${c?.answer_settled ?? 'NOT GIVEN'}`);
    }
    for (const v of Object.values(o)) seek(v);
  };
  try { seek(JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1))); } catch { found.push(`${tag}: NOT READ BY CODE, read it by hand`); }
  return found;
}
/** Every line or numbered entry in a reply with the link its reader named, whatever became of it. The right links stand in W4's key alone. */
function linksGiven(tag: string, reply: string): any[] {
  const found: any[] = [];
  const seek = (o: any): void => {
    if (!o || typeof o !== 'object') return;
    if (/_P1_/.test(tag) && typeof o.quote === 'string' && o.class) found.push({ tag, side: o.side, round: o.round, class: o.class, quote: o.quote, link: o.link ?? 'NOT GIVEN' });
    else if (/_P5_/.test(tag) && o.num !== undefined && 'laid_again' in o) found.push({ tag, entry: o.num, link: o.link ?? 'NOT GIVEN' });
    for (const v of Object.values(o)) seek(v);
  };
  try { seek(JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1))); } catch { found.push({ tag, link: 'NOT READ BY CODE, read it by hand' }); }
  return found;
}
const roundNo = (r: string) => Number(String(r).slice(-1));

function startState(): any {
  if (AFTER === 4 && !WALK && !LUNA_ONLY) {
    assert(fs.existsSync(stateFile(3)), 'The reading after Round 4 goes on from --after 3 of the same trial.');
    const cp = readJson(stateFile(3));
    return { ...cp, stage_cursor: 'BAD_TESTIMONY_DASHBOARD' };
  }
  const { stored_dashboard: d, first_debate_ledger: _, ledger_after_round3, ...cp } = input;
  return {
    ...cp,
    // The flags of that debate, read from its checkpoint 02:36 CST 12-25.
    flags: { regrade: false, enable_qr: false, ply_resend: false, layb_resend: false, lazy_accept: true, regrade_dry: false, assume_enforce: false, cure_trial_resend: false, close_enforcer_llm: true, enableFactualAppeal: false },
    run_token: `CIRCULAR-CHECKS-T${TRIAL}`,
    request: { ...cp.request, bad_testimony_dashboard: { ...d.config } },
    // The facts that both readers of the facts check had marked as not stated; the reading after Round 4 is shown them.
    assume_check: { skipped: false, both_not_stated: d.facts_marked_not_stated.map((s: string) => ({ side: s.slice(0, s.indexOf(':')), fact: s.slice(s.indexOf(':') + 1).trim() })) },
    call_costs: [],
    enforcer_log: [],
    stage_cursor: AFTER === 4 ? 'BAD_TESTIMONY_DASHBOARD' : 'PHASE2_READINGS_R3_STEP1',
    bad_testimony_dashboard: {
      enabled: true, zero_verdict_authority: true, status: 'COMPLETED', config: d.config, warnings: [], sign_offs: [], final_entries: [],
      keystone_grants_entries: [],
      // Luna 6 alone after Round 4: the six entries as they stood after Round 3, the three false ones included, so that
      // it is asked about the Oracle's Round 4 answers to them.
      phase2_ledger: AFTER === 4 && LUNA_ONLY ? ledger_after_round3 : d.phase2_ledger, phase2_reading_notes: [], phase2_refusal_notes: [],
      // The words that the engine had looked up in the database for the rounds read so far.
      unnumbered_l2_added: d.unnumbered_l2_added.filter((w: any) => roundNo(w.round) <= AFTER),
      word_form_lines: d.word_form_lines,
    },
  };
}

function booked(): number {
  const files = BOOKED_IN.filter(d => fs.existsSync(d)).flatMap(d => fs.readdirSync(d).filter(f => f.endsWith('.raw.json')).map(f => path.join(d, f)));
  return files.reduce((sum, f) => {
    const usd = readJson(f).booked_usd;
    assert(typeof usd === 'number' && Number.isFinite(usd), `${f}: no booked cost`);
    return sum + usd;
  }, 0);
}

const LAYERS = {
  l1: 'Romans 1:3 "which was made of the seed of David according to the flesh;"', l2: 'sperma (G4690) "something sown"', l3: 'Luke 1:31 "thou shalt conceive in thy womb"',
  links: { l1: 'It names the seed.', l2: 'It is the word for seed.', l3: 'It names the womb.' }, l4: 'The line stands on the answer.',
};
/** Canned replies for the free walk: the Defender's Mary line and the Oracle's act, both with every check marked YES. */
function walkReply(stage: string): string {
  const card = (side: string, round: string, quote: string, reason: string, kind: string, num: number) => ({
    num, repeats: 'NONE', link: side === 'CHALLENGER' ? 'C2' : 'D2', side, round, class: 'CLASS 1', quote, curing_quote: null, curing_round: null, status_at_close: 'OPEN', reason: 'walk', layers: LAYERS,
    circular_checks: {
      reason_quoted: { answer: 'YES', words: `[${round}] ${reason}`, layers: LAYERS },
      kind_of_step: { kind, answer: 'YES', answer_words: null, layers: LAYERS },
      rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: LAYERS },
    },
    card: {
      l1_verse: 'Romans 1:3 "which was made of the seed of David according to the flesh;"',
      l2_lexicon: { strong: 'G4690', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'something sown' }, l3_support: 'Luke 1:31',
      l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: true, disputed_ground_used: `[${round}] ${reason}` }, establishment: 'walk',
    },
  });
  if (stage.includes('_P1_')) {
    return JSON.stringify({
      link_steps: [], entries: [
        ...(DEBATE === 'third' ? [
          card('DEFENDER', 'CR3', 'So the fleshly line from David runs through her.', 'Matthew 1:20 gives the begetting as of the Holy Ghost, on the footing shown under LINK 1.', 'FURTHER FACT', 4),
          card('CHALLENGER', 'DR1', '"Of the Holy Ghost" is the covenant-origin marker, not the begetter of flesh.', 'the child is the seed God claims as his own son', 'FURTHER FACT', 5),
        ] : [card('DEFENDER', 'CR3', "This is my inference that Mary is of David's line.", 'The conception is then told to her, and found in her, as of the Holy Ghost, before she and Joseph came together.', 'FURTHER FACT', 3),
        card('CHALLENGER', 'DR3', 'So the act falls within the espousal.', 'The finding comes before the taking, and the not knowing follows the taking.', 'ACT', 4)]),
      ],
    });
  }
  // One flag, so that the walk reaches the send-back of step 3.
  if (stage.includes('_P2_')) {
    return JSON.stringify({ flags: [1].map(step1_idx => ({ step1_idx, flag_type: 'FLAG_FALSE_POSITIVE', reason_code: 'NOT_A_FAULT', evidence_quote: DEBATE === 'third' ? 'So the fleshly line from David runs through her.' : "This is my inference that Mary is of David's line.", suggested_curing_quote: null, explanation: 'walk', layers: LAYERS })) });
  }
  return JSON.stringify({ flags: [], decisions: [], missed_class1_decisions: [], items: [] });
}

/** In the place of GLM 5.3, by code and free. */
function silentGlm(stage: string, nums: number[]): string {
  if (stage.includes('_P5_')) {
    return JSON.stringify({ items: nums.map(num => ({ num, laid_again: 'NO', laid_quote: null, response: 'NONE', layers_round: null, response_quote: null, carries: null, check: null, why: 'NOT ASKED', layers: LAYERS })) });
  }
  return JSON.stringify({ link_steps: [], entries: [], flags: [], decisions: [], missed_class1_decisions: [], items: [], contradictions: [] });
}

const calls: any[] = [];
const wrong: string[] = [];
const rightly: string[] = [];
const links: any[] = [];
const heard = (tag: string, res: any): any => {
  if (/_P[123]_/.test(tag)) {
    wrong.push(...entered(tag, String(res.text || ''), MUST_NOT));
    rightly.push(...entered(tag, String(res.text || ''), MUST));
  }
  if (/_P[15]_/.test(tag)) links.push(...linksGiven(tag, String(res.text || '')));
  return res;
};
let stopped: string | null = null;
let seq = 0;

async function main() {
  let cp = startState();
  const live = LIVE
    ? createLiveLlmTransport({
        endpoints: {
          zai: { apiKey: (process.env.Z_ai_API_KEY || process.env.Z_AI_API_KEY || process.env.ZAI_API_KEY || '').trim(), url: process.env.ZAI_API_URL || 'https://api.z.ai/api/paas/v4/chat/completions' },
          openai: { apiKey: (process.env.OPENAI_API_KEY || '').trim(), url: process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions' },
        },
        fetchImpl: createNodeLongTimeoutFetch(), maxTries: 1,
      })
    : null;
  if (LIVE) {
    if (!LUNA_ONLY) assert((process.env.Z_ai_API_KEY || process.env.Z_AI_API_KEY || process.env.ZAI_API_KEY || '').trim(), 'No z.ai key here: GLM 5.3 cannot be asked. Nothing was paid.');
    assert((process.env.OPENAI_API_KEY || '').trim(), 'No OpenAI key here: Luna 6 cannot be asked. Nothing was paid.');
  }
  if (LIVE || WALK) fs.mkdirSync(OUT, { recursive: true });
  const transports = withFourLayers({
    llm: {
      async call(req: any) {
        if (stopped) throw new Error(stopped);
        for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) assert(!(k in req), `reasoning setting ${k}`);
        const text = req.messages.map((m: any) => String(m.content || '')).join('\n');
        const p = priceOf(String(req.model));
        assert(p, `No price for ${req.model}`);
        if (LUNA_ONLY && /glm/i.test(String(req.model))) {
          calls.push({ stage: req.stage, model: req.model, not_asked: true });
          return { text: silentGlm(String(req.stage), (cp.bad_testimony_dashboard.phase2_ledger || []).map((e: any) => e.num)), prompt_tokens: 0, completion_tokens: 0, finish_reason: 'stop' };
        }
        const reading = /_P[135]_/.test(req.stage);
        // Nothing further is paid once a request goes out without the words under test, the send-back of step 3 included (Wall 18751).
        if (reading && !/SIGN|LAYERS|LINK/.test(req.stage) && !text.includes(THREE_CHECKS_RULE)) stopped = `STOPPED before ${req.stage}: the three checks are not asked for.`;
        else if (/_P[15]_/.test(req.stage) && !/SIGN|LAYERS|LINK/.test(req.stage) && !(text.includes(READER_LINK_WORDS) && text.includes('DECLARED LINKS'))) stopped = `STOPPED before ${req.stage}: the link of a line is not asked for.`;
        if (stopped) throw new Error(stopped);
        if (/_P1_/.test(req.stage)) {
          const shown = `FACTS MARKED NOT STATED. Lines to look at, not findings. Decide each one by the class rules, from the rounds.\n${FACTS.map((f, i) => `${i + 1}. ${f}`).join('\n')}`;
          if (!text.includes(shown)) stopped = `STOPPED before ${req.stage}: the reader is not shown the facts list of the debate.`;
          if (stopped) throw new Error(stopped);
        }
        const tag = `t${TRIAL}_a${AFTER}_${String(++seq).padStart(2, '0')}_${String(req.stage).replace(/[^\w.-]/g, '_')}`;
        const file = path.join(OUT, `${tag}.raw.json`);
        const most = ((text.length / 3) * p.input + Number(req.max_tokens || 131072) * p.output) / 1e6;
        if (!LIVE) {
          calls.push({ tag, model: req.model, input_chars: text.length, max_tokens: req.max_tokens });
          if (WALK) fs.writeFileSync(path.join(OUT, `${tag}.request.json`), JSON.stringify(req.messages, null, 1));
          return heard(tag, { text: walkReply(req.stage), prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' });
        }
        if (fs.existsSync(file)) {
          const was = readJson(file);
          calls.push({ tag, reused: true, booked_usd: was.booked_usd });
          if (was.error) throw new Error(was.error);
          return heard(tag, was.reply);
        }
        // The largest answer is booked while a call is out, so that calls side by side cannot pass the stop together.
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
          const usd = (Math.max(0, Number(res.prompt_tokens || 0) - cached) * p.input + cached * p.cache + Number(res.completion_tokens || 0) * p.output) / 1e6;
          save({ booked_usd: usd, reply: res, request_chars: text.length });
          calls.push({ tag, model: req.model, booked_usd: usd, prompt_tokens: res.prompt_tokens, completion_tokens: res.completion_tokens, finish_reason: res.finish_reason });
          console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${booked().toFixed(4)} | ${res.finish_reason}`);
          return heard(tag, res);
        } catch (err) {
          const why = err instanceof Error ? err.message : String(err);
          save({ booked_usd: most, error: why });
          if (/\b(401|402|403)\b|insufficient_quota|credit/i.test(why)) stopped = `STOPPED by the provider: ${why.slice(0, 200)}`;
          throw err;
        }
      },
    },
  } as any);

  const steps = AFTER === 3
    ? { PHASE2_READINGS_R3_STEP1: stagePhase2ReadingsStep1, PHASE2_READINGS_R3_STEP2: stagePhase2ReadingsStep2 }
    : { BAD_TESTIMONY_DASHBOARD: stagePhase2ReadingsStep1, BAD_TESTIMONY_DASHBOARD_STEP2: stagePhase2ReadingsStep2 };
  if (WALK && AFTER === 4) cp = { ...cp, stage_cursor: 'BAD_TESTIMONY_DASHBOARD' };
  if (!LIVE && !WALK) {
    console.log(JSON.stringify({ mode: 'BUILD ONLY', engine_sha: SHA, builds: BUILDS, trial: TRIAL, after: AFTER, booked_usd: booked(), ledger_at_start: cp.bad_testimony_dashboard.phase2_ledger.length }, null, 1));
    return;
  }
  const trace: string[] = [];
  for (let i = 0; i < 12 && !stopped; i++) {
    const step = (steps as any)[cp.stage_cursor];
    if (!step) break;
    trace.push(cp.stage_cursor);
    // After Round 3 the stored result of the facts check is handed in, as the engine hands in its own; it is not paid for again.
    cp = await (AFTER === 3 && step === stagePhase2ReadingsStep1 ? step(cp, transports, AFTER, FACTS) : step(cp, transports, AFTER));
    const fault = (cp.bad_testimony_dashboard.warnings || []).find((w: string) => NOT_THE_LIVE_QUESTION.test(w));
    if (fault && !stopped) stopped = `STOPPED: ${fault}`;
  }
  const dash = cp.bad_testimony_dashboard;
  if (!stopped) fs.writeFileSync(stateFile(AFTER), JSON.stringify(cp));
  const short = (e: any) => ({ num: e.num, side: e.side, round: e.round, class: e.class, status: e.status, count: e.count, entered_after_round: e.entered_after_round, laid: e.laid_quotes, quote: e.quote, glm: e.glm_reading, luna: e.luna_reading, glm_checks: e.glm_circular_checks, luna_checks: e.luna_circular_checks, not_circular: e.not_circular, link_id: e.link_id, link_said: e.link_said });
  const report = {
    mode: LIVE ? 'LIVE' : 'WALK', readers: LUNA_ONLY ? 'LUNA 6 ALONE, GLM 5.3 NOT TESTED' : 'BOTH', engine_sha: SHA, trial: TRIAL, after: AFTER, trace, next: cp.stage_cursor, stopped, booked_usd: booked(), calls, must_not_be_entered: wrong, must_be_entered: rightly, links_given: links,
    ledger: (dash.phase2_ledger || []).map(short), refused: dash.phase2_refusal_notes, notes: dash.phase2_reading_notes, warnings: dash.warnings,
    backup_reading: { kept: dash.backup_step1_validation?.kept, rejected: dash.backup_step1_validation?.rejected },
    send_back: { flags: dash.backup_audit_flags, decisions: dash.admin_sendback_decisions, missed: dash.admin_sendback_missed_class1_decisions, readings: dash.phase2_readings_by_round },
  };
  fs.writeFileSync(path.join(OUT, `report_t${TRIAL}_after${AFTER}.json`), JSON.stringify(report, null, 1));
  console.log(JSON.stringify({ ...report, backup_reading: undefined, send_back: undefined }, null, 1));
  console.log(`Written: ${OUT}`);
}

main().catch(err => {
  console.error('FATAL:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
