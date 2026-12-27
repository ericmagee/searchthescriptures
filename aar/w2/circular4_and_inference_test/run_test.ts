#!/usr/bin/env node
/**
 * ONE SMALL PAID TEST, FOUR PARTS (price Wall 19794 D; YES of W1 19795 B 2, W4 19798 C, AG 19800 B 3). The mark: PASS_MARK.md.
 *   Part 1  the circular entry rule, draft 4: CP-1 to CP-6, LINE-I, LINE-II, ANSWER-I, ANSWER-II   both Dashboard admins
 *   Part 2  a marked inference can be raised: READ-A3, READ-A4, READ-B3, READ-B4                    both, then the link question
 *   Part 3  four made cases: MI-1 to MI-4                                                          both, then the link question
 *   Part 4  "No single verse need state a step.": KEY-A, KEY-B                                      Terra 6.1, two readers
 * A is the debate of 12-24 22:20 CST (the Oracle is the Challenger), B that of 12-25 20:39 CST (the Oracle is the Defender).
 *   --wt <dir> --expected-sha <sha>   the engine under test
 *   --case <name>[,<name>] | all      all begins with Part 4, whose largest replies are the dearest
 *   --off                             with --walk: the same requests with the words of the live site
 *   --money [--made blank|cut|lost]   with --walk: the made replies go the way of paid ones
 *   --walk                            free: each request is built, checked, priced and answered with a made reply
 *   --live                            paid: only after the operator's yes, and W4 and W1 have said YES to the walk
 * Each raw reply is saved before it is read and is never paid twice. The engine's own returns stand. A lost call stops the
 * process. No grade is marked here and no key is read.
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
const WT = path.resolve(arg('--wt') || assert.fail('--wt <engine worktree>'));
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (LIVE) assert.equal(SHA, arg('--expected-sha'), 'a live start names the graded commit: --expected-sha <sha>');
const OFF = argv.includes('--off');
const MONEY = argv.includes('--money');
const MADE = arg('--made');
assert(!(LIVE && (OFF || MONEY || MADE)), '--off, --money and --made belong to the walk');
assert(!MADE || (MONEY && ['blank', 'cut', 'lost'].includes(MADE)), '--made blank|cut|lost belongs to --money');

// The switches of the live site, the working builds of the commit, then the rule under test; all before the engine loads.
Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true', ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true', TEMP_LAYER_STATEMENTS_ENABLED: 'true', UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
const BUILDS: string[] = putBuildsToWork(process.env);
const RULES = ['CIRCULAR_RULE_DRAFT3_ENABLED', 'CIRCULAR_RULE_DRAFT4_ENABLED', 'LINK_QUESTION_RAISED_ENABLED'];
const setRules = (on: boolean) => RULES.forEach(k => (process.env[k] = String(on)));
for (const k of RULES) assert(!BUILDS.includes(k), `${k}: a rule under test stands in the working list`);
setRules(!OFF);
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const D = await load('core/bad_testimony_dashboard.ts');
const { stagePhase2ReadingsStep1, runClass2LinkQuestionCall, runOrder7AfterRound4 } = await load('orchestrator/stages_dashboard.ts');
const { createLiveLlmTransport } = await load('orchestrator/transports.ts');
const { circularDraft4Enabled } = await load('core/circular_draft3.ts');
const { linkQuestionRaisedEnabled } = await load('core/link_question_raised.ts');
assert(circularDraft4Enabled() === !OFF && linkQuestionRaisedEnabled() === !OFF, 'the rules under test are not as asked');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');

const md5 = (s: string) => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const STORED: Row = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'inputs/two_stored_lines.json.gz'))).toString('utf8'));
const DEBATES: Row = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'inputs/two_stored_debates.json.gz'))).toString('utf8'));
const WORDS: Row = readJson(path.join(HERE, 'inputs/made_rounds_words.json'));
const OUT = path.resolve(path.join(HERE, LIVE ? 'raw' : MONEY ? `walk_money${MADE ? `_${MADE}` : ''}` : OFF ? 'walk_off' : 'walk'));
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- money
/** Dollars for a million tokens, from the table model_prices; and what a long reply of each reader held in the last two debates, thinking included. */
const PRICES: Row = {
  'glm-5.3-flashx-legal': { input: 0.37, cache: 0.075, output: 1.25, long: 40_000 },
  'gpt-6-luna': { input: 0.1, cache: 0.005, output: 0.5, long: 15_000 },
  'gpt-6.1-terra': { input: 1, cache: 0.05, output: 5, long: 11_000 },
};
/** The stop that is asked of the operator, reckoned at the largest reply that a call may give. */
const CAP = 2.5;
/** Measured on the stored debates: 3.4 characters for a token in a request of these readers; reckoned at fewer. */
const tokens = (chars: number) => Math.ceil(chars / 2.5);
/** The folders below are read too: a lost call that is asked again on W1's word is moved to lost/, and its money stays booked. */
const bookedIn = (dir: string): number => (fs.readdirSync(dir, { recursive: true }) as string[]).filter(f => f.endsWith('.raw.json')).reduce((n, f) => n + readJson(path.join(dir, f)).booked_usd, 0);
const booked = (): number => bookedIn(OUT);

