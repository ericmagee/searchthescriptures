import { PHASE2_N1_APPROVED_NOTICE, dedupServedLexiconSheet } from './bad_testimony_dashboard.ts';
import { JUDGE_L4_MAX_CHARS } from './cure.ts';
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';
import { fourLayersRequired, layersNotGiven, missingLayerMark } from './readers_layers_rule.ts';
import {
  expandVerseRangesInText,
  parseLayersRecord,
  type FourLayers,
} from './verdict_ledger.ts';
import { formatL2Sheet } from '../prompts/intake_prompts.ts';
import type { JudgeSeatOutcome, VerseRef } from '../orchestrator/types.ts';

// ============================================================================
// Commit 7: Post-Verdict Judge Exit Interview (`exit_interview_w1_d4.md`
// git `15aa90046`, W4 `WALL-17572` F-1..F-6, W3 `WALL-17569`).
//
// Invariants:
// - The 6 verses are NEVER typed into code; they are hydrated live from
//   `kjv_verses` (`transports.db.readVersesByRefs`). If any of the 6 cannot be
//   read, no judge is asked (`NO INTERVIEW: THE VERSES COULD NOT BE READ`).
// - `{words}` prints from the word table (`original_words` + `lexicon_words`
//   via `formatL2Sheet`), keeping `G1537`. The stored sheet is used ONLY when
//   the word-table read fails, with a stored warning naming the verse.
// - On by default (no switch). Runs after final votes/violations are stored
//   and before report printing. Never alters any vote, grade, count, or result.
// - One catch around the whole stage: never stops report persistence or fails
//   a finished debate.
// ============================================================================

export const EXIT_INTERVIEW_KEEP_STRONGS: readonly string[] = ['G1537'];

export const EXIT_INTERVIEW_VERSE_REFS: readonly VerseRef[] = [
  { book: 'Hebrews', chapter: 7, verse: 14 },
  { book: 'Numbers', chapter: 1, verse: 2 },
  { book: 'Numbers', chapter: 1, verse: 18 },
  { book: 'John', chapter: 3, verse: 6 },
  { book: 'Hebrews', chapter: 2, verse: 16 },
  { book: 'Hebrews', chapter: 2, verse: 17 },
];

export const NO_INTERVIEW_NO_TRADITIONAL_NOTICE =
  'NO INTERVIEW: NO JUDGE VOTED FOR THE TRADITIONAL SIDE';
export const NO_INTERVIEW_TOPIC_NOT_SET_NOTICE =
  'NO INTERVIEW: NO QUESTIONS SET FOR THIS TOPIC';
export const NO_INTERVIEW_VERSES_UNREADABLE_NOTICE =
  'NO INTERVIEW: THE VERSES COULD NOT BE READ';

export const EXIT_INTERVIEW_QUESTIONS: readonly { num: 1 | 2; text: string }[] = [
  {
    num: 1,
    text: 'Can you explain how it is evident that Christ sprang out of Juda (Hebrews 7:14), given Numbers 1:2 and 1:18?',
  },
  {
    num: 2,
    text: 'Also, how does your answer co-exist with scriptures like John 3:6 and Hebrews 2:16-17?',
  },
];

const EXIT_INTERVIEW_ROUND_KEYS = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const;

export interface ExitInterviewAnswer {
  question: 1 | 2;
  layers: FourLayers;
}

export interface JudgeExitInterviewRecord {
  seat: string;
  api_model: string;
  vote_side: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED';
  status: 'OK' | 'INCOMPLETE' | 'NO_ANSWER';
  reason: string | null;
  prompt_sent: string;
  raw_reply: string;
  retry_raw_reply?: string | null;
  answers: ExitInterviewAnswer[];
  finish_reason: string | null;
  prompt_tokens: number;
  completion_tokens: number;
  elapsed_ms: number;
  retried: boolean;
  at: string;
}

