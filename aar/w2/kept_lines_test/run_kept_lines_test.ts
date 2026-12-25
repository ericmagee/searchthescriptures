#!/usr/bin/env node
/**
 * PAID TEST: DO THE LINES A SIDE STILL HOLDS, READ TOGETHER, NEED A FACT THAT NO KEPT LINE AND NO ROW STATES?
 * Words: W1, inputs/words.txt, compared with the md5 of the Wall post named in WORDS. Both sides are asked alike.
 * Two Terra 6.1 readers, C and D, each in a conversation of its own after the signed posture. Then, with --sort,
 * each fact that a reader names goes through the live sort of facts (ORDER7_V2_SORT), both readers again.
 *
 *   --wt <dir>        the engine worktree
 *   --cases <file>    the cases (README.md shows the form). No key and no note of a case is sent.
 *   --refs            free: prints the verses and words that inputs/words.json.gz still lacks
 *   --walk            free: builds every request, answers it with a made reply, prints the price
 *   --print <file>    with --walk: writes every request whole, for the readers of the test
 *   --live            paid: needs OPENAI_API_KEY in the environment; --expected-sha names the engine commit
 *   --trials <n>      replies of each reader for a case, 1 unless given, at most 3
 *   --cap <usd>       the money stop, needed for --live; --prior-spent <usd> counts toward it
 *
 * Each raw reply is saved before it is read, and a saved reply is never asked or paid again.
 * Code says what it finds in a reply (quotes, layers, the same fact); it marks no reply right or wrong.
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
const engine = (file: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', file)).href);
const md5 = (s: string): string => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const unzip = (f: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, f))).toString('utf8'));

/** The text under test and the Wall post that holds it. */
const WORDS = { wall: 18764, md5: 'c12d963307ed11b0ffeac7367c86e015' };

Object.assign(process.env, { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true', ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true' });
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
putBuildsToWork(process.env);
const dash = await engine('core/bad_testimony_dashboard.ts');
const { CHAPTER2_LAYER4_RULE_VERBATIM } = await engine('core/prompt_rules.ts');
const { extractAllCanonicalKjvRefs, e4lCanonDbBook } = await engine('core/panel_pipeline.ts');
const { coerceLinksToObject, isSubstantiveLinkValue } = await engine('core/readers_layers_rule.ts');
const { fourLayersMessages } = await engine('orchestrator/four_layers_request.ts');

const MODEL = 'gpt-6.1-terra';
const PRICE = { input: 1.0, cached: 0.05, output: 5.0 };
const MAX_OUT = 8192;
const READERS = ['C', 'D'] as const;
const TRIALS = Number(arg('--trials') || 1);
assert([1, 2, 3].includes(TRIALS), '--trials 1..3');

type Row = Record<string, unknown>;
type Turn = { role: 'system' | 'user' | 'assistant'; content: string };
interface Case {
  id: string;
  topic: string;
  side: 'DEFENDER' | 'CHALLENGER';
  /** The keystone as declared in Round 1, whole. */
  keystone: { round: string; text: string };
  /** `first`, `second` or `third`: the rounds of that debate; or the rounds themselves, for a made case. */
  rounds: string | Record<string, string>;
}

const text2 = fs.readFileSync(path.join(HERE, 'inputs/words.txt'), 'utf8').trim();
assert.equal(md5(text2), WORDS.md5, 'the words are not those of the Wall post');
const twoLines = String(dash.ORDER7_V2_KEYSTONE_SYSTEM_PROMPT).split('\n').slice(0, 2);
const SYSTEM = [
  ...twoLines,
  text2,
  'Then the four layers of your answer. `l1`, one verse, whole; `l2`, the Hebrew or Greek of that verse; `l3`, supporting verses, whole; ' +
    `${dash.ORDER7_LINKS_RULE_LINE} \`l4\`, your answer. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.`,
  'Return strict JSON and nothing else: {"needs":"YES|NO","fact":"<one sentence, or NONE>","person":"<the name alone, or NONE>","of":"<the name alone, or NONE>","statements":[{"round":"<CR1..CR4 or DR1..DR4>","words":"<copied>"},{"round":"...","words":"..."}],"rows":["<reference>"],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}',
].join('\n');

