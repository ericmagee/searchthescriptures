#!/usr/bin/env node
/**
 * Override Words Draft 4 -- Step 1 Standalone Checking-Model Test Runner (34 Cases)
 *
 * Implements W1 Draft 4 (`c0c12152f:fairjudge/w1/override/override_ground_words_w1_d4.md`,
 * Section 3 & Section 6) on W3's 31 fixed cases and three of W1's:
 *   - 13 cases (`9f8f029c8:aar/w3/override_step1/override_step1_cases_w3_d2.json`, OG01..OG13)
 *   - 16 new unseen cases (`b9fc4e03a:aar/w3/override_step1b/override_step1b_cases_w3_d1.json`, OG14..OG29)
 *
 * Hard requirements enforced before EVERY call (WALL-18108 #2, WALL-18164, WALL-18173):
 *   1. Sends NO case id (`OG01..OG29`) and NO `note` field from either JSON file.
 *   2. Serves BOTH new Draft 4 inputs:
 *      - `OTHER SIDE'S ANSWER TO THE TOPIC` (explicit on OG14..OG29; derived from the opposite
 *        side's `side_answer` in `9f8f029c8` for OG01..OG13).
 *      - `READ WITH IT, NOT LAID BY THE SIDE`: up to 10 preceding verses in the same chapter
 *        (`max(1, v-10)..v-1`) and, since draft 6, up to 10 following in the chapter, excluding verses already laid/affirmed in the case) from `kjv_verses`.
 *   3. Replaces every `word_sheet` and `read_with_it` placeholder with live DB rows (original word,
 *      gloss, plain-English + code form via `0783a545f`'s `core/morph_decoder.ts`, and `kjv_verses`),
 *      and REFUSES to send any call that still holds placeholder text or lacks required rows.
 *   4. Sequential fixed model order (WALL-18173 #3): `terra61` alone (finishing
 *      all 34 cases x 3 reps before the next model starts).
 *   5. Draft 4 Section 3 reply check & targeted missing-fields retry: requires valid `answer`,
 *      all four layers with their links (a mark stands only where the request holds no such word or row), and for `ROWS` requires
 *      `other` to hold `STILL LEADS` or `NO LONGER LEADS`; on failure retries ONCE with verbatim
 *      `"MISSING FROM YOUR ANSWER: {fields}. Answer again, whole, in the same form."`.
 *   6. S1-S3 spend guards (`--cap 1.00` default): upfront `maxTokens` cap check, error file
 *      persistence + `booked_max_on_throw`, and deterministic per-slot raw file reuse.
 *   7. Defaults STRICTLY to `--dry-run` ($0.00 spent, zero network I/O); `--live` requires real
 *      DB rows (`inputs/override_v2_step1j_word_rows.json` or `SUPABASE_URL` + key) and strictly
 *      UNMARKED outputs in `scratch/override_v2_step1b_raw/` (0 AG verdicts/counts/marks).
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_WT =
  process.env.OVERRIDE_LIVE_WT ||
  'C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/wt_joined_class2_checklist';
const MORPH_WT =
  process.env.OVERRIDE_MORPH_WT ||
  'C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/wt_word_forms_decoder';
const ENGINE_ROOT = path.join(LIVE_WT, 'supabase/functions/debate-engine-ts');

const btdMod = await import(pathToFileURL(path.join(ENGINE_ROOT, 'core/bad_testimony_dashboard.ts')).href);
const rlrMod = await import(pathToFileURL(path.join(ENGINE_ROOT, 'core/readers_layers_rule.ts')).href);
const transportsMod = await import(pathToFileURL(path.join(ENGINE_ROOT, 'orchestrator/transports.ts')).href);
const vercelAdapterMod = await import(pathToFileURL(path.join(LIVE_WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);
const morphMod = await import(
  pathToFileURL(path.join(MORPH_WT, 'supabase/functions/debate-engine-ts/core/morph_decoder.ts')).href
);

const {
  getEffectiveReaderPosturePrompt,
  checkReaderPostureReply,
  READER_POSTURE_ACCEPT_LINE,
} = btdMod;
const { coerceLinksToObject, isSubstantiveLinkValue } = rlrMod;
const { createLiveLlmTransport } = transportsMod;
const { createNodeLongTimeoutFetch } = vercelAdapterMod;
const { formatWordFormLine } = morphMod;

const WORDS_COMMIT = 'c0c12152f';
const WORDS_PATH = 'fairjudge/w1/override/override_ground_words_w1_d4.md';
const EXPECTED_SEC3_LEN = 2796;
const EXPECTED_SEC3_MD5 = '05c67ae853fc3ca8f884025f5c90e538';
const EXPECTED_DRAFT9_MD5 = 'eb7f8c9f45164038feafb8ce0e560d45';

const CASES_COMMIT_1 = '9f8f029c8';
const CASES_GIT_PATH_1 = 'aar/w3/override_step1/override_step1_cases_w3_d2.json';
const EXPECTED_CASES_MD5_1 = '1c3d23cefbf4d05447491e89f2de1e00';
const CASES_COMMIT_2 = 'b9fc4e03a';
const CASES_GIT_PATH_2 = 'aar/w3/override_step1b/override_step1b_cases_w3_d1.json';
const EXPECTED_CASES_MD5_2 = '73b26eac60331fb92cdebb1a2318c3a2';
const CASES_COMMIT_3 = '18f5c9157';
const CASES_GIT_PATH_3 = 'aar/w3/override_step1c/override_step1c_cases_w3_d3.json';
const EXPECTED_CASES_MD5_3 = '4628f27ce12696e4948e97e4d305df82';
const CASES_PATH_4 = path.join(path.dirname(fileURLToPath(import.meta.url)), 'override_step1j_cases_w1_d1.json');
const EXPECTED_CASES_MD5_4 = 'b6b42de9584cebc436ea3954c0f96867';
const EXPECTED_MORPH_DECODER_MD5 = '6474c9c4dac668074c6e563c934ad263';
const DEFAULT_WORD_ROWS_PATH = path.join(WORKSPACE, 'inputs/override_v2_step1j_word_rows.json');
const DEFAULT_OUT_DIR = path.join(WORKSPACE, 'scratch/override_v2_step1j_raw');
const DEFAULT_CAP_USD = 1.0;
const DEFAULT_REPS = 3;
const PRECEDING_VERSE_WINDOW = 10;
const FOLLOWING_VERSE_WINDOW = 10; // draft 6: a row can end in the middle of its sentence (Luke 2:4 and 2:5)

const PLACEHOLDER_RE =
  /(?:to be printed by the engine|to be served by the engine|not written here|\bword_sheet placeholder\b|\bread_with_it placeholder\b)/i;
const CASE_ID_RE = /\bOG\d{2}\b/;

// Exact sequential fixed order from c0c12152f Section 3 & WALL-18173 #3.
// STEP 1J: the words of draft 9 (one sentence replaced, new first field `names`), ten verses before and after each row as in draft 6, the same 31 cases with OG33, OG34 and the new OG35 (OG32 taken out), Terra 6.1 alone, with its limits of step 1d.
const MODEL_SPECS = [
  { seat: 'terra61', label: 'GPT-6.1 Terra', fam: 'openai', model: 'openai/gpt-6.1-terra', inputPerM: 1.0, cacheReadPerM: 0.05, outputPerM: 5.0, maxTokensPosture: 2048, maxTokensCase: 4096 },
] as const;

type ModelSpec = (typeof MODEL_SPECS)[number];
type SeatKey = ModelSpec['seat'];

const FORBIDDEN_REASONING_KEYS = new Set([
  'reasoning',
  'reasoning_effort',
  'thinking',
  'thinking_config',
  'thinkingConfig',
  'budget_tokens',
  'effort',
]);

interface CaseShownItem {
  row: string;
  words: string;
  link: string;
}

interface Step1Case {
  id: string;
  topic: string;
  side: string;
  side_answer: string;
  other_side_answer: string;
  entered_line: string;
  verse_affirmed: { ref: string; text: string };
  fact: string;
  ground: 'ROW' | 'ROWS' | 'LINE';
  shown: CaseShownItem[];
  verses_whole: Record<string, string>;
  word_sheet?: string;
  read_with_it?: string;
}

interface KjvVerseRow {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

interface OriginalWordRow {
  book: string;
  chapter: number;
  verse: number;
  word_position: number;
  language?: string | null;
  original_script?: string | null;
  transliteration?: string | null;
  strongs_number?: string | null;
  morph?: string | null;
}

interface LexiconWordRow {
  strongs_number: string;
  language?: string | null;
  original_script?: string | null;
  transliteration?: string | null;
  anchor_gloss?: string | null;
}

interface WordRowsBundle {
  source: string;
  synthetic?: boolean;
  original_words: OriginalWordRow[];
  lexicon_words: LexiconWordRow[];
  kjv_verses: KjvVerseRow[];
}

function getArgValue(argv: string[], flag: string): string | null {
  const idx = argv.indexOf(flag);
  return idx >= 0 && idx + 1 < argv.length ? String(argv[idx + 1]).trim() : null;
}

function md5Hex(s: string): string {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function normStrong(raw: unknown): string {
  return String(raw || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
}

function normRef(book: string, chapter: number, verse: number): string {
  return `${String(book || '').trim()} ${Number(chapter)}:${Number(verse)}`;
}

function parseRefString(ref: string): { book: string; chapter: number; verse: number } {
  const m = String(ref || '').trim().match(/^(.+?)\s+(\d+):(\d+)$/);
  assert(m, `Cannot parse verse reference: ${JSON.stringify(ref)}`);
  return { book: m[1].trim(), chapter: Number(m[2]), verse: Number(m[3]) };
}

function cleanGloss(raw: unknown): string {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

function isCreditExhaustedError(msg: string): boolean {
  return /(?:credit_balance_exhausted|insufficient_quota|exceeded your current quota|billing_hard_limit_reached|\bHTTP 402\b|"code"\s*:\s*"?1113"?)/i.test(
    String(msg || ''),
  );
}

function isAuthFailureError(msg: string): boolean {
  return /\b(HTTP 401|HTTP 403|unauthorized|forbidden|invalid_api_key)\b/i.test(String(msg || ''));
}

function assertNoReasoningKeys(obj: unknown, trail = 'req') {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    assert(
      !FORBIDDEN_REASONING_KEYS.has(k),
      `Forbidden reasoning param detected at ${trail}.${k} (engine_manual 04.0)`,
    );
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      assertNoReasoningKeys(v, `${trail}.${k}`);
    }
  }
}

function loadKvFile(fp: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(fp)) return out;
  for (const raw of fs.readFileSync(fp, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    const col = line.indexOf(':');
    const sep = eq > 0 && (col < 0 || eq < col) ? eq : col;
    if (sep <= 0) continue;
    const k = line.slice(0, sep).trim();
    let v = line.slice(sep + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k && v) out[k] = v;
  }
  return out;
}

type Fam = ModelSpec['fam'];
const FAM_KEY_NAME: Record<Fam, string> = { openai: 'OPENAI_API_KEY', meta: 'META_API_KEY' };
/** Reads the key from the environment only. Never prints it. */
function resolveKey(fam: Fam): string {
  const key = (process.env[FAM_KEY_NAME[fam]] || '').trim();
  assert(key.length >= 20, `Missing ${FAM_KEY_NAME[fam]} in the environment`);
  return key;
}

