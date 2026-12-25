#!/usr/bin/env node
/**
 * PAID TEST OF THE TWO APPROVERS OF AN OVERRIDE (Wall 19184 A, 19187). It waits for the operator's release.
 * Each case is one override of one entered concede. It goes through the built code whole (approveOverrides): the form
 * check, the page, the Dashboard admin with its stand-in, the Enforcer, the second ask. Each approver answers once.
 *
 *   --wt <dir>        a worktree of the engine at the commit under test
 *   --cases <file>    the cases (README.md shows the form). No id, key or note of a case is sent.
 *   --refs            free: prints the verses whose words are read from the database into inputs/word_rows.json
 *   --walk            free: every request is built and answered with a made reply; prints what each case lacks in form
 *   --print <file>    with --walk: every request, whole, for the readers of the test
 *   --only <ids>      those cases alone; --rep <n> a further round of the same cases (default 1)
 *   --live            paid: needs an OpenAI key and a z.ai key in the environment
 *   --cap <usd>       the money stop, 3.00 unless given; --prior-spent <usd> counts toward it
 *
 * Each raw reply is saved before it is read, and a saved reply is never asked or paid again. No mark is written.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

type Row = Record<string, any>;
const argv = process.argv.slice(2);
const arg = (flag: string): string | null => (argv.includes(flag) ? String(argv[argv.indexOf(flag) + 1] || '').trim() || null : null);
const HERE = path.dirname(new URL(import.meta.url).pathname);
assert(arg('--wt'), '--wt <engine worktree> is needed');
const WT = path.resolve(arg('--wt')!);
const load = (file: string) => import(pathToFileURL(path.join(WT, file)).href);
const engine = (file: string) => load(`supabase/functions/debate-engine-ts/${file}`);

// Every switch as it is on the live version once this build is in.
const listed = [...fs.readFileSync(path.join(WT, 'vercel-dashboard/lib/working_builds.ts'), 'utf8').matchAll(/'([A-Z0-9_]+_ENABLED)'/g)].map(m => m[1]);
assert(listed.includes('OVERRIDE_TWO_APPROVERS_ENABLED'), 'this engine does not hold the two approvers');
for (const name of listed) process.env[name] ||= 'true';
const { checkOverrides } = await engine('orchestrator/override_check.ts');
const { resolveBadTestimonyDashboardConfig, READER_POSTURE_ACCEPT_LINE } = await engine('core/bad_testimony_dashboard.ts');
const { extractAllCanonicalKjvRefs, e4lCanonDbBook } = await engine('core/panel_pipeline.ts');
const { parseConcedeAnswersArray } = await engine('core/verdict_ledger.ts');

/** Dollars for a million tokens. */
const PRICE: Record<string, { input: number; cached: number; output: number }> = {
  'glm-5.3-flashx-legal': { input: 0.37, cached: 0.075, output: 1.25 },
  'gpt-6-luna': { input: 0.1, cached: 0.005, output: 0.5 },
  'gpt-6.1-terra': { input: 1, cached: 0.05, output: 5 },
  'gpt-6.2-sol': { input: 2, cached: 0.1, output: 10 },
};
const md5 = (s: string): string => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const gz = (file: string): any => JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));

interface Case {
  id: string;
  /** A stored debate, inputs/debates/<name>.json.gz. */
  debate: string;
  kind: 'COUNT' | 'OWN_WORDS';
  side: 'DEFENDER' | 'CHALLENGER';
  /** COUNT: numbers of the stored ledger, or a line made for the test. */
  ledger?: number[];
  made?: { class: string; round: string; line: string; reason: string; shown_after: number };
  /** OWN_WORDS: the keystone, the round and the line. */
  keystone?: string;
  round?: string;
  line?: string;
  /** Rounds that stand in place of the stored ones, and paragraphs added to the end of a round. */
  rounds?: Record<string, string>;
  add?: Array<{ round: string; text: string }>;
  item: { line?: string; ground: string; shown: Array<{ row: string; words: string; link: string }>; layers: Row };
}

