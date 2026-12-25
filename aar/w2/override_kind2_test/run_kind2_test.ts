#!/usr/bin/env node
/**
 * PAID TEST: THE CHECK OF AN OVERRIDE WHERE THE ENTRY NAMES NO FACT (KIND 2: A SIDE'S OWN PLAIN WORDS).
 * Words: W1, git 1e8468707, fairjudge/w1/override/override_kind2_own_words_w1_d3.md. It waits for his yes.
 * Terra 6.1 alone, each case three times, each reply in a conversation of its own after the signed posture.
 * The verses, the word sheet and READ WITH IT are built by the engine's own code (core/override_ground_checker.ts), as
 * they are for kind 1.
 *
 *   --cases <file>    the cases (README.md shows the form). No key and no note of a case is sent.
 *   --refs            free: prints the verses whose words must be read from the database into inputs/word_rows.json
 *   --walk            free: builds every request, answers it with a made reply, prints price and stops
 *   --print <file>    with --walk: writes every request whole, for the readers of the test
 *   --live            paid: needs OPENAI_API_KEY in the environment
 *   --cap <usd>       the money stop, 1.00 unless given; --prior-spent <usd> counts toward it
 *
 * Each raw reply is saved before it is read, and a saved reply is never asked or paid again.
 * No verdict, count or mark is written.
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
const WT = arg('--wt');
assert(WT, '--wt <engine worktree of the override check> is needed');
const ENGINE = path.join(path.resolve(WT), 'supabase/functions/debate-engine-ts');
const engine = (file: string) => import(pathToFileURL(path.join(ENGINE, file)).href);

// The reader's posture as it is on the live version.
process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = 'true';
const { buildOverrideCheckUserPrompt } = await engine('core/override_ground_checker.ts');
const { getEffectiveReaderPosturePrompt, checkReaderPostureReply, READER_POSTURE_ACCEPT_LINE } = await engine('core/bad_testimony_dashboard.ts');
const { extractAllCanonicalKjvRefs, e4lCanonDbBook } = await engine('core/panel_pipeline.ts');
const { coerceLinksToObject, isSubstantiveLinkValue } = await engine('core/readers_layers_rule.ts');

const REPS = 3;
const MODEL = 'gpt-6.1-terra';
const PRICE = { input: 1.0, cached: 0.05, output: 5.0 };
const WORDS = { commit: '1e8468707', file: 'fairjudge/w1/override/override_kind2_own_words_w1_d3.md', md5: '765d90b275e443caa8920bfdf180e5fc' };
const md5 = (s: string): string => crypto.createHash('md5').update(s, 'utf8').digest('hex');

/**
 * Section 2 of the words, whole, and the form of section 3. The form is draft 9's, with `affirms` in place of `names` and
 * without `other`, which section 3 does not name. Its places for the layers follow section 3 for NOT ITS OWN; for
 * NOT AGAINST the file gives none, and they stand here as W2 PROPOSES THEM, for W1 to word.
 */
const FORM = [
  'Return strict JSON and nothing else:',
  '{"affirms":"<what the keystone affirms, in its words; then what the line affirms, in its words>","answer":"SHOWN|NOT SHOWN","needs":"<what the rows need beyond their own words, or NOTHING>","part":"<the words of the line or of the keystone that no row leads to, copied, or NONE>","layers":{"l1":"<for NOT ITS OWN: the verse the line speaks on, whole; for NOT AGAINST: one of the rows laid, whole, or, where no row is laid, the verse the line speaks on, whole>","l2":"<the word of the `l1` verse that your answer turns on, with its gloss>","l3":"<the other rows you weighed, whole; where there is no other row, a verse under READ WITH IT that bears on your answer, whole>","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your answer and why, at most 130 characters; for NOT ITS OWN it says whose words they are>"}}',
].join('\n');

function systemPrompt(): string {
  const file = execFileSync('git', ['-C', path.resolve(WT), 'show', `${WORDS.commit}:${WORDS.file}`], { encoding: 'utf8' });
  assert.equal(md5(file), WORDS.md5, 'the words are not those of the agreed file');
  const from = file.indexOf('```\n', file.indexOf('## 2. To the two checkers')) + 4;
  return `${file.slice(from, file.indexOf('\n```', from))}\n${FORM}`;
}

type Ground = 'NOT ITS OWN' | 'NOT AGAINST';
interface Case {
  id: string;
  topic: string;
  side: 'DEFENDER' | 'CHALLENGER';
  side_answer: string;
  other_side_answer: string;
  /** The keystone, whole. */
  keystone: string;
  /** The entered line, and the whole paragraph of its round in which it stands. */
  round: string;
  line: string;
  paragraph: string;
  ground: Ground;
  shown: Array<{ row: string; words: string; link: string }>;
}
type Row = Record<string, unknown>;
type Turn = { role: 'system' | 'user' | 'assistant'; content: string };