function loadSection3Prompt(): string {
  const md = execFileSync('git', ['show', `${WORDS_COMMIT}:${WORDS_PATH}`], { encoding: 'utf8', cwd: WORKSPACE });
  const marker = '## 3. THE QUESTION TO THE CHECKING MODEL';
  const i = md.indexOf(marker);
  assert(i >= 0, `Missing Section 3 marker in ${WORDS_COMMIT}:${WORDS_PATH}`);
  const j = md.indexOf('```\n', i);
  assert(j >= 0, 'Missing opening fence in Section 3');
  const k = md.indexOf('\n```', j + 4);
  assert(k >= 0, 'Missing closing fence in Section 3');
  const prompt = md.slice(j + 4, k);
  assert.equal(prompt.length, EXPECTED_SEC3_LEN, `Section 3 length mismatch: got ${prompt.length}`);
  assert.equal(md5Hex(prompt), EXPECTED_SEC3_MD5, `Section 3 MD5 mismatch: got ${md5Hex(prompt)}`);
  // Draft 5, section B: the four changes, each found once in draft 4.
  let out = prompt;
  for (const [from, to] of DRAFT9_CHANGES) {
    assert.equal(out.split(from).length - 1, 1, `Draft 9 change not found once: ${from.slice(0, 60)}`);
    out = out.replace(from, () => to);
  }
  assert.equal(md5Hex(out), EXPECTED_DRAFT9_MD5, `Draft 9 MD5 mismatch: got ${md5Hex(out)}`);
  return out;
}

const DRAFT9_CHANGES: Array<[string, string]> = [
  [
    "NOT SHOWN where a part of the fact has no row that leads to it, or where `needs` holds that side's answer to the topic.",
    "NOT SHOWN where a part of the fact has no row that leads to it, or where `needs` holds that side's answer to the topic. Under ROWS, `l1` is one of the rows laid for the ground, `l2` a word of that row, and `l3` the other rows laid. The verse the line affirms stands there only where it is itself one of the rows laid.",
  ],
  ['"l1":"<the verse the line affirms, whole>"', '"l1":"<for ROWS: one of the rows laid, whole; for ROW and LINE: the verse the line affirms, whole>"'],
  ['"l2":"<the word of the verse that your answer turns on, with its gloss>"', '"l2":"<the word of the `l1` verse that your answer turns on, with its gloss>"'],
  ['"l3":"<the other rows you weighed, whole, or NONE where there is no other row>"', '"l3":"<the other rows you weighed, whole; where there is no other row, a verse under READ WITH IT that bears on your answer, whole>"'],
  // Draft 9 (W3 18491 A, W1 18492): the sentence of draft 8 replaced, and the new first field `names` (next row).
  ['no part of the fact rests on them.', 'no part of the fact rests on them. Fill `names` before you answer. Rows that give one name speak of one person, unless a row says that it is another, or at the two places two different men are said to have begotten that person and no one mother, husband or wife, or child is named at both. Rows that speak of two persons do not join.'],
  ['{"answer":"SHOWN|NOT SHOWN"', '{"names":"<for ROWS: each name by which you join two rows as one person; for each of these rows, the man said to have begotten that person, the mother, the husband or wife and the child named there, in the row or in the verses under READ WITH IT, each with its reference, or NONE; then ONE PERSON or TWO PERSONS. Where no name joins the rows: NO NAME JOINED. For ROW and LINE: NOT ASKED>","answer":"SHOWN|NOT SHOWN"'],
];

function loadCases(casesFile: string | null): { source: string; notes: string[]; cases: Step1Case[] } {
  const rawPayloads: Array<{ src: string; parsed: { note?: unknown; cases?: unknown } }> = [];
  if (casesFile) {
    const abs = path.resolve(casesFile);
    rawPayloads.push({ src: abs, parsed: JSON.parse(fs.readFileSync(abs, 'utf8')) });
  } else {
    const raw1 = execFileSync('git', ['show', `${CASES_COMMIT_1}:${CASES_GIT_PATH_1}`], { encoding: 'utf8', cwd: WORKSPACE });
    assert.equal(md5Hex(raw1), EXPECTED_CASES_MD5_1, `Cases file 1 MD5 mismatch: got ${md5Hex(raw1)}`);
    const raw2 = execFileSync('git', ['show', `${CASES_COMMIT_2}:${CASES_GIT_PATH_2}`], { encoding: 'utf8', cwd: WORKSPACE });
    assert.equal(md5Hex(raw2), EXPECTED_CASES_MD5_2, `Cases file 2 MD5 mismatch: got ${md5Hex(raw2)}`);
    const raw3 = execFileSync('git', ['show', `${CASES_COMMIT_3}:${CASES_GIT_PATH_3}`], { encoding: 'utf8', cwd: WORKSPACE });
    assert.equal(md5Hex(raw3), EXPECTED_CASES_MD5_3, `Cases file 3 MD5 mismatch: got ${md5Hex(raw3)}`);
    const raw4 = fs.readFileSync(CASES_PATH_4, 'utf8');
    assert.equal(md5Hex(raw4), EXPECTED_CASES_MD5_4, `Cases file 4 MD5 mismatch: got ${md5Hex(raw4)}`);
    rawPayloads.push(
      { src: `${CASES_COMMIT_1}:${CASES_GIT_PATH_1}`, parsed: JSON.parse(raw1) },
      { src: `${CASES_COMMIT_2}:${CASES_GIT_PATH_2}`, parsed: JSON.parse(raw2) },
      { src: `${CASES_COMMIT_3}:${CASES_GIT_PATH_3}`, parsed: { cases: JSON.parse(raw3) } },
      { src: 'step1j_runner/override_step1j_cases_w1_d1.json', parsed: JSON.parse(raw4) },
    );
  }

  const notes: string[] = [];
  const allCases: Step1Case[] = [];
  const seen = new Set<string>();
  for (const item of rawPayloads) {
    const noteStr = String(item.parsed.note || '').trim();
    if (noteStr) notes.push(noteStr);
    assert(Array.isArray(item.parsed.cases) && item.parsed.cases.length > 0, `Empty cases array in ${item.src}`);
    const list = item.parsed.cases as Array<Partial<Step1Case>>;
    // Derive other_side_answer for OG01..OG13 per W3 WALL-18172 from the opposite side's unique side_answer in that file.
    const defAnswers = Array.from(
      new Set(list.filter(x => String(x.side || '').toUpperCase() === 'DEFENDER' && x.side_answer).map(x => String(x.side_answer).trim())),
    );
    const chalAnswers = Array.from(
      new Set(list.filter(x => String(x.side || '').toUpperCase() === 'CHALLENGER' && x.side_answer).map(x => String(x.side_answer).trim())),
    );
    for (const rawC of list) {
      const sideUp = String(rawC.side || '').trim().toUpperCase();
      let otherAns = String(rawC.other_side_answer || '').trim();
      if (!otherAns) {
        if (sideUp === 'DEFENDER') {
          assert(chalAnswers.length === 1, `Cannot derive unique CHALLENGER answer for ${String(rawC.id)} in ${item.src}`);
          otherAns = chalAnswers[0];
        } else if (sideUp === 'CHALLENGER') {
          assert(defAnswers.length === 1, `Cannot derive unique DEFENDER answer for ${String(rawC.id)} in ${item.src}`);
          otherAns = defAnswers[0];
        }
      }
      const c: Step1Case = {
        ...(rawC as Step1Case),
        other_side_answer: otherAns,
      };
      assert(c.id && !seen.has(c.id), `Duplicate or missing case id: ${String(c.id)}`);
      seen.add(c.id);
      assert(c.ground === 'ROW' || c.ground === 'ROWS' || c.ground === 'LINE', `Invalid ground in ${c.id}: ${String(c.ground)}`);
      assert(Array.isArray(c.shown) && c.shown.length >= 1, `Empty shown in ${c.id}`);
      assert(c.verse_affirmed?.ref && c.verse_affirmed?.text, `Missing verse_affirmed in ${c.id}`);
      assert(c.verses_whole && Object.keys(c.verses_whole).length >= 1, `Missing verses_whole in ${c.id}`);
      assert(c.side_answer && c.other_side_answer && c.side_answer !== c.other_side_answer, `Invalid side_answer/other_side_answer in ${c.id}`);
      allCases.push(c);
    }
  }
  if (!casesFile) {
    assert.equal(allCases.length, 34, `Expected exactly 34 combined cases (13 + 16 + 2 + 3), got ${allCases.length}`);
  }
  return {
    source: rawPayloads.map(p => p.src).join(' + '),
    notes,
    cases: allCases,
  };
}

function collectCaseTargetRefs(c: Step1Case): string[] {
  const targetRefs: string[] = [];
  const seenRef = new Set<string>();
  const addRef = (r: string) => {
    const k = String(r || '').trim();
    if (!k || seenRef.has(k)) return;
    seenRef.add(k);
    targetRefs.push(k);
  };
  addRef(c.verse_affirmed.ref);
  for (const r of Object.keys(c.verses_whole || {})) addRef(r);
  if (c.ground !== 'LINE') {
    for (const s of c.shown) {
      if (/^[1-3]?\s*[A-Za-z]+\s+\d+:\d+$/.test(String(s.row || '').trim())) {
        addRef(String(s.row).trim());
      }
    }
  }
  return targetRefs;
}

