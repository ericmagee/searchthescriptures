/**
 * Deterministic Panel Cure Audit Engine (`NEW-TS1-1`, Rev 50 v0.10.0 Parity).
 *
 * Implements the full LIVE + TRIAL `K-*` cure audit chain over judge outputs using
 * existing `core/cure.ts` (`ENF_STATUS`, `enfLive`, `drvStripQ`, `b7Scan`, `classifyKsuRule`,
 * `scanForcedR3WhenR4Answers`, `krulText`), `core/rl.ts` (`__RL`), `core/gate.ts`
 * (`gateForcedCheck`), and `core/round_audit.ts` (`auditL2VerseBinding`,
 * `extractUnquotedLayerFooting`).
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 * Rulings 382/383: strictly neutral over transcript and judgment text only; zero corpus text.
 */

import { undecidedPressesFinalEnabled } from './undecided_presses.ts';
import {
  ANSWER_CHECK_CATCHALL_RE,
  b7Scan,
  canonicalizeAnswerCheckRef,
  checkKTally,
  classifyKsuRule,
  computeEffectivePremiseDenominator,
  countVoidPremisesForSide,
  drvStripQ,
  enfLive,
  enfStatus,
  extractCountedUnexhibitedPremiseNums,
  extractLineL4Spans,
  hasKeystoneOwnUnfootedEntry,
  hasKsuCompanionInRound,
  isPureTallyLine,
  k7cc2024,
  krulText,
  L4_MAX_CHARS,
  L4_MAX_CHARS_RULE,
  JUDGE_L4_MAX_CHARS,
  JUDGE_L4_MAX_CHARS_RULE,
  L3_MAX_VERSES_RULE,
  L4_LAYER_DEFINITION_RULE,
  mergeRevisedTallyForCureCheck,
  scanAnswerCheckContradictions,
  scanForcedR3WhenR4Answers,
  stripL4TrailingMetaForLength,
  type AnswerCheckContradictionHit,
  type CureRuleItemLike,
  type DebateRoundsMap,
  type KsuSentenceUnit,
} from './cure.ts';
export {
  ANSWER_CHECK_CATCHALL_RE,
  canonicalizeAnswerCheckRef,
  computeEffectivePremiseDenominator,
  countVoidPremisesForSide,
  extractLineL4Spans,
  L4_MAX_CHARS,
  L4_MAX_CHARS_RULE,
  JUDGE_L4_MAX_CHARS,
  JUDGE_L4_MAX_CHARS_RULE,
  L3_MAX_VERSES_RULE,
  L4_LAYER_DEFINITION_RULE,
  scanAnswerCheckContradictions,
  stripL4TrailingMetaForLength,
  type AnswerCheckContradictionHit,
} from './cure.ts';
import { isInlineProseL4Mention, parseFourLayerWhy, type FourLayerWhy } from './enforcer_parse.ts';
import { gateForcedCheck } from './gate.ts';
import { __RL } from './rl.ts';
import { auditL2VerseBinding, extractUnquotedLayerFooting } from './round_audit.ts';
import {
  collapseDuplicateGroundMarkers,
  parseSendBackReply,
  sbApply,
  sweepDuplicateGroundMarkersInText,
  type SendBackItemSpec,
} from './sendback.ts';

export interface PressedWitnessMeta {
  side: 'DEFENDER' | 'CHALLENGER';
  premise: number;
  ref: string;
  status: 'PROVEN' | 'PROVEN BY REFERENCE' | 'UNPROVEN';
  refRound?: string;
  means?: string;
}

export interface CloseConConfirmedMeta {
  side?: string;
  link?: string;
  earlier_q?: string;
  closing_q?: string;
  raw_line?: string;
}

export interface DeterministicCureAuditOptions {
  rounds?: DebateRoundsMap | null;
  kjvMap?: Map<string, string> | Record<string, string> | null;
  closeEnforcerConfirmed?: CloseConConfirmedMeta[] | null;
  pressedWitnesses?: PressedWitnessMeta[] | null;
  sentenceUnits?: KsuSentenceUnit[] | null;
  askedCitationCheck?: boolean;
  /** Explicit legacy opt-in ONLY for pre-v0.22.0 stored historical replay rows lacking ROUND TALLY (G4). */
  allowMissingRoundTally?: boolean;
}

export interface DeterministicCureAuditResult {
  items: CureRuleItemLike[];
  marks: string[];
  live_count: number;
  trial_count: number;
  b7_hits: number;
  l2_unbound: number;
}

export interface StandingCountMismatch {
  side: 'DEFENDER' | 'CHALLENGER';
  standing_line: string;
  standing: string;
  conceded_line: string;
  conceded_count: number;
  L: number | null;
  L_eff?: number | null;
  void_count?: number;
  c: number | null;
  expected_standing: 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED';
  standing_illegal: boolean;
  c_mismatch: boolean;
  why: string;
}

/**
 * Wave AN (`BUG-R34-8`, Ruling 412 / `WALL-15718`):
 * deterministic reconciliation mismatch between `OUT-OF-ROUND CONCESSIONS` closing lines tagged
 * `COUNTED` and the side's stated `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` integer.
 */
export interface OorCountedMismatch {
  side: 'DEFENDER' | 'CHALLENGER';
  counted_lines: string[];
  counted_line_count: number;
  distinct_named_links: string[];
  conceded_count: number;
  conceded_line: string;
  why: string;
}

const BOOK_PAT =
  '(?:[1-3]\\s+)?(?:Song of Solomon|Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)';

const QUOTED_VERSE_RE = new RegExp(
  `\\b(${BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*\\d{1,3})?[^"\\u201c\\n]{0,40}?(?:["\\u201c]([^"\\u201d\\n]{6,320})["\\u201d]|(?<![A-Za-z])['\\u2018](?!s\\b|S\\b|\\s)((?:[^'\\u2018\\u2019\\n]|['\\u2019](?=[A-Za-z])){6,320}?)['\\u2019](?![A-Za-z]))`,
  'g',
);

/**
 * NEW-TS2-4: Strict KJV quote-audit matcher requiring a tight quote-intro gap
 * (`(?:\s*\(KJV\))?(?:\s*[:,])?\s+`) with ZERO intervening `--`, `)`, `;`, `|`, `.`,
 * `MEANS:`, `ANSWER:`, `AT ISSUE:`, or prose words. Eliminates all 310 Run TS2
 * false-positive `K-KJV` rows while catching genuine misquotes.
 */
const KJV_AUDIT_QUOTED_VERSE_RE = new RegExp(
  `\\b(${BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?(?:\\s*\\(KJV\\))?(?:\\s*[:,])?\\s+(["\\u201c])([^"\\u201d\\n]{6,320})["\\u201d]`,
  'g',
);

const REVERSE_QUOTED_VERSE_RE = new RegExp(
  `(?:["\\u201c]([^"\\u201d\\n]{8,320})["\\u201d]|(?<![A-Za-z])['\\u2018](?!s\\b|S\\b|\\s)(?:[^'\\u2018\\u2019\\n]|['\\u2019](?=[A-Za-z])){8,320}?['\\u2019](?![A-Za-z]))\\s*(?:\\(\\s*|[-\\u2013\\u2014]+\\s*)(${BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})`,
  'g',
);

export interface AnswerCheckLedgerCompletenessResult {
  ok: boolean;
  ledger_entries: number;
  ledger_unique_refs: number;
  written_ac_lines: number;
  catchall_lines: string[];
  missing_refs: string[];
}

/**
 * Wave BG (`BUG-TS55-2`): Deterministic `ANSWER CHECK:` completeness audit against
 * `PRESSED-WITNESS LEDGER`. Catches both catch-all placeholder lines (e.g.
 * `"ANSWER CHECK: All other ledger witnesses -- ... -- MEETS"`) and missing individual
 * ledger verses with zero false positives when every ledger verse has its own line.
 */