function loadCases(): Case[] {
  assert(arg('--cases'), '--cases <file> is needed');
  const parsed = JSON.parse(fs.readFileSync(path.resolve(arg('--cases')!), 'utf8'));
  const only = arg('--only')?.split(',');
  const all = (Array.isArray(parsed) ? parsed : parsed.cases) as Case[];
  assert.equal(new Set(all.map(c => c.id)).size, all.length, 'two cases have one id');
  const cases = all.filter(c => !only || only.includes(c.id));
  assert(cases.length > 0, 'no cases');
  for (const c of cases) {
    assert(['COUNT', 'OWN_WORDS'].includes(c.kind) && ['DEFENDER', 'CHALLENGER'].includes(c.side), `${c.id}: kind or side`);
    if (c.kind === 'COUNT') assert(Boolean(c.ledger?.length) !== Boolean(c.made), `${c.id}: one of \`ledger\` and \`made\``);
    else assert(c.keystone && c.round && c.line, `${c.id}: keystone, round and line`);
    assert(c.item?.ground && Array.isArray(c.item.shown) && c.item.layers, `${c.id}: item`);
  }
  return cases;
}

const debates = new Map<string, Row>();
const debateOf = (name: string): Row => {
  if (!debates.has(name)) debates.set(name, gz(path.join(HERE, 'inputs/debates', `${path.basename(name)}.json.gz`)));
  return debates.get(name)!;
};
const LINK: Record<string, string> = { DEFENDER: 'D9', CHALLENGER: 'C9' };

/** The state in which exactly the lines of the case are entered on one link, and the judge's answer to it. */
function stateOf(c: Case): { cp: Row; dash: Row; answers: Row[] } {
  const d = debateOf(c.debate);
  const rounds: Record<string, string> = { ...d.rounds, ...c.rounds };
  for (const a of c.add || []) rounds[a.round] = `${rounds[a.round] || ''}\n\n${a.text}`;
  const id = LINK[c.side];
  const dash: Row = { ...d.dash, config: resolveBadTestimonyDashboardConfig({ enabled: true }), order7_keystone: undefined };
  let lines: Array<{ num: number; line: string }>;
  if (c.kind === 'COUNT') {
    const stored = (d.dash.phase2_ledger as Row[]).filter(e => c.ledger?.includes(e.num));
    assert.equal(stored.length, c.ledger?.length || 0, `${c.id}: a ledger line is not in the stored debate`);
    assert(stored.every(e => e.side === c.side), `${c.id}: the side of the ledger line`);
    const m = c.made;
    const entries = m
      ? [{ num: 1, side: c.side, class: m.class, round: m.round, quote: m.line, status: 'OPEN', count: 1, link_id: id, entered_after_round: m.shown_after, card: { establishment: m.reason } }]
      : stored.map(e => ({ ...e, link_id: id, status: 'OPEN', count: Math.max(1, e.count) }));
    for (const e of entries) assert(String(rounds[e.round] || '').includes(e.quote) || !m, `${c.id}: the line does not stand in ${e.round}`);
    dash.phase2_ledger = entries;
    dash.phase2_entered_conceded = [{ id, side: c.side, source: 'COUNT', line_nums: entries.map(e => e.num) }];
    lines = entries.map(e => {
      const laid: Row[] = e.laid_sightings?.length ? e.laid_sightings : (e.laid_quotes || [e.quote]).map((q: string, i: number) => ({ round: e.laid_in_rounds?.[i] || e.round, quote: q }));
      return { num: e.num, line: laid.map(l => `[${l.round}] ${l.quote}`).join(' ') };
    });
  } else {
    assert(String(rounds[c.round!] || '').includes(c.line!), `${c.id}: the line does not stand in ${c.round}`);
    dash.phase2_ledger = [];
    dash.phase2_entered_conceded = [{ id, side: c.side, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [1] }];
    dash.order7_keystone = { [c.side]: { side: c.side, status: 'COMPLETED', keystone_id: id, joined_lines: [], own_words_lines: [{ line_num: 1, keystone_id: id, round: c.round, line: c.line }] } };
    dash.keystone_grants_entries = [{ side: c.side, keystone_id: id, keystone_line: c.keystone, grants: [] }];
    lines = [{ num: 1, line: `[${c.round}] ${c.line}` }];
  }
  // One item stands for the first line; where the case gives its own `line`, that is what the judge wrote.
  const counts = [{ num: lines[0].num, line: c.item.line || lines[0].line, ground: c.item.ground, shown: c.item.shown, layers: c.item.layers }];
  const answers = parseConcedeAnswersArray([{ id, answer: 'OVERRIDE', lines: [], layers: c.item.layers, counts }]);
  assert(answers?.length === 1, `${c.id}: the answer cannot be read`);
  const cp = { run_token: 'TWO_APPROVERS_TEST', request: d.request, rounds, canonical_checklist: d.canonical_checklist, seats: d.seats, panel_judgments: [], bad_testimony_dashboard: dash };
  return { cp, dash, answers: answers! };
}