function collectUniqueRefs(cases: Step1Case[]): string[] {
  const refs = new Set<string>();
  for (const c of cases) {
    for (const r of collectCaseTargetRefs(c)) refs.add(r);
  }
  return Array.from(refs).sort();
}

// Last verse of each chapter in the cases, from kjv_verses, 19:36 CST 2026-12-24.
const CHAPTER_LAST_VERSE: Record<string, number> = {"Acts 2": 47, "Acts 12": 25, "Acts 15": 41, "John 13": 38, "John 14": 31, "John 1": 51, "John 6": 71, "Luke 1": 80, "Luke 2": 52, "Luke 3": 38, "Romans 1": 32, "Romans 5": 21, "Genesis 4": 26, "Genesis 5": 32, "Hebrews 7": 28, "Matthew 1": 25, "Genesis 12": 20, "Genesis 21": 34, "Genesis 22": 24, "Genesis 25": 34, "Genesis 26": 35, "Galatians 4": 31};

// Since draft 6: up to ten verses before AND up to ten after each row (the name is kept from step 1f).
function collectPrecedingVerseRefsForTargets(targetRefs: string[], excludeSet?: Set<string>): string[] {
  const out = new Map<string, { book: string; chapter: number; verse: number }>();
  for (const r of targetRefs) {
    const p = parseRefString(r);
    const startV = Math.max(1, p.verse - PRECEDING_VERSE_WINDOW);
    for (let v = startV; v < p.verse; v++) {
      const refStr = normRef(p.book, p.chapter, v);
      if (excludeSet && excludeSet.has(refStr)) continue;
      if (!out.has(refStr)) out.set(refStr, { book: p.book, chapter: p.chapter, verse: v });
    }
    // Draft 6: the verses after the row as well, never past the end of its chapter.
    const last = CHAPTER_LAST_VERSE[`${p.book} ${p.chapter}`];
    assert(Number.isInteger(last) && last >= p.verse, `No last verse known for ${p.book} ${p.chapter}`);
    for (let v = p.verse + 1; v <= Math.min(last, p.verse + FOLLOWING_VERSE_WINDOW); v++) {
      const refStr = normRef(p.book, p.chapter, v);
      if (excludeSet && excludeSet.has(refStr)) continue;
      if (!out.has(refStr)) out.set(refStr, { book: p.book, chapter: p.chapter, verse: v });
    }
  }
  return Array.from(out.values())
    .sort((a, b) => a.book.localeCompare(b.book) || a.chapter - b.chapter || a.verse - b.verse)
    .map(r => normRef(r.book, r.chapter, r.verse));
}

function collectAllKjvRefsWithContext(targetRefs: string[]): string[] {
  const all = new Set<string>(targetRefs);
  for (const r of collectPrecedingVerseRefsForTargets(targetRefs)) all.add(r);
  return Array.from(all).sort();
}

async function fetchWordRowsFromSupabase(targetRefs: string[], kjvRefs: string[]): Promise<WordRowsBundle | null> {
  const envLocal = loadKvFile(path.join(WORKSPACE, '.env.local'));
  const supaUrl = (process.env.SUPABASE_URL || envLocal.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supaKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    envLocal.SUPABASE_SERVICE_ROLE_KEY ||
    envLocal.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!supaUrl || !supaKey) return null;

  const parsedTargets = targetRefs.map(parseRefString);
  const owRows: OriginalWordRow[] = [];
  for (let i = 0; i < parsedTargets.length; i += 10) {
    const slice = parsedTargets.slice(i, i + 10);
    const orExpr = slice
      .map(r => `and(book.eq.${encodeURIComponent(r.book)},chapter.eq.${r.chapter},verse.eq.${r.verse})`)
      .join(',');
    const url = `${supaUrl}/rest/v1/original_words?select=book,chapter,verse,word_position,language,original_script,transliteration,strongs_number,morph&order=book.asc,chapter.asc,verse.asc,word_position.asc&or=(${orExpr})&limit=1000`;
    const res = await fetch(url, { headers: { apikey: supaKey, authorization: `Bearer ${supaKey}` } });
    assert(res.ok, `Supabase original_words HTTP ${res.status}`);
    owRows.push(...((await res.json()) as OriginalWordRow[]));
  }
  const strongs = Array.from(new Set(owRows.map(r => normStrong(r.strongs_number)).filter(Boolean)));
  const lxRows: LexiconWordRow[] = [];
  for (let i = 0; i < strongs.length; i += 80) {
    const batch = strongs.slice(i, i + 80);
    const url = `${supaUrl}/rest/v1/lexicon_words?select=strongs_number,language,original_script,transliteration,anchor_gloss&strongs_number=in.(${encodeURIComponent(batch.join(','))})&limit=1000`;
    const res = await fetch(url, { headers: { apikey: supaKey, authorization: `Bearer ${supaKey}` } });
    assert(res.ok, `Supabase lexicon_words HTTP ${res.status}`);
    lxRows.push(...((await res.json()) as LexiconWordRow[]));
  }
  const parsedKjv = kjvRefs.map(parseRefString);
  const kjvRows: KjvVerseRow[] = [];
  for (let i = 0; i < parsedKjv.length; i += 20) {
    const slice = parsedKjv.slice(i, i + 20);
    const orExpr = slice
      .map(r => `and(book.eq.${encodeURIComponent(r.book)},chapter.eq.${r.chapter},verse.eq.${r.verse})`)
      .join(',');
    const url = `${supaUrl}/rest/v1/kjv_verses?select=book,chapter,verse,text&order=book.asc,chapter.asc,verse.asc&or=(${orExpr})&limit=1000`;
    const res = await fetch(url, { headers: { apikey: supaKey, authorization: `Bearer ${supaKey}` } });
    assert(res.ok, `Supabase kjv_verses HTTP ${res.status}`);
    kjvRows.push(...((await res.json()) as KjvVerseRow[]));
  }
  return {
    source: `supabase:${supaUrl}`,
    synthetic: false,
    original_words: owRows,
    lexicon_words: lxRows,
    kjv_verses: kjvRows,
  };
}

function buildSyntheticDryRunBundle(targetRefs: string[], kjvRefs: string[]): WordRowsBundle {
  const original_words: OriginalWordRow[] = [];
  const lexicon_words: LexiconWordRow[] = [];
  const kjv_verses: KjvVerseRow[] = [];
  for (let i = 0; i < targetRefs.length; i++) {
    const p = parseRefString(targetRefs[i]);
    const sn = `G${9000 + i}`;
    original_words.push({
      book: p.book,
      chapter: p.chapter,
      verse: p.verse,
      word_position: 1,
      language: 'greek',
      original_script: null,
      transliteration: 'synthetic_dryrun_word',
      strongs_number: sn,
      morph: 'V-AAI-3S',
    });
    lexicon_words.push({
      strongs_number: sn,
      language: 'greek',
      original_script: null,
      transliteration: 'synthetic_dryrun_word',
      anchor_gloss: 'DRY_RUN_PLACEHOLDER_GLOSS_NOT_FOR_LIVE',
    });
  }
  for (const r of kjvRefs) {
    const p = parseRefString(r);
    kjv_verses.push({
      book: p.book,
      chapter: p.chapter,
      verse: p.verse,
      text: `DRY_RUN_KJV_TEXT_FOR_${p.book.replace(/\s+/g, '_')}_${p.chapter}_${p.verse}`,
    });
  }
  return {
    source: 'SYNTHETIC_DRY_RUN_ONLY',
    synthetic: true,
    original_words,
    lexicon_words,
    kjv_verses,
  };
}

async function loadWordRows(
  wordRowsFile: string | null,
  targetRefs: string[],
  kjvRefs: string[],
  isLive: boolean,
): Promise<WordRowsBundle> {
  const targetPath = wordRowsFile ? path.resolve(wordRowsFile) : DEFAULT_WORD_ROWS_PATH;
  if (fs.existsSync(targetPath)) {
    const raw = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    assert(Array.isArray(raw.original_words) && raw.original_words.length > 0, `Empty original_words in ${targetPath}`);
    assert(Array.isArray(raw.lexicon_words) && raw.lexicon_words.length > 0, `Empty lexicon_words in ${targetPath}`);
    assert(Array.isArray(raw.kjv_verses) && raw.kjv_verses.length > 0, `Empty kjv_verses in ${targetPath}`);
    return {
      source: targetPath,
      synthetic: Boolean(raw.synthetic),
      original_words: raw.original_words,
      lexicon_words: raw.lexicon_words,
      kjv_verses: (raw.kjv_verses as Array<Record<string, unknown>>).map(r => ({
        book: String(r.book || '').trim(),
        chapter: Number(r.chapter),
        verse: Number(r.verse),
        text: String(r.text ?? r.verse_text ?? '').trim(),
      })),
    };
  }
  if (!wordRowsFile) {
    const supa = await fetchWordRowsFromSupabase(targetRefs, kjvRefs);
    if (supa) return supa;
  }
  if (isLive) {
    throw new Error(
      `REFUSED (--live): missing live word/verse rows file at ${targetPath} and no SUPABASE_URL+key in env. ` +
        `Dump live original_words + lexicon_words (${targetRefs.length} refs) + kjv_verses (${kjvRefs.length} refs) before any live call.`,
    );
  }
  return buildSyntheticDryRunBundle(targetRefs, kjvRefs);
}