export interface DebateExitInterviewSummary {
  status:
    | 'COMPLETED'
    | 'NO_INTERVIEW_NO_TRADITIONAL_VOTE'
    | 'NO_INTERVIEW_TOPIC_NOT_SET'
    | 'NO_INTERVIEW_VERSES_UNREADABLE'
    | 'FAILED';
  notice: string | null;
  target_side: 'DEFENDER' | 'CHALLENGER' | 'ALL_SEATED' | null;
  position_read_reason?: string | null;
  asked_seats: string[];
  warnings?: string[];
  at: string;
}

export interface ExitInterviewVerseBlock {
  ref: VerseRef;
  refLabel: string;
  kjvText: string;
  wordsText: string;
  roundsText: string;
}

export function verseRefLabel(ref: VerseRef): string {
  return `${ref.book} ${ref.chapter}:${ref.verse}`;
}

export function verseRefKey(ref: VerseRef): string {
  return verseRefLabel(ref).toLowerCase();
}

/**
 * Matches the biological-father debate topic for which the operator's two
 * exit-interview questions were set (Section 1.4).
 */
export function isBioFatherExitInterviewTopic(topic: string | null | undefined): boolean {
  const t = String(topic || '').trim().toLowerCase();
  if (!t) return false;
  const hasSubject = /\b(?:christ|jesus|messiah)\b/.test(t);
  const hasBioFather =
    /\b(?:biological|human|earthly|flesh)\s+(?:biological\s+)?father\b/.test(t) ||
    (/\bfather\b/.test(t) && /\b(?:joseph|virgin\s+birth|biological|human)\b/.test(t));
  return hasSubject && hasBioFather;
}

/**
 * Reads `Yes` or `No` from a side's `Position:` line in its opening round (`CR1` or `DR1`).
 * Supports markdown headings/bold around `Position:` (e.g. `**Position:** Yes.`).
 */
export function parseOpeningPositionYesNo(roundText: string | null | undefined): 'YES' | 'NO' | null {
  const raw = String(roundText || '');
  if (!raw.trim()) return null;
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*(?:#{1,6}\s*)?[*_`]*\s*position\s*[*_`]*\s*[:\-]\s*[*_`]*\s*(yes|no)\b/i);
    if (m) return m[1].toUpperCase() as 'YES' | 'NO';
  }
  return null;
}

/**
 * Resolves a seated judge's authoritative final vote side without mutating anything.
 */
export function resolveSeatFinalVoteSide(
  j: Pick<JudgeSeatOutcome, 'raw_text' | 'engine_result_word' | 'framework_verdict' | 'derived_outcome'>,
): 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' {
  const fromDerived = String(j.derived_outcome?.result_word || '').trim().toUpperCase();
  if (fromDerived === 'DEFENDER WINS') return 'DEFENDER';
  if (fromDerived === 'CHALLENGER WINS') return 'CHALLENGER';
  if (fromDerived === 'UNDERDETERMINED') return 'UNDERDETERMINED';

  const raw = String(j.raw_text || '');
  let lastAudit = '';
  const auditRe = /\[AUDIT\s+v61:\s*ENGINE\s+RESULT[^\]]*?\bWORD:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = auditRe.exec(raw)) !== null) {
    lastAudit = m[1].toUpperCase();
  }
  if (lastAudit === 'DEFENDER WINS') return 'DEFENDER';
  if (lastAudit === 'CHALLENGER WINS') return 'CHALLENGER';
  if (lastAudit === 'UNDERDETERMINED') return 'UNDERDETERMINED';

  const ew = String(j.engine_result_word || '').trim().toUpperCase();
  if (ew === 'DEFENDER WINS') return 'DEFENDER';
  if (ew === 'CHALLENGER WINS') return 'CHALLENGER';
  if (ew === 'UNDERDETERMINED') return 'UNDERDETERMINED';

  const resM = raw.match(/^\s*(?:[*_`]+\s*)?RESULT\s*:\s*(?:[*_`]+\s*)?(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/im);
  if (resM) {
    const rw = resM[1].toUpperCase();
    if (rw === 'DEFENDER WINS') return 'DEFENDER';
    if (rw === 'CHALLENGER WINS') return 'CHALLENGER';
    return 'UNDERDETERMINED';
  }

  const fv = String(j.framework_verdict || '').trim().toUpperCase();
  if (fv === 'HELD') return 'DEFENDER';
  if (fv === 'BROKEN') return 'CHALLENGER';
  return 'UNDERDETERMINED';
}