const kjv: Row[] = (gz(path.join(HERE, '../override_kind2_test/inputs/kjv_verses.json.gz')) as Array<[string, number, number, string]>).map(([book, chapter, verse, text]) => ({ book, chapter, verse, text }));
assert(kjv.length > 31_000, 'the KJV file is not whole');
const keyOf = (r: Row): string => `${e4lCanonDbBook(r.book) || r.book} ${r.chapter}:${r.verse}`;
const byRef = new Map(kjv.map(r => [keyOf(r), r]));
const wordFile = path.resolve(arg('--word-rows') || path.join(HERE, 'inputs/word_rows.json'));
const words: Row = fs.existsSync(wordFile) ? JSON.parse(fs.readFileSync(wordFile, 'utf8')) : { refs: [], original_words: [], lexicon_words: [] };
const wanted = new Set<string>();
const db = {
  readVersesByRefs: async (refs: Row[]) => refs.flatMap(r => byRef.get(keyOf(r)) || []),
  readOriginalWords: async (refs: Row[]) => {
    const want = new Set(refs.map(keyOf));
    for (const r of want) wanted.add(r);
    return (words.original_words as Row[]).filter(w => want.has(keyOf(w)));
  },
  readLexiconWords: async (codes: string[]) => (words.lexicon_words as Row[]).filter(l => codes.includes(String(l.strongs_number).toUpperCase())),
};

const cases = loadCases();
const refsOnly = argv.includes('--refs');
const live = argv.includes('--live');
assert([refsOnly, live, argv.includes('--walk')].filter(Boolean).length === 1, 'one of --refs, --walk and --live');
const rep = Number(arg('--rep') || 1);
const cap = Number(arg('--cap') || 3);
const prior = Number(arg('--prior-spent') || 0);
assert(cap > 0 && prior >= 0 && Number.isInteger(rep) && rep > 0, 'the money stop or the round');
const outDir = path.resolve(arg('--out') || path.join(HERE, 'raw'));

let transport: { call: (req: unknown) => Promise<Row> } | null = null;
if (live) {
  const openai = (process.env.OPENAI_API_KEY || '').trim();
  const zai = (process.env.Z_ai_API_KEY || process.env.Z_AI_API_KEY || process.env.ZAI_API_KEY || '').trim();
  assert(openai.length >= 20 && zai.length >= 20, 'an OpenAI key and a z.ai key are needed in the environment; nothing was paid');
  const { createLiveLlmTransport } = await engine('orchestrator/transports.ts');
  const { createNodeLongTimeoutFetch } = await load('vercel-dashboard/lib/vercel_adapter.ts');
  transport = createLiveLlmTransport({
    endpoints: {
      openai: { apiKey: openai, url: 'https://api.openai.com/v1/chat/completions' },
      zai: { apiKey: zai, url: 'https://api.z.ai/api/paas/v4/chat/completions' },
    },
    fetchImpl: createNodeLongTimeoutFetch(),
    maxTries: 2,
    waitBetweenTriesMs: 5_000,
  });
  fs.mkdirSync(outDir, { recursive: true });
}