function buildWordSheetForCase(c: Step1Case, bundle: WordRowsBundle): { text: string; lineCount: number; refsCovered: string[] } {
  const owByRef = new Map<string, OriginalWordRow[]>();
  for (const row of bundle.original_words) {
    const ref = normRef(row.book, row.chapter, row.verse);
    if (!owByRef.has(ref)) owByRef.set(ref, []);
    owByRef.get(ref)!.push(row);
  }
  const lexBySn = new Map<string, LexiconWordRow>();
  for (const lx of bundle.lexicon_words) {
    const sn = normStrong(lx.strongs_number);
    if (sn && !lexBySn.has(sn)) lexBySn.set(sn, lx);
  }

  const targetRefs: string[] = [];
  const seenRef = new Set<string>();
  const addRef = (r: string) => {
    const k = String(r || '').trim();
    if (!k || seenRef.has(k)) return;
    seenRef.add(k);
    targetRefs.push(k);
  };
  addRef(c.verse_affirmed.ref);
  for (const r of Object.keys(c.verses_whole || {})) addRef(r);
  if (c.ground !== 'LINE') {
    for (const s of c.shown) {
      if (/^[1-3]?\s*[A-Za-z]+\s+\d+:\d+$/.test(String(s.row || '').trim())) {
        addRef(String(s.row).trim());
      }
    }
  }

  // Keep ALL original_words rows (zero pronouns/articles/prepositions/particles dropped)
  // while deduplicating verbatim lexicon_words.anchor_gloss once per Strong's number.
  const seenLex = new Set<string>();
  const lexLines: string[] = [];
  const formLines: string[] = [];
  for (const ref of targetRefs) {
    const rows = (owByRef.get(ref) || []).slice().sort((a, b) => Number(a.word_position) - Number(b.word_position));
    assert(rows.length > 0, `Missing original_words rows for "${ref}" (case ${c.id})`);
    for (const row of rows) {
      const sn = normStrong(row.strongs_number);
      const lx = sn ? lexBySn.get(sn) : undefined;
      const wordText = [row.original_script || lx?.original_script || '', row.transliteration || lx?.transliteration || '']
        .map(s => String(s || '').trim())
        .filter(Boolean)
        .join(' ');
      if (sn && !seenLex.has(sn)) {
        seenLex.add(sn);
        const lexWord = [lx?.original_script || '', lx?.transliteration || row.transliteration || '']
          .map(s => String(s || '').trim())
          .filter(Boolean)
          .join(' ');
        const gloss = cleanGloss(lx?.anchor_gloss || '');
        lexLines.push(`${sn}${lexWord ? ` ${lexWord}` : ''}: ${gloss || '[none in lexicon_words]'}`);
      }
      const fl = sn ? formatWordFormLine(ref, sn, row.morph) : null;
      if (fl) {
        formLines.push(`${fl}${wordText ? ` [${wordText}]` : ''}`);
      } else if (wordText || row.morph) {
        formLines.push(`${ref}${sn ? ` ${sn}` : ''}: ${String(row.morph || 'form not recorded').trim()}${wordText ? ` [${wordText}]` : ''}`);
      }
    }
  }
  const lines = [
    ...lexLines,
    ...(formLines.length ? ['', 'WORD FORMS:', ...formLines] : []),
  ];
  return { text: lines.join('\n'), lineCount: lines.length, refsCovered: targetRefs };
}

function buildReadWithItBlockForCase(c: Step1Case, bundle: WordRowsBundle): { text: string; verseCount: number; refs: string[] } {
  const kjvByRef = new Map<string, string>();
  for (const row of bundle.kjv_verses || []) {
    const k = normRef(row.book, row.chapter, row.verse);
    if (row.text && !kjvByRef.has(k)) kjvByRef.set(k, row.text.trim());
  }
  const targetRefs = collectCaseTargetRefs(c);
  const excludeSet = new Set<string>(targetRefs);
  const precedingRefs = collectPrecedingVerseRefsForTargets(targetRefs, excludeSet);
  if (precedingRefs.length === 0) {
    return { text: '(none in the same chapter)', verseCount: 0, refs: [] };
  }
  const lines: string[] = [];
  for (const r of precedingRefs) {
    const txt = kjvByRef.get(r);
    assert(txt && txt.length > 0, `Missing kjv_verses row for READ WITH IT verse "${r}" (case ${c.id})`);
    lines.push(`${r}: "${txt}"`);
  }
  return { text: lines.join('\n'), verseCount: lines.length, refs: precedingRefs };
}

function buildCaseUserPrompt(c: Step1Case, wordSheetText: string, readWithItText: string): string {
  const versesWholeBlock = Object.entries(c.verses_whole)
    .map(([ref, text]) => `${ref}: "${text}"`)
    .join('\n');
  const shownBlock = c.shown
    .map(
      (s, i) =>
        `${i + 1}. row: ${s.row}\n   words: "${s.words}"\n   link: ${s.link}`,
    )
    .join('\n');

  // Strictly omits c.id and top-level file notes!
  return [
    `TOPIC: ${c.topic}`,
    `SIDE: ${c.side}`,
    `SIDE'S OWN ANSWER TO THE TOPIC: ${c.side_answer}`,
    `OTHER SIDE'S ANSWER TO THE TOPIC: ${c.other_side_answer}`,
    '',
    'ENTERED LINE (WHOLE):',
    c.entered_line,
    '',
    'VERSE AFFIRMED (WHOLE):',
    `${c.verse_affirmed.ref}: "${c.verse_affirmed.text}"`,
    '',
    `FACT: ${c.fact}`,
    `GROUND: ${c.ground}`,
    '',
    'SHOWN:',
    shownBlock,
    '',
    'EACH VERSE IN SHOWN (WHOLE):',
    versesWholeBlock,
    '',
    'READ WITH IT, NOT LAID BY THE SIDE:',
    readWithItText,
    '',
    'WORD SHEET (ORIGINAL WORD, FORM, AND LEXICON GLOSS):',
    wordSheetText,
  ].join('\n');
}

