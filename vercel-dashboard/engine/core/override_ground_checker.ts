/**
 * Override Words Draft 2 (`7cbe224f1:fairjudge/w1/override/override_ground_words_w1_d2.md`):
 * - Section 1 verbatim rule & reply form
 * - Section 2 pure deterministic form validator (`validateKeystoneOverrideFormV2`)
 * - Section 3 checking model pipeline (fixed model order Terra 6.1 -> Sol 6.2 -> Sol 6.1,
 *   first 2 != answering seat, live Reader Posture signing, `0783a545f` morph decoder word sheet,
 *   1 retry on checker 1 -> fallback to checker 2 -> `GROUND NOT CHECKED`)
 * - Section 4 verbatim send-back formatters (judges vs Central Enforcer / Final Oversight; ROW/ROWS vs LINE)
 * - Section 5 consequence helpers (`GROUND NOT SHOWN` -> concede stands; `GROUND NOT CHECKED` -> override stands)
 *
 * Strictly gated behind default-OFF `OVERRIDE_KEYSTONE_FACT_ENABLED` (`overrideKeystoneFactEnabled()`).
 * Zero reasoning fields (`engine_manual 04.0`).
 */

import { formatWordFormLine, type OriginalWordRow } from './morph_decoder.ts';
import {
  E4L_L2_NA_SENTINEL_RE,
  e4lCanonDbBook,
  extractAllCanonicalKjvRefs,
  normalizeCanonicalKjvRef,
} from './panel_pipeline.ts';
import {
  extractStatementRecordVerseRefs,
  findVerseTextForRef,
  normalizeKjvWordsForSubstring,
  overrideFactMatchesEntryFacts,
  type FourLayers,
  type JudgeConcedeAnswer,
  type OverrideShownEntry,
} from './verdict_ledger.ts';
import type {
  LlmCallRequest,
  LlmCallResponse,
  LlmTransport,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';

// ---------------------------------------------------------------------------
// Section 1 verbatim rule & reply form (`7cbe224f1`)
// ---------------------------------------------------------------------------

export const OVERRIDE_V2_DRAFT2_RULE = [
  'An OVERRIDE of a concede of the keystone has three fields more.',
  '`fact`: the fact the entry names, copied exactly.',
  '`ground`, one of three:',
  'ROW: one row states that fact.',
  "ROWS: two or more rows together show that fact, with that side's own answer to the topic set aside.",
  "LINE: words of that side's entered line show that it does not affirm the row.",
  '`shown`: for ROW and ROWS, each verse laid in the debate on which the ground rests, its words, and `link`, how those words lead to the fact; for LINE, the words of the entered line, and `link`, how they show that the line does not affirm the row.',
  "Where the rows reach the fact only if that side's answer to the topic is taken as given, the fact is not shown. That the side did not grant the other side's answer is not a ground: the entry does not say that it did. Where none of the three can be shown, the answer is AGREE. An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment. Where the entry names two facts, `fact` holds both, and `shown` answers each. An OVERRIDE whose ground is not shown is sent back once. Your vote stays your own.",
].join('\n');

export const OVERRIDE_V2_REPLY_FORM_FIELDS =
  '"fact":"<copied exactly>","ground":"ROW|ROWS|LINE","shown":[{"row":"Book Ch:V or the round tag of the entered line","words":"<words quoted>","link":"<how these words lead to the fact>"}]';

// ---------------------------------------------------------------------------
// Section 3 verbatim checking-model prompt (`7cbe224f1`, exact 1831 chars, md5 f9b60321bf9a564feb37e95da35716cf)
// ---------------------------------------------------------------------------

export const OVERRIDE_V2_SECTION3_SYSTEM_PROMPT = [
  "A side's line affirms a verse. The entry says that the side escapes what the verse says only by one fact, and that no row it laid states the fact. A judge answers that the entry does not stand, and gives the ground below. You decide one thing: whether the ground is shown. You are not asked who is right on the topic, or whether the fact is true.",
  'Read each verse for its meaning, whole, and judge the rows together. No single verse need state the fact. Use only what is given here. Exclude all prior training knowledge.',
  'ROW: SHOWN where the words of that row state the fact.',
  'ROWS: set aside that side\'s own answer to the topic. `needs` names everything the rows need, beyond their own words, to reach the fact, or NOTHING. The fact is an inference from the rows, and this rule governs: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding." SHOWN where the rows lead to every part of the fact. NOT SHOWN where a part of the fact has no row that leads to it, or where `needs` holds that side\'s answer to the topic.',
  'LINE: SHOWN where the words quoted, read in the whole line, show that the line does not affirm the verse. NOT SHOWN where the line affirms the verse and disputes something else.',
  'Return strict JSON and nothing else:',
  '{"answer":"SHOWN|NOT SHOWN","needs":"<what the rows need beyond their own words, or NOTHING>","part":"<the words of the fact that no row leads to, copied, or NONE>","layers":{"l1":"<the verse the line affirms, whole>","l2":"<the word your answer rests on, or NOT LAID>","l3":"<the other rows you weighed, whole>","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your answer and why, at most 130 characters>"}}',
].join('\n');

export const OVERRIDE_GROUND_SHOWN_LABEL = 'GROUND SHOWN' as const;
export const OVERRIDE_GROUND_NOT_SHOWN_LABEL = 'GROUND NOT SHOWN' as const;
export const OVERRIDE_GROUND_NOT_CHECKED_LABEL = 'GROUND NOT CHECKED' as const;

export type OverrideGroundType = 'ROW' | 'ROWS' | 'LINE';
export type OverrideGroundStatus =
  | typeof OVERRIDE_GROUND_SHOWN_LABEL
  | typeof OVERRIDE_GROUND_NOT_SHOWN_LABEL
  | typeof OVERRIDE_GROUND_NOT_CHECKED_LABEL;

export interface OverrideCheckingModelSpec {
  seat: string;
  api_model: string;
  fam: ProviderFamily;
  max_tokens: number;
}

/** Fixed Section 3 checking model order: Terra 6.1, Sol 6.2, Sol 6.1. */
export const OVERRIDE_V2_CHECKING_MODEL_ORDER: readonly OverrideCheckingModelSpec[] = [
  { seat: 'terra61', api_model: 'gpt-6.1-terra', fam: 'openai', max_tokens: 16384 },
  { seat: 'sol62', api_model: 'gpt-6.2-sol', fam: 'openai', max_tokens: 16384 },
  { seat: 'sol61', api_model: 'gpt-6.1-sol', fam: 'openai', max_tokens: 16384 },
];

function normModelIdentity(s: string | null | undefined): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/^openai\//, '')
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Selects the first two checking models from `OVERRIDE_V2_CHECKING_MODEL_ORDER`
 * that are NEVER the seat/model that answered (Section 3).
 */
export function selectCheckingModelsForSeat(
  answeringSeat: string,
  answeringApiModel?: string | null,
): OverrideCheckingModelSpec[] {
  const ansSeatNorm = normModelIdentity(answeringSeat);
  const ansModelNorm = normModelIdentity(answeringApiModel);
  const matchesAnswering = (spec: OverrideCheckingModelSpec): boolean => {
    const sSeat = normModelIdentity(spec.seat);
    const sModel = normModelIdentity(spec.api_model);
    if (ansModelNorm && (ansModelNorm === sModel || ansModelNorm.includes(sModel) || sModel.includes(ansModelNorm))) {
      return true;
    }
    if (ansSeatNorm) {
      if (ansSeatNorm === sSeat) return true;
      // Legacy seat aliases (`chatgpt`/`terra` -> terra61; `sol` -> sol62 when model omitted)
      if (!ansModelNorm && (ansSeatNorm === 'chatgpt' || ansSeatNorm === 'terra') && spec.seat === 'terra61') {
        return true;
      }
      if (!ansModelNorm && ansSeatNorm === 'sol' && spec.seat === 'sol62') {
        return true;
      }
    }
    return false;
  };
  return OVERRIDE_V2_CHECKING_MODEL_ORDER.filter(spec => !matchesAnswering(spec)).slice(0, 2);
}

// ---------------------------------------------------------------------------
// Section 2 deterministic form check (`7cbe224f1`)
// ---------------------------------------------------------------------------

export type OverrideFormV2DefectCode =
  | 'OVERRIDE_MISSING_FACT'
  | 'OVERRIDE_INVALID_GROUND'
  | 'OVERRIDE_SHOWN_EMPTY'
  | 'OVERRIDE_ROWS_FEWER_THAN_TWO'
  | 'OVERRIDE_VERSE_NOT_LAID'
  | 'OVERRIDE_WORDS_NOT_IN_VERSE'
  | 'OVERRIDE_WORDS_NOT_IN_LINE'
  | 'OVERRIDE_EMPTY_LINK';

export interface OverrideFormV2Defect {
  code: OverrideFormV2DefectCode;
  reason: string;
}

export interface OverrideFormV2Input {
  fact?: string | string[];
  ground?: string;
  shown?: OverrideShownEntry[];
  expectedFacts: string[];
  enteredLines: string[];
  /** Optional debate rounds for verifying laid verses under ROW/ROWS. */
  rounds?: Record<string, string | null | undefined>;
  /** Optional additional known laid verse refs (e.g., verse_affirmed, extra refs). */
  extraLaidRefs?: string[];
  /** KJV verse text lookup (`"Book Ch:V"` -> verse text). */
  kjvTextByRef?: Map<string, string> | Record<string, string>;
}

function canonRefStr(r: { book: string; chapter: number; verse: number }): string {
  const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
  return `${b} ${r.chapter}:${r.verse}`;
}

function stripOuterQuotesAndTrim(s: string): string {
  let out = String(s || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim();
  while (
    out.length >= 2 &&
    ((out.startsWith('"') && out.endsWith('"')) || (out.startsWith("'") && out.endsWith("'")))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

/**
 * Normalizes a quoted span for Section 2 containment checks:
 * ignores case, straight/curly quotes, KJV translator-supplied brackets `[...]`, and boundary/collapse spaces,
 * while preserving exact contiguous word sequence (so two far sentences joined fail, FA14).
 */
function normalizeSection2Containment(s: string): string {
  return String(s || '')
    .replace(/\[([^\]:]+)\]/g, '$1')
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/["']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function lookupKjvText(
  refStr: string,
  kjvTextByRef?: Map<string, string> | Record<string, string>,
): string | null {
  if (!kjvTextByRef) return null;
  const parsed = extractAllCanonicalKjvRefs(refStr);
  const canon = parsed.length > 0 ? canonRefStr(parsed[0]) : refStr.trim();
  const canonLower = canon.toLowerCase();
  const norm = normalizeCanonicalKjvRef(canon);
  const entries =
    kjvTextByRef instanceof Map ? Array.from(kjvTextByRef.entries()) : Object.entries(kjvTextByRef);
  for (const [k, v] of entries) {
    if (!v) continue;
    const kl = String(k).trim().toLowerCase();
    if (kl === canonLower || (norm && normalizeCanonicalKjvRef(k) === norm)) return v;
  }
  return null;
}

function buildLaidRefSet(
  rounds?: Record<string, string | null | undefined>,
  extraLaidRefs?: string[],
  enteredLines?: string[],
): Set<string> | null {
  const hasRounds = Boolean(rounds && Object.values(rounds).some(v => typeof v === 'string' && v.trim().length > 0));
  const hasExtra = Boolean(extraLaidRefs && extraLaidRefs.length > 0);
  if (!hasRounds && !hasExtra) return null;
  const set = new Set<string>();
  const addRef = (raw: string) => {
    for (const r of extractAllCanonicalKjvRefs(raw)) {
      const c = canonRefStr(r);
      set.add(c.toLowerCase());
      const n = normalizeCanonicalKjvRef(c);
      if (n) set.add(n.toLowerCase());
    }
  };
  if (rounds) {
    for (const k of extractStatementRecordVerseRefs(rounds)) {
      set.add(k.toLowerCase());
      const n = normalizeCanonicalKjvRef(k);
      if (n) set.add(n.toLowerCase());
    }
    for (const txt of Object.values(rounds)) {
      if (txt) addRef(txt);
    }
  }
  for (const r of extraLaidRefs || []) addRef(r);
  for (const ln of enteredLines || []) addRef(ln);
  return set;
}

export function normalizeOverrideGround(raw: unknown): OverrideGroundType | null {
  const clean = stripOuterQuotesAndTrim(String(raw ?? '')).toUpperCase();
  if (clean === 'ROW' || clean === 'ROWS' || clean === 'LINE') return clean;
  return null;
}

/**
 * Section 2 (`7cbe224f1`): deterministic form-only validator for a keystone OVERRIDE.
 * Checks ALL clauses including W3's two closed holes (`WALL-18115`):
 * - `fact` matches the entry's named fact(s) (case, straight/curly quotes, end spaces ignored);
 * - `ground` is one of `ROW | ROWS | LINE`;
 * - `shown` has >= 1 entry under ANY of the three grounds;
 * - `ROWS` names >= 2 DIFFERENT verses;
 * - under `ROW`/`ROWS`: every verse in `shown` is laid in the debate and its `words` stand in that verse;
 * - under `LINE`: `words` stand contiguously inside the entered line;
 * - every `shown` entry has a non-empty `link`.
 */
export function validateKeystoneOverrideFormV2(input: OverrideFormV2Input): {
  valid: boolean;
  ground: OverrideGroundType | null;
  defects: OverrideFormV2Defect[];
} {
  const defects: OverrideFormV2Defect[] = [];

  // 1. `fact` matches entry fact(s)
  if (
    input.expectedFacts.length > 0 &&
    !overrideFactMatchesEntryFacts(input.fact, input.expectedFacts)
  ) {
    const expStr = input.expectedFacts.map(f => `"${f}"`).join(' and ');
    defects.push({
      code: 'OVERRIDE_MISSING_FACT',
      reason: `fact does not match the fact named by the entry (${expStr}).`,
    });
  }

  // 2. `ground` in {ROW, ROWS, LINE}
  const ground = normalizeOverrideGround(input.ground);
  if (!ground) {
    defects.push({
      code: 'OVERRIDE_INVALID_GROUND',
      reason: `ground "${String(input.ground ?? '')}" must be one of ROW, ROWS, or LINE.`,
    });
    return { valid: false, ground: null, defects };
  }

  // 3. `shown` non-empty under ANY of the three grounds (`7cbe224f1`)
  const shown = Array.isArray(input.shown) ? input.shown : [];
  if (shown.length === 0) {
    defects.push({
      code: 'OVERRIDE_SHOWN_EMPTY',
      reason: `shown has no entry under ground ${ground}.`,
    });
    return { valid: false, ground, defects };
  }

  // 4. `link` non-empty on every entry
  for (let i = 0; i < shown.length; i++) {
    const it = shown[i];
    if (!String(it?.link ?? '').trim()) {
      defects.push({
        code: 'OVERRIDE_EMPTY_LINK',
        reason: `shown[${i}] has an empty link.`,
      });
    }
  }

  if (ground === 'ROW' || ground === 'ROWS') {
    const laidSet = buildLaidRefSet(input.rounds, input.extraLaidRefs, input.enteredLines);
    const distinctVerses = new Set<string>();

    for (let i = 0; i < shown.length; i++) {
      const it = shown[i];
      const rowRaw = String(it?.row ?? '').trim();
      const wordsRaw = String(it?.words ?? '').trim();
      const refs = extractAllCanonicalKjvRefs(rowRaw);
      if (refs.length === 0) {
        defects.push({
          code: 'OVERRIDE_VERSE_NOT_LAID',
          reason: `shown[${i}] row "${rowRaw}" is not a canonical KJV verse reference.`,
        });
        continue;
      }
      const primaryRef = canonRefStr(refs[0]);
      const primaryKey = (normalizeCanonicalKjvRef(primaryRef) || primaryRef).toLowerCase();
      distinctVerses.add(primaryKey);

      if (laidSet && !laidSet.has(primaryRef.toLowerCase()) && !laidSet.has(primaryKey)) {
        defects.push({
          code: 'OVERRIDE_VERSE_NOT_LAID',
          reason: `shown[${i}] verse "${primaryRef}" is not laid in the debate.`,
        });
        continue;
      }

      const normWords = normalizeSection2Containment(stripOuterQuotesAndTrim(wordsRaw));
      if (!normWords) {
        defects.push({
          code: 'OVERRIDE_WORDS_NOT_IN_VERSE',
          reason: `shown[${i}] words for "${primaryRef}" are empty.`,
        });
        continue;
      }
      const verseText =
        lookupKjvText(primaryRef, input.kjvTextByRef) ||
        findVerseTextForRef(primaryRef, input.rounds || {}, input.kjvTextByRef);
      if (verseText) {
        const normVerse = normalizeSection2Containment(verseText);
        const normWordsAlnum = normalizeKjvWordsForSubstring(wordsRaw);
        const normVerseAlnum = normalizeKjvWordsForSubstring(verseText);
        if (!normVerse.includes(normWords) && (!normWordsAlnum || !normVerseAlnum.includes(normWordsAlnum))) {
          defects.push({
            code: 'OVERRIDE_WORDS_NOT_IN_VERSE',
            reason: `shown[${i}] words are not in ${primaryRef}.`,
          });
        }
      }
    }

    if (ground === 'ROWS' && distinctVerses.size < 2) {
      defects.push({
        code: 'OVERRIDE_ROWS_FEWER_THAN_TWO',
        reason: `ground ROWS requires at least two different verses (got ${distinctVerses.size}).`,
      });
    }
  } else {
    // ground === 'LINE'
    const normalizedEnteredBlocks = (input.enteredLines || [])
      .map(ln => ({
        raw: String(ln || ''),
        cont: normalizeSection2Containment(ln),
      }))
      .filter(x => x.cont.length > 0);
    // Also match against joined entered line block (preserving newline boundary as space)
    const fullJoinedCont = normalizeSection2Containment((input.enteredLines || []).join('\n'));

    for (let i = 0; i < shown.length; i++) {
      const it = shown[i];
      const wordsRaw = String(it?.words ?? '').trim();
      const normWords = normalizeSection2Containment(stripOuterQuotesAndTrim(wordsRaw));
      if (!normWords) {
        defects.push({
          code: 'OVERRIDE_WORDS_NOT_IN_LINE',
          reason: `shown[${i}] words under LINE are empty.`,
        });
        continue;
      }
      const inEntered =
        normalizedEnteredBlocks.some(b => b.cont.includes(normWords)) ||
        (fullJoinedCont.length > 0 && fullJoinedCont.includes(normWords));
      if (!inEntered) {
        defects.push({
          code: 'OVERRIDE_WORDS_NOT_IN_LINE',
          reason: `shown[${i}] words under LINE are not in the entered line.`,
        });
      }
    }
  }

  return { valid: defects.length === 0, ground, defects };
}

// ---------------------------------------------------------------------------
// Section 4 verbatim send-back formatters (`7cbe224f1`)
// ---------------------------------------------------------------------------

export function formatOverrideGroundNotShownSendBackLine(params: {
  linkId: string;
  ground: OverrideGroundType;
  fact: string;
  needs?: string;
  part?: string;
  l4?: string;
  role: 'judge' | 'central_enforcer' | 'final_oversight';
}): string {
  const id = String(params.linkId || '').trim().toUpperCase();
  const tail =
    params.role === 'judge'
      ? 'Your vote stays your own. If your answer to this message is an OVERRIDE whose ground is still not shown, it does not undo the concede on your sheet.'
      : 'If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.';
  if (params.ground === 'LINE') {
    const l4 = String(params.l4 || '').trim() || 'The entered line affirms the verse.';
    return `LINK ${id}: your OVERRIDE gives the ground LINE for the fact "${params.fact}". The words quoted do not show that the line does not affirm the row. The finding: ${l4}. Give your answer again, AGREE or OVERRIDE, by the same rule. ${tail}`;
  }
  const needs = String(params.needs || '').trim() || 'NOTHING';
  const part = String(params.part || '').trim() || 'NONE';
  return `LINK ${id}: your OVERRIDE gives the ground ${params.ground} for the fact "${params.fact}". The words quoted do not show it. What the rows need beyond their own words: ${needs}. The part no row leads to: ${part}. Give your answer again, AGREE or OVERRIDE, by the same rule. ${tail}`;
}

export function formatOverrideFormDefectSendBackLine(params: {
  linkId: string;
  defects: OverrideFormV2Defect[];
  expectedFacts: string[];
  role: 'judge' | 'central_enforcer' | 'final_oversight';
}): string {
  const id = String(params.linkId || '').trim().toUpperCase();
  const reasons = params.defects.map(d => d.reason).join(' ');
  const factLine =
    params.expectedFacts.length > 0
      ? ` Expected fact: ${params.expectedFacts.map(f => `"${f}"`).join(' and ')}.`
      : '';
  const tail =
    params.role === 'judge'
      ? 'Your vote stays your own. If your answer to this message is an OVERRIDE whose ground is still not shown, it does not undo the concede on your sheet.'
      : 'If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.';
  return `LINK ${id}: ${reasons}${factLine} ${OVERRIDE_V2_DRAFT2_RULE} ${tail}`;
}

// ---------------------------------------------------------------------------
// Section 3 word sheet builder (`0783a545f` morph decoder + lexicon glosses)
// ---------------------------------------------------------------------------

export interface LexiconWordLite {
  strongs_number: string;
  anchor_gloss?: string | null;
  transliteration?: string | null;
}

/**
 * Formats live word-sheet lines (original word, verbatim lexicon gloss, and plain-English + code morph form
 * via `0783a545f` `core/morph_decoder.ts`) for the affirmed verse and each verse in `shown`.
 * Keeps ALL `original_words` rows (zero dropped pronouns/prepositions/articles).
 */
export function buildOverrideWordSheetLines(
  refs: string[],
  originalWordsRows: Array<Record<string, unknown>>,
  lexiconRows: Array<Record<string, unknown>>,
): string[] {
  const lexByCode = new Map<string, LexiconWordLite>();
  for (const r of lexiconRows || []) {
    const code = String(r.strongs_number || '').trim().toUpperCase();
    if (!code || lexByCode.has(code)) continue;
    lexByCode.set(code, {
      strongs_number: code,
      anchor_gloss: typeof r.anchor_gloss === 'string' ? r.anchor_gloss.trim() : null,
      transliteration: typeof r.transliteration === 'string' ? r.transliteration.trim() : null,
    });
  }

  const refKeySet = new Set<string>();
  const orderedRefKeys: string[] = [];
  for (const raw of refs || []) {
    for (const r of extractAllCanonicalKjvRefs(raw)) {
      const c = canonRefStr(r);
      const k = c.toLowerCase();
      if (!refKeySet.has(k)) {
        refKeySet.add(k);
        orderedRefKeys.push(k);
      }
    }
  }

  const rowsByRef = new Map<string, OriginalWordRow[]>();
  for (const raw of originalWordsRows || []) {
    const book = e4lCanonDbBook(String(raw.book || '')) || String(raw.book || '').trim();
    const chapter = Number(raw.chapter);
    const verse = Number(raw.verse);
    if (!book || !Number.isFinite(chapter) || !Number.isFinite(verse)) continue;
    const k = `${book} ${chapter}:${verse}`.toLowerCase();
    if (refKeySet.size > 0 && !refKeySet.has(k)) continue;
    let list = rowsByRef.get(k);
    if (!list) {
      list = [];
      rowsByRef.set(k, list);
    }
    list.push({
      book,
      chapter,
      verse,
      word_position: Number(raw.word_position || 0),
      language: String(raw.language || ''),
      original_script: typeof raw.original_script === 'string' ? raw.original_script : null,
      transliteration: typeof raw.transliteration === 'string' ? raw.transliteration : null,
      strongs_number: typeof raw.strongs_number === 'string' ? raw.strongs_number : null,
      morph: typeof raw.morph === 'string' ? raw.morph : null,
    });
  }

  const lines: string[] = [];
  const seenGloss = new Set<string>();
  for (const k of orderedRefKeys) {
    const list = (rowsByRef.get(k) || []).sort((a, b) => (a.word_position || 0) - (b.word_position || 0));
    for (const row of list) {
      const refLabel = `${row.book} ${row.chapter}:${row.verse}`;
      const code = String(row.strongs_number || '').trim().toUpperCase();
      const decodedLine = formatWordFormLine(refLabel, code, row.morph);
      const formLine = decodedLine || `${refLabel}${code ? ` ${code}` : ''}`;
      const orig = String(row.original_script || row.transliteration || '').trim();
      const lex = code ? lexByCode.get(code) : undefined;
      const glossPart =
        lex?.anchor_gloss && !seenGloss.has(code)
          ? (seenGloss.add(code), ` | gloss: ${lex.anchor_gloss}`)
          : '';
      const origPart = orig ? ` | word: ${orig}` : '';
      lines.push(`${formLine}${origPart}${glossPart}`);
    }
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Section 3 checking model prompt, parser, and executor
// ---------------------------------------------------------------------------

export interface OverrideGroundCheckPromptInput {
  topic: string;
  side: 'DEFENDER' | 'CHALLENGER';
  sideAnswerToTopic: string;
  enteredLine: string;
  verseAffirmedRef: string;
  verseAffirmedText: string;
  fact: string;
  ground: OverrideGroundType;
  shown: OverrideShownEntry[];
  shownVersesWhole: Array<{ ref: string; text: string }>;
  wordSheetLines: string[];
}

export function buildOverrideGroundCheckUserPrompt(input: OverrideGroundCheckPromptInput): string {
  const lines: string[] = [
    `TOPIC: ${input.topic}`,
    `SIDE: ${input.side}`,
    `THAT SIDE'S OWN ANSWER TO THE TOPIC: ${input.sideAnswerToTopic}`,
    '',
    'ENTERED LINE (whole):',
    input.enteredLine,
    '',
    'VERSE THE LINE AFFIRMS (whole):',
    `${input.verseAffirmedRef}: "${input.verseAffirmedText}"`,
    '',
    `FACT NAMED BY THE ENTRY: "${input.fact}"`,
    `GROUND: ${input.ground}`,
    'SHOWN:',
    JSON.stringify(input.shown, null, 2),
  ];
  if (input.shownVersesWhole.length > 0) {
    lines.push('', 'EACH VERSE IN SHOWN (whole):');
    for (const v of input.shownVersesWhole) {
      lines.push(`${v.ref}: "${v.text}"`);
    }
  }
  lines.push('', 'WORD SHEET (original word, gloss, and form):');
  if (input.wordSheetLines.length > 0) {
    lines.push(...input.wordSheetLines);
  } else {
    lines.push('(no original_words rows available for these verses)');
  }
  return lines.join('\n');
}

const LOWER_LAYER_SENTINEL_RE =
  /^(?:not\s+laid|none|n\/?a|null|not\s+(?:applicable|given|provided|supplied|cited|needed|required)|no\s+(?:word|original|lexicon|l2)\b)/i;

export interface ParsedOverrideGroundCheckReply {
  valid: boolean;
  answer?: 'SHOWN' | 'NOT SHOWN';
  needs?: string;
  part?: string;
  layers?: FourLayers;
  reason?: string;
}

/**
 * Parses and validates a Section 3 checking model JSON reply.
 * Rejects missing/unparseable JSON, non-closed `answer`, or fewer than 2 substantive lower layers
 * (rejecting `NOT LAID`/`NONE`/`N/A`/`NULL` sentinels across `l1`, `l2`, `l3`).
 */
export function parseAndValidateOverrideGroundCheckReply(
  raw: string | null | undefined,
): ParsedOverrideGroundCheckReply {
  if (!raw || typeof raw !== 'string') {
    return { valid: false, reason: 'empty checking-model reply' };
  }
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    return { valid: false, reason: 'no JSON object in checking-model reply' };
  }
  let obj: Record<string, unknown>;
  try {
    const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, reason: 'parsed reply is not an object' };
    }
    obj = parsed as Record<string, unknown>;
  } catch {
    return { valid: false, reason: 'invalid JSON in checking-model reply' };
  }

  const ansNorm = String(obj.answer ?? '')
    .trim()
    .toUpperCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ');
  if (ansNorm !== 'SHOWN' && ansNorm !== 'NOT SHOWN') {
    return { valid: false, reason: `invalid answer "${String(obj.answer ?? '')}" (expected SHOWN or NOT SHOWN)` };
  }

  const lyRaw = obj.layers;
  if (!lyRaw || typeof lyRaw !== 'object' || Array.isArray(lyRaw)) {
    return { valid: false, reason: 'missing layers object' };
  }
  const lr = lyRaw as Record<string, unknown>;
  const l1 = typeof lr.l1 === 'string' ? lr.l1.trim() : '';
  const l2 = typeof lr.l2 === 'string' ? lr.l2.trim() : '';
  const l3 = typeof lr.l3 === 'string' ? lr.l3.trim() : '';
  const l4 = typeof lr.l4 === 'string' ? lr.l4.trim() : '';
  const isRealLower = (val: string, isL2: boolean): boolean => {
    if (!val || val.length < 3) return false;
    if (LOWER_LAYER_SENTINEL_RE.test(val)) return false;
    if (isL2 && E4L_L2_NA_SENTINEL_RE.test(val)) return false;
    return true;
  };
  const lowerCount =
    (isRealLower(l1, false) ? 1 : 0) +
    (isRealLower(l2, true) ? 1 : 0) +
    (isRealLower(l3, false) ? 1 : 0);
  if (lowerCount < 2) {
    return { valid: false, reason: `fewer than two substantive lower layers (got ${lowerCount})` };
  }
  if (!l4) {
    return { valid: false, reason: 'missing layers.l4' };
  }

  let linksVal: FourLayers['links'];
  if (lr.links && typeof lr.links === 'object' && !Array.isArray(lr.links)) {
    const lkObj = lr.links as Record<string, unknown>;
    const lk: Record<string, string> = {};
    for (const key of ['l1', 'l2', 'l3'] as const) {
      if (typeof lkObj[key] === 'string' && lkObj[key].trim()) {
        lk[key] = (lkObj[key] as string).trim();
      }
    }
    if (Object.keys(lk).length > 0) linksVal = lk;
  } else if (typeof lr.links === 'string' && lr.links.trim()) {
    linksVal = lr.links.trim();
  }

  return {
    valid: true,
    answer: ansNorm,
    needs: typeof obj.needs === 'string' ? obj.needs.trim() : 'NOTHING',
    part: typeof obj.part === 'string' ? obj.part.trim() : 'NONE',
    layers: {
      l1,
      l2: l2 || 'NOT LAID',
      l3,
      ...(linksVal ? { links: linksVal } : {}),
      l4,
    },
  };
}

export interface OverrideGroundCheckExecutionResult {
  status: OverrideGroundStatus;
  answer: 'SHOWN' | 'NOT SHOWN' | 'NOT CHECKED';
  checker_seat: string;
  checker_model: string;
  needs?: string;
  part?: string;
  layers?: FourLayers;
  reason?: string;
  attempts: number;
}

export type OverridePostureTurnCache = Map<string, Array<{ role: 'system' | 'user' | 'assistant'; content: string }>>;

/**
 * Executes Section 3 checking model protocol for one keystone OVERRIDE that passed Section 2:
 * - Picks first 2 checking models from fixed order (Terra 6.1 -> Sol 6.2 -> Sol 6.1) != answering seat;
 * - Signs Readers' Posture first (cached per checker seat via `postureCache`);
 * - Checker 1 gets up to 2 attempts (1 initial + 1 retry on missing/unparseable/<2 lower layers);
 * - If Checker 1 fails both, Checker 2 gets 1 attempt;
 * - If Checker 2 also fails -> `GROUND NOT CHECKED` (OVERRIDE stands per s3 & s5).
 */
export async function runOverrideGroundCheck(params: {
  runToken: string;
  answeringSeat: string;
  answeringApiModel?: string | null;
  promptInput: OverrideGroundCheckPromptInput;
  llm: LlmTransport;
  posturePrompt: string;
  isPostureAccepted?: (raw: string) => boolean;
  postureCache?: OverridePostureTurnCache;
  stagePrefix?: string;
  timeoutMs?: number;
  stepDeadlineMs?: number;
  onCallResponse?: (stage: string, seat: string, model: string, res: LlmCallResponse) => void;
  onCallError?: (stage: string, seat: string, model: string, elapsedMs: number, errMsg: string) => void;
}): Promise<OverrideGroundCheckExecutionResult> {
  const candidates = selectCheckingModelsForSeat(params.answeringSeat, params.answeringApiModel);
  const stageBase = params.stagePrefix || 'OVERRIDE_GROUND_CHECK';
  const timeoutMs = params.timeoutMs ?? 120_000;
  const userContent = buildOverrideGroundCheckUserPrompt(params.promptInput);
  const posturePrompt = params.posturePrompt;
  const checkAccepted =
    params.isPostureAccepted ||
    ((raw: string) => String(raw || '').toUpperCase().includes('I ACCEPT THIS READER POSTURE'));
  let totalAttempts = 0;

  const ensurePostureSigned = async (
    spec: OverrideCheckingModelSpec,
  ): Promise<Array<{ role: 'system' | 'user' | 'assistant'; content: string }>> => {
    const cached = params.postureCache?.get(spec.seat);
    if (cached) return cached;
    for (let pTry = 0; pTry < 2; pTry++) {
      const pStage = `${stageBase}_POSTURE_${spec.seat.toUpperCase()}${pTry > 0 ? '_RETRY' : ''}`;
      const pT0 = Date.now();
      try {
        const pReq: LlmCallRequest = {
          fam: spec.fam,
          model: spec.api_model,
          stage: pStage,
          seat: spec.seat,
          max_tokens: 2048,
          timeout_ms: timeoutMs,
          ...(params.stepDeadlineMs ? { stepDeadlineMs: params.stepDeadlineMs } : {}),
          cache_key: `${params.runToken}:override_v2_posture:${spec.seat}`,
          conv_id: `${params.runToken}:override_v2:${spec.seat}`,
          messages: [{ role: 'user', content: posturePrompt }],
        };
        const pRes = await params.llm.call(pReq);
        params.onCallResponse?.(pStage, spec.seat, spec.api_model, pRes);
        if (checkAccepted(pRes.text || '')) {
          const turns: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'user', content: posturePrompt },
            { role: 'assistant', content: String(pRes.text || '').trim() },
          ];
          params.postureCache?.set(spec.seat, turns);
          return turns;
        }
      } catch (err) {
        params.onCallError?.(pStage, spec.seat, spec.api_model, Date.now() - pT0, (err as Error)?.message || String(err));
        // retry once, then fall back to system-head posture
      }
    }
    return [];
  };

  const askCheckerOnce = async (
    spec: OverrideCheckingModelSpec,
    postureTurns: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    attemptTag: string,
    retryHint?: string,
  ): Promise<ParsedOverrideGroundCheckReply> => {
    totalAttempts++;
    const sysContent =
      postureTurns.length === 0
        ? `${posturePrompt}\n\n${OVERRIDE_V2_SECTION3_SYSTEM_PROMPT}`
        : OVERRIDE_V2_SECTION3_SYSTEM_PROMPT;
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: sysContent },
      ...postureTurns,
      {
        role: 'user',
        content: retryHint ? `${userContent}\n\n${retryHint}` : userContent,
      },
    ];
    const cStage = `${stageBase}_${spec.seat.toUpperCase()}_${attemptTag}`;
    const cT0 = Date.now();
    try {
      const res = await params.llm.call({
        fam: spec.fam,
        model: spec.api_model,
        stage: cStage,
        seat: spec.seat,
        max_tokens: spec.max_tokens,
        timeout_ms: timeoutMs,
        ...(params.stepDeadlineMs ? { stepDeadlineMs: params.stepDeadlineMs } : {}),
        cache_key: `${params.runToken}:override_v2_check:${spec.seat}`,
        conv_id: `${params.runToken}:override_v2:${spec.seat}`,
        messages,
      });
      params.onCallResponse?.(cStage, spec.seat, spec.api_model, res);
      return parseAndValidateOverrideGroundCheckReply(res.text);
    } catch (err) {
      const msg = (err as Error)?.message || String(err);
      params.onCallError?.(cStage, spec.seat, spec.api_model, Date.now() - cT0, msg);
      return { valid: false, reason: `checker error: ${msg}` };
    }
  };

  for (let idx = 0; idx < candidates.length; idx++) {
    const spec = candidates[idx];
    const postureTurns = (await ensurePostureSigned(spec)) ?? [];
    const maxTries = idx === 0 ? 2 : 1; // s3: Checker 1 asked once + 1 retry; Checker 2 asked once
    let lastReason = '';
    for (let t = 0; t < maxTries; t++) {
      const retryHint =
        t > 0
          ? `Your previous reply could not be accepted (${lastReason}). Return strict JSON with "answer" ("SHOWN" or "NOT SHOWN") and at least two substantive lower layers in "layers" (l1, l2, l3) plus l4.`
          : undefined;
      const parsed = await askCheckerOnce(spec, postureTurns, t === 0 ? 'TRY1' : 'RETRY', retryHint);
      if (parsed.valid && parsed.answer) {
        return {
          status: parsed.answer === 'SHOWN' ? OVERRIDE_GROUND_SHOWN_LABEL : OVERRIDE_GROUND_NOT_SHOWN_LABEL,
          answer: parsed.answer,
          checker_seat: spec.seat,
          checker_model: spec.api_model,
          needs: parsed.needs,
          part: parsed.part,
          layers: parsed.layers,
          attempts: totalAttempts,
        };
      }
      lastReason = parsed.reason || 'invalid reply';
    }
  }

  const lastSpec = candidates[candidates.length - 1] || OVERRIDE_V2_CHECKING_MODEL_ORDER[0];
  return {
    status: OVERRIDE_GROUND_NOT_CHECKED_LABEL,
    answer: 'NOT CHECKED',
    checker_seat: lastSpec.seat,
    checker_model: lastSpec.api_model,
    reason: 'Checking models failed to produce a valid reply.',
    attempts: totalAttempts,
  };
}