const refsIn = (s: string): string[] =>
  extractAllCanonicalKjvRefs(s).map((r: { book: string; chapter: number; verse: number }) => `${e4lCanonDbBook(r.book) || r.book} ${r.chapter}:${r.verse}`);

function loadCases(): Case[] {
  const file = arg('--cases');
  assert(file, '--cases <file> is needed');
  const parsed = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const cases = (Array.isArray(parsed) ? parsed : parsed.cases) as Case[];
  assert(cases.length > 0, 'no cases');
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length, 'two cases have one id');
  for (const c of cases) {
    for (const k of ['id', 'topic', 'side_answer', 'other_side_answer', 'keystone', 'round', 'line', 'paragraph'] as const) {
      assert(String(c[k] || '').trim(), `${c.id}: ${k} is missing`);
    }
    assert(c.side === 'DEFENDER' || c.side === 'CHALLENGER', `${c.id}: side`);
    assert(new RegExp(c.side === 'DEFENDER' ? '^CR[1-4]$' : '^DR[1-4]$').test(c.round), `${c.id}: ${c.round} is no round of the ${c.side}`);
    assert(c.ground === 'NOT ITS OWN' || c.ground === 'NOT AGAINST', `${c.id}: ground`);
    assert(c.paragraph.includes(c.line), `${c.id}: the line does not stand in the paragraph`);
    assert(Array.isArray(c.shown) && c.shown.length > 0 && c.shown.every(s => s.row && s.words && s.link), `${c.id}: shown`);
  }
  return cases;
}

/** The verses served whole: those the line names, then those of `shown`, then those of the paragraph and the keystone. */
const versesOf = (c: Case): string[] => [
  ...new Set([...refsIn(c.line), ...c.shown.flatMap(s => refsIn(s.row)), ...refsIn(c.paragraph), ...refsIn(c.keystone)]),
];

const kjv: Row[] = (JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'inputs/kjv_verses.json.gz'))).toString('utf8')) as Array<[string, number, number, string]>).map(
  ([book, chapter, verse, text]) => ({ book, chapter, verse, text }),
);
assert(Array.isArray(kjv) && kjv.length > 31000, 'the KJV file is not whole');

function requestOf(c: Case, words: { original_words: Row[]; lexicon_words: Row[] }): { text: string; held: { l2: boolean; l3: boolean } } {
  const verses = versesOf(c);
  assert(verses.length > 0, `${c.id}: no verse is named in the line, in \`shown\` or in the keystone`);
  const known = new Set(kjv.map(r => `${r.book} ${r.chapter}:${r.verse}`));
  for (const v of verses) assert(known.has(v), `${c.id}: ${v} is not in the King James text`);
  // The engine's builder for kind 1 lays the verses, READ WITH IT and the word sheet; the head is that of kind 2.
  const built = buildOverrideCheckUserPrompt(
    { topic: '', side: c.side, sideAnswer: '', otherSideAnswer: '', enteredLine: '', affirmed: [], facts: [], ground: 'ROWS', shown: [], verses },
    { kjv, ...words },
  );
  const heading = 'EACH VERSE IN SHOWN (WHOLE):';
  assert.equal(built.text.split(heading).length, 2);
  const text = [
    `TOPIC: ${c.topic}`,
    `SIDE: ${c.side}`,
    `SIDE'S OWN ANSWER TO THE TOPIC: ${c.side_answer}`,
    `OTHER SIDE'S ANSWER TO THE TOPIC: ${c.other_side_answer}`,
    '',
    "THAT SIDE'S KEYSTONE (WHOLE):",
    c.keystone,
    '',
    'ENTERED LINE (WHOLE):',
    `[${c.round}] ${c.line}`,
    '',
    'THE PARAGRAPH IN WHICH IT STANDS (WHOLE):',
    c.paragraph,
    '',
    `GROUND: ${c.ground}`,
    '',
    'SHOWN:',
    ...c.shown.map((s, i) => `${i + 1}. row: ${s.row}\n   words: "${s.words}"\n   link: ${s.link}`),
    '',
    'EACH VERSE NAMED ABOVE (WHOLE):',
    built.text.split(`${heading}\n`)[1],
  ].join('\n');
  assert(!text.includes(c.id), `${c.id}: its id stands in the request`);
  return { text, held: { l2: built.held.l2, l3: true } };
}

const MARKED = /^(?:NOT\s+LAID|NONE|N\/A|NULL|NOT\s+(?:APPLICABLE|GIVEN|PROVIDED|SUPPLIED|CITED|NEEDED|REQUIRED)|NO\s+(?:WORD|ORIGINAL|LEXICON|L2))\b/i;