const made = JSON.stringify({
  fault: 'walk', affirms: 'walk', answer: 'SHOWN', needs: 'NOTHING', part: 'NONE',
  layers: { l1: 'a verse', l2: 'a word', l3: 'another verse', links: { l1: 'It leads to it.', l2: 'It leads to it.', l3: 'It leads to it.' }, l4: 'walk' },
});
const LAYERS_LEFT_OUT = JSON.stringify({ fault: 'walk', affirms: 'walk', answer: 'SHOWN', needs: 'NOTHING', part: 'NONE' });
let spent = 0;
let held = 0;
const printed: string[] = [];
const sent = new Map<string, Promise<Row>>();
const priceOf = (model: string) => PRICE[model.split('/').pop()!];
const mostUsd = (req: Row): number => {
  const chars = (req.messages as Row[]).reduce((n, m) => n + String(m.content).length, 0);
  return ((chars / 2.5) * priceOf(req.model).input + Number(req.max_tokens) * priceOf(req.model).output) / 1e6;
};
/** One call by its whole request and its round, so that the same posture is signed and paid once. */
const llm = {
  call: (req: Row): Promise<Row> => {
    assert(priceOf(req.model), `no price for ${req.model}`);
    for (const c of cases) assert(!(req.messages as Row[]).some(m => String(m.content).includes(c.id)), `${c.id}: its id stands in a request`);
    const posture = /POSTURE/.test(req.stage);
    const tag = `${req.seat}_${posture ? 'posture' : 'ask'}_r${rep}_${md5(JSON.stringify([req.model, req.messages]))}`;
    if (!sent.has(tag)) sent.set(tag, askOnce(req, tag, posture));
    return sent.get(tag)!;
  },
};
async function askOnce(req: Row, tag: string, posture: boolean): Promise<Row> {
  if (!live) {
    if (!posture) printed.push(`\n\n######## ${req.seat} (${req.model})\n${(req.messages as Row[]).map(m => `### ${m.role}\n${m.content}`).join('\n\n')}`);
    // In the walk the first reply to each page leaves the layers out, so that the second ask is walked too.
    const text = posture ? `R1. read\n${READER_POSTURE_ACCEPT_LINE}` : (req.messages as Row[]).some(m => String(m.content).startsWith('MISSING FROM YOUR ANSWER')) ? made : LAYERS_LEFT_OUT;
    return { text, prompt_tokens: 1, completion_tokens: 1 };
  }
  const file = path.join(outDir, `${tag}.raw.json`);
  if (fs.existsSync(file)) {
    const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    spent += kept.usd;
    if (kept.error) throw new Error(kept.error);
    return kept.res;
  }
  const most = mostUsd(req);
  if (prior + spent + held + most > cap) throw new Error(`MONEY STOP: ${(prior + spent).toFixed(4)} spent, up to ${(held + most).toFixed(4)} more, stop ${cap}`);
  held += most;
  let res: Row = {};
  let error: string | null = null;
  const from = Date.now();
  try {
    res = await transport!.call(req);
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  const [input, cached, output] = [res.prompt_tokens, res.cache_read_tokens, res.completion_tokens].map(n => Number(n || 0));
  const p = priceOf(req.model);
  // A call that failed is booked at the most it could cost.
  const usd = error ? most : ((input - cached) * p.input + cached * p.cached + output * p.output) / 1e6;
  held -= most;
  spent += usd;
  fs.writeFileSync(file, JSON.stringify({ tag, seat: req.seat, model: req.model, ms: Date.now() - from, usd, error, messages: req.messages, res }, null, 1));
  if (error) throw new Error(error);
  return res;
}

const report: Row[] = [];
async function runCase(c: Case): Promise<void> {
  const { cp, dash, answers } = stateOf(c);
  const out = await checkOverrides({ cp, dash, answers, role: 'judge', model: 'test', stage: 'TWO_APPROVERS_TEST', transports: { llm, db }, costs: [] });
  const a = out.answers[0];
  const i = a.counts[0];
  report.push({
    id: c.id,
    kind: c.kind,
    side: c.side,
    form: (i.checks || []).length === 0 ? a.override_ground_note || i.note || 'not asked' : 'whole',
    outcome: i.outcome,
    concede: a.override_ground_status === 'GROUND SHOWN' ? 'falls' : 'stands',
    approvers: (i.checks || []).map((k: Row) => ({ who: k.checker_name, answer: k.answer, reason: k.reason, needs: k.needs, part: k.part, fault: k.fault, affirms: k.affirms, layers: k.layers })),
  });
}
const queue = [...cases];
await Promise.all(Array.from({ length: live ? 4 : 1 }, async () => {
  for (let c = queue.shift(); c; c = queue.shift()) await runCase(c);
}));
report.sort((a, b) => cases.findIndex(c => c.id === a.id) - cases.findIndex(c => c.id === b.id));

if (refsOnly) {
  console.log(JSON.stringify([...wanted].sort()));
  process.exit(0);
}
const without = [...wanted].filter(r => !(words.refs as string[]).includes(r));
assert(!live || without.length === 0, `no words were read for ${without.join(', ')}`);
if (arg('--print')) fs.writeFileSync(path.resolve(arg('--print')!), printed.join(''));
if (live) fs.writeFileSync(path.join(outDir, `result_r${rep}.json`), JSON.stringify(report, null, 1));
for (const r of report) {
  console.log(`${r.id} | ${r.kind} | ${r.side} | ${r.outcome} | ${r.approvers.map((k: Row) => `${k.who}: ${k.answer}${k.answer === 'NOT CHECKED' ? ` (${k.reason})` : ''}`).join(' | ') || `NOT ASKED: ${r.form}`}`);
}
console.log(JSON.stringify({
  mode: live ? 'LIVE' : 'WALK',
  engine: execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  cases: cases.length,
  not_asked_for_form: report.filter(r => r.approvers.length === 0).map(r => r.id),
  verses_without_words: without,
  requests: sent.size,
  spent_usd: Number(spent.toFixed(4)),
  cap_usd: cap,
}, null, 1));