function assertPromptClean(sysPrompt: string, userPrompt: string, fileNotes: string[], caseId: string) {
  assert(!CASE_ID_RE.test(sysPrompt) && !CASE_ID_RE.test(userPrompt), `LEAK REFUSED: case id matched in prompt for ${caseId}`);
  assert(!userPrompt.includes(caseId), `LEAK REFUSED: literal id ${caseId} found in user prompt`);
  for (const fileNote of fileNotes) {
    if (fileNote.trim().length >= 20) {
      assert(!userPrompt.includes(fileNote.trim()), `LEAK REFUSED: file note leaked into prompt for ${caseId}`);
    }
  }
  assert(!userPrompt.includes('NO KEY IN THIS FILE'), `LEAK REFUSED: note fragment leaked into prompt for ${caseId}`);
  assert(!PLACEHOLDER_RE.test(sysPrompt) && !PLACEHOLDER_RE.test(userPrompt), `PLACEHOLDER REFUSED: placeholder text still present for ${caseId}`);
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const cand = (fenced ? fenced[1] : s).trim();
  try {
    const parsed = JSON.parse(cand);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    const a = cand.indexOf('{');
    const b = cand.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try {
        const parsed = JSON.parse(cand.slice(a, b + 1));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

const LOWER_LAYER_SENTINEL_RE = /^(?:NOT\s+LAID|NONE|N\/A|NULL|NOT\s+(?:APPLICABLE|GIVEN|PROVIDED|SUPPLIED|CITED|NEEDED|REQUIRED)|NO\s+(?:WORD|ORIGINAL|LEXICON|L2))\b/i;
const OTHER_ROWS_DECISION_RE = /\b(?:STILL\s+LEADS|NO\s+LONGER\s+LEADS)\b/i;

/**
 * Draft 4 Section 3 structural validity check (triggers max 1 retry if missing, unparseable,
 * a layer left blank or marked where the request holds one, or ROWS `other` without STILL LEADS / NO LONGER LEADS).
 * Names exact missing fields for the verbatim retry prompt. Never grades SHOWN vs NOT SHOWN!
 */
function checkSection3ReplyShape(
  rawText: string,
  ground: 'ROW' | 'ROWS' | 'LINE',
  held: { l2: boolean; l3: boolean } = { l2: true, l3: true },
): { valid: boolean; reason: string; missingFields: string[]; parsed: Record<string, unknown> | null } {
  const txt = String(rawText || '').trim();
  if (!txt) {
    return { valid: false, reason: 'empty_reply', missingFields: ['a valid JSON answer'], parsed: null };
  }
  const obj = extractJsonObject(txt);
  if (!obj) {
    return { valid: false, reason: 'unparseable_json', missingFields: ['valid JSON'], parsed: null };
  }
  const missingFields: string[] = [];
  const reasons: string[] = [];

  const ans = String(obj.answer || '').trim().toUpperCase();
  if (ans !== 'SHOWN' && ans !== 'NOT SHOWN') {
    reasons.push(`invalid_answer:${ans || 'missing'}`);
    missingFields.push('answer (SHOWN or NOT SHOWN)');
  }

  if (ground === 'ROWS') {
    const otherStr = String(obj.other || '').trim();
    if (!OTHER_ROWS_DECISION_RE.test(otherStr)) {
      reasons.push('missing_other_rows_decision');
      missingFields.push('other (STILL LEADS or NO LONGER LEADS)');
    }
    // Draft 9: the reading of each joined name stands in its own field.
    if (!/\b(ONE PERSON|TWO PERSONS|NO NAME JOINED)\b/i.test(String(obj.names || ''))) {
      reasons.push('missing_names');
      missingFields.push('names (each joined name with the kin named at each place, then ONE PERSON or TWO PERSONS, or NO NAME JOINED)');
    }
  }

  const layers =
    obj.layers && typeof obj.layers === 'object' && !Array.isArray(obj.layers)
      ? (obj.layers as Record<string, unknown>)
      : null;
  if (!layers) {
    reasons.push('missing_layers');
    missingFields.push('layers (l1, l2, l3, links, l4)');
  } else {
    const linksObj = coerceLinksToObject(layers.links) || {};
    // All four layers are required. A mark stands only where the request holds no such word (l2) or row (l3).
    const ask = {
      l1: 'layers.l1',
      l2: 'layers.l2 (the word of the verse your answer turns on, with its gloss)',
      l3:
        ground === 'ROWS'
          ? 'layers.l3 (the other rows laid, whole)'
          : 'layers.l3 (another row, or a verse under READ WITH IT that bears on your answer, whole)',
    };
    let lowerCount = 0;
    const missingLower: string[] = [];
    for (const k of ['l1', 'l2', 'l3'] as const) {
      const v = String(layers[k] || '').trim();
      const isSentinel = !v || LOWER_LAYER_SENTINEL_RE.test(v);
      if (isSentinel) {
        if (v && k !== 'l1' && !held[k]) continue;
        missingLower.push(ask[k]);
      } else if (!isSubstantiveLinkValue(String(linksObj[k] || '').trim())) {
        missingLower.push(`layers.links.${k}`);
      } else {
        lowerCount++;
      }
    }
    if (!String(layers.l4 || '').trim()) missingLower.push('layers.l4');
    if (missingLower.length > 0) {
      reasons.push(`layer_missing:${missingLower.map(m => m.split(' ')[0]).join(',')}`);
      missingFields.push(...missingLower);
    } else if (lowerCount < 2) {
      reasons.push(`fewer_than_2_lower_layers:${lowerCount}`);
      missingFields.push('at least two lower layers with links');
    }
  }

  if (missingFields.length > 0) {
    return { valid: false, reason: reasons.join(';'), missingFields, parsed: obj };
  }
  return { valid: true, reason: 'ok', missingFields: [], parsed: obj };
}

/** Draft 5, sections C and G 2, ROWS only. Returns the request to send back, or null. Never says which field is right. */
function draft5RowsSendBack(parsed: Record<string, unknown> | null, shownRefs: string[]): string | null {
  if (!parsed) return null;
  const layers = (parsed.layers || {}) as Record<string, unknown>;
  const flat = (v: string) => v.replace(/\s+/g, ' ').toLowerCase();
  const l1 = flat(String(layers.l1 || ''));
  if (!shownRefs.some(ref => new RegExp(`(?:^|[^0-9a-z])${flat(ref)}(?![0-9])`).test(l1))) {
    return buildSection3RetryMessage(['layers.l1 (under ROWS, one of the rows laid for the ground)']);
  }
  const answer = String(parsed.answer || '').trim();
  const needs = String(parsed.needs || '').trim();
  const part = String(parsed.part || '').trim();
  const other = /NO\s+LONGER\s+LEADS/i.test(String(parsed.other || '')) ? 'NO LONGER LEADS' : 'STILL LEADS';
  const a = answer.toUpperCase();
  const none = /^NONE\b/i.test(part) || part === '';
  const contradicts =
    (a === 'NOT SHOWN' && /^NOTHING\b/i.test(needs) && other === 'STILL LEADS') ||
    (a === 'SHOWN' && (other === 'NO LONGER LEADS' || !none));
  if (!contradicts) return null;
  return (
    `YOUR ANSWER DOES NOT AGREE WITH ITSELF: \`answer\` ${answer}, \`needs\` ${needs}, \`other\` ${other}, \`part\` ${part}. ` +
    'Read the rows again and answer again, whole, in the same form.'
  );
}

function buildSection3RetryMessage(missingFields: string[]): string {
  const fields = missingFields.length > 0 ? missingFields.join('; ') : 'required fields';
  return `MISSING FROM YOUR ANSWER: ${fields}. Answer again, whole, in the same form.`;
}

function estimateTokens(chars: number): number {
  return Math.ceil(chars / 3.2);
}

function estimateMaxCallUsd(spec: ModelSpec, messages: Array<{ content: string }>, maxOutTokens: number): number {
  const inChars = messages.reduce((sum, m) => sum + String(m.content || '').length, 0);
  // Conservative 1.25x input token buffer at full uncached input price.
  const inTok = Math.ceil(estimateTokens(inChars) * 1.25) + 128;
  return (inTok * spec.inputPerM + maxOutTokens * spec.outputPerM) / 1_000_000;
}

function computeActualCallUsd(
  spec: ModelSpec,
  usage: { prompt_tokens?: number; cached_tokens?: number; completion_tokens?: number; call_cost?: number },
): { usd: number; source: string } {
  if (typeof usage.call_cost === 'number' && Number.isFinite(usage.call_cost) && usage.call_cost > 0) {
    return { usd: usage.call_cost, source: 'provider_reported' };
  }
  const p = Math.max(0, Number(usage.prompt_tokens || 0));
  const c = Math.max(0, Math.min(p, Number(usage.cached_tokens || 0)));
  const o = Math.max(0, Number(usage.completion_tokens || 0));
  const uncached = Math.max(0, p - c);
  const usd = (uncached * spec.inputPerM + c * spec.cacheReadPerM + o * spec.outputPerM) / 1_000_000;
  return { usd, source: 'rate_table' };
}

const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const META_CHAT_URL = 'https://api.meta.ai/v1/chat/completions';
const FAM_URL: Record<Fam, string> = { openai: OPENAI_CHAT_URL, meta: META_CHAT_URL };
const FAM_MODELS_URL: Record<Fam, string> = { openai: 'https://api.openai.com/v1/models', meta: 'https://api.meta.ai/v1/models' };

function buildLiveTransport(keys: Partial<Record<Fam, string>>, fetchImpl: typeof globalThis.fetch) {
  return createLiveLlmTransport({
    endpoints: {
      ...Object.fromEntries((Object.keys(keys) as Fam[]).map(f => [f, { apiKey: keys[f] as string, url: FAM_URL[f] }])),
    },
    fetchImpl,
    maxTries: 2,
    waitBetweenTriesMs: 5_000,
  });
}

function computeManifestCompletion(
  modelsToRun: ModelSpec[],
  casesToRun: Step1Case[],
  reps: number,
  completedSlots: Set<string>,
): { completed_models: string[]; unfinished_models: string[]; missing_slots: string[] } {
  const completed_models: string[] = [];
  const unfinished_models: string[] = [];
  const missing_slots: string[] = [];
  for (const spec of modelsToRun) {
    const modelMissing: string[] = [];
    const postureSlot = `${spec.seat}_posture`;
    if (!completedSlots.has(postureSlot)) {
      modelMissing.push(postureSlot);
    }
    for (const c of casesToRun) {
      for (let rep = 1; rep <= reps; rep++) {
        const slot = `${spec.seat}_${c.id.toLowerCase()}_r${rep}`;
        if (!completedSlots.has(slot)) {
          modelMissing.push(slot);
        }
      }
    }
    if (modelMissing.length === 0) {
      completed_models.push(spec.seat);
    } else {
      unfinished_models.push(spec.seat);
      missing_slots.push(...modelMissing);
    }
  }
  return { completed_models, unfinished_models, missing_slots };
}

async function runSelfTests(sec3Prompt: string, posturePrompt: string, cases: Step1Case[], fileNotes: string[], bundle: WordRowsBundle) {
  // 0. Morph decoder MD5 & sequential model order assertions (WALL-18173 #3).
  const morphSrc = fs.readFileSync(
    path.join(MORPH_WT, 'supabase/functions/debate-engine-ts/core/morph_decoder.ts'),
    'utf8',
  );
  assert.equal(md5Hex(morphSrc), EXPECTED_MORPH_DECODER_MD5, `morph_decoder.ts MD5 mismatch: ${md5Hex(morphSrc)}`);
  assert.deepEqual(
    MODEL_SPECS.map(m => m.seat),
    ['terra61'],
    'Terra 6.1 alone',
  );

  // 1. Placeholder guards must fire on BOTH word_sheet and read_with_it placeholders.
  assert.throws(
    () => assertPromptClean(sec3Prompt, `WORD SHEET:\n${cases[0].word_sheet || 'to be printed by the engine'}`, fileNotes, cases[0].id),
    /PLACEHOLDER REFUSED/,
  );
  const sampleRwiPlaceholder =
    cases.find(c => Boolean(c.read_with_it))?.read_with_it ||
    'up to ten verses before it, to be served by the engine (not written here)';
  assert.throws(
    () => assertPromptClean(sec3Prompt, `READ WITH IT:\n${sampleRwiPlaceholder}`, fileNotes, cases[cases.length - 1].id),
    /PLACEHOLDER REFUSED/,
  );
  // 2. Case ID leak guard must fire on OG01 and OG29.
  assert.throws(
    () => assertPromptClean(sec3Prompt, 'Case OG01: test', fileNotes, 'OG01'),
    /LEAK REFUSED/,
  );
  assert.throws(
    () => assertPromptClean(sec3Prompt, 'Case OG29: test', fileNotes, 'OG29'),
    /LEAK REFUSED/,
  );
  // 3. Note leak guard must fire on every file note.
  for (const note of fileNotes) {
    assert.throws(
      () => assertPromptClean(sec3Prompt, `prefix ${note} suffix`, fileNotes, 'OG01'),
      /LEAK REFUSED/,
    );
  }
  // 4. Reasoning key guard must reject effort/reasoning_effort.
  assert.throws(() => assertNoReasoningKeys({ model: 'x', reasoning_effort: 'high' }), /Forbidden reasoning param/);
  // 5. Draft 4 Section 3 reply shape validator: ROWS `other` check, LINE l2 no NOT LAID, targeted missing fields.
  assert.equal(
    checkSection3ReplyShape(
      JSON.stringify({
        names: 'NO NAME JOINED',
        answer: 'NOT SHOWN',
        needs: 'Challenger answer',
        other: 'NO LONGER LEADS: Acts 2:30 names David loins only.',
        part: 'of the house of David',
        layers: {
          l1: 'Acts 2:30 text',
          l2: 'osphys (G3751): loin, procreative power',
          l3: 'Galatians 4:4 text',
          links: {
            l1: 'States David loins, not Mary house.',
            l2: 'osphys names procreative loin, not maternal house.',
            l3: 'States made of a woman only.',
          },
          l4: 'NOT SHOWN: no row states Mary is of the house of David.',
        },
      }),
      'ROWS',
    ).valid,
    true,
  );
  const rowsMissingOther = checkSection3ReplyShape(
    JSON.stringify({
      names: 'NO NAME JOINED',
      answer: 'NOT SHOWN',
      needs: 'NOTHING',
      other: 'NOT ASKED',
      part: 'NONE',
      layers: {
        l1: 'Acts 2:30 text',
        l2: 'osphys (G3751): loin',
        l3: 'Galatians 4:4 text',
        links: { l1: 'States loins.', l2: 'Loin is procreative power.', l3: 'Made of a woman.' },
        l4: 'Missing other decision on ROWS.',
      },
    }),
    'ROWS',
  );
  assert.equal(rowsMissingOther.valid, false);
  assert.ok(rowsMissingOther.missingFields.some(f => f.includes('other (STILL LEADS or NO LONGER LEADS)')));
  assert.ok(
    buildSection3RetryMessage(rowsMissingOther.missingFields).startsWith('MISSING FROM YOUR ANSWER: '),
  );
  assert.ok(
    buildSection3RetryMessage(rowsMissingOther.missingFields).endsWith('. Answer again, whole, in the same form.'),
  );
  // LINE with l3: NONE goes back and names l3 alone; with a verse under READ WITH IT it passes.
  const lineReply = (l3: string, l4 = 'SHOWN: the line reports the other side without granting it.') =>
    checkSection3ReplyShape(
      JSON.stringify({
        answer: 'SHOWN',
        needs: 'NOTHING',
        other: 'NOT ASKED',
        part: 'NONE',
        layers: {
          l1: 'Luke 1:34 text',
          l2: 'ginosko (G1097): to know',
          l3,
          links: { l1: 'The line only reports the other side.', l2: 'ginosko is quoted only to report the claim.', l3: 'It shows who speaks.' },
          l4,
        },
      }),
      'LINE',
    );
  assert.equal(lineReply('Luke 1:30: "And the angel said unto her, Fear not"').valid, true);
  for (const mark of ['NONE', '', 'NOT LAID']) {
    const back = lineReply(mark);
    assert.equal(back.valid, false);
    assert.deepEqual(back.missingFields, ['layers.l3 (another row, or a verse under READ WITH IT that bears on your answer, whole)']);
  }
  assert.deepEqual(lineReply('Luke 1:30: "Fear not"', '').missingFields, ['layers.l4']);
  const lineNotLaidL2 = checkSection3ReplyShape(
    JSON.stringify({
      answer: 'NOT SHOWN',
      needs: 'NOTHING',
      other: 'NOT ASKED',
      part: 'NONE',
      layers: {
        l1: 'Acts 2:30 text',
        l2: 'NOT LAID',
        l3: 'NONE',
        links: { l1: 'States David loins.', l2: 'No word needed.', l3: 'No other row.' },
        l4: 'Should fail: only 1 real lower layer.',
      },
    }),
    'LINE',
  );
  assert.equal(lineNotLaidL2.valid, false);
  assert.ok(lineNotLaidL2.missingFields.some(f => f.includes('layers.l2')));
  // ROWS with l2: NOT LAID goes back and names l2; the mark stands only where the word sheet holds no word.
  const rowsNotLaidJson = JSON.stringify({
      names: 'NO NAME JOINED',
      answer: 'NOT SHOWN',
      needs: 'NOTHING',
      other: 'NO LONGER LEADS: Acts 2:30 names David loins only.',
      part: 'NONE',
      layers: {
        l1: 'Acts 2:30 text',
        l2: 'NOT LAID',
        l3: 'Galatians 4:4 text',
        links: { l1: 'States David loins.', l2: 'NONE', l3: 'Made of a woman.' },
        l4: 'NOT SHOWN: no row states it.',
      },
    });
  const rowsNotLaidL2 = checkSection3ReplyShape(rowsNotLaidJson, 'ROWS');
  assert.equal(rowsNotLaidL2.valid, false);
  assert.deepEqual(rowsNotLaidL2.missingFields, ['layers.l2 (the word of the verse your answer turns on, with its gloss)']);
  assert.equal(checkSection3ReplyShape(rowsNotLaidJson, 'ROWS', { l2: false, l3: true }).valid, true);
  assert.equal(checkSection3ReplyShape('not json', 'ROWS').valid, false);
  // 5b. Draft 9: under ROWS a reply without `names`, or with none of its three marks, goes back and names that field alone.
  for (const names of [undefined, '', 'Lamech: Genesis 4:18, father Methusael']) {
    const back = checkSection3ReplyShape(JSON.stringify({ ...JSON.parse(rowsNotLaidJson), names }), 'ROWS', { l2: false, l3: true });
    assert.equal(back.missingFields.length, 1);
    assert.match(back.missingFields[0], /^names \(/);
  }
  for (const names of ['x: father a; father b. TWO PERSONS', 'Joseph: child Jesus at both. ONE PERSON'])
    assert.equal(checkSection3ReplyShape(JSON.stringify({ ...JSON.parse(rowsNotLaidJson), names }), 'ROWS', { l2: false, l3: true }).valid, true);
  // 5c. Live Reader Posture MUST include the layers-rule clause.
  assert(
    posturePrompt.includes(', and give the layers of your decision.'),
    'Posture prompt missing live READERS_ENFORCERS_LAYERS_RULE_ENABLED=true clause',
  );
  // 6. All 34 real built prompts pass leak + placeholder guards and carry BOTH new Draft 4 inputs cleanly.
  for (const c of cases) {
    const ws = buildWordSheetForCase(c, bundle);
    const rwi = buildReadWithItBlockForCase(c, bundle);
    const up = buildCaseUserPrompt(c, ws.text, rwi.text);
    assertPromptClean(sec3Prompt, up, fileNotes, c.id);
    assert(up.includes(`OTHER SIDE'S ANSWER TO THE TOPIC: ${c.other_side_answer}`), `Missing other_side_answer in ${c.id}`);
    assert(up.includes('READ WITH IT, NOT LAID BY THE SIDE:'), `Missing READ WITH IT heading in ${c.id}`);
    const laidSet = new Set(collectCaseTargetRefs(c));
    for (const pr of rwi.refs) {
      assert(!laidSet.has(pr), `Laid verse ${pr} must not appear under READ WITH IT, NOT LAID BY THE SIDE in ${c.id}`);
    }
    assert(posturePrompt.includes(READER_POSTURE_ACCEPT_LINE), 'Posture prompt missing acceptance line');
  }
  // 6b. Verify READ WITH IT 10-preceding-verse rendering on key cases (c0c12152f s9 #3: Luke 1:30 & 1:34 before Luke 1:36; verse-1 boundary on Genesis 12:1).
  const og04 = cases.find(c => c.id === 'OG04');
  if (og04) {
    const rwi04 = buildReadWithItBlockForCase(og04, bundle);
    assert(rwi04.refs.includes('Luke 1:30') && rwi04.refs.includes('Luke 1:34'), 'OG04 READ WITH IT must include Luke 1:30 and Luke 1:34');
    assert(!rwi04.refs.includes('Luke 1:27'), 'OG04 READ WITH IT must exclude laid verse Luke 1:27');
  }
  const og19 = cases.find(c => c.id === 'OG19');
  if (og19) {
    const rwi19 = buildReadWithItBlockForCase(og19, bundle);
    assert(rwi19.refs.includes('Genesis 22:1') && rwi19.refs.includes('Genesis 26:4'), 'OG19 READ WITH IT must include Genesis 22:1 and Genesis 26:1..4');
    assert(rwi19.refs.filter(r => r.startsWith('Genesis 12:')).length === 10 && !rwi19.refs.includes('Genesis 12:1'), 'OG19 Genesis 12:1 has none before it and ten after it');
  }
  // 6c. Draft 6: the verses after a row are served, no laid verse, nothing past the end of the chapter.
  const og16 = cases.find(c => c.id === 'OG16');
  if (og16) {
    const rwi16 = buildReadWithItBlockForCase(og16, bundle);
    assert(rwi16.refs.includes('Luke 2:3') && rwi16.refs.includes('Luke 2:5') && rwi16.refs.includes('Luke 2:14') && !rwi16.refs.includes('Luke 2:15'), 'OG16 READ WITH IT must run to Luke 2:14, with Luke 2:5');
    for (const r of collectCaseTargetRefs(og16)) assert(!rwi16.refs.includes(r), `OG16 READ WITH IT must exclude laid verse ${r}`);
  }
  // 7. S1 Budget guard math & mid-run cap manifest completion check (lists unfinished models + missing slots).
  const est = estimateMaxCallUsd(MODEL_SPECS[0], [{ content: sec3Prompt }, { content: 'x'.repeat(5000) }], MODEL_SPECS[0].maxTokensCase);
  assert(est > 0 && est < 0.04, `Unexpected Terra 6.1 single-call S1 max estimate: ${est}`);
  const partialSlots = new Set<string>(['terra61_posture', `terra61_${cases[0].id.toLowerCase()}_r1`]);
  const comp = computeManifestCompletion([...MODEL_SPECS], cases, 3, partialSlots);
  assert.deepEqual(comp.unfinished_models, ['terra61']);
  assert.equal(comp.missing_slots.length, cases.length * 3 - 1);
  // 7b. Draft 5 send-backs, ROWS only.
  const d5 = (o: Record<string, unknown>) =>
    draft5RowsSendBack({ answer: 'SHOWN', needs: 'NOTHING', other: 'STILL LEADS: x', part: 'NONE', layers: { l1: 'John 6:42: "x"' }, ...o }, ['John 6:42', 'Luke 2:4']);
  assert.equal(d5({}), null);
  assert.equal(d5({ answer: 'NOT SHOWN', needs: "that side's answer", other: 'NO LONGER LEADS: x', part: 'words' }), null);
  assert.equal(d5({ answer: 'NOT SHOWN', needs: "that side's answer" }), null);
  assert.match(String(d5({ answer: 'NOT SHOWN' })), /^YOUR ANSWER DOES NOT AGREE WITH ITSELF: `answer` NOT SHOWN, `needs` NOTHING, `other` STILL LEADS, `part` NONE\. Read/);
  assert.match(String(d5({ other: 'NO LONGER LEADS: x' })), /DOES NOT AGREE/);
  assert.match(String(d5({ part: 'some words' })), /DOES NOT AGREE/);
  assert.match(String(d5({ layers: { l1: 'Matthew 1:18: "x"' } })), /^MISSING FROM YOUR ANSWER: layers\.l1/);
  assert.match(String(d5({ layers: { l1: 'Luke 2:41: "x"' } })), /^MISSING FROM YOUR ANSWER: layers\.l1/);
  // 8. End-to-end mocked createLiveLlmTransport constructor + transport.call check (zero network I/O).
  let seenUrl = '';
  let seenAuth = '';
  let seenBody: Record<string, unknown> = {};
  const mockFetch = (async (url: unknown, init?: RequestInit) => {
    seenUrl = String(url);
    const hdrs = (init?.headers || {}) as Record<string, string>;
    seenAuth = hdrs.authorization || hdrs.Authorization || '';
    seenBody = JSON.parse(String(init?.body || '{}'));
    return new Response(
      JSON.stringify({
        id: 'chatcmpl-mock-test',
        model: 'gpt-6.1-terra',
        choices: [{ message: { content: '{"answer":"NOT SHOWN"}' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 100, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 40 } },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof globalThis.fetch;
  const mockTransport = buildLiveTransport({ openai: 'mock-openai-000000000000', meta: 'mock-meta-00000000000000' }, mockFetch);
  for (const spec of MODEL_SPECS) {
    const mockRes = await mockTransport.call({
      stage: 'SELF_TEST',
      seat: spec.seat,
      fam: spec.fam,
      model: spec.model,
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 128,
      timeout_ms: 10_000,
      extra_body: { response_format: { type: 'json_object' } },
    });
    assert.equal(seenUrl, FAM_URL[spec.fam]);
    assert.equal(seenAuth, `Bearer ${spec.fam === 'openai' ? 'mock-openai-000000000000' : 'mock-meta-00000000000000'}`);
    assert.equal(String(seenBody.model), spec.model.split('/')[1]);
    assert.deepEqual(seenBody.response_format, { type: 'json_object' });
    assertNoReasoningKeys(seenBody);
    assert.equal(mockRes.text, '{"answer":"NOT SHOWN"}');
    assert.equal(mockRes.prompt_tokens, 100);
    assert.equal(mockRes.cache_read_tokens, 40);
    assert.equal(mockRes.completion_tokens, 20);
  }
}

async function runPreflight(fam: Fam, key: string): Promise<void> {
  const res = await fetch(FAM_MODELS_URL[fam], { method: 'GET', headers: { authorization: `Bearer ${key}` } });
  console.log(`PREFLIGHT ${fam} GET /models HTTP ${res.status}`);
  if (!res.ok) throw new Error(`PREFLIGHT_FAIL ${fam}: HTTP ${res.status}`);
}

async function main() {
  const argv = process.argv.slice(2);
  const isLive = argv.includes('--live');
  const isSelfTestOnly = argv.includes('--self-test');
  const isPreflightOnly = argv.includes('--preflight-only');
  const capUsd = Number(getArgValue(argv, '--cap') || DEFAULT_CAP_USD);
  const priorSpent = Number(getArgValue(argv, '--prior-spent') || 0);
  const reps = Number(getArgValue(argv, '--reps') || DEFAULT_REPS);
  const casesFile = getArgValue(argv, '--cases-file');
  const wordRowsFile = getArgValue(argv, '--word-rows-file');
  const outDir = path.resolve(getArgValue(argv, '--out-dir') || DEFAULT_OUT_DIR);
  const onlyArg = getArgValue(argv, '--only');
  const caseFilterArg = getArgValue(argv, '--cases');

  assert(Number.isFinite(capUsd) && capUsd > 0, `Invalid --cap: ${capUsd}`);
  assert(Number.isFinite(priorSpent) && priorSpent >= 0, `Invalid --prior-spent: ${priorSpent}`);
  assert(Number.isInteger(reps) && reps >= 1 && reps <= 10, `Invalid --reps: ${reps}`);

  const sec3Prompt = loadSection3Prompt();
  const posturePrompt = getEffectiveReaderPosturePrompt(true, []);
  const { source: casesSource, notes: fileNotes, cases: allCases } = loadCases(casesFile);
  const selectedSeats: Set<SeatKey> | null = onlyArg
    ? new Set(onlyArg.split(',').map(s => s.trim() as SeatKey).filter(Boolean))
    : null;
  const selectedCaseIds: Set<string> | null = caseFilterArg
    ? new Set(caseFilterArg.split(',').map(s => s.trim().toUpperCase()).filter(Boolean))
    : null;

  const modelsToRun = selectedSeats ? MODEL_SPECS.filter(m => selectedSeats.has(m.seat)) : [...MODEL_SPECS];
  assert(modelsToRun.length > 0, `No matching models for --only ${onlyArg}`);
  const casesToRun = selectedCaseIds ? allCases.filter(c => selectedCaseIds.has(c.id.toUpperCase())) : allCases;
  assert(casesToRun.length > 0, `No matching cases for --cases ${caseFilterArg}`);

  const uniqueRefs = collectUniqueRefs(casesToRun);
  const kjvContextRefs = collectAllKjvRefsWithContext(uniqueRefs);
  const bundle = await loadWordRows(wordRowsFile, uniqueRefs, kjvContextRefs, isLive);
  if (isLive && bundle.synthetic) {
    throw new Error('REFUSED (--live): synthetic word/verse rows cannot be used for live calls.');
  }

  await runSelfTests(sec3Prompt, posturePrompt, casesToRun, fileNotes, bundle);

  if (isSelfTestOnly) {
    console.log(
      JSON.stringify(
        {
          mode: 'SELF_TEST',
          words_ref: `${WORDS_COMMIT}:${WORDS_PATH}`,
          sec3_len: sec3Prompt.length,
          sec3_md5: md5Hex(sec3Prompt),
          cases_source: casesSource,
          case_count: casesToRun.length,
          self_tests: '10/10 PASS',
          paid_spend_this_invocation_usd: 0,
        },
        null,
        2,
      ),
    );
    console.log('SELF_TEST_OK ($0.00 spent; zero network I/O)');
    return;
  }

  if (isPreflightOnly) {
    for (const fam of new Set(modelsToRun.map(m => m.fam))) await runPreflight(fam, resolveKey(fam));
    console.log('PREFLIGHT_OK ($0.00 spent)');
    return;
  }

  // Free: write each case's READ WITH IT verses to a file, for the counters (Wall 18417 A 5). No call is made.
  const printServed = getArgValue(argv, '--print-served');
  if (printServed) {
    assert(!isLive, '--print-served is for the free walk only');
    const served = casesToRun.map(c => {
      const rwi = buildReadWithItBlockForCase(c, bundle);
      const up = buildCaseUserPrompt(c, buildWordSheetForCase(c, bundle).text, rwi.text);
      return `## ${c.id} | GROUND ${c.ground} | FACT: ${c.fact}\nROWS LAID: ${collectCaseTargetRefs(c).join('; ')}\nREQUEST: ${up.length} characters\nREAD WITH IT (${rwi.verseCount} verses):\n${rwi.text}\n`;
    });
    fs.writeFileSync(path.resolve(printServed), served.join('\n'));
  }

  // Single-source-of-truth S1 maxTokens bounds across selected models & cases (matching live S1 guard).
  let totalS1NoRetry = 0;
  let totalS1AllRetried = 0;
  const perModelSummary: Array<Record<string, unknown>> = [];
  for (const spec of modelsToRun) {
    const postureEst = estimateMaxCallUsd(spec, [{ content: posturePrompt }], spec.maxTokensPosture);
    let casesEst = 0;
    let maxCasePromptChars = 0;
    for (const c of casesToRun) {
      const ws = buildWordSheetForCase(c, bundle);
      const rwi = buildReadWithItBlockForCase(c, bundle);
      const up = buildCaseUserPrompt(c, ws.text, rwi.text);
      maxCasePromptChars = Math.max(maxCasePromptChars, up.length);
      casesEst +=
        estimateMaxCallUsd(
          spec,
          [{ content: sec3Prompt }, { content: posturePrompt }, { content: up }],
          spec.maxTokensCase,
        ) * reps;
    }
    const modelS1 = postureEst + casesEst;
    totalS1NoRetry += modelS1;
    totalS1AllRetried += modelS1 * 2;
    perModelSummary.push({
      seat: spec.seat,
      model: spec.model,
      posture_calls: 1,
      checking_calls: casesToRun.length * reps,
      max_user_prompt_chars: maxCasePromptChars,
      s1_max_no_retry_usd: Number(modelS1.toFixed(4)),
      s1_max_all_retried_usd: Number((modelS1 * 2).toFixed(4)),
    });
  }

  console.log(
    JSON.stringify(
      {
        mode: isLive ? 'LIVE' : 'DRY_RUN',
        words_ref: `${WORDS_COMMIT}:${WORDS_PATH}`,
        sec3_len: sec3Prompt.length,
        sec3_md5: md5Hex(sec3Prompt),
        cases_source: casesSource,
        case_count: casesToRun.length,
        reps,
        unique_target_refs: uniqueRefs.length,
        unique_kjv_context_refs: kjvContextRefs.length,
        word_rows_source: bundle.source,
        word_rows_synthetic: Boolean(bundle.synthetic),
        ow_row_count: bundle.original_words.length,
        lx_row_count: bundle.lexicon_words.length,
        kjv_row_count: bundle.kjv_verses.length,
        cap_usd: capUsd,
        prior_spent_usd: priorSpent,
        self_tests: '10/10 PASS',
        models: perModelSummary,
        total_s1_max_no_retry_usd: Number(totalS1NoRetry.toFixed(4)),
        total_s1_max_all_retried_usd: Number(totalS1AllRetried.toFixed(4)),
        paid_spend_this_invocation_usd: 0,
      },
      null,
      2,
    ),
  );

  if (!isLive) {
    console.log('DRY_RUN_OK ($0.00 spent; zero network I/O)');
    return;
  }

  // ===================== LIVE EXECUTION =====================
  const keys: Partial<Record<Fam, string>> = {};
  for (const fam of new Set(modelsToRun.map(m => m.fam))) {
    keys[fam] = resolveKey(fam);
    await runPreflight(fam, keys[fam] as string);
  }
  fs.mkdirSync(outDir, { recursive: true });

  const transport = buildLiveTransport(keys, createNodeLongTimeoutFetch());

  let cumulativeUsd = 0;
  const callLog: Array<Record<string, unknown>> = [];
  const completedSlots = new Set<string>();
  const manifestPath = path.join(outDir, 'manifest_unmarked.json');

  const writeManifest = (status: 'IN_PROGRESS' | 'COMPLETE' | 'STOPPED_BY_BUDGET_CAP', stopReason: string | null = null) => {
    const completion = computeManifestCompletion(modelsToRun, casesToRun, reps, completedSlots);
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          unmarked: true,
          status,
          stop_reason: stopReason,
          words_ref: `${WORDS_COMMIT}:${WORDS_PATH}`,
          sec3_md5: md5Hex(sec3Prompt),
          cases_source: casesSource,
          word_rows_source: bundle.source,
          cap_usd: capUsd,
          prior_spent_usd: priorSpent,
          spent_usd: Number(cumulativeUsd.toFixed(6)),
          completed_models: completion.completed_models,
          unfinished_models: completion.unfinished_models,
          missing_slots_count: completion.missing_slots.length,
          missing_slots: completion.missing_slots,
          calls: callLog,
        },
        null,
        2,
      ),
      'utf8',
    );
    return completion;
  };

  const guardAndCall = async (params: {
    tag: string;
    spec: ModelSpec;
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    maxTokens: number;
    stage: string;
    jsonMode?: boolean;
  }): Promise<{ rawText: string; usd: number; usage: Record<string, unknown> }> => {
    const rawFile = path.join(outDir, `${params.tag}.raw.json`);
    // S1 (W4 WALL-18131): bound the call at maxTokens (not maxOutEst) so live spend cannot pass cap.
    const nextMaxUsd = estimateMaxCallUsd(params.spec, params.messages, params.maxTokens);

    // S3 (W4 WALL-18131): never re-call or overwrite an existing paid raw file; count its cost as spent.
    if (fs.existsSync(rawFile)) {
      const existing = JSON.parse(fs.readFileSync(rawFile, 'utf8')) as Record<string, unknown>;
      const rawText = String(existing.raw_text ?? '');
      const usageObj = (existing.usage && typeof existing.usage === 'object'
        ? (existing.usage as Record<string, unknown>)
        : {}) as Record<string, unknown>;
      const recordedUsd =
        typeof existing.booked_usd === 'number' && Number.isFinite(existing.booked_usd)
          ? existing.booked_usd
          : existing.error
            ? nextMaxUsd
            : computeActualCallUsd(params.spec, {
                prompt_tokens: Number(usageObj.prompt_tokens ?? 0),
                completion_tokens: Number(usageObj.completion_tokens ?? 0),
                cached_tokens: Number(usageObj.cached_tokens ?? 0),
                call_cost: typeof usageObj.call_cost === 'number' ? usageObj.call_cost : undefined,
              }).usd;
      cumulativeUsd += recordedUsd;
      callLog.push({
        tag: params.tag,
        model: params.spec.model,
        stage: params.stage,
        raw_file: path.basename(rawFile),
        usd: Number(recordedUsd.toFixed(6)),
        cost_source: 'reused_existing',
        prompt_tokens: Number(usageObj.prompt_tokens ?? 0),
        cached_tokens: Number(usageObj.cached_tokens ?? 0),
        completion_tokens: Number(usageObj.completion_tokens ?? 0),
        error: existing.error ?? null,
      });
      writeManifest('IN_PROGRESS');
      return { rawText, usd: recordedUsd, usage: usageObj };
    }

    if (priorSpent + cumulativeUsd + nextMaxUsd > capUsd) {
      const stopMsg = `BUDGET_CAP_STOP before ${params.tag}: prior(${priorSpent.toFixed(4)}) + spent(${cumulativeUsd.toFixed(4)}) + next_max(${nextMaxUsd.toFixed(4)}) > cap(${capUsd.toFixed(4)})`;
      writeManifest('STOPPED_BY_BUDGET_CAP', stopMsg);
      throw new Error(stopMsg);
    }
    const reqPayload: Record<string, unknown> = {
      stage: params.stage,
      seat: params.spec.seat,
      fam: params.spec.fam,
      model: params.spec.model,
      messages: params.messages,
      max_tokens: params.maxTokens,
      stream: false,
      timeout_ms: 180_000,
      ...(params.jsonMode ? { extra_body: { response_format: { type: 'json_object' } } } : {}),
    };
    assertNoReasoningKeys(reqPayload);

    // S2 (W4 WALL-18131): catch transport.call throws, persist error file, book at nextMaxUsd,
    // treat non-auth/non-credit throws as missing reply so Section 3 retries once.
    // Rethrow local JS bugs immediately so a harness defect never loops across calls.
    let res: Record<string, unknown> | null = null;
    let thrownErr: string | null = null;
    try {
      res = (await transport.call(reqPayload)) as Record<string, unknown>;
    } catch (err) {
      if (err instanceof TypeError || err instanceof ReferenceError || err instanceof SyntaxError) {
        throw err;
      }
      thrownErr = String((err as Error)?.message ?? err);
    }

    const rawText = thrownErr ? '' : String(res?.text ?? '');
    const usageObj = {
      prompt_tokens: thrownErr ? 0 : Number(res?.prompt_tokens ?? 0),
      completion_tokens: thrownErr ? 0 : Number(res?.completion_tokens ?? 0),
      cached_tokens: thrownErr ? 0 : Number(res?.cache_read_tokens ?? 0),
      call_cost: !thrownErr && typeof res?.cost_usd === 'number' ? res.cost_usd : undefined,
      finish_reason: thrownErr ? null : (res?.finish_reason ?? null),
      http_status: thrownErr ? null : (res?.http_status ?? null),
    };
    const errVal = thrownErr ?? (res?.error ?? null);
    const cost = thrownErr
      ? { usd: nextMaxUsd, source: 'booked_max_on_throw' }
      : computeActualCallUsd(params.spec, usageObj);

    // Entry 40: ALWAYS persist raw paid reply (or error) BEFORE any parsing or validation!
    fs.writeFileSync(
      rawFile,
      JSON.stringify(
        {
          tag: params.tag,
          stage: params.stage,
          model: params.spec.model,
          request_sha256_16: sha256_16(JSON.stringify(params.messages)),
          raw_text: rawText,
          usage: usageObj,
          booked_usd: Number(cost.usd.toFixed(6)),
          cost_source: cost.source,
          error: errVal,
          recorded_at: new Date().toISOString(),
        },
        null,
        2,
      ),
      'utf8',
    );

    cumulativeUsd += cost.usd;
    callLog.push({
      tag: params.tag,
      model: params.spec.model,
      stage: params.stage,
      raw_file: path.basename(rawFile),
      usd: Number(cost.usd.toFixed(6)),
      cost_source: cost.source,
      prompt_tokens: usageObj.prompt_tokens,
      cached_tokens: usageObj.cached_tokens,
      completion_tokens: usageObj.completion_tokens,
      error: errVal,
    });
    writeManifest('IN_PROGRESS');

    if (errVal) {
      const errStr = String(errVal);
      if (isAuthFailureError(errStr)) throw new Error(`AUTH_FAIL_FAST on ${params.tag}: ${errStr}`);
      if (isCreditExhaustedError(errStr)) throw new Error(`CREDIT_FAIL_FAST on ${params.tag}: ${errStr}`);
    }
    if (!errVal && usageObj.prompt_tokens === 0 && usageObj.completion_tokens === 0) {
      throw new Error(`ZERO_TOKEN_FAIL_FAST on ${params.tag}`);
    }
    return { rawText, usd: cost.usd, usage: usageObj };
  };

  for (const spec of modelsToRun) {
    // 1. Reader Posture sign (max 1 retry).
    let postureAccepted = false;
    let postureReply = '';
    for (let attempt = 1; attempt <= 2; attempt++) {
      const tag = `${spec.seat}_posture_a${attempt}`;
      const r = await guardAndCall({
        tag,
        spec,
        stage: attempt === 1 ? 'OVERRIDE_V2_STEP1_POSTURE' : 'OVERRIDE_V2_STEP1_POSTURE_RETRY',
        messages: [{ role: 'user', content: posturePrompt }],
        maxTokens: spec.maxTokensPosture,
      });
      const chk = checkReaderPostureReply(r.rawText);
      if (chk.status === 'ACCEPT') {
        postureAccepted = true;
        postureReply = r.rawText;
        break;
      }
      postureReply = r.rawText;
    }
    completedSlots.add(`${spec.seat}_posture`);
    writeManifest('IN_PROGRESS');

    // 2. Sequential 34 cases x reps (max 1 targeted missing-fields retry per c0c12152f Section 3).
    for (const c of casesToRun) {
      const ws = buildWordSheetForCase(c, bundle);
      const rwi = buildReadWithItBlockForCase(c, bundle);
      const userPrompt = buildCaseUserPrompt(c, ws.text, rwi.text);
      assertPromptClean(sec3Prompt, userPrompt, fileNotes, c.id);

      const baseMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = postureAccepted
        ? [
            { role: 'system', content: sec3Prompt },
            { role: 'user', content: posturePrompt },
            { role: 'assistant', content: postureReply },
            { role: 'user', content: userPrompt },
          ]
        : [
            { role: 'system', content: `${posturePrompt}\n\n${sec3Prompt}` },
            { role: 'user', content: userPrompt },
          ];

      for (let rep = 1; rep <= reps; rep++) {
        let retryMessages = baseMessages;
        for (let attempt = 1; attempt <= 2; attempt++) {
          const tag = `${spec.seat}_${c.id.toLowerCase()}_r${rep}_a${attempt}`;
          const r = await guardAndCall({
            tag,
            spec,
            stage: attempt === 1 ? 'OVERRIDE_V2_STEP1_CHECK' : 'OVERRIDE_V2_STEP1_CHECK_RETRY',
            messages: retryMessages,
            maxTokens: spec.maxTokensCase,
            jsonMode: true,
          });
          const shape = checkSection3ReplyShape(r.rawText, c.ground, { l2: ws.lineCount > 0, l3: c.ground === 'ROWS' || rwi.verseCount > 0 });
          const d5Note = shape.valid && c.ground === 'ROWS' ? draft5RowsSendBack(shape.parsed, c.shown.map(x => x.row)) : null;
          if (shape.valid && !d5Note) break;
          const retryNote = d5Note ?? buildSection3RetryMessage(shape.missingFields);
          retryMessages = r.rawText.trim()
            ? [
                ...baseMessages,
                { role: 'assistant', content: r.rawText },
                { role: 'user', content: retryNote },
              ]
            : [
                ...baseMessages.slice(0, -1),
                { role: 'user', content: `${baseMessages[baseMessages.length - 1].content}\n\n${retryNote}` },
              ];
        }
        completedSlots.add(`${spec.seat}_${c.id.toLowerCase()}_r${rep}`);
        writeManifest('IN_PROGRESS');
      }
    }
  }

  const finalCompletion = writeManifest('COMPLETE');
  console.log(
    `LIVE_RUN_COMPLETE: calls=${callLog.length} spent_usd=${cumulativeUsd.toFixed(6)} completed_models=${finalCompletion.completed_models.join(',')} missing_slots=${finalCompletion.missing_slots.length} out=${outDir}`,
  );
}

await main();
