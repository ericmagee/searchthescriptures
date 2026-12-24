#!/usr/bin/env node
/**
 * Override Words Draft 2 -- Step 1 Standalone Checking-Model Test Runner
 *
 * Implements W1 Draft 2 (`0ac50135d:fairjudge/w1/override/override_ground_words_w1_d2.md`,
 * Section 3 & Section 6) on W3's corrected 13 fixed cases
 * (`9f8f029c8:aar/w3/override_step1/override_step1_cases_w3_d2.json`).
 *
 * W4 WALL-18108 #2 hard requirements enforced before EVERY call:
 *   1. Sends NO case id (`OG01..OG13`) and NO `note` field from the JSON file.
 *   2. Replaces every `word_sheet` placeholder with live word-sheet lines (original word,
 *      gloss, and plain-English + code form via `0783a545f`'s `core/morph_decoder.ts`),
 *      and REFUSES to send any call that still holds placeholder text or lacks word lines.
 *   3. Reads W3's corrected commit `9f8f029c8` (`--cases-file` optional override).
 *   4. Upfront worst-case budget guard: `priorSpent + cumulativeUsd + nextCallMaxUsd <= cap`
 *      (default `--cap 5.00`).
 *
 * Fixed model order (Section 3):
 *   1. `terra61`: `openai/gpt-6.1-terra`
 *   2. `sol62`:   `openai/gpt-6.2-sol`
 *   3. `sol61`:   `openai/gpt-6.1-sol`
 *
 * Calls per model: 1 Reader Posture sign (matching `stages_dashboard.ts`) +
 *   13 cases x 3 reps = 39 checking calls (117 total + 3 posture = 120 initial; max 1 retry
 *   per call if reply is missing, unparseable JSON, or holds fewer than 2 lower layers).
 *
 * Safety & Entry 40 / 04.0 / WALL-17655 #2 guards:
 *   - Defaults STRICTLY to `--dry-run` ($0.00 spent, zero network I/O).
 *   - `--preflight-only` runs ONLY zero-cost `GET /models` on OpenAI.
 *   - Live execution requires `--live` and real DB word rows (`--word-rows-file` or live
 *     `SUPABASE_URL` + key in env; synthetic dry-run fixture is HARD-REFUSED under `--live`).
 *   - Zero reasoning/thinking/effort params (`assertNoReasoningKeys`, `engine_manual 04.0`).
 *   - Persists `${tag}.raw.json` BEFORE parsing (`Entry 40`).
 *   - Fail-fast on HTTP 401/403, HTTP 402/429 quota/credit errors, and HTTP 200 zero-token replies.
 *   - Strictly UNMARKED outputs in `reports/override_v2_step1_raw/` (0 AG verdicts/counts/marks).
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const WORKSPACE = process.cwd();
const LIVE_WT =
  'C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/wt_joined_class2_checklist';
const MORPH_WT =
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

const WORDS_COMMIT = '0ac50135d';
const WORDS_PATH = 'fairjudge/w1/override/override_ground_words_w1_d2.md';
const EXPECTED_SEC3_LEN = 1831;
const EXPECTED_SEC3_MD5 = 'f9b60321bf9a564feb37e95da35716cf';

const CASES_COMMIT = '9f8f029c8';
const CASES_GIT_PATH = 'aar/w3/override_step1/override_step1_cases_w3_d2.json';
const DEFAULT_WORD_ROWS_PATH = path.join(WORKSPACE, 'inputs/override_v2_step1_word_rows.json');
const DEFAULT_OUT_DIR = path.join(WORKSPACE, 'reports/override_v2_step1_raw');
const DEFAULT_CAP_USD = 5.0;
const DEFAULT_REPS = 3;

const PLACEHOLDER_RE = /(?:to be printed by the engine|not written here|\bword_sheet placeholder\b)/i;
const CASE_ID_RE = /\bOG\d{2}\b/;

// Exact fixed order from 0ac50135d Section 3.
const MODEL_SPECS = [
  { seat: 'terra61', label: 'GPT-6.1 Terra', model: 'openai/gpt-6.1-terra', inputPerM: 1.0, cacheReadPerM: 0.05, outputPerM: 5.0, maxPostureOut: 1200, maxCaseOut: 2200, maxTokensPosture: 2048, maxTokensCase: 4096 },
  { seat: 'sol62', label: 'GPT-6.2 Sol', model: 'openai/gpt-6.2-sol', inputPerM: 2.0, cacheReadPerM: 0.1, outputPerM: 10.0, maxPostureOut: 1200, maxCaseOut: 2200, maxTokensPosture: 2048, maxTokensCase: 4096 },
  { seat: 'sol61', label: 'GPT-6.1 Sol', model: 'openai/gpt-6.1-sol', inputPerM: 2.0, cacheReadPerM: 0.1, outputPerM: 10.0, maxPostureOut: 1200, maxCaseOut: 2200, maxTokensPosture: 2048, maxTokensCase: 4096 },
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
  entered_line: string;
  verse_affirmed: { ref: string; text: string };
  fact: string;
  ground: 'ROW' | 'ROWS' | 'LINE';
  shown: CaseShownItem[];
  verses_whole: Record<string, string>;
  word_sheet?: string;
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

function resolveOpenAiKey(): string {
  const kf = loadKvFile(path.join(WORKSPACE, 'KEY_FILE.txt'));
  const envLocal = loadKvFile(path.join(WORKSPACE, '.env.local'));
  const key = (process.env.OPENAI_API_KEY || envLocal.OPENAI_API_KEY || kf.OPENAI_API_KEY || '').trim();
  assert(key.length >= 20, 'Missing or truncated OPENAI_API_KEY (check KEY_FILE.txt / .env.local / env)');
  return key;
}

function loadSection3Prompt(): string {
  const md = execFileSync('git', ['show', `${WORDS_COMMIT}:${WORDS_PATH}`], { encoding: 'utf8' });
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
  // WALL-18112 #2: byte-exact string compare against 7cbe224f1 as well.
  const md7 = execFileSync('git', ['show', `7cbe224f1:${WORDS_PATH}`], { encoding: 'utf8' });
  const i7 = md7.indexOf(marker);
  const j7 = md7.indexOf('```\n', i7);
  const k7 = md7.indexOf('\n```', j7 + 4);
  const prompt7 = md7.slice(j7 + 4, k7);
  assert.strictEqual(prompt, prompt7, 'Section 3 byte mismatch between 0ac50135d and 7cbe224f1');
  return prompt;
}

function loadCases(casesFile: string | null): { source: string; note: string; cases: Step1Case[] } {
  const raw = casesFile
    ? fs.readFileSync(path.resolve(casesFile), 'utf8')
    : execFileSync('git', ['show', `${CASES_COMMIT}:${CASES_GIT_PATH}`], { encoding: 'utf8' });
  const parsed = JSON.parse(raw);
  assert(Array.isArray(parsed.cases) && parsed.cases.length === 13, `Expected exactly 13 cases, got ${parsed.cases?.length}`);
  const cases = parsed.cases as Step1Case[];
  const seen = new Set<string>();
  for (const c of cases) {
    assert(c.id && !seen.has(c.id), `Duplicate or missing case id: ${String(c.id)}`);
    seen.add(c.id);
    assert(c.ground === 'ROW' || c.ground === 'ROWS' || c.ground === 'LINE', `Invalid ground in ${c.id}: ${String(c.ground)}`);
    assert(Array.isArray(c.shown) && c.shown.length >= 1, `Empty shown in ${c.id}`);
    assert(c.verse_affirmed?.ref && c.verse_affirmed?.text, `Missing verse_affirmed in ${c.id}`);
    assert(c.verses_whole && Object.keys(c.verses_whole).length >= 1, `Missing verses_whole in ${c.id}`);
  }
  return {
    source: casesFile ? path.resolve(casesFile) : `${CASES_COMMIT}:${CASES_GIT_PATH}`,
    note: String(parsed.note || ''),
    cases,
  };
}

function collectUniqueRefs(cases: Step1Case[]): string[] {
  const refs = new Set<string>();
  for (const c of cases) {
    refs.add(c.verse_affirmed.ref.trim());
    for (const r of Object.keys(c.verses_whole || {})) {
      refs.add(r.trim());
    }
    if (c.ground !== 'LINE') {
      for (const s of c.shown) {
        if (/^[1-3]?\s*[A-Za-z]+\s+\d+:\d+$/.test(String(s.row || '').trim())) {
          refs.add(String(s.row).trim());
        }
      }
    }
  }
  return Array.from(refs).sort();
}

async function fetchWordRowsFromSupabase(refs: string[]): Promise<WordRowsBundle | null> {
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

  const parsedRefs = refs.map(parseRefString);
  const owRows: OriginalWordRow[] = [];
  for (let i = 0; i < parsedRefs.length; i += 10) {
    const slice = parsedRefs.slice(i, i + 10);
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
  return { source: `supabase:${supaUrl}`, synthetic: false, original_words: owRows, lexicon_words: lxRows };
}

function buildSyntheticDryRunBundle(refs: string[]): WordRowsBundle {
  const original_words: OriginalWordRow[] = [];
  const lexicon_words: LexiconWordRow[] = [];
  for (let i = 0; i < refs.length; i++) {
    const p = parseRefString(refs[i]);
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
  return {
    source: 'SYNTHETIC_DRY_RUN_ONLY',
    synthetic: true,
    original_words,
    lexicon_words,
  };
}

async function loadWordRows(
  wordRowsFile: string | null,
  refs: string[],
  isLive: boolean,
): Promise<WordRowsBundle> {
  const targetPath = wordRowsFile ? path.resolve(wordRowsFile) : DEFAULT_WORD_ROWS_PATH;
  if (fs.existsSync(targetPath)) {
    const raw = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    assert(Array.isArray(raw.original_words) && raw.original_words.length > 0, `Empty original_words in ${targetPath}`);
    assert(Array.isArray(raw.lexicon_words) && raw.lexicon_words.length > 0, `Empty lexicon_words in ${targetPath}`);
    return {
      source: targetPath,
      synthetic: Boolean(raw.synthetic),
      original_words: raw.original_words,
      lexicon_words: raw.lexicon_words,
    };
  }
  if (!wordRowsFile) {
    const supa = await fetchWordRowsFromSupabase(refs);
    if (supa) return supa;
  }
  if (isLive) {
    throw new Error(
      `REFUSED (--live): missing live word rows file at ${targetPath} and no SUPABASE_URL+key in env. ` +
        `Dump live original_words + lexicon_words for all ${refs.length} unique refs before any live call.`,
    );
  }
  return buildSyntheticDryRunBundle(refs);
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

function buildCaseUserPrompt(c: Step1Case, wordSheetText: string): string {
  const versesWholeBlock = Object.entries(c.verses_whole)
    .map(([ref, text]) => `${ref}: "${text}"`)
    .join('\n');
  const shownBlock = c.shown
    .map(
      (s, i) =>
        `${i + 1}. row: ${s.row}\n   words: "${s.words}"\n   link: ${s.link}`,
    )
    .join('\n');

  // Strictly omits c.id and top-level file note!
  return [
    `TOPIC: ${c.topic}`,
    `SIDE: ${c.side}`,
    `SIDE'S OWN ANSWER TO THE TOPIC: ${c.side_answer}`,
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
    'WORD SHEET (ORIGINAL WORD, FORM, AND LEXICON GLOSS):',
    wordSheetText,
  ].join('\n');
}

function assertPromptClean(sysPrompt: string, userPrompt: string, fileNote: string, caseId: string) {
  assert(!CASE_ID_RE.test(sysPrompt) && !CASE_ID_RE.test(userPrompt), `LEAK REFUSED: case id matched in prompt for ${caseId}`);
  assert(!userPrompt.includes(caseId), `LEAK REFUSED: literal id ${caseId} found in user prompt`);
  if (fileNote.trim().length >= 20) {
    assert(!userPrompt.includes(fileNote.trim()), `LEAK REFUSED: file note leaked into prompt for ${caseId}`);
    assert(!userPrompt.includes('NO KEY IN THIS FILE'), `LEAK REFUSED: note fragment leaked into prompt for ${caseId}`);
  }
  assert(!PLACEHOLDER_RE.test(sysPrompt) && !PLACEHOLDER_RE.test(userPrompt), `PLACEHOLDER REFUSED: word_sheet placeholder still present for ${caseId}`);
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

/**
 * Section 3 structural validity check (triggers max 1 retry if missing, unparseable, or <2 lower layers).
 * Does NOT grade/judge whether SHOWN vs NOT SHOWN is right!
 */