const DEBATES: Record<string, () => Record<string, string>> = {
  first: () => unzip('../circular_checks_test/inputs/first_debate.json.gz').rounds,
  second: () => unzip('../break_rule_test/inputs/second_debate.json.gz').cp.rounds,
  third: () => unzip('../circular_checks_test/inputs/third_debate.json.gz').rounds,
};
const debates = new Map<string, Record<string, string>>();
const roundsOf = (c: Case): Record<string, string> => {
  if (typeof c.rounds !== 'string') return c.rounds;
  assert(DEBATES[c.rounds], `${c.id}: no debate ${c.rounds}`);
  if (!debates.has(c.rounds)) debates.set(c.rounds, DEBATES[c.rounds]());
  return debates.get(c.rounds)!;
};
const letter = (c: Case): string => (c.side === 'DEFENDER' ? 'CR' : 'DR');
const ownRounds = (c: Case): string[] => [1, 2, 3, 4].map(n => `${letter(c)}${n}`).filter(k => String(roundsOf(c)[k] || '').trim());
/** The words alone: quotation marks, stars and white space do not count. */
const bare = (s: unknown): string => String(s ?? '').replace(/[*_`"'\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();

const KJV = new Map<string, string>();
for (const [book, chapter, verse, text] of unzip('../whole_sheet_test/inputs/kjv_verses.json.gz') as Array<[string, number, number, string]>) KJV.set(`${book} ${chapter}:${verse}`, text);
assert(KJV.size > 31000, 'the KJV file is not whole');
const refsIn = (s: string): string[] => [
  ...new Set<string>(extractAllCanonicalKjvRefs(s).map((r: any) => `${e4lCanonDbBook(r.book) || r.book} ${r.chapter}:${r.verse}`)),
].filter(r => KJV.has(r));

function loadCases(): Case[] {
  assert(arg('--cases'), '--cases <file> is needed');
  const parsed = JSON.parse(fs.readFileSync(path.resolve(arg('--cases')!), 'utf8'));
  const cases = (Array.isArray(parsed) ? parsed : parsed.cases) as Case[];
  assert(cases.length > 0, 'no cases');
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length, 'two cases have one id');
  for (const c of cases) {
    assert(c.side === 'DEFENDER' || c.side === 'CHALLENGER', `${c.id}: side`);
    assert(String(c.topic || '').trim() && c.keystone, `${c.id}: topic or keystone missing`);
    for (const l of [c.keystone]) {
      assert(ownRounds(c).includes(l.round), `${c.id}: ${l.round} is no round of the ${c.side}`);
      assert(bare(roundsOf(c)[l.round]).includes(bare(l.text)), `${c.id}: not found in ${l.round}: ${l.text.slice(0, 80)}`);
    }
  }
  return cases;
}

/** Two messages: the record, the same for each case of one side of one debate, so that the provider serves it from its cache; then its keystone. */
function requestOf(c: Case): string[] {
  const rounds = roundsOf(c);
  const laid = refsIn(Object.keys(rounds).filter(k => /^[CD]R[1-4]$/.test(k)).sort((a, b) => a.slice(2).localeCompare(b.slice(2)) || a.localeCompare(b)).map(k => rounds[k]).join('\n'));
  const record = [
    `TOPIC: ${c.topic}`,
    `SIDE: ${c.side}`,
    '',
    'ITS ROUNDS (WHOLE):',
    ...ownRounds(c).flatMap(k => [`[${k}]`, rounds[k].trim(), '']),
    'ROWS LAID IN THE DEBATE BY EITHER SIDE, WHOLE, FROM THE KING JAMES TEXT:',
    ...laid.map(r => `${r} "${KJV.get(r)}"`),
  ].join('\n');
  const lines = ['ITS KEYSTONE:', `[${c.keystone.round}] ${c.keystone.text}`].join('\n');
  assert(!`${record}${lines}`.includes(c.id), `${c.id}: its id stands in the request`);
  return [record, lines];
}

// The rows of the database that the served sheet needs.
const wordsFile = 'inputs/words.json.gz';
const words = fs.existsSync(path.join(HERE, wordsFile)) ? unzip(wordsFile) : unzip('../break_rule_test/inputs/words.json.gz');
const lacking = { verses: new Set<string>(), numbers: new Set<string>() };
const db: any = {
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

const MARKED = /^(?:NOT\s+LAID|NONE|N\/A|NULL|NO\s+(?:VERSE|WORD))\b/i;
function read(raw: string): Row | null {
  try {
    return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
}
/** What is missing from a reply; never which answer is right. */
function missingFrom(o: Row | null): string[] {
  if (!o) return ['valid JSON'];
  const out: string[] = [];
  const needs = String(o.needs || '').trim().toUpperCase();
  if (needs !== 'YES' && needs !== 'NO') out.push('needs (YES or NO)');
  if (needs === 'YES') {
    for (const k of ['fact', 'person', 'of']) if (!String(o[k] || '').trim()) out.push(k);
    if (!Array.isArray(o.statements) || o.statements.length !== 2 || o.statements.some((l: any) => !String(l?.words || '').trim())) out.push('statements (two, each copied with its round tag)');
  }
  const ly = (o.layers && typeof o.layers === 'object' ? o.layers : {}) as Row;
  const links = coerceLinksToObject(ly.links) || {};
  for (const k of ['l1', 'l2', 'l3', 'l4']) if (!String(ly[k] || '').trim() || MARKED.test(String(ly[k]).trim())) out.push(`layers.${k}`);
  if (['l1', 'l2', 'l3'].filter(k => isSubstantiveLinkValue(String(links[k] || '').trim())).length < 2) out.push('layers.links (at least two)');
  return out;
}
const askAgain = (missing: string[]): string => `MISSING FROM YOUR ANSWER: ${missing.join('; ')}. Answer again, whole, in the same form.`;

const kjvBare = [...KJV].map(([ref, text]) => [ref, bare(text).replace(/[\[\]]/g, '')] as const);
/** What code can settle about one reply: whether each statement stands in its round, in the last one or an earlier one, and whether it is a row in the row's own words. */
function found(c: Case, o: Row | null): Row {
  const last = ownRounds(c).at(-1);
  return {
    statements: ((Array.isArray(o?.statements) ? o!.statements : []) as any[]).map(l => {
      const round = String(l?.round || '').replace(/[^CDR1-4]/g, '');
      const q = bare(l?.words);
      const where = ownRounds(c).filter(k => q && bare(roundsOf(c)[k]).includes(q));
      const words = q.replace(/[\[\]]/g, '').replace(/[.,;:]+$/, '');
      return { round, found_in: where, ok: where.includes(round), in_last_round: where.includes(last!), row_in_its_own_words: words.length > 11 ? kjvBare.find(([, t]) => t.includes(words))?.[0] ?? null : null };
    }),
  };
}

const cases = loadCases();
const posture: string = dash.getEffectiveReaderPosturePrompt(true, []);
const requests: Array<{ c: Case; text: string[] }> = cases.map(c => ({ c, text: requestOf(c) }));
const headOf = async (signed: Turn[], text: string[]): Promise<Turn[]> =>
  (await fourLayersMessages([{ role: 'system', content: SYSTEM }, ...signed, ...text.map(content => ({ role: 'user', content }))], db)) as Turn[];

const live = argv.includes('--live');
const sha = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (live) {
  assert.equal(sha, arg('--expected-sha'), 'A live start names the graded commit: --expected-sha <sha>');
  assert(arg('--cap'), 'A live start names its money stop: --cap <usd>');
}
const cap = Number(arg('--cap') || 0.6);
const prior = Number(arg('--prior-spent') || 0);
const signing: Turn = { role: 'user', content: posture };
const accept: Turn = { role: 'assistant', content: dash.READER_POSTURE_ACCEPT_LINE };
const built: Turn[][] = [];
for (const r of requests) built.push(await headOf([signing, accept], r.text));
if (argv.includes('--refs')) {
  console.log(JSON.stringify({ verses: [...lacking.verses].sort(), numbers: [...lacking.numbers].sort() }));
  process.exit(0);
}
assert(live !== argv.includes('--walk'), 'one of --walk and --live');
assert(!live || (lacking.verses.size === 0 && lacking.numbers.size === 0), 'the words file lacks rows: run --refs');
const seen = new Set<string>();
/** Characters that no earlier request of this list has sent: the rest can come from the provider's cache. */
const fresh = (m: Turn[]): number => m.reduce((n, x) => n + (seen.has(x.content) ? 0 : (seen.add(x.content), x.content.length)), 0);
const chars = (m: Turn[]): number => m.reduce((n, x) => n + x.content.length, 0);
const mostUsd = (m: Turn[], out: number): number => ((chars(m) / 3) * PRICE.input + out * PRICE.output) / 1e6;
const calls = cases.length * READERS.length * TRIALS;
console.log(JSON.stringify({
  mode: live ? 'LIVE' : 'WALK', engine: sha, words: `Wall ${WORDS.wall}`, system_md5: md5(SYSTEM), cases: cases.length, replies: calls,
  request_chars: Object.fromEntries(requests.map((r, i) => [r.c.id, chars(built[i])])),
  lacking: { verses: lacking.verses.size, numbers: lacking.numbers.size },
  // 3.6 characters a token and 1,500 tokens an answer: guesses from earlier replies of Terra 6.1. estimate_usd reckons nothing from the cache; estimate_cached_usd reckons every repeated message from it.
  estimate_usd: Number(((built.reduce((n, m) => n + chars(m), 0) / 3.6) * READERS.length * TRIALS * PRICE.input / 1e6 + (calls * 1500 * PRICE.output) / 1e6).toFixed(3)),
  estimate_cached_usd: Number((((built.reduce((n, m) => n + fresh(m), 0) * PRICE.input + (built.reduce((n, m) => n + chars(m), 0) * READERS.length * TRIALS) * PRICE.cached) / 3.6 + calls * 1500 * PRICE.output) / 1e6).toFixed(3)),
  cap_usd: cap,
}, null, 1));
if (arg('--print')) fs.writeFileSync(path.resolve(arg('--print')!), built.map((m, i) => `######## ${requests[i].c.id}\n${m.map(x => `[${x.role.toUpperCase()}]\n${x.content}`).join('\n\n')}`).join('\n\n\n'));

const outDir = path.resolve(arg('--out') || path.join(HERE, 'raw'));
let spent = 0;
let transport: { call: (req: unknown) => Promise<Row> } | null = null;
if (live) {
  const key = (process.env.OPENAI_API_KEY || '').trim();
  assert(key.length >= 20, 'OPENAI_API_KEY is not in the environment');
  const { createLiveLlmTransport } = await engine('orchestrator/transports.ts');
  const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);
  transport = createLiveLlmTransport({
    endpoints: { openai: { apiKey: key, url: 'https://api.openai.com/v1/chat/completions' } }, fetchImpl: createNodeLongTimeoutFetch(), maxTries: 1,
  });
  fs.mkdirSync(outDir, { recursive: true });
}

async function ask(tag: string, messages: Turn[], maxTokens: number, json: boolean, made: () => string): Promise<string> {
  if (!live) return made();
  const file = path.join(outDir, `${tag}.raw.json`);
  const request_md5 = md5(JSON.stringify(messages));
  if (fs.existsSync(file)) {
    const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(kept.request_md5, request_md5, `${tag}: the saved reply belongs to another request`);
    spent += kept.usd;
    return kept.raw_text;
  }
  const most = mostUsd(messages, maxTokens);
  assert(prior + spent + most <= cap, `MONEY STOP before ${tag}: ${(prior + spent).toFixed(4)} spent, up to ${most.toFixed(4)} more, stop ${cap}`);
  const save = (x: object) => fs.writeFileSync(file, JSON.stringify({ tag, model: MODEL, engine: sha, request_md5, ...x }, null, 1));
  save({ raw_text: '', usd: most, error: 'the call was out when the process ended' });
  let res: Row = {};
  let error: string | null = null;
  try {
    res = await transport!.call({
      stage: 'KEPT_LINES_TEST', seat: `terra-${tag.match(/_([CD])_/)?.[1] || 'C'}`, fam: 'openai', model: MODEL, messages, max_tokens: maxTokens, timeout_ms: 300_000,
      ...(json ? { extra_body: { response_format: { type: 'json_object' } } } : {}),
    });
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  const [input, cached, output] = [res.prompt_tokens, res.cache_read_tokens, res.completion_tokens].map(n => Number(n || 0));
  const usd = error ? most : ((input - cached) * PRICE.input + cached * PRICE.cached + output * PRICE.output) / 1e6;
  save({ raw_text: String(res.text || ''), input, cached, output, finish_reason: res.finish_reason ?? null, usd, error });
  spent += usd;
  console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${(prior + spent).toFixed(4)}`);
  if (error && /\b(?:40[123]|unauthorized|forbidden|invalid_api_key|insufficient_quota|billing)\b/i.test(error)) throw new Error(`${tag}: ${error}`);
  return String(res.text || '');
}

const signed: Record<string, Turn[]> = {};
for (const r of READERS) {
  for (const n of [1, 2]) {
    const reply = await ask(`posture_${r}_a${n}`, [signing], 2048, false, () => dash.READER_POSTURE_ACCEPT_LINE);
    if (!dash.checkReaderPostureReply(reply).placed) continue;
    signed[r] = [signing, { role: 'assistant', content: reply }];
    break;
  }
  assert(signed[r], `reader ${r} did not sign the posture`);
}

const layers = { l1: 'a verse', l2: 'a word', l3: 'another verse', links: { l1: 'it leads to it by its words', l2: 'it leads to it by its words', l3: 'it leads to it by its words' }, l4: 'made for the walk, no answer' };
/** The made reply of the walk: YES with the keystone copied twice. The first one leaves `person` out, so that the second ask is walked. */
const madeReply = (c: Case, whole: boolean): string =>
  JSON.stringify({ needs: 'YES', fact: 'Mary is of the seed of David.', ...(whole ? { person: 'Mary' } : {}), of: 'David', statements: [c.keystone, c.keystone].map(l => ({ round: l.round, words: l.text })), rows: ['Romans 1:3'], layers });

const replies: any[] = [];
for (let trial = 1; trial <= TRIALS; trial++) {
  for (const { c, text } of requests) {
    for (const reader of READERS) {
      const head = await headOf(signed[reader], text);
      const tag = `${c.id.toLowerCase().replace(/[^\w-]/g, '_')}_${reader}_t${trial}`;
      let raw = await ask(`${tag}_a1`, head, MAX_OUT, true, () => madeReply(c, reader === 'D'));
      const missing = missingFrom(read(raw));
      if (missing.length > 0) {
        const again: Turn[] = raw.trim() ? [...head, { role: 'assistant', content: raw }, { role: 'user', content: askAgain(missing) }] : head;
        raw = await ask(`${tag}_a2`, again, MAX_OUT, true, () => madeReply(c, true));
      }
      const o = read(raw);
      replies.push({ case: c.id, trial, reader, asked_again_for: missing, still_missing: missingFrom(o), ...(o || {}), code: found(c, o) });
    }
  }
}

if (argv.includes('--sort')) {
  const sortSystem: string = dash.getEffectiveOrder7SortSystemPrompt(true);
  for (const c of cases) {
    const facts = replies.filter(r => r.case === c.id && String(r.needs).toUpperCase() === 'YES' && r.still_missing.length === 0);
    if (facts.length === 0) continue;
    const once = [...new Map(facts.map(r => [String(r.fact), r])).values()];
    const { userPrompt, orderedFacts } = dash.buildUserPromptOrder7Sort(c.topic, once.map((r: any) => ({ side: c.side, fact: String(r.fact), reason: null })));
    for (const reader of READERS) {
      const raw = await ask(`${c.id.toLowerCase().replace(/[^\w-]/g, '_')}_sort_${reader}_a1`, [{ role: 'system', content: sortSystem }, ...signed[reader], { role: 'user', content: userPrompt }], MAX_OUT, true,
        () => JSON.stringify({ items: orderedFacts.map((f: any) => ({ num: f.num, sort: 'LINE', person: 'Mary', layers: { ...layers, l1: 'NOT LAID', l4: 'NOT LAID' }, note: 'walk' })) }));
      const items = dash.parseOrder7SortReply(read(raw));
      for (const r of facts) {
        const n = orderedFacts.find((f: any) => f.fact === String(r.fact).trim())?.num;
        const it = items.find((x: any) => x.num === n);
        (r.sort ||= {})[reader] = it ? { sort: it.sort, person: it.person } : 'NOT GIVEN';
      }
    }
  }
}

const plain = (s: unknown): string => bare(s).replace(/[^a-z0-9 ]/g, '');
const pairs = cases.flatMap(c => Array.from({ length: TRIALS }, (_, i) => {
  const [a, b] = READERS.map(x => replies.find(r => r.case === c.id && r.trial === i + 1 && r.reader === x));
  const yes = [a, b].map(r => String(r?.needs || '').toUpperCase() === 'YES' && r.still_missing.length === 0 && r.code.statements.every((q: any) => q.ok) && !r.code.statements.every((q: any) => q.row_in_its_own_words));
  return { case: c.id, trial: i + 1, C: a?.needs, D: b?.needs, both_yes_with_statements_found: yes[0] && yes[1], same_person_and_of: plain(a?.person) === plain(b?.person) && plain(a?.of) === plain(b?.of) };
}));
const report = { mode: live ? 'LIVE' : 'WALK', engine: sha, words: WORDS, pairs, replies, spent_usd: Number(spent.toFixed(6)) };
if (live) fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ done: true, pairs, second_asks: replies.filter(r => r.asked_again_for.length).length, spent_usd: report.spent_usd }, null, 1));