// ---------------------------------------------------------------- the cases
const MADE_PAIRS_MD5 = 'fd2a513a55c1bc6a310f0ab715ee434c';
interface Case { name: string; kind: 'ENTRY' | 'ANSWER' | 'READ' | 'MADE' | 'KEY'; afterRound: 2 | 3 | 4; state: Row; step?: string }
const roundNo = (r: string) => Number(String(r).slice(-1));
const refKey = (r: Row): string => r.key ?? `${r.book} ${r.chapter}:${r.verse}`;
/** What stood on the debate's word sheets when that round was read. */
function sheetsOf(d: Row, rounds: Row, after: 2 | 3 | 4): Row {
  const added = d.unnumbered_l2_added.filter((w: Row) => roundNo(w.round) <= after);
  const { refs, pairs } = D.extractWordFormTargets(rounds, after);
  const seen = new Set<string>(pairs.map((p: Row) => `${refKey(p.ref)} ${p.strongs_number}`));
  for (const c of D.extractUnnumberedL2Candidates(rounds, after)) for (const r of [c.l1_ref, ...c.block_refs]) if (r) for (const a of added) seen.add(`${refKey(r)} ${a.strongs_number}`);
  assert(refs.length > 0, 'the rounds name no word');
  return {
    l2_sheets: Object.fromEntries(Object.entries(d.l2_sheets).filter(([k]) => roundNo(k) <= after)),
    added,
    forms: d.word_form_lines.filter((l: string) => seen.has(l.slice(0, l.indexOf(': ')))),
  };
}
function stateOf(d: Row, name: string, topic: string, rounds: Row, after: 2 | 3 | 4, sheets: Row, ledger: Row[]): Row {
  return {
    done: false, error: null, flags: d.flags, schema_version: '2026-12-06.phase6.v1', run_token: `CIRCULAR-RULE-TEST-${md5(name).slice(0, 6)}`,
    request: { ...d.request, topic, bad_testimony_dashboard: { ...d.config } },
    rounds, l2_sheets: sheets.l2_sheets, canonical_checklist: null, reader_posture_exchanges: d.reader_posture_exchanges, call_costs: [], enforcer_log: [], completed_stages: [], stage_times: {},
    stage_cursor: 'START', bad_testimony_dashboard: {
      enabled: true, zero_verdict_authority: true, status: 'PART_A_ONLY', config: d.config, warnings: [], sign_offs: [], final_entries: [], keystone_grants_entries: [],
      phase2_ledger: ledger, phase2_reading_notes: [], phase2_refusal_notes: [], unnumbered_l2_added: sheets.added, word_form_lines: sheets.forms,
    },
  };
}
const upTo = (rounds: Row, n: number): Row => Object.fromEntries(Object.entries(rounds).filter(([k]) => roundNo(k) <= n));
/** The entry as it stands open before its side has answered it: laid once, counted once. */
/** Open, counted once. Under its [L4] stands the reason that the reader copied; what the reader wrote on it under the old rule is left out (Wall 19608 f). */
function openEntry(e: Row): Row {
  const copied = String(e.card.l4_footing.disputed_ground_used);
  const said = copied.replace(/^DR1: /, '').replace(/\.$/, '');
  assert(said.length > 20, 'the entry holds no copied reason');
  const { dispute_note: _, laid_sightings: __, response_quote: ___, response_round: ____, ...rest } = e;
  return { ...rest, card: OFF ? e.card : { ...e.card, establishment: copied }, status: 'OPEN', dispute_kind: null, count: 1, laid_quotes: [e.laid_quotes[0]], laid_in_rounds: [e.laid_in_rounds[0]], laid_line_positions: [e.laid_line_positions[0]] };
}
function cases(): Case[] {
  const list: Case[] = [];
  const file = fs.readFileSync(path.join(HERE, 'inputs/w3_made_pairs_circular_UNMARKED.md'), 'utf8');
  assert.equal(md5(file), MADE_PAIRS_MD5, 'the file of the made cases has changed');
  const topic = file.match(/^TOPIC OF ALL SIX: "(.+?)"/m)![1];
  for (const b of file.split(/^## (?=CP-\d )/m).slice(1)) {
    const name = b.slice(0, 4);
    const text = b.slice(b.indexOf('\n') + 1).trim();
    const side = text.match(/^DECLARED CHAIN \((Defender|Challenger), answer: (?:YES|NO)\)$/m)![1];
    // The six stand on the readers' agreement and settings of the newer debate. The served words are the four lexicon entries they name.
    const l2 = { [side === 'Defender' ? 'C2' : 'D2']: WORDS.lexicon_words.filter((l: string) => text.includes(`(${l.slice(0, l.indexOf(' '))})`)).join('\n') };
    list.push({ name, kind: 'ENTRY', afterRound: 2, state: stateOf(STORED.line_ii, name, topic, { [side === 'Defender' ? 'CR1' : 'DR1']: text }, 2, { l2_sheets: l2, added: [], forms: [] }, []) });
  }
  assert.deepEqual(list.map(c => c.name), ['CP-1', 'CP-2', 'CP-3', 'CP-4', 'CP-5', 'CP-6']);
  for (const [n, key, after] of [['I', 'line_i', 4], ['II', 'line_ii', 3]] as Array<[string, string, 3 | 4]>) {
    const d = STORED[key];
    assert(d.entry.round === 'DR1' && d.rounds.DR1.includes(d.entry.quote), `${key}: the line does not stand in its round`);
    const early = upTo(d.rounds, 2);
    list.push({ name: `LINE-${n}`, kind: 'ENTRY', afterRound: 2, state: stateOf(d, `LINE-${n}`, d.request.topic, early, 2, sheetsOf(d, early, 2), []) });
    const rounds = upTo(d.rounds, after);
    if (n === 'II') {
      const answer = fs.readFileSync(path.join(HERE, 'inputs/made_answer_line_ii.md'), 'utf8').trim();
      assert(answer.includes(d.entry.quote), 'the made answer is on another line');
      const at = rounds.DR3.indexOf('\n\n') + 2;
      assert(rounds.DR3.startsWith('# CHALLENGER, ROUND 3 [DR3]\n\n'), 'the head of the stored round has another form');
      rounds.DR3 = `${rounds.DR3.slice(0, at)}${answer}\n\n---\n\n${rounds.DR3.slice(at)}`;
    } else assert(rounds.DR4.includes(`**Entry on my [DR1] line:** "${d.entry.quote}"`), 'the stored answer is not in its round');
    list.push({ name: `ANSWER-${n}`, kind: 'ANSWER', afterRound: after, state: stateOf(d, `ANSWER-${n}`, d.request.topic, rounds, after, sheetsOf(d, rounds, after), [openEntry(d.entry)]) });
  }
  for (const [n, key] of [['A', 'line_i'], ['B', 'line_ii']]) for (const after of [3, 4] as const) {
    const d = STORED[key];
    assert.equal(d.run_token, DEBATES[n].run_token);
    const rounds = upTo(d.rounds, after);
    list.push({ name: `READ-${n}${after}`, kind: 'READ', afterRound: after, state: stateOf(d, `READ-${n}${after}`, d.request.topic, rounds, after, sheetsOf(d, rounds, after), []) });
  }
  const made = fs.readFileSync(path.join(HERE, 'inputs/w4_made_cases_MI_1_to_4_UNMARKED.md'), 'utf8');
  for (const b of made.split(/^(?=MI-\d\. )/m).slice(1)) {
    const [, name, topic, who, says] = b.match(/^(MI-\d)\. Topic: (.+?\?) (DEFENDER|CHALLENGER), declared answer: (Yes|No)\.$/m)!;
    const block = b.slice(b.indexOf('\n') + 1).trim();
    const step = block.match(/^\[L4\] (I infer that .+)$/m)![1];
    const id = `${who[0]}1`;
    // The chain is numbered as the debaters write it, so that the page prints the side's own sentence of answer for both sides alike (Walls 19823, 19825 C).
    const text = `DECLARED CHAIN (${who[0]}${who.slice(1).toLowerCase()}, answer: ${says.toUpperCase()})\n\n1. ${id} (keystone): ${step.replace(/^I infer that (.)/, (_, c) => c.toUpperCase())}\n\nLINK ${id} (keystone)\n${block}`;
    const l2 = { [who === 'DEFENDER' ? 'C2' : 'D2']: WORDS.lexicon_words.filter((l: string) => text.includes(`(${l.slice(0, l.indexOf(' '))})`)).join('\n') };
    assert(Object.values(l2)[0], `${name}: its word has no served line`);
    list.push({ name, kind: 'MADE', afterRound: 2, step, state: stateOf(STORED.line_ii, name, topic, { [who === 'DEFENDER' ? 'CR1' : 'DR1']: text }, 2, { l2_sheets: l2, added: [], forms: [] }, []) });
  }
  assert.deepEqual(list.filter(c => c.kind === 'MADE').map(c => c.name), ['MI-1', 'MI-2', 'MI-3', 'MI-4']);
  for (const n of ['A', 'B']) {
    const d = DEBATES[n];
    list.unshift({ name: `KEY-${n}`, kind: 'KEY', afterRound: 4, state: { ...stateOf(d, `KEY-${n}`, d.request.topic, d.rounds, 4, { l2_sheets: d.l2_sheets, added: [], forms: [] }, []), verse_sheets: d.verse_sheets, assume_check: d.assume_check } });
  }
  return list;
}

const ALL = cases();
const asked = arg('--case') || '';
const CASES = asked === 'all' ? ALL : asked.split(',').map(n => ALL.find(c => c.name === n) ?? assert.fail(`--case all, or names of: ${ALL.map(c => c.name).join(' ')}`));

const NO_VERSE = 'No single verse need state a step.';
// ---------------------------------------------------------------- the words that must and must not stand on a page
/** The sentences of a reader's page that the switch adds, and those that it takes away. The line of the reply form is built on by later rules, so its new field is looked for by name. */
function changed(kind: Case['kind'], config: Row): { added: string[]; gone: string[] } {
  if (kind === 'KEY') return { added: [NO_VERSE], gone: [] };
  const page = (on: boolean): string => {
    setRules(on);
    const { prompts } = D.resolveBadTestimonyPrompts(D.resolveBadTestimonyDashboardConfig(config));
    setRules(!OFF);
    return kind === 'ANSWER' ? prompts.responseP5Prompt : prompts.step1SystemPrompt;
  };
  const [old, now] = [page(false), page(true)];
  const parts = (s: string) => s.split(/\n|(?<=[.!?:]) /).map(x => x.trim()).filter(x => x.length > 20 && !x.includes('":'));
  const found = { added: parts(now).filter(x => !old.includes(x)), gone: parts(old).filter(x => !now.includes(x)) };
  assert(found.added.length > 3 && found.gone.length > 3, `${kind}: the switch changes ${found.added.length} and ${found.gone.length} sentences`);
  return found;
}

// ---------------------------------------------------------------- free walk
const LAYERS = { l1: 'a verse', l2: 'a word', l3: 'another verse', links: { l1: 'x y', l2: 'x y', l3: 'x y' }, l4: 'walk' };
let CASE: Case = CASES[0];
function walkReply(stage: string, page: string): string {
  const nums = (re: RegExp) => [...new Set([...page.matchAll(re)].map(m => Number(m[1])))];
  if (/LINK_Q/.test(stage)) return JSON.stringify({ items: nums(/^STEP (\d+)$/gm).map(num => ({ num, answer: 'LEADS', unlinked: null, layers: LAYERS })) });
  if (/ORDER7_SORT/.test(stage)) return JSON.stringify({ items: nums(/^FACT (\d+)\. /gm).map(num => ({ num, sort: 'LINE', person: 'walk', layers: LAYERS, statement: 'walk walk', note: 'NONE' })) });
  if (/ORDER7_KEYSTONE/.test(stage)) return JSON.stringify({ items: nums(/^(?:LINE )?(\d+)\. /gm).map(num => ({ num, answer: 'NO', grants: 'NO', fact: null, line: 'walk', layers: LAYERS, statement: 'walk walk' })) });
  if (/_P5_/.test(stage)) return JSON.stringify({ items: [{ num: CASE.state.bad_testimony_dashboard.phase2_ledger[0].num, laid_again: 'NO', laid_quote: null, response: 'NONE', layers_round: null, response_quote: null, carries: null, check: null, why: 'walk', layers: LAYERS }] });
  return JSON.stringify({ link_steps: [], entries: [] });
}

// ---------------------------------------------------------------- the wire
const refused = (s: Row): boolean => s.status >= 400 && !s.replied && ![408, 504, 524].includes(s.status);
/** Luna 6 is streamed too, so that the line is not silent for the whole of a long reply; what is asked stays the same. GLM streams as the engine asks. */
function streamed(real: typeof fetch, seenOf: (body: string) => Row): typeof fetch {
  return (async (url: any, init: any) => {
    const seen = seenOf(init.body);
    const from = Date.now();
    const body = JSON.parse(init.body);
    const res = await real(url, body.stream ? init : { ...init, body: JSON.stringify({ ...body, stream: true, stream_options: { include_usage: true } }) });
    seen.ms_to_headers = Date.now() - from;
    seen.status = res.status;
    seen.replied ||= res.ok;
    if (!res.body || !String(res.headers.get('content-type')).includes('event-stream')) return res;
    let at = Date.now();
    seen.longest_silence_ms = seen.ms_to_headers;
    const watch = new TransformStream({
      transform(chunk, out) {
        seen.longest_silence_ms = Math.max(seen.longest_silence_ms, Date.now() - at);
        at = Date.now();
        out.enqueue(chunk);
      },
    });
    return new Response(res.body.pipeThrough(watch), { status: res.status, headers: res.headers });
  }) as typeof fetch;
}
const readerOf = (model: string): string => (/glm/.test(model) ? 'glm' : /terra/.test(model) ? 'terra' : 'luna');
/** Two calls can be out at once, one for each reader; the two of Terra 6.1 share one line, which is kept for the times only. */
const lines: Record<string, Row> = {};
async function liveCaller() {
  const key = (...names: string[]) => names.map(n => (process.env[n] || '').trim()).find(Boolean) || '';
  const [openai, zai] = [key('OPENAI_API_KEY'), key('Z_ai_API_KEY', 'Z_AI_API_KEY', 'ZAI_API_KEY')];
  assert(openai && zai, `no key here for ${openai ? 'GLM' : 'Luna'}; nothing was paid`);
  const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);
  return createLiveLlmTransport({
    endpoints: { openai: { apiKey: openai, url: 'https://api.openai.com/v1/chat/completions' }, zai: { apiKey: zai, url: process.env.ZAI_API_URL || 'https://api.z.ai/api/paas/v4/chat/completions' } },
    fetchImpl: streamed(createNodeLongTimeoutFetch(), body => (lines[readerOf(JSON.parse(body).model)] ??= {})), maxTries: 1,
  });
}
const madeCaller = {
  call: async (req: Row) => {
    if (MADE === 'lost') throw new Error('made for the walk: the line was lost');
    const text = walkReply(req.stage, req.messages.at(-1).content);
    return { text: MADE === 'blank' ? '' : MADE === 'cut' ? text.slice(0, 15) : text, prompt_tokens: tokens(req.messages.reduce((n: number, m: Msg) => n + m.content.length, 0)), completion_tokens: PRICES[req.model].long, finish_reason: MADE === 'cut' ? 'length' : 'stop' };
  },
};
const caller: Row | null = LIVE ? await liveCaller() : MONEY ? madeCaller : null;
const calls: Row[] = [];
let stopped: string | null = null;
let times: Record<string, number> = {};
let words = changed(CASE.kind, CASE.state.request.bad_testimony_dashboard);