function checkSection3ReplyShape(rawText: string): { valid: boolean; reason: string; parsed: Record<string, unknown> | null } {
  const txt = String(rawText || '').trim();
  if (!txt) return { valid: false, reason: 'empty_reply', parsed: null };
  const obj = extractJsonObject(txt);
  if (!obj) return { valid: false, reason: 'unparseable_json', parsed: null };
  const ans = String(obj.answer || '').trim().toUpperCase();
  if (ans !== 'SHOWN' && ans !== 'NOT SHOWN') {
    return { valid: false, reason: `invalid_answer:${ans || 'missing'}`, parsed: obj };
  }
  const layers = obj.layers && typeof obj.layers === 'object' && !Array.isArray(obj.layers)
    ? (obj.layers as Record<string, unknown>)
    : null;
  if (!layers) return { valid: false, reason: 'missing_layers', parsed: obj };
  const linksObj = coerceLinksToObject(layers.links) || {};
  let lowerCount = 0;
  for (const k of ['l1', 'l2', 'l3'] as const) {
    const v = String(layers[k] || '').trim();
    const lv = String(linksObj[k] || '').trim();
    const isSentinel = !v || LOWER_LAYER_SENTINEL_RE.test(v);
    if (!isSentinel && isSubstantiveLinkValue(lv)) lowerCount++;
  }
  if (lowerCount < 2) {
    return { valid: false, reason: `fewer_than_2_lower_layers:${lowerCount}`, parsed: obj };
  }
  return { valid: true, reason: 'ok', parsed: obj };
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

function buildLiveTransport(openaiKey: string, fetchImpl: typeof globalThis.fetch) {
  return createLiveLlmTransport({
    endpoints: {
      openai: { apiKey: openaiKey, url: OPENAI_CHAT_URL },
    },
    fetchImpl,
    maxTries: 2,
    waitBetweenTriesMs: 5_000,
  });
}

async function runSelfTests(sec3Prompt: string, posturePrompt: string, cases: Step1Case[], fileNote: string, bundle: WordRowsBundle) {
  // 1. Placeholder guard must fire on raw placeholder string.
  assert.throws(
    () => assertPromptClean(sec3Prompt, `WORD SHEET:\n${cases[0].word_sheet || 'to be printed by the engine'}`, fileNote, cases[0].id),
    /PLACEHOLDER REFUSED/,
  );
  // 2. Case ID leak guard must fire on OG01.
  assert.throws(
    () => assertPromptClean(sec3Prompt, 'Case OG01: test', fileNote, 'OG01'),
    /LEAK REFUSED/,
  );
  // 3. Note leak guard must fire on note text.
  assert.throws(
    () => assertPromptClean(sec3Prompt, `prefix ${fileNote} suffix`, fileNote, 'OG01'),
    /LEAK REFUSED/,
  );
  // 4. Reasoning key guard must reject effort/reasoning_effort.
  assert.throws(() => assertNoReasoningKeys({ model: 'x', reasoning_effort: 'high' }), /Forbidden reasoning param/);
  // 5. Reply shape validator: good vs missing layer vs bad JSON.
  assert.equal(
    checkSection3ReplyShape(
      JSON.stringify({
        answer: 'NOT SHOWN',
        needs: 'NOTHING',
        part: 'of the house of David',
        layers: {
          l1: 'Acts 2:30 text',
          l2: 'NOT LAID',
          l3: 'Galatians 4:4 text',
          links: { l1: 'States David loins, not Mary house.', l2: 'NOT LAID', l3: 'States made of a woman only.' },
          l4: 'NOT SHOWN: no row states Mary is of the house of David.',
        },
      }),
    ).valid,
    true,
  );
  assert.equal(
    checkSection3ReplyShape(
      JSON.stringify({
        answer: 'SHOWN',
        needs: 'NOTHING',
        part: 'NONE',
        layers: { l1: 'Verse', l2: 'NOT LAID', l3: '', links: { l1: 'States it.', l2: '', l3: '' }, l4: 'Only 1 layer.' },
      }),
    ).valid,
    false,
  );
  assert.equal(checkSection3ReplyShape('not json').valid, false);
  // 5b. Sentinels ("NOT LAID, ...", "NONE", "N/A") on l1/l2/l3 must NOT count as lower layers.
  assert.equal(
    checkSection3ReplyShape(
      JSON.stringify({
        answer: 'NOT SHOWN',
        needs: 'NOTHING',
        part: 'NONE',
        layers: {
          l1: 'Acts 2:30 text',
          l2: 'NOT LAID, no word at issue',
          l3: 'NONE',
          links: { l1: 'States David loins.', l2: 'No word needed.', l3: 'No other row.' },
          l4: 'Should fail: only 1 real lower layer.',
        },
      }),
    ).valid,
    false,
  );
  // 5c. Live Reader Posture MUST include the layers-rule clause.
  assert(
    posturePrompt.includes(', and give the layers of your decision.'),
    'Posture prompt missing live READERS_ENFORCERS_LAYERS_RULE_ENABLED=true clause',
  );
  // 6. All 13 real built prompts pass leak + placeholder guards.
  for (const c of cases) {
    const ws = buildWordSheetForCase(c, bundle);
    const up = buildCaseUserPrompt(c, ws.text);
    assertPromptClean(sec3Prompt, up, fileNote, c.id);
    assert(posturePrompt.includes(READER_POSTURE_ACCEPT_LINE), 'Posture prompt missing acceptance line');
  }
  // 7. Budget guard math check.
  const est = estimateMaxCallUsd(MODEL_SPECS[1], [{ content: sec3Prompt }, { content: 'x'.repeat(3200) }], 2200);
  assert(est > 0 && est < 0.05, `Unexpected Sol 6.2 single-call max estimate: ${est}`);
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
  const mockTransport = buildLiveTransport('sk-mock-dryrun-key-000000', mockFetch);
  const mockRes = await mockTransport.call({
    stage: 'SELF_TEST',
    seat: 'terra61',
    fam: 'openai',
    model: 'openai/gpt-6.1-terra',
    messages: [{ role: 'user', content: 'ping' }],
    max_tokens: 128,
    timeout_ms: 10_000,
    extra_body: { response_format: { type: 'json_object' } },
  });
  assert.equal(seenUrl, OPENAI_CHAT_URL);
  assert.equal(seenAuth, 'Bearer sk-mock-dryrun-key-000000');
  assert.deepEqual(seenBody.response_format, { type: 'json_object' });
  assert.equal(mockRes.text, '{"answer":"NOT SHOWN"}');
  assert.equal(mockRes.prompt_tokens, 100);
  assert.equal(mockRes.cache_read_tokens, 40);
  assert.equal(mockRes.completion_tokens, 20);
}

async function runPreflightOpenAi(key: string): Promise<void> {
  const res = await fetch('https://api.openai.com/v1/models', {
    method: 'GET',
    headers: { authorization: `Bearer ${key}` },
  });
  console.log(`PREFLIGHT openai GET /models HTTP ${res.status}`);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`PREFLIGHT_FAIL_OPENAI: HTTP ${res.status} ${body.slice(0, 200)}`);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const isLive = argv.includes('--live');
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
  const { source: casesSource, note: fileNote, cases: allCases } = loadCases(casesFile);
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
  const bundle = await loadWordRows(wordRowsFile, uniqueRefs, isLive);
  if (isLive && bundle.synthetic) {
    throw new Error('REFUSED (--live): synthetic word rows cannot be used for live calls.');
  }

  await runSelfTests(sec3Prompt, posturePrompt, casesToRun, fileNote, bundle);

  if (isPreflightOnly) {
    const key = resolveOpenAiKey();
    await runPreflightOpenAi(key);
    console.log('PREFLIGHT_OK ($0.00 spent)');
    return;
  }

  // Cost estimate report across selected models & cases (both cold worst-case w/ 0 retries and warm expected).
  let totalColdNoRetry = 0;
  let totalColdWith1Retry = 0;
  const perModelSummary: Array<Record<string, unknown>> = [];
  for (const spec of modelsToRun) {
    const postureEst = estimateMaxCallUsd(spec, [{ content: posturePrompt }], spec.maxPostureOut);
    let casesEst = 0;
    let maxCasePromptChars = 0;
    for (const c of casesToRun) {
      const ws = buildWordSheetForCase(c, bundle);
      const up = buildCaseUserPrompt(c, ws.text);
      maxCasePromptChars = Math.max(maxCasePromptChars, up.length);
      casesEst += estimateMaxCallUsd(spec, [{ content: sec3Prompt }, { content: posturePrompt }, { content: up }], spec.maxCaseOut) * reps;
    }
    const modelCold = postureEst + casesEst;
    totalColdNoRetry += modelCold;
    totalColdWith1Retry += modelCold * 2;
    perModelSummary.push({
      seat: spec.seat,
      model: spec.model,
      posture_calls: 1,
      checking_calls: casesToRun.length * reps,
      max_user_prompt_chars: maxCasePromptChars,
      cold_max_no_retry_usd: Number(modelCold.toFixed(4)),
      cold_max_all_retried_usd: Number((modelCold * 2).toFixed(4)),
    });
  }

  console.log(
    JSON.stringify(
      {
        mode: isLive ? 'LIVE' : 'DRY_RUN',
        words_ref: `${WORDS_COMMIT}:${WORDS_PATH}`,
        sec3_len: sec3Prompt.length,
        sec3_md5: md5Hex(sec3Prompt),
        sec3_exact_match_0ac50135d_and_7cbe224f1: true,
        cases_source: casesSource,
        case_count: casesToRun.length,
        reps,
        unique_refs: uniqueRefs.length,
        word_rows_source: bundle.source,
        word_rows_synthetic: Boolean(bundle.synthetic),
        ow_row_count: bundle.original_words.length,
        lx_row_count: bundle.lexicon_words.length,
        cap_usd: capUsd,
        prior_spent_usd: priorSpent,
        self_tests: '8/8 PASS',
        models: perModelSummary,
        total_cold_max_no_retry_usd: Number(totalColdNoRetry.toFixed(4)),
        total_cold_max_all_retried_usd: Number(totalColdWith1Retry.toFixed(4)),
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
  const openaiKey = resolveOpenAiKey();
  await runPreflightOpenAi(openaiKey);
  fs.mkdirSync(outDir, { recursive: true });

  const transport = buildLiveTransport(openaiKey, createNodeLongTimeoutFetch());

  let cumulativeUsd = 0;
  const callLog: Array<Record<string, unknown>> = [];
  const manifestPath = path.join(outDir, 'manifest_unmarked.json');

  const guardAndCall = async (params: {
    tag: string;
    spec: ModelSpec;
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    maxTokens: number;
    maxOutEst: number;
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
      return { rawText, usd: recordedUsd, usage: usageObj };
    }

    if (priorSpent + cumulativeUsd + nextMaxUsd > capUsd) {
      throw new Error(
        `BUDGET_CAP_STOP before ${params.tag}: prior(${priorSpent.toFixed(4)}) + spent(${cumulativeUsd.toFixed(4)}) + next_max(${nextMaxUsd.toFixed(4)}) > cap(${capUsd.toFixed(4)})`,
      );
    }
    const reqPayload: Record<string, unknown> = {
      stage: params.stage,
      seat: params.spec.seat,
      fam: 'openai',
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
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          unmarked: true,
          words_ref: `${WORDS_COMMIT}:${WORDS_PATH}`,
          sec3_md5: md5Hex(sec3Prompt),
          cases_source: casesSource,
          word_rows_source: bundle.source,
          cap_usd: capUsd,
          prior_spent_usd: priorSpent,
          spent_usd: Number(cumulativeUsd.toFixed(6)),
          calls: callLog,
        },
        null,
        2,
      ),
      'utf8',
    );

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
        maxOutEst: spec.maxPostureOut,
      });
      const chk = checkReaderPostureReply(r.rawText);
      if (chk.status === 'ACCEPT') {
        postureAccepted = true;
        postureReply = r.rawText;
        break;
      }
      postureReply = r.rawText;
    }

    // 2. 13 cases x reps (max 1 retry if missing/unparseable/<2 lower layers).
    for (const c of casesToRun) {
      const ws = buildWordSheetForCase(c, bundle);
      const userPrompt = buildCaseUserPrompt(c, ws.text);
      assertPromptClean(sec3Prompt, userPrompt, fileNote, c.id);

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
        for (let attempt = 1; attempt <= 2; attempt++) {
          const tag = `${spec.seat}_${c.id.toLowerCase()}_r${rep}_a${attempt}`;
          const r = await guardAndCall({
            tag,
            spec,
            stage: attempt === 1 ? 'OVERRIDE_V2_STEP1_CHECK' : 'OVERRIDE_V2_STEP1_CHECK_RETRY',
            messages: baseMessages,
            maxTokens: spec.maxTokensCase,
            maxOutEst: spec.maxCaseOut,
            jsonMode: true,
          });
          const shape = checkSection3ReplyShape(r.rawText);
          if (shape.valid) break;
        }
      }
    }
  }

  console.log(`LIVE_RUN_COMPLETE: calls=${callLog.length} spent_usd=${cumulativeUsd.toFixed(6)} out=${outDir}`);
}

await main();