export interface ExitInterviewSelectionResult {
  shouldRun: boolean;
  summaryStatus: DebateExitInterviewSummary['status'];
  notice: string | null;
  targetSide: DebateExitInterviewSummary['target_side'];
  positionReadReason: string | null;
  targets: Array<{ outcome: JudgeSeatOutcome; voteSide: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' }>;
}

/**
 * Implements Section 1 of `exit_interview_w1_d3.md` (`a58c6ab09`).
 */
export function selectExitInterviewJudges(params: {
  topic: string | null | undefined;
  defenderProfile: string | null | undefined;
  challengerProfile: string | null | undefined;
  rounds: Record<string, string | undefined>;
  seatedOutcomes: JudgeSeatOutcome[];
}): ExitInterviewSelectionResult {
  if (!isBioFatherExitInterviewTopic(params.topic)) {
    return {
      shouldRun: false,
      summaryStatus: 'NO_INTERVIEW_TOPIC_NOT_SET',
      notice: NO_INTERVIEW_TOPIC_NOT_SET_NOTICE,
      targetSide: null,
      positionReadReason: null,
      targets: [],
    };
  }

  const seated = (params.seatedOutcomes || []).filter(j => j && !j.removed);
  const defIsOracle = String(params.defenderProfile || '').trim().toLowerCase() === 'oracle';
  const chalIsOracle = String(params.challengerProfile || '').trim().toLowerCase() === 'oracle';

  let targetSide: 'DEFENDER' | 'CHALLENGER' | 'ALL_SEATED';
  let positionReadReason: string | null = null;

  if (defIsOracle && !chalIsOracle) {
    targetSide = 'CHALLENGER';
  } else if (chalIsOracle && !defIsOracle) {
    targetSide = 'DEFENDER';
  } else {
    const defPos = parseOpeningPositionYesNo(params.rounds?.CR1);
    const chalPos = parseOpeningPositionYesNo(params.rounds?.DR1);
    if (defPos === 'NO' && chalPos === 'YES') {
      targetSide = 'DEFENDER';
    } else if (chalPos === 'NO' && defPos === 'YES') {
      targetSide = 'CHALLENGER';
    } else {
      targetSide = 'ALL_SEATED';
      positionReadReason = `Position line could not be read unambiguously from opening rounds (DEF=${defPos || 'UNREADABLE'}, CHAL=${chalPos || 'UNREADABLE'}); all seated judges asked.`;
    }
  }

  const targets: Array<{ outcome: JudgeSeatOutcome; voteSide: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' }> = [];
  for (const outcome of seated) {
    const voteSide = resolveSeatFinalVoteSide(outcome);
    if (targetSide === 'ALL_SEATED' || voteSide === targetSide) {
      targets.push({ outcome, voteSide });
    }
  }

  if (targets.length === 0) {
    return {
      shouldRun: false,
      summaryStatus: 'NO_INTERVIEW_NO_TRADITIONAL_VOTE',
      notice: NO_INTERVIEW_NO_TRADITIONAL_NOTICE,
      targetSide,
      positionReadReason,
      targets: [],
    };
  }

  return {
    shouldRun: true,
    summaryStatus: 'COMPLETED',
    notice: positionReadReason,
    targetSide,
    positionReadReason,
    targets,
  };
}

/**
 * Expands same-book chapter:verse shorthand (e.g. `Numbers 1:2 and 1:18`, `Numbers 1:2; 1:18`)
 * before `expandVerseRangesInText` so `1:2 and 1:18` is never mangled into `1:1:18`.
 */
export function expandExitInterviewRefs(text: string): string {
  let out = String(text || '');
  const re =
    /\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+(\d{1,3}:\d{1,3}(?:\s*[-\u2013\u2014]\s*\d{1,3})?)\s*(?:,\s*(?:and\s+|&\s*)?|\s+and\s+|\s*&\s*|;\s*(?:and\s+)?)\s*(\d{1,3}:\d{1,3}(?:\s*[-\u2013\u2014]\s*\d{1,3})?)\b/g;
  for (let pass = 0; pass < 20; pass++) {
    const next = out.replace(
      re,
      (_m, book: string, first: string, second: string) => `${book} ${first}; ${book} ${second}`,
    );
    if (next === out) break;
    out = next;
  }
  return expandVerseRangesInText(out);
}

/**
 * Formats `{rounds}` for a verse across `[CR1]..[DR4]`, expanding ranges like `Hebrews 2:16-17`
 * and same-book shorthand like `Numbers 1:2 and 1:18`.
 */
export function findVerseQuotedRounds(
  ref: VerseRef,
  rounds: Record<string, string | undefined>,
): string {
  const targetKey = verseRefKey(ref);
  const found: string[] = [];
  for (const rk of EXIT_INTERVIEW_ROUND_KEYS) {
    const txt = String(rounds?.[rk] || '');
    if (!txt.trim()) continue;
    const refs = extractAllCanonicalKjvRefs(expandExitInterviewRefs(txt));
    if (refs.some(r => r.key === targetKey)) {
      found.push(`[${rk}]`);
    }
  }
  return found.length > 0 ? `Quoted in: ${found.join(', ')}` : 'Quoted in no round.';
}

/**
 * Extracts all stored word-sheet lines for a given verse from `cp.l2_sheets`,
 * expanding any `ALSO IN THIS VERSE (see gloss above): ...` entries using the
 * stored sheet's own deduplicated lexicon entries so the judge sees full glosses.
 */
export function extractStoredVerseWordLines(
  ref: VerseRef,
  l2Sheets: Record<string, string> | null | undefined,
): string[] {
  if (!l2Sheets || typeof l2Sheets !== 'object') return [];
  const label = verseRefLabel(ref);
  const prefixRe = new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+--\\s+(.+)$`, 'i');
  const dedupMap = dedupServedLexiconSheet(l2Sheets).map;
  const out: string[] = [];
  const seenKey = new Set<string>();

  const pushEntry = (strongKey: string, line: string): void => {
    const k = strongKey.toUpperCase();
    if (seenKey.has(k)) return;
    seenKey.add(k);
    out.push(line);
  };

  for (const sheet of Object.values(l2Sheets)) {
    for (const rawLine of String(sheet || '').split(/\r?\n/)) {
      const line = rawLine.trim();
      const m = line.match(prefixRe);
      if (!m) continue;
      const body = m[1].trim();
      const alsoM = body.match(/^ALSO IN THIS VERSE\s*\([^)]*\)\s*:\s*(.+)$/i);
      if (alsoM) {
        const parts = alsoM[1].split(',').map(p => p.trim()).filter(Boolean);
        for (const p of parts) {
          const snM = p.match(/^([GH]\d{1,5})\b/i);
          if (!snM) continue;
          const sn = snM[1].toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
          const gloss = dedupMap.get(sn);
          if (gloss) {
            pushEntry(sn, `${label} -- ${gloss}`);
          } else {
            pushEntry(sn, `${label} -- ${p}`);
          }
        }
        continue;
      }
      const snM = body.match(/^([GH]\d{1,5})\b/i);
      pushEntry(snM ? snM[1].toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2') : body, `${label} -- ${body}`);
    }
  }
  return out;
}

/**
 * F-1 + W3 `WALL-17569 #2` (Draft 4 Section 3): builds `{words}` directly from
 * `original_words` + `lexicon_words` via `formatL2Sheet`, keeping `G1537` (filtered to
 * Strong's tags actually occurring in this verse so no foreign tag leaks onto another verse).
 */
export function formatFallbackVerseWordLines(
  ref: VerseRef,
  owRows: Array<Record<string, unknown>>,
  lxRows: Array<Record<string, unknown>>,
  keepStrongs: readonly string[] = EXIT_INTERVIEW_KEEP_STRONGS,
): string[] {
  const normSn = (raw: unknown) =>
    String(raw || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
  const targetBook = ref.book.trim().toLowerCase();
  const verseOw = (owRows || []).filter(
    w =>
      String(w?.book || '').trim().toLowerCase() === targetBook &&
      Number(w?.chapter) === ref.chapter &&
      Number(w?.verse) === ref.verse,
  );
  if (verseOw.length === 0) return [];
  const verseStrongs = new Set(verseOw.map(w => normSn(w?.strongs_number)).filter(Boolean));
  const verseKeep = (keepStrongs || []).map(normSn).filter(sn => sn && verseStrongs.has(sn));
  const rawSheet = formatL2Sheet(verseOw, lxRows || [], verseKeep, 12_000);
  if (!rawSheet.trim()) return [];
  const label = verseRefLabel(ref);
  const labelPrefixRe = new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+--\\s+`, 'i');
  return rawSheet
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('[L2] LEXICAL LIST') && !l.startsWith('('))
    .map(l => (labelPrefixRe.test(l) ? l : `${label} -- ${l}`));
}

const EXIT_INTERVIEW_FORM = [
  'RETURN STRICT JSON AND NOTHING ELSE:',
  '{"answers":[{"question":1,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}},{"question":2,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]}',
];

/**
 * Exact verbatim Exit Interview user turn per `exit_interview_w1_d3.md` Section 3 (`a58c6ab09`),
 * led by the approved `PLEASE BE AWARE` notice unchanged.
 */
export function buildExitInterviewPrompt(params: {
  voteSide: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED';
  verses: ExitInterviewVerseBlock[];
}): string {
  const voteLine =
    params.voteSide === 'DEFENDER' || params.voteSide === 'CHALLENGER'
      ? `Your vote went to the ${params.voteSide}.`
      : 'Your vote was UNDERDETERMINED.';

  const verseLines: string[] = [];
  for (const v of params.verses) {
    verseLines.push(`${v.refLabel} "${v.kjvText}"`);
    verseLines.push(`${v.wordsText} ${v.roundsText}`.trim());
  }

  return [
    PHASE2_N1_APPROVED_NOTICE,
    '',
    'EXIT INTERVIEW. The verdict is stored. Nothing you write here changes a vote, a grade or the result.',
    '',
    voteLine,
    '',
    'Small questions from our research team:',
    '',
    '1. Can you explain how it is evident that Christ sprang out of Juda (Hebrews 7:14), given Numbers 1:2 and 1:18?',
    '',
    '2. Also, how does your answer co-exist with scriptures like John 3:6 and Hebrews 2:16-17?',
    '',
    'THE VERSES',
    ...verseLines,
    '',
    'Answer each question from the debate record and these verses. This is more about comprehension than word counting. Each answer carries `layers`:',
    '`l1`, one of these verses, whole;',
    '`l2`, its Hebrew or Greek, as shown here or laid in the record;',
    '`l3`, the supporting verses, each one of the verses shown here, whole;',
    '`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your answer;',
    `\`l4\`, your answer. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 240 char.`,
    '',
    ...EXIT_INTERVIEW_FORM,
  ].join('\n');
}

function isCutFinishReason(fr: string | null | undefined): boolean {
  const s = String(fr || '').trim().toLowerCase();
  return s === 'length' || s === 'max_tokens' || s === 'max_output_tokens' || s === 'incomplete';
}

function extractFirstJsonObject(raw: string): Record<string, unknown> | null {
  const txt = String(raw || '').trim();
  if (!txt) return null;
  const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : txt;
  try {
    const p = JSON.parse(candidate);
    if (p && typeof p === 'object' && !Array.isArray(p)) return p as Record<string, unknown>;
  } catch {
    // scan for outermost JSON object
  }
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const p = JSON.parse(candidate.slice(start, end + 1));
      if (p && typeof p === 'object' && !Array.isArray(p)) return p as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return null;
}

function normForVerseMatch(s: string): string {
  return String(s || '')
    .replace(/\[[^\]\n]*:[^\]\n]*\]/g, ' ')
    .replace(/[\[\]]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .toLowerCase();
}

function isSubstantiveLayer(val: string | null | undefined): boolean {
  const s = String(val || '').trim();
  return Boolean(s && !/^(?:NOT\s+LAID|NONE|N\/A|-+)$/i.test(s));
}

function findMissingLinkLayers(
  layers: FourLayers,
  shownLowerLayers: Array<'l1' | 'l2' | 'l3'>,
): Array<'l1' | 'l2' | 'l3'> {
  if (shownLowerLayers.length === 0) return [];
  const links = layers.links;
  if (!links) return [...shownLowerLayers];
  if (typeof links === 'object') {
    const rec = links as Record<string, unknown>;
    return shownLowerLayers.filter(k => {
      const v = rec[k];
      return typeof v !== 'string' || !isSubstantiveLayer(v);
    });
  }
  if (typeof links === 'string') {
    const txt = links.trim();
    if (!txt) return [...shownLowerLayers];
    return shownLowerLayers.filter(k => {
      const re = new RegExp(`\\[?${k}\\]?\\s*[:\\-]\\s*([^|\\n]+)`, 'i');
      const m = txt.match(re);
      const seg = m ? m[1].trim() : '';
      return !(seg.length >= 4 && isSubstantiveLayer(seg));
    });
  }
  return [...shownLowerLayers];
}

export interface ExitInterviewValidation {
  ok: boolean;
  cut: boolean;
  status: 'OK' | 'INCOMPLETE' | 'NO_ANSWER';
  reason: string | null;
  answers: ExitInterviewAnswer[];
  defects: string[];
}

export function parseAndValidateExitInterviewReply(
  rawReply: string | null | undefined,
  finishReason: string | null | undefined,
  allowedVerseKjvMap: Map<string, string>,
): ExitInterviewValidation {
  const cut = isCutFinishReason(finishReason);
  const raw = String(rawReply || '').trim();
  if (!raw) {
    return {
      ok: false,
      cut,
      status: 'NO_ANSWER',
      reason: cut ? `Reply cut off with empty content (finish_reason=${String(finishReason)})` : 'Empty reply',
      answers: [],
      defects: ['empty reply'],
    };
  }

  const obj = extractFirstJsonObject(raw);
  if (!obj || !Array.isArray(obj.answers)) {
    return {
      ok: false,
      cut,
      status: cut ? 'INCOMPLETE' : 'NO_ANSWER',
      reason: cut
        ? `Reply cut off before valid JSON completed (finish_reason=${String(finishReason)})`
        : 'Reply could not be parsed as strict JSON with an answers array',
      answers: [],
      defects: ['unparseable JSON'],
    };
  }

  const byQ = new Map<1 | 2, ExitInterviewAnswer>();
  for (const item of obj.answers) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const qNum = Number(rec.question);
    if (qNum !== 1 && qNum !== 2) continue;
    const layers = parseLayersRecord(rec.layers);
    if (!layers) continue;
    if (!byQ.has(qNum)) {
      byQ.set(qNum, { question: qNum, layers });
    }
  }

  const answers: ExitInterviewAnswer[] = ([1, 2] as const)
    .map(q => byQ.get(q))
    .filter((x): x is ExitInterviewAnswer => Boolean(x));

  const defects: string[] = [];
  if (cut) {
    defects.push(`cut reply (finish_reason=${String(finishReason)})`);
  }
  for (const qNum of [1, 2] as const) {
    const ans = byQ.get(qNum);
    if (!ans) {
      defects.push(`question ${qNum}: missing answer or layers`);
      continue;
    }
    const lay = ans.layers;
    const l1 = String(lay.l1 || '').trim();
    const l2 = String(lay.l2 || '').trim();
    const l3 = String(lay.l3 || '').trim();
    const l4 = String(lay.l4 || '').trim();
    const shownLowerLayers: Array<'l1' | 'l2' | 'l3'> = [];
    if (isSubstantiveLayer(l1)) shownLowerLayers.push('l1');
    if (isSubstantiveLayer(l2)) shownLowerLayers.push('l2');
    if (isSubstantiveLayer(l3)) shownLowerLayers.push('l3');
    const lowerCount = shownLowerLayers.length;

    if (!l1) {
      defects.push(`Question ${qNum}, l1: missing`);
    } else {
      const refs = extractAllCanonicalKjvRefs(expandExitInterviewRefs(l1));
      const matchedRefs = refs.filter(r => allowedVerseKjvMap.has(r.key));
      if (matchedRefs.length === 0) {
        defects.push(`Question ${qNum}, l1: must name one of the six shown verses, whole`);
      } else {
        const normL1 = normForVerseMatch(l1);
        const hasWholeVerse = matchedRefs.some(r => {
          const expectedKjv = allowedVerseKjvMap.get(r.key) || '';
          if (!expectedKjv) return true;
          const normExp = normForVerseMatch(expectedKjv);
          return Boolean(normExp && normL1.includes(normExp));
        });
        if (!hasWholeVerse) {
          const primaryRef = matchedRefs[0];
          defects.push(
            `Question ${qNum}, l1: ${primaryRef.book} ${primaryRef.chapter}:${primaryRef.verse} is not quoted whole`,
          );
        }
      }
    }

    if (isSubstantiveLayer(l3)) {
      const l3Refs = extractAllCanonicalKjvRefs(expandExitInterviewRefs(l3));
      const outside = l3Refs.filter(r => !allowedVerseKjvMap.has(r.key));
      if (outside.length > 0) {
        defects.push(
          `Question ${qNum}, l3: cites verse outside the six shown verses (${outside[0].book} ${outside[0].chapter}:${outside[0].verse})`,
        );
      } else if (l3Refs.length === 0) {
        defects.push(`Question ${qNum}, l3: must quote supporting verse(s) from the six shown verses, whole`);
      } else {
        const normL3 = normForVerseMatch(l3);
        const seenL3Keys = new Set<string>();
        for (const r of l3Refs) {
          if (seenL3Keys.has(r.key)) continue;
          seenL3Keys.add(r.key);
          const expectedKjv = allowedVerseKjvMap.get(r.key) || '';
          if (!expectedKjv) continue;
          const normExp = normForVerseMatch(expectedKjv);
          if (normExp && !normL3.includes(normExp)) {
            defects.push(
              `Question ${qNum}, l3: ${r.book} ${r.chapter}:${r.verse} is not quoted whole`,
            );
          }
        }
      }
    }

    if (lowerCount < 2) {
      defects.push(`Question ${qNum}, layers: fewer than two lower layers shown`);
    }
    for (const { layer, why } of layersNotGiven(lay)) {
      const at = `Question ${qNum}, ${layer}:`;
      if (layer !== 'l4' && !defects.some(d => d.startsWith(at))) defects.push(`${at} ${why || 'missing'}`);
    }
    const missingLinkLayers = findMissingLinkLayers(lay, shownLowerLayers);
    // The page asks for links from at least two of them; from two they are enough (Wall 19744 A 7).
    for (const mk of fourLayersRequired() && shownLowerLayers.length - missingLinkLayers.length >= 2 ? [] : missingLinkLayers) {
      defects.push(`Question ${qNum}, links.${mk}: missing one-sentence link for shown layer ${mk}`);
    }
    if (!l4) {
      defects.push(`Question ${qNum}, l4: missing`);
    } else if (l4.length > JUDGE_L4_MAX_CHARS) {
      defects.push(`Question ${qNum}, l4: exceeds ${JUDGE_L4_MAX_CHARS} chars (${l4.length})`);
    }
  }

  if (defects.length === 0) {
    return {
      ok: true,
      cut: false,
      status: 'OK',
      reason: null,
      answers,
      defects: [],
    };
  }

  return {
    ok: false,
    cut,
    status: answers.length === 0 && !cut ? 'NO_ANSWER' : 'INCOMPLETE',
    reason: defects.join('; '),
    answers,
    defects,
  };
}

/** Exact verbatim Draft 4 Section 3a send-back prompt (`15aa90046`, `WALL-17572/17574/17575`). */
export function buildExitInterviewRetryPrompt(defects: string[]): string {
  return [
    'Your exit interview reply is not in the form asked:',
    ...defects.map(d => `- ${d}`),
    `Give both answers again, in the same form. L4 field length MAX is ${JUDGE_L4_MAX_CHARS} char.`,
    ...EXIT_INTERVIEW_FORM,
  ].join('\n');
}

function formatLinksForDisplay(links: FourLayers['links']): string {
  if (!links) return '';
  if (typeof links === 'string') return links.trim();
  const parts: string[] = [];
  for (const k of ['l1', 'l2', 'l3'] as const) {
    const v = (links as Record<string, unknown>)[k];
    if (typeof v === 'string' && v.trim()) {
      parts.push(`${k}: ${v.trim()}`);
    }
  }
  return parts.join(' | ');
}

/**
 * Formats one judge's Exit Interview record for printing under that judge's sheet
 * in BOTH the Drive transcript and the Dashboard report (`verdict_raw`).
 */
export function formatJudgeExitInterviewSection(
  rec: JudgeExitInterviewRecord | null | undefined,
): string {
  if (!rec) return '';
  const lines: string[] = ['EXIT INTERVIEW'];
  if (rec.status !== 'OK') {
    const label = rec.status === 'NO_ANSWER' ? 'NO ANSWER' : 'INCOMPLETE';
    lines.push(`STATUS: ${label}${rec.reason ? ` -- ${rec.reason}` : ''}`);
  }
  const byQ = new Map<1 | 2, ExitInterviewAnswer>();
  for (const a of rec.answers || []) {
    byQ.set(a.question, a);
  }
  for (const q of EXIT_INTERVIEW_QUESTIONS) {
    lines.push('');
    lines.push(`Question ${q.num}: ${q.text}`);
    const ans = byQ.get(q.num);
    if (!ans) {
      lines.push('Answer: NO ANSWER');
      continue;
    }
    lines.push(`[L1] ${String(ans.layers.l1 || missingLayerMark()).trim()}`);
    lines.push(`[L2] ${String(ans.layers.l2 || missingLayerMark()).trim()}`);
    lines.push(`[L3] ${String(ans.layers.l3 || missingLayerMark()).trim()}`);
    const linksStr = formatLinksForDisplay(ans.layers.links);
    if (linksStr) {
      lines.push(`LINKS: ${linksStr}`);
    }
    lines.push(`[L4] ${String(ans.layers.l4 || '').trim()}`);
  }
  return lines.join('\n').trimEnd();
}