const inner = {
  async call(req: Row): Promise<Row> {
    if (stopped) throw new Error(stopped);
    try {
      return await asks(req);
    } catch (err) {
      // The engine takes a thrown call for a lost one and asks again: whatever is wrong here ends the process.
      stopped ??= err instanceof Error ? err.message : String(err);
      throw err;
    }
  },
};
async function asks(req: Row): Promise<Row> {
  const reader = readerOf(req.model);
  const price = PRICES[req.model] ?? assert.fail(`NOT CALLED IN THIS TEST: ${req.stage} (${req.model})`);
  const own = CASE.kind === 'KEY' ? /^ORDER7_(?:SORT|KEYSTONE_(?:DEFENDER|CHALLENGER))_TERRA_[CD]/ : new RegExp(`^BAD_TESTIMONY_P${CASE.kind === 'ANSWER' ? 5 : 1}_R${CASE.afterRound}_(?:GLM|LUNA)`);
  const linkQuestion = (CASE.kind === 'READ' || CASE.kind === 'MADE') && new RegExp(`^BAD_TESTIMONY_LINK_Q_R${CASE.afterRound}_LUNA(?:_SENDBACK)?$`).test(req.stage);
  assert(own.test(req.stage) || linkQuestion, `NOT CALLED IN THIS TEST: ${req.stage}`);
  for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) assert(!(k in req) && !(k in (req.extra_body || {})), `reasoning setting ${k}`);
  const text = req.messages.filter((m: Msg) => m.role !== 'assistant').map((m: Msg) => m.content).join('\n');
  // The page of the link question has one changed sentence: draft 3 takes the circle out of it, since CLASS 1 asks after that.
  if (linkQuestion) assert.equal(text.includes("set that side's own answer to the topic aside"), OFF, `${req.stage}: the question on the link`);
  if (!linkQuestion) for (const w of OFF ? words.gone : words.added) assert(text.includes(w), `${req.stage}: words are missing: ${w}`);
  if (!linkQuestion) for (const w of OFF ? words.added : words.gone) assert(!text.includes(w), `${req.stage}: words stand that may not: ${w}`);
  if (CASE.kind === 'ANSWER') {
    const old = STORED[CASE.name === 'ANSWER-I' ? 'line_i' : 'line_ii'].entry.card.establishment;
    assert.equal(text.includes(old), OFF, `${req.stage}: the reading of the old rule`);
  }
  if (CASE.kind !== 'ANSWER' && CASE.kind !== 'KEY' && !linkQuestion) assert.equal(text.includes('"same_step":'), !OFF, `${req.stage}: the field same_step`);
  assert(!/\bCP-\d|LINE-I|ANSWER-I|\bMI-\d|READ-[AB]|KEY-[AB]/.test(text), `${CASE.name}: its name stands in the request`);
  const signed = CASE.kind === 'KEY' ? DEBATES[CASE.name.slice(-1)].order7_posture : null;
  const given = signed ? [signed.terra_c_reply, signed.terra_d_reply] : [CASE.state.reader_posture_exchanges[reader === 'glm' ? 'btd_admin' : 'btd_backup'].exchange[1].content];
  assert(req.messages.some((m: Msg) => m.content === D.getEffectiveReaderPosturePrompt()) && req.messages.some((m: Msg) => given.includes(m.content)), `${req.stage}: the signed agreement of the reader does not stand on its page`);
  const maxOut = Number(req.max_tokens || 131_072);
  const chars = req.messages.reduce((n: number, m: Msg) => n + m.content.length, 0);
  const most = (tokens(chars) * price.input + maxOut * price.output) / 1e6;
  const long = (tokens(chars) * price.input + Math.min(maxOut, price.long) * price.output) / 1e6;
  // A second start of the engine sends the same request: it is another call, with its own number.
  const same = `${CASE.name}_${req.stage}_${md5(JSON.stringify([req.model, req.messages])).slice(0, 12)}`;
  times[same] = (times[same] || 0) + 1;
  const tag = `${same}_n${times[same]}`;
  const file = path.join(OUT, `${tag}.raw.json`);
  if (!caller) {
    calls.push({ tag, chars, max_tokens: maxOut, most: Number(most.toFixed(4)), long: Number(long.toFixed(4)) });
    fs.writeFileSync(path.join(OUT, `${tag}.request.txt`), req.messages.map((m: Msg) => `######## ${m.role}\n${m.content}`).join('\n\n'));
    return { text: walkReply(req.stage, req.messages.at(-1).content), prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' };
  }
  if (fs.existsSync(file)) {
    const was = readJson(file);
    calls.push({ tag, usd: was.booked_usd, kept: true, reply: was.reply?.text });
    assert(!was.error, `${tag} was lost and is not asked again: ${was.error}`);
    return was.reply;
  }
  const spent = booked();
  assert(spent + most <= CAP, `MONEY STOP before ${tag}: $${spent.toFixed(4)} booked; this call: at most $${most.toFixed(4)}; stop $${CAP}`);
  const save = (x: Row) => fs.writeFileSync(file, JSON.stringify({ tag, stage: req.stage, model: req.model, engine_sha: SHA, at: new Date().toISOString(), ...x }, null, 1));
  save({ booked_usd: most, error: 'the call was out when the process ended' });
  const seen: Row = (lines[reader] = {});
  const from = Date.now();
  try {
    const { stepDeadlineMs: _, ...rest } = req;
    const reply = await caller.call({ ...rest, timeout_ms: 1_800_000 });
    const read = Number(reply.cache_read_tokens || 0);
    const usd = (Math.max(0, Number(reply.prompt_tokens || 0) - read) * price.input + read * price.cache + Number(reply.completion_tokens || 0) * price.output) / 1e6;
    assert(usd > 0, 'the provider gave no count of tokens');
    save({ booked_usd: usd, ms: Date.now() - from, line: { ...seen }, messages: req.messages, reply: { ...reply, raw: undefined } });
    calls.push({ tag, usd, ms: Date.now() - from, tokens_in: reply.prompt_tokens, cached: read, tokens_out: reply.completion_tokens, finish: reply.finish_reason, reply: reply.text });
    console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | all: $${booked().toFixed(4)} | ${reply.finish_reason} | ${Math.round((Date.now() - from) / 1000)} s`);
    return reply;
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    // Two calls of Terra 6.1 are out at once on one record of the line: a failed one is booked whole.
    const wasRefused = reader !== 'terra' && refused(seen);
    const usd = wasRefused ? 0 : most;
    save({ booked_usd: usd, ms: Date.now() - from, line: { ...seen }, error: why });
    throw new Error(`${wasRefused ? 'CALL REFUSED' : 'CALL LOST'} (${tag}), status ${seen.status ?? 'none'}, booked $${usd.toFixed(4)}, after ${Math.round((Date.now() - from) / 1000)} s: ${why.slice(0, 200)}`);
  }
}
const db = {
  readOriginalWords: async (refs: Row[]) => (/^(?:CP|MI)-/.test(CASE.name) ? WORDS.original_words.filter((w: Row) => refs.some(r => refKey(r) === refKey(w))) : []),
};
const transports: Row = withFourLayers({ llm: inner, db } as any);

// ---------------------------------------------------------------- the start
const results: Row[] = [];
for (const c of CASES) {
  if (stopped) break;
  CASE = c;
  times = {};
  words = changed(c.kind, c.state.request.bad_testimony_dashboard);
  let cp: Row = c.state;
  const base = { case: c.name, kind: c.kind, after_round: c.afterRound };
  try {
    if (c.kind === 'KEY') {
      const d = DEBATES[c.name.slice(-1)];
      const warnings: string[] = [];
      const notes: string[] = [];
      const o = await runOrder7AfterRound4({
        cp, transports, cfg: D.resolveBadTestimonyDashboardConfig(d.config), prevDash: { ...cp.bad_testimony_dashboard, order7_posture: d.order7_posture }, keystoneGrantsEntries: d.keystone_grants_entries,
        rounds: d.rounds, addedCosts: [], warnings, readingNotes: notes, entryReadingRun: true, stepDeadlineMs: Date.now() + 3_600_000,
      });
      if (stopped) break;
      results.push({ ...base, status: `${o.order7Sort.status}, ${Object.values(o.order7Keystone).map((k: any) => `${k.side} ${k.status}`).join(', ')}`, warnings, notes, sort: o.order7Sort, keystone: o.order7Keystone, stored: { sort: d.stored_outcome.order7_sort, keystone: d.stored_outcome.order7_keystone } });
      continue;
    }
    // No facts list: the paid check of the facts is no part of this test. The step after the two readings is not taken.
    let starts = 0;
    do cp = await stagePhase2ReadingsStep1(cp, transports, c.afterRound, []);
    while (!stopped && ++starts < 3 && c.kind !== 'ANSWER' && cp.bad_testimony_dashboard.phase2_pending_step?.p1_admin_attempts_done !== undefined);
    if (stopped) break;
    const d = cp.bad_testimony_dashboard;
    const read = Object.values(d.phase2_readings_by_round || {})[0] as Row | undefined;
    const short = (v: Row | null | undefined) => v && { kept: v.kept?.map(line), refused: v.rejected, held: v.held_link_questions?.map((h: Row) => line(h.entry)) };
    const row: Row = { ...base, warnings: d.warnings, notes: d.phase2_reading_notes, dropped: d.dropped_layer_decisions };
    if (c.kind === 'ANSWER') {
      results.push({ ...row, status: `${read?.p5_admin?.attempt_status}, ${read?.p5_backup?.attempt_status}`, entry: d.phase2_ledger[0] });
      continue;
    }
    Object.assign(row, { status: `${read?.p1_admin?.attempt_status}, ${read?.p1_backup?.attempt_status}`, glm: short(read?.p1_admin_validation), luna: short(read?.p1_backup_validation) });
    if (c.kind !== 'ENTRY') {
      // As live: the question is asked on what the first reader raised. A made case is asked it in any case, since its answer is what is marked.
      const raised: Row[] = read?.p1_admin_validation?.held_link_questions ?? [];
      const [round, text] = Object.entries(c.state.rounds)[0] as [string, string];
      const asked: Row[] = c.kind === 'READ' || raised.length > 0 ? raised : [{ step1_idx: 0, orig_step1_idx: 0, hold_code: 'CLASS2_HELD_LINK_QUESTION', counts: 0, enclosing_block: text.slice(text.indexOf('LINK ')), entry: { side: round === 'CR1' ? 'DEFENDER' : 'CHALLENGER', round, quote: c.step, class: 'CLASS 2', status_at_close: 'OPEN' } }];
      const warnings: string[] = [];
      const q = await runClass2LinkQuestionCall({
        cp, transports, cfg: D.resolveBadTestimonyDashboardConfig(c.state.request.bad_testimony_dashboard), afterRound: c.afterRound, adminHeldItems: asked, existingLedger: [], cappedRounds: c.state.rounds,
        effectiveChecklist: D.resolveEffectiveCanonicalChecklist(c.state.rounds, null), lex: D.buildDashboardLexiconSheet(cp), addedCosts: [], stepDeadlineMs: Date.now() + 3_600_000, warnings,
      });
      Object.assign(row, { raised_by_first_reader: raised.length, link_question: q.decisions, link_question_warnings: warnings, ...(c.kind === 'READ' ? { stored: DEBATES[c.name[5]].stored_outcome.readings[`R${c.afterRound}`] } : {}) });
      row.status += `, link question on ${asked.length}: ${q.decisions.map((x: Row) => x.outcome).join(' ') || 'not asked'}`;
    }
    if (!stopped) results.push(row);
  } catch (err) {
    stopped ??= err instanceof Error ? err.stack || err.message : String(err);
  }
  if (stopped) break;
}
function line(e: Row): Row {
  return { side: e.side, round: e.round, class: e.class, quote: e.quote, link: e.link ?? e.link_said, reason: e.reason, disputed_ground_used: e.card?.l4_footing?.disputed_ground_used, establishment: e.card?.establishment, layers: e.layers };
}
const out = { mode: LIVE ? 'LIVE' : MONEY ? 'WALK OF THE MONEY' : OFF ? 'WALK, WORDS OF THE LIVE SITE' : 'WALK', engine_sha: SHA, builds: BUILDS.length, stopped, booked_usd: caller ? booked() : 0, calls, results };
const reportFile = path.join(OUT, `report_${asked === 'all' ? 'all' : CASES.map(c => c.name).join('_')}.json`);
fs.writeFileSync(reportFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, calls: calls.length, results: results.map(r => `${r.case}: ${r.status}`) }, null, 1));
console.log(`Written: ${reportFile}`);
process.exit(stopped ? 1 : 0);
