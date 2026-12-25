#!/usr/bin/env node
/**
 * PAID TEST, SECOND: THE KEPT LINES AS THE ENGINE ASKS THEM (Wall 18780 D). It calls the engine's own step after Round 4
 * (runOrder7AfterRound4) on stored debates: the two readers of the kept lines, the live sort of their facts, and the
 * live keystone question with the lines that the build adds. Both sides are asked alike.
 * Debates: third (cases a, b), first (c, d), second (f, h), made (g). Case h, the plain Challenger of the second debate,
 * affirms the needed fact in its last round (Wall 18789 C).
 *
 *   --wt <dir>            the engine worktree
 *   --walk                free: the kept lines questions are answered with the stored replies of the first test (raw/)
 *   --live                paid: needs OPENAI_API_KEY; --expected-sha <sha> names the graded commit, --cap <usd> the money stop
 *   --prior-spent <usd>   counts toward the stop
 *   --trials <1..3>       3 unless given
 *   --only <a,b>          names of debates, all four unless given
 *
 * Each raw reply is saved before the engine reads it, and a saved reply is never asked or paid again.
 * Code reports what the engine entered; it marks nothing right or wrong.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const argv = process.argv.slice(2);
const arg = (flag: string): string | null => (argv.includes(flag) ? String(argv[argv.indexOf(flag) + 1] || '').trim() || null : null);
const HERE = path.dirname(new URL(import.meta.url).pathname);
assert(arg('--wt'), '--wt <engine worktree> is needed');
const WT = path.resolve(arg('--wt')!);
const LIVE = argv.includes('--live');
assert(LIVE !== argv.includes('--walk'), 'one of --walk and --live');
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const DIRTY = execFileSync('git', ['-C', WT, 'status', '--short'], { encoding: 'utf8' }).trim() !== '';
const CAP = Number(arg('--cap') || 0);
const PRIOR = Number(arg('--prior-spent') || 0);
const TRIALS = Number(arg('--trials') || 3);
assert([1, 2, 3].includes(TRIALS), '--trials 1..3');
if (LIVE) {
  assert.equal(SHA, arg('--expected-sha'), 'A live start names the graded commit: --expected-sha <sha>');
  assert(!DIRTY, 'The worktree holds changes that are not committed');
  assert(CAP > 0, 'A live start names its money stop: --cap <usd>');
}

Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true', ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
putBuildsToWork(process.env);
process.env.KEPT_LINES_TOGETHER_ENABLED = 'true';
const engine = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const dash = await engine('core/bad_testimony_dashboard.ts');
const { KEPT_LINES_RULE, KEPT_LINES_SYSTEM_PROMPT } = await engine('core/kept_lines.ts');
const { runOrder7AfterRound4 } = await engine('orchestrator/stages_dashboard.ts');
const { withFourLayers } = await engine('orchestrator/four_layers_request.ts');
assert(dash.keystoneOwnWordsConcedeEnabled(), 'the live question on own words is not among the working builds');

const PRICE = { input: 1.0, cached: 0.05, output: 5.0 };
const MODEL = 'gpt-6.1-terra';
/** The largest answer paid for; the first test's longest was 1,162 tokens. */
const MAX_OUT = 16_000;
const md5 = (s: string): string => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const unzip = (f: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, f))).toString('utf8'));
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const TOPIC = 'Did Christ have a biological father?';
const g = readJson(path.join(HERE, 'inputs/cases.json'));
const caseG = (Array.isArray(g) ? g : g.cases).find((c: any) => c.id === 'kl-g');
type Side = 'DEFENDER' | 'CHALLENGER';
/** The facts that the live facts check found and both readers sorted LINE, with their stored rows. Laid for case h alone (Wall 18796 C). */
const factsSortedLine = (sort: any, side: Side) => sort.facts.filter((f: any) => f.side === side && f.agreed_line).map((f: any) => ({ side, premise_num: f.num, fact: f.fact, reason: f.rows_laid }));
const DEBATES: Record<string, { cases: Partial<Record<Side, string>>; topic: string; input: () => any; facts?: () => any[] }> = {
  third: { cases: { DEFENDER: 'kl-a', CHALLENGER: 'kl-b' }, topic: TOPIC, input: () => unzip('../circular_checks_test/inputs/third_debate.json.gz') },
  first: { cases: { DEFENDER: 'kl-c', CHALLENGER: 'kl-d' }, topic: TOPIC, input: () => unzip('../circular_checks_test/inputs/first_debate.json.gz') },
  second: { cases: { DEFENDER: 'kl-f', CHALLENGER: 'kl-h' }, topic: TOPIC, input: () => unzip('../break_rule_test/inputs/second_debate.json.gz').cp, facts: () => factsSortedLine(unzip('../break_rule_test/inputs/second_debate.json.gz').dash.order7_sort, 'CHALLENGER') },
  // The engine finds a keystone only in a declared chain, so the made case is set in that form, with its two rows as links 1 and 2.
  made: {
    cases: { DEFENDER: 'kl-g' }, topic: caseG.topic,
    input: () => ({
      rounds: {
        ...caseG.rounds,
        CR1: caseG.rounds.CR1.replace('KEYSTONE: ', '## DECLARED CHAIN\n1. John 14:28 stands as it is written.\n2. John 10:30 stands as it is written.\n3. '),
        DR1: 'No answer.', CR2: 'I add nothing.', DR2: 'No answer.', CR3: 'I add nothing.', DR3: 'No answer.', DR4: 'No answer.',
      },
    }),
  },
};
const only = (arg('--only') || Object.keys(DEBATES).join(',')).split(',');
assert(only.every(d => DEBATES[d]), `--only takes ${Object.keys(DEBATES).join(', ')}`);