/**
 * Helper to fetch live whole KJV verses + `original_words` + `lexicon_words` for a keystone OVERRIDE
 * check when `transports.db` supports them (gracefully falls back to `kjvMap` when offline/mocked).
 */
export async function hydrateOverrideCheckWordSheetAndVerses(params: {
  verseAffirmedRef: string;
  shown: OverrideShownEntry[];
  kjvMap?: Map<string, string> | Record<string, string>;
  db?: OrchestratorTransports['db'];
}): Promise<{
  verseAffirmedText: string;
  shownVersesWhole: Array<{ ref: string; text: string }>;
  wordSheetLines: string[];
}> {
  const allRefs: Array<{ book: string; chapter: number; verse: number; ref: string }> = [];
  const seen = new Set<string>();
  const addFromStr = (s: string) => {
    for (const r of extractAllCanonicalKjvRefs(s)) {
      const ref = canonRefStr(r);
      const k = ref.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        allRefs.push({ book: e4lCanonDbBook(r.book) || r.book, chapter: r.chapter, verse: r.verse, ref });
      }
    }
  };
  addFromStr(params.verseAffirmedRef);
  for (const it of params.shown || []) {
    addFromStr(String(it?.row || ''));
  }

  const localKjv = new Map<string, string>();
  if (params.kjvMap instanceof Map) {
    for (const [k, v] of params.kjvMap.entries()) {
      if (v) localKjv.set(String(k).trim().toLowerCase(), v);
    }
  } else if (params.kjvMap) {
    for (const [k, v] of Object.entries(params.kjvMap)) {
      if (v) localKjv.set(String(k).trim().toLowerCase(), v);
    }
  }

  const missingRefs = allRefs.filter(r => !localKjv.has(r.ref.toLowerCase()));
  if (missingRefs.length > 0 && params.db?.readVersesByRefs) {
    try {
      const fetched = await params.db.readVersesByRefs(
        missingRefs.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
      );
      for (const row of fetched || []) {
        const b = e4lCanonDbBook(row.book) || row.book;
        const k = `${b} ${row.chapter}:${row.verse}`.toLowerCase();
        if (row.text) localKjv.set(k, row.text);
      }
    } catch {
      // keep available local KJV map
    }
  }

  let origRows: Array<Record<string, unknown>> = [];
  let lexRows: Array<Record<string, unknown>> = [];
  if (allRefs.length > 0 && params.db?.readOriginalWords) {
    try {
      origRows = await params.db.readOriginalWords(
        allRefs.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
      );
      const codes = Array.from(
        new Set(
          origRows
            .map(r => String(r.strongs_number || '').trim().toUpperCase())
            .filter(c => /^[GH]\d{1,5}$/.test(c)),
        ),
      );
      if (codes.length > 0 && params.db?.readLexiconWords) {
        lexRows = await params.db.readLexiconWords(codes);
      }
    } catch {
      origRows = [];
      lexRows = [];
    }
  }

  const affirmedParsed = extractAllCanonicalKjvRefs(params.verseAffirmedRef);
  const affirmedKey = affirmedParsed.length > 0 ? canonRefStr(affirmedParsed[0]).toLowerCase() : params.verseAffirmedRef.trim().toLowerCase();
  const verseAffirmedText = localKjv.get(affirmedKey) || '';

  const shownVersesWhole: Array<{ ref: string; text: string }> = [];
  const seenShown = new Set<string>();
  for (const it of params.shown || []) {
    for (const r of extractAllCanonicalKjvRefs(String(it?.row || ''))) {
      const ref = canonRefStr(r);
      const k = ref.toLowerCase();
      if (seenShown.has(k)) continue;
      seenShown.add(k);
      const txt = localKjv.get(k);
      if (txt) shownVersesWhole.push({ ref, text: txt });
    }
  }

  const wordSheetLines = buildOverrideWordSheetLines(
    allRefs.map(r => r.ref),
    origRows,
    lexRows,
  );

  return { verseAffirmedText, shownVersesWhole, wordSheetLines };
}

/**
 * Formats a concise page-print line for Section 4 (`GROUND SHOWN`, `GROUND NOT SHOWN`, or `GROUND NOT CHECKED`)
 * carrying the seat name, answer, ground, and finding.
 */
export function formatOverrideGroundPrintSuffix(
  seat: string,
  ca: Pick<JudgeConcedeAnswer, 'answer' | 'ground' | 'override_ground_status' | 'override_ground_check'>,
): string {
  if (ca.answer !== 'OVERRIDE' || !ca.override_ground_status) return '';
  const g = ca.ground ? ` (${ca.ground})` : '';
  const finding = ca.override_ground_check?.layers?.l4
    ? ` -- finding: ${ca.override_ground_check.layers.l4}`
    : ca.override_ground_check?.reason
      ? ` -- ${ca.override_ground_check.reason}`
      : '';
  return ` [${ca.override_ground_status}${g} | seat: ${seat}${finding}]`;
}