/** What is missing from a reply, in the words of draft 9; never which answer is right. */
function missingFrom(raw: string, held: { l2: boolean }): string[] {
  if (!raw.trim()) return ['a valid JSON answer'];
  let o: Row;
  try {
    o = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch {
    return ['valid JSON'];
  }
  const out: string[] = [];
  if (!String(o.affirms || '').trim()) out.push('affirms (what the keystone affirms, then what the line affirms)');
  if (!['SHOWN', 'NOT SHOWN'].includes(String(o.answer || '').trim().toUpperCase())) out.push('answer (SHOWN or NOT SHOWN)');
  const layers = o.layers && typeof o.layers === 'object' && !Array.isArray(o.layers) ? (o.layers as Row) : null;
  if (!layers) return [...out, 'layers (l1, l2, l3, links, l4)'];
  const links = coerceLinksToObject(layers.links) || {};
  const ask = {
    l1: 'layers.l1',
    l2: 'layers.l2 (the word of the verse your answer turns on, with its gloss)',
    l3: 'layers.l3 (another row, or a verse under READ WITH IT that bears on your answer, whole)',
  };
  for (const k of ['l1', 'l2', 'l3'] as const) {
    const v = String(layers[k] || '').trim();
    if (k === 'l2' && v && MARKED.test(v) && !held.l2) continue;
    if (!v || MARKED.test(v)) out.push(ask[k]);
    else if (!isSubstantiveLinkValue(String(links[k] || '').trim())) out.push(`layers.links.${k}`);
  }
  if (!String(layers.l4 || '').trim()) out.push('layers.l4');
  return out;
}
const askAgain = (missing: string[]): string => `MISSING FROM YOUR ANSWER: ${missing.join('; ')}. Answer again, whole, in the same form.`;

const tokens = (messages: Turn[]): number => Math.ceil((messages.reduce((n, m) => n + m.content.length, 0) / 3.2) * 1.25) + 128;
const mostUsd = (messages: Turn[], out: number): number => (tokens(messages) * PRICE.input + out * PRICE.output) / 1e6;

const cases = loadCases();
if (argv.includes('--refs')) {
  console.log(JSON.stringify([...new Set(cases.flatMap(versesOf))].sort()));
  process.exit(0);
}
const live = argv.includes('--live');
assert(live !== argv.includes('--walk'), 'one of --walk and --live');
const system = systemPrompt();
const posture: string = getEffectiveReaderPosturePrompt(true, []);
assert(posture.includes('and give the layers of your decision.'), 'the posture is not the live one');

const words = JSON.parse(fs.readFileSync(path.resolve(arg('--word-rows') || path.join(HERE, 'inputs/word_rows.json')), 'utf8'));
const read = new Set((words.original_words as Row[]).map(w => `${w.book} ${w.chapter}:${w.verse}`));
const without = [...new Set(cases.flatMap(versesOf))].filter(v => !read.has(v));
assert(without.length === 0 || argv.includes('--walk'), `no words were read for ${without.join(', ')}`);

const glossed = (words.lexicon_words as Row[]).filter(l => String(l.anchor_gloss || '').trim()).length;
assert(!live || glossed * 2 > words.lexicon_words.length, 'the lexicon rows hold no glosses');

const requests = cases.map(c => ({ c, ...requestOf(c, words) }));
const cap = Number(arg('--cap') || 1);
const prior = Number(arg('--prior-spent') || 0);
assert(cap > 0 && prior >= 0, 'the money stop');
const chars = requests.reduce((n, r) => n + system.length + posture.length + r.text.length, 0);
console.log(
  JSON.stringify(
    {
      mode: live ? 'LIVE' : 'WALK',
      engine: execFileSync('git', ['-C', path.resolve(WT), 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      system_prompt_md5: md5(system),
      cases: cases.length,
      replies: cases.length * REPS,
      verses_without_words: without,
      // From the stored replies of draft 9: input as read by the provider, about 620 tokens of answer.
      estimate_usd: Number((((chars / 3.6) * REPS * PRICE.input + cases.length * REPS * 1000 * PRICE.output) / 1e6).toFixed(3)),
      most_usd_without_second_asks: Number(requests.reduce((n, r) => n + REPS * mostUsd([{ role: 'system', content: system + posture + r.text }], 4096), 0).toFixed(3)),
      cap_usd: cap,
    },
    null,
    2,
  ),
);
if (arg('--print')) {
  fs.writeFileSync(path.resolve(arg('--print')!), [`SYSTEM:\n${system}`, ...requests.map(r => `\n\n######## ${r.c.id}\n${r.text}`)].join(''));
}

const outDir = path.resolve(arg('--out') || path.join(HERE, 'raw'));
let spent = 0;
let transport: { call: (req: unknown) => Promise<Row> } | null = null;
if (live) {
  const key = (process.env.OPENAI_API_KEY || '').trim();
  assert(key.length >= 20, 'OPENAI_API_KEY is not in the environment');
  const { createLiveLlmTransport } = await engine('orchestrator/transports.ts');
  const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(path.resolve(WT), 'vercel-dashboard/lib/vercel_adapter.ts')).href);
  transport = createLiveLlmTransport({
    endpoints: { openai: { apiKey: key, url: 'https://api.openai.com/v1/chat/completions' } },
    fetchImpl: createNodeLongTimeoutFetch(),
    maxTries: 2,
    waitBetweenTriesMs: 5_000,
  });
}
if (live) fs.mkdirSync(outDir, { recursive: true });

async function ask(tag: string, messages: Turn[], maxTokens: number, json: boolean, made: () => string): Promise<string> {
  if (!live) return made();
  const file = path.join(outDir, `${tag}.raw.json`);
  if (fs.existsSync(file)) {
    const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(kept.request_md5, md5(JSON.stringify(messages)), `${tag}: the saved reply belongs to another request`);
    spent += kept.usd;
    return kept.raw_text;
  }
  const most = mostUsd(messages, maxTokens);
  assert(prior + spent + most <= cap, `MONEY STOP before ${tag}: ${(prior + spent).toFixed(4)} spent, up to ${most.toFixed(4)} more, stop ${cap}`);
  let res: Row = {};
  let error: string | null = null;
  try {
    res = await transport!.call({
      stage: 'OVERRIDE_KIND2_TEST',
      seat: 'terra',
      fam: 'openai',
      model: MODEL,
      messages,
      max_tokens: maxTokens,
      timeout_ms: 180_000,
      ...(json ? { extra_body: { response_format: { type: 'json_object' } } } : {}),
    });
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  const [input, cached, output] = [res.prompt_tokens, res.cache_read_tokens, res.completion_tokens].map(n => Number(n || 0));
  // A call that failed is booked at the most it could cost.
  const usd = error ? most : ((input - cached) * PRICE.input + cached * PRICE.cached + output * PRICE.output) / 1e6;
  const raw_text = String(res.text || '');
  fs.writeFileSync(file, JSON.stringify({ tag, model: MODEL, request_md5: md5(JSON.stringify(messages)), raw_text, input, cached, output, finish_reason: res.finish_reason ?? null, usd, error }, null, 2));
  spent += usd;
  if (error && /\b(?:HTTP 40[123]|unauthorized|forbidden|invalid_api_key|insufficient_quota|billing)\b/i.test(error)) throw new Error(`${tag}: ${error}`);
  return raw_text;
}

const signing: Turn = { role: 'user', content: posture };
let signed: Turn[] = [];
for (const n of [1, 2]) {
  const reply = await ask(`posture_a${n}`, [signing], 2048, false, () => READER_POSTURE_ACCEPT_LINE);
  if (checkReaderPostureReply(reply).placed) {
    signed = [signing, { role: 'assistant', content: reply }];
    break;
  }
}
assert(signed.length === 2, 'the posture was not signed');

const madeReply = JSON.stringify({
  affirms: 'walk', answer: 'SHOWN', needs: 'NOTHING', part: 'NONE',
  layers: { l1: 'a verse', l2: 'a word', l3: 'another verse', links: { l1: 'it leads to it', l2: 'it leads to it', l3: 'it leads to it' }, l4: 'walk' },
});
let second = 0;
const unfinished: string[] = [];
for (let rep = 1; rep <= REPS; rep++) {
  for (const { c, text, held } of requests) {
    const head: Turn[] = [{ role: 'system', content: system }, ...signed, { role: 'user', content: text }];
    const tag = `${c.id.toLowerCase()}_r${rep}`;
    // In the walk the first reply of each case leaves `affirms` out, so that the second ask is walked too.
    const reply = await ask(`${tag}_a1`, head, 4096, true, () => (rep === 1 ? madeReply.replace('"affirms":"walk",', '') : madeReply));
    const missing = missingFrom(reply, held);
    if (missing.length === 0) continue;
    second++;
    const again: Turn[] = reply.trim()
      ? [...head, { role: 'assistant', content: reply }, { role: 'user', content: askAgain(missing) }]
      : [...head.slice(0, -1), { role: 'user', content: `${text}\n\n${askAgain(missing)}` }];
    const last = missingFrom(await ask(`${tag}_a2`, again, 4096, true, () => madeReply), held);
    if (last.length > 0) unfinished.push(tag);
  }
}
console.log(JSON.stringify({ done: true, second_asks: second, still_unfinished: unfinished, spent_usd: Number(spent.toFixed(6)), out: live ? outDir : null }, null, 2));