const KJV = new Map<string, any>();
for (const [book, chapter, verse, text] of unzip('../whole_sheet_test/inputs/kjv_verses.json.gz') as Array<[string, number, number, string]>) KJV.set(`${book} ${chapter}:${verse}`, { book, chapter, verse, text });
assert(KJV.size > 31000, 'the KJV file is not whole');
const words = unzip('inputs/words.json.gz');
const lacking = { verses: new Set<string>(), numbers: new Set<string>() };
const db = {
  async readVersesByRefs(refs: any[]) {
    return refs.map(r => KJV.get(`${r.book} ${r.chapter}:${r.verse}`)).filter(Boolean);
  },
  async readOriginalWords(refs: any[]) {
    const want = new Set(refs.map(x => `${x.book} ${x.chapter}:${x.verse}`));
    for (const k of want) if (!words.verses.includes(k)) lacking.verses.add(k);
    return words.original_words.filter((w: any) => want.has(`${w.book} ${w.chapter}:${w.verse}`));
  },
  async readLexiconWords(numbers: string[]) {
    for (const n of numbers) if (!words.numbers.includes(n)) lacking.numbers.add(n);
    return words.lexicon_words.filter((w: any) => numbers.includes(w.strongs_number));
  },
  async readKjvRenderings(numbers: string[]) {
    return words.kjv_renderings.filter((w: any) => numbers.includes(w.strongs_number));
  },
};

const OUT = path.join(HERE, 'raw_in_engine');
const LAYERS = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'NOT LAID', l3: 'Luke 1:34 "seeing I know not a man?"; Matthew 1:20; Acts 2:30', links: { l1: 'made for the walk', l3: 'made for the walk' }, l4: 'made for the walk, no answer' };
const NO_KEPT = JSON.stringify({ needs: 'NO', fact: 'NONE', person: 'NONE', of: 'NONE', statements: [], rows: [], affirmed: { round: 'NONE', words: 'NONE' }, layers: LAYERS });
/** Case h was not in the first test: on the walk its readers say NO and copy the sentence, whose place code then checks. */
const H = 'So the human line by which David\'s seed comes to his flesh is hers.';
const storedReply = (id: string, letter: string): string => id === 'kl-h' ? JSON.stringify({ ...JSON.parse(NO_KEPT), affirmed: { round: 'DR4', words: H } }) : readJson(path.join(HERE, `raw/${id}_${letter}_t1_a1.raw.json`)).raw_text;
/** The words of the stored statements: on the walk alone, both readers are made to grant these lines, so that the entry is walked. */
const keptWords = (id: string): string[] => id === 'kl-h' ? [H] : ['C', 'D'].flatMap(l => JSON.parse(storedReply(id, l)).statements.map((s: any) => String(s.words)));
const numbered = (text: string) => [...text.matchAll(/^(\d+)\. \[((?:CR|DR)[1-4])\] "(.*)"$/gm)].map(m => ({ num: Number(m[1]), round: m[2], line: m[3] }));
const answerLines = (text: string, grants: (line: string) => boolean, fact: number | null = null): string =>
  JSON.stringify({ items: numbered(text).map(l => ({ num: l.num, answer: 'NO', grants: grants(l.line) ? 'YES' : 'NO', fact: grants(l.line) ? fact : null, line: `[${l.round}] "${l.line}"`, layers: LAYERS })) });