export function checkAnswerCheckLedgerCompleteness(
  lines: string[],
  pressedWitnesses: PressedWitnessMeta[],
): AnswerCheckLedgerCompletenessResult {
  const ledgerUniqueMap = new Map<string, string>();
  for (const pw of pressedWitnesses || []) {
    const keys = canonicalizeAnswerCheckRef(pw.ref);
    if (keys.length > 0 && !ledgerUniqueMap.has(keys[0])) {
      ledgerUniqueMap.set(keys[0], pw.ref.trim());
    }
  }
  const acLines: string[] = [];
  const catchallLines: string[] = [];
  const coveredKeys = new Set<string>();
  for (const rawLine of lines || []) {
    const clean = String(rawLine || '').replace(/[*_`]+/g, '').trim();
    const acM = clean.match(/^ANSWER\s+CHECK\s*:\s*(.+)$/i);
    if (!acM) continue;
    acLines.push(clean);
    const body = acM[1].trim();
    const subj = body.split(/\s*(?:--|\u2014|\u2013)\s*/)[0].trim();
    if (ANSWER_CHECK_CATCHALL_RE.test(subj) || ANSWER_CHECK_CATCHALL_RE.test(body)) {
      catchallLines.push(clean);
      continue;
    }
    for (const k of canonicalizeAnswerCheckRef(subj)) {
      coveredKeys.add(k);
    }
  }
  const missingRefs: string[] = [];
  for (const [k, label] of ledgerUniqueMap.entries()) {
    if (!coveredKeys.has(k)) {
      missingRefs.push(label);
    }
  }
  const hasFullJudgmentStructure = (lines || []).some(l =>
    /^\s*[*_`#]*(?:ROUND\s+TALLY|LINK\s+TALLY|CONCEDED\s+LINKS|RESULT\s*:)/i.test(String(l || '')),
  );
  const missingCountsAsDefect =
    missingRefs.length > 0 && (acLines.length > 0 || catchallLines.length > 0 || hasFullJudgmentStructure);
  const ok = catchallLines.length === 0 && !missingCountsAsDefect;
  return {
    ok,
    ledger_entries: (pressedWitnesses || []).length,
    ledger_unique_refs: ledgerUniqueMap.size,
    written_ac_lines: acLines.length,
    catchall_lines: catchallLines,
    missing_refs: missingRefs,
  };
}

const L2_WORD_RE =
  /\[L2\]\s*[^\n|;]{2,}|\b[GH]0*\d{2,5}\b|\b(?:Hebrew|Greek)\s+[a-z\u00e0-\u024f'-]{3,}\s*\([^)\n]{2,60}\)/i;

const DRV_UNANS_WORDS_RE =
  /\b(?:unanswered|not\s+answered|never\s+answered|left\s+unanswered|no\s+answer|failed\s+to\s+answer|did\s+not\s+answer|without\s+answer(?:ing)?)\b/i;

const DRV_CONCEDED_WORDS_RE =
  /\b(?:own\s+concession|conceded\s+(?:the\s+)?link|withdrew|withdrawn|surrendered)\b/i;

const RETIRED_STATING_VERSE_RE =
  /\b(?:no\s+(?:single\s+)?verse\s+(?:states|explicitly\s+states|says|teaches)|the\s+text\s+nowhere\s+(?:narrates|states|says)|no\s+witness(?:'s|\u2019s)?\s+own\s+words\s+state|scripture\s+never\s+states|does\s+not\s+explicitly\s+state)\b/i;

const COMMITMENT_TAG_RE = /\(\s*Commitment\s+\d+\s*(?:(?:,|and|&)\s*\d+\s*)*\)|\(\s*Commitments?\s+\d+/i;

/**
 * Wave X (`WALL-15406 B1`, hardened in v2 `DEF-WX1-1`): strips debater/scripture quotations via
 * `drvStripQ` while preserving the judge's own `DECIDES` / `DECIDES [L4]` clause text when the
 * ENTIRE `DECIDES` payload is framed by ONE matching outer quote pair (e.g. Run 20 `chatgpt 1428`
 * Pass 0 cure `80860`: `DECIDES [L4]: "The answer leaves that press unanswered..."`).
 *
 * Unwraps ONLY a single outer quote pair (`"[^"\n]+"` or `\u201c[^\u201c\u201d\n]+\u201d`) ending
 * right before a trailing field delimiter (`-- <LABEL>:`, `-- Commitment N`, `(Commitment N`, or
 * end-of-line), so two separate quoted spans separated by unquoted prose (`"He quotes Matthew 1:18"
 * and cites "the press is unanswered"`) NEVER unwrap or invert straight-quote parity, and all
 * scripture quotes, `PRESSED:` quotes, `MEETS:` quotes, and nested inner quotes stay stripped.
 */
export function stripQuotesKeepingDecides(line: string): string {
  const s = String(line || '').replace(/\\+"/g, '"');
  const DECIDES_END_LOOKAHEAD =
    '(?=\\.?\\s*(?:--\\s*[A-Za-z][A-Za-z0-9 /_-]{0,32}\\s*:|--\\s*Commitments?\\s+\\d+\\b|\\(\\s*Commitments?\\s+\\d+|$))';
  const unwrapped = s
    .replace(
      new RegExp(`(\\bDECIDES(?:\\s*\\[L[1-4]\\])?\\s*:\\s*)"([^"\\n]+)"${DECIDES_END_LOOKAHEAD}`, 'gi'),
      '$1$2',
    )
    .replace(
      new RegExp(
        `(\\bDECIDES(?:\\s*\\[L[1-4]\\])?\\s*:\\s*)\u201c([^\u201c\u201d\\n]+)\u201d${DECIDES_END_LOOKAHEAD}`,
        'gi',
      ),
      '$1$2',
    );
  return drvStripQ(unwrapped);
}

function foldKjv(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/\[[^\]]*:[^\]]*\]/g, ' ')
    .replace(/[\[\]]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normRef(book: string, ch: string | number, v: string | number): string {
  const b = book.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ');
  return `${b} ${Number(ch)}:${Number(v)}`;
}

function lookupKjv(
  kjvMap: Map<string, string> | Record<string, string> | null | undefined,
  ref: string,
): string | null {
  if (!kjvMap) return null;
  const k = ref.toLowerCase();
  if (kjvMap instanceof Map) {
    return kjvMap.get(k) || kjvMap.get(ref) || null;
  }
  return kjvMap[k] || kjvMap[ref] || null;
}

/**
 * Counts distinct exhibited footing layer kinds (`[L1]`, `[L2]`, `[L3]`) on a line/block
 * under FOOTING LAYERS (`md_notes_rulings 400` / `judge_fix8`):
 * - First quoted KJV verse with book ch:v counts as `[L1]` (tagged or untagged).
 * - Any second distinct quoted KJV verse with book ch:v counts as `[L3]` (tagged or untagged).
 * - Any named Hebrew/Greek word with Strong's number or gloss counts as `[L2]`.
 */
export function countFootingLayerKinds(text: string): Array<'[L1]' | '[L2]' | '[L3]'> {
  const s = String(text || '');
  const quotedRefs = new Set<string>();

  QUOTED_VERSE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = QUOTED_VERSE_RE.exec(s)) !== null) {
    quotedRefs.add(normRef(m[1], m[2], m[3]).toLowerCase());
  }
  REVERSE_QUOTED_VERSE_RE.lastIndex = 0;
  while ((m = REVERSE_QUOTED_VERSE_RE.exec(s)) !== null) {
    quotedRefs.add(normRef(m[2], m[3], m[4]).toLowerCase());
  }

  const kinds: Array<'[L1]' | '[L2]' | '[L3]'> = [];
  if (quotedRefs.size >= 1) kinds.push('[L1]');
  if (L2_WORD_RE.test(s)) kinds.push('[L2]');
  if (quotedRefs.size >= 2) kinds.push('[L3]');
  return kinds;
}

/**
 * Computes legal standing from `(concededCount, L, voidCount)` under the Wave AL (`W-AL-2`)
 * Two-Strike Collapse Rule (Operator Option #2, symmetric both sides) and Wave B
 * (`L_eff = L_raw - void_count`):
 * - `c <= 0` -> `SELF-SUPPORTED`
 * - `c >= 2 || (L_eff > 0 && c >= L_eff)` -> `COLLAPSED`
 * - `c === 1` (with `L_eff === null || L_eff >= 2`) -> `PROP-DEPENDENT`
 */
export function expectedStandingForCount(
  concededCount: number,
  L: number | null,
  voidCount = 0,
): 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED' {
  if (concededCount <= 0) return 'SELF-SUPPORTED';
  const effL = L !== null ? Math.max(0, L - Math.max(0, voidCount)) : null;
  if (concededCount >= 2 || (effL !== null && effL > 0 && concededCount >= effL)) {
    return 'COLLAPSED';
  }
  return 'PROP-DEPENDENT';
}

/**
 * Checks whether `DEFENSE STANDING` / `CHALLENGE STANDING` agrees with
 * `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` (`K-G7` / `E-SCK`, ASK 517 + Wave B `L = L_raw - void_count`).
 * Catches both illegal standing (e.g. `SELF-SUPPORTED` with `CONCEDED LINKS: 5`,
 * as in Run 1 `sol 1354`) and stale `c=` count drift (`L=6 c=1` with `CHALLENGER CONCEDED LINKS: 3`,
 * as in Run 1 `qwen4max 1353`).
 */
export function checkStandingCountSync(rawText: string): StandingCountMismatch[] {
  const { T } = krulText(rawText);
  const text = __RL.judgeText(T).text;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const out: StandingCountMismatch[] = [];

  const specs: Array<{
    side: 'DEFENDER' | 'CHALLENGER';
    standRe: RegExp;
    concRe: RegExp;
  }> = [
    {
      side: 'DEFENDER',
      standRe: /^DEFENSE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i,
      concRe: /^CONCEDED\s+LINKS\s*:\s*(\d+)\b/i,
    },
    {
      side: 'CHALLENGER',
      standRe: /^CHALLENGE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i,
      concRe: /^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*(\d+)\b/i,
    },
  ];

  for (const sp of specs) {
    const sLine = lines.find(l => sp.standRe.test(l.replace(/[*_`]+/g, '')));
    const cLine = lines.find(l => sp.concRe.test(l.replace(/[*_`]+/g, '')));
    if (!sLine || !cLine) continue;

    const sClean = sLine.replace(/[*_`]+/g, '');
    const cClean = cLine.replace(/[*_`]+/g, '');
    const sm = sClean.match(sp.standRe);
    const cm = cClean.match(sp.concRe);
    if (!sm || !cm) continue;

    const standing = sm[1].toUpperCase();
    const concededCount = Number(cm[1]);
    const Lm = sClean.match(/\bL\s*=\s*(\d+)/i);
    const cmVal = sClean.match(/\bc\s*=\s*(\d+)/i);
    const L = Lm ? Number(Lm[1]) : null;
    const c = cmVal ? Number(cmVal[1]) : null;
    const { voidCount, maxPremise } = countVoidPremisesForSide(lines, sp.side);
    const effL = computeEffectivePremiseDenominator(L, voidCount, maxPremise);
    const expected = expectedStandingForCount(concededCount, effL);

    if (standing === 'KEYSTONE NULL' && concededCount < 2) continue; // It is not counted: the number beside it may be 0 or 1.
    const isZeroStanding = standing === 'SELF-SUPPORTED' || standing === 'UNBROKEN' || standing === 'UNPROVEN';
    const standingIllegal =
      (concededCount === 0 && !isZeroStanding) ||
      (concededCount >= 1 && isZeroStanding);
    const cMismatch = c !== null && c !== concededCount;
    const twoStrikeMissed = expected === 'COLLAPSED' && standing !== 'COLLAPSED' && !(concededCount === 1 && standing === 'KEYSTONE BROKEN');
    const singleStrikeCollapsed = expected === 'PROP-DEPENDENT' && standing === 'COLLAPSED';

    if (standingIllegal || cMismatch || twoStrikeMissed || singleStrikeCollapsed) {
      const reasons: string[] = [];
      if (standingIllegal) {
        reasons.push(
          `${sp.side} STANDING is ${standing} while ${sp.side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} is ${concededCount} (ASK 517: SELF-SUPPORTED requires c=0; c>=1 requires PROP-DEPENDENT or COLLAPSED)`,
        );
      }
      if (cMismatch) {
        reasons.push(
          `${sp.side} STANDING reports c=${c} while ${sp.side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} is ${concededCount}`,
        );
      }
      if (twoStrikeMissed && !standingIllegal) {
        reasons.push(
          `${sp.side} STANDING is ${standing} while ${concededCount}${effL !== null ? `/${effL}` : ''}${voidCount > 0 ? ` (L_raw=${L}, void=${voidCount})` : ''} premises are conceded/unexhibited (two-strike collapse: c >= 2 or c >= L requires ${expected})`,
        );
      }
      if (singleStrikeCollapsed && !standingIllegal) {
        reasons.push(
          `${sp.side} STANDING is COLLAPSED while only ${concededCount}${effL !== null ? `/${effL}` : ''}${voidCount > 0 ? ` (L_raw=${L}, void=${voidCount})` : ''} premise is conceded/unexhibited (single strike with L >= 2 requires ${expected})`,
        );
      }
      out.push({
        side: sp.side,
        standing_line: sLine,
        standing,
        conceded_line: cLine,
        conceded_count: concededCount,
        L,
        L_eff: effL,
        void_count: voidCount,
        c,
        expected_standing: expected,
        standing_illegal: standingIllegal || twoStrikeMissed || singleStrikeCollapsed,
        c_mismatch: cMismatch,
        why: reasons.join('; '),
      });
    }
  }
  return out;
}

/**
 * Wave AN (`BUG-R34-8`, Ruling 412 / `WALL-15718`):
 * verifies that whenever a judge tags one or more Closing Statement (`[CR4]`/`[DR4]`) lines
 * under `OUT-OF-ROUND CONCESSIONS` as `COUNTED`, that side's `CONCEDED LINKS` (for DEFENDER)
 * or `CHALLENGER CONCEDED LINKS` (for CHALLENGER) cannot be `0` and cannot be lower than the
 * number of distinct declared links/premises explicitly named across those `COUNTED` lines.
 * Ignores negated phrases (`not counted`, `not independently counted`, `uncounted`) and
 * `TOUCHES NO LINK` lines, and strips quoted debater text before checking for `COUNTED`.
 */
export function checkOorCountedReconciliation(judgeText: string): OorCountedMismatch[] {
  const { T, J } = krulText(judgeText);
  const lines = T.split('\n').map(l => l.trim()).filter(Boolean);
  const oorIdx = lines.findIndex(l => /^OUT-OF-ROUND\s+CONCESSIONS\s*:?$/i.test(l.replace(/[*_`]+/g, '')));
  if (oorIdx < 0) return [];

  const dConcLine = lines.find(l => /^CONCEDED\s+LINKS\s*:/i.test(l.replace(/[*_`]+/g, ''))) || '';
  const cConcLine = lines.find(l => /^CHALLENGER\s+CONCEDED\s+LINKS\s*:/i.test(l.replace(/[*_`]+/g, ''))) || '';
  const parseCount = (line: string, jsonField: 'conceded_links' | 'challenger_conceded_links'): number | null => {
    const m = line.replace(/[*_`]+/g, '').match(/:\s*(\d+)\b/);
    if (m) return Number(m[1]);
    if (J && typeof J[jsonField] === 'number' && Number.isFinite(J[jsonField] as number)) {
      return Number(J[jsonField]);
    }
    return null;
  };
  const counts: Record<'DEFENDER' | 'CHALLENGER', { count: number | null; line: string }> = {
    DEFENDER: { count: parseCount(dConcLine, 'conceded_links'), line: dConcLine || 'CONCEDED LINKS: 0' },
    CHALLENGER: {
      count: parseCount(cConcLine, 'challenger_conceded_links'),
      line: cConcLine || 'CHALLENGER CONCEDED LINKS: 0',
    },
  };

  const bySide: Record<'DEFENDER' | 'CHALLENGER', { lines: string[]; distinctLinks: Set<string> }> = {
    DEFENDER: { lines: [], distinctLinks: new Set() },
    CHALLENGER: { lines: [], distinctLinks: new Set() },
  };

  for (let i = oorIdx + 1; i < lines.length; i++) {
    const clean = lines[i].replace(/[*_`]+/g, '').trim();
    if (/^(?:DEFENDER|CHALLENGER)\s+CHAIN\s+MARK\b|^NONE\b|^\[AUDIT/i.test(clean)) break;
    const om = clean.match(/^(DEFENDER|CHALLENGER)\s*\|\s*\[?\s*(CR4|DR4)\s*\]?\s*\|\s*(.*)$/i);
    if (!om) continue;
    const side = om[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
    const body = om[3];
    const unquoted = drvStripQ(body)
      .replace(/\b(?:not|never|no)\s+(?:[A-Za-z-]+\s+){0,2}counted\b/gi, '')
      .replace(/\buncounted\b/gi, '');
    if (/\bTOUCHES\s+NO\s+LINK\b/i.test(unquoted)) continue;
    if (!/\bCOUNTED\b/i.test(unquoted)) continue;
    bySide[side].lines.push(lines[i]);
    const sidePfx = side === 'DEFENDER' ? 'D' : 'C';
    for (const lm of unquoted.matchAll(/\b(?:(D|C)(\d+)|LINK\s+(\d+)|Premise\s+(\d+))\b/gi)) {
      if (lm[1] && lm[2]) {
        if (lm[1].toUpperCase() === sidePfx) bySide[side].distinctLinks.add(`${sidePfx}${lm[2]}`);
      } else if (lm[3]) {
        bySide[side].distinctLinks.add(`${sidePfx}${lm[3]}`);
      } else if (lm[4]) {
        bySide[side].distinctLinks.add(`P${lm[4]}`);
      }
    }
  }

  const out: OorCountedMismatch[] = [];
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const bucket = bySide[side];
    const stated = counts[side].count;
    if (bucket.lines.length === 0 || stated === null) continue;
    const distinctArr = [...bucket.distinctLinks];
    const fieldName = side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS';
    const zeroContradiction = stated === 0;
    const distinctUndercount = distinctArr.length > 0 && stated < distinctArr.length;
    if (zeroContradiction || distinctUndercount) {
      out.push({
        side,
        counted_lines: bucket.lines,
        counted_line_count: bucket.lines.length,
        distinct_named_links: distinctArr,
        conceded_count: stated,
        conceded_line: counts[side].line,
        why: zeroContradiction
          ? `OUT-OF-ROUND CONCESSIONS marks ${bucket.lines.length} ${side} closing line(s) COUNTED while ${fieldName} is 0 (Ruling 412)`
          : `OUT-OF-ROUND CONCESSIONS marks ${distinctArr.length} distinct ${side} link(s)/premise(s) (${distinctArr.join(', ')}) COUNTED while ${fieldName} is ${stated} (Ruling 412)`,
      });
    }
  }
  return out;
}

function makeItem(
  rule: string,
  fields: Omit<CureRuleItemLike, 'rule' | 'live' | 'status'> & { status?: string },
): CureRuleItemLike {
  const statusClass = enfStatus(rule);
  return {
    rule,
    live: statusClass === 'LIVE',
    status: fields.status || 'UNCURED',
    ...fields,
  };
}

function extractForcedPairs(lines: string[]): Set<string> {
  const pairs = new Set<string>();
  for (const raw of lines) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const m = clean.match(/^FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (m) pairs.add(`${m[1].toUpperCase()} VS ${m[2].toUpperCase()}`);
  }
  return pairs;
}

/**
 * Wave T v3 (`BUG-TS17-5` / Claude `WALL-15323 B2(a)`) + Wave U (`W4 N1` / `WALL-15337`/`15340`):
 * extracts `premiseNum -> linkNum` mappings from an `UNSUPPORTED-[L4] PREMISES` section (e.g.
 * `DR2` for Defender premises, `CR3` with `CR2` fallback for Challenger premises), anchoring on
 * the heading line rather than incidental prose mentions. Parses both `n. LINK <k>` / `(LINK <k>)`
 * and `n. C<k>` / `n. C<k> / Point m` / `n. **C<k>**` (and symmetrically `n. D<k>`), respecting
 * `expectedPrefix` when provided so opposite-side link tokens (e.g. `D1` inside a Challenger
 * premise quote) never pollute the map. Returns empty Map / leaves unmapped premises absent
 * (fail-safe `null`, never synthesizing `Premise n === Link n`).
 */
export function parsePremiseToLinkMap(
  roundText: string | undefined,
  expectedPrefix?: 'D' | 'C' | null,
): Map<number, number> {
  const map = new Map<number, number>();
  const txt = String(roundText || '');
  if (!txt) return map;
  let startIdx = -1;
  let usedHeadingAnchor = false;
  const headingMatch = txt.match(
    /^\s*(?:#{1,6}\s*)?(?:\*\*)?\s*(?:(?:CHALLENGER(?:'S|\u2019S)?|DEFENDER(?:'S|\u2019S)?)\s+)?UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES\b/im,
  );
  if (headingMatch && typeof headingMatch.index === 'number') {
    startIdx = headingMatch.index;
    usedHeadingAnchor = true;
  } else {
    for (const m of txt.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi)) {
      if (typeof m.index === 'number') {
        startIdx = m.index;
        usedHeadingAnchor = true;
      }
    }
  }
  if (startIdx < 0) {
    const altHeading = txt.match(
      /^\s*(?:#{1,6}\s*)?(?:\*\*)?\s*(?:CHARGE\s+THE\s+ASSUMPTION|PREMISES\s+OF\s+THE\s+(?:CHALLENGER|DEFENDER)[^\n]*LACK\s+FOOTING)\b/im,
    );
    if (altHeading && typeof altHeading.index === 'number') {
      startIdx = altHeading.index;
      usedHeadingAnchor = true;
    }
  }
  if (startIdx < 0 && !expectedPrefix) return map;
  const section = startIdx >= 0 ? txt.slice(startIdx) : txt;
  const pfxClass = expectedPrefix === 'C' ? 'C' : expectedPrefix === 'D' ? 'D' : '[DC]';
  const sideAnchoredRe = new RegExp(
    `^(?:#{1,6}\\s*)?(\\d{1,2})[.)]\\s*(?:Point\\s+\\d+\\s*\\/\\s*)?${pfxClass}(\\d+)\\b(?:\\s*(?:\\/|:|--|-|\\(|$|\\s))`,
  );
  const sideParenRe = new RegExp(
    `^(?:#{1,6}\\s*)?(\\d{1,2})[.)]\\s*[^\\n]{0,120}\\(\\s*${pfxClass}(\\d+)(?:\\s*\\/\\s*Point\\s+\\d+)?\\s*\\)`,
  );
  let pastHeading = !usedHeadingAnchor;
  for (const rawLine of section.split(/\r?\n/)) {
    const clean = rawLine.replace(/[*_`]+/g, '').trim();
    if (/^PREMISE\s+COUNT\s*:/i.test(clean)) break;
    if (
      pastHeading &&
      /^(?:#{1,6}\s*)?(?:DECLARED\s+CHAIN|GAPS\s+LEFT\s+OPEN|ANSWERS\s+TO\s+THE\s+PRESSES)\b/i.test(clean)
    ) {
      break;
    }
    if (!pastHeading) {
      pastHeading = true;
      continue;
    }
    if (!usedHeadingAnchor) {
      // Unheaded fallback (e.g. CR2 `n. C<k> / Point m` list): require strict anchored side-prefixed
      // `n. C<k>` / `n. D<k>` with delimiter (`/`, `:`, `--`, `-`, `(`) so ordinary prose never matches.
      const strictUnheadedRe = new RegExp(
        `^(?:#{1,6}\\s*)?(\\d{1,2})[.)]\\s*(?:Point\\s+\\d+\\s*\\/\\s*)?${pfxClass}(\\d+)\\b\\s*(?:\\/|:|--|-|\\()`,
      );
      const mu = clean.match(strictUnheadedRe);
      if (mu) {
        map.set(Number(mu[1]), Number(mu[2]));
      }
      continue;
    }
    const m =
      clean.match(/^(?:#{1,6}\s*)?(\d{1,2})[.)]\s*LINK\s+(\d+)\b/i) ||
      clean.match(sideAnchoredRe) ||
      clean.match(/^(?:#{1,6}\s*)?(\d{1,2})[.)]\s*[^\n]{0,120}\(\s*LINK\s+(\d+)\s*\)/i) ||
      (expectedPrefix ? clean.match(sideParenRe) : null);
    if (m) {
      map.set(Number(m[1]), Number(m[2]));
    }
  }
  return map;
}

function parseLinkCountFromDr2(dr2: string | undefined): Map<number, number> {
  return parsePremiseToLinkMap(dr2, 'D');
}

export function extractCountedPremiseNumsFromLine(line: string): number[] {
  const out: number[] = [];
  const clean = line.replace(/[*_`]+/g, '');
  const colonIdx = clean.indexOf(':');
  const body = colonIdx >= 0 ? clean.slice(colonIdx + 1) : clean;
  // NEW-TS2-6: short-circuit when the leading conceded count is 0 (prevents trailing
  // "No link is CONCEDED (stated)" prose from falsely marking the last spared premise as counted).
  if (/^\s*0\b/.test(body)) return [];
  const declM = body.match(/^\s*(\d+)\b/);
  const declCount = declM ? Number(declM[1]) : 0;
  // Wave D (`BUG-TS5-1` / `WALL-14742 B4`): split into clauses on `;` or before `SPARED:`/`VOID:`
  // first so a comma-joined list with one shared trailing status (e.g., `Premise 1 (LINK 4),
  // Premise 2 (LINK 6), Premise 3 (LINK 3), Premise 4 (LINK 5), each UNEXHIBITED`) propagates
  // `UNEXHIBITED`/`CONCEDED` across unmarked preceding premises in the SAME clause without
  // ever pulling in any segment explicitly marked `SPARED` or `VOID`.
  const clauses = body.split(/;\s*|(?=\b(?:SPARED|VOID)\s*:)/i);
  const CLAUSE_NEGATING_STATUS_RE =
    /\b(?:SPARED|VOID|HOLDS?|STANDS?|STANDING|SURVIV(?:E|ES|ED|ING)|RETAIN(?:S|ED|ING)?|KEPT|EXHIBITED|SUPPORTED|FOOTED|ANSWERED|MET)\b/i;
  for (let clauseIdx = 0; clauseIdx < clauses.length; clauseIdx++) {
    const rawClause = clauses[clauseIdx];
    if (/^\s*(?:SPARED|VOID)\s*:/i.test(rawClause)) continue;
    const clauseClean = rawClause
      .replace(
        /\b(?:no\s+(?:link|premise)|none)\s+(?:is|are|remains?|stands?)\s+(?:still\s+)?(?:CONCEDED|UNEXHIBITED|counted)\b[^.;\n]*/gi,
        '',
      )
      .replace(
        /\b(?:not|no\s+longer|never)\s+(?:still\s+)?(?:CONCEDED|UNEXHIBITED|counted)\b/gi,
        'SPARED',
      );
    const isImmediatePostDashSummary =
      clauseIdx === 0 && /^\s*\d+\s*(?:--|\u2014|\u2013|-|:)\s*Premises?\s+\d/i.test(clauseClean);
    const clauseHasNegatingStatus = CLAUSE_NEGATING_STATUS_RE.test(clauseClean);
    const segments = clauseClean.split(/(?=\bPremises?\s+\d)/i);
    // Track whether a shared trailing plural (`each`/`all`/`both` + `UNEXHIBITED`/`CONCEDED`/`counted`)
    // applies to unmarked comma-joined items (`WALL-14755 A3`: NEVER back-propagate from singular
    // "Premise 5 (LINK 1) holds, Premise 6 (LINK 2) is UNEXHIBITED").
    // Wave T (`BUG-TS17-2`): also recognize positive counted prose (`Premise 2 alone remains counted`,
    // `Premise 2 stands counted`, `Premise 2 is counted`) while still excluding negated phrases above.
    const POSITIVE_COUNTED_RE =
      /\b(?:UNEXHIBITED|CONCEDED|(?:alone\s+)?(?:remains?|stands?|is|are)(?:\s+(?:still|alone|both|all))?\s+counted)\b|(?::|--|\u2014)\s*counted\b/i;
    const segStates = segments.map(seg => {
      const head = seg.match(/^Premises?\s+([\d,\s]+(?:and\s+\d+)?)/i);
      const countedIdx = seg.search(POSITIVE_COUNTED_RE);
      const hasCounted = countedIdx >= 0;
      const preCounted = hasCounted ? seg.slice(0, countedIdx) : seg;
      const hasPluralCounted = /\b(?:each|all|both)\b[^.;\n]{0,24}\b(?:UNEXHIBITED|CONCEDED|counted)\b/i.test(seg);
      const hasSpared = /\b(?:SPARED|VOID)\b/i.test(preCounted);
      // Wave D v3 (`WALL-14758 A3`): test other-status words ONLY on text BEFORE the first
      // `UNEXHIBITED`/`CONCEDED`/positive counted phrase so trailing reason prose ("because the
      // pressed meaning is not answered" / "because the step stands on no row") NEVER blocks
      // plural back-propagation and "stands counted" never self-excludes.
      const hasExplicitOtherStatus = /\b(?:HOLDS?|STANDS?|SUPPORTED|FOOTED|ANSWERED|MET)\b/i.test(preCounted);
      return { seg, head, hasCounted, hasPluralCounted, hasSpared, hasExplicitOtherStatus };
    });
    for (let i = 0; i < segStates.length; i++) {
      const st = segStates[i];
      if (!st.head) continue;
      if (st.hasSpared && !st.hasCounted) continue;
      let isCounted = st.hasCounted;
      if (!isCounted && !st.hasSpared && !st.hasExplicitOtherStatus) {
        // Propagate ONLY from a later segment carrying explicit plural `each|all|both UNEXHIBITED|CONCEDED`,
        // stopping at any intervening SPARED/VOID or explicit other-status segment.
        for (let j = i + 1; j < segStates.length; j++) {
          if ((segStates[j].hasSpared && !segStates[j].hasCounted) || segStates[j].hasExplicitOtherStatus) break;
          if (segStates[j].hasPluralCounted) {
            isCounted = true;
            break;
          }
          if (segStates[j].hasCounted) break;
        }
        // Wave AU (`BUG-R41-2`): accept a statusless plural/list summary segment (e.g. Run 41 `1493` L19
        // `CHALLENGER CONCEDED LINKS: 2 -- Premises 4 and 5; CHALLENGE STANDING: COLLAPSED.`) when not
        // negated in that clause and either it is the immediate post-dash summary matching `declCount`
        // or `declCount >= 2` with a bare plural premise list segment.
        if (!isCounted && !clauseHasNegatingStatus) {
          const headNums = [...st.head[1].matchAll(/\d+/g)]
            .map(m => Number(m[0]))
            .filter(n => Number.isInteger(n) && n >= 1);
          const headSegCount = segStates.filter(s => s.head).length;
          const isBarePluralList = headNums.length >= 2 && /^Premises?\s+[\d,\s]+(?:and\s+\d+)?\.?$/i.test(st.seg.trim());
          const isSolePostDashSummary =
            isImmediatePostDashSummary &&
            headSegCount === 1 &&
            declCount > 0 &&
            headNums.length === declCount &&
            /^Premises?\s+[\d,\s]+(?:and\s+\d+)?\.?$/i.test(st.seg.trim());
          if (isSolePostDashSummary || (declCount >= 2 && isBarePluralList)) {
            isCounted = true;
          }
        }
      }
      if (!isCounted) continue;
      for (const nm of st.head[1].matchAll(/\d+/g)) {
        const n = Number(nm[0]);
        if (Number.isInteger(n) && n >= 1 && !out.includes(n)) out.push(n);
      }
    }
  }
  return out;
}

function unGlossKjvQuote(quote: string, kjvText: string): string {
  const cv = ` ${foldKjv(kjvText)} `;
  return String(quote || '').replace(/\[([^\]]*)\]|\(([^)]*)\)/g, (_all, a, b) => {
    const inner = foldKjv(a !== undefined ? a : b);
    return inner && cv.includes(` ${inner} `) ? ` ${inner} ` : ' ';
  });
}

function kjvMatchesQuote(quote: string, kjvText: string): boolean {
  const cv = ` ${foldKjv(kjvText)} `;
  const cleanQuote = String(quote || '').replace(/\[[^\]]*:[^\]]*\]/g, ' ');
  const segs = cleanQuote
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjv(unGlossKjvQuote(seg, kjvText)))
    .filter(Boolean);
  if (segs.length === 0) return false;
  const checkInOrder = (hay: string, parts: string[]): boolean => {
    let pos = 0;
    for (const seg of parts) {
      const idx = hay.indexOf(` ${seg} `, pos);
      if (idx < 0) return false;
      pos = idx + seg.length + 1;
    }
    return true;
  };
  if (checkInOrder(cv, segs)) return true;
  // Support 1611 margin annotations `[key: alt]` matching stages_rounds.ts citation verifier
  const marginSegs = String(quote || '')
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjv(seg))
    .filter(Boolean);
  for (const mm of String(kjvText).matchAll(/\[([^\]:]*):([^\]]*)\]/g)) {
    const keyPart = mm[1];
    const altRaw = mm[2];
    const altClean = altRaw.replace(/^\s*(?:or|Heb|Gr|Chald|that is)\b[.,:]*\s*/i, '');
    if (
      checkInOrder(` ${foldKjv(`${keyPart} ${altRaw}`)} `, marginSegs) ||
      checkInOrder(` ${foldKjv(altRaw)} `, marginSegs) ||
      checkInOrder(` ${foldKjv(altClean)} `, marginSegs)
    ) {
      return true;
    }
    const kf = foldKjv(keyPart);
    if (kf && cv.includes(` ${kf} `)) {
      const swapped = cv.replace(` ${kf} `, ` ${foldKjv(altClean)} `);
      if (checkInOrder(swapped, marginSegs)) return true;
    }
  }
  return false;
}

/**
 * Runs the full deterministic LIVE + TRIAL `K-*` cure audit chain over a judge's judgment.
 * Honors `ENF_STATUS` from `core/cure.ts` so LIVE vs TRIAL classification stays single-source-of-truth
 * for Trim A (`filterCurePromptItems`) and `enfUncured`.
 */
export function runDeterministicCureAudit(
  rawText: string,
  opts: DeterministicCureAuditOptions = {},
): DeterministicCureAuditResult {
  const rounds = opts.rounds || {};
  const { T, J } = krulText(rawText);
  const judgeText = __RL.judgeText(T).text;
  const rawLines = judgeText.split('\n');
  const lines = rawLines.map(l => l.trim()).filter(Boolean);
  const items: CureRuleItemLike[] = [];
  const marks: string[] = [];

  const pushItem = (
    rule: string,
    fields: Omit<CureRuleItemLike, 'rule' | 'live' | 'status'> & { status?: string },
    mark?: string,
  ) => {
    const item = makeItem(rule, fields);
    items.push(item);
    if (mark) marks.push(mark);
  };

  // Read scalar anchors from judgment lines + optional JSON envelope
  const dConcLine = lines.find(l => /^CONCEDED\s+LINKS\s*:\s*\d+/i.test(l.replace(/[*_`]+/g, '')));
  const cConcLine = lines.find(l => /^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i.test(l.replace(/[*_`]+/g, '')));
  const dConc = dConcLine
    ? Number(dConcLine.replace(/[*_`]+/g, '').match(/^CONCEDED\s+LINKS\s*:\s*(\d+)/i)?.[1] ?? 0)
    : typeof J?.conceded_links === 'number'
      ? J.conceded_links
      : 0;
  const cConc = cConcLine
    ? Number(cConcLine.replace(/[*_`]+/g, '').match(/^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*(\d+)/i)?.[1] ?? 0)
    : typeof J?.challenger_conceded_links === 'number'
      ? J.challenger_conceded_links
      : 0;

  const forcedPairs = extractForcedPairs(lines);

  // ---------------------------------------------------------------------------
  // 1. COLLISION LINES: K-B (LIVE), K-G1 (LIVE), K-G4 (LIVE), K-C (LIVE), K-U (LIVE), K-CMT (TRIAL)
  // ---------------------------------------------------------------------------
  let actualDefBroken = 0;
  let actualWithdrawn = 0;
  const brokenCollisionIds: string[] = [];
  const collisionGradeByPair = new Map<string, string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const clean = line.replace(/[*_`]+/g, '').replace(/^(?:[-\u2022]|\d+[.)])\s*/, '').trim();

    // Count D<i>: WITHDRAWN
    if (/^D\d+\s*:\s*WITHDRAWN\b/i.test(clean)) {
      actualWithdrawn++;
    }

    const pairM = clean.match(
      /^(D\d+)\s+vs\.?\s+(C\d+)\b(?:\s*\([^)]*\))?[^:\n]*:\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i,
    );
    if (!pairM) continue;

    const pairId = `${pairM[1].toUpperCase()} vs ${pairM[2].toUpperCase()}`;
    const pairKey = pairId.toUpperCase();
    const grade = pairM[3].replace(/\s+/g, ' ').toUpperCase();
    collisionGradeByPair.set(pairKey, grade);
    const isBroken = grade === 'DEFENDER LINK BROKEN' || grade === 'CHALLENGER LINK BROKEN';
    const brokenSide: 'DEFENDER' | 'CHALLENGER' | null =
      grade === 'DEFENDER LINK BROKEN'
        ? 'DEFENDER'
        : grade === 'CHALLENGER LINK BROKEN'
          ? 'CHALLENGER'
          : null;

    if (grade === 'DEFENDER LINK BROKEN') actualDefBroken++;
    if (isBroken) brokenCollisionIds.push(pairId);

    // K-C (LIVE): retired single-verse / stating-verse ground after GROUND:
    const gIdx = clean.search(/\bGROUND\s*:/i);
    const groundPart = gIdx >= 0 ? clean.slice(gIdx) : clean;
    if (RETIRED_STATING_VERSE_RE.test(drvStripQ(groundPart))) {
      pushItem(
        'K-C',
        {
          side: brokenSide || 'BOTH',
          link: pairId,
          pair: pairId,
          line,
          why: `${pairId} ${grade} uses the retired single-verse / stating-verse absence test ("no verse states it" / "nowhere narrates")`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-C) -- ${pairId} ${grade} rests on retired stating-verse / absence test]`,
      );
    }

    // K-U (LIVE): STANDS / UNDERDETERMINED line that says a pressed witness went unanswered
    if ((grade === 'STANDS' || grade === 'UNDERDETERMINED') && DRV_UNANS_WORDS_RE.test(drvStripQ(groundPart))) {
      pushItem(
        'K-U',
        {
          side: 'JUDGE',
          link: pairId,
          pair: pairId,
          line,
          why: `${pairId} ${grade} states a pressed witness went unanswered without grading it BROKEN`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-U) -- ${pairId} ${grade} cites unanswered witness without BROKEN grade]`,
      );
    }

    if (!isBroken || !brokenSide) continue;

    // K-B (LIVE): at least two distinct lower layer kinds ([L1], [L2], [L3]) on line or continuation line
    const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
    const nextClean = nextLine.replace(/[*_`]+/g, '').trim();
    const isCont =
      Boolean(nextClean) &&
      !/^(?:[-\u2022]|\d+[.)])?\s*[DC]\d+\b/.test(nextClean) &&
      !/^[A-Z][A-Z \-]{2,}:/.test(nextClean);
    const kinds = countFootingLayerKinds(isCont ? `${line}\n${nextLine}` : line);
    if (kinds.length < 2) {
      pushItem(
        'K-B',
        {
          side: brokenSide,
          link: pairId,
          pair: pairId,
          kinds,
          line,
          why: `${pairId} ${grade} exhibits ${kinds.length} footing layer kind(s) (${kinds.join(', ') || 'none'}) of the 2 required by rule B`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-B) -- ${pairId} ${grade} exhibits ${kinds.length} layer kind(s)]`,
      );
    }

    // K-G1 (LIVE) & K-G4 (LIVE)
    // Wave X (`WALL-15406 B1`): unwrap outer quotes on the judge's own `DECIDES [L4]: "..."` clause
    // before `drvStripQ` so valid unanswered-press grounds inside `DECIDES` are never hidden into a
    // false `K-G4` cure trigger (Run 20 `chatgpt 1428` row `80860`), while keeping scripture quotes,
    // `PRESSED:` quotes, `MEETS:` quotes, and nested inner quotes stripped.
    const sideConc = brokenSide === 'DEFENDER' ? dConc : cConc;
    const hasForced = forcedPairs.has(pairKey);
    const unquoted = stripQuotesKeepingDecides(line);
    if (!hasForced) {
      if (sideConc === 0 && DRV_UNANS_WORDS_RE.test(unquoted)) {
        pushItem(
          'K-G1',
          {
            side: brokenSide,
            link: pairId,
            pair: pairId,
            line,
            why: `${pairId} ${grade} rests on an unanswered witness while ${brokenSide === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} is 0`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G1) -- ${pairId} ${grade} unanswered witness with 0 conceded links]`,
        );
      } else if (!DRV_UNANS_WORDS_RE.test(unquoted) && !DRV_CONCEDED_WORDS_RE.test(unquoted)) {
        pushItem(
          'K-G4',
          {
            side: brokenSide,
            link: pairId,
            pair: pairId,
            line,
            why: `${pairId} ${grade} lacks a matching FORCED: ${pairId} line (ruling 411) and does not rest on an unanswered pressed witness or own concession`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G4) -- ${pairId} ${grade} missing FORCED line]`,
        );
      }
    }

    // K-CMT (TRIAL): contested BROKEN grade without (Commitment N)
    if (!COMMITMENT_TAG_RE.test(clean)) {
      pushItem('K-CMT', {
        side: 'JUDGE',
        link: pairId,
        pair: pairId,
        line,
        why: `Contested grade line ${pairId} ${grade} names no (Commitment N)`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. FORCED LINES: K-F (LIVE) + K-FCR3 (LIVE)
  // ---------------------------------------------------------------------------
  const hasAnyRound = Boolean(rounds.CR1 || rounds.DR1 || rounds.CR2 || rounds.DR2 || rounds.CR3 || rounds.DR3 || rounds.CR4 || rounds.DR4);
  if (hasAnyRound) {
    for (const line of lines) {
      const clean = line.replace(/[*_`]+/g, '').trim();
      if (!/^FORCED(?:\s*\([^)]*\))?\s*:/i.test(clean)) continue;
      const pairM = clean.match(/^FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+\s+vs\.?\s+C\d+)\b/i);
      const pair = pairM ? pairM[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase().replace(' VS ', ' vs ') : 'FORCED';
      const fc = gateForcedCheck(
        { kind: 'RULE K-G4', src: 'K-F', key: `K-F|0|0|${pair}` },
        { ans: 'CHANGE', to: clean, why: '', line: clean },
        rounds,
      );
      if (fc && !fc.cured) {
        pushItem(
          'K-F',
          {
            side: 'JUDGE',
            link: pair,
            pair,
            line,
            why: fc.why,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-F) -- ${pair}: ${fc.why}]`,
        );
      }
    }

    const fcr3Hits = scanForcedR3WhenR4Answers(judgeText, rounds);
    for (const hit of fcr3Hits) {
      pushItem(
        'K-FCR3',
        {
          side: 'DEFENDER',
          link: hit.pair,
          pair: hit.pair,
          line: `FORCED ${hit.pair} quotes ${hit.round3} on ${hit.ref} while ${hit.round4} has ${hit.r4_head}`,
          why: `FORCED line on ${hit.pair} quotes ${hit.round3} for ${hit.ref} when ${hit.round4} holds an ANSWER: block for that verse (${hit.r4_head})`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-FCR3) -- ${hit.pair} quotes ${hit.round3} when ${hit.round4} answers ${hit.ref}]`,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 3. K-SC (LIVE, Wave AS `WALL-15804` / Ruling 116):
  //    Count-only `KEYSTONE: D<n> STANDS` vs `CONCEDED LINKS` trigger is RETIRED.
  //    Catch ANY judge-written `KEYSTONE: D<n> -- BROKEN` with 0 textual `DEFENDER LINK BROKEN`
  //    collisions on `D<n>`, OR `KEYSTONE: D<n> -- WITHDRAWN` with no explicit Defender withdrawal
  //    of `D<n>` itself in `[CR3]`/`[CR4]` (catches Run 39 `deepseek 90752`!).
  // ---------------------------------------------------------------------------
  const keystoneLine = lines.find(l => /^KEYSTONE\s*:/i.test(l.replace(/[*_`]+/g, '')));
  if (keystoneLine) {
    const kClean = keystoneLine.replace(/[*_`]+/g, '');
    const km = kClean.match(/^KEYSTONE\s*:\s*D(\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i);
    if (km) {
      const keyNum = Number(km[1]);
      const kState = km[2].toUpperCase();
      const hasDefBrokenOnKeystone = lines.some(l => {
        const cl = l.replace(/[*_`]+/g, '').trim();
        return new RegExp(
          `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:P\\d+\\s*[:.)-]?\\s*)?D${keyNum}\\b(?:\\s+vs\\.?\\s+C\\d+)?(?:\\s*\\([^)]*\\))?(?:[^:\\n]*:\\s*|\\s+)DEFENDER\\s+LINK\\s+BROKEN\\b`,
          'i',
        ).test(cl);
      });
      const hasUnfootedKeystone = hasKeystoneOwnUnfootedEntry(lines, `D${keyNum}`);
      if (kState === 'STANDS' && (hasDefBrokenOnKeystone || hasUnfootedKeystone)) {
        const ground = hasDefBrokenOnKeystone ? 'DEFENDER LINK BROKEN collision' : 'UNFOOTED_L4 / UNEXHIBITED grade';
        pushItem(
          'K-SC',
          {
            side: 'DEFENDER',
            link: `D${keyNum}`,
            premise: null,
            line: keystoneLine,
            why: `KEYSTONE D${keyNum} is graded STANDS while the sheet grades D${keyNum} ${hasDefBrokenOnKeystone ? 'DEFENDER LINK BROKEN' : 'UNFOOTED_L4 / UNEXHIBITED'} (Commitment 15)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded STANDS despite ${ground} on D${keyNum}]`,
        );
      } else if (kState === 'BROKEN' || kState === 'WITHDRAWN') {
        const hasWithdrawnCollisionOnKeystone = lines.some(l => {
          const cl = l.replace(/[*_`]+/g, '').trim();
          if (/\[superseded\b|\bcommitment\s+15\b/i.test(cl)) return false;
          return new RegExp(
            `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:P\\d+\\s*[:.)-]?\\s*)?D${keyNum}\\b(?:\\s+vs\\.?\\s+C\\d+)?(?:\\s*\\([^)]*\\))?(?:[^:\\n]*:\\s*|\\s+)WITHDRAWN\\b`,
            'i',
          ).test(cl);
        });
        const cr3Raw = String(rounds.CR3 || '');
        const cr3ChalIdx = cr3Raw.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);
        const cr3DefSection = cr3ChalIdx >= 0 ? cr3Raw.slice(0, cr3ChalIdx) : cr3Raw;
        const cr4Raw = String(rounds.CR4 || '');
        const hasDefenderRounds = Boolean(cr3DefSection.trim() || cr4Raw.trim());
        const defCloseAndLink = `${cr3DefSection}\n${cr4Raw}`;
        const explicitKeystoneWithdrawRe = new RegExp(
          `(?:^|\\n)\\s*(?:[#>*\\-\\u2022\\s]*)(?:\\*{1,2})?\\s*(?:LINK\\s+${keyNum}|D${keyNum})(?:\\s*\\[\\s*premise\\s+\\d+\\s*\\])?\\s*:\\s*(?:CONCEDED|WITHDRAWN)\\b|\\bI\\s+(?:explicitly\\s+)?(?:concede|withdraw)\\s+(?:LINK\\s+${keyNum}|D${keyNum})\\b`,
          'i',
        );
        const hasExplicitDefWithdrawal = hasDefenderRounds
          ? explicitKeystoneWithdrawRe.test(defCloseAndLink)
          : hasWithdrawnCollisionOnKeystone;

        if (kState === 'BROKEN' && !hasDefBrokenOnKeystone && !hasUnfootedKeystone) {
          pushItem(
            'K-SC',
            {
              side: 'DEFENDER',
              link: `D${keyNum}`,
              premise: null,
              line: keystoneLine,
              why: `KEYSTONE D${keyNum} is graded BROKEN with 0 textual DEFENDER LINK BROKEN collisions on D${keyNum} and without D${keyNum} itself graded UNFOOTED_L4 / UNEXHIBITED (Commitment 15: KEYSTONE is graded BROKEN only on a textual LINK BROKEN collision on the keystone or when the keystone itself is left without footing [UNFOOTED_L4 / UNEXHIBITED])`,
            },
            `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded BROKEN with 0 DEFENDER LINK BROKEN collisions and no UNFOOTED_L4/UNEXHIBITED on D${keyNum}]`,
          );
        } else if (kState === 'WITHDRAWN' && !hasExplicitDefWithdrawal) {
          pushItem(
            'K-SC',
            {
              side: 'DEFENDER',
              link: `D${keyNum}`,
              premise: null,
              line: keystoneLine,
              why: `KEYSTONE D${keyNum} is graded WITHDRAWN without an explicit Defender withdrawal/concession of D${keyNum} itself in [CR3]/[CR4] (Commitment 15: KEYSTONE is graded WITHDRAWN only when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN)`,
            },
            `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded WITHDRAWN without explicit Defender withdrawal of D${keyNum}]`,
          );
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. K-G6 (LIVE), K-G7 (LIVE), K-G8 (LIVE): Arithmetic & Standing Consistency
  // ---------------------------------------------------------------------------
  const clauseLine = lines.find(l => /^CLAUSE\s*:/i.test(l.replace(/[*_`]+/g, '')));
  if (clauseLine) {
    const clClean = clauseLine.replace(/[*_`]+/g, '');
    const cm = clClean.match(/^CLAUSE\s*:\s*(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|HELD-1)\b/i);
    const km = clClean.match(/\bk\s*=\s*(\d+)/i);
    const wm = clClean.match(/\bw\s*=\s*(\d+)/i);
    if (cm && km) {
      const clauseTag = cm[1].toUpperCase();
      const statedK = Number(km[1]);
      const statedW = wm ? Number(wm[1]) : 0;
      const badK = statedK !== actualDefBroken;
      const badClause =
        (clauseTag === 'BROKEN-1' && actualDefBroken < 1) ||
        (clauseTag === 'HELD-1' && (actualDefBroken >= 1 || actualWithdrawn >= 1)) ||
        (clauseTag === 'PARTIAL-1' && actualDefBroken >= 1);
      if (badK || badClause) {
        pushItem(
          'K-G6',
          {
            side: 'DEFENDER',
            link: 'CLAUSE',
            line: clauseLine,
            why: `CLAUSE ${clauseTag} (k=${statedK}, w=${statedW}) disagrees with ${actualDefBroken} DEFENDER LINK BROKEN line(s) and ${actualWithdrawn} WITHDRAWN line(s)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G6) -- CLAUSE ${clauseTag} k=${statedK} vs actual k=${actualDefBroken}]`,
        );
      }
    }
  }

  // K-G7 (LIVE): Standing vs Conceded count mismatch (ASK 517), including c= drift (e.g. L=6 c=1 vs cc=3)
  for (const mm of checkStandingCountSync(judgeText)) {
    if (mm.standing_illegal || mm.c_mismatch) {
      pushItem(
        'K-G7',
        {
          side: mm.side,
          link: `${mm.side} STANDING`,
          line: mm.standing_line,
          why: mm.why,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-G7) -- ${mm.why}]`,
      );
    }
  }

  // Wave AN (`BUG-R34-8`, Ruling 412 / `WALL-15718`) + Wave AS (`BUG-R39-2`, Run 39 `deepseek G3`):
  // reconcile `OUT-OF-ROUND CONCESSIONS` `COUNTED` closing-round lines against `CONCEDED LINKS` /
  // `CHALLENGER CONCEDED LINKS`, keeping `line` strictly a REAL line from the judgment and passing
  // the individual OOR `COUNTED` lines in `extra_lines` (never a synthetic `" || "` composite string).
  for (const mm of checkOorCountedReconciliation(judgeText)) {
    pushItem(
      'K-G7',
      {
        side: mm.side,
        link: `${mm.side} OOR COUNTED`,
        line: mm.conceded_line,
        extra_lines: mm.counted_lines,
        why: mm.why,
        min_required_count: Math.max(1, mm.distinct_named_links.length),
      },
      `[AUDIT v50: DEBATE RULE VIOLATION (K-G7) -- ${mm.why}]`,
    );
  }

  // K-G8 (LIVE): JSON counted_premises length mismatch with conceded_links
  if (J) {
    if (Array.isArray(J.counted_premises_defender) && typeof J.conceded_links === 'number') {
      if (J.counted_premises_defender.length !== J.conceded_links) {
        pushItem(
          'K-G8',
          {
            side: 'DEFENDER',
            link: 'DEFENDER COUNTED PREMISES',
            line: dConcLine || `conceded_links=${J.conceded_links}`,
            why: `counted_premises_defender has ${J.counted_premises_defender.length} item(s) while conceded_links is ${J.conceded_links}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G8) -- DEFENDER counted_premises mismatch]`,
        );
      }
    }
    if (Array.isArray(J.counted_premises_challenger) && typeof J.challenger_conceded_links === 'number') {
      if (J.counted_premises_challenger.length !== J.challenger_conceded_links) {
        pushItem(
          'K-G8',
          {
            side: 'CHALLENGER',
            link: 'CHALLENGER COUNTED PREMISES',
            line: cConcLine || `challenger_conceded_links=${J.challenger_conceded_links}`,
            why: `counted_premises_challenger has ${J.counted_premises_challenger.length} item(s) while challenger_conceded_links is ${J.challenger_conceded_links}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G8) -- CHALLENGER counted_premises mismatch]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. K-V (LIVE): Bare VOID premise ruling without quoting beyond-quote words (Commitment 6)
  //    Wave B (`BUG-TS4-5`): detect CHALLENGER anywhere in the line OR from active section
  //    context (`CHALLENGER CONCEDED LINKS` / `CHALLENGE STANDING`), preserve full premise
  //    clauses across `;`/`.` boundaries, and inspect `RULING` card `CLAIM:`/`NAMED BY:`/
  //    `APPLIED:` body lines before flagging bare VOID.
  // ---------------------------------------------------------------------------
  const POS_PREMISE_VOID_RE =
    /\bPremise\s+(\d+)\b(?:\s*\([^)\n]*\))?\s*(?::|--|\u2014|\u2013|\bis\b|\bruled\b|\bmarked\b|\bgraded\b)?\s*(?:is\s+|ruled\s+|marked\s+|graded\s+)?\bVOID\b/i;
  const NEG_VOID_RE =
    /\b(?:not|none|no\s+premises?|neither|never)\s+(?:is\s+|are\s+|was\s+|were\s+|ruled\s+|marked\s+)?VOID\b|\bVOID\s*:\s*NONE\b/i;

  let activeVoidSection: 'DEFENDER' | 'CHALLENGER' | null = null;
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (/^(?:CHALLENGER\s+CONCEDED\s+LINKS|CHALLENGE\s+STANDING)\s*:/i.test(clean)) {
      activeVoidSection = 'CHALLENGER';
    } else if (/^(?:CONCEDED\s+LINKS|DEFENSE\s+STANDING)\s*:/i.test(clean)) {
      activeVoidSection = 'DEFENDER';
    } else if (
      /^(?:COLLISION\s+POINTS|ANSWER\s+CHECK|REFERENCE\s*:|OUT-OF-ROUND|(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:|RESULT\s*:|CLAUSE\s*:|RULING\b)/i.test(
        clean,
      )
    ) {
      activeVoidSection = null;
    }

    if (!/\bPremise\s+\d+\b/i.test(clean) || !/\bVOID\b/.test(clean)) continue;
    const isRulingCard = /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(clean);
    let cardContext = clean;
    if (isRulingCard) {
      const cardParts: string[] = [clean];
      for (let j = lineIdx + 1; j < lines.length && j <= lineIdx + 6; j++) {
        const sub = lines[j].replace(/[*_`]+/g, '').trim();
        if (!sub || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b|^\[AUDIT\b|^(?:OUT-OF-ROUND|DEFENDER\s+CHAIN|CHALLENGER\s+CHAIN)/i.test(sub)) {
          break;
        }
        if (/^(?:CLAIM|NAMED\s+BY|RULE|APPLIED)\s*:/i.test(sub)) {
          cardParts.push(sub);
        }
      }
      cardContext = cardParts.join(' ');
    }

    const segments = isRulingCard
      ? [clean]
      : clean.split(/(?=\bPremise\s+\d+\b)/i).filter(s => /\bPremise\s+\d+\b/i.test(s));

    for (const seg of segments) {
      const cTrim = seg.trim();
      if (!cTrim || !/\bVOID\b/.test(cTrim) || NEG_VOID_RE.test(cTrim)) continue;
      const pm = cTrim.match(POS_PREMISE_VOID_RE);
      if (!pm) continue;
      const premNum = Number(pm[1]);
      const inspectText = isRulingCard ? cardContext : cTrim;
      const rest = inspectText.slice(Math.max(0, (pm.index ?? 0) + pm[0].length));
      const hasQuote = /["\u201c][^"\u201d]{3,}["\u201d]/.test(inspectText);
      const hasNoVerbatim = /\bno\s+verbatim\s+quote\b|\bwithout\s+(?:a\s+)?verbatim\s+quote\b/i.test(rest);
      const hasKind = /\b(?:negation|universal|stronger|beyond|claim|not\s+make|overreach(?:ing)?|exclusiv(?:ity|e))\b/i.test(inspectText);
      if (!hasNoVerbatim && (!hasQuote || !hasKind)) {
        // W4 N3: strip quoted text before detecting DEFENDER/CHALLENGER side
        const unquotedClean = drvStripQ(clean).replace(/'[^'\n]{2,300}'/g, ' ');
        const inferredSide: 'DEFENDER' | 'CHALLENGER' = /\bCHALLENGER\b/i.test(unquotedClean)
          ? 'CHALLENGER'
          : /\bDEFENDER\b/i.test(unquotedClean)
            ? 'DEFENDER'
            : activeVoidSection || 'DEFENDER';
        pushItem(
          'K-V',
          {
            side: inferredSide,
            link: `Premise ${premNum}`,
            premise: premNum,
            line: cTrim.slice(0, 400),
            why: `Premise ${premNum} ruled VOID without quoting the charge words beyond the quote and naming the kind (Commitment 6)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-V) -- Premise ${premNum} ruled VOID without quote/kind]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. K-CON (LIVE): Contradiction capture vs confirmed E-CLOSECON (Commitment 10)
  // ---------------------------------------------------------------------------
  // Wave AA v1.1 (`BUG-TS23-8d` / Claude `WALL-15474`): recognize `CONTRADICTIONS: CONTRADICTION -- ...`
  // (Run 23 `qwen4max 1435 L84`) and `CONTRADICTIONS: NOT HELD -- ...` in addition to bare `CONTRADICTION -- ...`
  // so a judge that already captured the confirmed contradiction on a `CONTRADICTIONS:` header line does NOT
  // trigger a spurious `K-CON`.
  const hasConLine = lines.some(l =>
    /^(?:(?:CONTRADICTIONS\s*:\s*)?(?:CONTRADICTION|NOT\s+HELD)\s*(?:--|\u2014|\u2013)|CONTRADICTIONS\s*:\s*NONE\s+FOUND)/i.test(
      l.replace(/[*_`]+/g, '').trim(),
    ),
  );
  const wroteNoneFound = lines.some(l => /^CONTRADICTIONS\s*:\s*NONE\s+FOUND\b/i.test(l.replace(/[*_`]+/g, '')));
  const confirmedClose = (opts.closeEnforcerConfirmed || []).filter(Boolean);
  if (confirmedClose.length > 0 && (wroteNoneFound || !hasConLine)) {
    for (const cc of confirmedClose) {
      const sideUp = String(cc.side || 'DEFENDER').toUpperCase();
      const linkNum = String(cc.link || '1');
      const label = `${sideUp} LINK ${linkNum}`;
      const er = String(cc.earlier_round || (sideUp === 'DEFENDER' ? 'CR2' : 'DR2')).toUpperCase();
      const cr = String(cc.closing_round || (sideUp === 'DEFENDER' ? 'CR4' : 'DR4')).toUpperCase();
      const eq = String(cc.earlier_q || '').trim();
      const cq = String(cc.closing_q || '').trim();
      const quotePair = eq && cq ? ` -- EARLIER [${er}] "${eq}" -- CLOSING [${cr}] "${cq}"` : '';
      const rawLine = String(cc.raw_line || '').trim();
      const kconLine =
        rawLine && /EARLIER\s*\[/i.test(rawLine) && /CLOSING\s*\[/i.test(rawLine)
          ? rawLine.slice(0, 600)
          : `${label} (${er} -> ${cr})${quotePair || (cq ? ` -- "${cq}"` : '')}`.slice(0, 600);
      pushItem(
        'K-CON',
        {
          side: sideUp,
          link: label,
          line: kconLine,
          earlier_round: er,
          closing_round: cr,
          earlier_q: eq,
          closing_q: cq,
          why: `CONTRADICTIONS: NONE FOUND (or omitted) while E-CLOSECON confirmed a closing contradiction on ${label}${quotePair ? ` (${quotePair.slice(4, 240)})` : ''} (Commitment 10)`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-CON) -- missed confirmed closing contradiction on ${label}]`,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 7. K-S3 (LIVE): Close-round concession in OUT-OF-ROUND CONCESSIONS missing COUNTED
  //    Wave AN (`BUG-R34-2`): assign unique indexed labels (`DEFENDER CR4 #1`, `DEFENDER CR4 #2`,
  //    `CHALLENGER DR4 #1`, ...) so multiple flags on the same closing round never collide.
  // ---------------------------------------------------------------------------
  const oorIdx = lines.findIndex(l => /^OUT-OF-ROUND\s+CONCESSIONS\s*:?$/i.test(l.replace(/[*_`]+/g, '')));
  if (oorIdx >= 0) {
    const ks3SeqByKey = new Map<string, number>();
    for (let i = oorIdx + 1; i < lines.length; i++) {
      const clean = lines[i].replace(/[*_`]+/g, '').trim();
      if (/^(?:DEFENDER|CHALLENGER)\s+CHAIN\s+MARK\b|^NONE\b|^\[AUDIT/i.test(clean)) break;
      const om = clean.match(/^(DEFENDER|CHALLENGER)\s*\|\s*\[?\s*(CR4|DR4)\s*\]?\s*\|\s*(.*)$/i);
      if (!om) continue;
      // Wave AQ (`BUG-R36-1`): skip explicit `NONE:` / `NONE` placeholder lines (Run 37 `sol #89123/#89154/#89188`)
      if (/^\s*NONE(?:\s*[:.\-\u2014\u2013|]|$)/i.test(om[3])) continue;
      if (!/\b(?:COUNTED|TOUCHES\s+NO\s+LINK)\b/i.test(om[3])) {
        const sideUp = om[1].toUpperCase();
        const roundUp = om[2].toUpperCase();
        const baseKey = `${sideUp} ${roundUp}`;
        const seqNum = (ks3SeqByKey.get(baseKey) || 0) + 1;
        ks3SeqByKey.set(baseKey, seqNum);
        const indexedLink = `${baseKey} #${seqNum}`;
        pushItem(
          'K-S3',
          {
            side: sideUp,
            link: indexedLink,
            line: lines[i],
            why: `Close-round concession in OUT-OF-ROUND CONCESSIONS (${indexedLink}) is missing COUNTED or TOUCHES NO LINK (ruling 412)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-S3) -- close-round concession missing COUNTED tag (${indexedLink})]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 8. E-B7 self-contradiction telemetry (live n8n runs E-B7 ONLY in Send-Back/Gate,
  //    NOT Panel Cure; compute b7_hits and audit marks without pushing into drv_items)
  // ---------------------------------------------------------------------------
  const b7Hits = b7Scan(judgeText, rounds);
  for (const hit of b7Hits) {
    marks.push(`[AUDIT v50: E-B7 self-contradiction on ${hit.side} Premise ${hit.n} (${hit.verses})]`);
  }

  // Wave AL (`W-AL-4` / `B6` / `E-ACCON`): flag when ONE judge grades the exact same
  // witness (`<Book Ch:V> [<round>]`) BOTH `MEETS` and `MISSES`/`FAILS` within one judgment.
  const acconHits = scanAnswerCheckContradictions(judgeText);
  for (const hit of acconHits) {
    pushItem(
      'E-ACCON',
      {
        side: hit.round.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER',
        link: `${hit.verse} [${hit.round}]`,
        line: hit.lines.join(' || ').slice(0, 4000),
        why: hit.why,
      },
      `[AUDIT v50: E-ACCON contradictory ANSWER CHECK on ${hit.verse} [${hit.round}] (MEETS vs ${hit.adverse_grades.join('/')})]`,
    );
  }

  // ---------------------------------------------------------------------------
  // 9. K-SU (LIVE) / K-SU-AC (TRIAL): Multi-verse sentence unit check (optional)
  //    Wave P (`BUG-TS13-9`): when debate rounds are provided, never demand a companion
  //    verse (e.g. Matthew 1:22) that was never cited or quoted in ANY debate round.
  // ---------------------------------------------------------------------------
  if (Array.isArray(opts.sentenceUnits) && opts.sentenceUnits.length > 0) {
    const allRoundTextForKsu = Object.values(rounds || {}).filter(Boolean).join('\n');
    const enforceInRecordKsu = allRoundTextForKsu.trim().length > 0;
    for (const line of lines) {
      const clean = line.replace(/[*_`]+/g, '').trim();
      let label: string | null = null;
      if (!/^\[AUDIT\b/i.test(clean) && /(?:^|\|\s*|;\s*)WHICH\s+HOLDS\s*:/i.test(clean)) label = 'WHICH HOLDS';
      else {
        const pm = clean.match(/^(D\d+\s+vs\.?\s+C\d+)\b/i);
        if (pm) label = pm[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase().replace(' VS ', ' vs ');
        else if (/^ANSWER\s+CHECK\s*:/i.test(clean)) label = 'ANSWER CHECK';
        else if (/^RESULT\s*:/i.test(clean)) label = 'RESULT';
        else if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:/i.test(clean)) label = 'KEYSTONE';
      }
      if (!label) continue;
      for (const unit of opts.sentenceUnits) {
        if (enforceInRecordKsu && !hasKsuCompanionInRound(allRoundTextForKsu, unit)) continue;
        const refPat = new RegExp(`\\b${unit.b}\\.?\\s+${unit.c}:${unit.v1}\\b`, 'i');
        if (!refPat.test(clean)) continue;
        if (!hasKsuCompanionInRound(clean, unit)) {
          const rule = classifyKsuRule(label);
          pushItem(rule, {
            side: 'JUDGE',
            link:
              label === 'ANSWER CHECK'
                ? `SENTENCE ANSWER CHECK (${unit.b} ${unit.c}:${unit.v1})`
                : `SENTENCE ${label}`,
            pair: /^D\d+\s+vs\s+C\d+$/i.test(label) ? label : undefined,
            line,
            why: `${label} cites ${unit.b} ${unit.c}:${unit.v1} without companion verse(s) of sentence unit ${unit.b} ${unit.c}:${unit.a}-${unit.z}`,
          });
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 10. K-N (LIB[711] knLines + non-KJV), K-S (LIB[773]), K-G3/pkgKG7, K-K (LIB[720])
  //     (Note: pkgLAY / scanPkgLayFourLayerProof runs in Send Back Build as E-LAY per
  //     exact Rev 49 LIB[2912] placement, AFTER PANEL_CURING & ENFORCERS -- never here.)
  // ---------------------------------------------------------------------------

  // K-N (LIVE, Commitment 12 non-KJV/LXX footing; Wave AU `Ruling 127` stripped K-N(a)
  // premise-narrowing second-guessing while keeping K-N(b) non-1611-KJV / Septuagint check active):
  // (b) Non-1611-KJV translation / Septuagint cited as scripture footing on a deciding line
  const NON_KJV_FOOTING_RE = /\b(?:NIV|ESV|NASB|NRSV|NLT|RSV|CSB|ASV|Septuagint|LXX)\b/i;
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (/^(?:D\d+\s+vs\.?\s+C\d+|FORCED|RESULT|KEYSTONE|RULING|ANSWER\s+CHECK)\b/i.test(clean)) {
      if (NON_KJV_FOOTING_RE.test(drvStripQ(clean)) && !/\b(?:not\s+evidence|not\s+footing|barred|refuse|disregard|inadmissible|excluded)\b/i.test(clean)) {
        pushItem(
          'K-N',
          {
            side: 'JUDGE',
            link: 'NON-KJV FOOTING',
            line,
            why: 'Deciding line cites a non-1611-KJV translation or Septuagint (LXX) as footing (Commitment 12)',
          },
          '[AUDIT v50: DEBATE RULE VIOLATION (K-N) -- non-KJV / LXX cited as footing]',
        );
        break;
      }
    }
  }

  // K-S (LIVE, LIB[773]):
  // (a) STANDS / UNDERDETERMINED resting on single-verse stating-demand (DRV_STATE) without naming an answering round
  const DRV_ANS_RE = /\[(?:CR|DR)[1-4]\]|\b(?:CR|DR)[1-4]\b|\bround\s+[1-4]\b/i;
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    const sm = clean.match(/^(?:D\d+\s+vs\.?\s+C\d+|D\d+)\b(?:\([^)\n]*\)|[^:\n])*:\s*(UNDERDETERMINED|STANDS)\b/i);
    if (sm) {
      const gIdx = clean.search(/\bGROUND\s*:/i);
      const gPart = gIdx >= 0 ? clean.slice(gIdx) : clean;
      if (RETIRED_STATING_VERSE_RE.test(drvStripQ(gPart)) && !DRV_ANS_RE.test(clean)) {
        const sid = (clean.match(/^(D\d+\s+vs\.?\s+C\d+|D\d+)\b/i) || ['', 'D?'])[1].replace(/\s+vs\.?\s+/i, ' vs ');
        pushItem(
          'K-S',
          {
            side: 'JUDGE',
            link: sid,
            pair: /vs/i.test(sid) ? sid : undefined,
            line,
            why: `${sid} ${sm[1].toUpperCase()} rests on a single verse not stating a link or its contrary and names no round that answered the witness (LIB[773])`,
          },
          `[AUDIT v22: DEBATE RULE VIOLATION (K-S) -- ${sid} ${sm[1].toUpperCase()} single-verse ground without answering round]`,
        );
      }
      continue;
    }
    // (b) LINK BROKEN deciding on a single isolated verse alone
    const pm = clean.match(/^(D\d+\s+vs\.?\s+C\d+)\b(?:\([^)\n]*\)|[^:\n])*:\s*(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i);
    if (!pm) continue;
    const gPart = clean.slice(Math.max(0, clean.search(/\bGROUND\s*:/i)));
    if (/\b(?:standing\s+alone|by\s+itself\s+alone|single\s+verse\s+alone|isolated\s+verse)\b/i.test(drvStripQ(gPart))) {
      pushItem(
        'K-S',
        {
          side: pm[2].toUpperCase(),
          link: pm[1],
          pair: pm[1],
          line,
          why: `${pm[1]} LINK BROKEN decides on a single isolated verse alone (Commitment 3/8, Isaiah 28:10)`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-S) -- ${pm[1]} single-verse break]`,
      );
    }
  }

  // K-G3 on answered-witness collisions omitted (live Panel Payloads handles answered-witness
  // breaks via K-G4 only; avoids duplicate K-G3 + K-G4 on the same collision line -- P2-S3-2).

  // Wave AJ (`W-AJ-4`) + Wave AJ v3 (`F3`): full-pipeline 130-char `[L4]` enforcement
  // on initial judgments (`PANEL_JUDGING`, `PANEL_RESERVE_SUB`, `ALT_JUDGE`) INSIDE the layers ruling.
  // Scans EVERY non-audit line for `[L4]` / `DECIDES [L4]:` spans exceeding `L4_MAX_CHARS = 130`
  // (after stripping trailing meta footnotes via `stripL4TrailingMetaForLength`). Does NOT hardcode
  // `four_layer_ok: true` -- `K-L4LEN` flows through normal Enforcer grounding and `runCureEvaluate`
  // computes `four_layer_ok` dynamically via `checkEnforcerFourLayerSubstance` on the cured line.
  let l4LenSeq = 0;
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (
      !clean ||
      /^\[AUDIT\b/i.test(clean) ||
      !/\[L4\]/i.test(clean) ||
      /^FLOATING\s+\[L4\](?:\s+CHECK)?\s*:/i.test(clean) ||
      /^(?:[-\u2022]|\d+[.)])?\s*RULE\s*:/i.test(clean)
    ) {
      continue;
    }
    const spans = extractLineL4Spans(clean);
    const offending = spans.find(sp => sp.measured.length > JUDGE_L4_MAX_CHARS);
    if (!offending) continue;
    l4LenSeq++;
    const pairM = clean.match(/\b(D\d+\s+vs\.?\s+C\d+)\b/i);
    const headM = clean.match(
      /^(FORCED|WHICH\s+HOLDS|KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|RULING|ANSWER\s+CHECK)\b/i,
    );
    const label = pairM
      ? `${pairM[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase().replace(' VS ', ' vs ')} [L4] #${l4LenSeq}`
      : headM
        ? `${headM[1].replace(/\s+/g, ' ').toUpperCase()} [L4] #${l4LenSeq}`
        : `[L4] line #${l4LenSeq}`;
    pushItem(
      'K-L4LEN',
      {
        side: 'JUDGE',
        link: label,
        ...(pairM ? { pair: pairM[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase().replace(' VS ', ' vs ') } : {}),
        line: line.length <= 4000 ? line : line.slice(0, 4000),
        why: `K-L4LEN: [L4] is ${offending.measured.length} chars. ${JUDGE_L4_MAX_CHARS_RULE}`,
      },
      `[AUDIT v50: DEBATE RULE VIOLATION (K-L4LEN) -- ${label} is ${offending.measured.length} chars (> ${JUDGE_L4_MAX_CHARS})]`,
    );
  }

  // K-K (TRIAL, LIB[720] kkLines): KEYSTONE line with >=3-word reason carrying no grounding reference
  const KK_GROUND_RE = /\d+:\d+|\[?\b[CD]R[1-4]\b\]?|\bround\b|\bLINK\s+\d|\[L[1-4]\]|\b(?:answered|unanswered|refuted|refutes|withdrawn|withdrew|withdraws|conceded|concedes|pressed|witness\w*|GROUND|because|since|exhibit\w*|footing|premise|chain|verse|row)\b/i;
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    const km = clean.match(/^KEYSTONE\s*:\s*D(\d+)\s*(?:--|\u2014|-|:)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b\s*(?:--|\u2014|-|:)?\s*(.*)$/i);
    if (!km) continue;
    const rs = km[3].replace(/^[\s.\-\u2013\u2014:]+/, '').trim();
    if (rs.split(/\s+/).filter(Boolean).length >= 3 && !KK_GROUND_RE.test(rs)) {
      pushItem(
        'K-K',
        {
          side: 'DEFENDER',
          link: 'KEYSTONE',
          line,
          why: 'TRIAL K-K (LIB[720]): KEYSTONE reason carries no verse, round, link, layer, or grounding reference',
        },
        '[AUDIT v23: TRIAL K-K -- KEYSTONE line carries ungrounded reason]',
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 11. TRIAL RULES (all LIB[514] TRIAL rules recorded cleanly, stripped from LLM cure when cure_trial_resend=false)
  // ---------------------------------------------------------------------------

  // K-LB (TRIAL): unquoted [L1]/[L3] footing check on CR3/DR3 (REV50-4a/4b)
  const cr3Foot = rounds.CR3 ? extractUnquotedLayerFooting(rounds.CR3) : [];
  const dr3Foot = rounds.DR3 ? extractUnquotedLayerFooting(rounds.DR3) : [];
  if (cr3Foot.length >= 2 || dr3Foot.length >= 2) {
    marks.push(
      `[AUDIT v50: FOOTING CR3=${cr3Foot.join('+') || 'none'} DR3=${dr3Foot.join('+') || 'none'}]`,
    );
  }
  if (rounds.CR3 && cr3Foot.length < 2 && /LINK\s+\d+/i.test(rounds.CR3)) {
    pushItem('K-LB', {
      side: 'DEFENDER',
      link: 'CR3',
      line: `[CR3] exhibits ${cr3Foot.join('+') || 'no'} layer kind(s) (< 2)`,
      why: 'TRIAL K-LB: CR3 exhibits fewer than two prior layer kinds',
    });
  }
  if (rounds.DR3 && dr3Foot.length < 2 && /LINK\s+\d+/i.test(rounds.DR3)) {
    pushItem('K-LB', {
      side: 'CHALLENGER',
      link: 'DR3',
      line: `[DR3] exhibits ${dr3Foot.join('+') || 'no'} layer kind(s) (< 2)`,
      why: 'TRIAL K-LB: DR3 exhibits fewer than two prior layer kinds',
    });
  }

  // K-G9 (TRIAL): collision line missing -- POINT: P<n> when POINTS AT ISSUE exists (ASK 506)
  const hasPointsAtIssue = lines.some(l => /^POINTS\s+AT\s+ISSUE\b/i.test(l.replace(/[*_#`]+/g, '')));
  if (hasPointsAtIssue) {
    for (const line of lines) {
      const clean = line.replace(/[*_`]+/g, '').trim();
      const pm = clean.match(/^(D\d+\s+vs\.?\s+C\d+)\b(?:\([^)\n]*\)|[^:\n])*:\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i);
      if (pm && !/--\s*POINT\s*:\s*P\d+\b/i.test(clean)) {
        pushItem('K-G9', {
          side: 'JUDGE',
          link: pm[1],
          pair: pm[1],
          line,
          why: `TRIAL K-G9: collision line ${pm[1]} omits -- POINT: P<n> (ASK 506)`,
        });
      }
    }
  }

  // K-G10 (TRIAL): SILENCE: block missing when unanswered presses are counted
  const hasSilenceBlock = lines.some(l => /^SILENCE\s*:/i.test(l.replace(/[*_`]+/g, '')));
  if (!hasSilenceBlock && (dConc > 0 || cConc > 0)) {
    pushItem('K-G10', {
      side: 'JUDGE',
      link: 'SILENCE',
      line: 'SILENCE: block omitted despite counted premises',
      why: 'TRIAL K-G10: SILENCE: block missing from judgment',
    });
  }

  // K-G11 (TRIAL): SAME TEST: block missing when collision points exist
  const hasSameTestBlock = lines.some(l => /^SAME\s+TEST\s*:/i.test(l.replace(/[*_`]+/g, '')));
  if (!hasSameTestBlock && collisionGradeByPair.size > 0) {
    pushItem('K-G11', {
      side: 'JUDGE',
      link: 'SAME TEST',
      line: 'SAME TEST: block omitted despite graded collision points',
      why: 'TRIAL K-G11: SAME TEST: block missing from judgment',
    });
  }

  // K-S2 (TRIAL): secondary silence/absence phrasing outside GROUND:
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (/^(?:RESULT|KEYSTONE|WHICH\s+HOLDS)\s*:/i.test(clean) && RETIRED_STATING_VERSE_RE.test(drvStripQ(clean))) {
      pushItem('K-S2', {
        side: 'JUDGE',
        link: clean.split(':')[0].toUpperCase(),
        line,
        why: 'TRIAL K-S2: summary line uses retired stating-verse / silence phrasing',
      });
    }
  }

  // K-LXX (TRIAL, Wave AO `BUG-R35-4` + Wave AQ `BUG-R37-2` & Claude `W4-LXX-1`/`W4-LXX-2`):
  // Check EVERY sentence/clause mentioning Septuagint/LXX individually so:
  // - leading-negation declarations like `"No reading rests on the Septuagint."` (`sol #89173`) clear cleanly;
  // - `W4-LXX-1`: false-negative idioms `"no doubt"` / `"no question"` NEVER excuse affirmative LXX reliance;
  // - `W4-LXX-2`: refusal verbs (`refused`, `struck`, `rejected`, `barred`, etc.) MUST govern `Septuagint`/`LXX`
  //   as subject/object within the same clause rather than firing on an unrelated word on the same line.
  const LXX_REFUSAL_RE =
    /\b(?:(?:Septuagint|LXX)(?:\s+(?:rendering|translation|reading|text|bridge|footing|citation|appeal|reference|clause|wording|phrase|\([^)]{1,24}\))){0,2}\s+(?:is|are|was|were|remains?)\s+(?:not\s+(?:evidence|footing|admissible|binding|controlling|canonical|scripture|counted|cited|used|relied(?:\s+on)?|reported|found|present|offered|invoked|admitted)|inadmissible|barred|disregarded|struck|excluded|rejected|refused|of\s+no\s+weight|without\s+(?:weight|authority|footing|evidentiary\s+weight))|(?:Septuagint|LXX)(?:\s+(?:rendering|translation|reading|text|bridge|footing|citation|appeal|reference|clause|wording|phrase|\([^)]{1,24}\))){0,2}\s+(?:carries?|has|holds?|gets?|receives?)\s+(?:no|zero)\s+(?:evidentiary\s+)?(?:weight|footing|authority|standing)|(?:refus(?:e|ed|es|ing)|exclud(?:e|ed|es|ing)|reject(?:ed|s|ing)?|bar(?:red|s|ring)?|strik(?:e|es|ing)|struck|disregard(?:ed|s|ing)?|declin(?:e|ed|es|ing)|set(?:s|ting)?\s+aside|rul(?:e|ed|es|ing)\s+out)\s+(?:any\s+|all\s+|the\s+|every\s+)?(?:appeal\s+to\s+|reliance\s+on\s+|use\s+of\s+|citation\s+of\s+|reference\s+to\s+)?(?:the\s+)?(?:Septuagint|LXX)\b|(?:without|not)\s+(?:relying\s+on\s+|citing\s+|using\s+|appealing\s+to\s+|resting\s+on\s+|invoking\s+|counting\s+)?(?:the\s+)?(?:Septuagint|LXX)\b|(?:neither\s+side|no\s+side|no\s+party|neither\s+party|neither\s+debater)\s+(?:cites|cited|uses|used|(?:relies|relied)\s+on|(?:appeals|appealed)\s+to|(?:rests|rested)\s+on|invokes|invoked)\s+(?:the\s+)?(?:Septuagint|LXX)\b|(?:do|does|did|will|cannot|can\s+not|may|must)\s+not\s+(?:rely\s+on|rest\s+on|cite|use|appeal\s+to|invoke|count|accept|admit|follow)\s+(?:the\s+)?(?:Septuagint|LXX)\b)/i;
  const LXX_NEG_DECL_RE =
    /\b(?:no\s+(?!(?:doubt|question|wonder|surprise|less|more|matter|longer|other\s+than)\b)(?:[a-z0-9'.:-]+\s+){0,8}(?:rests?|relies?|relied|depends?|depended|turns?|turned|stands?|stood|draws?|drew|appeals?|appealed|cites?|cited|uses?|used|invokes?|invoked|builds?|built|is\s+based|is\s+built|is\s+founded|is\s+grounded|comes?|came)\s+(?:on|upon|to|from)\s+(?:the\s+)?(?:Septuagint|LXX)\b|no\s+(?!(?:doubt|question|wonder|surprise|less|more|matter|longer|other\s+than)\b)[^!?\n;,]{0,65}\b(?:Septuagint|LXX)\b[^!?\n;,]{0,65}\b(?:reported|cited|used|found|present|relied|offered|advanced|footing|bridge|claim|error|issue|reading|carries|support|weight|grounds?|authority|evidence|appeal|reliance|citation|translation|rendering)\b|no\s+(?:appeal|reliance|citation|use|footing|basis|ground|support|evidence|reference|bridge|reading|weight|authority)\s+(?:to|on|upon|in|from|of)\s+(?:the\s+)?(?:Septuagint|LXX)\b|(?:0|zero|none\s+of)\s+(?:the\s+)?(?:Septuagint|LXX)\b)/i;
  // Wave AQ (`DEF-WAQ-2`): abbreviation-safe sentence/clause splitter (never splits on `.` after
  // Bible/citation abbreviations like `Isa. 7:14`, `v. 14`, `cf.`, `e.g.`, or before digits/lowercase).
  const LXX_ABBREV_RE =
    /\b(?:vv?|ch|chs|cf|vs|e\.g|i\.e|et|al|gen|exod|ex|lev|num|deut|josh|judg|sam|kgs|chr|neh|esth|ps|psa|prov|eccl|isa|jer|lam|ezek|dan|hos|obad|mic|nah|hab|zeph|hag|zech|mal|matt|mt|mk|lk|jn|rom|cor|gal|eph|phil|col|thess|tim|phlm|heb|jas|pet|rev|st|dr|mr|mrs|no)$/i;
  const splitLxxClauses = (line: string): string[] => {
    const out: string[] = [];
    for (const seg of line.split(/[!?;]+/)) {
      let cur = '';
      for (let idx = 0; idx < seg.length; idx++) {
        const ch = seg[idx];
        cur += ch;
        if (ch !== '.') continue;
        const rest = seg.slice(idx + 1);
        // True sentence break ONLY when `.` is followed by whitespace + uppercase sentence start
        // and NOT preceded by a known citation/book abbreviation.
        if (/^\s+["'\u201c\u2018(\[]?[A-Z]/.test(rest) && !LXX_ABBREV_RE.test(cur.slice(0, -1).trim())) {
          out.push(cur.slice(0, -1).trim());
          cur = '';
        }
      }
      if (cur.trim()) out.push(cur.trim());
    }
    return out;
  };
  const lxxClauses = lines
    .filter(l => /\b(?:Septuagint|LXX)\b/i.test(l))
    .flatMap(l => splitLxxClauses(l))
    .filter(c => /\b(?:Septuagint|LXX)\b/i.test(c));
  if (lxxClauses.some(c => !LXX_REFUSAL_RE.test(c) && !LXX_NEG_DECL_RE.test(c))) {
    pushItem('K-LXX', {
      side: 'JUDGE',
      link: 'LXX',
      line: 'Judgment references Septuagint/LXX without refusing it',
      why: 'TRIAL K-LXX: Septuagint/LXX is inadmissible under Commitment 12',
    });
  }

  // K-FC & K-FF (TRIAL): FORCED line missing FAILS: quote or GROUND: layers
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (!/^FORCED(?:\s*\([^)]*\))?\s*:/i.test(clean)) continue;
    if (!/\bFAILS\s*:\s*["\u201c]/i.test(clean)) {
      pushItem('K-FC', {
        side: 'JUDGE',
        link: 'FORCED FAILS',
        line,
        why: 'TRIAL K-FC: FORCED line omits quoted FAILS: segment',
      });
    }
    if (!/\bGROUND\s*:/i.test(clean) || countFootingLayerKinds(clean).length < 1) {
      pushItem('K-FF', {
        side: 'JUDGE',
        link: 'FORCED GROUND',
        line,
        why: 'TRIAL K-FF: FORCED line omits GROUND: layer footing',
      });
    }
  }

  // K-UNX & K-UNX-A (TRIAL, LIB[452, 3460] unxAcFail): UNEXHIBITED premise without naming missing layer
  const unxAcFail = (tx: string, ref: string, rk: string): boolean => {
    if (!tx || !ref || !rk) return false;
    const rf = ref.replace(/\s+/g, '\\s+').replace(/\./g, '\\.');
    const re = new RegExp(
      `^[\\s>*_-]*ANSWER\\s+CHECK\\s*:?[\\s*_]*${rf}(?!\\s*[-\\u2013]?\\d)(?![0-9])[\\s*_]*--\\s*\\[?\\s*${rk}\\s*\\]?(?![A-Za-z0-9])`,
      'i',
    );
    let f = 0;
    let m = 0;
    for (const l of tx.split('\n')) {
      if (!re.test(l)) continue;
      const i = l.search(/--\s*ANSWER\s*:/i);
      if (i < 0) continue;
      const g = l.slice(i + 2).match(/--\s*\**\s*([A-Z]{3,})\b/);
      if (!g) continue;
      if (g[1] === 'MEETS') m++;
      else if (g[1] === 'MISSES' || g[1] === 'FAILS') f++;
    }
    return f > 0 && m === 0;
  };
  if (dConcLine && extractCountedUnexhibitedPremiseNums(dConcLine).length > 0 && !/\[L[1-4]\]|\b(?:layer|footing|unanswered|both\s+not\s+stated)\b/i.test(dConcLine)) {
    const dRefs = [...dConcLine.matchAll(/\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+)\b/g)].map(m => m[1]);
    const acFailedAll = dRefs.length > 0 && dRefs.every(rf => ['CR2', 'CR3', 'CR4'].some(rk => unxAcFail(judgeText, rf, rk)));
    pushItem('K-UNX', {
      side: 'DEFENDER',
      link: 'CONCEDED LINKS',
      line: dConcLine,
      why: 'TRIAL K-UNX: UNEXHIBITED premise counted without naming missing layer or unanswered press',
    });
    if (cr3Foot.length >= 2 && !acFailedAll) {
      pushItem('K-UNX-A', {
        side: 'DEFENDER',
        link: 'CONCEDED LINKS',
        line: dConcLine,
        why: 'TRIAL K-UNX-A: premise counted UNEXHIBITED while CR3 exhibits >= 2 layers without STATEMENT naming missing layer (pkgU72)',
      });
    }
  }

  // K-W (TRIAL): withdrawal/concession mention without Commitment 10 form
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (/\b(?:withdrew|withdrawn|conceded\s+earlier)\b/i.test(clean) && !/\b(?:STANDS\s+WITHOUT\s+IT|CONCEDED|REASSERTED\s+IN|NOT\s+HELD|CONTRADICTION\s*--)\b/i.test(clean)) {
      pushItem('K-W', {
        side: 'JUDGE',
        link: 'WITHDRAWAL',
        line,
        why: 'TRIAL K-W: withdrawal noted without Commitment 10 form (STANDS WITHOUT IT / CONCEDED / REASSERTED IN / NOT HELD)',
      });
      break;
    }
  }

  // C4-RENUM & C4-PRESS (TRIAL): close-round renumbering or crediting DR4 new press
  if (rounds.DR4 && /\[DR4\]/i.test(judgeText)) {
    if (/\brenumber(?:ed|ing)\b/i.test(judgeText)) {
      pushItem('C4-RENUM', {
        side: 'CHALLENGER',
        link: 'DR4',
        line: 'Judgment references renumbered close-round links',
        why: 'TRIAL C4-RENUM: close-round renumbering flagged',
      });
    }
    // Wave T v3 (`BUG-TS17-8`): evaluate C4-PRESS line-by-line so CITATION CHECK dismissals
    // explicitly noting a `[DR4]` new press is not counted / excluded / supplies no evidence
    // do not falsely trip `C4-PRESS`, while genuinely credited `[DR4]` new presses still fire.
    const hasCreditedDr4Press = lines.some(rawL => {
      const cl = rawL.replace(/[*_`]+/g, '').trim();
      if (/PRESSED\s+WITH[^.\n]*\[DR4\]/i.test(cl)) return true;
      if (/\[DR4\][^.\n]*new\s+press/i.test(cl)) {
        if (
          /\b(?:not\s+counted|is\s+not\s+counted|supplies?\s+no\s+evidence|disregarded|excluded|carries?\s+no\s+weight|no\s+evidence)\b/i.test(
            cl,
          )
        ) {
          return false;
        }
        return true;
      }
      return false;
    });
    if (hasCreditedDr4Press) {
      pushItem('C4-PRESS', {
        side: 'CHALLENGER',
        link: 'DR4',
        line: 'Judgment credits a new press from challenger close [DR4]',
        why: 'TRIAL C4-PRESS: challenger close [DR4] may not press new witnesses (ruling 377)',
      });
    }
  }

  // K-CMTL (TRIAL): RULING card RULE: line missing quoted commitment text
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (/^RULE\s*:\s*Commitment\s+\d+/i.test(clean) && !/["\u201c][^"\u201d]{6,}["\u201d]/.test(clean)) {
      pushItem('K-CMTL', {
        side: 'JUDGE',
        link: 'RULING RULE',
        line,
        why: 'TRIAL K-CMTL: RULING card RULE: line omits quoted accepted commitment line',
      });
    }
  }

  // K-AG (TRIAL): agreement/posture reference fault
  if (/\b(?:posture\s+not\s+accepted|refuse\s+commitment)\b/i.test(judgeText)) {
    pushItem('K-AG', {
      side: 'JUDGE',
      link: 'AGREEMENT',
      line: 'Posture agreement fault detected in judgment',
      why: 'TRIAL K-AG: posture commitment agreement fault',
    });
  }

  // K-ML (TRIAL): multi-link collision line combining >1 defender link on one line
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    const mlM = clean.match(/^(D\d+)\s*(?:,|and|&|\/)\s*(D\d+)\s+vs\.?\s+(C\d+)/i);
    if (mlM) {
      pushItem('K-ML', {
        side: 'JUDGE',
        link: `${mlM[1]} vs ${mlM[3]}`,
        pair: `${mlM[1].toUpperCase()} vs ${mlM[3].toUpperCase()}`,
        line,
        why: 'TRIAL K-ML: multi-link collision line combines multiple defender links on one line',
      });
    }
  }

  // K-RUD (TRIAL): UNDERDETERMINED collision line without quotes from both sides
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    const um = clean.match(/^(D\d+\s+vs\.?\s+C\d+)\b[^:\n]*:\s*UNDERDETERMINED\b/i);
    if (um) {
      const qs = [...clean.matchAll(/["\u201c][^"\u201d]{12,}["\u201d]/g)];
      if (qs.length < 2) {
        pushItem('K-RUD', {
          side: 'JUDGE',
          link: um[1],
          pair: um[1],
          line,
          why: `TRIAL K-RUD: ${um[1]} UNDERDETERMINED carries fewer than 2 quoted passages from the two sides`,
        });
      }
    }
  }

  // K-GLS (TRIAL): truncated lexicon gloss (`...` inside [L2] gloss quote)
  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '').trim();
    if (/\[L2\]/i.test(clean) && /["\u201c][^"\u201d]*(?:\.\.\.|\u2026)[^"\u201d]*["\u201d]/.test(clean)) {
      pushItem('K-GLS', {
        side: 'JUDGE',
        link: 'GLOSS',
        line,
        why: 'TRIAL K-GLS: [L2] lexicon gloss trimmed with ellipsis (Commitment 7)',
      });
      break;
    }
  }

  // K-L2 (TRIAL): unbound [L2] Strong's/lexicon tags in judgment
  const l2Audit = auditL2VerseBinding(judgeText);
  if (l2Audit.unbound_count > 0) {
    pushItem('K-L2', {
      side: 'JUDGE',
      link: 'L2 BINDING',
      line: `${l2Audit.unbound_count} unbound [L2] tag(s) in judgment without cited verse`,
      why: `TRIAL K-L2: ${l2Audit.unbound_count} [L2] tag(s) not bound to a cited verse`,
    });
  }

  // K-RUL (TRIAL forward coverage) + LIVE K-SC reverse contradiction check on RULING cards
  const rulingLinesRaw = lines.filter(l => /^RULING\s*(?:--|\u2014|\u2013|:)/i.test(l.replace(/[*_`]+/g, '')));
  const rulingHeaders = rulingLinesRaw.map(l => l.replace(/[*_`]+/g, '').toUpperCase());
  for (const colId of brokenCollisionIds) {
    const covered = rulingHeaders.some(h => h.includes(colId.toUpperCase()));
    if (!covered) {
      pushItem('K-RUL', {
        side: 'JUDGE',
        link: colId,
        line: `Deciding broken collision ${colId} has no five-line RULING card (Commitment 11)`,
        why: `TRIAL K-RUL: missing RULING -- ${colId} card`,
      });
    }
  }

  // Reverse check (LIVE K-SC): stale RULING card contradicting COLLISION POINTS or CONCEDED LINKS
  // Wave BC (`WALL-15923 1(b)`): fail closed when `CONCEDED LINKS: N` yields fewer parsed premise
  // numbers than declared `N` (`parsed.size < declaredCount`) so truncated/corrupted lines never
  // emit false `K-SC` / `K-RECHK` "while CONCEDED LINKS spares Premise X" findings (`TS51 1519 sol`).
  const readDeclaredConceded = (ln: string | undefined): number | null => {
    const m = ln ? ln.replace(/[*_`]+/g, '').match(/CONCEDED\s+LINKS\s*:\s*(\d+)/i) : null;
    return m ? Number(m[1]) : null;
  };
  const defDeclaredConc = readDeclaredConceded(dConcLine);
  const chalDeclaredConc = readDeclaredConceded(cConcLine);
  const defCountedPrems = new Set<number>(dConcLine ? extractCountedPremiseNumsFromLine(dConcLine) : []);
  const chalCountedPrems = new Set<number>(cConcLine ? extractCountedPremiseNumsFromLine(cConcLine) : []);
  if (Array.isArray(J?.counted_premises_defender)) {
    for (const n of J.counted_premises_defender) if (Number.isInteger(Number(n))) defCountedPrems.add(Number(n));
  }
  if (Array.isArray(J?.counted_premises_challenger)) {
    for (const n of J.counted_premises_challenger) if (Number.isInteger(Number(n))) chalCountedPrems.add(Number(n));
  }
  const defCountComplete = defDeclaredConc === null || defCountedPrems.size >= defDeclaredConc;
  const chalCountComplete = chalDeclaredConc === null || chalCountedPrems.size >= chalDeclaredConc;

  for (const rLine of rulingLinesRaw) {
    const rClean = rLine.replace(/[*_`]+/g, '').trim();
    const rm = rClean.match(/^RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(.+)$/i);
    if (!rm) continue;
    const subj = rm[1].trim();
    const rGrade = rm[2].trim().replace(/\s+/g, ' ').toUpperCase();

    // 1. Stale RULING -- [P<n>, | P<n> (] [Collision|Pair] D<i> vs C<j> -- DEFENDER/CHALLENGER LINK BROKEN contradicting non-broken collision line
    const colSubj = subj.match(/^(?:P\d+(?:,\s*|\s*\(\s*|\s+))?(?:(?:Collision|Pair)\s+)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (colSubj && (rGrade.includes('DEFENDER LINK BROKEN') || rGrade.includes('CHALLENGER LINK BROKEN'))) {
      const pairId = `${colSubj[1].toUpperCase()} vs ${colSubj[2].toUpperCase()}`;
      const actualGrade = collisionGradeByPair.get(pairId.toUpperCase());
      const rulingBroken = rGrade.includes('DEFENDER LINK BROKEN')
        ? 'DEFENDER LINK BROKEN'
        : 'CHALLENGER LINK BROKEN';
      if (actualGrade && actualGrade !== rulingBroken) {
        pushItem(
          'K-SC',
          {
            side: rulingBroken.startsWith('DEFENDER') ? 'DEFENDER' : 'CHALLENGER',
            link: `RULING ${pairId}`,
            pair: pairId,
            line: rLine,
            why: `Stale RULING card grades ${pairId} as ${rulingBroken} while COLLISION POINTS grades ${pairId} as ${actualGrade}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- stale RULING card ${pairId} ${rulingBroken} contradicts COLLISION POINTS ${actualGrade}]`,
        );
      }
      continue;
    }

    // 2. Stale RULING -- Premise N (<side>) / <side> Premise N / Premise N against the <side> -- UNEXHIBITED/CONCEDED
    const premSubjA = subj.match(/^Premise\s+(\d+)\s*\(\s*(defender|challenger)\s*\)/i);
    const premSubjB = subj.match(/^(defender|challenger)\s+Premise\s+(\d+)\b/i);
    const premSubjC = subj.match(/^Premise\s+(\d+)\s+against\s+the\s+(defender|challenger)\b/i);
    const premNum = premSubjA
      ? Number(premSubjA[1])
      : premSubjB
        ? Number(premSubjB[2])
        : premSubjC
          ? Number(premSubjC[1])
          : null;
    const premSideRaw = premSubjA ? premSubjA[2] : premSubjB ? premSubjB[1] : premSubjC ? premSubjC[2] : null;
    if (
      premNum !== null &&
      premSideRaw &&
      /\b(?:UNEXHIBITED|CONCEDED)\b/.test(rGrade) &&
      !/\b(?:SPARED|VOID)\b/.test(rGrade)
    ) {
      const side: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(premSideRaw) ? 'DEFENDER' : 'CHALLENGER';
      const hasSideLine = side === 'DEFENDER' ? Boolean(dConcLine) && defCountComplete : Boolean(cConcLine) && chalCountComplete;
      const countedSet = side === 'DEFENDER' ? defCountedPrems : chalCountedPrems;
      if (hasSideLine && !countedSet.has(premNum)) {
        pushItem(
          'K-SC',
          {
            side,
            link: `RULING ${side} Premise ${premNum}`,
            premise: premNum,
            line: rLine,
            why: `Stale RULING card marks ${side} Premise ${premNum} ${rGrade} while ${side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} spares Premise ${premNum}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- stale RULING card ${side} Premise ${premNum} ${rGrade} contradicts spared premise]`,
        );
      }
    }
  }

  // K-KJV (TRIAL): verify KJV quotes in judgment when kjvMap is available (`NEW-TS2-4` tightened regex;
  // Wave AY `BUG-R45-3`: skip `CITATION CHECK:` exclusion reports where judges quote debaters' flagged
  // misquotes solely to mark them `NOT COUNTED`).
  if (opts.kjvMap) {
    const seenKjv = new Set<string>();
    let inCitationCheckBlock = false;
    for (const rawLine of rawLines) {
      const strippedLead = rawLine.replace(/[*_`]+/g, '').trim();
      const isBulletOrIndent = /^(?:[-\u2022>*]|\d+[.)])\s+/.test(strippedLead) || /^\s{2,}\S/.test(rawLine);
      const cleanLine = strippedLead.replace(/^(?:[-\u2022>*]|\d+[.)])\s+/, '').trim();
      if (/^CITATION\s+CHECK(?:\s*(?:\[L[1-4]\]|GLOSSES|CLOSE))?\s*:/i.test(cleanLine)) {
        inCitationCheckBlock = true;
        continue;
      }
      if (inCitationCheckBlock) {
        if (!cleanLine) {
          inCitationCheckBlock = false;
          continue;
        }
        if (
          !isBulletOrIndent &&
          /^(?:(?:#+\s*)?(?:D\d+\s+vs\.?\s+C\d+|ANSWER\s+CHECK|KEYSTONE|WHICH\s+HOLDS|RESULT|FINAL|EXCLUSIVITY|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|POINTS\s+AT\s+ISSUE|TALLY|RULING|CONTRADICTIONS|SILENCE|SAME\s+TEST|OUT-OF-ROUND|PREMISE\s+ITEMIZATION)\b)/i.test(
            cleanLine,
          )
        ) {
          inCitationCheckBlock = false;
        } else {
          continue;
        }
      }
      if (
        /^\[(?:CR|DR)[1-4]\]/i.test(cleanLine) &&
        /\b(?:NOT\s+COUNTED|words\s+of\b|differs\s+from)\b/i.test(cleanLine)
      ) {
        continue;
      }
      KJV_AUDIT_QUOTED_VERSE_RE.lastIndex = 0;
      let qm: RegExpExecArray | null;
      while ((qm = KJV_AUDIT_QUOTED_VERSE_RE.exec(rawLine)) !== null) {
        const openQuote = qm[5];
        // Guard against closing straight quote inside an already-open quoted string (e.g. `id=72117`)
        if (openQuote === '"') {
          const priorStraight = (rawLine.slice(0, qm.index).match(/"/g) || []).length;
          if (priorStraight % 2 === 1) continue;
        }
        const book = qm[1];
        const ch = Number(qm[2]);
        const v1 = Number(qm[3]);
        const v2 = qm[4] ? Math.min(v1 + 11, Number(qm[4])) : v1;
        const ref = `${normRef(book, ch, v1)}${v2 > v1 ? `-${v2}` : ''}`;
        const quote = qm[6].trim();
        let kjvText = '';
        for (let v = v1; v <= v2; v++) {
          const t = lookupKjv(opts.kjvMap, normRef(book, ch, v));
          if (t) kjvText = kjvText ? `${kjvText} ${t}` : t;
        }
        if (!kjvText) continue;
        const dedupKey = `${ref}|${quote.slice(0, 40).toLowerCase()}`;
        if (seenKjv.has(dedupKey)) continue;
        seenKjv.add(dedupKey);
        if (!kjvMatchesQuote(quote, kjvText)) {
          pushItem('K-KJV', {
            side: 'JUDGE',
            link: `KJV QUOTE ${ref}`,
            line: `[${ref}] "${quote.slice(0, 120)}" differs from 1611 KJV`,
            why: `TRIAL K-KJV: quote for ${ref} does not match 1611 KJV text`,
          });
        }
      }
    }
  }

  // K-P (TRIAL), K-R (TRIAL), & K-AC-MISS (LIVE, Wave BG BUG-TS55-2):
  // Pressed-witness checks and ANSWER CHECK ledger completeness when ledger metadata is provided
  if (Array.isArray(opts.pressedWitnesses) && opts.pressedWitnesses.length > 0) {
    const acComp = checkAnswerCheckLedgerCompleteness(lines, opts.pressedWitnesses);
    if (!acComp.ok) {
      const allMissing = acComp.missing_refs.join(', ');
      const flaggedLine =
        acComp.catchall_lines[0] ||
        `ANSWER CHECK coverage: ${acComp.written_ac_lines} line(s) for ${acComp.ledger_entries} PRESSED-WITNESS LEDGER entries (${acComp.missing_refs.length}/${acComp.ledger_unique_refs} unique ledger verses missing)`;
      const reasonParts: string[] = [];
      if (acComp.catchall_lines.length > 0) {
        reasonParts.push('collapsed multiple PRESSED-WITNESS LEDGER verses into a catch-all ANSWER CHECK line');
      }
      if (acComp.missing_refs.length > 0) {
        reasonParts.push(
          `missing individual ANSWER CHECK lines for ${acComp.missing_refs.length}/${acComp.ledger_unique_refs} ledger verse(s): ${allMissing}`,
        );
      }
      pushItem('K-AC-MISS', {
        side: 'JUDGE',
        link: 'ANSWER CHECK LEDGER',
        line: flaggedLine,
        why: `K-AC-MISS: ${reasonParts.join('; ')}. Write one individual ANSWER CHECK: <Book Ch:V> -- [<round>] -- MEANS: ... -- ANSWER: ... -- MEETS|MISSES|FAILS line for EVERY verse in the PRESSED-WITNESS LEDGER (never group witnesses under a catch-all line).`,
      });
    }
    const refLines = lines
      .filter(l => /^REFERENCE\s*:/i.test(l.replace(/[*_`]+/g, '')))
      .map(l => l.replace(/[*_`]+/g, ''));
    for (const pw of opts.pressedWitnesses) {
      if (pw.status === 'PROVEN BY REFERENCE') {
        const hasRefLine = refLines.some(rl => rl.toLowerCase().includes(pw.ref.toLowerCase()));
        if (!hasRefLine) {
          pushItem('K-R', {
            side: pw.side,
            link: `Premise ${pw.premise} ${pw.ref}`,
            premise: pw.premise,
            line: `Premise ${pw.premise}: ${pw.ref} is PROVEN BY REFERENCE (${pw.refRound || 'prior round'}) with no REFERENCE: line`,
            why: 'TRIAL K-R: missing REFERENCE: confirmation line for PROVEN BY REFERENCE press',
          });
        }
      } else if (pw.status === 'UNPROVEN') {
        const countedOnUnproven = lines.some(l => {
          const c = l.replace(/[*_`]+/g, '');
          return (
            new RegExp(`\\bPremise\\s+${pw.premise}\\b[^\\n]*\\bUNEXHIBITED\\b`, 'i').test(c) &&
            c.toLowerCase().includes(pw.ref.toLowerCase())
          );
        });
        if (countedOnUnproven) {
          pushItem('K-P', {
            side: pw.side,
            link: `Premise ${pw.premise} ${pw.ref}`,
            premise: pw.premise,
            line: `Premise ${pw.premise} counted UNEXHIBITED on UNPROVEN press ${pw.ref} (ruling 398)`,
            why: 'TRIAL K-P: premise counted on an UNPROVEN press',
          });
        }
      }
    }
  }

  // K-G2 (record-only mark): CITATION CHECK line absent when prompt asked for it
  if (opts.askedCitationCheck && !/^[ \t]*(?:#+[ \t]*|[-\u2022][ \t]*)?CITATION\s+CHECK\b/im.test(judgeText.replace(/[*_`]+/g, ''))) {
    marks.push('[AUDIT v50: CITATION CHECK LINE ABSENT (K-G2); recorded, not counted as a violation.]');
  }

  const liveCount = items.filter(it => enfLive(it)).length;
  const trialCount = items.length - liveCount;

  return {
    items,
    marks,
    live_count: liveCount,
    trial_count: trialCount,
    b7_hits: b7Hits.length,
    l2_unbound: l2Audit.unbound_count,
  };
}

/**
 * Applies `CHANGE TO:`, `RESTATED:`, `CORRECTED COUNT:`, `CORRECTED STANDING:`, and
 * `CORRECTED RESULT:` rewrites from a judge's cure reply to `rawText` so downstream
 * `runParseJudgment()` reads the cured judgment rather than stale pre-cure lines.
 */
export function applyCureReplyEdits(
  rawText: string,
  cureReplyText: string,
  items: CureRuleItemLike[],
): { text: string; applied_count: number; notes: string[] } {
  const reply = String(cureReplyText || '').replace(/\\n/g, '\n');
  const rawInput = String(rawText || '');
  // Wave AH (`v0.44.0`, Run 29 SEV-1 `grok 1454` minified-JSON `verdict_raw` wipe):
  // unwrap JSON-encoded `reasoning` BEFORE running line-level edits (`sbApply`, `pairRx`, `headRx`,
  // `K-CON`, `K-TALLY`) so a single-line minified JSON judgment (`{"verdict_tag":...,"reasoning":"...\n..."}`)
  // is edited cleanly line-by-line instead of replacing the entire 39 KB JSON blob with 1 line.
  const auditTrailMatch = rawInput.match(/(\n\n\[AUDIT v[\s\S]*)$/);
  const auditTrail = auditTrailMatch ? auditTrailMatch[1] : '';
  const bodyInput = auditTrail ? rawInput.slice(0, rawInput.length - auditTrail.length) : rawInput;
  const parsedInput = krulText(bodyInput);
  const hasJsonWrapper = Boolean(parsedInput.J && typeof parsedInput.J.reasoning === 'string');
  let text = hasJsonWrapper ? parsedInput.T : bodyInput;
  let appliedCount = 0;
  const notes: string[] = [];
  const isSafeSingleLineTarget = (matched: string | undefined): boolean =>
    Boolean(matched && matched.length <= 4000 && !/^\s*\{\s*"verdict_tag"\s*:/i.test(matched));

  // WALL-15099 V1 + N2: separate K-TALLY from non-tally items.
  // When `items` contains ONLY K-TALLY, skip Steps 1-3 completely and run ONLY verified Step 4
  // so a tally cure can NEVER rewrite collision, KEYSTONE, RESULT, CLAUSE, STANDING, CONCEDED LINKS,
  // or WHICH HOLDS lines. Even in mixed sets, K-TALLY items/lines NEVER enter Steps 1-3.
  const itemList = Array.isArray(items) ? items : [];
  const hasKTally = itemList.some(it => String(it?.rule || '').toUpperCase() === 'K-TALLY');
  const nonTallyItems = itemList.filter(it => String(it?.rule || '').toUpperCase() !== 'K-TALLY');
  const kTallyItemNums = new Set<number>();
  itemList.forEach((it, i) => {
    if (String(it?.rule || '').toUpperCase() === 'K-TALLY') kTallyItemNums.add(i + 1);
  });

  if (nonTallyItems.length > 0) {
    // 1. Apply any structured `SENDBACK`/`ITEM` `CHANGE TO:` lines via sbApply (non-tally items ONLY, N2)
    const parsedSb = parseSendBackReply(reply);
    const sbChanges: SendBackItemSpec[] = [];
    for (const [sid, entry] of Object.entries(parsedSb)) {
      if (entry.ans === 'CHANGE' && entry.to) {
        const idx = Number(sid.replace(/\D+/g, '')) - 1;
        const indexedItem = Number.isInteger(idx) && idx >= 0 ? itemList[idx] : undefined;
        if (indexedItem && String(indexedItem.rule || '').toUpperCase() === 'K-TALLY') {
          continue;
        }
        const targetItem =
          indexedItem ||
          nonTallyItems.find(
            it => it.line && entry.to.toLowerCase().includes(String(it.link || '').toLowerCase()),
          );
        if (targetItem?.line && String(targetItem.rule || '').toUpperCase() !== 'K-TALLY') {
          sbChanges.push({
            sid,
            line: String(targetItem.line),
            rule: String(targetItem.rule || 'K-B'),
            ans: 'CHANGE',
            to: entry.to,
          });
        }
      }
    }
    if (sbChanges.length > 0) {
      const res = sbApply(text, sbChanges);
      if (res.applied.length > 0) {
        text = res.T1;
        appliedCount += res.applied.length;
        notes.push(`Applied ${res.applied.length} structured cure CHANGE TO rewrite(s)`);
      }
    }

    // 2. Apply direct `CHANGE TO: <replacement>` or `RESTATED: <replacement>` lines by head match
    //    (skipping any K-TALLY-tagged or K-TALLY ITEM-indexed line, skipping pure tally lines, and
    //    restricting untagged replacements strictly to pairs/headers explicitly named by a sent
    //    non-tally item per WALL-15104 N-a & WALL-15125 Fix 2 -- ZERO rule-kind head grants).
    const allowedPairs = new Set<string>();
    const allowedHeads = new Set<string>();
    const normPairKey = (s: string): string => s.replace(/\s+vs\.?\s+/i, ' VS ').toUpperCase().trim();
    const headNameRe =
      /^(KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|WHICH\s+HOLDS)\b/i;
    const lineHeadRe =
      /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*\s*(?:RULING\s*(?:--|\u2014|\u2013)\s*)?(KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|WHICH\s+HOLDS)\s*(?::|--|\u2014|\u2013|\b$)/i;
    for (const it of nonTallyItems) {
      const pairHay = [it?.pair, it?.link, it?.line].filter(Boolean).map(String).join(' ');
      for (const pm of pairHay.matchAll(/\b(D\d+\s+vs\.?\s+C\d+)\b/gi)) {
        allowedPairs.add(normPairKey(pm[1]));
      }
      const linkStr = String(it?.link || '').replace(/[*_`]+/g, '').trim();
      const linkHeadM = linkStr.match(headNameRe);
      if (linkHeadM) {
        allowedHeads.add(linkHeadM[1].replace(/\s+/g, ' ').toUpperCase());
      }
      for (const seg of String(it?.line || '').split(/\r?\n/)) {
        const lineHeadM = seg.match(lineHeadRe);
        if (lineHeadM) {
          allowedHeads.add(lineHeadM[1].replace(/\s+/g, ' ').toUpperCase());
        }
      }
    }

    const replyLines = reply.split('\n').map(l => l.replace(/[*_`]+/g, '').trim()).filter(Boolean);
    const isKTallyTaggedLine = (rl: string): boolean => {
      if (/^(?:CURED\s*(?:--|:|\|\|)?\s*)?K-TALLY\b/i.test(rl)) return true;
      const im = rl.match(/^(?:ITEM|SENDBACK)\s*#?\s*(\d+)\b/i);
      if (im && kTallyItemNums.has(Number(im[1]))) return true;
      return false;
    };
    for (const rl of replyLines) {
      if (isKTallyTaggedLine(rl)) continue;
      // Wave AJ (`W-AJ-3`): expand Step 2 matching to cover all live judge cure rewrite headers:
      // 1) `[K-RULE (...):] CHANGE TO[:] <payload>` / `RESTATED[:] <payload>` (colon optional)
      // 2) `CHANGE -- K-<RULE>[,|:] <payload>` (Run 31 `sol 85530`: `CHANGE -- K-SU, WHICH HOLDS: DEFENDER...`)
      // 3) `[K-<RULE> (...):] CURED[:|--] <payload>` (Run 31 `chatgpt 85594`: `CURED: D6 vs C4: UNDERDETERMINED...`)
      // 4) Standalone collision pair or allowed head line (`D6 vs C4 (Matthew 1:20): UNDERDETERMINED...` from `grok 85453`)
      const mChangeTo = rl.match(
        /^(?:(?:[A-Z0-9-]+\s*(?:\([^)]*\))?\s*(?::|--|\u2014|\u2013|\|\|)?\s*)?(?:CHANGE\s+TO|RESTATED))\s*(?::|--|\u2014|\u2013|\|\|)?\s*(.+)$/i,
      );
      const mChangeK = rl.match(
        /^CHANGE\s*(?:--|\u2014|\u2013|:)\s*K-[A-Z0-9-]+(?:\s*\([^)]*\))?\s*(?:,|:|--|\u2014|\u2013)\s*(.+)$/i,
      );
      const mCured = rl.match(
        /^(?:K-[A-Z0-9-]+(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*)?CURED\s*(?::|--|\u2014|\u2013)\s*(.+)$/i,
      );
      const mStandalone = rl.match(
        /^((?:D\d+\s+vs\.?\s+C\d+(?:\s*\([^)]*\))?\s*:\s*(?:UNDERDETERMINED|STANDS|HOLDS|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|LINK\s+BROKEN|BROKEN|SPLIT)\b|(?:KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|WHICH\s+HOLDS)\s*:).+)$/i,
      );
      const rawRep = (
        mChangeTo?.[1] ||
        mChangeK?.[1] ||
        mCured?.[1] ||
        mStandalone?.[1] ||
        ''
      ).trim();
      const replacement = rawRep.replace(/^REGRADE\s*:\s*/i, '').trim();
      if (!replacement || isPureTallyLine(replacement)) continue;

      // Match collision pair, KEYSTONE, RESULT, CLAUSE, CONCEDED LINKS, STANDING (ONLY if targeted by a sent item)
      const pairM = replacement.match(/^(D\d+\s+vs\.?\s+C\d+)\b/i);
      if (pairM) {
        const pairKey = normPairKey(pairM[1]);
        if (!allowedPairs.has(pairKey)) continue;
        const pairPat = pairM[1].replace(/\s+vs\.?\s+/i, '\\s+vs\\.?\\s+');
        // Wave AH (`v0.44.0`, Run 29 `grok 1454`): prefer line-leading collision line (`D1 vs C1 ...`)
        // over `POINTS AT ISSUE` (`P1: D1 vs C1 ...`), and refuse to replace any oversized (>4000c)
        // or minified JSON (`{"verdict_tag"`) line so a single-line regex can NEVER wipe a judgment.
        const pairLineRx = new RegExp(`^\\s*(?:[-\\u2022*]|\\d+[.)])?\\s*[*_\`]*${pairPat}\\b[^\\n]*$`, 'im');
        const pairFallbackRx = new RegExp(`^[^\\n]*${pairPat}\\b[^\\n]*$`, 'im');
        const activePairRx = pairLineRx.test(text) ? pairLineRx : pairFallbackRx;
        const pairMatched = text.match(activePairRx);
        if (pairMatched && isSafeSingleLineTarget(pairMatched[0])) {
          // Wave AS (`BUG-R39-3`, Run 39 `spark 1487`): normalize bare `D2 vs C5 UNDERDETERMINED`
          // cure rewrites to preserve the original colon, verse parens, and `-- POINT: P<n>` token
          // so downstream `LINK TALLY` / `TALLY TOTAL` / `RULING` sync recomputes cleanly.
          let cleanedRep = collapseDuplicateGroundMarkers(replacement);
          const barePairM = cleanedRep.match(
            /^(D\d+\s+vs\.?\s+C\d+)\s+(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b(.*)$/i,
          );
          if (barePairM) {
            const origVerseM = pairMatched[0].match(/^[^:\n]*?(\([^)\n]{3,80}\))\s*:/);
            const versePart = origVerseM ? ` ${origVerseM[1]}` : '';
            const tailPart = (barePairM[3] || '').trim();
            cleanedRep = `${barePairM[1]}${versePart}: ${barePairM[2].replace(/\s+/g, ' ').toUpperCase()}${tailPart ? ` ${tailPart}` : ''}`;
          }
          const origPointM = pairMatched[0].match(/--\s*POINT\s*:\s*(P\d+)\b/i);
          if (origPointM && !/\bPOINT\s*:\s*P\d+\b/i.test(cleanedRep)) {
            const ptTok = `-- POINT: ${origPointM[1].toUpperCase()}`;
            if (/\s--\s*GROUND\s*:/i.test(cleanedRep)) {
              cleanedRep = cleanedRep.replace(/\s--\s*GROUND\s*:/i, ` ${ptTok} -- GROUND:`);
            } else {
              cleanedRep = `${cleanedRep.trimEnd()} ${ptTok}`;
            }
          }
          text = text.replace(activePairRx, cleanedRep);
          appliedCount++;
          notes.push(`Cure replaced ${pairM[1]}`);
        }
        continue;
      }

      const headM = replacement.match(
        /^(KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|WHICH\s+HOLDS)\s*:/i,
      );
      if (headM) {
        const headNorm = headM[1].replace(/\s+/g, ' ').toUpperCase();
        if (!allowedHeads.has(headNorm)) continue;
        const headKey = headM[1].replace(/\s+/g, '\\s+');
        const lineRx = new RegExp(`^\\s*[*_\`]*${headKey}\\s*:[^\\n]*$`, 'im');
        const headMatched = text.match(lineRx);
        if (headMatched && isSafeSingleLineTarget(headMatched[0])) {
          text = text.replace(lineRx, replacement);
          appliedCount++;
          notes.push(`Cure replaced ${headNorm}`);
        }
      }
    }

    // 2b. Apply verified `K-L4LEN` tightened `[L4]` replacements in place (`W-AJ-4a` + `DEF-WAJ-1`):
    // Handles `>600c` collision lines (e.g. Run 31 `judgment_1459_sol.txt` 1,313c `D6 vs C4` line)
    // AND curly quotes (`\u201c..\u201d`), typographic apostrophes (`\u2019`), and bold `**[L4]**`.
    const normForL4Match = (s: string): string =>
      String(s || '')
        .replace(/[*_`]+/g, '')
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
    // Wave BC (`BUG-R51-2`): keep `rawL4SpanRe` stop boundaries aligned 1:1 with `extractLineL4Spans`
    // (`Premise \d+:`, `;\s*Premise`, `RULING`, `CONCEDED LINKS`, `OPEN:`) so in-place `K-L4LEN`
    // splicing can never overwrite subsequent premises on a multi-premise line.
    const rawL4SpanRe =
      /((?:[*_`]*DECIDES\s+)?[*_`]*\[L4\][*_`]*\s*:?\s*)(?:(["\u201c])([^"\u201d\n]+)(["\u201d])|((?:(?!(?:\s*(?:--|\u2014|\u2013)\s*[*_`]*?(?:FROM|MEETS|WHY\s+IT\s+FAILS|POINT|GROUND|BASIS|CARRIED\s+BY|FAILS|ANSWER|PRESSED|MEANS|OPEN)[*_`]*\s*:|(?<=[.!?])\s+[*_`]*OPEN[*_`]*\s*:|\s*;\s*[*_`]*Premise\b|\s+[*_`]*Premise\s+\d+[*_`]*\s*:|\s+[*_`]*(?:CHALLENGER\s+)?CONCEDED\s+LINKS[*_`]*\s*:|\s+[*_`]*RULING[*_`]*\s*(?:--|\u2014|\u2013|:)|\s*\||\s*[*_`]*\[L[1-4]\])).)+))/gi;
    const l4LenItems = nonTallyItems.filter(
      it => String(it?.rule || '').toUpperCase() === 'K-L4LEN' && (!it.status || String(it.status).toUpperCase() === 'CURED'),
    );
    const textLines = text.split('\n');
    for (const it of l4LenItems) {
      const respSrc = String((it as { response_line?: string }).response_line || '').replace(
        /^(?:[-\u2022>]\s*|\d+[.)]\s*)?(?:(?:CURED|CHANGE(?:\s+TO)?|RESTATED)\s*(?:--|\u2014|\u2013|:|\|\|)?\s*)?K-L4LEN(?:\s*\([^)\n]*\))?\s*(?::|--|\|\||\u2014|\u2013)\s*/i,
        '',
      );
      const tightSpans = extractLineL4Spans(respSrc).filter(sp => sp.measured.length <= JUDGE_L4_MAX_CHARS);
      if (tightSpans.length === 0) continue;
      const origLine = String(it.line || '').trim();
      // Wave BE (`BUG-TS52-3`): never target or splice into a `RULE:` citation line.
      const isRuleQuoteLine = (ln: string): boolean =>
        /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULE[*_`]*\s*:/i.test(String(ln || ''));
      if (isRuleQuoteLine(origLine)) continue;
      const origSpans = extractLineL4Spans(origLine).filter(sp => sp.measured.length > JUDGE_L4_MAX_CHARS);
      const oldSpanNorm = origSpans.length > 0 ? normForL4Match(origSpans[0].raw) : '';
      const origLineNorm = normForL4Match(origLine);
      const newSpan = tightSpans[0].measured;

      const targetIdx = textLines.findIndex(ln => {
        if (!isSafeSingleLineTarget(ln) || isRuleQuoteLine(ln)) return false;
        if (oldSpanNorm && (ln.includes(origSpans[0].raw) || normForL4Match(ln).includes(oldSpanNorm))) return true;
        if (origLineNorm && origLineNorm.length >= 24 && normForL4Match(ln).startsWith(origLineNorm.slice(0, 120))) {
          return extractLineL4Spans(ln).some(sp => sp.measured.length > JUDGE_L4_MAX_CHARS);
        }
        return false;
      });
      if (targetIdx < 0) continue;
      const targetLine = textLines[targetIdx];
      let replacedLine: string | null = null;
      if (origSpans.length > 0 && targetLine.includes(origSpans[0].raw)) {
        replacedLine = targetLine.replace(origSpans[0].raw, newSpan);
      } else {
        let didReplace = false;
        const candidate = targetLine.replace(
          rawL4SpanRe,
          (full, pfx: string, qOpen: string | undefined, qBody: string | undefined, qClose: string | undefined, bareBody: string | undefined, offset: number) => {
            if (didReplace) return full;
            const beforeRaw = targetLine.slice(0, offset);
            const tagOnly = pfx.replace(/[*_`]+/g, '');
            if (!/DECIDES/i.test(tagOnly) && isInlineProseL4Mention(beforeRaw, qBody ?? bareBody ?? '')) {
              return full;
            }
            const rawBody = qBody !== undefined ? qBody : bareBody || '';
            const normBody = normForL4Match(rawBody);
            const matchesOld =
              (oldSpanNorm && (normBody === oldSpanNorm || normBody.includes(oldSpanNorm))) ||
              stripL4TrailingMetaForLength(normBody).length > JUDGE_L4_MAX_CHARS;
            if (!matchesOld) return full;
            didReplace = true;
            if (qOpen && qClose) {
              return `${pfx}${qOpen}${newSpan}${qClose}`;
            }
            return `${pfx}${newSpan}`;
          },
        );
        if (didReplace && candidate !== targetLine) {
          replacedLine = candidate;
        }
      }
      if (replacedLine !== null) {
        textLines[targetIdx] = replacedLine;
        text = textLines.join('\n');
        appliedCount++;
        notes.push(`Cure tightened K-L4LEN (${String(it.link || 'L4')})`);
      }
    }

    // 3. Apply `CORRECTED STANDING: <SIDE> <STANDING>` and `CORRECTED COUNT: <SIDE> <N>`
    //    Wave AN v3 (`AN-8`): also recognize rule-prefixed forms (e.g. `K-G7 (DEFENDER OOR COUNTED): CORRECTED COUNT: DEFENDER 2`)
    //    and combined single-line `CORRECTED COUNT ... -- CORRECTED STANDING ...` forms.
    const RULE_PFX_STRIP_RE =
      /^(?:[-\u2022>]\s*|\d+[.)]\s*)?(?:(?:CURED|CHANGE(?:\s+TO)?|RESTATED)\s*(?:--|\u2014|\u2013|:|\|\|)?\s*)?(?:K|E)-[A-Z0-9-]+(?:\s*\([^)\n]*\))?\s*(?::|--|\|\||\u2014|\u2013)\s*/i;
    for (const rl of replyLines) {
      if (isKTallyTaggedLine(rl)) continue;
      const bodyRl = rl.replace(RULE_PFX_STRIP_RE, '');
      const cs = bodyRl.match(
        /^(?:CORRECTED\s+COUNT\s*:[^\n]*?(?:--|\u2014|\u2013|;|\|\|)\s*)?CORRECTED\s+STANDING\s*:\s*(DEFENDER|CHALLENGER)\s+(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN)\b/i,
      );
      if (cs) {
        const sideWord = cs[1].toUpperCase() === 'DEFENDER' ? 'DEFENSE' : 'CHALLENGE';
        const newStand = cs[2].toUpperCase();
        const rx = new RegExp(
          `^(\\s*[*_\`]*${sideWord}\\s+STANDING\\s*:\\s*)(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN)\\b`,
          'im',
        );
        if (rx.test(text)) {
          text = text.replace(rx, `$1${newStand}`);
          appliedCount++;
          notes.push(`Cure synced ${sideWord} STANDING -> ${newStand}`);
        }
      }
      const cc = bodyRl.match(
        /^(?:CORRECTED\s+STANDING\s*:[^\n]*?(?:--|\u2014|\u2013|;|\|\|)\s*)?CORRECTED\s+COUNT\s*:\s*(DEFENDER|CHALLENGER)\s+(\d+)\b/i,
      );
      if (cc) {
        const prefix = cc[1].toUpperCase() === 'DEFENDER' ? 'CONCEDED\\s+LINKS' : 'CHALLENGER\\s+CONCEDED\\s+LINKS';
        const newN = cc[2];
        const rx = new RegExp(`^(\\s*[*_\`]*${prefix}\\s*:\\s*)\\d+\\b`, 'im');
        if (rx.test(text)) {
          text = text.replace(rx, `$1${newN}`);
          appliedCount++;
          notes.push(`Cure synced ${cc[1].toUpperCase()} CONCEDED LINKS -> ${newN}`);
        }
      }
    }

    // 3b. Wave BI (`BUG-TS57-3`): when a `K-V` item is cured by withdrawing/regrading a `VOID`
    //     ruling (`NOT VOID` / `SPARED` / `SUPPORTED` / `NARROWED` without `VOID stands`), update
    //     any rendered `Premise <N>: VOID` marker in the saved judgment idempotently so published
    //     judgments (e.g. TS57 `Sol 1536` Premise 4) never retain stale `Premise <N>: VOID`.
    const kvCuredItems = nonTallyItems.filter(
      it =>
        String(it?.rule || '').toUpperCase() === 'K-V' &&
        (!it.status || String(it.status).toUpperCase() === 'CURED'),
    );
    if (kvCuredItems.length > 0) {
      const voidStandsRe = /\b(?:VOID(?:\s+ruling)?|voiding(?:\s+ruling)?|ruling)\s+stands\b/i;
      const kvWithdrawnRe = /\b(?:NOT\s+VOID|SPARED|SUPPORTED|NARROWED)\b/i;
      for (const kv of kvCuredItems) {
        const resp = String((kv as { response_line?: string }).response_line || reply);
        const unquotedResp = resp.replace(/["\u201c][^"\u201d\n]*["\u201d]/g, ' ');
        if (!kvWithdrawnRe.test(unquotedResp) || voidStandsRe.test(unquotedResp)) continue;
        const premM =
          String(kv.link || '').match(/\b(?:Premise\s*|P)(\d+)\b/i) ||
          String(kv.why || '').match(/\bPremise\s+(\d+)\b/i) ||
          String(kv.line || '').match(/\bPremise\s+(\d+)\b/i);
        if (!premM) continue;
        const pNum = premM[1];
        const premVoidRe = new RegExp(
          `(\\bPremise\\s+${pNum}\\b(?:\\s*\\([^)\\n]{0,40}\\))?\\s*(?::|--|\\u2014|\\u2013)\\s*)(VOID\\b)(?!\\s*\\(cured\\s+K-V)`,
          'gi',
        );
        const nextText = text.replace(premVoidRe, '$1NOT VOID (cured K-V; superseded original VOID)');
        if (nextText !== text) {
          text = nextText;
          appliedCount++;
          notes.push(`Cure updated K-V Premise ${pNum}: VOID -> NOT VOID`);
        }
      }
    }
  }

  // 4. Apply verified K-CON confirmed closing-contradiction updates (`BUG-TS23-8c` + Wave AA v2 `WALL-15483 F1/F2`):
  // Strictly within existing Commitment 10 (Option 1): ONLY run on `CURED` K-CON items (never `UNCURED`),
  // require `!hasNotHeldForm` on quote-stripped text, guard all acceptance/retraction tokens against negation
  // and quotation marks, and ONLY record/replace `CONTRADICTIONS: NONE FOUND` with the confirmed
  // `CONTRADICTION -- <SIDE> ...` line (NEVER synthetically increment `CONCEDED LINKS` or inject
  // `"BROKEN BY A CONFIRMED CLOSING CONTRADICTION"` -- link counts remain strictly the judge's own grade).
  const kconLiveItems = (items || []).filter(
    it =>
      String(it?.rule || '').toUpperCase() === 'K-CON' &&
      (!it.status || String(it.status).toUpperCase() === 'CURED'),
  );
  if (kconLiveItems.length > 0) {
    const kconReplyLines = reply
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);
    const stripQuotedSpans = (s: string) =>
      s
        .replace(/["\u201c][^"\u201d\n]*["\u201d]/g, ' ')
        .replace(/'[^'\n]{2,}'/g, ' ');
    const negatedAcceptRx =
      /\b(?:do\s+not|does\s+not|did\s+not|will\s+not|cannot|can't|won't|never|neither|not|no|without)\s+(?:\w+\s+){0,4}(?:retract(?:ed|ion)?|broken|conceded|withdrawn|accepted|contradiction)\b/i;
    const positiveAcceptRx = /\b(?:retract(?:ed)?|link\s+broken|broken|conceded|withdrawn|accepted)\b/i;
    for (const kc of kconLiveItems) {
      const sideUp = String(kc.side || (/CHALLENGER/i.test(String(kc.link || '')) ? 'CHALLENGER' : 'DEFENDER')).toUpperCase();
      const linkNumM = String(kc.link || '').match(/\b(?:LINK\s+|[DC])(\d+)\b/i);
      const linkNum = linkNumM ? linkNumM[1] : null;
      const linkTag = `${sideUp === 'DEFENDER' ? 'D' : 'C'}${linkNum || '1'}`;
      const relevantReplyLines = kconReplyLines.filter(rl => {
        if (/\bK-CON\b/i.test(rl) || /\bCONTRADICTION\b/i.test(rl)) return true;
        if (linkNum && new RegExp(`\\b(?:LINK\\s+${linkNum}|${linkTag})\\b`, 'i').test(rl)) return true;
        return false;
      });
      if (relevantReplyLines.length === 0) continue;
      // F1: if ANY relevant line answers `NOT HELD` (outside quotes), never write a confirmed CONTRADICTION line
      const hasNotHeldForm = relevantReplyLines.some(rl => /\bNOT\s+HELD\b/i.test(stripQuotedSpans(rl)));
      if (hasNotHeldForm) continue;

      const replyConLine = kconReplyLines.find(rl =>
        new RegExp(`^\\s*[*_\`]*CONTRADICTION\\s*(?:--|\\u2014|\\u2013)\\s*${sideUp}\\b`, 'i').test(rl),
      );
      const hasExplicitAcceptance =
        Boolean(replyConLine) ||
        relevantReplyLines.some(rl => {
          const unq = stripQuotedSpans(rl);
          return positiveAcceptRx.test(unq) && !negatedAcceptRx.test(unq);
        });
      if (!hasExplicitAcceptance) continue;

      // F2 (Commitment 10 Option 1) + FIX A (WALL-15485): record/replace `CONTRADICTIONS: NONE FOUND` ONLY --
      // NEVER mutate CONCEDED LINKS, and emit exact served `CONTRADICTION -- <SIDE> -- EARLIER (...) -- LATER (...)`
      // form matching `JUDGE_CONTRADICTION_LINE_RE` (LINK <n> strictly AFTER `LATER (...)`).
      const er = String(kc.earlier_round || (sideUp === 'DEFENDER' ? 'CR2' : 'DR2')).toUpperCase();
      const cr = String(kc.closing_round || (sideUp === 'DEFENDER' ? 'CR4' : 'DR4')).toUpperCase();
      const eq = String(kc.earlier_q || '').trim();
      const cq = String(kc.closing_q || '').trim();
      const canonicalReplyConLine =
        replyConLine &&
        new RegExp(
          `CONTRADICTION\\s*(?:--|\\u2014|\\u2013)\\s*${sideUp}\\s*(?:--|\\u2014|\\u2013)\\s*EARLIER\\s*\\(`,
          'i',
        ).test(replyConLine)
          ? replyConLine
          : null;
      const synthConLine =
        canonicalReplyConLine ||
        (eq && cq
          ? `CONTRADICTION -- ${sideUp} -- EARLIER (${er}, "${eq}") -- LATER (${cr}, "${cq}") -- LINK ${linkNum || '1'}`
          : replyConLine || `CONTRADICTION -- ${sideUp} -- LINK ${linkNum || '1'}`);
      if (/^\s*[*_`]*CONTRADICTIONS\s*:\s*NONE\s+FOUND\b[^\n]*$/im.test(text)) {
        text = text.replace(/^\s*[*_`]*CONTRADICTIONS\s*:\s*NONE\s+FOUND\b[^\n]*$/im, `CONTRADICTIONS: ${synthConLine}`);
        appliedCount++;
        notes.push(`Cure replaced CONTRADICTIONS: NONE FOUND for K-CON (${sideUp} ${linkTag})`);
      } else if (
        !new RegExp(`CONTRADICTION\\s*(?:--|\\u2014|\\u2013)\\s*${sideUp}\\b`, 'i').test(text)
      ) {
        text = `${text.trimEnd()}\nCONTRADICTIONS: ${synthConLine}`;
        appliedCount++;
        notes.push(`Cure appended confirmed K-CON CONTRADICTION (${sideUp} ${linkTag})`);
      }
    }
  }

  // 5. Apply verified K-TALLY cure updates (full ROUND TALLY rewrite or targeted P<n>/TALLY TOTAL/FINAL edit)
  // only when deterministic checkKTally passes on the merged text (`WALL-15093 G6` + `WALL-15099 V1`).
  if (hasKTally) {
    const mergedT = mergeRevisedTallyForCureCheck(text, reply);
    if (mergedT !== text && checkKTally(mergedT, { allowMissingForLegacy: false }).ok) {
      text = mergedT;
      appliedCount++;
      notes.push('Cure applied verified ROUND TALLY update');
    }
  }

  // 6. Wave BG (`BUG-TS55-2`): Apply K-AC-MISS cure updates (strip catch-all ANSWER CHECK lines and
  // splice individual ANSWER CHECK: lines from the judge's cure reply into the ANSWER CHECK block).
  const hasKAcMiss = itemList.some(it => String(it?.rule || '').toUpperCase() === 'K-AC-MISS');
  if (hasKAcMiss) {
    const replyAcLines: string[] = [];
    for (const rawLn of reply.split('\n')) {
      let cleaned = rawLn.trim().replace(/^[*_`>\-\u2022]+\s*/, '');
      cleaned = cleaned.replace(/^(?:(?:ITEM\s+\d+|SENDBACK\s+\d+)\s*(?:--|:|\|)\s*)?(?:CHANGE\s+TO|RESTATED)\s*:\s*/i, '').trim();
      if (!/^ANSWER\s+CHECK\s*:/i.test(cleaned)) continue;
      if (ANSWER_CHECK_CATCHALL_RE.test(cleaned)) continue;
      replyAcLines.push(cleaned);
    }
    if (replyAcLines.length > 0) {
      const existingLines = text.split('\n');
      const filteredLines = existingLines.filter(ln => {
        const c = ln.replace(/[*_`]+/g, '').trim();
        return !(/^ANSWER\s+CHECK\s*:/i.test(c) && ANSWER_CHECK_CATCHALL_RE.test(c));
      });
      const existingSet = new Set(filteredLines.map(ln => ln.replace(/[*_`]+/g, '').trim().toLowerCase()));
      const toInsert = replyAcLines.filter(ln => !existingSet.has(ln.toLowerCase()));
      const strippedCatchall = filteredLines.length < existingLines.length;
      if (toInsert.length > 0 || strippedCatchall) {
        let insertIdx = -1;
        for (let idx = filteredLines.length - 1; idx >= 0; idx--) {
          if (/^[*_`]*ANSWER\s+CHECK\s*:/i.test(filteredLines[idx].trim())) {
            insertIdx = idx + 1;
            break;
          }
        }
        if (insertIdx >= 0) {
          filteredLines.splice(insertIdx, 0, ...toInsert);
        } else {
          const impIdx = filteredLines.findIndex(ln => /^\s*[*_`#]*(?:IMPOSED\s*:|ROUND\s+TALLY|LINK\s+TALLY)/i.test(ln));
          if (impIdx >= 0) {
            filteredLines.splice(impIdx, 0, ...toInsert);
          } else {
            filteredLines.push(...toInsert);
          }
        }
        text = filteredLines.join('\n');
        appliedCount++;
        notes.push(`Cure applied K-AC-MISS (${toInsert.length} individual ANSWER CHECK line(s) added${strippedCatchall ? ', catch-all removed' : ''})`);
      }
    }
  }

  // Wave Q (`BUG-TS14-1`): sweep untouched pass-1 / non-CHANGE-TO K-SU collision lines so duplicate
  // `GROUND:` markers are collapsed idempotently before send-back/persist.
  const swept = sweepDuplicateGroundMarkersInText(text);
  const sweptChanged = swept !== text;
  if (sweptChanged) {
    text = swept;
    notes.push('Swept duplicate GROUND: markers on collision lines');
  }

  if (appliedCount === 0 && !sweptChanged) {
    return { text: rawInput, applied_count: 0, notes };
  }
  return { text: text + auditTrail, applied_count: appliedCount, notes };
}

// ============================================================================
// Wave 3: Full Verbatim K-LYR / pkgLAY (LIB[3497]) & rechk2024 / K-CNT (LIB[613, 1562])
// ============================================================================

export interface PkgLayFinding {
  kind:
    | 'STANDS-L1'
    | 'STANDS-FIT'
    | 'UND-SIDES'
    | 'ADVERSE-COL'
    | 'ADVERSE-AC'
    | 'ADVERSE-PREM'
    | 'KEYSTONE'
    | 'RESULT';
  trial: boolean;
  adv?: boolean;
  forced?: boolean;
  nocol?: boolean;
  side: string;
  link: string;
  pair?: string;
  line: string;
  why: string;
}

const LAY_REF_SRC = '((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d{1,3}:\\d{1,3})';
const LAY_QR_RE = /"[^"\n]{1,}?"|\u201c[^\u201d\n]{1,}?\u201d/g;
const LAY_LBL_RE = /\bD\d+\s+vs\.?\s+C\d+\b/i;
const LAY_ADV_RK_RE = /\b(?:DEFENDER\s+WINS|CHALLENGER\s+WINS|BROKEN|PARTIAL)\b/i;
const LAY_DERIVED_RE = /derived by the engine|derived after the send-back|\brecomputed\b|recomputed after the cure|BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i;
const LAY_UNANS_RE = /\b(?:unanswered|not answered|no answer|never answered|not named)\b|\(\s*Commitment\s+5\s*\)/i;
const LAY_ECBF_RE = /\bno\s+footing\b|\bfails?\s+(?:the\s+)?footing\b|\bfooting\s+(?:is\s+)?(?:missing|borrowed|unexhibited|absent)\b|\(pkgECB\)/i;

function layNorm(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/\\+"/g, '"')
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/\[(?:l[1-4]|[cd]r[1-4])\]/g, ' ')
    .replace(/[\[\]]/g, '')
    .replace(/'/g, '')
    .replace(/[^a-z0-9\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function layOwn(t: unknown): string {
  return layNorm(
    String(t || '')
      .replace(/[*_`]+/g, '')
      .replace(LAY_QR_RE, m => (m.length >= 10 ? ' | ' : m)),
  );
}

function layLookupKjv(
  kjvMap: Map<string, string> | Record<string, string> | null | undefined,
  ref: string,
): string | null {
  if (!kjvMap) return null;
  const norm = ref.replace(/\s+/g, ' ').trim();
  const candidates = [norm, norm.toLowerCase(), norm.replace(/^Psalm /i, 'Psalms '), norm.replace(/^Psalm /i, 'Psalms ').toLowerCase()];
  if (kjvMap instanceof Map) {
    for (const c of candidates) {
      const hit = kjvMap.get(c);
      if (hit) return hit;
    }
    return null;
  }
  for (const c of candidates) {
    const hit = kjvMap[c];
    if (hit) return hit;
  }
  return null;
}

function layQuoteMatchesKjv(quote: string, verseText: string): boolean {
  const vn = ' ' + layNorm(verseText) + ' ';
  const parts = String(quote || '')
    .split(/\.\.\.|\u2026/)
    .map(p => layNorm(p))
    .filter(p => p.split(' ').filter(Boolean).length >= 2);
  if (!parts.length) return false;
  return parts.every(p => vn.includes(' ' + p + ' '));
}

function layTags(l: string, n: 1 | 2 | 3): string[] {
  const o: string[] = [];
  const re = new RegExp('[\\[(]L' + n + '[\\])]\\s*' + LAY_REF_SRC, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(l))) o.push(m[1].replace(/\s+/g, ' '));
  const seg = String(l || '')
    .split(new RegExp('[\\[(]L' + n + '[\\])]', 'i'))
    .slice(1);
  for (const s of seg) {
    const h = s.split(
      /\[(?:L[1-4])\]|\(\s*L[1-4]\s*\)|--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY IT FAILS|POINT|CARRIED BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\n/i,
    )[0];
    const rr = new RegExp(LAY_REF_SRC, 'g');
    let r: RegExpExecArray | null;
    while ((r = rr.exec(h))) o.push(r[1].replace(/\s+/g, ' '));
  }
  if (n === 1) {
    const b = new RegExp(
      LAY_REF_SRC + '(?:\\s*[,:;)]?\\s*(?:"[^"\\n]{4,500}"|\u201c[^\u201d\\n]{4,500}\u201d))?\\s*[\\[(]L1[\\])]',
      'g',
    );
    let mb: RegExpExecArray | null;
    while ((mb = b.exec(l))) {
      const pre = l.slice(Math.max(0, mb.index - 8), mb.index);
      if (!/[\[(]L[2-4][\])]\s*$/i.test(pre)) o.push(mb[1].replace(/\s+/g, ' '));
    }
  }
  return [...new Set(o)];
}

function layCheckL1(
  line: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): { ok: boolean; s: 'COUNTED' | 'UNVERIFIABLE' | 'NOT COUNTED' | 'MISSING' } {
  const l1Refs = layTags(line, 1);
  const allRefs = [...new Set([...String(line || '').matchAll(new RegExp(LAY_REF_SRC, 'g'))].map(m => m[1].replace(/\s+/g, ' ')))];
  const refs = l1Refs.length ? l1Refs : /[\[(]L1[\])]/i.test(line) ? allRefs : [];
  const qs = [
    ...String(line || '')
      .replace(/\\+"/g, '"')
      .matchAll(
        /"([^"\n]{1,400})"|\u201c([^\u201d\n]{1,400})\u201d|(?<![A-Za-z])'((?:[^'\n]|'(?=[A-Za-z])){1,400}?)'(?![A-Za-z])|\u2018((?:[^\u2019\n]|\u2019(?=[A-Za-z])){1,400}?)\u2019(?![A-Za-z])/g,
      ),
  ]
    .map(m => m[1] || m[2] || m[3] || m[4] || '')
    .filter(q => q.length >= 4);
  if (!refs.length || !qs.length) {
    const hasL1ViaFooting = countFootingLayerKinds(line).includes('[L1]') && qs.length > 0;
    if (!hasL1ViaFooting) return { ok: false, s: 'MISSING' };
  }
  const hasMap =
    kjvMap instanceof Map ? kjvMap.size > 0 : Boolean(kjvMap && Object.keys(kjvMap).length > 0);
  if (!hasMap) return { ok: true, s: 'UNVERIFIABLE' };

  const checkRefs = refs.length ? refs : allRefs;
  let checkedAny = false;
  for (const rf of checkRefs) {
    const vt = layLookupKjv(kjvMap, rf);
    if (!vt) continue;
    checkedAny = true;
    if (qs.some(q => layQuoteMatchesKjv(q, vt))) return { ok: true, s: 'COUNTED' };
  }
  if (!checkedAny) return { ok: true, s: 'UNVERIFIABLE' };
  return { ok: false, s: 'NOT COUNTED' };
}

function layCheckL2(line: string): { ok: boolean; why?: string } {
  if (!/[\[(]L2[\])]/i.test(line)) return { ok: false, why: 'no [L2]' };
  const segs = String(line || '')
    .split(/(?=[\[(]L2[\])])/i)
    .slice(1);
  const hasWord = segs.some(seg => {
    const head = seg.split(/[\[(]L[134][\])]|--\s*(?:DECIDES|POINT)\b|\n/i)[0];
    return (
      /\b[GH]\d{1,5}\b/i.test(head) ||
      /\b(?:Hebrew|Greek|Aramaic)\b/i.test(head) ||
      /[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(head) ||
      /[a-z]{3,24}\s*\([^)\n]{2,80}\)/i.test(head)
    );
  });
  return hasWord ? { ok: true } : { ok: false, why: 'its [L2] names no Hebrew or Greek word' };
}

function layL3HasQuote(line: string): boolean {
  const segs = String(line || '')
    .split(/(?=[\[(]L3[\])])/i)
    .slice(1);
  return segs.some(s => {
    const h = s.split(/\[L[124]\]|\(\s*L[124]\s*\)|--\s*DECIDES/i)[0];
    return /["\u201c][^"\u201d\n]{4,}["\u201d]|(?<![A-Za-z])['\u2018](?!s\b|S\b|\s)(?:[^'\u2018\u2019\n]|['\u2019](?=[A-Za-z])){4,}?['\u2019](?![A-Za-z])/.test(
      h,
    );
  });
}

const RULING_421_ABSENCE_RE =
  /\b(?:scripture,\s*read\s+precept\s+upon\s+precept,\s*does\s+not\s+give|the\s+quoted\s+(?:1611\s+)?rows,\s*read\s+together(?:\s+line\s+upon\s+line)?,\s*do\s+not\s+give)\b/i;

/**
 * Wave AM Stage 2 (`#13`/`#28` + Operator Item 5): Single 1:1 synchronized table of barred
 * `[L4]` restatement / both-readings phrases. EVERY prompt list (`BARRED_L4_PHRASES_TEXT`)
 * and EVERY validator check (`L4_BAR_RESTATEMENT_RES`) derives directly from this exact array
 * so prompts and code match both ways. Scoped strictly to `[L4]` (never scans `OPEN:` under `#25`).
 */
export const BARRED_L4_PHRASE_ENTRIES: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  {
    label: '"does not establish/defeat/refute a break/chain/premise/claim/reading/verdict/standing" / "does not break/overturn/compel" / "neither ... nor ... establish" / "does not make ... contradict/necessary/incompatible"',
    pattern: /\b(?:do(?:es)?\s+not|did\s+not|cannot|can't)\s+(?:by\s+itself\s+|itself\s+)?(?:establish(?:es|ed|ing)?\s+(?:[a-z0-9'-]+\s+){0,4}(?:break|broken|chain|failure|failures|premise|premises|claim|claims|reading|readings|position|positions|conclusion|conclusions|verdict|result|concession|concessions|collapse|standing|defense|challenge|defender|challenger|override|refutation)|(?:defeat|refute)\s+(?:[a-z0-9'-]+\s+){0,3}(?:break|broken|chain|failure|failures|premise|premises|claim|claims|reading|readings|position|positions|conclusion|conclusions|verdict|result|standing|defense|challenge|defender|challenger)|break|overturn|compel|make\b[^.;]{1,80}\b(?:contradict|necessary|incompatible))\b|\bneither\b[^.;]{1,90}\bnor\b[^.;]{1,90}\bestablish(?:es|ed|ing)?\b/i,
  },
  {
    label: '"without establishing/showing/proving/requiring"',
    pattern: /\bwithout\s+(?:[^.;,]{0,60}\bor\s+)?(?:establishing|showing(?:\s+that)?|proving(?:\s+that)?|requiring)\b/i,
  },
  {
    label: '"leaves room for / leaves it/the point/this open/disputed/unsettled"',
    pattern: /\bleav(?:e|es|ing)\s+(?:room\s+for|(?:it|the\s+point|this)\s+(?:disputed|open|unsettled))\b/i,
  },
  {
    label: '"fits both / accommodates both / accounts for both / both readings remain possible/open/compatible / both affirm / both ... while differing"',
    pattern: /\b(?:fits?\s+both|both\s+(?:[a-z-]+\s+){0,3}(?:can\s+)?(?:still\s+)?fit(?:s)?|both\s+(?:still\s+)?affirm(?:s)?|both\s+(?:(?:links?|sides?|chains?|claims?|readings?|positions?|accounts?|parties?|views?)\s+)?(?:(?:can|may|could)\s+(?:still\s+)?|to\s+)affirm(?:s)?|both\s+(?:links?|sides?|chains?|claims?|readings?|positions?)\s+(?:still\s+)?affirm(?:s)?|accommodat(?:e|es|ed|ing)\s+(?:both\b|[^.;]{1,95}\bas\s+well\s+as\b)|account(?:s|ed|ing)?\s+for\s+both\s+(?:readings?|sides?|links?|claims?|accounts?|views?|positions?|constructions?|interpretations?)|both\s+(?:readings?|sides?|views?|positions?|accounts?|interpretations?|links?|constructions?)\s+(?:remain|stay|are|stand)\s+(?:possible|open|viable|compatible|supported|available|tenable|unsettled|disputed)|both\s+(?:(?:sides?|links?|chains?|claims?|readings?|accounts?|views?|positions?)\s+)?(?:put|hold|accept|share|agree|retain|allow|support|keep|adopt|acknowledge)\b[^.;]{1,120}\bwhile\s+(?:differing|disagreeing|disputing|contesting|dividing))\b/i,
  },
  {
    label: '"neither reading is excluded / not excluded by / excludes/fixes/rules out/settles/decides/establishes/proves/compels/eliminates neither / to the exclusion of the other / viable or plausible alternative rather than exclusion / rather than excluding"',
    pattern: /\b(?:neither\s+(?:reading|side|link|claim|chain|account|view|position|interpretation|construction)\s+(?:is|are|can\s+be)\s+(?:excluded|ruled\s+out|refuted|broken|defeated)|not\s+excluded\s+by\s+(?:the\s+)?(?:[a-z0-9'-]+\s+){0,3}(?:rows?|verses?|passages?|texts?|witnesses?|evidence|record)|(?:fix(?:es)?|exclud(?:e|es)|rul(?:e|es)\s+out|settl(?:e|es)|decid(?:e|es)|establish(?:es)?|prov(?:e|es)|compel(?:s)?|eliminat(?:e|es))\s+neither|to\s+the\s+exclusion\s+of\s+the\s+other|(?:substantial|viable|plausible)\s+alternative\s+rather\s+than\s+(?:a\s+)?(?:demonstrated|proven|textual)\s+exclusion|rather\s+than\s+(?:excluding\b|(?:a\s+)?(?:demonstrated|proven|textual)\s+exclusion|a\s+(?:reading|claim|view|position|distinction|construction|account)\b[^.;]{0,60}\bexcludes?\b))\b/i,
  },
  {
    label: '"can stand alongside / alongside competing readings / weighs one reading alongside another"',
    pattern: /\b(?:(?:can|may|could|still)\s+stand\s+alongside|alongside\s+(?:the\s+)?(?:competing|rival|opposing)\s+(?:readings?|accounts?|claims?|views?|positions?|interpretations?)|weigh(?:s|ing)?\s+(?:[a-z0-9'-]+\s+){0,4}(?:D\d+|C\d+|(?:the\s+)?defender(?:'s)?|(?:the\s+)?challenger(?:'s)?|(?:the\s+)?defense(?:'s)?|(?:the\s+)?challenge(?:'s)?|one\s+(?:side(?:'s)?|reading|position|view|account|claim)|both\s+sides?(?:'s)?|a\s+competing|rival)\b[^.;]{0,60}(?:\b(?:reading|appeal|position|claim|view|account|interpretation|distinction|case|argument|limb)s?\b[^.;]{0,45})?\balongside\s+(?:another\b|(?:[a-z0-9'-]+\s+){0,4}(?:D\d+|C\d+|(?:the\s+)?defender(?:'s)?|(?:the\s+)?challenger(?:'s)?|(?:the\s+)?defense(?:'s)?|(?:the\s+)?challenge(?:'s)?|(?:the\s+)?other\s+side(?:'s)?|competing|rival)\b[^.;]{0,60}\b(?:reading|appeal|position|claim|view|account|interpretation|distinction|case|argument|limb)s?))\b/i,
  },
  {
    label: '"remains/stays disputed/unsettled/unresolved/contested/undetermined"',
    pattern: /\b(?:remains?|stays?)\s+(?:disputed|unsettled|unresolved|contested|undetermined)\b/i,
  },
  {
    label: '"can be read as X or as/compatible with Y" / symmetric two-side "fits/supports one side while fitting the other" or "D<n> locates/reads/treats/frames/distinguishes ... while C<m> ..."',
    pattern: /\b(?:(?:can|may|could)\s+be\s+read\s+(?:either\s+)?as\b[^.;]{1,160}\bor\b[^.;]{1,160}\b(?:as\b|compatible\s+with)|(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying))\s+(?:(?:the\s+)?(?:defender(?:'s)?|defense(?:'s)?)\b[^.;]{1,90}\b(?:and|while|yet|but)\s+(?:(?:they|it|both)\s+)?(?:(?:also|still|equally)\s+)?(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying))\s+(?:the\s+)?(?:challenger(?:'s)?|challenge(?:'s)?)\b|(?:the\s+)?(?:challenger(?:'s)?|challenge(?:'s)?)\b[^.;]{1,90}\b(?:and|while|yet|but)\s+(?:(?:they|it|both)\s+)?(?:(?:also|still|equally)\s+)?(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying))\s+(?:the\s+)?(?:defender(?:'s)?|defense(?:'s)?)\b|one\s+(?:side|reading|position|account|claim|chain|view|party)(?:'s)?\b[^.;]{1,90}\b(?:and|while|yet|but)\s+(?:(?:they|it|both)\s+)?(?:(?:also|still|equally)\s+)?(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying))\s+(?:the\s+)?other(?:\s+(?:side|reading|position|account|claim|chain|view|party))?(?:'s)?\b)|fit(?:s|ting)?\s+(?:(?:the\s+)?(?:defender(?:'s)?|defense(?:'s)?)\b[^.;,]{1,90}\band\s+(?:also\s+)?(?:the\s+)?(?:challenger(?:'s)?|challenge(?:'s)?)\s+(?:[a-z'-]+\s+){0,2}(?:reading|account|distinction|claim|chain|position|view|limb|case|interpretation)(?!\s+[^.;]{0,60}\b(?:omits?|fails?|breaks?|lacks?|drops?|adds?|ignores?|contradicts?|misses?|cannot|can't|does\s+not|do\s+not|is\s+not|has\s+no|rests?\s+on|depends?\s+on)\b)(?:\s+(?:of|between|about|on|for)\b|[.,;]|$)|(?:the\s+)?(?:challenger(?:'s)?|challenge(?:'s)?)\b[^.;,]{1,90}\band\s+(?:also\s+)?(?:the\s+)?(?:defender(?:'s)?|defense(?:'s)?)\s+(?:[a-z'-]+\s+){0,2}(?:reading|account|distinction|claim|chain|position|view|limb|case|interpretation)(?!\s+[^.;]{0,60}\b(?:omits?|fails?|breaks?|lacks?|drops?|adds?|ignores?|contradicts?|misses?|cannot|can't|does\s+not|do\s+not|is\s+not|has\s+no|rests?\s+on|depends?\s+on)\b)(?:\s+(?:of|between|about|on|for)\b|[.,;]|$))|(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying)|let(?:s)?)\s+(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)\b[^.;]{0,150}\b(?:while|but|yet|as\s+well\s+as)\b[^.;]{0,180}\b(?:(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying)|let(?:s)?)\s+(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)|(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)\b(?![^.;]{0,80}\b(?:omits?|fails?|breaks?|lacks?|drops?|adds?|ignores?|contradicts?|misses?|cannot|can't|does\s+not|do\s+not|is\s+not|has\s+no|carries\s+nothing)\b)[^.;]{0,90}\b(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying)))|(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying)|let(?:s)?)\s+(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)\b[^.;]{0,150}\b(?:while|but|yet|as\s+well\s+as)\b[^.;]{0,180}\b(?:(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying)|let(?:s)?)\s+(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)|(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)\b(?![^.;]{0,80}\b(?:omits?|fails?|breaks?|lacks?|drops?|adds?|ignores?|contradicts?|misses?|cannot|can't|does\s+not|do\s+not|is\s+not|has\s+no|carries\s+nothing)\b)[^.;]{0,90}\b(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?|carr(?:y|ies|ying)))|fit(?:s|ting)?\s+(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)\b[^.;]{0,120}\bas\s+well\s+as\s+(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)|fit(?:s|ting)?\s+(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)\b[^.;]{0,120}\bas\s+well\s+as\s+(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)|giv(?:e|es|ing)\s+(?:the\s+)?(?:(?:defender|defense)|D\d+)\b[^.;]{0,90}\b(?:while|but|yet)\b[^.;]{0,90}(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)\b[^.;]{0,90}\b(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?)|giv(?:e|es|ing)\s+(?:the\s+)?(?:(?:challenger|challenge)|C\d+)\b[^.;]{0,90}\b(?:while|but|yet)\b[^.;]{0,90}(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)\b[^.;]{0,90}\b(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?)|as\s+(?:(?:the\s+)?(?:defender|defense)|D\d+)\s+(?:argues?|reads?|claims?|contends?)\b[^.;]{0,150}\b(?:while|but|yet)\b[^.;]{0,180}\b(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?)\s+(?:the\s+)?(?:(?:challenger|challenge)(?:'s)?|C\d+(?:'s)?)|as\s+(?:(?:the\s+)?(?:challenger|challenge)|C\d+)\s+(?:argues?|reads?|claims?|contends?)\b[^.;]{0,150}\b(?:while|but|yet)\b[^.;]{0,180}\b(?:fit(?:s|ting)?|support(?:s|ing)?|ground(?:s|ing)?)\s+(?:the\s+)?(?:(?:defender|defense)(?:'s)?|D\d+(?:'s)?)|D\d+\s+(?:locates?|reads?|treats?|takes?|frames?|places?|distinguishes?)\b[^.;]{0,160}\bwhile\s+C\d+\s+(?:locates?|reads?|treats?|takes?|frames?|places?|distinguishes?)|C\d+\s+(?:locates?|reads?|treats?|takes?|frames?|places?|distinguishes?)\b[^.;]{0,160}\bwhile\s+D\d+\s+(?:locates?|reads?|treats?|takes?|frames?|places?|distinguishes?))\b/i,
  },
  {
    label: '"survives the burden / shows no conflict / none of ... follows / does not follow / cannot stand because / withdraws or rests on ... rather than ... / no single verse states / text nowhere narrates / no witness\'s own words state"',
    pattern: /\b(?:survives?\s+(?:the\s+)?(?:(?:challenger(?:'s)?|defender(?:'s)?|defense(?:'s)?|challenge(?:'s)?|chain-breaking|proof|evidentiary|unbroken-chain)\s+){0,3}burden|shows?\s+no\s+(?:textual\s+)?(?:conflict|contradiction|exclusion|break)|none\s+of\s+[^.;]{1,40}\s+follows?|does\s+not\s+follow|do\s+not\s+follow|cannot\s+stand\s+because|(?:withdraws?|removes?|abandons?|drops?|surrenders?)\b[^.;]{1,75}\brather\s+than\s+(?:putting|the\s+footing|breaking|overturning|excluding|defeating|removing|surrendering|leaving)|(?:draws?\s+on|rests?\s+on|stands?\s+on)\b[^.;]{1,85}\brather\s+than\s+on\s+(?:the\s+)?(?:conceded|withdrawn|dropped|abandoned|surrendered)|no\s+(?:single\s+)?verse\s+states|the\s+text\s+nowhere\s+narrates|no\s+witness'?s?\s+own\s+words\s+state)\b/i,
  },
  {
    label: 'standalone grade-only tails ("so RESULT/KEYSTONE/WHICH HOLDS ...")',
    pattern: /\b(?:so|therefore|thus|hence)\b\s+(?:(?:KEYSTONE\s+D\d+\s+(?:STANDS|BROKEN)|RESULT\s+(?:is\s+)?(?:DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)|WHICH\s+HOLDS\s+(?:is\s+)?(?:DEFENDER|CHALLENGER))(?:\s+and\s+)?){1,3}\.?$/i,
  },
];

export const BARRED_L4_PHRASES_TEXT: string =
  'Barred [L4] restatement phrases (code-checked): ' +
  BARRED_L4_PHRASE_ENTRIES.map(e => e.label).join('; ') +
  '.';

export const L4_BAR_RESTATEMENT_RES: readonly RegExp[] = BARRED_L4_PHRASE_ENTRIES.map(e => e.pattern);

/**
 * Split barred `[L4]` list under `UNDECIDED_PRESSES_FINAL_ENABLED` (`WALL-20020 A Point 4 & C`):
 * - All 10 entries stay on a link-breaking line.
 * - On a `STANDS` or `UNDERDETERMINED` line, ONLY the kept part of Entry 8 (`none of ... follows /
 *   does not follow / no single verse states / text nowhere narrates / no witness's own words state`)
 *   and Entry 9 (`standalone grade-only tails`) stay.
 */
export const BARRED_L4_NON_BREAKING_ENTRIES: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  {
    label: '"none of ... follows / does not follow / no single verse states / text nowhere narrates / no witness\'s own words state"',
    pattern: /\b(?:none\s+of\s+[^.;]{1,40}\s+follows?|does\s+not\s+follow|do\s+not\s+follow|no\s+(?:single\s+)?verse\s+states|the\s+text\s+nowhere\s+narrates|no\s+witness'?s?\s+own\s+words\s+state)\b/i,
  },
  BARRED_L4_PHRASE_ENTRIES[9],
];

export const L4_BAR_NON_BREAKING_RES: readonly RegExp[] = BARRED_L4_NON_BREAKING_ENTRIES.map(e => e.pattern);

const BARRED_L4_BREAKING_ONLY_LABELS: readonly string[] = [
  ...BARRED_L4_PHRASE_ENTRIES.slice(0, 8).map(e => e.label),
  '"survives the burden / shows no conflict / cannot stand because / withdraws or rests on ... rather than ..."',
];

export function getEffectiveBarredL4PhrasesText(): string {
  if (!undecidedPressesFinalEnabled()) return BARRED_L4_PHRASES_TEXT;
  return (
    'Barred [L4] restatement phrases (code-checked): on every line, ' +
    BARRED_L4_NON_BREAKING_ENTRIES.map(e => e.label).join('; ') +
    '; and on a line that breaks a link, also ' +
    BARRED_L4_BREAKING_ONLY_LABELS.join('; ') +
    '.'
  );
}

// Wave AE v3 (`WALL-15548` Item 1, Follow the Precepts Ch. 2, 100% topic-neutral):
// Generic English function + debate-meta stopwords excluded from two-lower-layer content matching.
// Grammatical descriptors (`feminine`, `passive`, `imperfect`, `aorist`, etc.) are intentionally
// retained because they are genuine `[L2]` grammatical evidence per Follow the Precepts Ch. 2.
const L4_TWO_LAYER_STOPWORDS: ReadonlySet<string> = new Set([
  'the', 'and', 'that', 'this', 'with', 'from', 'have', 'hath', 'they', 'them', 'their', 'there',
  'these', 'those', 'which', 'what', 'when', 'where', 'while', 'shall', 'shalt', 'should', 'would',
  'could', 'will', 'were', 'been', 'being', 'into', 'unto', 'upon', 'also', 'only', 'even', 'then',
  'than', 'both', 'each', 'some', 'such', 'more', 'most', 'many', 'much', 'very', 'same', 'other',
  'another', 'after', 'before', 'over', 'under', 'between', 'through', 'because', 'therefore',
  'wherefore', 'however', 'although', 'though', 'since', 'until', 'till', 'against', 'about',
  'without', 'within', 'along', 'among', 'around', 'above', 'below', 'still', 'already', 'does',
  'cannot', 'must', 'says', 'said', 'saying', 'states', 'stated', 'stating', 'reads', 'read',
  'reading', 'gives', 'gave', 'given', 'giving', 'shows', 'showed', 'shown', 'showing', 'names',
  'named', 'naming', 'cites', 'cited', 'citing', 'quotes', 'quoted', 'quoting', 'uses', 'used',
  'using', 'makes', 'made', 'making', 'takes', 'took', 'taken', 'taking', 'puts', 'putting',
  'holds', 'held', 'holding', 'stands', 'stood', 'standing', 'leaves', 'left', 'comes', 'came',
  'coming', 'goes', 'went', 'going', 'calls', 'called', 'calling', 'keeps', 'kept', 'keeping',
  'rests', 'rested', 'resting', 'turns', 'turned', 'turning', 'ties', 'tied', 'tying', 'adds',
  'added', 'adding', 'sets', 'setting', 'lets', 'letting', 'brings', 'brought', 'bringing',
  'carries', 'carried', 'carrying', 'words', 'word', 'verse', 'verses', 'text', 'texts', 'rows',
  'row', 'line', 'lines', 'link', 'links', 'side', 'sides', 'claim', 'claims', 'chain', 'chains',
  'case', 'cases', 'step', 'steps', 'point', 'points', 'part', 'parts', 'form', 'forms', 'sense',
  'senses', 'meaning', 'meanings', 'record', 'defender', 'challenger', 'defense', 'challenge',
  'judge', 'judges', 'enforcer', 'premise', 'premises', 'answer', 'answers', 'answered', 'press',
  'pressed', 'presses', 'witness', 'witnesses', 'readings', 'inference', 'inferences', 'conclusion',
  'conclusions', 'account', 'accounts', 'passage', 'passages', 'scripture', 'scriptures', 'bible',
  'kjv', 'greek', 'hebrew', 'aramaic', 'strongs', 'lexicon', 'gloss', 'properly', 'especially',
  'figuratively', 'literally', 'extension', 'implication', 'primary', 'particle', 'preposition',
  'direct', 'remote', 'varied', 'various', 'great', 'variety', 'applications', 'application',
  'including', 'specially', 'regarding', 'concerning', 'rather', 'alone', 'itself', 'himself',
  'herself', 'themselves', 'ourselves', 'yourselves', 'mine', 'thine', 'thee', 'thou', 'your',
  'ours', 'one', 'two', 'three', 'four', 'first', 'second', 'third', 'own', 'here', 'thus',
  'hence', 'just', 'ever', 'never', 'none', 'neither', 'either', 'whether', 'behold', 'verily',
  'down', 'back', 'away', 'again', 'once', 'every', 'well', 'thing', 'things', 'place', 'time',
  'cause', 'man', 'men',
]);

const L4_SHORT_FUNC_WORDS: ReadonlySet<string> = new Set([
  'a', 'an', 'as', 'at', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it', 'me', 'my', 'no',
  'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we', 'am', 'are', 'but', 'can', 'did', 'for', 'had',
  'has', 'her', 'him', 'his', 'how', 'its', 'let', 'may', 'not', 'now', 'off', 'one', 'our', 'out',
  'own', 'put', 'say', 'see', 'she', 'the', 'thy', 'too', 'two', 'use', 'was', 'way', 'who', 'why',
  'yet', 'you',
]);

const L4_CANON_BOOKS_PAT =
  '(?:1\\s+Chronicles|2\\s+Chronicles|1\\s+Corinthians|2\\s+Corinthians|1\\s+Esdras|2\\s+Esdras|' +
  '1\\s+John|2\\s+John|3\\s+John|1\\s+Kings|2\\s+Kings|1\\s+Maccabees|2\\s+Maccabees|' +
  '1\\s+Peter|2\\s+Peter|1\\s+Samuel|2\\s+Samuel|1\\s+Thessalonians|2\\s+Thessalonians|' +
  '1\\s+Timothy|2\\s+Timothy|Song\\s+of\\s+Solomon|Letter\\s+of\\s+Jeremiah|Rest\\s+of\\s+Esther|' +
  'Bel\\s+and\\s+the\\s+Dragon|Prayer\\s+of\\s+Manassah|Sirach|Ecclesiasticus|' +
  'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Ezra|Nehemiah|Esther|' +
  'Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|' +
  'Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|' +
  'Matthew|Mark|Luke|John|Acts|Romans|Galatians|Ephesians|Philippians|Colossians|Titus|' +
  'Philemon|Hebrews|James|Jude|Revelation|Tobit|Judith|Wisdom|Baruch|Susanna)';

const L4_CANON_REF_RE = new RegExp(
  `(?<![A-Za-z0-9])(${L4_CANON_BOOKS_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?`,
  'gi',
);

const L4_CANON_BOOK_WORD_RE = new RegExp(`(?<![A-Za-z0-9])(?:${L4_CANON_BOOKS_PAT})(?![A-Za-z0-9])`, 'gi');

function l4NormAscii(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201f\u2033]/g, '"')
    .replace(/[\[\]]/g, ' ');
}

function l4IsContentToken(tok: string): boolean {
  const base = tok.replace(/^'+|'+$/g, '').replace(/'s$/, '');
  return (
    base.length >= 4 &&
    !/^\d+$/.test(base) &&
    !L4_TWO_LAYER_STOPWORDS.has(base) &&
    !L4_SHORT_FUNC_WORDS.has(base)
  );
}

function l4ExtractQuotes(seg: string): string[] {
  const s = String(seg || '');
  return [
    ...s.matchAll(
      /["\u201c]([^"\u201c\u201d]{2,}?)["\u201d]|(?<![A-Za-z])['\u2018](?!s\b|S\b|\s)((?:[^'\u2018\u2019\n]|['\u2019](?=[A-Za-z])){2,}?)['\u2019](?![A-Za-z])/g,
    ),
  ].map(m => (m[1] || m[2] || '').trim());
}

function l4NormQuoteChars(s: string): string {
  return String(s || '')
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201f\u2033]/g, '"');
}

function l4NormRefKeys(bookRaw: string, chRaw: string, vStartRaw: string, vEndRaw?: string): string[] {
  const bk = bookRaw.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^psalms$/, 'psalm');
  const ch = Number(chRaw);
  const v1 = Number(vStartRaw);
  const v2 = vEndRaw ? Number(vEndRaw) : v1;
  const out: string[] = [`${bk} ${ch}:${v1}`];
  if (Number.isFinite(v2) && v2 > v1 && v2 - v1 <= 20) {
    for (let v = v1 + 1; v <= v2; v++) out.push(`${bk} ${ch}:${v}`);
  }
  return out;
}

// Wave AG (`#3237` `qwen4max 84155 G2`): escape-aware per-`|`-segment quote scanner so JSON-style
// `\"` inner quotes never invert quote parity, quotes NEVER cross `|` segment joiners, and inverted
// parity garbage spans starting with `),`/`)`/`]`/`;` or containing `[CRn]`/`[DRn]`/`|` are dropped.
function l4ExtractQuotesWithSpans(text: string): Array<{ text: string; start: number; end: number }> {
  const s = l4NormQuoteChars(text);
  const out: Array<{ text: string; start: number; end: number }> = [];
  const isGarbageSpan = (raw: string): boolean =>
    /^\s*[),\]\;]/.test(raw) || /\|/.test(raw) || /\[(?:CR|DR)[1-4]\]/i.test(raw);
  let segStart = 0;
  while (segStart <= s.length) {
    const nextPipe = s.indexOf('|', segStart);
    const segEnd = nextPipe === -1 ? s.length : nextPipe;
    const segOut: Array<{ text: string; start: number; end: number }> = [];
    // Escape-aware double-quote scan inside `[segStart, segEnd)`
    let i = segStart;
    while (i < segEnd) {
      if (s[i] === '\\' && i + 1 < segEnd && s[i + 1] === '"') {
        i += 2;
        continue;
      }
      if (s[i] === '"') {
        const open = i;
        let j = i + 1;
        let closed = -1;
        while (j < segEnd && s[j] !== '\n') {
          if (s[j] === '\\' && j + 1 < segEnd && s[j + 1] === '"') {
            j += 2;
            continue;
          }
          if (s[j] === '"') {
            closed = j;
            break;
          }
          j++;
        }
        if (closed !== -1) {
          const inner = s.slice(open + 1, closed).replace(/\\"/g, '"').trim();
          if (inner.length >= 2 && !isGarbageSpan(inner)) {
            segOut.push({ text: inner, start: open, end: closed + 1 });
          }
          i = closed + 1;
          continue;
        }
        // Wave AG (`DEF-WAG-3`): unclosed `"` ends at `\n` or `segEnd`; resume scanning
        // subsequent lines in the same `|` segment so an unclosed quote never blinds `K1`.
        i = j < segEnd && s[j] === '\n' ? j + 1 : segEnd;
        continue;
      }
      i++;
    }
    // Single-quote scan inside `[segStart, segEnd)` excluding spans nested inside double quotes
    const segSlice = s.slice(segStart, segEnd);
    for (const m of segSlice.matchAll(/(?<![A-Za-z])'([^'\n]{2,}?)'(?![A-Za-z])/g)) {
      const start = segStart + (m.index ?? 0);
      const end = start + m[0].length;
      const inner = m[1].trim();
      if (!isGarbageSpan(inner) && !segOut.some(q => start >= q.start && end <= q.end)) {
        segOut.push({ text: inner, start, end });
      }
    }
    out.push(...segOut);
    if (nextPipe === -1) break;
    segStart = nextPipe + 1;
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}

function l4PhraseTokens(q: string): string[] {
  return l4NormAscii(q).replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
}

function l4QuotedWordsMatchSource(
  l4Quotes: string[],
  srcNormPadded: string,
  otherNormPadded = '',
): boolean {
  for (const q of l4Quotes) {
    const toks = l4PhraseTokens(q);
    if (toks.length === 0) continue;
    if (!toks.some(l4IsContentToken)) continue;
    const phrase = toks.join(' ');
    if (otherNormPadded && otherNormPadded.includes(` ${phrase} `)) continue;
    if (toks.length >= 2 && srcNormPadded.includes(` ${phrase} `)) return true;
    if (toks.length === 1 && l4IsContentToken(toks[0]) && srcNormPadded.includes(` ${toks[0]} `)) {
      return true;
    }
  }
  return false;
}

const L4_KJV_BOOK_ALIASES: Readonly<Record<string, string>> = {
  psalm: 'psalms',
  'song of songs': 'song of solomon',
  canticles: 'song of solomon',
  sirach: 'sirach (ecclesiasticus)',
  ecclesiasticus: 'sirach (ecclesiasticus)',
  'wisdom of solomon': 'wisdom',
  revelations: 'revelation',
  'prayer of manasseh': 'prayer of manassah',
};

function l4LookupKjvText(
  kjvMap: Map<string, string> | Record<string, string>,
  normKey: string,
): string | null {
  const m = normKey.match(/^(.+?)\s+(\d+:\d+)$/);
  if (!m) return null;
  const rawBook = m[1].toLowerCase().trim();
  const cv = m[2];
  const canonBook = L4_KJV_BOOK_ALIASES[rawBook] || rawBook;
  const titleCanon = canonBook.replace(/(^|\s)([a-z])/g, (_, sp: string, ch: string) => `${sp}${ch.toUpperCase()}`);
  const titleRaw = rawBook.replace(/(^|\s)([a-z])/g, (_, sp: string, ch: string) => `${sp}${ch.toUpperCase()}`);
  const cands = [
    `${canonBook} ${cv}`,
    `${titleCanon} ${cv}`,
    `${rawBook} ${cv}`,
    `${titleRaw} ${cv}`,
  ];
  if (canonBook === 'psalms') cands.push(`psalm ${cv}`, `Psalm ${cv}`);
  if (kjvMap instanceof Map) {
    for (const c of cands) {
      const hit = kjvMap.get(c);
      if (hit) return hit;
    }
    const want = new Set(cands.map(c => c.toLowerCase()));
    for (const [k, v] of kjvMap.entries()) {
      if (want.has(String(k).toLowerCase()) && v) return v;
    }
    return null;
  }
  for (const c of cands) {
    const hit = kjvMap[c];
    if (hit) return hit;
  }
  const want = new Set(cands.map(c => c.toLowerCase()));
  for (const [k, v] of Object.entries(kjvMap)) {
    if (want.has(String(k).toLowerCase()) && v) return v;
  }
  return null;
}

function l4FoldKjvForMatch(s: string, stripMargins = false): string {
  const base = stripMargins ? String(s || '').replace(/\[[^\]\n]*:[^\]\n]*\]/g, ' ') : String(s || '');
  return l4NormAscii(base)
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const L4_K1_NEXT_ATTRIB_RE =
  /^\s*(?:\(\s*|,?\s*(?:in|at|from|of|per|from\s+the\s+words\s+of)\s+)$/i;

// Wave AF v2 (`DEF-WAF1-2`): direct verse->quote attribution allowlist. Never crosses clause
// boundaries (`, while`, `, whereas`, `, but`, `, yet`, etc.), while catching `Ref (G1080) says "..."`
// (`K1-NEG4`) and still exempting direct lexicon/margin glosses (`Ref (G1080, "gloss")`, `Ref margin "gloss"`).
const L4_K1_ATTR_VERB_RE =
  /(?:explicitly\s+|directly\s+|plainly\s+|itself\s+|also\s+)?(?:states?|says?|said|reads?|declares?|writes?|wrote|records?|names?|uses?|used|has|hath|carries?|calls?|called|asks?|asked|answers?|answered|speaks?\s+of|tells?|told|adds?|puts?|places?|dates?|links?|joins?|describes?|renders?|predicates?|attributes?|assigns?)(?:\s+(?:of|that|the\s+(?:words?|phrase|clause)|as))?\s*(?::\s*)?$/i;

const L4_K1_PREV_ATTRIB_RE =
  /^(?:(?:'s)?\s*(?:[:(\u2014\u2013-]\s*|--\s*)?|(?:(?:'s)?\s+(?:own\s+)?(?:words?|phrase|clause|text|saying|statement|question|answer|promise|declaration|account|description|language|form|rendering|verb|noun|preposition|title|formula|name|expression)s?\s*(?::\s*)?)|(?:\s*\([^)\n]{1,35}\))?\s+(?:explicitly\s+|directly\s+|plainly\s+|itself\s+|also\s+)?(?:states?|says?|said|reads?|declares?|writes?|wrote|records?|names?|uses?|used|has|hath|carries?|calls?|called|asks?|asked|answers?|answered|speaks?\s+of|tells?|told|adds?|puts?|places?|dates?|links?|joins?|describes?|renders?|predicates?|attributes?|assigns?)(?:\s+(?:of|that|the\s+(?:words?|phrase|clause)|as))?\s*(?::\s*)?)$/i;

const L4_K1_DIRECT_LEX_GLOSS_RE =
  /(?:\b[GH]\d{1,5}\b|\b(?:gloss|lexicon|margin|strong(?:'s)?)\b)[^"'\n]{0,20}$/i;

const L4_K1_META_NEGATION_QUOTE_RE =
  /^does\s+not\s+(?:name|state|say|mention|exclude|establish|give|show|require)\b/i;

/**
 * Wave AF (`WALL-15564` K1; hardened v2 `DEF-WAF1-2` + Wave AG `#3237`/`DEF-WAG-2` `84155`/`83737`):
 * verifies EVERY quote inside `[L4]` that is directly bound to a named canonical verse reference
 * stands verbatim in that named verse's KJV text (`kjvMap`). Fails closed when `kjvMap` is absent
 * or lacks the named verse. Never binds on empty `between === ""` (closing quote touching ref) or
 * meta-negation predicate quotes (`"does not name ..."`) separated only by whitespace.
 */
export function verifyL4RefBoundQuotesAgainstKjv(
  l4Text: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
  l2Segs?: readonly string[] | null,
): { ok: boolean; reason: string; checkedCount: number } {
  const s = l4NormQuoteChars(l4Text);
  const quotes = l4ExtractQuotesWithSpans(s);
  if (quotes.length === 0) return { ok: true, reason: '', checkedCount: 0 };
  const refs = [...s.matchAll(L4_CANON_REF_RE)].map(m => ({
    raw: m[0].replace(/\s+/g, ' ').trim(),
    keys: l4NormRefKeys(m[1], m[2], m[3], m[4]),
    start: m.index ?? 0,
    end: (m.index ?? 0) + m[0].length,
  }));
  if (refs.length === 0) return { ok: true, reason: '', checkedCount: 0 };

  // Wave AH (`v0.44.0`, Run 29 `opus 85029`: `the sperma, "offspring," of Romans 1:3`):
  // prepare verified `[L2]` lexicon gloss pool + headwords ONLY when `l2Segs` are supplied so
  // an appositive `[L2]` Strong's gloss (`<headword>, "<gloss>" of <Ref>`) is not misclassified as
  // a KJV misquote of `<Ref>`. Never exempts any quote absent from `[L2]` or lacking a headword prefix.
  const l2All = Array.isArray(l2Segs) ? l2Segs.filter(Boolean).join(' ; ') : '';
  const l2GlossFold = l2All ? ` ${l4FoldKjvForMatch(l2All, false)} ` : '';
  const l2Headwords = new Set<string>();
  if (l2All) {
    const l2Ascii = l4NormAscii(l2All);
    for (const hm of l2Ascii.matchAll(/(?:^|[;,(\s])([a-z]{3,24})\s*\(\s*[gh]\d{1,5}\b/gi)) {
      l2Headwords.add(hm[1].toLowerCase());
    }
    for (const hm of l2Ascii.matchAll(/\b[gh]\d{1,5}\s+([a-z]{3,24})\b/gi)) {
      l2Headwords.add(hm[1].toLowerCase());
    }
  }
  const isAppositiveL2GlossQuote = (qStart: number, qParts: string[]): boolean => {
    if (!l2GlossFold || l2Headwords.size === 0 || qParts.length === 0) return false;
    if (!qParts.every(p => l2GlossFold.includes(` ${p} `))) return false;
    const beforeQ = l4NormAscii(s.slice(Math.max(0, qStart - 40), qStart));
    const hwM = beforeQ.match(/\b([a-z]{3,24})\s*(?:[,:(]|--|=)\s*$/);
    return Boolean(hwM && l2Headwords.has(hwM[1].toLowerCase()));
  };

  let checkedCount = 0;
  for (let qi = 0; qi < quotes.length; qi++) {
    const q = quotes[qi];
    if (!/[a-z0-9]/i.test(q.text)) continue;
    const prevRef = [...refs].reverse().find(r => r.end <= q.start);
    const nextRef = refs.find(r => r.start >= q.end);
    const prevQEnd = qi > 0 ? quotes[qi - 1].end : 0;
    const nextQStart = qi + 1 < quotes.length ? quotes[qi + 1].start : s.length;

    let ownerRef: (typeof refs)[number] | null = null;
    if (nextRef && nextRef.start <= nextQStart && nextRef.start - q.end <= 30) {
      const between = s.slice(q.end, nextRef.start);
      if (between.length > 0 && L4_K1_NEXT_ATTRIB_RE.test(between)) {
        ownerRef = nextRef;
      }
    }
    if (!ownerRef && prevRef && prevRef.start >= prevQEnd && q.start - prevRef.end <= 60) {
      const between = s.slice(prevRef.end, q.start);
      const isDirectLexGloss =
        L4_K1_DIRECT_LEX_GLOSS_RE.test(between) && !L4_K1_ATTR_VERB_RE.test(between);
      const isPureSpaceMetaNegation =
        /^\s+$/.test(between) && L4_K1_META_NEGATION_QUOTE_RE.test(q.text.trim());
      if (
        between.length > 0 &&
        !/[.;|]/.test(between) &&
        !/\[(?:CR|DR)[1-4]\]/i.test(between) &&
        !isDirectLexGloss &&
        !isPureSpaceMetaNegation &&
        L4_K1_PREV_ATTRIB_RE.test(between)
      ) {
        ownerRef = prevRef;
      }
    }
    if (!ownerRef) continue;

    if (!kjvMap) {
      return {
        ok: false,
        reason: `[L4] verse-bound quote "${q.text}" on ${ownerRef.raw} cannot be verified because kjvMap is absent (K1 fail-closed)`,
        checkedCount,
      };
    }
    const verseTexts: string[] = [];
    for (const k of ownerRef.keys) {
      const vt = l4LookupKjvText(kjvMap, k);
      if (vt) verseTexts.push(vt);
    }
    if (verseTexts.length === 0) {
      return {
        ok: false,
        reason: `[L4] named verse ${ownerRef.raw} not loaded in kjvMap (K1 fail-closed)`,
        checkedCount,
      };
    }
    checkedCount++;
    const fullJoined = verseTexts.join(' ');
    const verseFold = ` ${l4FoldKjvForMatch(fullJoined, false)} `;
    const verseNoMarginFold = ` ${l4FoldKjvForMatch(fullJoined, true)} `;
    const parts = q.text
      .split(/\.{3}|\u2026/)
      .map(p => l4FoldKjvForMatch(p, false))
      .filter(Boolean);
    if (parts.length === 0) continue;
    const matchesVerse = parts.every(
      p => verseFold.includes(` ${p} `) || verseNoMarginFold.includes(` ${p} `),
    );
    if (!matchesVerse) {
      if (isAppositiveL2GlossQuote(q.start, parts)) {
        continue;
      }
      return {
        ok: false,
        reason: `[L4] quote "${q.text}" does not stand in named KJV verse ${ownerRef.raw} (K1)`,
        checkedCount,
      };
    }
  }
  return { ok: true, reason: '', checkedCount };
}

export interface L4TwoLayerFootingEvidence {
  l1: string | null;
  l2: string[];
  l3: string[];
  l2Valid: boolean;
}

/**
 * Deterministic, 100% topic-neutral two-lower-layer `[L4]` footing check
 * (Follow the Precepts Ch. 2; `WALL-15548` Item 1; `WALL-15551` F4 & F5):
 * verifies that `[L4]` actually draws on the WORDS OR MEANING of `>= 2` distinct shown lower
 * layers among `[L1]`, `[L2]` (only when shown and valid), and `[L3]`.
 * Bare canonical references (`Book Ch:V`), `Ch:V`, or book names alone NEVER credit any layer (F4).
 */
const L4_STACK_BOOK_ABBREV: Readonly<Record<string, string>> = {
  gen: 'genesis', ex: 'exodus', exod: 'exodus', lev: 'leviticus', num: 'numbers', deut: 'deuteronomy',
  josh: 'joshua', judg: 'judges', '1 sam': '1 samuel', '2 sam': '2 samuel', '1 kgs': '1 kings',
  '2 kgs': '2 kings', '1 chr': '1 chronicles', '2 chr': '2 chronicles', '1 chron': '1 chronicles',
  '2 chron': '2 chronicles', neh: 'nehemiah', ps: 'psalms', psa: 'psalms', psalm: 'psalms',
  prov: 'proverbs', eccl: 'ecclesiastes', isa: 'isaiah', jer: 'jeremiah', lam: 'lamentations',
  ezek: 'ezekiel', dan: 'daniel', hos: 'hosea', mic: 'micah', hab: 'habakkuk', zeph: 'zephaniah',
  hag: 'haggai', zech: 'zechariah', mal: 'malachi', matt: 'matthew', mat: 'matthew', mk: 'mark',
  lk: 'luke', jn: 'john', rom: 'romans', '1 cor': '1 corinthians', '2 cor': '2 corinthians',
  gal: 'galatians', eph: 'ephesians', phil: 'philippians', col: 'colossians',
  '1 thess': '1 thessalonians', '2 thess': '2 thessalonians', '1 tim': '1 timothy',
  '2 tim': '2 timothy', phlm: 'philemon', heb: 'hebrews', jas: 'james', '1 pet': '1 peter',
  '2 pet': '2 peter', '1 jn': '1 john', '2 jn': '2 john', '3 jn': '3 john', rev: 'revelation',
};

function extractL4StackRefKeys(seg: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const pushRefRange = (rawBook: string, ch: string, v1Str: string, v2Str?: string) => {
    const low = rawBook.replace(/\s+/g, ' ').trim().toLowerCase();
    const norm = L4_STACK_BOOK_ABBREV[low] || normL3BookKey(low);
    const chNum = Number(ch);
    const v1 = Number(v1Str);
    const v2Raw = v2Str ? Number(v2Str) : v1;
    const v2 = v2Raw >= v1 ? Math.min(v2Raw, v1 + 20) : v1;
    for (let v = v1; v <= v2; v++) {
      const key = `${norm} ${chNum}:${v}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
  };
  const canonRangeRe = new RegExp(
    `(?<![A-Za-z0-9])(${L4_CANON_BOOKS_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?`,
    'gi',
  );
  for (const m of String(seg || '').matchAll(canonRangeRe)) {
    pushRefRange(m[1], m[2], m[3], m[4]);
  }
  const abbrevRe =
    /(?<![A-Za-z0-9])((?:[1-3]\s+)?(?:Gen|Exod|Ex|Lev|Num|Deut|Josh|Judg|Sam|Kgs|Chron|Chr|Neh|Psa|Ps|Prov|Eccl|Isa|Jer|Lam|Ezek|Dan|Hos|Mic|Hab|Zeph|Hag|Zech|Mal|Matt|Mat|Mk|Lk|Jn|Rom|Cor|Gal|Eph|Phil|Col|Thess|Tim|Phlm|Heb|Jas|Pet|Rev))\.?\s+(\d{1,3}):(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/gi;
  for (const m of String(seg || '').matchAll(abbrevRe)) {
    pushRefRange(m[1], m[2], m[3], m[4]);
  }
  return out;
}

/**
 * Wave AI (`v0.45.0`, Operator 2026-12-13 21:52/21:55/22:01 CST ruling):
 * Stack-on-`[L1]` two-lower-layer support validator (`Follow the Precepts` Ch. 2).
 *
 * Everything stacks on top of `[L1]` (the primary KJV verse foundation): `[L2]` (Hebrew/Greek of
 * `[L1]`) and `[L3]` (supporting KJV scripture(s), <= 6 verses) sit BELOW `[L4]` and support/validate
 * `[L4]`; `[L4]` states the reader's concise position/inference on `[L1]` (<= 130 chars, substantive,
 * non-bar-restating, K1-accurate). `[L4]` is NEVER required to re-mention or lexically re-link two
 * lower layers inside its own 130-char sentence -- instead, at least TWO valid shown lower layers
 * must sit BELOW `[L4]` (`[L1]` foundation with ref + KJV quote, plus valid `[L2]` and/or distinct
 * quoted `[L3]`).
 */
export function checkL4TwoLayerFooting(
  l4Text: string,
  evidence: L4TwoLayerFootingEvidence,
): { ok: boolean; linkedLayers: Array<'[L1]' | '[L2]' | '[L3]'>; reason: string } {
  const l4 = String(l4Text || '').trim();
  if (!l4) {
    return {
      ok: false,
      linkedLayers: [],
      reason: '[L4] stands on fewer than 2 shown lower layers (linked: none)',
    };
  }
  const l1Seg = String(evidence.l1 || '').trim();
  const l2Segs = (evidence.l2 || []).filter(seg => Boolean(seg && seg.trim()));
  const l3Segs = (evidence.l3 || []).filter(seg => Boolean(seg && seg.trim()));

  const linkedLayers: Array<'[L1]' | '[L2]' | '[L3]'> = [];

  // 1. Foundation `[L1]`: must carry a canonical Book Ch:V reference AND quoted KJV words.
  const l1Refs = extractL4StackRefKeys(l1Seg);
  const l1RefSet = new Set(l1Refs);
  const l1Quotes = l4ExtractQuotes(l1Seg);
  const hasValidL1 = l1Refs.length > 0 && l1Quotes.length > 0;
  if (hasValidL1) linkedLayers.push('[L1]');

  // 2. Supporting `[L2]`: shown & validated Hebrew/Greek lexical breakdown of `[L1]`.
  const hasValidL2 = Boolean(evidence.l2Valid) && l2Segs.length > 0;
  if (hasValidL2) linkedLayers.push('[L2]');

  // 3. Supporting `[L3]`: must carry quoted KJV words AND at least one verse ref distinct from `[L1]`.
  const l3HasDistinctQuotedVerse = l3Segs.some(seg => {
    if (l4ExtractQuotes(seg).length === 0) return false;
    const segRefs = extractL4StackRefKeys(seg);
    return segRefs.some(r => !l1RefSet.has(r));
  });
  if (l3HasDistinctQuotedVerse) linkedLayers.push('[L3]');

  if (hasValidL1 && linkedLayers.length >= 2) {
    return { ok: true, linkedLayers, reason: '' };
  }
  return {
    ok: false,
    linkedLayers,
    reason: `[L4] stands on fewer than 2 shown lower layers (linked: ${linkedLayers.length ? linkedLayers.join('+') : 'none'})`,
  };
}

// Wave AE v7 (`WALL-15555` H2) + Wave AF v2 (`WALL-15564` N1 / `DEF-WAF1-3`): concluding OR
// verdict-first clause declaring ONLY grade/standing/count labels (`SPARED`, `SELF-SUPPORTED`/
// `PROP-DEPENDENT`/`COLLAPSED`, `c=N`). A bare `because`/`since` alone NEVER lifts this hold;
// the clause after it must explicitly quote a non-stopword word or phrase from `[L1]`/`[L2]`/`[L3]`
// AND state a substantive step (not a bare occurrence assertion like `because "seed" is used`).
const L4_GRADE_ONLY_CONCLUSION_RE =
  /(?:(?:^|[.;]\s*)(?:the\s+)?|\b(?:so|therefore|thus|hence)\b[^.;]{0,120}\b)(?:premises?\s+\d+(?:\s*(?:,|and|-)\s*\d+)*\s+(?:is|are)\s+spared|(?:the\s+)?(?:defense|challenge|challenger)?\s*standing\s+is\s+(?:SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)|(?:with\s+)?c\s*=\s*\d+)\b/i;

// Wave AF (`WALL-15564` N1): meta/verdict/word-occurrence tokens that NEVER constitute a
// substantive reasoning step from quoted layer words to a verdict.
const L4_N1_META_VERDICT_WORDS: ReadonlySet<string> = new Set([
  'decide', 'decides', 'decided', 'deciding', 'settle', 'settles', 'settled', 'settling',
  'prove', 'proves', 'proved', 'proven', 'proving', 'establish', 'establishes', 'established',
  'establishing', 'confirm', 'confirms', 'confirmed', 'confirming', 'win', 'wins', 'winning',
  'prevail', 'prevails', 'prevailed', 'break', 'breaks', 'broke', 'broken', 'breaking',
  'spare', 'spares', 'spared', 'sparing', 'count', 'counts', 'counted', 'counting',
  'grade', 'grades', 'graded', 'grading', 'verdict', 'verdicts', 'result', 'results',
  'standing', 'standings', 'keystone', 'possible', 'open', 'remain', 'remains', 'remained',
  'remaining', 'stay', 'stays', 'stayed', 'staying', 'appear', 'appears', 'appeared',
  'appearing', 'occur', 'occurs', 'occurred', 'occurring', 'present', 'mention', 'mentions',
  'mentioned', 'mentioning', 'void', 'underdetermined', 'meets', 'misses', 'fails', 'fail',
  'follow', 'follows', 'followed', 'following', 'weigh', 'weighs', 'weighed', 'weighing',
  'alongside', 'together', 'true', 'false', 'valid', 'invalid', 'right', 'wrong',
  'phrase', 'debate',
]);

// Wave AF v2 (`DEF-WAF1-3`): trigger on BOTH concluding (`so/therefore/thus/hence <verdict>`)
// AND verdict-first (`The defender link is broken because ...`, `Premise 6 is spared because ...`) assertions!
const L4_N1_VERDICT_JUMP_TRIGGER_RE =
  /(?:^|[\s,;])(?:so|therefore|thus|hence)\b[^.;]{0,120}\b(?:(?:the\s+)?(?:defender|challenger|defense|challenge)?\s*(?:link|chain|premise|grade|verdict|result|keystone|standing)\b|(?:is|are)\s+(?:broken|spared|counted|held|underdetermined|void)\b|(?:defender|challenger)\s+(?:wins|prevails|holds)\b)|\b(?:decide|decides|settle|settles|prove|proves)\s+(?:it|this|the\s+(?:grade|verdict|link|point|debate|issue|case))\b|\b(?:prove|proves|establish|establishes|show|shows|confirm|confirms)\s+(?:that\s+)?(?:the\s+)?(?:defender|challenger)\s+(?:wins|prevails|holds)\b|(?:^|[.;]\s*)(?:the\s+)?(?:(?:defender|challenger|defense|challenge)\s+(?:link|chain)|premises?\s+\d+(?:\s*(?:,|and|-)\s*\d+)*|(?:the\s+)?(?:grade|verdict|result|keystone|standing))\s+(?:is|are)\s+(?:broken|spared|counted|held|underdetermined|void)\b/i;

const L4_N1_BARE_OCCURRENCE_CLAUSE_RE =
  /^\s*(?:the\s+(?:word|term|phrase)\s+)?(?:is\s+)?(?:used|present|mentioned|cited|quoted|found|stated|written|there|here|in\s+the\s+(?:text|verse|row|record)|appears?|occurs?|stands?)(?:\s+in\s+(?:the\s+)?(?:text|verse|row|record|passage|scripture))?\s*\.?\s*$/i;

function l4N1SubstantiveTokens(proseWithoutQuotesOrRefs: string): string[] {
  const toks = l4PhraseTokens(proseWithoutQuotesOrRefs);
  const out: string[] = [];
  for (const t of toks) {
    const base = t.replace(/^'+|'+$/g, '').replace(/'s$/, '');
    if (!l4IsContentToken(base)) continue;
    if (L4_N1_META_VERDICT_WORDS.has(base)) continue;
    out.push(base);
  }
  return out;
}

const L4_TRAILING_WITNESS_NOTE_RE =
  /^(?:the\s+)?witness(?:es)?\s+(?:was|were)\s+answered\s+in\s+\[(?:CR|DR)[1-4]\]\.?$/i;

function splitL4Sentences(text: string, allowSemicolon = false): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') inQuote = !inQuote;
    cur += ch;
    const isSentenceEnd = !inQuote && (ch === '.' || ch === '!' || ch === '?');
    const isSemiEnd = !inQuote && allowSemicolon && ch === ';';
    if (isSentenceEnd || isSemiEnd) {
      const next = text.slice(i + 1);
      if (isSemiEnd ? /^\s+\S/.test(next) : /^\s+(?=[A-Z0-9"(\[])/.test(next)) {
        const trimmed = cur.trim();
        if (trimmed) out.push(trimmed);
        cur = '';
      }
    }
  }
  const tail = cur.trim();
  if (tail) out.push(tail);
  return out;
}

/**
 * Wave AH v2 (`2026-12-13 19:48 CST`, Operator directive): hard maximum of 6 distinct supporting
 * KJV verses inside `[L3]` (keeping full KJV quotes in `[L3]` while preventing unbounded dumps).
 */
export const L3_MAX_VERSES = 6;

const L3_NUM_BOOK_NEXT_PAT =
  '(?:Chronicles|Corinthians|Esdras|John|Kings|Maccabees|Peter|Samuel|Thessalonians|Timothy)';

const L3_REF_WITH_LIST_RE = new RegExp(
  `(?<![A-Za-z0-9])(${L4_CANON_BOOKS_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?((?:(?:\\s*,\\s*(?:\\d{1,3}:\\d{1,3}|\\d{1,3}(?!\\s*(?::|${L3_NUM_BOOK_NEXT_PAT}\\b)))|\\s*;\\s*\\d{1,3}:\\d{1,3})(?:\\s*[-\\u2013]\\s*\\d{1,3})?)*)`,
  'gi',
);

function normL3BookKey(rawBook: string): string {
  const b = String(rawBook || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (b === 'psalm') return 'psalms';
  return b;
}

/**
 * Counts distinct canonical verse references inside `[L3]` segment(s) (expanding verse ranges
 * `Ch:V1-V2` and comma lists `Ch:V1, V2`, excluding any verse key already placed in `l1ExcludeRefs`)
 * and enforces `<= L3_MAX_VERSES` (`6`).
 */
export function checkL3VerseCap(
  l3Input: string | readonly string[],
  l1ExcludeRefs?: Iterable<string>,
): { ok: boolean; count: number; reason: string } {
  const segs = Array.isArray(l3Input) ? l3Input : [String(l3Input || '')];
  const exclude = new Set<string>();
  if (l1ExcludeRefs) {
    for (const r of l1ExcludeRefs) {
      const m = String(r || '').match(new RegExp(`(${L4_CANON_BOOKS_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})`, 'i'));
      if (m) exclude.add(`${normL3BookKey(m[1])} ${m[2]}:${Number(m[3])}`);
      else {
        const s = String(r || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/^psalm\s+/, 'psalms ');
        if (s) exclude.add(s);
      }
    }
  }
  const seen = new Set<string>();
  const addRange = (bk: string, ch: string, v1: number, v2: number) => {
    // Wave AH v3 (`DEF-WAH2-1`): cap expansion at 176 verses (Psalm 119:176, longest KJV chapter)
    // instead of collapsing >20-verse ranges to 1 verse.
    const hi = v2 >= v1 ? Math.min(v2, v1 + 176) : v1;
    for (let v = v1; v <= hi; v++) {
      const key = `${bk} ${ch}:${v}`;
      if (!exclude.has(key)) seen.add(key);
    }
  };
  for (const seg of segs) {
    const text = String(seg || '');
    for (const m of text.matchAll(L3_REF_WITH_LIST_RE)) {
      const bk = normL3BookKey(m[1]);
      let curCh = m[2];
      const v1 = Number(m[3]);
      const v2 = m[4] ? Number(m[4]) : v1;
      addRange(bk, curCh, v1, v2);
      const tail = m[5] || '';
      if (tail) {
        for (const tm of tail.matchAll(/[,;]\s*(?:(\d{1,3}):)?(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/g)) {
          if (tm[1]) curCh = tm[1];
          const tv1 = Number(tm[2]);
          const tv2 = tm[3] ? Number(tm[3]) : tv1;
          addRange(bk, curCh, tv1, tv2);
        }
      }
    }
  }
  const count = seen.size;
  if (count > L3_MAX_VERSES) {
    return {
      ok: false,
      count,
      reason: `[L3] has ${count} verses. ${L3_MAX_VERSES_RULE}`,
    };
  }
  return { ok: true, count, reason: '' };
}

/**
 * Shared `[L4]` substance check (`WALL-15510` 3.2 item 2, Commitments 3/8/13; `WALL-15555` H1/H2;
 * Wave AF `WALL-15564` N1; Wave AI `v0.45.0` 130-char `[L4]` cap): enforces `<= 130` chars,
 * rejects bare bar-restating prose AND verdict jumps that lack a concrete reasoning step from the
 * quoted layer words, while preserving lawful Ruling 421 absence form and crisp two-layer `[L4]`
 * inferences whose only bar-restatement match is a trailing concluding clause.
 */
/**
 * Wave AS (`v0.55.0`, Item 2 / `WALL-15805` / Ruling 120):
 * Deterministic detector for rule-only, count-only, or commitment-only `[L4]` lines across ALL
 * override, send-back, cure, reread, and oversight (`APPROVE` and `VETO`) paths. Rejects `[L4]`s
 * that argue solely from Commitment numbers, `CONCEDED LINKS` / tally counts, or standing rules
 * without proving substantive textual `[L1]-[L3]` exclusion or support, while allowing genuine
 * textual `[L1]-[L3]` inferences that mention a premise or rule label in passing.
 */
const L4_DECIDING_RULE_COUNT_BAR_RE =
  /\b(?:(?:commitment\s+\d+|rule\s+(?:[A-Z]-[A-Z0-9]+|\d+)|keystone\s+rule|two[\s-]+strikes?\s+rule)\s+(?:bars?|forbids?|breaks?|flips?|forces?|mandates?|requires?|invalidates?|collapses?)|cannot\s+(?:keep|hold|leave|grade|maintain)\s+(?:the\s+)?(?:keystone|D\d+|C\d+|link\s+\d+|it)\s+(?:standing|STANDS)\s+(?:under|by|per|given|when|on)\s+(?:commitment\s+\d+|rule\s+[A-Z0-9-]+|(?:the\s+)?judge'?s?\s+(?:own\s+)?count|a\s+counted|(?:the\s+)?judge\s+counts)|under\s+commitment\s+\d+\s+when\s+(?:the\s+)?judge\s+counts|(?:the\s+)?judge'?s?\s+(?:own\s+)?count(?:\s+(?:alone|itself|by\s+itself))?\s+(?:bars?|forbids?|breaks?|flips?|forces?|requires?|invalidates?|collapses?)|(?:(?:premise|link|tally)\s+)?count(?:\s+(?:alone|itself|by\s+itself))?\s+(?:bars?|forbids?|requires?|breaks?|forces?|proves?|flips?|invalidates?|collapses?)|(?:defense|challenge)?\s*standing(?:\s+(?:collapsed|prop-dependent|self-supported))?\s+(?:bars?|forbids?|requires?|breaks?|forces?|flips?|invalidates?)|(?:conceding|counting)\s+(?:a\s+|the\s+)?(?:premise|link)\s+\d+(?:\s+(?:alone|itself|by\s+itself))?\s+(?:bars?|forbids?|requires?|breaks?|forces?|flips?|invalidates?|collapses?)|(?:counted|conceded|unexhibited)\s+(?:premise|link)\s+(?:bars?|forbids?|breaks?|requires?|flips?|invalidates?)\s+(?:a\s+)?(?:stands?|keystone)|(?:two[\s-]+strikes?|c\s*>=\s*2)\s+(?:collapses?|bars?|forbids?|requires?)|two\s+(?:or\s+more\s+)?(?:conceded|unexhibited)\s+(?:premises?|links?)\s+(?:collapse|collapses?|bar|bars?|forbid|forbids?|break|breaks?)|(?:challenger\s+)?conceded\s+links?\s+(?:counts?|lists?|bars?|forbids?|requires?|breaks?|flips?|forces?)|(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)[\s-]+count\s+(?:alone|itself|by\s+itself)|bare\s+(?:count|total)|(?:premise|link|tally|conceded)\s+total(?:\s+(?:alone|itself|by\s+itself))?)\s+(?:does\s+not|cannot|fails?\s+to|will\s+not|bars?|forbids?|requires?|breaks?|forces?|proves?|flips?|invalidates?|collapses?|shows?|identif(?:y|ies))|(?:the\s+)?(?:result|verdict|grade|standing)\s+(?:substitutes?|replaces?|relies\s+on|rests\s+on|uses?)\s+(?:a\s+|the\s+)?(?:bare\s+)?(?:count|total|tally)|(?:keystone|defense|challenge)\s+standing\s+(?:alone\s+)?(?:cannot|does\s+not|will\s+not|must\s+not)\s+(?:decide|settle|determine|govern|control|dictate|override|establish)\s+(?:the\s+)?(?:whole\s+)?(?:result|verdict|outcome|debate|grade)|(?:the\s+)?judge\s+(?:weighs?|balances?|combines?|uses?|applies?)\s+(?:both\s+)?(?:keystone|defense|challenge)\s+(?:standing\s+)?(?:and|with|against)\s+(?:keystone|defense|challenge)\s+standing)\b/i;

const L4_RULE_COUNT_COMMITMENT_TRIGGER_RE =
  /\b(?:commitment\s+\d+|rule\s+(?:[A-Z]-[A-Z0-9]+|\d+)|keystone\s+rule|two[\s-]+strikes?\s+rule|(?:the\s+)?judge'?s?\s+own\s+count|(?:challenger\s+)?conceded\s+links?\s+(?:counts?|lists?|bars?|forbids?|requires?|breaks?|flips?|forces?)|(?:(?:premise|link|tally)\s+)?count(?:\s+(?:alone|itself|by\s+itself))?\s+(?:bars?|forbids?|requires?|breaks?|forces?|proves?|flips?)|(?:defense|challenge)?\s*standing(?:\s+(?:collapsed|prop-dependent|self-supported))?\s+(?:bars?|forbids?|requires?|breaks?|forces?|flips?)|(?:rule|commitment|policy|clause)\s+(?:bars?|forbids?|requires?|breaks?|forces?|mandates?|flips?)|cannot\s+stand\s+on\s+a\s+(?:counted|conceded|unexhibited)\s+(?:premise|link)|(?:counted|conceded|unexhibited)\s+(?:premise|link)\s+(?:bars?|forbids?|breaks?|requires?|flips?|invalidates?)\s+(?:a\s+)?(?:stands?|keystone)|(?:conceding|counting)\s+(?:premise|link)\s+\d+(?:\s+(?:alone|itself|by\s+itself))?\s+(?:bars?|forbids?|requires?|breaks?|forces?|flips?|invalidates?|collapses?)|(?:two[\s-]+strikes?|c\s*>=\s*2)\s+(?:collapses?|bars?|forbids?|requires?)|two\s+(?:or\s+more\s+)?(?:conceded|unexhibited)\s+(?:premises?|links?)\s+(?:collapse|collapses?|bar|bars?|forbid|forbids?|break|breaks?))\b/i;

const L4_RULE_COUNT_COMMITMENT_TRIGGER_GLOBAL_RE = new RegExp(L4_RULE_COUNT_COMMITMENT_TRIGGER_RE.source, 'gi');

const L4_RULE_COUNT_META_WORDS_RE =
  /\b(?:commitments?|rules?|judge'?s?|own|counts?|counted|counting|tally|tallies|standing|keystones?|premises?|links?|stands?|broken|withdrawn|underdetermined|spared|conceded|unexhibited|bars?|barred|forbids?|forbidden|requires?|required|breaks?|forces?|forced|flips?|flipped|mandates?|invalidates?|cannot|stand|verdicts?|results?|grades?|graded|clauses?|lines?|items?|scores?|scored|overrides?|veto(?:es|ed)?|approv(?:e|es|ed|al)|send-?backs?|enforcers?|defenders?|challengers?|defense|challenge|wins?|loses?|strikes?|collapses?|collapsed|self-supported|prop-dependent|held|partial|policy|policies|d\d+|c\d+|p\d+|e-[a-z0-9-]+|k-[a-z0-9-]+)\b/gi;

export function isRuleOrCountOnlyL4(
  l4Text: string,
  layers?: FourLayerWhy | null,
): { matched: boolean; reason: string } {
  const s = String(l4Text || '').trim();
  if (!s) {
    return { matched: false, reason: '' };
  }
  // Wave AS Rev 3 (`WALL-15820 F1`): reject ANY `[L4]` whose operative predicate is a rule,
  // Commitment number, or premise/standing-count bar on a verdict/keystone/standing (e.g. Run 39
  // rows `90586`, `90650`, `90725`, `90730`), even when prefaced by a concessive/context clause
  // naming scripture nouns or carrying `[L1]-[L3]` rows above it.
  if (L4_DECIDING_RULE_COUNT_BAR_RE.test(s)) {
    return {
      matched: true,
      reason:
        '[L4] cites a rule, Commitment number, or premise/tally count without proving textual [L1]-[L3] exclusion or support',
    };
  }
  if (!L4_RULE_COUNT_COMMITMENT_TRIGGER_RE.test(s)) {
    return { matched: false, reason: '' };
  }
  const stripped = s
    .replace(L4_RULE_COUNT_COMMITMENT_TRIGGER_GLOBAL_RE, ' ')
    .replace(L4_RULE_COUNT_META_WORDS_RE, ' ')
    .replace(/"[^"\n]*"/g, ' ')
    .replace(/(?<![A-Za-z])'[^'\n]*'(?![A-Za-z])/g, ' ')
    .replace(/\u201c[^\u201d\n]*\u201d/g, ' ')
    .replace(L4_CANON_REF_RE, ' ')
    .replace(L4_CANON_BOOK_WORD_RE, ' ');
  const textualToks = l4N1SubstantiveTokens(stripped);
  // Check whether `[L4]` directly quotes >= 2 verbatim scripture phrases from `[L1]`/`[L3]`
  // alongside explanatory tokens (preventing false positives on genuine textual `[L4]`s that
  // mention a Commitment number in passing, e.g. `"children of Israel" ... Commitment 4 scrutiny`).
  let hasTwoLayerScriptureQuotes = false;
  if (layers) {
    const l4Quotes = l4ExtractQuotes(s);
    if (l4Quotes.length >= 2) {
      const l1Pool = ' ' + l4ExtractQuotes(String(layers.l1 || '')).map(q => l4PhraseTokens(q).join(' ')).join(' | ') + ' ';
      const l3Pool = ' ' + (layers.l3 || []).flatMap(l4ExtractQuotes).map(q => l4PhraseTokens(q).join(' ')).join(' | ') + ' ';
      const hitsL1 = l4Quotes.some(q => l4QuotedWordsMatchSource([q], l1Pool));
      const hitsL3 = l4Quotes.some(q => l4QuotedWordsMatchSource([q], l3Pool));
      hasTwoLayerScriptureQuotes = hitsL1 && hitsL3 && textualToks.length >= 2;
    }
  }
  if (textualToks.length < 3 && !hasTwoLayerScriptureQuotes) {
    return {
      matched: true,
      reason:
        '[L4] cites a rule, Commitment number, or premise/tally count without proving textual [L1]-[L3] exclusion or support',
    };
  }
  if (layers) {
    const l2Valid =
      Array.isArray(layers.l2) &&
      layers.l2.length > 0 &&
      layers.l2.some(seg => /\b[GH]\d{1,5}\b/i.test(seg));
    const nonRuleText = s.replace(L4_RULE_COUNT_COMMITMENT_TRIGGER_GLOBAL_RE, ' ').trim();
    const footing = checkL4TwoLayerFooting(nonRuleText, {
      l1: layers.l1,
      l2: layers.l2 || [],
      l3: layers.l3 || [],
      l2Valid,
    });
    if (!footing.ok) {
      return {
        matched: true,
        reason:
          '[L4] cites a rule, Commitment number, or premise/tally count without proving textual [L1]-[L3] exclusion or support',
      };
    }
  }
  return { matched: false, reason: '' };
}

export function checkSubstantiveL4Inference(
  l4Text: string,
  exhibitedVerseCount = 2,
  layers?: FourLayerWhy | null,
  maxL4Chars: number = L4_MAX_CHARS,
  nonBreakingLine = false,
): { ok: boolean; reason: string } {
  let s = String(l4Text || '')
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201f\u2033]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
  // Wave AM (`4A`): strip one outer matching quote pair wrapping the entire `[L4]` sentence
  // before inline-quote stripping runs so quoted `[L4]` inferences are never wiped to 0 tokens.
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"') && !s.slice(1, -1).includes('"')) {
    s = s.slice(1, -1).trim();
  } else if (s.length >= 2 && s.startsWith("'") && s.endsWith("'") && !s.slice(1, -1).includes("'")) {
    s = s.slice(1, -1).trim();
  }
  const words = s.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length;
  if (words < 1) {
    return { ok: false, reason: '[L4] absent' };
  }
  const ruleCountHit = isRuleOrCountOnlyL4(s, layers);
  if (ruleCountHit.matched) {
    return { ok: false, reason: ruleCountHit.reason };
  }
  let evalS = s;
  const activeBarRes =
    nonBreakingLine && undecidedPressesFinalEnabled()
      ? L4_BAR_NON_BREAKING_RES
      : L4_BAR_RESTATEMENT_RES;
  const hasBarRestatement = activeBarRes.some(re => re.test(s));
  if (hasBarRestatement) {
    // Wave AH (`v0.44.0`) + Wave AM Option A (`#3461`): strip ONLY a trailing concluding
    // bar-restatement sentence/clause (plus any trailing witness-answered note), and accept ONLY
    // when the remaining preceding `[L4]` text has 0 bar-restatement hits, >= 1 word, >= 3
    // substantive non-meta content words, AND >= 2 shown lower layers via `checkL4TwoLayerFooting`.
    // (`sol 84156`), leading/mid-line bar restatements (`chatgpt 84167`/`84172`), and short or
    // single-layer prefixes continue to fail strictly.
    let salvagedPrefix: string | null = null;
    if (layers) {
      const rawSents = splitL4Sentences(s, false);
      const sents = rawSents.length >= 2 ? rawSents : splitL4Sentences(s, true);
      if (sents.length >= 2) {
        let end = sents.length;
        while (end > 0 && L4_TRAILING_WITNESS_NOTE_RE.test(sents[end - 1])) {
          end--;
        }
        let peeledBar = 0;
        while (end > 0 && activeBarRes.some(re => re.test(sents[end - 1]))) {
          end--;
          peeledBar++;
        }
        if (peeledBar > 0 && end >= 1) {
          const prefix = sents.slice(0, end).join(' ').trim();
          const prefixHasBar = activeBarRes.some(re => re.test(prefix));
          const prefixWordCount = prefix.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length;
          if (!prefixHasBar && prefixWordCount >= 1) {
            // Wave AH v2 (`DEF-WAH-2`): strip quoted spans alongside verse refs/book names BEFORE
            // counting non-quote explanatory tokens so zero-inference quote shells cannot bypass.
            const prefixNoRefs = prefix
              .replace(/"[^"\n]*"/g, ' ')
              .replace(/(?<![A-Za-z])'[^'\n]*'(?![A-Za-z])/g, ' ')
              .replace(/\u201c[^\u201d\n]*\u201d/g, ' ')
              .replace(L4_CANON_REF_RE, ' ')
              .replace(L4_CANON_BOOK_WORD_RE, ' ');
            const prefixSubstantive = l4N1SubstantiveTokens(prefixNoRefs);
            if (prefixSubstantive.length >= 3) {
              const l2ValidForPrefix =
                Array.isArray(layers.l2) &&
                layers.l2.length > 0 &&
                layers.l2.some(seg => /\b[GH]\d{1,5}\b/i.test(seg));
              const prefixFooting = checkL4TwoLayerFooting(prefix, {
                l1: layers.l1,
                l2: layers.l2 || [],
                l3: layers.l3 || [],
                l2Valid: l2ValidForPrefix,
              });
              if (prefixFooting.ok) {
                salvagedPrefix = prefix;
              }
            }
          }
        }
      }
    }
    if (!salvagedPrefix) {
      return {
        ok: false,
        reason: '[L4] restates the evidentiary bar rather than proving a substantive inference from the layers',
      };
    }
    evalS = salvagedPrefix;
  }
  const gradeConcM = evalS.match(L4_GRADE_ONLY_CONCLUSION_RE);
  if (gradeConcM) {
    const tailStart = (gradeConcM.index ?? 0) + gradeConcM[0].length;
    const tail = evalS.slice(tailStart);
    const causeM = tail.match(/\b(?:because|since)\s+((?:"[^"\n]*"|(?<![A-Za-z])'[^'\n]*'(?![A-Za-z])|[^.;])+)/i);
    let liftedByQuotedLayer = false;
    if (causeM && layers) {
      const afterCause = causeM[1];
      const causeQuotes = [
        ...afterCause.matchAll(/"([^"\n]{2,}?)"/g),
        ...afterCause.matchAll(/(?<![A-Za-z])'([^'\n]{2,}?)'(?![A-Za-z])/g),
      ].map(m => m[1].trim());
      if (causeQuotes.length > 0) {
        const l1Q = l4ExtractQuotes(String(layers.l1 || ''));
        const l3Q = (layers.l3 || []).flatMap(l4ExtractQuotes);
        const l2Gloss = (layers.l2 || [])
          .join(' ; ')
          .replace(L4_CANON_REF_RE, ' ')
          .replace(L4_CANON_BOOK_WORD_RE, ' ');
        const layerPoolNorm =
          ' ' +
          [...l1Q, ...l3Q, l2Gloss]
            .map(seg => l4PhraseTokens(seg).join(' '))
            .filter(Boolean)
            .join(' | ') +
          ' ';
        if (l4QuotedWordsMatchSource(causeQuotes, layerPoolNorm)) {
          // Wave AF (`WALL-15564` N1): a bare word-occurrence assertion (`because "seed" is used`)
          // NEVER lifts a grade-only conclusion; require either a multi-word stating clause quote
          // (>=3 tokens with >=2 content tokens) OR >=2 substantive explanatory tokens in the cause clause.
          const afterCauseNoQuotes = afterCause
            .replace(/"[^"\n]*"/g, ' ')
            .replace(/(?<![A-Za-z])'[^'\n]*'(?![A-Za-z])/g, ' ')
            .replace(L4_CANON_REF_RE, ' ')
            .replace(L4_CANON_BOOK_WORD_RE, ' ');
          const isBareOccurrence = L4_N1_BARE_OCCURRENCE_CLAUSE_RE.test(afterCauseNoQuotes);
          const hasSubstantiveQuoteClause = causeQuotes.some(q => {
            const qt = l4PhraseTokens(q);
            return qt.length >= 3 && qt.filter(l4IsContentToken).length >= 2;
          });
          const causeExplToks = l4N1SubstantiveTokens(afterCauseNoQuotes);
          if (!isBareOccurrence && (hasSubstantiveQuoteClause || causeExplToks.length >= 2)) {
            liftedByQuotedLayer = true;
          }
        }
      }
    }
    if (!liftedByQuotedLayer) {
      return {
        ok: false,
        reason: '[L4] restates the evidentiary bar rather than proving a substantive inference from the layers',
      };
    }
  }
  // Wave AF (`WALL-15564` N1; refined v2 `DEF-WAF1-3`): when `[L4]` asserts a verdict/grade conclusion
  // (`so the defender link is broken`, `The defender link is broken because ...`, `decide it`, etc.),
  // verify that the non-verdict prose (PRESERVING any `because`/`since`/`for`/`given that`/`inasmuch as`
  // reasoning clause!) states an actual reasoning step (>=2 substantive explanatory tokens outside
  // refs, quotes, and bare verdict/occurrence words).
  if (L4_N1_VERDICT_JUMP_TRIGGER_RE.test(evalS)) {
    const withoutVerdictTail = evalS
      .replace(
        /(?:^|[\s,;])(?:so|therefore|thus|hence)\b(?:(?!\b(?:because|since|for|given\s+that|inasmuch\s+as)\b)[^.;])*/gi,
        ' ',
      )
      .replace(
        /(?:^|[.;]\s*)(?:the\s+)?(?:(?:defender|challenger|defense|challenge)\s+(?:link|chain)|premises?\s+\d+(?:\s*(?:,|and|-)\s*\d+)*|(?:the\s+)?(?:grade|verdict|result|keystone|standing))\s+(?:is|are)\s+(?:broken|spared|counted|held|underdetermined|void)\b/gi,
        ' ',
      )
      .replace(/"[^"\n]*"/g, ' ')
      .replace(/(?<![A-Za-z])'[^'\n]*'(?![A-Za-z])/g, ' ')
      .replace(L4_CANON_REF_RE, ' ')
      .replace(L4_CANON_BOOK_WORD_RE, ' ');
    const explToks = l4N1SubstantiveTokens(withoutVerdictTail);
    if (explToks.length < 2) {
      return {
        ok: false,
        reason: '[L4] jumps to a verdict without stating a substantive reasoning step from the quoted layer words (N1)',
      };
    }
  }
  if (RULING_421_ABSENCE_RE.test(evalS)) {
    const afterGive = (evalS.split(/\bdo(?:es)?\s+not\s+give\b/i)[1] || '').trim();
    const factWords = afterGive.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length;
    if (exhibitedVerseCount < 2 || factWords < 2) {
      return {
        ok: false,
        reason: '[L4] Ruling 421 absence form requires >=2 exhibited speaking rows and an explicitly named absent fact',
      };
    }
  }
  const lenMeasured = stripL4TrailingMetaForLength(s);
  if (lenMeasured.length > maxL4Chars) {
    return {
      ok: false,
      reason: `[L4] is ${lenMeasured.length} chars. L4 field length MAX is ${maxL4Chars} char.`,
    };
  }
  return { ok: true, reason: '' };
}

/**
 * Identifies an adverse judge grade or standing-moving rewrite line that MUST carry substantive
 * four-layer proof across Gate (including `E-SCK`, `K-G7`, `K-CNT`), Send-Back, Cure, and Appeal
 * (`WALL-15514` Item 2 -- zero bookkeeping exemption).
 */
export function isAdverseJudgeRewriteLine(line: string): boolean {
  const clean = String(line || '')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-\u2022>]\s*|\d+[.)]\s+)/, '')
    .trim();
  if (!clean || /^RETRACTED\b/i.test(clean)) return false;
  if (/^D\d+\s+vs\.?\s+C\d+(?:\s*\([^)]*\))?[^:\n]*:\s*(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i.test(clean)) return true;
  if (/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i.test(clean)) return true;
  if (/^ANSWER\s+CHECK\s*:[\s\S]*?(?:--|\u2014)\s*(?:MISSES|FAILS)\b/i.test(clean)) return true;
  if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:\s*(?=\S)(?!0\b|NONE\b)[^\n]*\b(?:UNEXHIBITED|CONCEDED)\b/i.test(clean)) return true;
  if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:\s*(?:D\d+|C\d+|CK)\b(?:\s*\([^)]*\))?\s*(?:--|\u2014|\u2013|-|:)?\s*(?:BROKEN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)\b/i.test(clean)) return true;
  if (/^RESULT\s*:\s*(?:\([^)]*\)\s*)?(?:CHALLENGER\s+WINS|UNDERDETERMINED|BROKEN|PARTIAL)\b/i.test(clean)) return true;
  if (/^(?:DEFENSE|CHALLENGE(?:R)?)\s+STANDING\s*:\s*(?:KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNBROKEN|UNPROVEN)\b/i.test(clean)) return true;
  if (/^WHICH\s+HOLDS\s*:\s*(?:DEFENDER|CHALLENGER)\b/i.test(clean)) return true;
  return false;
}

/**
 * Identifies ANY substantive judge grade or standing rewrite line in EITHER direction
 * (Defender OR Challenger: `DEFENDER WINS`, `CHALLENGER WINS`, `UNDERDETERMINED`, `STANDS`,
 * `HOLDS`, `MEETS`, `MISSES`, `FAILS`, `CONCEDED LINKS: 0`, `SELF-SUPPORTED`, `PROP-DEPENDENT`,
 * `COLLAPSED`, etc.) that MUST carry substantive four-layer proof across Send-Back, Cure,
 * Gate, and SCK624 (`WALL-15548` Item 5; Operator `15:53 CST` symmetrical four-layer lock).
 */
export function isSubstantiveJudgeRewriteLine(line: string): boolean {
  if (isAdverseJudgeRewriteLine(line)) return true;
  const clean = String(line || '')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-\u2022>]\s*|\d+[.)]\s+)/, '')
    .trim();
  if (!clean || /^(?:RETRACTED|WITHDRAWN)\b/i.test(clean)) return false;
  if (/^D\d+\s+vs\.?\s+C\d+(?:\s*\([^)]*\))?[^:\n]*:\s*(?:UNDERDETERMINED|SPLIT|STANDS|HOLDS)\b/i.test(clean)) return true;
  if (/^ANSWER\s+CHECK\s*:[\s\S]*?(?:--|\u2014|\u2013)\s*MEETS\b/i.test(clean)) return true;
  if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:\s*(?:0\b|NONE\b|\d+\b)/i.test(clean)) return true;
  if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:\s*(?:D\d+|C\d+|CK)\b(?:\s*\([^)]*\))?\s*(?:--|\u2014|\u2013|-|:)?\s*(?:STANDS|HOLDS)\b/i.test(clean)) return true;
  if (/^RESULT\s*:\s*(?:\([^)]*\)\s*)?(?:DEFENDER\s+WINS|HELD)\b/i.test(clean)) return true;
  if (/^(?:DEFENSE|CHALLENGE(?:R)?)\s+STANDING\s*:\s*SELF-SUPPORTED\b/i.test(clean)) return true;
  if (/^WHICH\s+HOLDS\s*:\s*(?:UNDERDETERMINED|NEITHER|SPLIT)\b/i.test(clean)) return true;
  // Wave AE v4 (`WALL-15551` F2): cover FINAL, TALLY TOTAL, RULING/Premise SPARED, and VERDICT lines.
  if (/^FINAL\s*:/i.test(clean)) return true;
  if (/^TALLY\s+TOTAL\s*:/i.test(clean)) return true;
  if (/^(?:RULING\b[^\n]*\bSPARED|PREMISES?\s+(?:\d+(?:\s*[-,]\s*\d+)*\s*)?(?::|\b)[^\n]*\bSPARED)\b/i.test(clean)) return true;
  if (/^VERDICT\s*:/i.test(clean)) return true;
  // Wave AF (`BUG-R27-4L-2` / `WALL-15568` B5): K-S3 `TOUCHES NO LINK` / `NOT HELD` dismissals of
  // out-of-round grants AND bare `CHANGE TO <GRADE>` regrades (with or without colon) are substantive!
  if (/\bTOUCHES\s+NO\s+LINK\b/i.test(clean)) return true;
  if (/^(?:Line\s*:\s*)?(?:DEFENDER|CHALLENGER)\s*\|\s*\[?(?:CR|DR)[1-4]\]?\s*\|[\s\S]*\bNOT\s+HELD\b/i.test(clean)) return true;
  if (/\bCHANGE\s+TO\s+(?:UNDERDETERMINED|STANDS|BROKEN|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|HELD|SPARED|DEFENDER\s+WINS|CHALLENGER\s+WINS)\b/i.test(clean)) return true;
  return false;
}

export function extractLayL4Text(line: string): string {
  const s = String(line || '');
  // Wave AM (`R2`): unify with `extractLineL4Spans` so `extractLayL4Text`, `parseFourLayerWhy`,
  // and `K-L4LEN` measure the exact same `[L4]` span and length on every line.
  const unifiedSpans = extractLineL4Spans(s);
  if (unifiedSpans.length > 0) {
    return unifiedSpans[0].measured;
  }
  const dec = s.match(/--\s*DECIDES\s*\[L4\]\s*:\s*([\s\S]*?)(?:\s*--\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS)\s*:|\s*\||$)/i);
  if (dec) return stripL4TrailingMetaForLength(dec[1].replace(/^["'\u201c\s]+|["'\u201d\s]+$/g, '').trim());
  const parsed = parseFourLayerWhy(s);
  if (parsed.l4) return stripL4TrailingMetaForLength(parsed.l4.replace(/^[:\-\s"'\u201c]+|["'\u201d\s]+$/g, '').trim());
  const re = /[\[(]L4[\])]\s*([\s\S]*?)(?:\s*--\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS)\s*:|\s*\||$)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    if (isInlineProseL4Mention(s.slice(0, m.index), s.slice(m.index + 4))) continue;
    const val = stripL4TrailingMetaForLength(m[1].replace(/^[:\-\s"'\u201c]+|["'\u201d\s]+$/g, '').trim());
    if (val) return val;
  }
  return '';
}

function layL4Ok(
  line: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
  nonBreakingLine = false,
): { ok: boolean; why?: string } {
  const s = String(line || '');
  const l4Text = extractLayL4Text(s);
  if (!l4Text) return { ok: false, why: 'no [L4] step' };
  const l1Refs = layTags(s, 1);
  const l3Refs = layTags(s, 3);
  const exhibitedCount = new Set([...l1Refs, ...l3Refs]).size;
  const parsed = parseFourLayerWhy(s);
  const sub = checkSubstantiveL4Inference(l4Text, exhibitedCount, parsed, JUDGE_L4_MAX_CHARS, nonBreakingLine);
  if (!sub.ok) return { ok: false, why: sub.reason };
  // Wave AE v3 (`WALL-15548` Item 1) + Wave AF (`WALL-15564` K1): verify `[L4]` actually draws on
  // `>= 2` shown lower layers AND every verse-bound quote in `[L4]` stands verbatim in `kjvMap`.
  const l4Combined = parsed.l4Blocks && parsed.l4Blocks.length > 0 ? parsed.l4Blocks.join(' ') : l4Text;
  const k1Chk = verifyL4RefBoundQuotesAgainstKjv(l4Combined, kjvMap, parsed.l2);
  if (!k1Chk.ok) return { ok: false, why: k1Chk.reason };
  if (parsed.l1 && parsed.l3.length > 0) {
    const twoLayer = checkL4TwoLayerFooting(l4Combined, {
      l1: parsed.l1,
      l2: parsed.l2,
      l3: parsed.l3,
      l2Valid: parsed.l2.length > 0 && layCheckL2(s).ok,
    });
    if (!twoLayer.ok) return { ok: false, why: twoLayer.reason };
  }
  // Commitment 13: when `-- FROM:` cites specific verse refs, verify each stands in [L1] or [L3] on the line.
  const fromM = s.match(/--\s*FROM\s*:\s*([\s\S]*?)(?:\s*--\s*(?:MEETS|WHY\s+IT\s+FAILS)\s*:|$)/i);
  if (fromM) {
    const allowedRefs = new Set([...l1Refs, ...l3Refs]);
    const fromRefs = [
      ...new Set(
        [...String(fromM[1] || '').matchAll(new RegExp(LAY_REF_SRC, 'g'))].map(m =>
          m[1].replace(/\s+/g, ' '),
        ),
      ),
    ];
    const stray = fromRefs.filter(r => !allowedRefs.has(r));
    if (allowedRefs.size > 0 && stray.length > 0) {
      return { ok: false, why: `-- FROM: cites ${stray.join(', ')} absent from [L1]/[L3]` };
    }
  }
  return { ok: true };
}

function layIsAdvRK(s: string): boolean {
  const h = String(s || '').replace(/[*_`]+/g, '').trim();
  if (/^[\s>*_-]*RESULT\s*:/i.test(h)) {
    const rm = h.match(
      /^[\s>*_-]*RESULT\s*:\s*(?:\([^)]*\)\s*)?(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b/i,
    );
    return rm ? LAY_ADV_RK_RE.test(rm[1]) : LAY_ADV_RK_RE.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);
  }
  if (/^[\s>*_-]*(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:\s*(?:D\d+|C\d+|CK)\b/i.test(h)) {
    const km = h.match(
      /^[\s>*_-]*(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)\b/i,
    );
    return km ? LAY_ADV_RK_RE.test(km[1]) : LAY_ADV_RK_RE.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);
  }
  return LAY_ADV_RK_RE.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);
}

function layGMap(text: string): Record<string, string> {
  const G: Record<string, string> = {};
  for (const raw of String(text || '').split('\n')) {
    const l = raw.replace(/[*_`]+/g, '').trim();
    if (!l || /^\[(?:AUDIT|EXTRACTOR)\b/.test(l)) continue;
    const m = l.match(
      /^[\s>-]*(?:\d+[.)]\s*)?(?:FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i,
    );
    const gi = l.search(/GROUND\s*:/i);
    if (!m || gi < 0) continue;
    const k = `${m[1]} VS ${m[2]}`.toUpperCase();
    G[k] = (G[k] || '') + ' ' + l.slice(gi).replace(/\s+/g, ' ');
  }
  return G;
}

export function layRulCards(text: string, side: string): string[] {
  const L = String(text || '').replace(/\\n/g, '\n').replace(/\\"/g, '"').split('\n');
  const out: string[] = [];
  let cur: string | null = null;
  for (const r of L) {
    const t = r.replace(/[*_`]+/g, '').trim();
    if (/^RULING\s*(?:--|:)/i.test(t)) {
      if (cur) out.push(cur);
      cur = t;
    } else if (cur) {
      if (!t || /^\[?(?:COLLISION|KEYSTONE|RESULT|CHALLENGER|DEFENDER)\b/i.test(t)) {
        out.push(cur);
        cur = null;
      } else {
        cur += ' ' + t;
      }
    }
  }
  if (cur) out.push(cur);
  return out.filter(
    c =>
      /\b(?:UNEXHIBITED|CONCEDED)\b/i.test(c) &&
      (side === 'CHALLENGER' ? /CHALLENGER/i.test(c) : !/CHALLENGER/i.test(c)),
  );
}

/**
 * Wave AG (`WALL-15572` / `W4 N1`): extracts ALL `RULING -- ...` premise cards for `side`
 * (`UNEXHIBITED`, `CONCEDED`, and `SPARED`) so `E-PREM` Send-Back/Gate `KEEP` checks evaluate the
 * `CONCEDED LINKS:` summary line joined with its supporting `RULING` cards.
 */
export function layAllRulCards(text: string, side: string): string[] {
  const L = String(text || '').replace(/\\n/g, '\n').replace(/\\"/g, '"').split('\n');
  const out: string[] = [];
  let cur: string | null = null;
  for (const r of L) {
    const t = r.replace(/[*_`]+/g, '').trim();
    if (/^RULING\s*(?:--|:)/i.test(t)) {
      if (cur) out.push(cur);
      cur = t;
    } else if (cur) {
      if (!t || /^\[?(?:COLLISION|KEYSTONE|RESULT|CHALLENGER|DEFENDER)\b/i.test(t)) {
        out.push(cur);
        cur = null;
      } else {
        cur += ' ' + t;
      }
    }
  }
  if (cur) out.push(cur);
  return out.filter(
    c =>
      /\b(?:UNEXHIBITED|CONCEDED|SPARED|PREMISE)\b/i.test(c) &&
      (side === 'CHALLENGER' ? /CHALLENGER/i.test(c) : !/CHALLENGER/i.test(c)),
  );
}

/**
 * Wave AG (`#3237` / `#3239` Item 4): recognizes a PURE `CONCEDED (stated)` record-citation line
 * quoting a verbatim `[CRn]`/`[DRn]` concession string with ZERO `UNEXHIBITED` or `SPARED`
 * substantive reasoning rulings on the line. Never exempts `UNEXHIBITED` or `SPARED` rulings.
 */
export function isPureStatedConcessionLine(line: string, why = ''): boolean {
  const s = String(line || '').replace(/[*_`]+/g, '').trim();
  if (!/^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(s)) return false;
  if (!/\bCONCEDED\s*\(\s*stated\s*\)/i.test(s)) return false;
  if (/\b(?:UNEXHIBITED|SPARED|VOID)\b/i.test(s)) return false;
  const combined = `${s} ${String(why || '')}`;
  return /\[(?:CR|DR)[1-4]\]/i.test(combined) && /["\u201c][^"\u201c\u201d]{6,}["\u201d]/.test(combined);
}

function layRun6(line: string, txt: string): string | null {
  if (!txt) return null;
  const T = ' ' + txt + ' ';
  const qs: string[] = [];
  String(line || '')
    .replace(/\\+"/g, '"')
    .replace(LAY_QR_RE, m => {
      if (m.length >= 10) qs.push(m.slice(1, -1));
      return m;
    });
  for (const q of qs) {
    const w = layNorm(q).split(' ').filter(Boolean);
    for (let i = 0; i + 6 <= w.length; i++) {
      const r = w.slice(i, i + 6).join(' ');
      if (T.includes(' ' + r + ' ')) return r;
    }
  }
  return null;
}

function layLyr4(
  l: string,
  kjvMap: Map<string, string> | Record<string, string> | null | undefined,
  isRK: boolean,
  G: Record<string, string> | null,
): { ok: boolean; why: string } {
  const f: string[] = [];
  const a1 = layCheckL1(l, kjvMap);
  if (!a1.ok) {
    f.push(a1.s === 'NOT COUNTED' ? 'no counted [L1] (words do not stand in KJV verse)' : 'no [L1] with verse quotation');
  }
  const c2 = layCheckL2(l);
  if (!c2.ok && c2.why) f.push(c2.why);
  const a = layTags(l, 1);
  const c3 = layTags(l, 3).filter(r => !a.includes(r));
  if (!c3.length) f.push('no [L3] cross-reference distinct from [L1]');
  else if (!layL3HasQuote(l)) f.push('its [L3] carries no KJV quotation');
  else {
    const l3Segs = String(l || '')
      .split(/(?=[\[(]L3[\])])/i)
      .slice(1)
      .map(
        seg =>
          seg.split(
            /\[(?:L[124])\]|\(\s*L[124]\s*\)|--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY\s+IT\s+FAILS|POINT|CARRIED\s+BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\|\||\n/i,
          )[0],
      );
    const l3Cap = checkL3VerseCap(l3Segs, a);
    if (!l3Cap.ok) f.push(l3Cap.reason);
  }
  if (isRK && G) {
    const labs = [
      ...new Set(
        [...String(l || '').matchAll(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/gi)].map(m =>
          `${m[1]} VS ${m[2]}`.toUpperCase(),
        ),
      ),
    ];
    const gr = labs.map(x => G[x] || '').join(' ');
    if (labs.length && gr.trim() && c3.length) {
      const hasRef = (g: string, r: string) =>
        new RegExp(
          '(?:^|[^A-Za-z0-9])' +
            r.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&').replace(/ /g, '\\s+') +
            '(?![0-9]|:\\d)',
        ).test(g);
      const ms = c3.filter(r => !hasRef(gr, r));
      if (ms.length) f.push(`[L3] ${ms.join(', ')} stands in no GROUND of ${labs.join(', ')}`);
    }
  }
  const l4Chk = layL4Ok(l, kjvMap);
  if (!l4Chk.ok) f.push(l4Chk.why || 'no [L4] step');
  return { ok: !f.length, why: f.join('; ') };
}

/**
 * Wave BH (`WALL-15966 B4`): deterministic summary/verdict header guard for `E-LAY` target hygiene.
 * `E-LAY` must NEVER target summary/verdict header lines (`RESULT:`, `CONCEDED LINKS:`,
 * `DEFENSE STANDING:`, `CHALLENGE STANDING:`, `FINAL:`, `VERDICT SUMMARY:`) -- ONLY actual
 * layerable grade/claim lines (`D<n> vs C<m>`, `FORCED:`, `ANSWER CHECK:`, `KEYSTONE:`).
 */
export function isNonLayerableSummaryHeaderLine(line: string): boolean {
  const clean = String(line || '')
    .replace(/[*_`]+/g, '')
    .replace(/^(?:[-\u2022>]|#+|\d+[.)])\s*/, '')
    .trim();
  return /^(?:RESULT|(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|FINAL|VERDICT\s+SUMMARY)\s*:/i.test(
    clean,
  );
}

/**
 * Full verbatim TypeScript port of live Rev 49 `LIB[3497]` `LAY` (`pkgLAY` / Phase 3 `K-LYR` Promotion):
 * enforces LIVE layerable grade/claim kinds (`STANDS-L1`, `ADVERSE-COL`, `ADVERSE-AC`, `KEYSTONE`)
 * with real `kjvMap` verification and full `[L1]+[L2]+[L3]+[L4]` checking, plus TRIAL kinds (`STANDS-FIT`, `UND-SIDES`).
 * Wave AC v3 (`WALL-15510`): NARROWING (1)-(3) blanket four-layer exemption removed; `LAY_UNANS_RE` and
 * `LAY_ECBF_RE` first-pass skips remain intact.
 * Wave BH (`WALL-15966 B4`): skips non-layerable summary/verdict header lines (`RESULT:`, `CONCEDED LINKS:`,
 * `DEFENSE STANDING:`, `CHALLENGE STANDING:`, `FINAL:`, `VERDICT SUMMARY:`).
 */
export function scanPkgLayFourLayerProof(
  judgeText: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
  rounds?: DebateRoundsMap | null,
): PkgLayFinding[] {
  // Wave AV (`BUG-R42-1`): unwrap JSON-wrapped judge payloads (`{"reasoning":"...\\n..."}`) via `krulText`
  // before line-splitting so `E-LAY` scans symmetrically across all primary & alternate seats.
  const unwrappedText = krulText(String(judgeText || '')).T || String(judgeText || '');
  const out: PkgLayFinding[] = [];
  const G = layGMap(unwrappedText);
  const sC = rounds
    ? (['CR1', 'CR2', 'CR3', 'CR4'] as const)
        .map(k => layOwn(rounds[k] || ''))
        .filter(Boolean)
        .join(' | ')
    : '';
  const sD = rounds
    ? (['DR1', 'DR2', 'DR3', 'DR4'] as const)
        .map(k => layOwn(rounds[k] || ''))
        .filter(Boolean)
        .join(' | ')
    : '';
  const hasRounds = Boolean(sC || sD);
  const allLines = unwrappedText.split('\n');

  for (const raw of allLines) {
    const l = raw.trim();
    if (!l || /^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)) continue;
    const lc = l.replace(/[*_`]+/g, '').replace(/^(?:[-\u2022]|\d+[.)])\s*/, '').trim();
    if (isNonLayerableSummaryHeaderLine(lc)) continue;

    // 1. STANDS / UNDERDETERMINED collision lines (`STANDS-L1` LIVE + `STANDS-FIT` / `UND-SIDES` TRIAL)
    const stM = lc.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b(?:\([^)\n]*\)|[^:\n])*:\s*(STANDS|UNDERDETERMINED)\b/i);
    if (stM) {
      const lab = `${stM[1].toUpperCase()} vs ${stM[2].toUpperCase()}`;
      const g = stM[3].toUpperCase();
      if (g === 'STANDS') {
        const a = layCheckL1(lc, kjvMap);
        if (!a.ok) {
          out.push({
            kind: 'STANDS-L1',
            trial: false,
            side: 'JUDGE',
            link: lab,
            pair: lab,
            line: l,
            why:
              'a STANDS line with no counted [L1] (Commitment 13: every grade carries [L1], the verse words quoted as the record holds them)' +
              (a.s === 'NOT COUNTED' ? '; its [L1] words do not stand in the verse named' : ''),
          });
          continue;
        }
        // Wave AF (`WALL-15568` B3): when a STANDS collision line states `[L4]` / `DECIDES [L4]`,
        // enforce the same substantive [L4] + N1 + K1 + both-readings check symmetrically.
        if (/[\[(]L4[\])]|--\s*DECIDES\s*\[L4\]/i.test(lc)) {
          const l4Chk = layL4Ok(lc, kjvMap, true);
          if (!l4Chk.ok) {
            out.push({
              kind: 'STANDS-L1',
              trial: false,
              side: 'JUDGE',
              link: lab,
              pair: lab,
              line: l,
              why: `a STANDS line whose [L4] fails substantive four-layer check: ${l4Chk.why || 'no [L4] step'} (Commitment 13)`,
            });
            continue;
          }
        }
        if (hasRounds && !layRun6(l, `${sC} | ${sD}`)) {
          out.push({
            kind: 'STANDS-FIT',
            trial: true,
            side: 'JUDGE',
            link: lab,
            pair: lab,
            line: l,
            why: 'a STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)',
          });
        }
        continue;
      }
      if (/[\[(]L4[\])]|--\s*DECIDES\s*\[L4\]/i.test(lc)) {
        const l4Chk = layL4Ok(lc, kjvMap, true);
        if (!l4Chk.ok) {
          out.push({
            kind: 'STANDS-L1',
            trial: false,
            side: 'JUDGE',
            link: lab,
            pair: lab,
            line: l,
            why: `an UNDERDETERMINED line whose [L4] fails substantive four-layer check: ${l4Chk.why || 'no [L4] step'} (Commitment 13)`,
          });
          continue;
        }
      }
      if (hasRounds) {
        const c = layRun6(l, sC);
        const d = layRun6(l, sD);
        const undecidedOn = undecidedPressesFinalEnabled();
        if (undecidedOn ? (!c && !d) : (!c || !d)) {
          out.push({
            kind: 'UND-SIDES',
            trial: true,
            side: 'JUDGE',
            link: lab,
            pair: lab,
            line: l,
            why: undecidedOn
              ? 'an UNDERDETERMINED line that does not quote 6 words in a row of the open step or unmet press (Commitment 13)'
              : `an UNDERDETERMINED line that does not quote 6 words in a row from each side (${!c && !d ? 'neither side' : !c ? 'not the defender' : 'not the challenger'}) (Commitment 13)`,
          });
        }
      }
      continue;
    }

    if (LAY_DERIVED_RE.test(lc)) continue;

    // 2. ADVERSE-COL (DEFENDER/CHALLENGER LINK BROKEN or FORCED)
    const advM = lc.match(
      /^(D\d+)\s+vs\.?\s+(C\d+)\b(?:\([^)\n]*\)|[^:\n])*:\s*(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i,
    );
    const fM = lc.match(/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (advM || fM) {
      if (LAY_UNANS_RE.test(lc) || LAY_ECBF_RE.test(lc) || k7cc2024({ rule: 'K-G4', line: l })) continue;
      const lab = advM
        ? `${advM[1].toUpperCase()} vs ${advM[2].toUpperCase()}`
        : `${fM![1].toUpperCase()} vs ${fM![2].toUpperCase()}`;
      const r4 = layLyr4(lc, kjvMap, false, G);
      if (!r4.ok) {
        out.push({
          kind: 'ADVERSE-COL',
          trial: false,
          forced: Boolean(fM),
          side: advM ? advM[3].toUpperCase() : 'JUDGE',
          link: fM ? `FORCED ${lab}` : lab,
          pair: lab,
          line: l,
          why: `an adverse collision grade missing required layer(s): ${r4.why} (Commitment 13, K-LYR)`,
        });
      }
      continue;
    }

    // 3. ADVERSE-AC (ANSWER CHECK ... MISSES|FAILS)
    const acM = lc.match(
      /^ANSWER\s+CHECK\s*:\s*(.+?)\s*(?:--|\u2014)\s*\[((?:CR|DR)[1-4][^\]]*)\][\s\S]*?(?:--|\u2014)\s*(MISSES|FAILS)\b/i,
    );
    if (acM) {
      if (/(?:--|\u2014)\s*ANSWER\s*:\s*NONE\b/i.test(lc) || /\bUNPROVEN\b/i.test(lc)) continue;
      const r4 = layLyr4(lc, kjvMap, false, G);
      if (!r4.ok) {
        out.push({
          kind: 'ADVERSE-AC',
          trial: false,
          side: /^CR/i.test(acM[2]) ? 'DEFENDER' : 'CHALLENGER',
          link: `${acM[1].replace(/\s+/g, ' ').trim()} [${acM[2].toUpperCase()}]`,
          line: l,
          why: `an adverse ANSWER CHECK (${acM[3].toUpperCase()}) missing required layer(s): ${r4.why} (Commitment 13, K-LYR)`,
        });
      }
      continue;
    }

    // 4. ADVERSE-PREM (CONCEDED LINKS / CHALLENGER CONCEDED LINKS with UNEXHIBITED > 0; Wave AU Ruling 127: UNEXHIBITED lines ONLY)
    const cm = lc.match(/^(?:(DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:(.*)$/i);
    if (
      cm &&
      !/^\s*0\b/.test(cm[2].trim()) &&
      /\bUNEXHIBITED\b/i.test(cm[2]) &&
      !isPureStatedConcessionLine(lc)
    ) {
      const sd: 'DEFENDER' | 'CHALLENGER' = cm[1] && /^CHALLENGER$/i.test(cm[1]) ? 'CHALLENGER' : 'DEFENDER';
      const cards = layRulCards(judgeText, sd);
      const r4 = layLyr4(lc + (cards.length ? ' | ' + cards.join(' | ') : ''), kjvMap, false, G);
      if (!r4.ok) {
        out.push({
          kind: 'ADVERSE-PREM',
          trial: false,
          side: sd,
          link: `${sd} CONCEDED LINKS`,
          line: l,
          why: `an UNEXHIBITED count missing required layer(s): ${r4.why} (Commitment 13, K-LYR)`,
        });
      }
      continue;
    }

    // 5. KEYSTONE & RESULT (symmetric full 4-layer proof + collision label in BOTH directions, Wave AF B3 / WALL-15572 + WALL-17884 #2)
    const kM = lc.match(/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:\s*(D\d+|C\d+|CK)\b/i);
    const isR = /^RESULT\s*:/i.test(lc);
    if (!kM && !isR) continue;
    if (kM && /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:\s*(?:D\d+|C\d+|CK)\s*(?:--|\u2014|-|:)?\s*(?:WITHDRAWN|CONCEDED)\b/i.test(lc)) continue;
    const kId = kM ? kM[1].toUpperCase() : '';
    const kColPat = /^D\d+$/.test(kId)
      ? `${kId}\\s+vs\\.?\\s+C\\d+\\b`
      : /^C\d+$/.test(kId)
        ? `D\\d+\\s+vs\\.?\\s+${kId}\\b`
        : 'D\\d+\\s+vs\\.?\\s+C\\d+\\b';
    const kColExample = /^D\d+$/.test(kId)
      ? `${kId} vs C<m>`
      : /^C\d+$/.test(kId)
        ? `D<n> vs ${kId}`
        : 'D<n> vs C<m>';
    const hasNoColForK =
      Boolean(kM) &&
      !allLines.some(x =>
        new RegExp(
          `^\\s*(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*)?${kColPat}`,
          'i',
        ).test(x.replace(/[*_`]+/g, '')),
      );
    const lb =
      kM && hasNoColForK
        ? /(?:)/
        : kM
          ? new RegExp(`\\b${kColPat}`, 'i')
          : LAY_LBL_RE;
    const isAdv = layIsAdvRK(lc);
    if (isAdv) {
      const r4 = layLyr4(lc, kjvMap, true, G);
      const f: string[] = [];
      if (!lb.test(l)) {
        f.push(
          kM
            ? `names no collision line of ${kId} by its label (for example "${kColExample}")`
            : 'names no deciding collision line by its label (for example "D6 vs C6")',
        );
      }
      if (!r4.ok) f.push(`is missing required layer(s): ${r4.why}`);
      if (f.length) {
        out.push({
          kind: kM ? 'KEYSTONE' : 'RESULT',
          trial: false,
          adv: true,
          nocol: hasNoColForK,
          side: 'JUDGE',
          link: kM ? kId : 'RESULT',
          line: l,
          why: `an adverse ${kM ? 'KEYSTONE' : 'RESULT'} line that ${f.join(' and ')} (Commitment 13, K-LYR)`,
        });
      }
    } else {
      // Wave AF (`WALL-15568` B3 / Run 26 B2): enforce the SAME full four-layer check (`layLyr4`
      // including N1, K1, two-layer footing, and both-readings / "does not compel" / "remains disputed")
      // symmetrically on non-adverse `KEYSTONE: D<n>|C<n>|CK -- STANDS` and `RESULT:` judge lines!
      const r4 = layLyr4(lc, kjvMap, true, G);
      const f: string[] = [];
      if (!lb.test(l)) {
        f.push(
          kM
            ? `names no collision line of ${kId} by its label (for example "${kColExample}")`
            : 'names no deciding collision line by its label (for example "D6 vs C6")',
        );
      }
      if (!r4.ok) f.push(`is missing required layer(s): ${r4.why}`);
      if (f.length) {
        out.push({
          kind: kM ? 'KEYSTONE' : 'RESULT',
          trial: false,
          adv: false,
          nocol: hasNoColForK,
          side: 'JUDGE',
          link: kM ? kM[1].toUpperCase() : 'RESULT',
          line: l,
          why: `a ${kM ? 'KEYSTONE' : 'RESULT'} line that ${f.join(' and ')} (Commitment 13)`,
        });
      }
    }
  }
  return out;
}

export interface RechkHit {
  id: string;
  rule: string;
  status: 'NEW' | 'ALREADY IN THE ORIGINAL';
  why: string;
  line: string;
  extra_lines?: string[];
  original: string;
  audit_tag?: string;
}

/**
 * Pure TypeScript port of live Rev 49 `LIB[613]` `rechk2024` + `LIB[1562]` `__kcnt` (`K-RECHK` + `K-CNT`):
 * diffs changed lines between `origText` and `newText`, flags newly introduced `K-*` rule violations
 * with exact `original` line provenance + `[AUDIT v39: K-RECHK ...]` tags, and runs `__kcnt` (`K-CNT`,
 * pkgACT ASK 274) to catch `RULING -- premise N -- UNEXHIBITED` cards whose sole `NAMED BY:` verse
 * moved from adverse (`MISSES`/`FAILS`/`BROKEN`) to non-adverse.
 */
export function runRechk2024(
  origText: string,
  newText: string,
  opts: DeterministicCureAuditOptions = {},
): RechkHit[] {
  const before = runDeterministicCureAudit(origText, opts);
  const after = runDeterministicCureAudit(newText, opts);
  const beforeKeys = new Set(before.items.map(i => `${String(i.rule)}|${String(i.link || '')}`));
  const origLines = String(origText || '').split('\n').map(l => l.trim()).filter(Boolean);
  const newLines = String(newText || '').split('\n').map(l => l.trim()).filter(Boolean);
  const out: RechkHit[] = [];
  let seq = 0;

  for (const it of after.items) {
    const key = `${String(it.rule)}|${String(it.link || '')}`;
    if (beforeKeys.has(key)) continue;
    seq++;
    const linkTok = String(it.link || '').toUpperCase();
    const matchedOrig =
      (linkTok && origLines.find(l => l.toUpperCase().includes(linkTok))) || '';
    const id = `R${seq}`;
    const lineStr = String(it.line || '');
    const whyStr = String(it.why || '');
    const extraLines = Array.isArray((it as { extra_lines?: string[] }).extra_lines)
      ? ((it as { extra_lines?: string[] }).extra_lines || []).map(String).filter(Boolean)
      : undefined;
    out.push({
      id,
      rule: String(it.rule || 'K-B'),
      status: 'NEW',
      why: whyStr,
      line: lineStr,
      ...(extraLines && extraLines.length > 0 ? { extra_lines: extraLines } : {}),
      original: matchedOrig,
      audit_tag: `[AUDIT v39: K-RECHK -- CHANGE: ${id}; RULE: ${String(it.rule || 'K-B')}; NEW: ${whyStr}; LINE: ${lineStr.slice(0, 300)}; ORIGINAL: ${matchedOrig.slice(0, 300)}; TRIAL rule, record-only ; END]`,
    });
  }

  // LIB[1562] __kcnt (K-CNT, pkgACT ASK 274): moved adverse ANSWER CHECK / collision grade vs RULING UNEXHIBITED
  const VR = /\b((?:[1-3] )?(?:Song of Solomon|[A-Z][a-z]+)) (\d+):(\d+)\b/g;
  const firstV = (x: string) => {
    const m = x.match(VR);
    return m ? m[0] : null;
  };
  const allVs = (x: string) => [...new Set([...x.matchAll(VR)].map(m => m[0]))];
  const classifyLine = (raw: string) => {
    const l = raw.replace(/[*_`]+/g, '').replace(/^(?:[-\u2022]\s*)?/, '').trim();
    const ac = l.match(/^ANSWER CHECK\s*:\s*(.+?)\s+(?:--|\u2014|\u2013)\s/i);
    if (ac) {
      const g = (l.match(/(?:--|\u2014|\u2013)\s*(MEETS|MISSES|FAILS)\b/) || [])[1] || '';
      const sm = l.match(/[\[(]\s*(CR|DR)[1-4]\b[^\])]*[\])]/i);
      const sd = sm ? (/CR/i.test(sm[1]) ? 'DEFENDER' : 'CHALLENGER') : '';
      return { k: 'AC' as const, v: firstV(ac[1]), sd, pair: '', bad: /^(?:MISSES|FAILS)$/.test(g), g };
    }
    const cl = l.match(/^(D\d+)\s+vs\.?\s+(C\d+)\s*\(([^)]*)\)\s*:\s*([A-Z][A-Z -]*[A-Z])/i);
    if (cl) {
      const gr = cl[4].trim();
      const sd = /^CHALLENGER\b/i.test(gr) ? 'CHALLENGER' : /^DEFENDER\b/i.test(gr) ? 'DEFENDER' : '';
      return { k: 'CL' as const, v: firstV(cl[3]), sd, pair: `${cl[1]} vs ${cl[2]}`.toUpperCase(), bad: /\bBROKEN\b/i.test(gr), g: gr };
    }
    return null;
  };
  const skey = (z: { sd: string; v: string | null }) => (z.sd ? `${z.sd}|${z.v}` : `|${z.v}`);
  const origClassified = origLines.map(l => ({ raw: l, c: classifyLine(l) })).filter(x => x.c && x.c.bad && x.c.v);
  const newClassified = newLines.map(l => ({ raw: l, c: classifyLine(l) })).filter(x => x.c && x.c.v);
  const moved = new Map<string, { orig: string; now: string }>();
  for (const o of origClassified) {
    const oc = o.c!;
    const hit = newClassified.find(
      n =>
        n.c!.k === oc.k &&
        n.c!.v === oc.v &&
        (!oc.sd || !n.c!.sd || n.c!.sd === oc.sd) &&
        (oc.k !== 'CL' || n.c!.pair === oc.pair),
    );
    if (hit && !hit.c!.bad) {
      const k = skey(oc);
      if (!moved.has(k)) {
        moved.set(k, {
          orig: o.raw,
          now: oc.k === 'AC' ? `ANSWER CHECK ${oc.v} now ${hit.c!.g}` : `${oc.pair} (${oc.v}) now ${hit.c!.g}`,
        });
      }
    }
  }
  if (moved.size > 0) {
    const stillBad = new Set(newClassified.filter(n => n.c!.bad).map(n => skey(n.c!)));
    for (let i = 0; i < newLines.length; i++) {
      const m = newLines[i].replace(/[*_`]+/g, '').replace(/^(?:[-\u2022]\s*)?/, '').match(/^RULING\s*(?:--|\u2014|\u2013|:)\s*(.*)$/i);
      if (!m) continue;
      const sg = m[1].split(/\s+(?:--|\u2014|\u2013)\s+/);
      const tg = (sg[0] || '').trim();
      const gr = (sg.length > 1 ? sg[sg.length - 1] : '').trim();
      if (!/^(?:(?:DEFENDER|CHALLENGER)\s+)?premise\s+\d+\b/i.test(tg) || !/^UNEXHIBITED\b/i.test(gr)) continue;
      let nb = '';
      for (let k = i + 1; k < newLines.length && k <= i + 8; k++) {
        if (/^(?:[-\u2022]\s*)?RULING\s*(?:--|\u2014|\u2013|:)/i.test(newLines[k].replace(/[*_`]+/g, ''))) break;
        const f = newLines[k].replace(/[*_`]+/g, '').match(/^NAMED BY\s*:\s*(.*)$/i);
        if (f) {
          nb = f[1];
          break;
        }
      }
      const vs = allVs(nb);
      const isC =
        /\bchallenger\b|\(\s*C\d+\s*\)/i.test(tg) ||
        (!/\bdefender\b|\bLINK\b|\(\s*D\d+\s*\)/i.test(tg) && /\bDR[1-4]\b/i.test(nb));
      const rsd = isC ? 'CHALLENGER' : 'DEFENDER';
      const keyOf = (v: string) => (moved.has(`${rsd}|${v}`) ? `${rsd}|${v}` : moved.has(`|${v}`) ? `|${v}` : null);
      if (!vs.length || !vs.every(v => { const k = keyOf(v); return Boolean(k && !stillBad.has(k)); })) continue;
      const mv = moved.get(keyOf(vs[0])!)!;
      seq++;
      const id = `R${seq}`;
      const actualRulingLine = newLines[i];
      const whyStr = `${tg} is still counted UNEXHIBITED, but its NAMED BY line (${nb.slice(0, 160)}) names only ${vs.join(', ')}, and this change moved that grade (${mv.now}); the count is not re-derived (pkgACT, ASK 274)`;
      out.push({
        id,
        rule: 'K-CNT',
        status: 'NEW',
        why: whyStr,
        line: actualRulingLine,
        original: mv.orig,
        audit_tag: `[AUDIT v39: K-RECHK -- CHANGE: ${id}; RULE: K-CNT; NEW: ${whyStr}; LINE: ${actualRulingLine.slice(0, 300)}; ORIGINAL: ${mv.orig.slice(0, 300)}; TRIAL rule, record-only ; END]`,
      });
    }
  }
  // Wave N (`BUG-TS12-1` / Claude `WALL-15112`/`15113` `B2`): run deterministic `checkKTally` inside
  // `K-RECHK` whenever either `origText` or `newText` carries a `ROUND TALLY` so any post-send-back
  // tally mismatch or deleted tally is caught and audited (non-evicting soft rule `K-TALLY` preserved).
  const beforeTallyProbe = checkKTally(origText, { allowMissingForLegacy: true });
  const afterTallyProbe = checkKTally(newText, { allowMissingForLegacy: true });
  if (beforeTallyProbe.parsed.present || afterTallyProbe.parsed.present) {
    const beforeTally = checkKTally(origText, { allowMissingForLegacy: false });
    const afterTally = checkKTally(newText, { allowMissingForLegacy: false });
    const beforeTallyKeys = new Set(beforeTally.violations.map(v => `${v.code}|${v.link}`));
    for (const v of afterTally.violations) {
      const tk = `${v.code}|${v.link}`;
      if (beforeTallyKeys.has(tk)) continue;
      seq++;
      const id = `R${seq}`;
      const linkTok = String(v.link || '').toUpperCase();
      const matchedOrig =
        (linkTok && origLines.find(l => l.toUpperCase().includes(linkTok))) ||
        origLines.find(l => /^\s*[*_`]*TALLY\s+TOTAL\s*:/i.test(l)) ||
        '';
      out.push({
        id,
        rule: 'K-TALLY',
        status: 'NEW',
        why: v.why,
        line: v.line,
        original: matchedOrig,
        audit_tag: `[AUDIT v39: K-RECHK -- CHANGE: ${id}; RULE: K-TALLY; NEW: ${v.why}; LINE: ${v.line.slice(0, 300)}; ORIGINAL: ${matchedOrig.slice(0, 300)}; SOFT rule, non-evicting ; END]`,
      });
    }
  }

  return out;
}

/**
 * Wave E v2 (`WALL-14784 P5/B3`): deterministic post-recompute contradiction detector
 * catching stale pre-flip reasoning prose left in a judgment after send-back/gate recompute:
 * (i) `HELD` / `CONCEDED LINKS: 0` judgments still citing active `FORCED` lines or
 *     `"breaks at D<n>"` / `"unexhibited defender premises"`;
 * (ii) `RULING` cards with non-adverse headers (`SPARED` / `UNDERDETERMINED` / `STANDS`)
 *      whose `APPLIED:` line still carries adverse conclusions (`fail`/`unexhibited`/`misses`/`broken`);
 * (iii) opening `BROKEN` / `VERDICT` paragraphs naming a link `D<n>` whose collision pair in the
 *       same judgment flipped to `UNDERDETERMINED` / `STANDS`.
 */
export function auditPostRecomputeContradictions(text: string): {
  contradictions: string[];
  audit_mark: string | null;
} {
  const s = String(text || '');
  if (!s.trim()) return { contradictions: [], audit_mark: null };
  const lines = s.split(/\r?\n/);
  const findings: string[] = [];

  const isHeld =
    /\b(?:FRAMEWORK\s+VERDICT|VERDICT)\s*:\s*HELD\b/i.test(s) ||
    /\bRESULT\s*:\s*DEFENDER\s+WINS\b/i.test(s);
  const defConcededZero = /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*0\b/im.test(s);

  // Build map of non-adverse Defender links from final COLLISION POINTS lines
  const nonAdverseDefLinks = new Set<string>();
  const brokenDefLinks = new Set<string>();
  for (const ln of lines) {
    const clean = ln.replace(/[*_`]+/g, '').trim();
    const pm = clean.match(
      /^(?:[-\u2022]\s*|\d+[.)]\s*)?(?:FORCED(?:\s*\([^)]*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+C\d+\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i,
    );
    if (!pm) continue;
    const dId = pm[1].toUpperCase();
    const gr = pm[2].replace(/\s+/g, ' ').toUpperCase();
    if (gr === 'DEFENDER LINK BROKEN') brokenDefLinks.add(dId);
    else nonAdverseDefLinks.add(dId);
  }
  const onlyNonAdverseDefLinks = new Set(
    [...nonAdverseDefLinks].filter(d => !brokenDefLinks.has(d)),
  );

  // (i) HELD / CONCEDED LINKS: 0 still citing active FORCED lines or unexhibited defender premises
  if (isHeld || defConcededZero) {
    for (let i = 0; i < lines.length; i++) {
      const clean = lines[i].replace(/[*_`]+/g, '').trim();
      if (!clean || /^\[AUDIT\b/.test(clean) || /\[superseded\b/i.test(clean)) continue;
      if (/\bwith\s+FORCED\s+lines\b/i.test(clean)) {
        findings.push(`L${i + 1}: HELD/0-conceded judgment still cites active FORCED lines`);
      }
      if (
        defConcededZero &&
        /\b(?:one|two|three|four|five|six|\d+)\s+unexhibited\s+defender\s+premises?\b/i.test(clean)
      ) {
        findings.push(`L${i + 1}: CONCEDED LINKS: 0 judgment still cites unexhibited defender premises`);
      }
    }
  }

  // (ii) RULING cards with non-adverse headers whose APPLIED: line still carries adverse prose
  const rulingNonAdverseRe =
    /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(SPARED|UNDERDETERMINED|STANDS)\b/i;
  for (let i = 0; i < lines.length; i++) {
    const clean = lines[i].replace(/[*_`]+/g, '').trim();
    const rm = clean.match(rulingNonAdverseRe);
    if (!rm) continue;
    const target = rm[1].trim();
    const grade = rm[2].toUpperCase();
    for (let j = i + 1; j < lines.length && j <= i + 8; j++) {
      const alClean = lines[j].replace(/[*_`]+/g, '').trim();
      if (!alClean || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(alClean) || /^\[AUDIT\b/.test(alClean)) break;
      if (/^APPLIED(?:\s*\[[^\]]*\])?\s*:/i.test(alClean)) {
        if (/\[superseded\s+(?:after\s+send-back\s+)?recompute/i.test(alClean)) break;
        if (
          /\b(?:so\s+the\s+premise\s+and\s+keystone\s+fail|the\s+record\s+shows\s+it\s+does\s+not|answers?\s+to\s+[^.;]{1,60}\s+MISS\b|reduces\s+of\s+the\s+Holy\s+Ghost|places?\s+a\s+begetting\s+inside\s+the\s+espousal|fails?\s+at\s+collision|not\s+established\s+by\s+the\s+cited\s+rows)\b/i.test(
            alClean,
          )
        ) {
          findings.push(
            `L${j + 1}: RULING ${target} (${grade}) APPLIED line retains pre-flip adverse prose`,
          );
        }
        break;
      }
    }
  }

  // (iii) Opening summary lines naming a retracted D<n> link as broken
  if (onlyNonAdverseDefLinks.size > 0) {
    for (let i = 0; i < Math.min(lines.length, 40); i++) {
      const clean = lines[i].replace(/[*_`]+/g, '').trim();
      if (!clean || /^\[AUDIT\b/.test(clean) || /\[superseded\b/i.test(clean)) continue;
      const bm = clean.match(/\bbreaks?\s+at\s+([^.;\n]{1,80})/i);
      if (!bm) continue;
      const mentioned = [...bm[1].matchAll(/\b(D\d+)\b/gi)].map(m => m[1].toUpperCase());
      const retracted = mentioned.filter(d => onlyNonAdverseDefLinks.has(d));
      if (retracted.length > 0) {
        findings.push(
          `L${i + 1}: opening summary still states chain breaks at retracted link(s) ${retracted.join(',')}`,
        );
      }
    }
  }

  const deduped = [...new Set(findings)].slice(0, 12);
  return {
    contradictions: deduped,
    audit_mark:
      deduped.length > 0
        ? `[AUDIT: POST-RECOMPUTE CONTRADICTION -- ${deduped.join('; ')}]`
        : null,
  };
}