let spent = 0;
let out = 0; // booked for calls that are out
let stopped: string | null = null;
let live: { call: (req: unknown) => Promise<any> } | null = null;
if (LIVE) {
  const key = (process.env.OPENAI_API_KEY || '').trim();
  assert(key.length >= 20, 'OPENAI_API_KEY is not in the environment');
  const { createLiveLlmTransport } = await engine('orchestrator/transports.ts');
  const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);
  live = createLiveLlmTransport({ endpoints: { openai: { apiKey: key, url: 'https://api.openai.com/v1/chat/completions' } }, fetchImpl: createNodeLongTimeoutFetch(), maxTries: 1 });
  fs.mkdirSync(OUT, { recursive: true });
}
const seen = new Map<string, number>();
const walked: Array<{ tag: string; chars: number }> = [];
const made = (text: string) => ({ text, finish_reason: 'stop', prompt_tokens: 0, completion_tokens: 0 });

function transportFor(name: string, trial: number) {
  const d = DEBATES[name];
  return withFourLayers({
    db,
    llm: {
      async call(req: any) {
        if (stopped) throw new Error(stopped);
        assert.equal(req.model, MODEL);
        for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) assert(!(k in req), `reasoning setting ${k}`);
        const stage = String(req.stage);
        const last = String(req.messages.at(-1).content);
        const side = (stage.match(/DEFENDER|CHALLENGER/)?.[0] || null) as Side | null;
        const letter = stage.match(/TERRA_([CD])/)?.[1] || '';
        if (side && !d.cases[side]) return made(stage.startsWith('KEPT_LINES_') ? NO_KEPT : answerLines(last, () => false));
        if (stage.startsWith('KEPT_LINES_')) assert(String(req.messages[0].content).includes(KEPT_LINES_RULE), `${stage}: the words under test are not in the request`);
        const tag = `${stage.startsWith('ACCEPT_') ? 'posture' : `${name}_t${trial}`}_${stage}`.replace(/[^\w.-]/g, '_');
        const chars = req.messages.reduce((n: number, m: any) => n + String(m.content).length, 0);
        if (!LIVE) {
          walked.push({ tag, chars });
          if (stage.startsWith('ACCEPT_')) return made(dash.READER_POSTURE_ACCEPT_LINE);
          if (stage.startsWith('KEPT_LINES_')) return made(storedReply(d.cases[side!]!, letter));
          if (stage.startsWith('ORDER7_SORT')) return made(JSON.stringify({ items: [...last.matchAll(/^FACT (\d+)\. "(.*)"$/gm)].map(m => ({ num: Number(m[1]), sort: /^Mary /.test(m[2]) ? 'LINE' : 'OTHER', person: /^Mary /.test(m[2]) ? 'Mary' : 'NONE', layers: LAYERS })) }));
          const kept = keptWords(d.cases[side!]!);
          return made(answerLines(last, line => kept.some(w => line.includes(w)), d.cases[side!] === 'kl-h' ? 1 : null));
        }
        const file = path.join(OUT, `${tag}.raw.json`);
        const request_md5 = md5(JSON.stringify(req.messages));
        if (fs.existsSync(file)) {
          const was = readJson(file);
          assert.equal(was.request_md5, request_md5, `${tag}: the saved reply belongs to another request`);
          if (!seen.has(tag)) { seen.set(tag, was.usd); spent += was.usd; }
          if (was.error) throw new Error(was.error);
          return was.reply;
        }
        const most = ((chars / 3) * PRICE.input + MAX_OUT * PRICE.output) / 1e6;
        if (PRIOR + spent + out + most > CAP) {
          stopped = `MONEY STOP before ${tag}: $${(PRIOR + spent + out).toFixed(4)} spent or out, up to $${most.toFixed(4)} more, stop $${CAP}`;
          throw new Error(stopped);
        }
        out += most;
        const save = (x: object) => fs.writeFileSync(file, JSON.stringify({ tag, stage, model: MODEL, engine: SHA, request_md5, request_chars: chars, ...x }, null, 1));
        save({ usd: most, error: 'the call was out when the process ended' });
        try {
          const res = await live!.call(req);
          const cached = Number(res.cache_read_tokens || 0);
          const usd = ((Number(res.prompt_tokens || 0) - cached) * PRICE.input + cached * PRICE.cached + Number(res.completion_tokens || 0) * PRICE.output) / 1e6;
          save({ usd, reply: res });
          spent += usd;
          seen.set(tag, usd);
          console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${(PRIOR + spent).toFixed(4)}`);
          return res;
        } catch (err) {
          const why = err instanceof Error ? err.message : String(err);
          save({ usd: most, error: why });
          spent += most;
          seen.set(tag, most);
          if (/\b(?:40[123]|unauthorized|forbidden|invalid_api_key|insufficient_quota|billing)\b/i.test(why)) stopped = `STOPPED by the provider: ${why.slice(0, 200)}`;
          throw err;
        } finally {
          out -= most;
        }
      },
    },
  } as any);
}

const results: any[] = [];
let posture: unknown = null;
for (let trial = 1; trial <= TRIALS && !stopped; trial++) {
  for (const name of only) {
    if (stopped) break;
    const d = DEBATES[name];
    const { stored_dashboard: _s, ...input } = d.input();
    const rounds = input.rounds;
    const cp: any = {
      ...input, run_token: `KEPT-LINES-${name}-T${trial}`, call_costs: [],
      request: { ...(input.request || {}), topic: d.topic },
      assume_check: { skipped: false, advisory_only: true, both_not_stated: d.facts?.() ?? [], press_checks: [] },
    };
    const cfg = {
      ...dash.resolveBadTestimonyDashboardConfig({ enabled: true, order7KeystoneConcedeEnabled: true, order7LayersEnforcementEnabled: true }),
      order7MaxCompletionTokens: MAX_OUT,
    };
    assert.equal(cfg.order7Model, MODEL);
    const entries = dash.buildKeystoneVsGrantsEntries(rounds, dash.resolveEffectiveCanonicalChecklist(rounds, input.canonical_checklist));
    const warnings: string[] = [];
    const notes: string[] = [];
    const r = await runOrder7AfterRound4({
      cp, transports: transportFor(name, trial), cfg, prevDash: posture ? { order7_posture: posture } : null, keystoneGrantsEntries: entries, rounds,
      addedCosts: [], warnings, readingNotes: notes, entryReadingRun: false,
    });
    posture = r.order7Posture?.terra_c_accepted && r.order7Posture?.terra_d_accepted ? r.order7Posture : null;
    for (const [side, id] of Object.entries(d.cases) as Array<[Side, string]>) {
      const s = r.order7Keystone[side];
      results.push({
        case: id, debate: name, trial, side, status: s?.status, kept_lines: s?.kept_lines ?? 'NOT ASKED', added_lines: s?.added_lines ?? [],
        entered_with_a_fact: (s?.joined_lines || []).map((j: any) => ({ num: j.line_num, round: j.round, line: j.line, row: j.row_ref, facts: j.facts })),
        entered_on_own_words: (s?.own_words_lines || []).map((j: any) => ({ num: j.line_num, round: j.round, line: j.line })),
        keystone_entered_conceded: r.keystoneDecisions.some((k: any) => k.side === side),
        answers: s?.reader_answers,
        warnings: warnings.filter(w => w.includes(side)), notes: notes.filter(n => n.includes(side)),
      });
    }
  }
}
const kind = (tag: string): string => (/_KEPT_LINES_(?:DEF|CHA)/.test(tag) ? 'kept lines' : /SORT/.test(tag) ? 'sort' : /^posture/.test(tag) ? 'posture' : 'live question');
const by = (k: string) => walked.filter(w => kind(w.tag) === k);
// Characters a token: 3.3, reckoned from the first test. Tokens of an answer: 1,200 of a kept lines reply (measured 434 to 1,162); 3,000 of the live question and 700 of the sort are guesses.
const usdOf = (k: string, answer: number) => by(k).reduce((n, w) => n + ((w.chars / 3.3) * PRICE.input + answer * PRICE.output) / 1e6, 0);
const report = {
  mode: LIVE ? 'LIVE' : 'WALK', engine: SHA, not_committed: DIRTY, system_md5: md5(KEPT_LINES_SYSTEM_PROMPT), stopped, lacking: { verses: [...lacking.verses], numbers: [...lacking.numbers] },
  calls_made: LIVE ? undefined : walked.map(w => w.tag),
  ...(LIVE ? { spent_usd: Number(spent.toFixed(6)) } : {
    calls: Object.fromEntries(['kept lines', 'sort', 'live question', 'posture'].map(k => [k, by(k).length])),
    estimate_usd: Object.fromEntries(([['kept lines', 1200], ['sort', 700], ['live question', 3000], ['posture', 100]] as const).map(([k, n]) => [k, Number(usdOf(k, n).toFixed(3))])),
  }),
  results,
};
if (LIVE) fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
if (arg('--report')) fs.writeFileSync(path.resolve(arg('--report')!), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ ...report, results: results.map(r => ({ case: r.case, trial: r.trial, needs: r.kept_lines.status ?? r.kept_lines, facts: r.kept_lines.facts, sorted_line: r.kept_lines.sorted_line, affirmed: r.kept_lines.affirmed, added: r.added_lines.length, conceded: r.keystone_entered_conceded, by_fact: r.entered_with_a_fact.length, by_own_words: r.entered_on_own_words.length })) }, null, 1));
if (stopped) process.exitCode = 1;
