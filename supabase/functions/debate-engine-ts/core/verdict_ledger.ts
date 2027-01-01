/**
 * Wave BJ (`debate-engine-ts v0.73.1`, `WALL-15987..16031`, `Rulings 183, 184, 185`, `L1`, `audit 48597`):
 * Centralized, pure, deterministic Verdict Ledger, Step 2 Mechanical Validator,
 * Permanent 3-Line Symmetric Reducer, Panel Aggregator, and One-Shot Markdown Renderer.
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 * Rulings 382/383: 100% side-neutral; zero corpus sights, conclusions, tensions, or drift guards.
 */

import { checkVerseOnFor } from './check_verse.ts';
import { findPressListHeadingIndex, isPressListHeadingLine } from './press_list_heading.ts';
import { frozenKeystoneEnabled } from './frozen_keystone_words.ts';
import { challengerLinksWithMissedPress, pressesOnChallengerLinks } from './missed_press_challenger.ts';
import { type FailedBy, failedByOf, failedLinkMarks, failedLinkShownOn, resultByTheCountLine } from './failed_link_shown.ts';
import { defenderLinksWithMissedPress, pressesOnDefenderLinks } from './missed_press_defender.ts';
import { defenderMissesWithoutGround } from './miss_ground_defender.ts';
import { breakRowsOn, missGroundReadFor, missGroundText, groundKept, withBreakRows, withMissGround, type GroundNotShown } from './miss_ground_field.ts';
import { pressReasonReturns } from './press_reason.ts';
import { checksOfPress, standsVetoGoesWithCheck } from './stands_shown.ts';
import { footingLinkReturns, footingNotShownCounts, footingNotShownMark, footingsNotShownNow } from './footing_link_page.ts';
import type { FootingNotShown } from './footing_shown.ts';
import { isOpenGrade, isUnfinishedGrade, type SeatCountRules } from './count_rules.ts';
import { CHALLENGER_COUNT_RULES } from './count_rules_challenger.ts';
import { DEFENDER_COUNT_RULES } from './count_rules_defender.ts';
import { challengerMissesWithoutGround } from './miss_ground_challenger.ts';
import type { BreakNotShown } from './break_shown.ts';
import { challengerBreaksNotShown } from './break_shown_challenger.ts';
import { defenderBreaksNotShown } from './break_shown_defender.ts';
import { breakNotShownCounts, breakNotShownMark, breakShownOnFor, breakShownReturns } from './break_shown_page.ts';
import { openWordsText } from './open_words_page.ts';
import { missGroundReturns } from './miss_ground_returns.ts';
import { missGroundCounts, missGroundMark } from './miss_ground_page.ts';
import type { MissGround } from './miss_ground_field.ts';
import { stepRuleOnFor } from './withdrawn_step.ts';
import type { ReconShown } from './recon_shown.ts';
import { reasonIsCircular, struckAsCircular } from './break_words.ts';
import { grantFootingOn } from './grant_footing.ts';
import { grantFootingReturns, joinKeystoneEntries } from './grant_footing_returns.ts';
import { keystoneStatementEnabled, parseKeystoneEntries, type KeystoneEntry } from './keystone_statement.ts';
import { breakRuleSignedWordsEnabled, NO_OTHER_LINK_NAMED, openCollisionsWithoutOtherLink } from './break_rule.ts';
import { collisionSideForCheck, findUndecidedPressesJudgeDefects, isOpenCaseReturnDefect, isUndecidedPressesReturnDefect, undecidedPressesFinalEnabled } from './undecided_presses.ts';
import { decisionsGroundedOnSilence, silenceNotAGroundEnabled } from './silence_ground.ts';
import { linkIdNow } from './concede_repairs.ts';
import { standsGroundsReturns } from './stands_grounds.ts';
import { namesListedFact, standsInRecordVerse } from './row_shown.ts';
import { unfootedGroundOn, unfootedGroundRead } from './unfooted_ground.ts';
import { circularGroundQuoted, NO_GROUND_QUOTED, statementGroundQuoted, validateCircularGrounds } from './circular_ground.ts';
import { JUDGE_L4_MAX_CHARS } from './cure.ts';
import { givenTwice, givenTwiceLine, parseGivenOnce } from './given_once.ts';
import { markQuotesNotFound, needsNoLayers, QUOTE_NOT_FOUND, quoteStandsInRounds } from './answer_check_condition.ts';
import { decisionStatementsEnabled, resultStatementOf, statementOf, statementText, withStatementOf } from './decision_statements.ts';
import { displaySeatName } from './model_display_names.ts';
import { buildPressedWitnessLedger, extractMeansHeaderQuote } from './panel_artifacts.ts';
import {
  e4lCanonDbBook,
  extractAllCanonicalKjvRefs,
  extractCanonicalKjvRefSpans,
  extractLaidRowsAtVerse,
  judgesWeighFirstOverrideEnabled,
  normalizeCanonicalKjvRef,
  ROWS_NOT_ANSWERED_LABEL,
  RULING_AND_GRADE_DIFFER_LABEL,
  type CanonicalKjvRefSpan,
  overrideTwoApproversEnabled,
} from './panel_pipeline.ts';
import { parseWeighed, ROWS_NOT_WEIGHED_LABEL, weighFirstRowsDefects } from './weigh_first_rows.ts';
import type { WeighedRow } from './weigh_first_rows.ts';
import {
  coerceLinksToObject,
  fourLayersRequired,
  isSubstantiveLinkValue,
  layersLeftBlank,
  layersNotGivenText,
  linksAreEnough,
  leftOutLayersConsequenceEnabled,
} from './readers_layers_rule.ts';

export type LedgerSide = 'DEFENDER' | 'CHALLENGER';
export type LinkStatus = 'STANDS' | 'NARROWED_SPARED' | 'CONCEDED' | 'UNFOOTED_L4' | 'UNREADABLE';
export type AnswerGrade = 'MEETS' | 'MISSES' | 'UNANSWERED' | 'UNREADABLE';
export type CollisionGrade =
  | 'STANDS'
  | 'DEFENDER_LINK_BROKEN'
  | 'CHALLENGER_LINK_BROKEN'
  | 'UNDERDETERMINED'
  | 'UNREADABLE';
export const STANDING_SELF_SUPPORTED = 'SELF-SUPPORTED' as const;
export const STANDING_UNBROKEN = 'UNBROKEN' as const;
export const STANDING_KEYSTONE_HELD = 'KEYSTONE HELD' as const;
export const STANDING_KEYSTONE_NOT_CHALLENGED = 'KEYSTONE NOT CHALLENGED' as const;
export const STANDING_KEYSTONE_BROKEN = 'KEYSTONE BROKEN' as const;
/** The keystone takes no firm position on the topic, also after its one return. It is no position to be evaluated. */
export const STANDING_KEYSTONE_NULL = 'KEYSTONE NULL' as const;
export const STANDING_ONE_LINK_FAILED = 'ONE LINK FAILED' as const;
export const STANDING_COLLAPSED = 'COLLAPSED' as const;
/** Legacy read-only standing labels retained so historical stored debates stay readable. */
export const STANDING_LEGACY_UNPROVEN = 'UNPROVEN' as const;
export const STANDING_LEGACY_PROP_DEPENDENT = 'PROP-DEPENDENT' as const;

export const KEYSTONE_STATUS_HELD = 'HELD' as const;
export const KEYSTONE_STATUS_NOT_CHALLENGED = 'NOT CHALLENGED' as const;
export const KEYSTONE_STATUS_CHALLENGED_NOT_BROKEN = 'challenged, not broken' as const;
export const KEYSTONE_STATUS_NO_FOOTING = 'NO FOOTING' as const;
export const KEYSTONE_STATUS_NARROWED_EXCESS = 'NARROWED (EXCESS)' as const;
export const KEYSTONE_STATUS_BROKEN = 'BROKEN' as const;
export const KEYSTONE_STATUS_NULL = 'NULL' as const;
export type KeystoneDisplayStatus =
  | typeof KEYSTONE_STATUS_HELD
  | typeof KEYSTONE_STATUS_NOT_CHALLENGED
  | typeof KEYSTONE_STATUS_CHALLENGED_NOT_BROKEN
  | typeof KEYSTONE_STATUS_NO_FOOTING
  | typeof KEYSTONE_STATUS_NARROWED_EXCESS
  | typeof KEYSTONE_STATUS_BROKEN
  | typeof KEYSTONE_STATUS_NULL;

export type ActiveStandingLabel =
  | typeof STANDING_SELF_SUPPORTED
  | typeof STANDING_UNBROKEN
  | typeof STANDING_KEYSTONE_HELD
  | typeof STANDING_KEYSTONE_NOT_CHALLENGED
  | typeof STANDING_KEYSTONE_BROKEN
  | typeof STANDING_KEYSTONE_NULL
  | typeof STANDING_ONE_LINK_FAILED
  | typeof STANDING_COLLAPSED;

export type StandingLabel =
  | ActiveStandingLabel
  | typeof STANDING_LEGACY_UNPROVEN
  | typeof STANDING_LEGACY_PROP_DEPENDENT;

export const ALL_STANDING_LABELS: readonly StandingLabel[] = [
  STANDING_SELF_SUPPORTED,
  STANDING_UNBROKEN,
  STANDING_KEYSTONE_HELD,
  STANDING_KEYSTONE_NOT_CHALLENGED,
  STANDING_KEYSTONE_BROKEN,
  STANDING_KEYSTONE_NULL,
  STANDING_ONE_LINK_FAILED,
  STANDING_COLLAPSED,
  STANDING_LEGACY_UNPROVEN,
  STANDING_LEGACY_PROP_DEPENDENT,
] as const;

/** Exact definitions ruled in WALL-19970, WALL-19978, WALL-19988, WALL-19991, WALL-19995 A, and WALL-20000 (both sides alike). */
export const STANDING_DEFINITIONS: Record<StandingLabel, string> = {
  [STANDING_SELF_SUPPORTED]: 'no link broken, and no challenge left undecided.',
  [STANDING_UNBROKEN]: 'no link broken, but a judge left at least one challenge undecided.',
  [STANDING_KEYSTONE_HELD]: 'one link failed, the side won, and its keystone was challenged and held.',
  [STANDING_KEYSTONE_NOT_CHALLENGED]: 'one link failed, the side won, and no listed press reached its keystone.',
  [STANDING_KEYSTONE_BROKEN]: 'only the keystone failed.',
  [STANDING_KEYSTONE_NULL]: 'its keystone takes no firm position on the topic, or it declared none, and the side cannot win.',
  [STANDING_ONE_LINK_FAILED]: 'one link failed, not the keystone, and the side did not win.',
  [STANDING_COLLAPSED]: 'two or more links failed.',
  [STANDING_LEGACY_UNPROVEN]: 'no link broken, but a judge left at least one challenge undecided.',
  [STANDING_LEGACY_PROP_DEPENDENT]: 'one link failed, and it is not the keystone.',
};

export function isFailedChainStandingLabel(standing: string | null | undefined): boolean {
  const u = String(standing || '').trim().toUpperCase();
  return u === STANDING_COLLAPSED || u === STANDING_KEYSTONE_BROKEN || u === STANDING_KEYSTONE_NULL;
}

export function isZeroFailedStandingLabel(standing: string | null | undefined): boolean {
  const u = String(standing || '').trim().toUpperCase();
  return u === STANDING_SELF_SUPPORTED || u === STANDING_UNBROKEN || u === STANDING_LEGACY_UNPROVEN;
}

export function isOneFailedStandingLabel(standing: string | null | undefined): boolean {
  const u = String(standing || '').trim().toUpperCase();
  return (
    u === STANDING_KEYSTONE_HELD ||
    u === STANDING_KEYSTONE_NOT_CHALLENGED ||
    u === STANDING_ONE_LINK_FAILED ||
    u === STANDING_LEGACY_PROP_DEPENDENT
  );
}

/**
 * `WALL-19991 A`: sets the 1-failed-link standing label and keystone status after the sheet's
 * (or panel's) result is known so a losing side prints `HELD` nowhere.
 */
export function resolveKeystoneStatusForResult(
  ksStatus: KeystoneDisplayStatus | 'STANDS' | 'NONE' | string | null | undefined,
  sideWon: boolean,
): KeystoneDisplayStatus | 'NONE' {
  const raw = String(ksStatus || '').trim();
  const up = raw.toUpperCase();
  if (!raw || up === 'NONE') return 'NONE';
  if (up === KEYSTONE_STATUS_BROKEN || up === 'WITHDRAWN') return KEYSTONE_STATUS_BROKEN;
  if (up === KEYSTONE_STATUS_NULL) return KEYSTONE_STATUS_NULL;
  if (up === KEYSTONE_STATUS_NO_FOOTING) return KEYSTONE_STATUS_NO_FOOTING;
  if (up === KEYSTONE_STATUS_NARROWED_EXCESS) return KEYSTONE_STATUS_NARROWED_EXCESS;
  if (up === KEYSTONE_STATUS_NOT_CHALLENGED) return KEYSTONE_STATUS_NOT_CHALLENGED;
  if (up === KEYSTONE_STATUS_HELD || up === 'CHALLENGED, NOT BROKEN' || up === 'STANDS') {
    return sideWon ? KEYSTONE_STATUS_HELD : KEYSTONE_STATUS_CHALLENGED_NOT_BROKEN;
  }
  return sideWon ? KEYSTONE_STATUS_HELD : KEYSTONE_STATUS_CHALLENGED_NOT_BROKEN;
}

export function resolveStandingForResult(
  standing: StandingLabel | string | null | undefined,
  sideWon: boolean,
  ksStatus?: KeystoneDisplayStatus | 'STANDS' | 'NONE' | string | null,
): StandingLabel {
  const up = String(standing || '').trim().toUpperCase() as StandingLabel;
  if (
    up === STANDING_KEYSTONE_HELD ||
    up === STANDING_KEYSTONE_NOT_CHALLENGED ||
    up === STANDING_ONE_LINK_FAILED
  ) {
    if (!sideWon) return STANDING_ONE_LINK_FAILED;
    const ksUp = String(ksStatus || '').trim().toUpperCase();
    if (!ksUp) return up;
    if (
      ksUp === 'NONE' ||
      ksUp === KEYSTONE_STATUS_NO_FOOTING ||
      ksUp === KEYSTONE_STATUS_NARROWED_EXCESS
    ) {
      return STANDING_ONE_LINK_FAILED;
    }
    if (ksUp === KEYSTONE_STATUS_NOT_CHALLENGED || up === STANDING_KEYSTONE_NOT_CHALLENGED) {
      return STANDING_KEYSTONE_NOT_CHALLENGED;
    }
    return STANDING_KEYSTONE_HELD;
  }
  return up;
}

export function formatStandingDisplay(
  standing: StandingLabel | string,
  opts?: {
    sustainedLinks?: number | null;
    totalLinks?: number | null;
    notChallengedLinks?: number | null;
    keystoneFailed?: boolean;
    keystoneStatus?: KeystoneDisplayStatus | 'STANDS' | 'NONE' | string | null;
    sideWon?: boolean;
    noKeystoneNamed?: boolean;
    includeDefinition?: boolean;
  },
): string {
  const label = String(standing || '').trim().toUpperCase() as StandingLabel;
  const hasCount =
    typeof opts?.sustainedLinks === 'number' &&
    typeof opts?.totalLinks === 'number' &&
    Number.isFinite(opts.sustainedLinks) &&
    Number.isFinite(opts.totalLinks);
  const notChal =
    typeof opts?.notChallengedLinks === 'number' && Number.isFinite(opts.notChallengedLinks) && opts.notChallengedLinks > 0
      ? Math.floor(opts.notChallengedLinks)
      : 0;
  // A NULL keystone is in neither number.
  const others = label === STANDING_KEYSTONE_NULL || String(opts?.keystoneStatus || '').trim().toUpperCase() === KEYSTONE_STATUS_NULL ? 'OTHER ' : '';
  // The second number holds no link that nobody challenged: 5/6 would read as one link lost.
  const countedLinks = hasCount ? Math.max(0, opts!.totalLinks! - notChal) : 0;
  const countPart = !hasCount
    ? ''
    : countedLinks === 0 && notChal > 0
      ? `, ${notChal} ${others}${notChal === 1 ? 'LINK' : 'LINKS'} NOT CHALLENGED`
      : `, ${opts!.sustainedLinks}/${countedLinks} ${others}LINKS SUSTAINED${notChal > 0 ? `, ${notChal} NOT CHALLENGED` : ''}`;
  const notes: string[] = [];
  if ((label === STANDING_ONE_LINK_FAILED || label === STANDING_COLLAPSED) && opts?.noKeystoneNamed) {
    notes.push('no keystone named');
  }
  const notePart = notes.length > 0 ? ` (${notes.join('; ')})` : '';
  const ksUp = String(opts?.keystoneStatus || '').trim().toUpperCase();
  // WALL-20042 B & D2: omit ONE LINK FAILED definition ("not the keystone, and the side did not win")
  // whenever the side won (e.g., no keystone named) or the failed link is the keystone (NO FOOTING / NARROWED (EXCESS)).
  const suppressOneLinkDef =
    label === STANDING_ONE_LINK_FAILED &&
    (opts?.sideWon === true ||
      ksUp === KEYSTONE_STATUS_NO_FOOTING ||
      ksUp === KEYSTONE_STATUS_NARROWED_EXCESS);
  const defText =
    opts?.includeDefinition !== false && !suppressOneLinkDef ? STANDING_DEFINITIONS[label] || '' : '';
  return `${label}${countPart}${notePart}${defText ? `: ${defText}` : ''}`;
}
export type SeatResultWord = 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED';
export type VerdictTag = 'HELD' | 'BROKEN';

export interface FourLayers {
  l1?: string;
  l2?: string;
  l3?: string;
  links?: string | Record<string, string>;
  l4?: string;
  /** Fields of the answer given twice with different content; none of the two is taken. */
  given_twice?: string[];
  /** How these words and rows lead to the decision, in the words of the model that decided (`decision_statements.ts`). */
  statement?: string;
  /** The ground of a "MISSES" (`miss_ground_field.ts`). */
  miss_ground?: MissGround;
  /** The verses that a break names in `rows_answered` (`break_shown.ts`). */
  rows_answered?: string[];
  /** The words that an "UNDERDETERMINED" leaves open (`open_words.ts`). */
  open_words?: string;
}

export interface CanonicalLink {
  id: string;
  side: LedgerSide;
  num: number;
  claim: string;
  is_keystone: boolean;
}

export type MeaningRuling = 'AGREES' | 'RULED AGAINST' | 'UNFOOTED';
export type WeighFirstLackLabel = 'ROWS NOT ANSWERED' | 'RULING AND GRADE DIFFER' | 'NO OTHER LINK NAMED' | 'ROWS NOT WEIGHED';

export interface LedgerMeaningEntry {
  side: LedgerSide;
  meaning: string;
  laid?: string[];
  ruling?: MeaningRuling;
}

export interface LedgerRowAnsweredEntry {
  rows: string[];
  words: string;
  answer: string;
}

export interface CanonicalPressedVerse {
  id: string;
  side: LedgerSide;
  verse: string;
  means: string;
  target_link: string;
  defender_laid_rows?: string[];
  challenger_laid_rows?: string[];
}

export interface CanonicalCollision {
  id: string;
  target_side: LedgerSide;
  def_link: string | null;
  chal_link: string | null;
  premise: number;
  verse: string;
  verses: string[];
  defender_laid_rows?: string[];
  challenger_laid_rows?: string[];
}

/** The keystone of a side that takes no firm position on the topic, also after its one return (`stages_keystone_line.ts`). */
export interface NullKeystone {
  side: LedgerSide;
  /** The declared keystone link; empty where the side declared none. */
  ids: string[];
  none_declared?: boolean;
}

/** What stands on a sheet, on the first page and on the pages of the judges and enforcers in the place of such a keystone. */
export const KEYSTONE_NULL_LINE =
  'KEYSTONE NULL: this keystone takes no firm position on the topic, also after it was sent back once. It is not evaluated. Its side cannot win.';
/** W1, Wall 20771, 3 a. */
export const KEYSTONE_NONE_LINE = 'KEYSTONE NULL: this side declared no keystone, also after it was sent back once. This side cannot win.';
export const nullKeystoneLine = (k: NullKeystone): string => (k.none_declared ? KEYSTONE_NONE_LINE : KEYSTONE_NULL_LINE);

export interface CanonicalChecklist {
  /** Such a keystone and the presses on it are in no list below: they are not evaluated. */
  null_keystones?: Array<NullKeystone & { line: string }>;
  defender_links: CanonicalLink[];
  challenger_links: CanonicalLink[];
  pressed_verses: CanonicalPressedVerse[];
  collisions: CanonicalCollision[];
  skipped_unlinked?: string[];
  fallback_target_notes?: string[];
}

/**
 * Parse every line number named in `passed_over`, supporting both standalone integers (`42`)
 * and inclusive ranges (`40-42`, `40 to 42`, `40 through 42`, `40 thru 42`, guarded <= 50 span).
 */
export function passedOverNumbers(po: string): Set<number> {
  const nums = new Set<number>();
  // Strip Scripture chapter:verse(-verse) references so Bible verse ranges like "Matt 1:18-25"
  // never expand into fake passed-over line numbers.
  const s = String(po || '').replace(/\b\d+:\d+(?:\s*(?:[-\u2013\u2014]|\b(?:to|through|thru)\b)\s*\d+)?/gi, ' ');
  for (const m of s.matchAll(/(\d+)\s*(?:[-\u2013\u2014]|\b(?:to|through|thru)\b)\s*(\d+)/gi)) {
    const start = Number(m[1]);
    const end = Number(m[2]);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start && end - start <= 50) {
      for (let k = start; k <= end; k++) nums.add(k);
    }
  }
  for (const m of s.matchAll(/\b(\d+)\b/g)) {
    const n = Number(m[1]);
    if (Number.isFinite(n)) nums.add(n);
  }
  return nums;
}

/**
 * Clear stale grade-specific wording whenever an item's grade changes so old words from a prior
 * grade never remain beside the new grade (NEW-R84-5).
 */
export function clearStaleGradeWordsOnChange(
  kind: 'link' | 'answer_check' | 'collision',
  target: Record<string, unknown>,
  oldGrade: string,
  newGrade: string,
): void {
  if (oldGrade === newGrade) return;
  if (kind === 'link') {
    delete target.reason;
    if (newGrade !== 'UNFOOTED_L4') {
      delete target.same_as;
      delete target.same_as_ck_quote;
      delete target.same_as_link_quote;
    }
    return;
  }
  if (kind === 'answer_check') {
    if (newGrade !== 'MEETS') delete target.quote_not_found;
    if (newGrade !== 'MISSES') {
      delete target.rows_answered;
      delete target.missed_half;
      delete target.weigh_first_lacks;
      const layers = target.layers as FourLayers | undefined;
      if (layers?.miss_ground) {
        const { miss_ground: _ground, ...kept } = layers;
        target.layers = kept;
      }
    }
    if (newGrade === 'UNANSWERED') {
      delete target.quoted_answer;
    }
    return;
  }
  delete target.pressed_verse;
  delete target.quoted_answer;
  delete target.why_not_fit;
  delete target.rows_answered;
  delete target.reason;
  const layers = target.layers as FourLayers | undefined;
  if (layers?.rows_answered || layers?.open_words) {
    const { rows_answered: _rows, open_words: _words, ...kept } = layers;
    target.layers = kept;
  }
}

export interface LedgerLinkEntry {
  id: string;
  side: LedgerSide;
  status: LinkStatus;
  is_keystone?: boolean;
  reason?: string;
  layers?: FourLayers;
  /** NO GROUND QUOTED: a circular strike that is still without its ground after one send-back. */
  ground_check?: string;
  not_entered_no_layers?: boolean;
  not_entered_reason?: string;
  /** The keystone statement (`KEYSTONE_STATEMENT_ENABLED`): this side's words beside each printed line, given before the grade. */
  keystone_lines?: KeystoneEntry[];
  /** WALL-19070 B 1 / WALL-19081 Point 3: on separate CK graded UNFOOTED_L4, names the same Challenger link ("C<k>") or "NONE". */
  same_as?: string;
  /** Quoted line of CK when same_as names a Challenger link. */
  same_as_ck_quote?: string;
  /** Quoted line of the named Challenger link when same_as names it. */
  same_as_link_quote?: string;
}

export interface LedgerAnswerCheck {
  id: string;
  side: LedgerSide;
  verse: string;
  grade: AnswerGrade;
  quoted_answer?: string;
  rows_answered?: LedgerRowAnsweredEntry[];
  missed_half?: string;
  weigh_first_lacks?: WeighFirstLackLabel[];
  layers?: FourLayers;
  /** MEETS, and the words it quotes stand nowhere in that side's rounds (`answer_check_condition.ts`). */
  quote_not_found?: boolean;
  not_entered_no_layers?: boolean;
  not_entered_reason?: string;
}

export interface LedgerCollisionEntry {
  id: string;
  target_side?: LedgerSide;
  def_link: string | null;
  chal_link: string | null;
  verse: string;
  grade: CollisionGrade;
  pressed_verse?: string;
  quoted_answer?: string;
  why_not_fit?: string;
  /** The rows of each side at each pressed verse, written before the layers (`weigh_first_rows.ts`). */
  weighed?: WeighedRow[];
  meanings?: LedgerMeaningEntry[];
  both_agree?: string;
  rows_answered?: LedgerRowAnsweredEntry[];
  weigh_first_lacks?: WeighFirstLackLabel[];
  reason?: string;
  layers?: FourLayers;
  not_entered_no_layers?: boolean;
  not_entered_reason?: string;
}

export type StatementPoint = 'STRONGEST' | 'WEAKEST';
export type StatementWeakestFault = 'CIRCULAR' | 'UNFOOTED' | 'CHANGED' | 'OWN WORDS' | 'NONE';

export interface StatementSameTest {
  line: string;
  weakens: 'YES' | 'NO' | '';
  why: string;
}

export interface JudgeStatementEntry {
  side: LedgerSide;
  point: StatementPoint;
  round: string;
  line: string;
  layers: FourLayers;
  // Draft 11 Slice (b) S1 optional fields (absent when switch OFF)
  id?: string;
  against?: string;
  fault?: StatementWeakestFault;
  circular_ground?: string;
  /** What a point that names UNFOOTED shows of its ground, in the form of that ground. */
  unfooted_ground?: string;
  /** NO GROUND QUOTED where `fault` reads CIRCULAR and `circular_ground` shows no ground, or UNFOOTED and `unfooted_ground` shows none. */
  ground_check?: string;
  passed_over?: string;
  same_test?: StatementSameTest;
}

export interface JudgeAcknowledgmentItem {
  num: number;
  against: 'YES' | 'NO';
  line?: string;
  ground?: string;
  layers?: FourLayers;
  reason?: string;
}

export interface JudgeStatementAnswer {
  side: LedgerSide;
  point: StatementPoint;
  id: string;
  grade: string;
  layers: FourLayers;
  taken_back_quote?: string;
  not_entered_no_layers?: boolean;
  not_entered_reason?: string;
}

export interface JudgeOversightAnswer {
  item_id: string;
  answer: 'CORRECTED' | 'KEPT';
  grade?: string | null;
  pressed_verse?: string | null;
  quoted_answer?: string | null;
  why_not_fit?: string | null;
  meanings?: LedgerMeaningEntry[] | null;
  both_agree?: string | null;
  rows_answered?: LedgerRowAnsweredEntry[] | null;
  missed_half?: string | null;
  same_as?: string | null;
  same_as_ck_quote?: string | null;
  same_as_link_quote?: string | null;
  words: string;
  layers?: FourLayers | null;
  not_applied?: boolean;
  not_applied_reason?: string;
}

export interface JudgeViolationAnswer {
  num: number;
  answer: 'CORRECTED' | 'TAKEN BACK' | 'ANSWERED';
  words: string;
  layers?: FourLayers | null;
}

export interface OversightPendingFinding {
  seat: string;
  item_id: string;
  kind: 'link' | 'answer_check' | 'collision';
  current_grade: string;
  verdict: 'VETO' | 'ENFORCE_CONCEDED' | 'CHECK CHANGED';
  reason: string;
  layers?: FourLayers;
  unanswered_reason?: string;
  /** A press that goes back because its judge changed these answer checks (`changed_checks.ts`); no finding of Final Oversight. */
  changed_checks?: Array<{ id: string; verse: string; from: string; to: string; words: string }>;
}

export interface OverrideShownEntry {
  row: string;
  words: string;
  link: string;
}

export interface OverrideGroundCheckRecord {
  checker_seat: string;
  checker_model: string;
  /** The checker by name, and whether it is the model that wrote the override. */
  checker_name?: string;
  answer: 'SHOWN' | 'NOT SHOWN' | 'NOT CHECKED';
  needs?: string;
  part?: string;
  /** ROWS only: the second reading of the rows, and the names by which two rows are joined. */
  other?: string;
  names?: string;
  /** A counted line: what the entry says is wrong with it. A side's own words: what the keystone and the line affirm. */
  fault?: string;
  affirms?: string;
  layers?: FourLayers;
  /** The approver's own argument for its vote. */
  statement?: string;
  reason?: string;
  /** Record only, read by no model: each reply that was not taken, whole, with what it lacked, and who gave it. */
  replies_not_taken?: Array<{ checker_seat: string; checker_model: string; why: string; text: string; vote?: 'SHOWN' | 'NOT SHOWN'; lacks?: string[] }>;
  /** Transcript only: each vote of a model of this place that did not count, because its form was never whole. */
  votes_not_taken?: string[];
}

/** One entered line that an OVERRIDE lifts, with its own ground and its own four layers. */
export interface OverrideLineItem {
  num: number;
  line: string;
  fact?: string | string[];
  ground?: string;
  shown?: OverrideShownEntry[];
  layers?: FourLayers;
  /** Written by code: APPROVED only where the Dashboard admin and the Enforcer both found the ground shown. */
  outcome?: 'APPROVED' | 'REFUSED' | 'NO ANSWER';
  note?: string;
  checks?: OverrideGroundCheckRecord[];
}

export interface JudgeConcedeAnswer {
  id: string;
  answer: 'AGREE' | 'OVERRIDE';
  fact?: string | string[];
  /** Override Words Draft 2 (`7cbe224f1` s1): ROW | ROWS | LINE (raw string preserved if invalid for s2 check). */
  ground?: string;
  /** Override Words Draft 2 (`7cbe224f1` s1): verses or entered-line words & link showing the ground. */
  shown?: OverrideShownEntry[];
  /** With two approvers: one item for each entered line that the OVERRIDE lifts. */
  counts?: OverrideLineItem[];
  lines?: string[];
  layers?: FourLayers;
  not_entered_no_layers?: boolean;
  not_entered_reason?: string;
  /** An OVERRIDE of a keystone entry that names a fact undoes the concede only where this reads GROUND SHOWN. */
  override_ground_status?:
    | 'GROUND SHOWN'
    | 'GROUND NOT SHOWN'
    | 'NOT CHECKED'
    | 'NO ANSWER TO THE SEND-BACK'
    | 'NO CHECK IS BUILT FOR THIS KIND OF OVERRIDE. It stands or falls by its layers.';
  /** Why the form is not complete, or why the send-back has no answer. */
  override_ground_note?: string;
  override_ground_checks?: OverrideGroundCheckRecord[];
  /** Who entered the concede that is overridden, by name. */
  override_entered_by?: string;
  /** No time was left in the step: its check, or its send-back, is asked in the next one. */
  override_waits?: { for: 'CHECK' | 'SEND_BACK'; sent_back?: boolean; send_line?: string };
}

export interface EnteredConcededLinkRef {
  side: LedgerSide;
  id: string;
  source?: 'COUNT' | 'KEYSTONE_SELF_CONCEDE' | 'WITHDRAWN_STEP';
  /** Ledger entry numbers (for COUNT concedes). Kept strictly separate from Part A page line numbers. */
  line_nums?: number[];
  /** Part A page line numbers (for KEYSTONE_SELF_CONCEDE concedes). Kept strictly separate from ledger entry numbers. */
  page_line_nums?: number[];
  /** The page numbers of the lines that take a step of this link back (`withdrawn_step_entry.ts`), whatever else entered the link. */
  withdrawn_line_nums?: number[];
  /** The facts that the entry names, where its overrides are checked: an OVERRIDE counts only with GROUND SHOWN. */
  facts?: string[];
  /** An OVERRIDE of this entry counts only with both approvals, of whatever kind the entry is. */
  two_approvers?: boolean;
}

/**
 * Whether an OVERRIDE undoes the concede, by what its check came to. One with no status is of a time before the check;
 * where two approvers are asked, no status means that no one approved it, and the concede stands.
 */
export function overrideStands(ca: Pick<JudgeConcedeAnswer, 'override_ground_status'>): boolean {
  const s = ca.override_ground_status;
  if (overrideTwoApproversEnabled()) return s === 'GROUND SHOWN';
  return !s || s === 'GROUND SHOWN' || s.startsWith('NO CHECK IS BUILT');
}

/** What the page prints of an override: what came of it, who entered the concede, and each checker's answer and why. */
export function formatOverrideOutcome(ca: JudgeConcedeAnswer): string {
  if (ca.answer !== 'OVERRIDE' || !ca.override_ground_status) return '';
  const quoted = (v: string): string => `"${v.trim().replace(/^["\u201C]+|["\u201D]+$/g, '')}"`;
  const said = (c: OverrideGroundCheckRecord): string =>
    `${c.checker_name || c.checker_seat}: ${c.answer === 'SHOWN' ? 'APPROVED' : c.answer === 'NOT SHOWN' ? 'REFUSED' : 'NO ANSWER'}` +
    `${c.layers ? `, [L1] ${c.layers.l1} [L2] ${c.layers.l2} [L3] ${c.layers.l3} [L4] ${c.layers.l4}${c.statement ? ` STATEMENT: ${c.statement}` : ''}` : c.reason ? `, ${c.reason}` : ''}` +
    (c.votes_not_taken || []).map(v => `, ${v}`).join('');
  return [
    `${ca.override_ground_status}${overrideStands(ca) ? '' : ': THE CONCEDE STANDS'}`,
    ca.override_ground_note,
    ca.override_entered_by ? `concede entered by ${ca.override_entered_by}` : '',
    ca.fact ? `fact: ${[ca.fact].flat().map(quoted).join(' and ')}` : '',
    ca.ground ? `ground: ${ca.ground}` : '',
    ...(ca.shown || []).map(s => `shown: ${s.row} ${quoted(s.words)}: ${s.link}`),
    ...(ca.counts || []).flatMap(i => [
      `line ${i.num} ${quoted(i.line)}: ${i.outcome || 'NO ANSWER'}${i.note ? ` (${i.note})` : ''}`,
      ...(i.fact ? [`fact: ${[i.fact].flat().map(quoted).join(' and ')}`] : []),
      ...(i.ground ? [`ground: ${i.ground}`] : []),
      ...(i.shown || []).map(s => `shown: ${s.row} ${quoted(s.words)}: ${s.link}`),
      ...(i.layers?.l4 ? [`the judge's [L4]: ${i.layers.l4}`] : []),
      ...(i.checks || []).map(said),
    ]),
    ...(ca.override_ground_checks || []).map(
      c => `checked by ${c.checker_name || c.checker_seat}: ${c.answer}${c.layers?.l4 ? `, [L4] ${c.layers.l4}` : c.reason ? `, ${c.reason}` : ''}`,
    ),
  ]
    .filter(Boolean)
    .join(' | ');
}

function stripMatchingOuterQuotes(s: string): string {
  let out = s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim();
  while (true) {
    const trimmedDot = out.replace(/\.+$/, '').trim();
    if (
      (trimmedDot.startsWith('"') && trimmedDot.endsWith('"') && trimmedDot.length >= 2) ||
      (trimmedDot.startsWith("'") && trimmedDot.endsWith("'") && trimmedDot.length >= 2)
    ) {
      out = trimmedDot.slice(1, -1).trim();
      continue;
    }
    break;
  }
  return out;
}

/**
 * Normalizes a keystone-concede `fact` string for exact-copy comparison (`WALL-17973`, `WALL-17979 A #1`):
 * trims ends, normalizes curly/straight quotes, collapses internal whitespace, strips trailing period(s),
 * and lowercases.
 */
export function normalizeOverrideFact(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\.+$/, '')
    .trim()
    .toLowerCase();
}

/**
 * Checks whether a reply's `fact` field matches the expected fact(s) named on a keystone-concede entry
 * (`WALL-17972 #1`, `WALL-17973`, `WALL-17978`, `WALL-17979 A #1`).
 */
export function overrideFactMatchesEntryFacts(
  givenFact: string | string[] | null | undefined,
  expectedFacts: string[] | null | undefined,
): boolean {
  const expected: string[] = [];
  const seen = new Set<string>();
  for (const raw of expectedFacts || []) {
    const n = normalizeOverrideFact(stripMatchingOuterQuotes(String(raw ?? '')));
    if (n && !seen.has(n)) {
      seen.add(n);
      expected.push(n);
    }
  }
  if (expected.length === 0) return true;
  if (givenFact === null || givenFact === undefined) return false;

  if (Array.isArray(givenFact)) {
    const parts = givenFact
      .map(x => normalizeOverrideFact(stripMatchingOuterQuotes(String(x ?? ''))))
      .filter(Boolean);
    if (expected.length === 1) {
      return parts.length === 1 && parts[0] === expected[0];
    }
    return expected.every(ef => parts.includes(ef));
  }

  const normSingle = normalizeOverrideFact(stripMatchingOuterQuotes(String(givenFact)));
  if (!normSingle) return false;
  if (expected.length === 1) {
    return normSingle === expected[0];
  }

  const normRaw = normalizeOverrideFact(String(givenFact));
  const candidateSegments = new Set<string>();
  const addSplit = (re: RegExp) => {
    for (const part of normRaw.split(re)) {
      const cleaned = normalizeOverrideFact(stripMatchingOuterQuotes(part));
      if (cleaned) candidateSegments.add(cleaned);
    }
  };
  addSplit(/[\n;|]+/);
  addSplit(/\s*"\s+and\s+"\s*/i);
  addSplit(/\s+and\s+/i);
  addSplit(/\.\s+/);
  if (expected.every(ef => candidateSegments.has(ef))) return true;

  let remainder = normRaw;
  for (const ef of expected) {
    const idx = remainder.indexOf(ef);
    if (idx < 0) return false;
    remainder = `${remainder.slice(0, idx)} ${remainder.slice(idx + ef.length)}`;
  }
  const leftover = remainder
    .replace(/["'.,;:|()[\]\-]+/g, ' ')
    .replace(/\b(?:and|both)\b/gi, ' ')
    .trim();
  return leftover.length === 0;
}

export interface StatementDefect {
  slot: string;
  side?: LedgerSide;
  point?: StatementPoint;
  code:
    | 'MISSING_STATEMENT'
    | 'MISSING_SLOT'
    | 'DUPLICATE_SLOT'
    | 'INVALID_ROUND_FOR_SIDE'
    | 'LINE_NOT_IN_ROUND'
    | 'MISSING_L1'
    | 'L1_VERSE_TEXT_MISMATCH'
    | 'MISSING_L2'
    | 'MISSING_L3'
    | 'MISSING_L4'
    | 'L4_TOO_LONG'
    | 'MISSING_LINKS'
    | 'MALFORMED_STATEMENT_JSON'
    | 'MISSING_LINK_ID'
    | 'MISSING_AGAINST'
    | 'INVALID_FAULT'
    | 'CIRCULAR_GROUND_NOT_QUOTED'
    | 'UNFOOTED_GROUND_NOT_SHOWN'
    | 'MISSING_SAME_TEST'
    | 'SAME_TEST_WHY_TOO_LONG'
    | 'PASSED_OVER_REQUIRED'
    | 'PASSED_OVER_TOO_LONG'
    | 'WITHDRAWN_NON_LOAD_BEARING_LINE';
  reason: string;
  /** PASSED_OVER_REQUIRED: the numbers that the page lists. */
  listed_nums?: number[];
}

export interface StatementValidationResult {
  valid: boolean;
  entries: JudgeStatementEntry[];
  defects: StatementDefect[];
  engine_faults?: string[];
}

export interface VerdictLedger {
  dashboard_acknowledgment?: JudgeAcknowledgmentItem[];
  statement?: JudgeStatementEntry[];
  statement_answers?: JudgeStatementAnswer[];
  concede_answers?: JudgeConcedeAnswer[];
  links: LedgerLinkEntry[];
  answer_checks: LedgerAnswerCheck[];
  collisions: LedgerCollisionEntry[];
  parse_defects?: LedgerDefect[];
  /** Sheet given in parts (`JUDGE_SHEET_IN_PARTS_ENABLED`): each change of an earlier grade that the judge asked for. */
  sheet_part_changes?: SheetPartChange[];
  /** The judge's statement of its whole result (`decision_statements.ts`). It changes no grade. */
  result_statement?: string;
  /** A grade was changed after `result_statement` was given, and it was not given again. */
  result_statement_older?: boolean;
}

export interface SheetPartChange {
  kind: 'link' | 'answer_check';
  id: string;
  from: string;
  to: string;
  why: string;
  taken: boolean;
  reason?: string;
}

export interface SideBreakdown {
  breaks: number;
  unfooted: number;
  conceded: number;
  narrow_cap: number;
  /** Links that failed by a missed press and by nothing else (`missed_press_defender.ts`, `missed_press_challenger.ts`). Absent where there is none. */
  not_answered?: number;
  total: number;
}

/** A proven press of one side on a link of the other; `side` is the side that has to answer. */
export interface PressOnLink {
  id: string;
  side: LedgerSide;
  verse: string;
  link: string;
  means?: string;
}

export interface DeriveSeatOptions {
  cfo_sides?: string[] | null;
  entered_conceded_links?: EnteredConcededLinkRef[] | null;
  concede_answers?: JudgeConcedeAnswer[] | null;
  /** The keystone links of the checklist, so that a conceded keystone is known where the sheet leaves its link out. */
  keystone_ids?: string[] | null;
  /** The keystones that are not evaluated: no entry on them counts, and their side cannot win. */
  null_keystones?: NullKeystone[] | null;
  /** The presses whose "MISSES" or "UNANSWERED" fails their link; absent where the setting is off. */
  defender_presses_on_links?: PressOnLink[] | null;
  challenger_presses_on_links?: PressOnLink[] | null;
  /** The rounds in which the ground of a "MISSES" is looked up; absent where that seat's check is off. */
  defender_miss_ground_rounds?: Record<string, string | null | undefined> | null;
  challenger_miss_ground_rounds?: Record<string, string | null | undefined> | null;
  /** The rounds, where the Defender's own rule on a break by meaning is on (`break_shown_defender.ts`). */
  defender_break_rounds?: Record<string, string | null | undefined> | null;
  /** The presses by which that rule reads which check stands on the press of the broken link, whether a missed press fails its link or not. */
  defender_break_presses?: PressOnLink[] | null;
  /** The same for the Challenger's own rule (`break_shown_challenger.ts`). */
  challenger_break_rounds?: Record<string, string | null | undefined> | null;
  challenger_break_presses?: PressOnLink[] | null;
  /** Whether a seat's own rule on ground (a) of "UNFOOTED_L4" is on; which seat, its own file says (`footing_link_defender.ts`, `footing_link_challenger.ts`). */
  footing_links_shown?: boolean;
}

export interface SideStandingLinkSummary {
  failed_links: string[];
  /** The links that failed by a missed press alone, with the missed verses. */
  not_answered_links?: Array<{ id: string; verses: string[] }>;
  /** Each failed link with every ground beside its own grade, for the printed sheet. */
  failed_by?: FailedBy[];
  narrowed_links?: string[];
  open_links: string[];
  not_pressed_links: string[];
  misses: number;
  keystone_id: string | null;
  total_links?: number;
  sustained_links?: number;
  not_challenged_links?: number;
  keystone_pressed?: boolean;
  keystone_status?: KeystoneDisplayStatus | 'NONE';
  keystone_failed?: boolean;
  no_keystone_named?: boolean;
  unfinished_items?: string[];
}

export interface DerivedSeatOutcome {
  verdict_tag: VerdictTag;
  result_word: SeatResultWord;
  defense_standing: StandingLabel;
  challenge_standing: StandingLabel;
  keystone: 'STANDS' | 'BROKEN' | 'NULL';
  chal_keystone?: 'STANDS' | 'BROKEN' | 'NULL';
  keystone_status?: KeystoneDisplayStatus | 'NONE';
  chal_keystone_status?: KeystoneDisplayStatus | 'NONE';
  def_keystone_named?: boolean;
  chal_keystone_named?: boolean;
  unfinished_sheet?: boolean;
  /** Each "MISSES" that fails no link because its ground is not shown. */
  ground_not_shown?: GroundNotShown[];
  /** Breaks at a verse graded "MEETS" that do not show what their seat's rule asks; each fails no link. */
  breaks_not_shown?: BreakNotShown[];
  /** Links graded "UNFOOTED_L4" on ground (a) whose reason does not show that ground; each fails no link. */
  footings_not_shown?: FootingNotShown[];
  def_breakdown: SideBreakdown;
  chal_breakdown: SideBreakdown;
  def_links_summary?: SideStandingLinkSummary;
  chal_links_summary?: SideStandingLinkSummary;
  conceded_links: number;
  challenger_conceded_links: number;
  conceded_split: string;
  dual_self_supported_alarm: boolean;
  def_chain_failed: boolean;
  chal_chain_failed: boolean;
  broken_lines_flag: string;
  /** Links that count as conceded by the dashboard's entry, whatever grade this sheet gives them. */
  entered_concedes_standing?: string[];
  null_keystones?: NullKeystone[];
}

export interface PanelSeatSummary {
  seat: string;
  derived: DerivedSeatOutcome;
  removed: boolean;
  not_counted_missing_layers?: boolean;
  not_counted_unfinished_sheet?: boolean;
}

export interface PanelVerdictResult {
  outcome: 'DEFENDER PREVAILS' | 'CHALLENGER PREVAILS' | 'UNDERDETERMINED' | 'UNGRADED \u2014 REVIEW' | 'NO VERDICT';
  panel_verdict: 'HELD' | 'BROKEN' | 'CONTESTED' | 'SPLIT' | 'NO VERDICT';
  panel_split: string | null;
  seated_count: number;
  defender_wins: number;
  challenger_wins: number;
  undetermined: number;
  dual_alarm_seats: string[];
  dual_self_supported_alarm: boolean;
}

export interface LedgerDefect {
  item_id: string;
  code:
    | 'KJV_MISMATCH'
    | 'L1_NOT_PRESSED_VERSE'
    | 'ANSWER_QUOTE_NOT_IN_BLOCK'
    | 'FALSE_UNANSWERED'
    | 'MISSING_FOUR_PARTS'
    | 'WEIGH_FIRST_ROWS_NOT_ANSWERED'
    | 'WEIGH_FIRST_RULING_GRADE_DIFFER'
    | 'CIRCULAR_GROUND_NOT_QUOTED'
    | 'OVERRIDE_GROUND_NOT_SHOWN'
    | 'OTHER_LINK_NOT_NAMED'
    | 'ROWS_NOT_WEIGHED'
    | 'UNDECIDED_PRESSES_RETURN'
    | 'OPEN_CASE_RETURN'
    | 'OPEN_WORDS_RETURN'
    | 'MISS_GROUND_RETURN'
    | 'BREAK_NOT_SHOWN_RETURN'
    | 'FOOTING_NOT_SHOWN_RETURN'
    | 'STANDS_GROUNDS_RETURN'
    | 'STANDS_REASON_RETURN'
    | 'GRANT_FOOTING_RETURN'
    | 'SILENCE_IS_THE_ONLY_GROUND'
    | 'INTERNAL_CONTRADICTION'
    | 'NARROWED_BROKEN_CONTRADICTION'
    | 'UNREPORTED_NARROWING'
    | 'UNDECLARED_LINK_ID'
    | 'INVALID_ENUM'
    | 'MISSING_ITEM';
  reason: string;
  /** Internal routing tag for Phase II A4 send-backs (never printed to judges). */
  phase2_part?: 'A1' | 'S1' | 'S4' | 'B3' | 'KEYSTONE_STATEMENT';
  /** The answer checks that the return asks for without naming one: a reply on them is taken. */
  also_ids?: string[];
  /** What the ground of a "MISSES" lacks, each by itself. */
  lacks?: string[];
  /** Draft 11 A4: the line the send-back prints for a B3 defect, in B3's own words. */
  send_line?: string;
}

export type KjvCheckOutcome = boolean | 'OK' | 'MISMATCH' | 'ENGINE_FAULT';

export interface LedgerValidationResult {
  valid: boolean;
  defects: LedgerDefect[];
  engine_faults?: string[];
}

export interface EnforcerReferenceItem {
  id: string;
  kind: 'link' | 'answer_check' | 'collision';
  grade: string;
  layers: FourLayers;
  reason: string;
}

export interface EnforcerReferenceTable {
  items: EnforcerReferenceItem[];
  /** Each link's last words set beside its Round 1 line (`LAST_WORDS_CHECK_ENABLED`). */
  last_words?: import('./last_words.ts').LastWordsTable;
}

export interface ReconsiderationReply {
  item_id: string;
  action: 'ACCEPT' | 'HOLD';
  new_grade?: string;
  pressed_verse?: string;
  quoted_answer?: string;
  why_not_fit?: string;
  meanings?: LedgerMeaningEntry[];
  both_agree?: string;
  rows_answered?: LedgerRowAnsweredEntry[];
  missed_half?: string;
  same_as?: string;
  same_as_ck_quote?: string;
  same_as_link_quote?: string;
  layers?: FourLayers;
  reason?: string;
  /** The judge's own grade (withdrawn answer or 0 vs 0 alarm review), never forced to match the Enforcer's. */
  own_grade?: EnforcerReferenceItem['kind'];
  /** The quotes for the grade (`RECON_ANSWERS_SHOWN_ENABLED`). */
  shown?: ReconShown[];
}

export interface OversightFinalDecision {
  seat: string;
  item_id: string;
  verdict: 'APPROVE' | 'VETO' | 'ENFORCE_CONCEDED';
  layers?: FourLayers;
  reason?: string;
}

export interface ParsedLedgerDetail {
  version: string;
  def_standing: StandingLabel;
  def_breaks: number;
  def_unfooted: number;
  def_conceded: number;
  def_narrow_cap: number;
  def_not_answered?: number;
  keystone: 'STANDS' | 'HELD' | 'NOT CHALLENGED' | 'challenged, not broken' | 'NO FOOTING' | 'NARROWED (EXCESS)' | 'BROKEN' | 'NULL' | 'NONE';
  def_sustained_links?: number;
  def_total_links?: number;
  def_not_challenged_links?: number;
  chal_keystone?: 'STANDS' | 'HELD' | 'NOT CHALLENGED' | 'challenged, not broken' | 'NO FOOTING' | 'NARROWED (EXCESS)' | 'BROKEN' | 'NULL' | 'NONE';
  chal_standing: StandingLabel;
  chal_breaks: number;
  chal_unfooted: number;
  chal_conceded: number;
  chal_narrow_cap: number;
  chal_not_answered?: number;
  chal_sustained_links?: number;
  chal_total_links?: number;
  chal_not_challenged_links?: number;
}

function normText(s: unknown): string {
  return String(s ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Normalizes markdown formatting (`**`, `*`, `_`, `` ` ``), `[L1]`..`[L4]` layer tags,
 * KJV italic brackets (`[...]`), smart quotes, and whitespace/punctuation for `ANSWER_QUOTE_NOT_IN_BLOCK`
 * comparison while keeping fabricated quotes strictly rejected.
 */
function normQuoteCompare(s: unknown): string {
  return String(s ?? '')
    .replace(/\[L[1-4]\]/gi, ' ')
    .replace(/[\[\]]/g, '')
    .replace(/[*_`]+/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .toLowerCase()
    .replace(/[^a-z0-9'\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NON_CONCLUSION_SPLIT_RE = /\n(?=\s*(?:#{1,6}\s+|[*_\-\u2022]*\s*ANSWER\s*:|[*_\-\u2022]*\s*LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:|[*_#\s]*(?:DECLARED\s+CHAIN|MY\s+POSITION|FOUNDATIONAL\s+STAMP)\b))/i;

/**
 * WALL-19950 D 1 / WALL-19952 B: strips opponent quotations and press-quoting headings from a side's text
 * before checking `quoted_answer` (`ANSWER_QUOTE_NOT_IN_BLOCK`), symmetrically for both sides:
 * - Drops press-quoting heading lines (`MEANS [DRn]` in Defender blocks; `MEANS [CRn]` in Challenger blocks).
 * - Removes ONLY the quoted words immediately following an other-side round mark (`[DRn]` / `(DRn)` / `DRn:` for Defender;
 *   `[CRn]` / `(CRn)` / `CRn:` for Challenger), handling nested double quotes inside the quoted span.
 * - Preserves the side's own words before and after the opponent quotation on the same line, and preserves
 *   a side's quotations of its own earlier rounds (`[CRn]` for Defender; `[DRn]` for Challenger).
 */
export function stripOtherSideQuotesForAnswerMatch(text: string, side: LedgerSide): string {
  const opp = side === 'DEFENDER' ? 'DR' : 'CR';
  const meansHeadRe = new RegExp(
    `^[\\s#*_\\-\\u2022>]*(?:\\d+[.)]\\s*)?[*_\`]*MEANS\\s+(?:\\[\\s*${opp}[1-4]\\s*\\]|\\(\\s*${opp}[1-4]\\s*\\)|${opp}[1-4]\\b)`,
    'i',
  );
  const oppLabel =
    '(?:\\(\\s*(?:P\\d+|LINK[ \\t]+[CD]?\\d+|[CD]\\d+)\\s*\\)|P\\d+|LINK[ \\t]+[CD]?\\d+|[CD]\\d+|conclusion|grant|claim|position|premise|keystone|line|words|statement|sentence|says|said|writes|wrote|states|stated|claims|claimed|reads|argues|argued|asserts|asserted)';
  const oppTagQuoteRe = new RegExp(
    `(?:\\[\\s*${opp}[1-4]\\s*\\]|\\(\\s*${opp}[1-4]\\s*\\)|\\b${opp}[1-4]\\b(?=[ \\t]*(?:${oppLabel}(?:[ \\t]*(?:--|[,:\\-\\u2013\\u2014])|[ \\t]+(?=["\\u201C]))|(?:--|[:\\-\\u2013\\u2014]))))[*_\`]*(?:[ \\t]+${oppLabel})?[ \\t]*(?:--|[,:\\-\\u2013\\u2014])?[ \\t]*[*_\`]*(?=["\\u201C])`,
    'gi',
  );
  const unsupportedL4HeadRe =
    /^\s*(?:#{1,6}\s+)?[*_`]*\s*(?:THE\s+)?(?:(?:DEFENDER|CHALLENGER|OPPONENT)(?:'|\u2019)?S\s+)?UNSUPPORTED[-\s]*\[?L4\]?\s+PREMISES\b/i;
  const unsupportedL4LinkQuoteRe = /^\s*[*_\-\u2022>]*\s*\d+[.)]\s*[*_`]*LINK\s+[CD]?\d+\b/i;

  const findClosingQuoteEnd = (line: string, qStart: number): number => {
    const openCh = line[qStart];
    if (openCh === '\u201C') {
      let depth = 0;
      for (let i = qStart + 1; i < line.length; i++) {
        const ch = line[i];
        if (ch === '\u201C') depth++;
        else if (ch === '\u201D') {
          if (depth > 0) depth--;
          else return i + 1;
        }
      }
      // Fallback for mixed curly open (\u201C) + straight close (") on the same line.
    }
    let depth = 0;
    let lastQuote = -1;
    for (let i = qStart + 1; i < line.length; i++) {
      if (line[i] !== '"') continue;
      // WALL-19979: pass over backslash-escaped inner quotes (\") when searching for the closing quote.
      let bs = 0;
      for (let j = i - 1; j >= qStart + 1 && line[j] === '\\'; j--) bs++;
      if (bs % 2 === 1) continue;
      lastQuote = i;
      const prev = line[i - 1] ?? '';
      const next = line[i + 1] ?? '';
      const isInnerOpen =
        (i === qStart + 1 || /[\s([{:;\u2014"\-]/.test(prev)) &&
        Boolean(next) &&
        !/[\s.,;:!?)\]}|]/.test(next);
      if (isInnerOpen) {
        depth++;
      } else if (depth > 0) {
        depth--;
      } else {
        return i + 1;
      }
    }
    return lastQuote >= 0 ? lastQuote + 1 : qStart + 1;
  };

  let inUnsupportedL4Section = false;
  return String(text ?? '')
    .split(/\r?\n/)
    .map(line => {
      if (unsupportedL4HeadRe.test(line) || isPressListHeadingLine(line, { lister: 'ANY' })) {
        inUnsupportedL4Section = true;
        return line;
      }
      if (/^\s*#{1,6}\s+/.test(line)) {
        inUnsupportedL4Section = false;
      }
      if (inUnsupportedL4Section && unsupportedL4LinkQuoteRe.test(line)) return '';
      if (meansHeadRe.test(line)) return '';
      oppTagQuoteRe.lastIndex = 0;
      let out = '';
      let cursor = 0;
      let m: RegExpExecArray | null;
      while ((m = oppTagQuoteRe.exec(line)) !== null) {
        const matchStart = m.index;
        const qStart = matchStart + m[0].length;
        if (matchStart < cursor) continue;
        const qEnd = findClosingQuoteEnd(line, qStart);
        if (qEnd > qStart + 1) {
          out += line.slice(cursor, matchStart) + ' ';
          cursor = qEnd;
          oppTagQuoteRe.lastIndex = qEnd;
        }
      }
      if (cursor === 0) return line;
      out += line.slice(cursor);
      return out;
    })
    .join('\n');
}

/**
 * WALL-19972 A: applies the exact same opponent-quote strip to a judge's `quoted_answer` before comparing
 * against the stripped side text, returning empty when opponent quotes were removed and no words of the
 * graded side's own remain (ignoring bare round/layer tags).
 */
function stripJudgeQuoteForAnswerMatch(quote: string, side: LedgerSide): string {
  const raw = String(quote ?? '');
  const stripped = stripOtherSideQuotesForAnswerMatch(raw, side);
  if (stripped !== raw) {
    const withoutTags = stripped
      .replace(/^\s*(?:[*_`>\-\u2022]+\s*)*(?:\d+[.)]\s*)*/gi, ' ')
      .replace(/\[\s*L[1-4]\s*\]/gi, ' ')
      .replace(/[[(]\s*(?:CR|DR)[1-4]\s*[\])]/gi, ' ')
      .replace(/\b(?:CR|DR)[1-4]\b/gi, ' ')
      .replace(/\b(?:LINK\s+[CD]?\d+|G\d+|[CDPV]\d+)\b/gi, ' ')
      .replace(
        /\b(?:ANSWERS?\s+GIVEN|MY\s+OPPONENT\s+(?:GRANTS\s+OF\s+IT|STILL\s+DENIES)|YOU\s+ANSWER|GRANTS?|WITHDRAWALS?)\b/gi,
        ' ',
      )
      .trim();
    const words = normQuoteCompare(withoutTags).split(/\s+/).filter(Boolean);
    if (words.length < 3) return '';
  }
  return stripped;
}

/** What a side wrote in its four rounds outside its declared chain and position, made ready for the comparison of a quote. */
function nonConclusionRounds(rounds: Record<string, string | null | undefined>, side: LedgerSide): string {
  const own = side === 'DEFENDER' ? 'CR' : 'DR';
  return normQuoteCompare(
    [1, 2, 3, 4]
      .map(n => String(rounds[`${own}${n}`] || ''))
      .filter(Boolean)
      .flatMap(raw => raw.split(NON_CONCLUSION_SPLIT_RE))
      .filter(sec => !/DECLARED\s+CHAIN|MY\s+POSITION|FOUNDATIONAL\s+STAMP/i.test(sec.split(/\r?\n/, 1)[0] || ''))
      .map(sec => stripOtherSideQuotesForAnswerMatch(sec, side))
      .join('\n'),
  );
}

export function normVerseRef(s: unknown): string {
  return normalizeCanonicalKjvRef(s);
}

export function extractVerseRefs(s: unknown): string[] {
  const refs = extractAllCanonicalKjvRefs(String(s ?? ''));
  const out: string[] = [];
  for (const r of refs) {
    if (r.key && !out.includes(r.key)) out.push(r.key);
  }
  return out;
}

export function hasFourValidLayers(
  layers?: FourLayers | null,
  opts?: { requireLinks?: boolean },
): boolean {
  if (!layers) return false;
  if (countSubstantiveLowerLayers(layers) < 2) return false;
  if (layersLeftBlank(layers).length > 0) return false;
  if (!isSubstantiveLayerValue(layers.l4, false)) return false;
  const needLinks =
    opts?.requireLinks !== undefined ? opts.requireLinks : judgesLeftOutLayersConsequenceEnabled();
  if (needLinks && !hasValidLayerLinks(layers, true)) return false;
  return true;
}

/** Whether a decision has what its kind and grade ask: four layers and its statement, or for a check graded MEETS its sentence alone. */
export function decisionIsGrounded(kind: string, grade: unknown, layers?: FourLayers | null, sentence?: string): boolean {
  const said = Boolean(statementText(sentence) ?? statementText(layers?.statement));
  return needsNoLayers(kind, grade) ? said : hasFourValidLayers(layers) && (said || !decisionStatementsEnabled());
}

/** `why_not_fit` is the sentence of a decision only where its grade is a break; on another grade it speaks of a break that is not there (Walls 19692 E, 19729 A). */
export const whyOfBreak = (grade: unknown, why: unknown): string | undefined => (/_BROKEN$/i.test(String(grade ?? '').trim()) ? statementText(why) : undefined);
/** The `reason` of a link where it is also its statement: not on a link struck as circular, which gives both (Wall 20325 E 1). */
export const reasonAsStatement = (grade: unknown, reason: unknown): string | undefined => (struckAsCircular(grade, reason) ? undefined : statementText(reason));
/** The sentence of a reconsideration that ends on this grade: its `reason`, or on a break `why_not_fit`. */
const sentenceOfReply = (r: ReconsiderationReply, grade: unknown): string | undefined => reasonAsStatement(grade, r.reason) ?? whyOfBreak(grade, r.why_not_fit);

/**
 * Counts distinct non-trivial quoted spans (`"..."` or curly double quotes, >= 4 chars inside)
 * in a reason string for Oversight `ENFORCE_CONCEDED` dual-proof verification (`WALL-16348`/`16369`).
 */
function countQuotedSpans(text?: string | null): number {
  const s = String(text || '');
  if (!s) return 0;
  const spans = new Set<string>();
  const re = /(?:"([^"\n]{4,})"|\u201C([^\u201D\n]{4,})\u201D)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    const inner = String(m[1] || m[2] || '').trim().toLowerCase();
    if (inner.length >= 4) spans.add(inner);
  }
  return spans.size;
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`, `WALL-16021..16031` Item 1):
 * Deterministically extracts Defender links (`D1..Dn` from `CR1` `DECLARED CHAIN`, stopping at next heading),
 * Challenger links (`C1..Cm` exclusively from `DR3` `LINK n:` blocks + substantive body claim, NEVER `DR1`),
 * deduplicated proven non-over-cap pressed verses (`buildPressedWitnessLedger`, `Rulings 392/393`),
 * and target-side per-premise canonical collisions (`<= 12` max, zero cross-side `C1`/`D1` fallbacks,
 * fail-closed with `skipped_unlinked` audit notes when target link is missing/undeclared).
 */
const BARE_CONCLUSION_LABEL_RE =
  /^[*_`>\-\u2022\s]*(?:CONCLUSION|FINAL\s+ANSWER|ANSWER\s+TO\s+THE\s+TOPIC|(?:MY\s+|CHALLENGER(?:'|\u2019)?S\s+|DEFENDER(?:'|\u2019)?S\s+)?POSITION|THESIS|KEYSTONE|SUMMARY(?:\s+OF\s+(?:POSITION|CASE))?)\s*[:.\-\u2014\u2013]*[*_`\s]*$/i;

function isNonHashSectionBreakLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (
    /^[*_`]*\s*(?:PRESSES\s*:|PRESSING\s+(?:THE\s+)?(?:DEFENDER|CHALLENGER|DECLARED)|UNSUPPORTED-?\[?L4\]?\s*PREMISES\b|THE\s+(?:DEFENDER|CHALLENGER)(?:'|\u2019)?S\s+UNSUPPORTED\b)/i.test(
      trimmed,
    ) || isPressListHeadingLine(trimmed, { lister: 'ANY' })
  ) {
    return true;
  }
  const plain = trimmed.replace(/[*_`]+/g, '').trim();
  if (!plain || plain.length > 80) return false;
  if (/[a-z]/.test(plain)) return false;
  if (!/^[A-Z]/.test(plain) || !/[A-Z]{4,}/.test(plain)) return false;
  if (/^(?:LINK\s+\d+|D\d+|C\d+|\[L[1-4]\])/i.test(plain)) return false;
  if (/^(?:CONCLUSION|FINAL\s+ANSWER|ANSWER\s+TO\s+THE\s+TOPIC)\s*:/i.test(plain)) return false;
  return true;
}

export function parseDeclaredChainSection(
  text: string,
  prefix: 'D' | 'C',
  side: LedgerSide,
): { links: CanonicalLink[]; trailingConclusion: string | null } {
  const ownRoleWord =
    side === 'DEFENDER'
      ? "(?:DEFENDER(?:'|\u2019)?S?|DEFENSE|DEFENCE)"
      : "(?:CHALLENGER(?:'|\u2019)?S?|CHALLENGE)";
  const oppRoleWordRe =
    side === 'DEFENDER'
      ? /\b(?:CHALLENGER|CHALLENGE|OPPONENT)(?:'|\u2019)?S?\b/i
      : /\b(?:DEFENDER|DEFENSE|DEFENCE|OPPONENT)(?:'|\u2019)?S?\b/i;
  const ownOwner = `MY|OUR|${ownRoleWord}`;
  const optionalLabelPrefix = `(?:(?:(?:PART|SECTION)\\s+)?(?:[A-Z]|[IVX]+|\\d+)\\s*[.):\\-]\\s+)?`;
  const ownChainHeadingRe = new RegExp(
    `^\\s*(?:#{1,6}\\s*)?[*_\`]*\\s*${optionalLabelPrefix}(?:(?:(?:${ownOwner})\\s+)?DECLARED(?:\\s+${ownRoleWord})?\\s+CHAIN|(?:${ownOwner})\\s+CHAIN)(?:\\s+RESTATED)?(?:(?:\\s+(?:OF|FOR)\\b[^\\n]*)|[*_\`]*\\s*[:\\-\u2014\u2013(][^\\n]*|[*_\`]*\\s*$)`,
    'i',
  );
  const lines = String(text || '').split(/\r?\n/);
  const headingIndices: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ownChainHeadingRe.test(ln)) continue;
    if (oppRoleWordRe.test(ln)) continue;
    if (/\b(?:AGAINST|PRESS(?:ES|ING)?\s+ON)\b|\bCHAIN\s+ON\b/i.test(ln)) continue;
    headingIndices.push(i);
  }
  if (headingIndices.length === 0) return { links: [], trailingConclusion: null };

  const parseFromHeading = (
    startIdx: number,
  ): { links: CanonicalLink[]; trailingConclusion: string | null } => {
    const found: CanonicalLink[] = [];
    let lastLinkLineIdx = startIdx;
    let endIdx = lines.length;
    for (let i = startIdx + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*#{1,6}\s+/.test(line)) {
        endIdx = i;
        break;
      }
      if (found.length > 0 && /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
        endIdx = i;
        break;
      }
      if (found.length > 0 && isNonHashSectionBreakLine(line)) {
        endIdx = i;
        break;
      }
      const m = line.match(
        /^\s*(?:[>\-\u2022]+\s*)?([*_`]*)?(?:LINK\s+|D|C)?(\d+)(?:\s*\([^)\n]{1,30}\))?\s*[*_`]*\s*([.):]|--|[\u2014\u2013-])\s*(.+)$/i,
      );
      if (!m) continue;
      const openMd = m[1] || '';
      const num = Number(m[2]);
      const delim = m[3];
      let claim = m[4].trim();
      if (delim === ':' && /^\d/.test(claim)) continue;
      if (openMd) {
        if (claim.startsWith(openMd)) {
          claim = claim.slice(openMd.length).trim();
        } else {
          const firstIdx = claim.indexOf(openMd);
          if (firstIdx >= 0 && claim.indexOf(openMd, firstIdx + openMd.length) < 0) {
            claim = (claim.slice(0, firstIdx) + claim.slice(firstIdx + openMd.length)).trim();
          }
        }
      }
      if (!Number.isInteger(num) || num < 1 || num > 12 || !claim) continue;
      if (found.some(x => x.num === num)) continue;
      found.push({
        id: `${prefix}${num}`,
        side,
        num,
        claim,
        is_keystone: false,
      });
      lastLinkLineIdx = i;
    }

    let trailingConclusion: string | null = null;
    if (found.length > 0) {
      const trailingLines: string[] = [];
      for (let i = lastLinkLineIdx + 1; i < endIdx; i++) {
        const t = lines[i].trim();
        if (!t || /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(t) || BARE_CONCLUSION_LABEL_RE.test(t)) continue;
        if (/^(?:[-*\u2022]\s*)?[*_`]*(\[L[123]\]|PRESSED\s+WITH\b)/i.test(t)) break;
        trailingLines.push(t);
      }
      const explicitTrailing = [...trailingLines]
        .reverse()
        .find(l =>
          /^(?:[*_`>\-\u2022\s]*)(?:\[L4\]|(?:CONCLUSION|FINAL\s+ANSWER|ANSWER\s+TO\s+THE\s+TOPIC|MY\s+POSITION|THESIS|THEREFORE)\b)/i.test(
            l,
          ),
        );
      if (explicitTrailing) {
        trailingConclusion = explicitTrailing;
      }
    }

    return { links: found.sort((a, b) => a.num - b.num), trailingConclusion };
  };

  // Prefer the last non-empty explicit `DECLARED ... CHAIN` section over an earlier prose `MY CHAIN` heading.
  let bestDeclared: { links: CanonicalLink[]; trailingConclusion: string | null } | null = null;
  let bestAny: { links: CanonicalLink[]; trailingConclusion: string | null } = {
    links: [],
    trailingConclusion: null,
  };
  for (const hIdx of headingIndices) {
    const parsed = parseFromHeading(hIdx);
    if (parsed.links.length > 0) {
      bestAny = parsed;
      if (/\bDECLARED\b/i.test(lines[hIdx])) bestDeclared = parsed;
    }
  }
  return bestDeclared ?? bestAny;
}

export function hasDeclaredChallengerChain(
  rounds: Record<string, string | null | undefined>,
): boolean {
  const dr1 = String(rounds.DR1 || rounds.gr1 || '');
  return dr1.trim().length > 0 && parseDeclaredChainSection(dr1, 'C', 'CHALLENGER').links.length > 0;
}

function normClaimForMatch(s: string): string {
  return String(s || '')
    .replace(/\[L[1-4]\]/gi, ' ')
    .replace(/[*_`]+/g, ' ')
    .replace(/["\u201C\u201D'\u2018\u2019]/g, ' ')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .toLowerCase();
}

/**
 * WALL-19070 B 2: locates the `[DR1]` block whose `[L4]` states the Challenger's keystone line
 * (returning null when the line is only a stray last sentence with no `[L4]` block).
 */
export function findDr1KeystoneL4Block(dr1Text: string, ckClaim: string): string | null {
  const raw = String(dr1Text || '');
  if (!raw.trim()) return null;
  const sections = raw
    .split(/\n(?=\s*(?:#{1,6}\s+|(?:---+|\*\*\*+)\s*$))/m)
    .map(s => s.trim())
    .filter(Boolean);
  const claimNorm = normClaimForMatch(ckClaim);
  const claimWords = claimNorm.split(' ').filter(w => w.length >= 4);
  const l4Blocks = sections.filter(s => /\[L4\]/i.test(s));
  if (l4Blocks.length === 0) return null;

  const matchesClaim = (sec: string): boolean => {
    const l4Lines = sec
      .split(/\r?\n/)
      .filter(ln => /\[L4\]/i.test(ln))
      .map(ln => normClaimForMatch(ln))
      .join(' ');
    if (!l4Lines) return false;
    if (claimNorm.length >= 12 && (l4Lines.includes(claimNorm) || claimNorm.includes(l4Lines))) {
      return true;
    }
    if (claimWords.length >= 3) {
      const hits = claimWords.filter(w => l4Lines.includes(w)).length;
      if (hits >= Math.min(4, Math.ceil(claimWords.length * 0.5))) return true;
    }
    return false;
  };

  for (let i = l4Blocks.length - 1; i >= 0; i--) {
    if (matchesClaim(l4Blocks[i])) return l4Blocks[i];
  }
  return null;
}

/**
 * WALL-19081 Point 1(b): locates a `[DR1]` block headed by the Challenger itself with chain number `linkNum`
 * (e.g. `### LINK 5`, `### C5`). Returns null when no block carries that head.
 */
function findDr1HeadedLinkBlock(dr1Text: string, linkNum: number): string | null {
  const raw = String(dr1Text || '');
  if (!raw.trim() || !Number.isInteger(linkNum) || linkNum < 1) return null;
  const sections = raw
    .split(/\n(?=\s*#{1,6}\s+)/m)
    .map(s => s.trim())
    .filter(Boolean);
  const headRe = new RegExp(`^#{1,6}\\s+[^\\n]*\\b(?:LINK\\s+${linkNum}|C${linkNum})\\b`, 'i');
  for (let i = sections.length - 1; i >= 0; i--) {
    if (headRe.test(sections[i])) return sections[i];
  }
  return null;
}

function premiseQuotesTargetText(
  premiseHeader: string,
  keystoneClaim: string,
  headedBlock?: string | null,
): boolean {
  const hdr = String(premiseHeader || '').trim();
  if (!hdr) return true;
  const targets = [normClaimForMatch(keystoneClaim), ...(headedBlock ? [normClaimForMatch(headedBlock)] : [])].filter(
    Boolean,
  );
  if (targets.length === 0) return false;
  const quoted = [...hdr.matchAll(/["\u201C]([^"\u201C\u201D]{8,})["\u201D]/g)]
    .map(m => normClaimForMatch(m[1]))
    .filter(q => q.split(' ').filter(Boolean).length >= 3);
  if (quoted.length > 0) {
    return quoted.some(q => targets.some(t => t.includes(q) || q.includes(t)));
  }
  const hdrNorm = normClaimForMatch(hdr);
  const words = normClaimForMatch(keystoneClaim)
    .split(' ')
    .filter(w => w.length >= 4);
  if (words.length >= 3) {
    const hits = words.filter(w => hdrNorm.includes(w)).length;
    if (hits >= Math.min(4, Math.ceil(words.length * 0.5))) return true;
  }
  return false;
}

function extractFallbackCkFromDr1(dr1: string): string {
  const dr1RawLines = dr1.split(/\r?\n/);
  let lastHeadingIdx = -1;
  for (let i = 0; i < dr1RawLines.length; i++) {
    if (/^\s*#{1,6}\s+/.test(dr1RawLines[i])) lastHeadingIdx = i;
  }
  const filterSubstantive = (slice: string[]): string[] =>
    slice
      .map(l => l.trim())
      .filter(
        l =>
          l &&
          !/^(?:---+|\*\*\*+|___+)$/.test(l) &&
          !/^#{1,6}\s+/.test(l) &&
          !BARE_CONCLUSION_LABEL_RE.test(l),
      );
  const tailLines = filterSubstantive(lastHeadingIdx >= 0 ? dr1RawLines.slice(lastHeadingIdx + 1) : dr1RawLines);
  const fullLines = filterSubstantive(dr1RawLines);
  const labelledOwnPositionRe =
    /^(?:[*_`>\-\u2022\s]*)(?:(?:MY\s+|CHALLENGER(?:'|\u2019)?S\s+)?POSITION|STANDARD\s+READING\s*\(\s*CHALLENGER\s*\)|CONCLUSION|THESIS|FINAL\s+ANSWER|ANSWER\s+TO\s+THE\s+TOPIC|KEYSTONE)[*_`]*\s*(?:[:.\-\u2014\u2013])\s*[*_`]*\S/i;
  const explicitConclusionLine =
    [...tailLines].reverse().find(l => labelledOwnPositionRe.test(l)) ||
    [...fullLines].reverse().find(l => labelledOwnPositionRe.test(l));
  const fallbackPool = tailLines.length > 0 ? tailLines : fullLines;
  const rawCk = (
    explicitConclusionLine ||
    fallbackPool[fallbackPool.length - 1] ||
    '(Challenger Round 1 conclusion)'
  ).trim();
  return rawCk.replace(/^\s*[-*\u2022]\s+/, '').trim() || rawCk;
}

export function parseSameAsFields(rec: Record<string, unknown>): {
  same_as?: string;
  same_as_ck_quote?: string;
  same_as_link_quote?: string;
} {
  let sameAs: string | undefined;
  let sameAsCkQuote: string | undefined;
  let sameAsLinkQuote: string | undefined;
  if (typeof rec.same_as === 'string' && rec.same_as.trim()) {
    sameAs = rec.same_as.trim();
  } else if (rec.same_as && typeof rec.same_as === 'object' && !Array.isArray(rec.same_as)) {
    const sa = rec.same_as as Record<string, unknown>;
    const saLink = String(sa.link || sa.id || sa.item_id || '').trim();
    if (saLink) sameAs = saLink;
    if (typeof sa.ck_line === 'string' && sa.ck_line.trim()) sameAsCkQuote = sa.ck_line.trim();
    if (typeof sa.link_line === 'string' && sa.link_line.trim()) sameAsLinkQuote = sa.link_line.trim();
  }
  if (typeof rec.same_as_ck_quote === 'string' && rec.same_as_ck_quote.trim()) {
    sameAsCkQuote = rec.same_as_ck_quote.trim();
  }
  if (typeof rec.same_as_link_quote === 'string' && rec.same_as_link_quote.trim()) {
    sameAsLinkQuote = rec.same_as_link_quote.trim();
  }
  return {
    ...(sameAs ? { same_as: sameAs } : {}),
    ...(sameAsCkQuote ? { same_as_ck_quote: sameAsCkQuote } : {}),
    ...(sameAsLinkQuote ? { same_as_link_quote: sameAsLinkQuote } : {}),
  };
}

function parseSameAsLinkId(sameAs?: string): string | null {
  const raw = String(sameAs || '').trim();
  if (!raw || /^NONE$/i.test(raw)) return null;
  const m = raw.match(/\b(C\d+)\b/i) || raw.match(/^\s*(?:LINK\s+)?(\d{1,2})\b/i);
  if (!m) return null;
  const token = m[1].toUpperCase();
  return token.startsWith('C') ? token : `C${token}`;
}

function hasBothSameAsQuotes(l: LedgerLinkEntry): boolean {
  if (
    typeof l.same_as_ck_quote === 'string' &&
    l.same_as_ck_quote.trim().length >= 6 &&
    typeof l.same_as_link_quote === 'string' &&
    l.same_as_link_quote.trim().length >= 6
  ) {
    return true;
  }
  const combined = [l.same_as || '', l.reason || '', l.layers?.l4 || ''].join(' ');
  const quotes = [...combined.matchAll(/["\u201C]([^"\u201C\u201D]{6,})["\u201D]/g)];
  return quotes.length >= 2;
}

function normLayerDedupKey(v?: string): string {
  return String(v || '')
    .toLowerCase()
    .replace(/["\u201C\u201D'\u2018\u2019.,;:()\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const UNLABELED_PREMISE_STOP_WORDS = new Set<string>([
  'that', 'this', 'with', 'from', 'have', 'been', 'were', 'which', 'there', 'their',
  'would', 'could', 'should', 'about', 'against', 'into', 'onto', 'upon', 'only', 'also',
  'does', 'done', 'what', 'when', 'where', 'while', 'than', 'then', 'them', 'they',
  'these', 'those', 'some', 'such', 'same', 'more', 'most', 'very', 'here', 'each',
  'both', 'other', 'over', 'under', 'after', 'before', 'without', 'within', 'through',
  'between', 'inference', 'step', 'assumes', 'rows', 'give', 'gives', 'therefore',
  'because', 'propping', 'props', 'premise', 'claim', 'link', 'links', 'answer',
  'challenger', 'defender', 'round', 'stated', 'says', 'said', 'read', 'reads',
]);

function significantUnlabeledTokens(s: string): Set<string> {
  const out = new Set<string>();
  const norm = normClaimForMatch(s);
  for (const w of norm.split(' ')) {
    if (w.length >= 4 && !UNLABELED_PREMISE_STOP_WORDS.has(w) && !/^\d+$/.test(w)) {
      out.add(w);
    }
  }
  return out;
}

/**
 * WALL-20120 Point 1: when `[DR3]` has `LINK <n> [premise <m>]` (or `(premise <m>)`) headings and
 * at least one heading in that round has `n !== m` (e.g. `LINK 6 [premise 4]` in stored debate `ts70`),
 * `LINK n` is the Challenger's own explicit chain-link number for unlabeled CR3 premise `m`.
 * When every dual-number heading in `[DR3]` has `n === m`, returns an empty map ("says nothing").
 */
function extractDr3DualNumberPremiseMap(dr3: string): Map<number, number> {
  const out = new Map<number, number>();
  const raw = String(dr3 || '');
  if (!raw.trim()) return out;
  const pairs: Array<[number, number]> = [];
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(
      /^\s*(?:#{1,6}\s*)?[*_`]*LINK\s+(\d+)((?:\s*(?:\[[^\]]*\]|\([^)]*\)))*)[*_`]*\s*(?::|--|\u2014|\u2013|$)/i,
    );
    if (!m) continue;
    const linkNum = Number(m[1]);
    const annot = (m[2] ?? '').trim();
    const pm = annot.match(/\bpremise\s+(\d+)\b/i);
    if (!pm) continue;
    const premiseNum = Number(pm[1]);
    if (
      Number.isInteger(linkNum) && linkNum >= 1 && linkNum <= 12 &&
      Number.isInteger(premiseNum) && premiseNum >= 1 && premiseNum <= 12
    ) {
      pairs.push([premiseNum, linkNum]);
    }
  }
  if (!pairs.some(([prem, link]) => prem !== link)) return out;
  for (const [prem, link] of pairs) {
    if (!out.has(prem)) out.set(prem, link);
  }
  return out;
}

/**
 * BUG-TS90-4 (`WALL-21349 #2` / `WALL-21354 #1` / `WALL-21411 B, C 1` / `WALL-21418 C, D` / `WALL-21419 A`):
 * extracts every valid declared target link aimed at by a press header (outside quoted text and
 * before any `STEP:`/`ASSUMES:`/`ROWS GIVE:` body), preserving exact left-to-right first-named order:
 * 1. `LINK(S) none:` returns `[]` immediately for both seats (`WALL-21411 C 1`).
 * 2. Where a head opens with `LINK`/`LINKS` (or a leading side-prefixed link list), ONLY the
 *    leading list counts; any trailing `props` clause adds NOTHING (`WALL-21418 C 1` / `WALL-21419 A`).
 * 3. Only where NO `LINK` head stands does an explicit `props` / `prop` / `propping` aim clause
 *    count (`props C1 and C5`, `props C1, C2 and C4`, `props the challenger's C1 and C4`, etc.,
 *    `WALL-21418 C 2, D 1..3`); bare in-passing mentions (`takes D3 as given`) never count (`WALL-21411 B`).
 */
function extractNamedLinksFromPremiseHeader(
  side: LedgerSide,
  premiseHeader: string,
  validIdSet: ReadonlySet<string>,
  keystoneId: string,
): string[] {
  const hdrRaw = String(premiseHeader || '').trim();
  if (!hdrRaw) return [];
  const headOnly = hdrRaw.replace(/(?:\r?\n)[ \t]*(?:STEP|ASSUMES|ROWS\s+GIVE)\s*:[\s\S]*$/i, '');
  const unquoted = headOnly
    .split(/\r?\n/)
    .map(line => line.replace(/["\u201C][^"\u201C\u201D\n]*["\u201D]/g, ' '))
    .join('\n');

  // WALL-21411 A / C(1): `LINK none:` explicitly files on no link for both seats.
  if (/^\s*(?:#{1,6}\s*)?\*{0,2}\s*(?:\d+[.)]\s*)?\*{0,2}\s*LINKS?\s+none\b/i.test(unquoted)) {
    return [];
  }

  const prefix = side === 'DEFENDER' ? 'D' : 'C';
  const ksTag = `${prefix}K`;
  const ksUp = String(keystoneId || '').trim().toUpperCase();
  const otherSideWord = side === 'CHALLENGER' ? 'defender' : 'challenger';

  const hits: Array<{ idx: number; id: string }> = [];
  const pushToken = (rawTok: string, idx: number, allowBareNumber: boolean): void => {
    const tok = rawTok.trim().toUpperCase();
    if (!tok) return;
    let cand = '';
    if (/^\d+$/.test(tok)) {
      if (!allowBareNumber) return;
      cand = `${prefix}${Number(tok)}`;
    } else if (tok === ksTag) {
      cand = ksUp && validIdSet.has(ksUp) ? ksUp : validIdSet.has(ksTag) ? ksTag : '';
    } else if (tok.startsWith(prefix) && /^\d+$/.test(tok.slice(1))) {
      cand = `${prefix}${Number(tok.slice(1))}`;
    }
    if (cand && validIdSet.has(cand)) {
      hits.push({ idx, id: cand });
    }
  };
  const dedupeHits = (): string[] => {
    hits.sort((a, b) => a.idx - b.idx);
    const out: string[] = [];
    for (const h of hits) {
      if (!out.includes(h.id)) out.push(h.id);
    }
    return out;
  };

  // 1a) Leading `LINK(S) ...` head (`WALL-21418 C 1` / `WALL-21419 A`): when a head opens with
  //     `LINK` / `LINKS`, ONLY the list behind `LINK` counts; any trailing `props` clause adds nothing.
  if (/^\s*(?:#{1,6}\s*)?\*{0,2}\s*(?:\d+[.)]\s*)?\*{0,2}\s*LINKS?\b/i.test(unquoted)) {
    const leadingLinkListRe =
      /^\s*(?:#{1,6}\s*)?\*{0,2}\s*(?:\d+[.)]\s*)?\*{0,2}\s*LINKS?\s+((?:[DC]?\d+|CK|DK)(?:\s*(?:,\s*(?:and\b|&)?|\/|&|\band\b)\s*(?:LINKS?\s+)?(?:[DC]?\d+|CK|DK))*)\b/i;
    const leadM = leadingLinkListRe.exec(unquoted);
    if (leadM) {
      const listStr = leadM[1] || '';
      const listStart = (leadM.index ?? 0) + leadM[0].indexOf(listStr);
      const tokRe = /\b(?:[DC]?\d+|CK|DK)\b/gi;
      for (const tm of listStr.matchAll(tokRe)) {
        pushToken(tm[0], listStart + (tm.index ?? 0), true);
      }
    }
    return dedupeHits();
  }

  // 1b) Leading side-prefixed link list without `LINK` keyword, e.g. `1. D3, D4, D5:`, `1. C2 and C5:`.
  const leadingBareIdListRe = new RegExp(
    `^\\s*(?:#{1,6}\\s*)?\\*{0,2}\\s*(?:\\d+[.)]\\s*)?\\*{0,2}\\s*((?:${prefix}\\d+|${ksTag})(?:\\s*(?:,\\s*(?:and\\b|&)?|\\/|&|\\band\\b)\\s*(?:LINKS?\\s+)?(?:${prefix}\\d+|${ksTag}))*)\\b`,
    'i',
  );
  const bareM = leadingBareIdListRe.exec(unquoted);
  if (bareM) {
    const listStr = bareM[1] || '';
    const listStart = (bareM.index ?? 0) + bareM[0].indexOf(listStr);
    const tokRe = /\b(?:[DC]?\d+|CK|DK)\b/gi;
    for (const tm of listStr.matchAll(tokRe)) {
      pushToken(tm[0], listStart + (tm.index ?? 0), false);
    }
    return dedupeHits();
  }

  // 2) Explicit `props` / `prop` / `propping` aim clause ONLY where no `LINK` head stands
  //    (`WALL-21418 C 2, D 1..3` / `WALL-21419 A`), e.g. `props C1 and C5`, `props C1, C2 and C4`,
  //    `props the challenger's C1 and C4`. Bare digits require `LINK(S)`; non-aim passing mentions
  //    (`takes D3 as given`, `props the objection to D5 and D4`, `props the reply to D3`) never match.
  const propsClauseRe =
    /\b(?:props?|propping)(?:\s*:\s*|\s+(?:(?:is|are)\s+)?)(?:(?:the\s+)?(defender|challenger)(?:'s|\u2019s)?\s+)?(?:(LINKS?)\s+)?((?:[DC]?\d+|CK|DK)(?:\s*(?:,\s*(?:and\b|&)?|\/|&|\band\b)\s*(?:LINKS?\s+)?(?:[DC]?\d+|CK|DK))*)\b/gi;
  for (const m of unquoted.matchAll(propsClauseRe)) {
    const owner = (m[1] || '').toLowerCase();
    if (owner === otherSideWord) continue;
    const hasLinkKw = Boolean(m[2]);
    const listStr = m[3] || '';
    const listStart = (m.index ?? 0) + m[0].lastIndexOf(listStr);
    const tokRe = /\b(?:[DC]?\d+|CK|DK)\b/gi;
    for (const tm of listStr.matchAll(tokRe)) {
      pushToken(tm[0], listStart + (tm.index ?? 0), hasLinkKw);
    }
  }

  return dedupeHits();
}

/**
 * WALL-20101 Point C + WALL-20120 Point 1: resolves a Challenger CR3 premise that carries NO explicit
 * link label (`!e.link_raw`) so zero presses are lost and the fallback NEVER guesses the keystone:
 * 0. If `[DR3]` carries dual-number `LINK n [premise m]` headings with at least one `n !== m`,
 *    use `LINK n` (`C<n>`) as the Challenger's own word for the chain link BEFORE any word matching.
 * 1. Read the link the premise names in words (outside quotation marks, e.g. `which props C4`).
 * 2. Match the premise's quoted line (and header) against the declared chain (and DR1 blocks).
 * 3. Fall back to `C<premise>` if it exists and is NOT the keystone, else the last link that is NOT
 *    the keystone, with an audit note.
 */
/**
 * Step 1 of `resolveChallengerUnlabeledPremiseTarget` (shared by `WALL-22347` `[CR3]` ask-once):
 * reads the declared Challenger link named in words outside quoted text (e.g. `props C3`, `(C1, C3)`,
 * `challenger's LINK 4`), ignoring Defender-scoped mentions (`defender's`, `my`, `our`, `against`).
 */
export function findExplicitChallengerLinkInPremiseHeader(
  premiseHeader: string,
  chalIdSet: ReadonlySet<string>,
): string | null {
  const hdr = String(premiseHeader || '').trim();
  if (!hdr) return null;
  const unquotedHdr = hdr.replace(/["\u201C][^"\u201C\u201D]*["\u201D]/g, ' ');
  const namedPropPatterns: RegExp[] = [
    /\b(?:(?:which\s+)?props?|propping|aims?\s+at|targets?|on)\s+(?:LINK\s+)?(C\d+|CK)\b/gi,
    /\b(C\d+|CK)\b/gi,
    /\b(?:(?:which\s+)?props?|propping|aims?\s+at|targets?|challenger(?:'s|\u2019s)?)\s+(?:challenger(?:'s|\u2019s)?\s+)?LINK\s+(\d{1,2})\b/gi,
  ];
  for (const re of namedPropPatterns) {
    for (const m of unquotedHdr.matchAll(re)) {
      const idx = m.index ?? 0;
      const before = unquotedHdr.slice(Math.max(0, idx - 24), idx).toLowerCase();
      if (/\b(?:defender(?:'s|\u2019s)?|my|our|against)\s*$/.test(before)) continue;
      const raw = String(m[1] || '').toUpperCase();
      const cand = /^\d+$/.test(raw) ? `C${raw}` : raw;
      if (chalIdSet.has(cand)) return cand;
    }
  }
  return null;
}

function resolveChallengerUnlabeledPremiseTarget(
  premise: number,
  premiseHeader: string,
  pressedRef: string,
  chalLinks: CanonicalLink[],
  chalIdSet: Set<string>,
  chalKeystoneId: string,
  dr1: string,
  chalDeclaredInDr1: boolean,
  dr3DualNumberMap?: ReadonlyMap<number, number> | null,
): { targetId: string | null; auditNote?: string } {
  if (chalLinks.length === 0) return { targetId: null };

  // Step 0 (WALL-20120 #1): DR3 `LINK n [premise m]` differing-numbers rule BEFORE any word matching.
  if (chalDeclaredInDr1 && dr3DualNumberMap && dr3DualNumberMap.has(premise)) {
    const cand = `C${dr3DualNumberMap.get(premise)}`;
    if (chalIdSet.has(cand)) return { targetId: cand };
  }

  const hdr = String(premiseHeader || '').trim();

  // Step 1: read the link the premise names in words (outside quoted Challenger text).
  // Restrict bare `LINK <n>` to Challenger-propping wording and never match Defender's Link <n>.
  const explicitStep1 = findExplicitChallengerLinkInPremiseHeader(hdr, chalIdSet);
  if (explicitStep1) return { targetId: explicitStep1 };

  // Step 2: match the premise's quoted line (and header/verse refs) against the chain.
  const quotedRuns = [...hdr.matchAll(/["\u201C]([^"\u201C\u201D]{8,})["\u201D]/g)]
    .map(m => m[1])
    .filter(q => normClaimForMatch(q).split(' ').filter(Boolean).length >= 3);
  const quotedNorms = quotedRuns.map(normClaimForMatch);
  const quoteToks = significantUnlabeledTokens(quotedRuns.join(' '));
  const hdrToks = significantUnlabeledTokens(hdr);
  const premRefs = new Set<string>(extractVerseRefs(hdr));

  let bestId: string | null = null;
  let bestScore = 0;
  for (const cl of chalLinks) {
    const claimNorm = normClaimForMatch(cl.claim);
    const claimToks = significantUnlabeledTokens(cl.claim);
    const claimRefs = new Set<string>(extractVerseRefs(cl.claim));
    const headedBlock =
      chalDeclaredInDr1 && cl.num > 0
        ? findDr1HeadedLinkBlock(dr1, cl.num)
        : cl.id.toUpperCase() === 'CK'
          ? findDr1KeystoneL4Block(dr1, cl.claim)
          : null;
    const blockNorm = headedBlock ? normClaimForMatch(headedBlock) : '';
    const blockToks = headedBlock ? significantUnlabeledTokens(headedBlock) : new Set<string>();

    let score = 0;
    for (const qn of quotedNorms) {
      const qWords = qn.split(' ').filter(Boolean).length;
      if (claimNorm.includes(qn) || (claimNorm.length >= 12 && qn.includes(claimNorm))) {
        score += 1000 + qWords * 10;
      } else if (blockNorm && (blockNorm.includes(qn) || (blockNorm.length >= 12 && qn.includes(blockNorm)))) {
        score += 400 + qWords * 5;
      }
    }
    for (const t of quoteToks) {
      if (claimToks.has(t)) score += 20;
      else if (blockToks.has(t)) score += 5;
    }
    for (const t of hdrToks) {
      if (claimToks.has(t)) score += 8;
    }
    for (const r of premRefs) {
      if (claimRefs.has(r)) score += 15;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = cl.id.toUpperCase();
    }
  }
  if (bestId && bestScore >= 30) {
    return { targetId: bestId };
  }

  // Step 3 (WALL-20120 #1): named fallback with its audit note -- zero presses lost, NEVER the keystone.
  // Pick the link with the premise's own number (`C<premise>`) if it exists and is NOT the keystone;
  // otherwise pick the last declared link that is NOT the keystone (falling back to a sole link only
  // when every declared link is the keystone).
  const keystoneUp = String(chalKeystoneId || '').trim().toUpperCase();
  const isKeystoneLink = (cl: CanonicalLink): boolean =>
    Boolean(cl.is_keystone) || (Boolean(keystoneUp) && cl.id.toUpperCase() === keystoneUp);
  const ownCand = `C${premise}`;
  const ownLink = chalLinks.find(l => l.id.toUpperCase() === ownCand);
  let fallbackId = '';
  if (ownLink && !isKeystoneLink(ownLink)) {
    fallbackId = ownLink.id.toUpperCase();
  } else {
    for (let i = chalLinks.length - 1; i >= 0; i--) {
      if (!isKeystoneLink(chalLinks[i])) {
        fallbackId = chalLinks[i].id.toUpperCase();
        break;
      }
    }
    if (!fallbackId) {
      fallbackId = (chalLinks[chalLinks.length - 1]?.id || '').toUpperCase();
    }
  }
  if (!fallbackId) return { targetId: null };
  return {
    targetId: fallbackId,
    auditNote: `[AUDIT: CHECKLIST_FALLBACK_TARGET -- CR3 premise ${premise} had no explicit link label or chain match; bound to fallback ${fallbackId}]`,
  };
}

export function extractCanonicalChecklist(
  rounds: Record<string, string | null | undefined>,
): CanonicalChecklist {
  const cr1 = String(rounds.CR1 || '');
  const dr1 = String(rounds.DR1 || '');
  const cr3 = String(rounds.CR3 || '');
  const dr3 = String(rounds.DR3 || '');

  const parseDeclaredChain = (text: string, prefix: 'D' | 'C', side: LedgerSide): CanonicalLink[] =>
    parseDeclaredChainSection(text, prefix, side).links;

  const extractSubstantiveClaim = (headerTail: string, bodyLines: string[]): string => {
    const stripStatus = (s: string): string =>
      s
        .replace(/^[*_`#\s]+/, '')
        .replace(/^(?:SUPPORTED|CONCEDED|UNEXHIBITED|NARROWED\s+TO\s*:?)\s*(?:--|[\u2014\u2013:-])?\s*/i, '')
        .trim();
    const cleanedHead = stripStatus(headerTail);
    const isBoilerplateHeader =
      !cleanedHead ||
      /^(?:SUPPORTED|CONCEDED|NARROWED|UNEXHIBITED)\.?$/i.test(cleanedHead) ||
      /^\([^()\n]{2,}\)\.?$/.test(cleanedHead) ||
      /\bstands?\s+on\s+the\s+following\s+footing\b/i.test(cleanedHead) ||
      /\bare\s+distinguished\s+on\s+the\s+following\s+footing\b/i.test(cleanedHead) ||
      /\bon\s+the\s+following\s+footing\.?$/i.test(cleanedHead);
    if (!isBoilerplateHeader && cleanedHead.length >= 12) return cleanedHead;
    // Prefer an [L4] / claim / quoted limb line from the DR3 block body
    for (const rawLn of bodyLines) {
      const ln = rawLn.trim();
      if (!ln || /^---+$/.test(ln)) continue;
      if (/^[*_`]*\[L4\][*_`]*/i.test(ln)) {
        const c = ln
          .replace(/^[*_`]*\[L4\][*_`]*\s*(?:--|[\u2014\u2013:-])?\s*/i, '')
          .replace(/^Chain\s*:\s*/i, '')
          .trim();
        if (c) return c;
      }
    }
    for (const rawLn of bodyLines) {
      const ln = rawLn.trim();
      if (!ln || /^---+$/.test(ln) || /^#{1,6}\s+/.test(ln)) continue;
      const c = stripStatus(ln);
      if (c && !/^(?:SUPPORTED|CONCEDED|NARROWED|UNEXHIBITED)\.?$/i.test(c)) return c;
    }
    return cleanedHead || '(claim stated in DR3 block)';
  };

  const parseLinkRoundBlocks = (text: string, prefix: 'D' | 'C', side: LedgerSide): CanonicalLink[] => {
    const lines = text.split(/\r?\n/);
    // Wave BJ Hotfix 10 (`BUG-TS70-1` / `WALL-16210(a)`):
    // - On Challenger DR3 (`prefix === 'C'`), key on explicit `[premise m]` / `(premise m)` when
    //   present (matching CR3 premise k -> C<k> below) so mixed or duplicate LINK labels (e.g.
    //   Run 70 `LINK 3 [premise 2]`, `LINK 3 [premise 3]`, `LINK 6 [premise 4]`) map cleanly to
    //   C2, C3, C4 without dropping C2 or mispairing collisions.
    // - Never drop duplicate blocks sharing the same key (e.g. Run 49 `LINK 2 (block a, ...)` and
    //   `LINK 2 (block b, ...)`): keep every block and join distinct substantive claims in order.
    const byNum = new Map<
      number,
      { num: number; parts: Array<{ headerTail: string; body: string[] }> }
    >();
    let currentPart: { headerTail: string; body: string[] } | null = null;
    for (const line of lines) {
      // Stop before trailing CHALLENGER'S UNSUPPORTED-L4 PREMISES if scanning CR3
      if (prefix === 'D' && findPressListHeadingIndex(line, 'DEFENDER', 'first') >= 0) {
        break;
      }
      if (/^\s*#{1,6}\s+ANSWERS\s+TO\s+THE\s+PRESSES\b/i.test(line)) {
        currentPart = null;
        continue;
      }
      const m = line.match(
        /^\s*(?:#{1,6}\s*)?[*_`]*LINK\s+(\d+)((?:\s*(?:\[[^\]]*\]|\([^)]*\)))*)[*_`]*\s*(?::|--|\u2014|\u2013)\s*(.*)$/i,
      );
      if (m) {
        const linkNum = Number(m[1]);
        const annot = (m[2] ?? '').trim();
        const pm = prefix === 'C' ? annot.match(/\bpremise\s+(\d+)\b/i) : null;
        const premiseNum = pm ? Number(pm[1]) : NaN;
        const keyNum =
          Number.isInteger(premiseNum) && premiseNum >= 1 && premiseNum <= 12
            ? premiseNum
            : linkNum;
        if (Number.isInteger(keyNum) && keyNum >= 1 && keyNum <= 12) {
          currentPart = { headerTail: m[3].trim(), body: [] };
          let entry = byNum.get(keyNum);
          if (!entry) {
            entry = { num: keyNum, parts: [] };
            byNum.set(keyNum, entry);
          }
          entry.parts.push(currentPart);
          continue;
        }
      }
      if (currentPart) currentPart.body.push(line);
    }
    return [...byNum.values()]
      .map(entry => {
        const claims: string[] = [];
        const seenClaims = new Set<string>();
        for (const p of entry.parts) {
          const c = extractSubstantiveClaim(p.headerTail, p.body);
          const norm = c.toLowerCase().trim();
          if (norm && !seenClaims.has(norm)) {
            seenClaims.add(norm);
            claims.push(c);
          }
        }
        return {
          id: `${prefix}${entry.num}`,
          side,
          num: entry.num,
          claim: claims.join('; ') || '(claim stated in DR3 block)',
          is_keystone: false,
        };
      })
      .sort((a, b) => a.num - b.num);
  };

  // Where the keystone is frozen, it is the last declared link of either side, and a conclusion written under the chain
  // is no second keystone beside it. A debate that began before the setting has no heading in its later rounds.
  const laterRounds = ['CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'].map(k => String(rounds[k] || '')).filter(t => t.trim());
  const frozen = frozenKeystoneEnabled() && (laterRounds.length === 0 || laterRounds.some(t => /\bMY\s+KEYSTONE,?\s+AS\s+DECLARED\b/i.test(t)));
  const markKeystone = (links: CanonicalLink[]): void => {
    if (links.length > 0) (frozen ? links.reduce((a, l) => (a.num > l.num ? a : l)) : links[links.length - 1]).is_keystone = true;
  };

  let defLinks = parseDeclaredChain(cr1, 'D', 'DEFENDER');
  if (defLinks.length === 0) defLinks = parseLinkRoundBlocks(cr3, 'D', 'DEFENDER');
  markKeystone(defLinks);

  // WALL-19974 C / 19987 B / 19997 C / 20001 B: symmetric Challenger link source.
  // Read Challenger links from [DR1] declared chain FIRST (before Round 3 withdrawals),
  // symmetric with Defender [CR1]. When [DR1] declares numbered links with no separate trailing
  // Conclusion, the last numbered link IS the keystone (no separate duplicate CK). When [DR1] has
  // a trailing Conclusion under the numbered links, CK holds that conclusion as keystone. Only when
  // [DR1] declares NO chain at all do we fall back to [DR3] blocks + separate CK from [DR1].
  const dr1Chain = dr1.trim().length > 0
    ? parseDeclaredChainSection(dr1, 'C', 'CHALLENGER')
    : { links: [] as CanonicalLink[], trailingConclusion: null as string | null };
  const chalDeclaredInDr1 = dr1Chain.links.length > 0;
  let chalLinks: CanonicalLink[] = [];
  if (chalDeclaredInDr1) {
    chalLinks = dr1Chain.links.map(l => ({ ...l, is_keystone: false }));
    if (dr1Chain.trailingConclusion && !frozen) {
      chalLinks.push({
        id: 'CK',
        side: 'CHALLENGER',
        num: 0,
        claim: dr1Chain.trailingConclusion,
        is_keystone: true,
      });
    } else {
      markKeystone(chalLinks);
    }
  } else {
    chalLinks = parseLinkRoundBlocks(dr3, 'C', 'CHALLENGER');
    if (dr1.trim().length > 0) {
      const ckClaim = extractFallbackCkFromDr1(dr1);
      if (ckClaim) {
        chalLinks.push({
          id: 'CK',
          side: 'CHALLENGER',
          num: 0,
          claim: ckClaim,
          is_keystone: true,
        });
      }
    }
  }

  const defIdSet = new Set(defLinks.map(l => l.id.toUpperCase()));
  const chalIdSet = new Set(chalLinks.map(l => l.id.toUpperCase()));
  const chalKeystoneLink = chalLinks.find(l => l.is_keystone);
  const chalKeystoneId = chalKeystoneLink?.id.toUpperCase() || '';
  const dr3DualNumberMap = chalDeclaredInDr1 ? extractDr3DualNumberPremiseMap(dr3) : null;

  // Reuse battle-tested buildPressedWitnessLedger (Rulings 392/393: proven, <=8/premise, slices strictly inside UNSUPPORTED-L4 PREMISES)
  const pwl = buildPressedWitnessLedger(rounds);
  const provenEntries = pwl.entries.filter(
    e => (e.status === 'PROVEN' || e.status === 'PROVEN BY REFERENCE') && !e.over_cap,
  );

  const pressed: CanonicalPressedVerse[] = [];
  const seenPressed = new Set<string>();
  const perPress = checksPerPressEnabled();
  const pressedAgain: CanonicalPressedVerse[] = [];
  const skippedUnlinked: string[] = [];
  const skippedSeen = new Set<string>();
  const fallbackNotes: string[] = [];
  const fallbackSeen = new Set<string>();

  type GroupKey = string;
  const premGroups = new Map<
    GroupKey,
    { side: LedgerSide; premise: number; targetLink: string; verses: string[] }
  >();
  // BUG-TS90-4 (`WALL-21349 #2` Pin b): secondary links named on a multi-link press head get
  // their own collision items appended after primary collisions so earlier P IDs never shift.
  const extraPremGroups = new Map<
    GroupKey,
    { side: LedgerSide; premise: number; targetLink: string; verses: string[] }
  >();
  const defKeystoneId = defLinks.find(l => l.is_keystone)?.id.toUpperCase() || '';

  let ckPromotedId: string | null = null;
  let ckBoundToSeparateCk = false;

  for (const e of provenEntries) {
    const isDef = e.side === 'DEFENDER';
    const refCanon = normVerseRef(e.ref) || e.ref.trim().toLowerCase();
    let targetId: string | null = null;
    let ckBlockedByQuoteGuard = false;

    if (isDef) {
      // 1a: DR2 explicit LINK n: / DK (never item index), must exist in defender_links
      const linkRawUp = String(e.link_raw || '').trim().toUpperCase();
      if (linkRawUp === 'DK' && defKeystoneId && defIdSet.has(defKeystoneId)) {
        targetId = defKeystoneId;
      } else if (e.link !== null && Number.isInteger(e.link)) {
        const cand = `D${e.link}`;
        if (defIdSet.has(cand)) targetId = cand;
      }
    } else if (chalDeclaredInDr1) {
      // Case A (WALL-19974 C / 19987 B / 19997 C / 19081 Points 1-2 / WALL-20101 C): Challenger declared a [DR1] chain.
      const linkRawUp = String(e.link_raw || '').trim().toUpperCase();
      if (linkRawUp === 'CK') {
        if (chalKeystoneLink) {
          const headedBlock =
            chalKeystoneLink.num > 0 ? findDr1HeadedLinkBlock(dr1, chalKeystoneLink.num) : null;
          if (!e.premise_header || premiseQuotesTargetText(e.premise_header, chalKeystoneLink.claim, headedBlock)) {
            targetId = chalKeystoneId;
          } else {
            ckBlockedByQuoteGuard = true;
          }
        }
      } else if (linkRawUp && linkRawUp !== 'NONE' && e.link !== null && Number.isInteger(e.link)) {
        const cand = `C${e.link}`;
        if (chalIdSet.has(cand)) targetId = cand;
      } else if (!linkRawUp) {
        // WALL-20101 Point C + WALL-20120 Point 1: unlabeled premise -> DR3 dual-number heading (if differing) ->
        // link named in words -> quoted line vs chain -> non-keystone fallback + audit note.
        const resolved = resolveChallengerUnlabeledPremiseTarget(
          e.premise,
          e.premise_header || '',
          e.ref,
          chalLinks,
          chalIdSet,
          chalKeystoneId,
          dr1,
          true,
          dr3DualNumberMap,
        );
        targetId = resolved.targetId;
        if (resolved.auditNote && !fallbackSeen.has(resolved.auditNote)) {
          fallbackSeen.add(resolved.auditNote);
          fallbackNotes.push(resolved.auditNote);
        }
      }
    } else {
      // Case B (no declared [DR1] chain): fallback to DR3 link blocks + WALL-19081 Points 1-2 CK aim + WALL-20101 C.
      const linkRawUp = String(e.link_raw || '').trim().toUpperCase();
      const aimsAtCk =
        linkRawUp === 'CK' &&
        chalKeystoneLink &&
        (!e.premise_header || premiseQuotesTargetText(e.premise_header, chalKeystoneLink.claim, null));
      if (linkRawUp === 'CK' && !aimsAtCk) {
        ckBlockedByQuoteGuard = true;
      }
      const premCand = `C${e.premise}`;
      if (aimsAtCk) {
        if (ckPromotedId) {
          targetId = ckPromotedId;
        } else if (!ckBoundToSeparateCk && chalIdSet.has(premCand)) {
          // WALL-19081 Point 2: DR3 link answering the CK premise IS the keystone; drop separate duplicate CK.
          const ansLink = chalLinks.find(l => l.id.toUpperCase() === premCand);
          if (ansLink) ansLink.is_keystone = true;
          chalLinks = chalLinks.filter(l => l.id.toUpperCase() !== 'CK');
          chalIdSet.delete('CK');
          ckPromotedId = premCand;
          targetId = premCand;
        } else if (chalIdSet.has('CK')) {
          ckBoundToSeparateCk = true;
          targetId = 'CK';
        }
      } else if (linkRawUp !== 'NONE' && chalIdSet.has(premCand)) {
        targetId = premCand;
      }
    }

    // BUG-TS90-4 (`WALL-21349 #2` / `WALL-21354 #1` / `WALL-21411`): collect every valid declared
    // link aimed at by the press header in first-named order; keep `targetIds[0]` as the sole
    // missed-press target and file separate collisions for `targetIds.slice(1)`. `LINK none:`
    // strictly files on no link for both seats; preserve WALL-19081 Point 1 CK block.
    const isLinkNone = String(e.link_raw || '').trim().toUpperCase() === 'NONE';
    const validSet = isDef ? defIdSet : chalIdSet;
    const sideKeystoneId = isDef ? defKeystoneId : (ckPromotedId || chalKeystoneId);
    const namedIdsRaw =
      !isLinkNone && (isDef || chalDeclaredInDr1)
        ? extractNamedLinksFromPremiseHeader(e.side, e.premise_header || '', validSet, sideKeystoneId)
        : [];
    const namedIds = ckBlockedByQuoteGuard
      ? namedIdsRaw.filter(id => id !== chalKeystoneId && id !== 'CK')
      : namedIdsRaw;
    let targetIds: string[];
    if (isLinkNone) {
      targetIds = [];
    } else if (targetId) {
      targetIds = [targetId, ...namedIds.filter(id => id !== targetId)];
    } else if (isDef && namedIds.length > 0) {
      targetIds = namedIds;
    } else {
      targetIds = [];
    }
    targetId = targetIds[0] ?? null;

    if (!targetId) {
      const note = isDef
        ? `[AUDIT: CHECKLIST_UNNAMED_TARGET -- DR2 premise ${e.premise} has no declared Defender link (link=${e.link ?? 'none'})]`
        : chalDeclaredInDr1
          ? `[AUDIT: CHECKLIST_UNNAMED_TARGET -- CR3 premise ${e.premise} has no declared Challenger link (link=${e.link_raw ?? e.link ?? 'none'})]`
          : `[AUDIT: CHECKLIST_UNNAMED_TARGET -- CR3 premise ${e.premise} has no matching DR3 link C${e.premise}]`;
      if (!skippedSeen.has(note)) {
        skippedSeen.add(note);
        skippedUnlinked.push(note);
      }
    }

    // W4 Pin (a) (`WALL-21349 #2`): emit pressed_verses OUTSIDE any targetIds loop, bound strictly
    // to `targetId` (`targetIds[0]`, the FIRST link named), so one multi-link head yields only ONE
    // answer check per verse even when `CHECKS_PER_PRESS_ENABLED=true`.
    const pKey = `${e.side}|${refCanon}`;
    const wfChecklistOn = judgesWeighFirstOverrideEnabled();
    // A verse pressed again on another link is a press of its own, with its own MEANS. It stands after the others.
    const again = seenPressed.has(pKey);
    const linkKey = `${pKey}|${targetId ?? ''}`;
    if (!again || (perPress && targetId && !seenPressed.has(linkKey))) {
      seenPressed.add(pKey);
      seenPressed.add(linkKey);
      const refClean = e.ref.trim();
      const list = again ? pressedAgain : pressed;
      list.push({
        id: `V${list.length + 1}`,
        side: e.side,
        verse: refClean,
        means: (e.means || e.words || e.ref).trim(),
        target_link: targetId || (isDef ? 'UNLINKED_D' : 'UNLINKED_C'),
        ...(wfChecklistOn
          ? {
              defender_laid_rows: extractLaidRowsAtVerse(rounds, 'DEFENDER', refClean).laid,
              challenger_laid_rows: extractLaidRowsAtVerse(rounds, 'CHALLENGER', refClean).laid,
            }
          : {}),
      });
    }

    if (targetIds.length === 0) continue;

    // 1 collision per targeted (premise, link): primary link into premGroups (`P1..Pm`),
    // secondary multi-link targets (`targetIds.slice(1)`) into extraPremGroups (`P(m+1)..Pk`).
    for (let ti = 0; ti < targetIds.length; ti++) {
      const tid = targetIds[ti];
      const bucket = ti === 0 ? premGroups : extraPremGroups;
      const gKey = `${e.side}|${e.premise}|${tid}`;
      let grp = bucket.get(gKey);
      if (!grp) {
        grp = { side: e.side, premise: e.premise, targetLink: tid, verses: [] };
        bucket.set(gKey, grp);
      }
      if (!grp.verses.some(v => (normVerseRef(v) || v.toLowerCase()) === refCanon)) {
        grp.verses.push(e.ref.trim());
      }
    }
  }

  for (const p of pressedAgain) pressed.push({ ...p, id: `V${pressed.length + 1}` });

  const wfChecklistOnCols = judgesWeighFirstOverrideEnabled();
  const collisions: CanonicalCollision[] = [];
  for (const grp of [...premGroups.values(), ...extraPremGroups.values()]) {
    const colVerseQuery = grp.verses.length > 1 ? grp.verses.join('; ') : grp.verses[0] || '';
    collisions.push({
      id: `P${collisions.length + 1}`,
      target_side: grp.side,
      def_link: grp.side === 'DEFENDER' ? grp.targetLink : null,
      chal_link: grp.side === 'CHALLENGER' ? grp.targetLink : null,
      premise: grp.premise,
      verse: grp.verses[0] || '',
      verses: grp.verses,
      ...(wfChecklistOnCols
        ? {
            defender_laid_rows: extractLaidRowsAtVerse(rounds, 'DEFENDER', colVerseQuery).laid,
            challenger_laid_rows: extractLaidRowsAtVerse(rounds, 'CHALLENGER', colVerseQuery).laid,
          }
        : {}),
    });
  }

  return {
    defender_links: defLinks,
    challenger_links: chalLinks,
    pressed_verses: pressed,
    collisions,
    ...(skippedUnlinked.length > 0 ? { skipped_unlinked: skippedUnlinked } : {}),
    ...(fallbackNotes.length > 0 ? { fallback_target_notes: fallbackNotes } : {}),
  };
}

export interface ParseJudgeLedgerOptions {
  /**
   * Draft 11 V3 / Part Three #21: when true, an unreadable/unrecognized grade NEVER defaults to
   * STANDS, MEETS, or UNDERDETERMINED; it is stored as 'UNREADABLE' (carrying no vote on that item).
   */
  noDefaultGradeOnInvalid?: boolean;
  /**
   * The links as they stand before a return. A link of the reply that gives its `keystone_lines` and no `status` keeps the status it has
   * there: it is read as an entry that names no grade, which is no fault, and the caller joins it to the earlier sheet (Wall 22048 D).
   */
  earlierLinks?: readonly LedgerLinkEntry[];
}

/** Each press of a verse on a link has an answer check of its own, and a returned check stands under the id of its verse. */
export function checksPerPressEnabled(): boolean {
  return /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CHECKS_PER_PRESS_ENABLED ?? '').trim());
}

/** A check that its judge changes returns the presses on its link once, and a veto of a MEETS goes to its judge. */
export function changedCheckReturnsEnabled(): boolean {
  return /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CHANGED_CHECK_RETURNS_ENABLED ?? '').trim());
}

/**
 * A judge that puts in a check of its own moves every later id by one. A check whose verse or side is not that of its
 * id goes to the id of its verse on its own side, where that id has no check; where it has one, the check put in is left
 * out. No check goes to an id of the other side. A check whose verse is that of its id and that differs in the side
 * alone, one that names no verse and one whose verse is outside the list keep their id where no other check has the
 * better claim; but while the setting of its seat is on, a check whose verse is outside the list is left out
 * (`check_verse.ts`). No word and no grade changes.
 */
export function answerChecksUnderTheirIds<T extends Record<string, unknown>>(
  checks: T[],
  listed: CanonicalPressedVerse[] | undefined,
): T[] {
  if (!checksPerPressEnabled() || !listed?.length) return checks;
  const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
  const ref = (v: unknown): string => normVerseRef(String(v ?? '')) || '';
  const byId = new Map(listed.map(p => [up(p.id), p]));
  const atItsVerse = (c: T): boolean => {
    const own = byId.get(up(c.id));
    return !!own && ref(own.verse) === ref(c.verse);
  };
  const sideOf = (c: T): string => (/^(CHAL|DEF)/.exec(up(c.side))?.[1] ?? '');
  const onItsSide = (c: T, p: CanonicalPressedVerse | undefined): boolean => !sideOf(c) || !!p?.side.startsWith(sideOf(c));
  // A range that holds the verse of its id, or the other way round, names no other verse.
  const outside = (c: T): boolean => {
    const own = byId.get(up(c.id));
    return !!own && checkVerseOnFor(own.side) && !extractVerseRefs(c.verse).some(r => extractVerseRefs(own.verse).includes(r));
  };
  const strays = checks.filter(c => {
    const verse = ref(c.verse);
    return verse && !(atItsVerse(c) && onItsSide(c, byId.get(up(c.id)))) && (listed.some(p => ref(p.verse) === verse) || outside(c));
  });
  if (strays.length === 0) return checks;
  const taken = new Set(checks.filter(c => !strays.includes(c) && ref(c.verse) && atItsVerse(c)).map(c => up(c.id)));
  const idOf = new Map<T, string>();
  for (const c of strays) {
    const free = listed.filter(p => ref(p.verse) === ref(c.verse) && onItsSide(c, p) && !taken.has(up(p.id)));
    // A check that names no side goes to an id only where the free ids are all of one side.
    const to = free.every(p => p.side === free[0].side) ? free[0] : undefined;
    if (!to) continue;
    taken.add(up(to.id));
    idOf.set(c, to.id);
  }
  const claimed = new Set([...idOf.values()].map(up));
  const kept = (c: T): boolean => !strays.includes(c) && !(claimed.has(up(c.id)) && !(ref(c.verse) && atItsVerse(c)));
  for (const c of strays) {
    if (idOf.has(c) || !atItsVerse(c) || taken.has(up(c.id))) continue;
    taken.add(up(c.id));
    idOf.set(c, String(c.id));
  }
  console.log(
    `[debate-engine-ts] answer checks under another id: ${strays.map(c => `${String(c.id)} ${String(c.verse)} -> ${idOf.get(c) ?? 'left out'}`).join('; ')}`,
  );
  return checks.flatMap(c => (kept(c) ? [c] : idOf.has(c) ? [{ ...c, id: idOf.get(c) }] : []));
}

/**
 * Strips `<think>...</think>` blocks and markdown fences cleanly, then parses flat JSON
 * into a normalized `VerdictLedger` (returns `null` if unparseable or missing required arrays).
 */
export function parseJudgeLedgerJson(
  raw: string | null | undefined,
  checklist?: CanonicalChecklist | null,
  opts?: ParseJudgeLedgerOptions,
): VerdictLedger | null {
  if (!raw || typeof raw !== 'string') return null;
  const noDefault = opts?.noDefaultGradeOnInvalid === true;
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;

  let obj: Record<string, unknown>;
  try {
    const parsed = parseGivenOnce(cleaned.slice(firstBrace, lastBrace + 1), noDefault);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    obj = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (!Array.isArray(obj.links) || !Array.isArray(obj.answer_checks) || !Array.isArray(obj.collisions)) {
    return null;
  }

  const parseDefects: LedgerDefect[] = [];
  const stripTrailingParen = (v: unknown): string =>
    String(v ?? '')
      .trim()
      .replace(/\s*\([^)]*\)\s*$/, '')
      .trim()
      .toUpperCase();

  const normSide = (v: unknown): LedgerSide =>
    String(v || '').trim().toUpperCase().startsWith('CHAL') ? 'CHALLENGER' : 'DEFENDER';
  const gradeTwice = (it: unknown): string[] => givenTwice(it).filter(k => k === 'status' || k === 'grade');
  const normStatus = (v: unknown, itemId: string, twice: string[]): LinkStatus => {
    const u = stripTrailingParen(v);
    if (u === 'STANDS') return 'STANDS';
    if (u === 'NARROWED_SPARED' || u === 'NARROWED') return 'NARROWED_SPARED';
    if (u === 'CONCEDED' || u === 'WITHDRAWN') return 'CONCEDED';
    if (u === 'UNFOOTED_L4' || u === 'UNEXHIBITED') return 'UNFOOTED_L4';
    parseDefects.push({
      item_id: itemId,
      code: 'INVALID_ENUM',
      reason: twice.length > 0 ? givenTwiceLine(itemId, twice[0]) : `Unrecognized link status "${String(v ?? '')}" on ${itemId} (allowed: STANDS, NARROWED_SPARED, CONCEDED, UNFOOTED_L4)`,
    });
    return noDefault ? 'UNREADABLE' : 'STANDS';
  };
  const normAnsGrade = (v: unknown, itemId: string, twice: string[]): AnswerGrade => {
    const u = stripTrailingParen(v);
    if (u === 'MEETS') return 'MEETS';
    if (u === 'MISSES' || u === 'FAILS') return 'MISSES';
    if (u === 'UNANSWERED') return 'UNANSWERED';
    parseDefects.push({
      item_id: itemId,
      code: 'INVALID_ENUM',
      reason: twice.length > 0 ? givenTwiceLine(itemId, twice[0]) : `Unrecognized answer grade "${String(v ?? '')}" on ${itemId} (allowed: MEETS, MISSES, UNANSWERED)`,
    });
    return noDefault ? 'UNREADABLE' : 'MEETS';
  };
  const normColGrade = (v: unknown, itemId: string, twice: string[]): CollisionGrade => {
    const u = stripTrailingParen(v).replace(/\s+/g, '_');
    if (u === 'STANDS') return 'STANDS';
    if (u === 'DEFENDER_LINK_BROKEN') return 'DEFENDER_LINK_BROKEN';
    if (u === 'CHALLENGER_LINK_BROKEN') return 'CHALLENGER_LINK_BROKEN';
    if (u === 'UNDERDETERMINED') return 'UNDERDETERMINED';
    parseDefects.push({
      item_id: itemId,
      code: 'INVALID_ENUM',
      reason: twice.length > 0 ? givenTwiceLine(itemId, twice[0]) : `Unrecognized collision grade "${String(v ?? '')}" on ${itemId} (allowed: STANDS, DEFENDER_LINK_BROKEN, CHALLENGER_LINK_BROKEN, UNDERDETERMINED)`,
    });
    return noDefault ? 'UNREADABLE' : 'UNDERDETERMINED';
  };
  const readLayerVal = (r: Record<string, unknown>, num: '1' | '2' | '3' | '4'): string | undefined => {
    for (const k of [`l${num}`, `L${num}`, `[L${num}]`, `[l${num}]`]) {
      const val = r[k];
      if (typeof val === 'string' && val.trim()) return val.trim();
      if (Array.isArray(val)) {
        const joined = val
          .map(x => (typeof x === 'string' ? x.trim() : ''))
          .filter(Boolean)
          .join('; ');
        if (joined) return joined;
      }
    }
    return undefined;
  };
  const normLayers = (v: unknown, siblingLinks?: unknown): FourLayers | undefined => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
    const r = v as Record<string, unknown>;
    const l1 = readLayerVal(r, '1');
    const l2 = readLayerVal(r, '2');
    const l3 = readLayerVal(r, '3');
    const l4 = readLayerVal(r, '4');
    const links = parseLayerLinksField(r.links ?? r.LINKS ?? siblingLinks);
    const twice = givenTwice(r);
    if (!l1 && !l2 && !l3 && !l4 && !links && twice.length === 0) return undefined;
    return {
      ...(twice.length > 0 ? { given_twice: twice } : {}),
      ...(l1 !== undefined ? { l1 } : {}),
      ...(l2 !== undefined ? { l2 } : {}),
      ...(l3 !== undefined ? { l3 } : {}),
      ...(links !== undefined ? { links } : {}),
      ...(l4 !== undefined ? { l4 } : {}),
    };
  };

  /** `grade`: the grade the entry ends on, by which its ground or its rows are read. `side`: whose link an answer check stands on, by the checklist; no other entry has one, for none holds the ground of a "MISSES". */
  const layersField = (it: Record<string, unknown>, given: FourLayers | undefined, grade?: string, side?: LedgerSide): { layers?: FourLayers } => {
    const layers = withStatementOf(given, it, { side, grade });
    return it.layers || layers ? { layers } : {};
  };

  // Step 2 (WALL-16719 / WALL-16732): parse `"statement"` independently without altering
  // links/answer_checks/collisions or injecting any grade-ledger parse defect.
  const statement = parseStatementArray(obj.statement);

  const defKeystoneIds = new Set<string>(
    (checklist?.defender_links || [])
      .filter(l => l.is_keystone)
      .map(l => String(l.id || '').trim().toUpperCase()),
  );
  const chalKeystoneIds = new Set<string>(
    (checklist?.challenger_links || [])
      .filter(l => l.is_keystone)
      .map(l => String(l.id || '').trim().toUpperCase()),
  );

  // What an item is about stands in the shared checklist: a reply that leaves it out does not change it (Wall 19399, SW-3).
  const listedAs = <T extends { id: string }>(list: T[] | undefined, id: unknown): T | undefined =>
    (list || []).find(x => String(x.id || '').trim().toUpperCase() === String(id ?? '').trim().toUpperCase());
  const allListed = [...(checklist?.defender_links || []), ...(checklist?.challenger_links || [])];
  /** A blank, "null" or "-" names nothing (Wall 19418 B 3, B 4). */
  const named = (v: unknown): string => String(v ?? '').trim().replace(/^(?:null|undefined|none|n\/a|[-\u2013\u2014]+)$/i, '');

  const links: LedgerLinkEntry[] = obj.links
    .filter(x => x && typeof x === 'object')
    .map((rawItem, idx) => {
      const it = rawItem as Record<string, unknown>;
      const given = linkIdNow(it, String(it.id || '').trim());
      const side = listedAs(allListed, given)?.side ?? normSide(it.side);
      const id = (given || `${side === 'DEFENDER' ? 'D' : 'C'}${idx + 1}`).toUpperCase();
      const isKs =
        side === 'DEFENDER'
          ? defKeystoneIds.size > 0
            ? defKeystoneIds.has(id)
            : it.is_keystone === true
          : id === 'CK' || (chalKeystoneIds.size > 0 ? chalKeystoneIds.has(id) : it.is_keystone === true);
      const sameAsFields = parseSameAsFields(it);
      const linesAlone =
        isKs && keystoneStatementEnabled() && Array.isArray(it.keystone_lines) && it.keystone_lines.length > 0 && String(it.status ?? '').trim() === '' && gradeTwice(it).length === 0 &&
        (opts?.earlierLinks || []).some(l => l.id.trim().toUpperCase() === id && l.status !== 'UNREADABLE');
      return {
        id,
        side,
        status: linesAlone ? 'UNREADABLE' : normStatus(it.status, id, gradeTwice(it)),
        ...(isKs ? { is_keystone: true } : {}),
        ...(isKs && keystoneStatementEnabled() && Array.isArray(it.keystone_lines)
          ? { keystone_lines: parseKeystoneEntries(it.keystone_lines) }
          : {}),
        ...sameAsFields,
        ...(typeof it.reason === 'string' ? { reason: it.reason.trim() } : {}),
        ...layersField(it, normLayers(it.layers, it.links)),
      };
    });

  const answer_checks: LedgerAnswerCheck[] = answerChecksUnderTheirIds(
    obj.answer_checks.filter(x => x && typeof x === 'object') as Array<Record<string, unknown>>,
    checklist?.pressed_verses,
  )
    .map((rawItem, idx) => {
      const it = rawItem as Record<string, unknown>;
      const id = String(it.id || `V${idx + 1}`).trim();
      const grade = normAnsGrade(it.grade, id, gradeTwice(it));
      const rowsAnswered = grade === 'MISSES' ? parseRowsAnsweredField(it.rows_answered) : undefined;
      const missedHalf =
        grade === 'MISSES' && typeof it.missed_half === 'string' && it.missed_half.trim()
          ? it.missed_half.trim()
          : undefined;
      const listed = listedAs(checklist?.pressed_verses, id);
      return {
        id,
        side: listed?.side ?? normSide(it.side),
        verse: named(it.verse) || String(listed?.verse || '').trim(),
        grade,
        ...(typeof it.quoted_answer === 'string' ? { quoted_answer: it.quoted_answer.trim() } : {}),
        ...(rowsAnswered ? { rows_answered: rowsAnswered } : {}),
        ...(missedHalf ? { missed_half: missedHalf } : {}),
        ...layersField(it, normLayers(it.layers, it.links), grade, listed?.side ?? normSide(it.side)),
      };
    });

  const collisions: LedgerCollisionEntry[] = obj.collisions
    .filter(x => x && typeof x === 'object')
    .map((rawItem, idx) => {
      const it = rawItem as Record<string, unknown>;
      const id = String(it.id || `P${idx + 1}`).trim();
      const defLinkRaw = named(it.def_link).toUpperCase();
      const chalLinkRaw = named(it.chal_link).toUpperCase();
      const listed = listedAs(checklist?.collisions, id);
      const targetSideRaw = listed?.target_side ?? (named(it.target_side) ? normSide(it.target_side) : undefined);
      const grade = normColGrade(it.grade, id, gradeTwice(it));
      const meanings = parseMeaningsField(it.meanings);
      const bothAgree = typeof it.both_agree === 'string' && it.both_agree.trim() ? it.both_agree.trim() : undefined;
      const rowsAnswered = parseRowsAnsweredField(it.rows_answered);
      const weighed = parseWeighed(it.weighed);
      return {
        id,
        ...(targetSideRaw ? { target_side: targetSideRaw } : {}),
        def_link: defLinkRaw || (listed?.target_side === 'DEFENDER' && listed.def_link) || null,
        chal_link: chalLinkRaw || (listed?.target_side === 'CHALLENGER' && listed.chal_link) || null,
        verse: named(it.verse) || String(listed?.verse || '').trim() || named(it.pressed_verse),
        grade,
        ...(typeof it.pressed_verse === 'string' ? { pressed_verse: it.pressed_verse.trim() } : {}),
        ...(typeof it.quoted_answer === 'string' ? { quoted_answer: it.quoted_answer.trim() } : {}),
        ...(typeof it.why_not_fit === 'string' ? { why_not_fit: it.why_not_fit.trim() } : {}),
        ...(weighed ? { weighed } : {}),
        ...(meanings ? { meanings } : {}),
        ...(bothAgree ? { both_agree: bothAgree } : {}),
        ...(rowsAnswered ? { rows_answered: rowsAnswered } : {}),
        ...(typeof it.reason === 'string' && it.reason.trim() ? { reason: it.reason.trim() } : {}),
        ...layersField(it, normLayers(it.layers, it.links), grade),
      };
    });

  const concedeAnswers = parseConcedeAnswersArray(obj.concede_answers, parseDefects);
  const dashboardAck = parseAcknowledgmentArray(obj.dashboard_acknowledgment);
  const statementAnswers = parseStatementAnswersArray(obj.statement_answers);
  const resultStatement = resultStatementOf(obj);

  return {
    ...(dashboardAck !== undefined ? { dashboard_acknowledgment: dashboardAck } : {}),
    ...(statement !== undefined ? { statement } : {}),
    ...(statementAnswers !== undefined ? { statement_answers: statementAnswers } : {}),
    ...(concedeAnswers !== undefined ? { concede_answers: concedeAnswers } : {}),
    links,
    answer_checks,
    collisions,
    ...(resultStatement ? { result_statement: resultStatement } : {}),
    ...(parseDefects.length > 0 ? { parse_defects: parseDefects } : {}),
  };
}

const STATEMENT_REQUIRED_SLOTS: ReadonlyArray<readonly [LedgerSide, StatementPoint]> = [
  ['DEFENDER', 'STRONGEST'],
  ['DEFENDER', 'WEAKEST'],
  ['CHALLENGER', 'STRONGEST'],
  ['CHALLENGER', 'WEAKEST'],
];

const STATEMENT_SIDE_ROUNDS: Record<LedgerSide, ReadonlySet<string>> = {
  DEFENDER: new Set(['CR1', 'CR2', 'CR3', 'CR4']),
  CHALLENGER: new Set(['DR1', 'DR2', 'DR3', 'DR4']),
};

function readStatementLayerField(r: Record<string, unknown>, num: '1' | '2' | '3' | '4'): string | undefined {
  for (const k of [`l${num}`, `L${num}`, `[L${num}]`, `[l${num}]`]) {
    const val = r[k];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (Array.isArray(val)) {
      const joined = val
        .map(x => (typeof x === 'string' ? x.trim() : ''))
        .filter(Boolean)
        .join('; ');
      if (joined) return joined;
    }
  }
  return undefined;
}

function parseLayerLinksField(raw: unknown): string | Record<string, string> | undefined {
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t ? t : undefined;
  }
  if (Array.isArray(raw)) {
    const joined = raw
      .map(x => (typeof x === 'string' ? x.trim() : ''))
      .filter(Boolean)
      .join('\n');
    return joined ? joined : undefined;
  }
  if (raw && typeof raw === 'object') {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v !== 'string') continue;
      const t = v.trim();
      if (!t) continue;
      const nk = k
        .trim()
        .replace(/^\[|\]$/g, '')
        .trim()
        .toLowerCase()
        .replace(/^layer[\s_-]*([123])$/, 'l$1');
      if (nk === 'l1' || nk === 'l2' || nk === 'l3') {
        out[nk] = t;
      } else {
        out[k.trim()] = t;
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return undefined;
}

export function parseLayersRecord(raw: unknown): FourLayers | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const l1 = readStatementLayerField(r, '1');
  const l2 = readStatementLayerField(r, '2');
  const l3 = readStatementLayerField(r, '3');
  const l4 = readStatementLayerField(r, '4');
  const links = parseLayerLinksField(r.links ?? r.LINKS);
  const twice = givenTwice(r);
  return l1 || l2 || l3 || l4 || links || twice.length > 0
    ? {
        ...(twice.length > 0 ? { given_twice: twice } : {}),
        ...(l1 ? { l1 } : {}),
        ...(l2 ? { l2 } : {}),
        ...(l3 ? { l3 } : {}),
        ...(links !== undefined ? { links } : {}),
        ...(l4 ? { l4 } : {}),
      }
    : undefined;
}

function normWeakestFault(raw: unknown): StatementWeakestFault | undefined {
  const u = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (u === 'CIRCULAR' || u === 'UNFOOTED' || u === 'CHANGED' || u === 'OWN WORDS' || u === 'NONE') {
    return u;
  }
  if (u === 'OWN_WORDS') return 'OWN WORDS';
  return undefined;
}

/**
 * Normalizes a raw `statement` JSON array into `JudgeStatementEntry[]` without ever touching
 * grade-ledger fields or throwing on partial entries. Returns `undefined` when absent.
 */
export function parseStatementArray(rawArr: unknown): JudgeStatementEntry[] | undefined {
  if (!Array.isArray(rawArr)) return undefined;
  const out: JudgeStatementEntry[] = [];
  for (const rawItem of rawArr) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const it = rawItem as Record<string, unknown>;
    const sideRaw = String(it.side ?? '').trim().toUpperCase();
    const side: LedgerSide | null = sideRaw.startsWith('DEF')
      ? 'DEFENDER'
      : sideRaw.startsWith('CHAL')
        ? 'CHALLENGER'
        : null;
    const pointRaw = String(it.point ?? '').trim().toUpperCase();
    const point: StatementPoint | null = pointRaw.startsWith('STRONG')
      ? 'STRONGEST'
      : pointRaw.startsWith('WEAK')
        ? 'WEAKEST'
        : null;
    if (!side || !point) continue;
    const round = String(it.round ?? '')
      .trim()
      .replace(/^\[|\]$/g, '')
      .trim()
      .toUpperCase();
    const line = String(it.line ?? '').trim();
    const layers = parseLayersRecord(it.layers) || {};
    const id = typeof it.id === 'string' && it.id.trim() ? it.id.trim().toUpperCase() : undefined;
    const against =
      typeof it.against === 'string' && it.against.trim() ? it.against.trim().toUpperCase() : undefined;
    const fault = normWeakestFault(it.fault);
    const circular_ground =
      fault === 'CIRCULAR' && circularGroundQuoted() && typeof it.circular_ground === 'string' ? it.circular_ground.trim() : '';
    const unfooted_ground = fault === 'UNFOOTED' && unfootedGroundOn(side) && typeof it.unfooted_ground === 'string' ? it.unfooted_ground.trim() : '';
    const passed_over =
      typeof it.passed_over === 'string' && it.passed_over.trim() ? it.passed_over.trim() : undefined;
    let same_test: StatementSameTest | undefined;
    if (it.same_test && typeof it.same_test === 'object' && !Array.isArray(it.same_test)) {
      const st = it.same_test as Record<string, unknown>;
      const stLine = String(st.line ?? '').trim();
      const stWeak = String(st.weakens ?? '').trim().toUpperCase();
      const stWhy = String(st.why ?? '').trim();
      if (stLine || stWhy || stWeak === 'YES' || stWeak === 'NO') {
        same_test = {
          line: stLine,
          weakens: stWeak === 'YES' ? 'YES' : stWeak === 'NO' ? 'NO' : '',
          why: stWhy,
        };
      }
    }
    out.push({
      side,
      point,
      round,
      line,
      layers,
      ...(id ? { id } : {}),
      ...(against ? { against } : {}),
      ...(fault ? { fault } : {}),
      ...(circular_ground ? { circular_ground } : {}),
      ...(unfooted_ground ? { unfooted_ground } : {}),
      ...(passed_over ? { passed_over } : {}),
      ...(same_test ? { same_test } : {}),
    });
  }
  return out;
}

export function parseAcknowledgmentArray(rawArr: unknown): JudgeAcknowledgmentItem[] | undefined {
  if (!Array.isArray(rawArr)) return undefined;
  const out: JudgeAcknowledgmentItem[] = [];
  for (const rawItem of rawArr) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const it = rawItem as Record<string, unknown>;
    const num = Number(it.num);
    if (!Number.isInteger(num) || num <= 0) continue;
    const agRaw = String(it.against ?? '').trim().toUpperCase();
    if (agRaw !== 'YES' && agRaw !== 'NO') continue;
    const line = typeof it.line === 'string' && it.line.trim() ? it.line.trim() : undefined;
    const ground = typeof it.ground === 'string' && it.ground.trim() ? it.ground.trim() : undefined;
    const reason = typeof it.reason === 'string' && it.reason.trim() ? it.reason.trim() : undefined;
    const layers = parseLayersRecord(it.layers);
    out.push({
      num,
      against: agRaw,
      ...(line ? { line } : {}),
      ...(ground ? { ground } : {}),
      ...(layers ? { layers } : {}),
      ...(reason ? { reason } : {}),
    });
  }
  return out;
}

function parseOverrideShown(raw: unknown): OverrideShownEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  return raw
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object' && !Array.isArray(s))
    .map(s => ({ row: text(s.row), words: text(s.words), link: text(s.link) }));
}

/** The items of an OVERRIDE, one for each line. What came of an item is written by code, so it is not read here. */
function parseOverrideCounts(raw: unknown): OverrideLineItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: OverrideLineItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const it = r as Record<string, unknown>;
    const facts = [it.fact].flat().map(f => String(f ?? '').trim()).filter(Boolean);
    const shown = parseOverrideShown(it.shown);
    const layers = parseLayersRecord(it.layers);
    out.push({
      num: Number.parseInt(String(it.num ?? '').replace(/[^\d]+/g, ''), 10) || 0,
      line: String(it.line ?? '').trim(),
      ...(facts.length > 0 ? { fact: facts.length === 1 ? facts[0] : facts } : {}),
      ...(typeof it.ground === 'string' && it.ground.trim() ? { ground: it.ground.trim() } : {}),
      ...(shown ? { shown } : {}),
      ...(layers ? { layers } : {}),
    });
  }
  return out;
}

export function parseConcedeAnswersArray(
  rawArr: unknown,
  parseDefects?: LedgerDefect[],
): JudgeConcedeAnswer[] | undefined {
  if (!Array.isArray(rawArr)) return undefined;
  const out: JudgeConcedeAnswer[] = [];
  for (const rawItem of rawArr) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const it = rawItem as Record<string, unknown>;
    const id = linkIdNow(it, String(it.id || it.link_id || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase());
    const ansRaw = String(it.answer || '').trim().toUpperCase();
    if (ansRaw !== 'AGREE' && ansRaw !== 'OVERRIDE') {
      if (parseDefects) {
        parseDefects.push({
          item_id: id || 'CONCEDE_ANSWER',
          code: 'INVALID_ENUM',
          reason: `Unrecognized AGREE or OVERRIDE answer "${ansRaw || '(blank)'}" on ${id || '(blank)'} (allowed: AGREE, OVERRIDE).`,
        });
      }
      continue;
    }
    if (!id) continue;
    const linesArr = Array.isArray(it.lines)
      ? it.lines.map(l => String(l ?? '').trim()).filter(Boolean)
      : undefined;
    let factVal: string | string[] | undefined;
    if (typeof it.fact === 'string' && it.fact.trim()) {
      factVal = it.fact.trim();
    } else if (Array.isArray(it.fact)) {
      const fArr = it.fact.map(x => String(x ?? '').trim()).filter(Boolean);
      if (fArr.length > 0) factVal = fArr;
    }
    let groundVal: string | undefined;
    if (typeof it.ground === 'string' && it.ground.trim()) {
      const gRaw = it.ground.trim();
      const gUp = gRaw.toUpperCase();
      groundVal = gUp === 'ROW' || gUp === 'ROWS' || gUp === 'LINE' ? gUp : gRaw;
    }
    const shownVal = parseOverrideShown(it.shown);
    const countsVal = parseOverrideCounts(it.counts);
    const ly = withStatementOf(parseLayersRecord(it.layers), it);
    out.push({
      id,
      answer: ansRaw,
      ...(factVal !== undefined ? { fact: factVal } : {}),
      ...(groundVal !== undefined ? { ground: groundVal } : {}),
      ...(shownVal !== undefined ? { shown: shownVal } : {}),
      ...(countsVal !== undefined ? { counts: countsVal } : {}),
      ...(linesArr && linesArr.length > 0 ? { lines: linesArr } : {}),
      ...(ly ? { layers: ly } : {}),
    });
  }
  return out;
}

export function parseStatementAnswersArray(rawArr: unknown): JudgeStatementAnswer[] | undefined {
  if (!Array.isArray(rawArr)) return undefined;
  const out: JudgeStatementAnswer[] = [];
  for (const rawItem of rawArr) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const it = rawItem as Record<string, unknown>;
    const sideRaw = String(it.side ?? '').trim().toUpperCase();
    const side: LedgerSide | null = sideRaw.startsWith('DEF')
      ? 'DEFENDER'
      : sideRaw.startsWith('CHAL')
        ? 'CHALLENGER'
        : null;
    const pointRaw = String(it.point ?? '').trim().toUpperCase();
    const point: StatementPoint | null = pointRaw.startsWith('STRONG')
      ? 'STRONGEST'
      : pointRaw.startsWith('WEAK')
        ? 'WEAKEST'
        : null;
    if (!side || !point) continue;
    const id = String(it.id ?? '').trim().toUpperCase();
    const grade = String(it.grade ?? '').trim().toUpperCase();
    const layers = withStatementOf(parseLayersRecord(it.layers), it) || {};
    const taken_back_quote =
      typeof it.taken_back_quote === 'string' && it.taken_back_quote.trim()
        ? it.taken_back_quote.trim()
        : undefined;
    out.push({
      side,
      point,
      id,
      grade,
      layers,
      ...(taken_back_quote ? { taken_back_quote } : {}),
    });
  }
  return out;
}

function parseLooseJsonObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;
  try {
    const parsed = parseGivenOnce(cleaned.slice(firstBrace, lastBrace + 1), true);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Draft 11 Slice (b) Call 1 parser: `{"dashboard_acknowledgment":[...],"statement":[...]}`.
 */
export function parseCall1AckAndStatementJson(
  raw: string | null | undefined,
): { dashboard_acknowledgment: JudgeAcknowledgmentItem[]; statement: JudgeStatementEntry[] } | null {
  const obj = parseLooseJsonObject(raw);
  if (!obj) return null;
  if (!Array.isArray(obj.dashboard_acknowledgment) && !Array.isArray(obj.statement)) return null;
  return {
    dashboard_acknowledgment: parseAcknowledgmentArray(obj.dashboard_acknowledgment) || [],
    statement: parseStatementArray(obj.statement) || [],
  };
}

/** The side whose link a press stands on, by the checklist. */
const sideOfPress = (checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined, id: string): LedgerSide | undefined =>
  checklist?.pressed_verses?.find(p => p.id.trim().toUpperCase() === id)?.side;

/**
 * Draft 11 Slice (b) V5 parser: `{"oversight_answers":[...]}`.
 */
export function parseJudgeOversightAnswersJson(
  raw: string | null | undefined,
  checklist?: Pick<CanonicalChecklist, 'pressed_verses'> | null,
): JudgeOversightAnswer[] | null {
  const obj = parseLooseJsonObject(raw);
  if (!obj || !Array.isArray(obj.oversight_answers)) return null;
  const out: JudgeOversightAnswer[] = [];
  for (const rawItem of obj.oversight_answers) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const it = rawItem as Record<string, unknown>;
    const item_id = String(it.item_id ?? '').trim().toUpperCase();
    const ansRaw = String(it.answer ?? '').trim().toUpperCase();
    if (!item_id || (ansRaw !== 'CORRECTED' && ansRaw !== 'KEPT')) continue;
    const endsOn = ansRaw === 'KEPT' ? null : String(it.grade ?? ''); // a grade that is kept is the one on the sheet
    out.push({
      item_id,
      answer: ansRaw,
      grade: typeof it.grade === 'string' && it.grade.trim() ? it.grade.trim().toUpperCase() : null,
      pressed_verse:
        typeof it.pressed_verse === 'string' && it.pressed_verse.trim() ? it.pressed_verse.trim() : null,
      quoted_answer:
        typeof it.quoted_answer === 'string' && it.quoted_answer.trim() ? it.quoted_answer.trim() : null,
      why_not_fit:
        typeof it.why_not_fit === 'string' && it.why_not_fit.trim() ? it.why_not_fit.trim() : null,
      meanings: parseMeaningsField(it.meanings) || null,
      both_agree:
        typeof it.both_agree === 'string' && it.both_agree.trim() ? it.both_agree.trim() : null,
      rows_answered: parseRowsAnsweredField(it.rows_answered) || null,
      missed_half:
        typeof it.missed_half === 'string' && it.missed_half.trim() ? it.missed_half.trim() : null,
      ...parseSameAsFields(it),
      words: String(it.words ?? '').trim(),
      layers: withBreakRows(withMissGround(parseLayersRecord(it.layers), it, { side: sideOfPress(checklist, item_id), grade: endsOn }), it, endsOn) || null,
    });
  }
  return out;
}

const groundOf = (l: FourLayers | undefined): FourLayers => ({ ...(l?.miss_ground ? { miss_ground: l.miss_ground } : {}), ...(l?.rows_answered ? { rows_answered: l.rows_answered } : {}) });

/** A grade that its judge keeps takes the ground, or the rows of a break, that come with that reply, and nothing else of it: the layers on the sheet stand. Nothing where the reply brings none. */
const keepsGradeWithGround = (x: { grade: string; layers?: FourLayers }, given: { layers?: FourLayers | null; rows_answered?: unknown }): FourLayers | undefined => {
  if (x.grade !== 'MISSES' && !breakRowsOn(x.grade)) return undefined;
  const brought = groundOf(withBreakRows(given.layers ?? undefined, { rows_answered: given.rows_answered }, x.grade));
  const joined = groundOf(groundKept<FourLayers>(groundOf(x.layers), brought, given));
  return Object.keys(joined).length > 0 && JSON.stringify(joined) !== JSON.stringify(groundOf(x.layers)) ? { ...x.layers, ...joined } : undefined;
};

/** What a return for missing layers gives takes its place; the rest stands as first given. */
const mergeEntryLayers = (existing: FourLayers | undefined, incoming: FourLayers): FourLayers => ({
  ...(existing || {}),
  ...(existing?.given_twice || incoming.given_twice ? { given_twice: incoming.given_twice } : {}),
  ...(incoming.l1 !== undefined ? { l1: incoming.l1 } : {}),
  ...(incoming.l2 !== undefined ? { l2: incoming.l2 } : {}),
  ...(incoming.l3 !== undefined ? { l3: incoming.l3 } : {}),
  ...(incoming.links !== undefined ? { links: incoming.links } : {}),
  ...(incoming.l4 !== undefined ? { l4: incoming.l4 } : {}),
  ...(incoming.statement !== undefined ? { statement: incoming.statement } : {}),
  ...(incoming.miss_ground !== undefined || incoming.rows_answered !== undefined ? groundOf(groundKept(existing, incoming)) : {}),
});

/**
 * The answers given on a return for what was missing. What a return leaves out stands as the judge gave it first, where
 * the answer and the grade are the same; another answer or grade is taken only as it comes (Wall 19311 D).
 */
export function oversightAnswersOfReturn(raw: string | null | undefined, first: JudgeOversightAnswer[], checklist?: Pick<CanonicalChecklist, 'pressed_verses'> | null): JudgeOversightAnswer[] {
  const list = parseLooseJsonObject(raw)?.oversight_answers;
  if (!Array.isArray(list)) return [];
  /** Whether the check of the seat pressed there is on: only its own answers are joined over another grade. */
  const holdsGround = (a: JudgeOversightAnswer, was: JudgeOversightAnswer): boolean => {
    if (missGroundReadFor(sideOfPress(checklist, a.item_id))) return true;
    const side = collisionSideForCheck({ id: a.item_id }, checklist as CanonicalChecklist | null);
    return side ? /^P\d+$/.test(a.item_id) && breakRowsOn(`${side}_LINK_BROKEN`) : [a.grade, was.grade].some(breakRowsOn);
  };
  const firstOf = (id: unknown) => first.find(a => a.item_id === String(id ?? '').trim().toUpperCase());
  // An answer that the return leaves out is the first one; so is the grade, where the answer is the same.
  const withFirst = (x: Record<string, unknown>, was?: JudgeOversightAnswer): Record<string, unknown> => {
    const answer = String(x.answer ?? '').trim() || was?.answer;
    return { ...x, answer, ...(was?.grade && !String(x.grade ?? '').trim() && String(answer).toUpperCase() === was.answer ? { grade: was.grade } : {}) };
  };
  const items = list.map(x =>
    x && typeof x === 'object' && !Array.isArray(x) ? withFirst(x as Record<string, unknown>, firstOf(x.item_id)) : x,
  );
  return (parseJudgeOversightAnswersJson(JSON.stringify({ oversight_answers: items }), checklist) || []).map(a => {
    const was = firstOf(a.item_id);
    if (!was || a.answer !== was.answer) return a;
    // A grade that is kept is the one on the sheet, whatever grade is named beside it: both replies stand together, also where the second names another.
    const rows = a.answer === 'KEPT' && was.rows_answered ? { rows_answered: [...new Map([...was.rows_answered, ...(a.rows_answered || [])].map(e => [JSON.stringify(e), e])).values()] } : {};
    if (a.grade && was.grade && a.grade !== was.grade && !(a.answer === 'KEPT' && holdsGround(a, was))) return { ...a, ...rows };
    const given = Object.fromEntries(Object.entries({ ...a, ...rows }).filter(([, v]) => v !== null && v !== ''));
    return { ...was, ...given, layers: groundKept(was.layers, a.layers ? mergeEntryLayers(was.layers ?? undefined, a.layers) : was.layers ?? undefined, a) ?? null };
  });
}

/**
 * Draft 11 Slice (b) V2 parser: `{"violation_answers":[...], ...optional A4 correction lists}`.
 */
export function parseJudgeViolationAnswersJson(
  raw: string | null | undefined,
  checklist?: CanonicalChecklist | null,
  noDefaultGradeOnInvalid = true,
): {
  violation_answers: JudgeViolationAnswer[];
  dashboard_acknowledgment?: JudgeAcknowledgmentItem[];
  statement?: JudgeStatementEntry[];
  concede_answers?: JudgeConcedeAnswer[];
  statement_answers?: JudgeStatementAnswer[];
  links?: LedgerLinkEntry[];
  answer_checks?: LedgerAnswerCheckEntry[];
  collisions?: LedgerCollisionEntry[];
} | null {
  const obj = parseLooseJsonObject(raw);
  if (!obj) return null;
  const rawVa = Array.isArray(obj.violation_answers) ? obj.violation_answers : [];
  const violation_answers: JudgeViolationAnswer[] = [];
  for (const item of rawVa) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const it = item as Record<string, unknown>;
    const num = Number(it.num);
    const ansRaw = String(it.answer ?? '').trim().toUpperCase().replace(/\s+/g, ' ');
    if (!Number.isInteger(num) || num <= 0) continue;
    if (ansRaw !== 'CORRECTED' && ansRaw !== 'TAKEN BACK' && ansRaw !== 'ANSWERED') continue;
    violation_answers.push({
      num,
      answer: ansRaw,
      words: String(it.words ?? '').trim(),
      layers: parseLayersRecord(it.layers) || null,
    });
  }
  let links: LedgerLinkEntry[] | undefined;
  let answer_checks: LedgerAnswerCheckEntry[] | undefined;
  let collisions: LedgerCollisionEntry[] | undefined;
  if (Array.isArray(obj.links) || Array.isArray(obj.answer_checks) || Array.isArray(obj.collisions)) {
    const fakeFull = JSON.stringify({
      links: Array.isArray(obj.links) ? obj.links : [],
      answer_checks: Array.isArray(obj.answer_checks) ? obj.answer_checks : [],
      collisions: Array.isArray(obj.collisions) ? obj.collisions : [],
    });
    const parsed = parseJudgeLedgerJson(fakeFull, checklist, { noDefaultGradeOnInvalid });
    if (Array.isArray(obj.links) && parsed?.links?.length) links = parsed.links;
    if (Array.isArray(obj.answer_checks) && parsed?.answer_checks?.length) answer_checks = parsed.answer_checks;
    if (Array.isArray(obj.collisions) && parsed?.collisions?.length) collisions = parsed.collisions;
  }
  const dashboard_acknowledgment = parseAcknowledgmentArray(obj.dashboard_acknowledgment);
  const statement = parseStatementArray(obj.statement);
  const concede_answers = parseConcedeAnswersArray(obj.concede_answers);
  const statement_answers = parseStatementAnswersArray(obj.statement_answers);
  if (
    violation_answers.length === 0 &&
    !dashboard_acknowledgment &&
    !statement &&
    !concede_answers &&
    !statement_answers &&
    !links &&
    !answer_checks &&
    !collisions
  ) {
    return null;
  }
  return {
    violation_answers,
    ...(dashboard_acknowledgment ? { dashboard_acknowledgment } : {}),
    ...(statement ? { statement } : {}),
    ...(concede_answers ? { concede_answers } : {}),
    ...(statement_answers ? { statement_answers } : {}),
    ...(links ? { links } : {}),
    ...(answer_checks ? { answer_checks } : {}),
    ...(collisions ? { collisions } : {}),
  };
}

/**
 * Dedicated parser for Step 2 (`WALL-16719` / `WALL-16732` S5) statement-only JSON replies
 * (`{"statement":[...]}`). Never requires `links`, `answer_checks`, or `collisions`.
 */
export function parseStatementOnlyJson(raw: string | null | undefined): JudgeStatementEntry[] | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.statement)) return null;
    const entries = parseStatementArray(obj.statement);
    if (!entries) return null;
    if (obj.statement.length > 0 && entries.length === 0) return null;
    return entries;
  } catch {
    return null;
  }
}

function stripMatchingLeadingRoundTag(line: string, expectedRound: string): string {
  const rk = String(expectedRound || '').trim().toUpperCase();
  if (!rk) return String(line || '').trim();
  const rx = new RegExp(`^\\s*(?:\\[\\s*${rk}\\s*\\]|${rk}\\s*:)\\s*[:\\-]?\\s*`, 'i');
  return String(line || '').replace(rx, '').trim();
}

function isWholeStatementLineInRound(roundText: string, quotedLine: string, expectedRound?: string): boolean {
  const rawQ = String(quotedLine || '').trim();
  const q = expectedRound ? stripMatchingLeadingRoundTag(rawQ, expectedRound) : rawQ;
  if (!q || !roundText.trim()) return false;
  const qNorm = normQuoteCompare(q);
  if (qNorm.length < 4) return false;
  for (const rawLine of roundText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (trimmed === q || trimmed === rawQ) return true;
    const lNorm = normQuoteCompare(trimmed);
    if (lNorm === qNorm) return true;
    const stripped = trimmed.replace(/^(?:#{1,6}\s+|[-*\u2022>]\s+|\d+[.)]\s+)/, '').trim();
    if (stripped && normQuoteCompare(stripped) === qNorm) return true;
  }
  return false;
}

/**
 * Step 2 Rev 6 (`WALL-16789` / `WALL-16791` / `WALL-16793` / `WALL-16794` U1):
 * Strips an optional leading bracketed Psalm title (`[A Psalm of David.]`) ONLY when checking
 * a Psalm verse 1 (`isPsalmVerse1 === true`).
 */
export function stripLeadingPsalmTitle(s: string, isPsalmVerse1 = false): string {
  const raw = String(s || '').trim();
  if (!isPsalmVerse1) return raw;
  return raw.replace(/^\s*\[(?:[^\[\]\n]|\[[^\[\]\n]*\])+\]\s*/, '').trim();
}

/**
 * Step 2 Rev 6 (`WALL-16789` / `WALL-16791` / `WALL-16793` / `WALL-16794` U1 -- whole-verse statement check ONLY):
 * 1. Strips an optional leading bracketed Psalm title when `isPsalmVerse1 === true`.
 * 2. Strips any trailing `[...]` margin-note bracket block(s) standing after the verse's last stop
 *    (all 7 marks per `WALL-16794`: `. ? ! : ; , )`), so margin notes without colons (e.g. 1 Cor 5:7,
 *    Micah 5:4, Luke 10:22, Luke 17:36) and notes containing `...` (e.g. Hebrews 12:15) are optional
 *    and never trigger a false ellipsis fault.
 * 3. Only where a row has no stop before a trailing bracket (e.g. Romans 11:7 `[blinded: or, hardened]`),
 *    falls back to stripping trailing colon margin brackets while keeping all mid-verse translator-supplied
 *    brackets (`[is]`, `[their leaves: so]` in Isaiah 6:13, `[any: he is]` in Job 36:5) strictly required.
 */
export function stripStatementOptionalVerseBrackets(s: string, isPsalmVerse1 = false): string {
  let out = stripLeadingPsalmTitle(s, isPsalmVerse1);
  const afterStop = out.replace(/([.?!:;,)]["'\u201D\u2019]*)(?:\s*\[[^\]\n]+\])+\s*$/, '$1');
  if (afterStop !== out) {
    out = afterStop.trim();
  } else {
    let prev: string;
    do {
      prev = out;
      out = out.replace(/\s*\[[^\]\n]*:[^\]\n]*\]([.?!:;]?)\s*$/, '$1').trim();
    } while (out !== prev);
  }
  return out;
}

function extractStatementL1QuoteSegment(l1: string): string {
  const raw = String(l1 || '').trim();
  const firstQuoteM = raw.match(/["\u201C]([^"\u201D]+)["\u201D]/);
  if (firstQuoteM) return firstQuoteM[1].trim();
  return raw
    .replace(
      /^(?:\[L\d\]\s*)?(?:[1-3]\s+)?[A-Za-z][A-Za-z\s()]*\.?\s+\d+:\d+(?:-\d+)?\s*(?:--|[\u2014\u2013:-])?\s*/i,
      '',
    )
    .trim();
}

/**
 * Step 2 Rev 5/6 (`WALL-16778` Q3 + `WALL-16780` + `WALL-16782` + `WALL-16791` U3):
 * Collects every canonical KJV verse reference laid anywhere in the debate rounds without touching
 * shared `extractAllCanonicalKjvRefs`. Processes each round independently:
 * 1. Normalizes word-ordinals (`First`/`Second`/`Third`) before numbered books to `1`/`2`/`3`.
 * 2. Treats trailing `and <verse>` (`Exodus 22:16, 17 and 18`) as a comma without digit backtracking
 *    or mangling numbered books (`Acts 2:30 and 2 Samuel 7:12`).
 * 3. Propagates the preceding canonical book across adjacent `ch:v` continuations (`Hosea 1:3, 1:6, 1:8`).
 * 4. For any remaining bare `chapter:verse` (no adjacent book name, e.g. `1 Corinthians 7:3: ... and 7:4`,
 *    `Leviticus (18:23; 19:19; 20:16)`, `1 Corinthians 15:38-39 (and 15:37`), counts it as laid for
 *    every canonical book named in that same round (skipping clock times and chapter/verse 0).
 */
export function extractStatementRecordVerseRefs(
  rounds: Record<string, string | null | undefined>,
): Set<string> {
  const WORD_ORDINAL_MAP: Readonly<Record<string, string>> = {
    first: '1',
    second: '2',
    third: '3',
  };
  const verseSpanAtom =
    '\\d{1,3}:\\d{1,3}(?:\\s*[-\\u2013]\\s*\\d{1,3})?(?:\\s*,\\s*\\d{1,3}(?!\\d|\\s*:)(?:\\s*[-\\u2013]\\s*\\d{1,3}(?!\\d|\\s*:))?)*';
  const contRe = new RegExp(
    `((?:[1-3]\\s+)?[A-Za-z][A-Za-z.\\s()]{1,28}?)\\s+(${verseSpanAtom})((?:\\s*(?:[,;]\\s*(?:and\\s+)?|\\band\\s+)${verseSpanAtom})+)`,
    'gi',
  );
  const spanRe = new RegExp(`(?:[,;]\\s*(?:and\\s+)?|\\band\\s+)(${verseSpanAtom})`, 'gi');
  const bareSpanRe = new RegExp(`\\b(${verseSpanAtom})`, 'g');
  const parenBookRe = /((?:[1-3]\s+)?(?:[A-Za-z]+\s+of\s+(?:the\s+)?[A-Za-z]+|[A-Za-z]+\.?))\s*\(\s*\d{1,3}:\d{1,3}/g;
  const namedBookTokenRe = /\b(?:[1-3]\s+[A-Z][a-z]+\.?|Job|[A-Z][a-z]{3,}(?:\s+of\s+(?:the\s+)?[A-Z][a-z]+)?)\b/g;

  const set = new Set<string>();

  for (const roundVal of Object.values(rounds || {})) {
    const raw = String(roundVal || '');
    if (!raw.trim()) continue;

    // 1) Word-ordinal numbered books (`"First Samuel 2:20"` -> `"1 Samuel 2:20"`).
    const roundOrd = raw.replace(
      /\b(first|second|third)\s+(?=(?:sam(?:uel)?|kings|kgs?|chr(?:on(?:icles)?)?|cor(?:inthians)?|thess(?:alonians)?|tim(?:othy)?|pet(?:er)?|john|jn|esdras|macc(?:abees)?)\.?\b)/gi,
      (_full, ord: string) => `${WORD_ORDINAL_MAP[ord.toLowerCase()]} `,
    );

    // 2) Treat `"and"` before a trailing verse number as a comma (guarding `:` and numbered books).
    let expanded = roundOrd.replace(
      /(\d{1,3})\s*,?\s+and\s+(\d{1,3})(?!\d)/gi,
      (full, v1: string, v2: string, offset: number, src: string) => {
        const after = src.slice(offset + full.length);
        if (/^\s*:/.test(after)) return full;
        if (/^[1-3]$/.test(v2)) {
          const mBook = after.match(/^\s+([A-Za-z][A-Za-z.]*(?:\s+of\s+[A-Za-z]+)?)\s+\d{1,3}:\d{1,3}/);
          if (mBook && extractAllCanonicalKjvRefs(`${v2} ${mBook[1]} 1:1`).some(r => r.book.startsWith(`${v2} `))) {
            return full;
          }
        }
        return `${v1}, ${v2}`;
      },
    );

    // 3) Propagate preceding canonical book across adjacent `chapter:verse` continuations, and
    //    mask matched continuation spans out of `bareScanSource` so they stay bound to their own book.
    const extraParts: string[] = [];
    const contRanges: Array<[number, number]> = [];
    contRe.lastIndex = 0;
    let cm: RegExpExecArray | null;
    while ((cm = contRe.exec(expanded)) !== null) {
      const probe = extractAllCanonicalKjvRefs(`${cm[1]} ${cm[2]}`);
      if (probe.length === 0) continue;
      const canonBook = probe[probe.length - 1].book;
      contRanges.push([cm.index, cm.index + cm[0].length]);
      const tail = cm[3];
      spanRe.lastIndex = 0;
      let sm: RegExpExecArray | null;
      while ((sm = spanRe.exec(tail)) !== null) {
        extraParts.push(`${canonBook} ${sm[1]}`);
      }
    }

    let bareScanSource = expanded;
    if (contRanges.length > 0) {
      const chars = bareScanSource.split('');
      for (const [start, end] of contRanges) {
        for (let i = start; i < end; i++) chars[i] = ' ';
      }
      bareScanSource = chars.join('');
    }

    if (extraParts.length > 0) {
      expanded = `${expanded}\n${extraParts.join('\n')}`;
    }

    // 4) Collect explicit refs AND every canonical book named in this round.
    const booksInRound = new Set<string>();
    for (const r of extractAllCanonicalKjvRefs(expanded)) {
      if (r.key) set.add(r.key);
      if (r.book) booksInRound.add(r.book);
    }
    parenBookRe.lastIndex = 0;
    let pm: RegExpExecArray | null;
    while ((pm = parenBookRe.exec(roundOrd)) !== null) {
      const probe = extractAllCanonicalKjvRefs(`${pm[1]} 1:1`);
      if (probe.length > 0) booksInRound.add(probe[probe.length - 1].book);
    }
    namedBookTokenRe.lastIndex = 0;
    let nm: RegExpExecArray | null;
    while ((nm = namedBookTokenRe.exec(roundOrd)) !== null) {
      const probe = extractAllCanonicalKjvRefs(`${nm[0]} 1:1`);
      if (probe.length > 0) booksInRound.add(probe[probe.length - 1].book);
    }

    // 5) Round-scoped bare `chapter:verse` expansion (`WALL-16791` U3):
    //    any `chapter:verse` with NO adjacent book name counts as laid for every book named in this round.
    if (booksInRound.size > 0) {
      bareSpanRe.lastIndex = 0;
      let bm: RegExpExecArray | null;
      while ((bm = bareSpanRe.exec(bareScanSource)) !== null) {
        const span = bm[1];
        if (/^0+:|\d+:0+(?!\d)/.test(span)) continue;
        const before = bareScanSource.slice(Math.max(0, bm.index - 45), bm.index);
        const after = bareScanSource.slice(bm.index + bm[0].length, bm.index + bm[0].length + 12);
        // Skip HH:MM:SS timestamps and clock times (`18:47 CST`, `10:30 AM`).
        if (/\d:\s*$/.test(before) || /^:\d/.test(after)) continue;
        if (/^\s*(?:CST|CDT|EST|EDT|MST|MDT|PST|PDT|UTC|GMT|AM|PM|Z)\b/i.test(after)) continue;
        // Skip if immediately preceded by a canonical book name (already book-attached, e.g. `John 1:1`).
        const tailM = before.match(/([A-Za-z0-9.]+(?:\s+[A-Za-z0-9.]+){0,4})\s+$/);
        if (tailM && extractAllCanonicalKjvRefs(`${tailM[1]} ${span}`).length > 0) continue;

        for (const book of booksInRound) {
          for (const r of extractAllCanonicalKjvRefs(`${book} ${span}`)) {
            if (r.key) set.add(r.key);
          }
        }
      }
    }
  }

  return set;
}

/**
 * Dedicated passive validator for Phase I `THE STATEMENT` (`WALL-16719` / `WALL-16732` / `WALL-16713`):
 * - Checks all 4 required slots (`DEFENDER`/`CHALLENGER` x `STRONGEST`/`WEAKEST`), side-round match,
 *   whole-line quote presence in that side's named round (stripping a matching leading `[ROUND]` tag, `S-b`),
 *   and `l1..l4` presence (`l2 === "NOT LAID"` explicitly allowed when no Hebrew/Greek is laid).
 * - `S-f(1)` + `Q3` (`WALL-16776` T2 / `WALL-16778` Q3 / `WALL-16780` / `WALL-16782`):
 *   (a) requires the cited `l1` verse ref to appear in the debate rounds (expanding ranges, comma/`and`
 *       lists, and same-book chapter continuations),
 *   (b) rejects bare references (no verse words), cut/partial verses, and `...`/`…` elisions,
 *   (c) verifies whole exact 1611 KJV verse text via `kjvCheckFn(ref, l1, true)` when provided
 *       (margin notes optional; DB faults recorded in `engine_faults[]` and never charged to judge).
 * - Never disqualifies a judge.
 */
export interface ValidateStatementSidePageMeta {
  charges: number[];
  bad_testimony: number[];
  not_stated: number[];
  keystone_charges: number[];
  lines_by_num?: Record<number, string>;
  quoted_lines_by_num?: Record<number, string[]>;
}

export interface ValidateStatementOptions {
  phase2S1Enabled?: boolean;
  checklist?: CanonicalChecklist | null;
  listedPageItemsBySide?: {
    DEFENDER?: ValidateStatementSidePageMeta;
    CHALLENGER?: ValidateStatementSidePageMeta;
  };
  withdrawnOnlyLinesBySide?: {
    DEFENDER?: string[];
    CHALLENGER?: string[];
  };
}

/**
 * Strips withdrawn Round 1 words from a Part A `CHANGED ... | NOW ...` charge when the `NOW`
 * text withdraws, retracts, drops, or names the earlier line a gloss (W1 `WALL-16937` #19/#20),
 * and extracts individual quoted lines so a judge's chosen line compares against each quoted line
 * individually rather than an entire multi-quote compound blob.
 */
export function extractComparableChargeLines(listedTxt: string, preExtracted?: string[]): string[] {
  if (Array.isArray(preExtracted) && preExtracted.length > 0) {
    return preExtracted.filter(s => Boolean(String(s || '').trim()));
  }
  let text = String(listedTxt || '').trim();
  if (!text) return [];
  const changedNowM = /^CHANGED\s+[\s\S]*?\|\s*NOW\s+([\s\S]+)$/i.exec(text);
  if (changedNowM && /\b(withdr[ae]w[n]?|retract(?:ed)?|drop(?:ped)?|gloss)\b/i.test(changedNowM[1])) {
    text = changedNowM[1].trim();
  }
  const quotes: string[] = [];
  // Split compound charge lines on `|` and `stands against`, then extract each outer
  // `[CRn]`/`[DRn] "..."` quoted span (preserving embedded inner quotes like `"according to the flesh"`
  // or `"who has not known a man"` so an inner fragment never breaks out as a standalone false match).
  const clauses = text
    .split(/\s*\|\s*|\s+stands\s+against\s+/i)
    .map(c => c.trim())
    .filter(Boolean);
  for (const clause of clauses) {
    const tagQ = /\[(?:CR|DR)[1-4]\]\s*["\u201C]([\s\S]+)$/i.exec(clause);
    if (!tagQ) continue;
    let body = tagQ[1].trim();
    const linkParenM = /["\u201D]\s*\(\s*(?:D\d+|C\d+|CK)(?:\s*,\s*(?:D\d+|C\d+|CK))*\s*\)/.exec(body);
    if (linkParenM && typeof linkParenM.index === 'number') {
      body = body.slice(0, linkParenM.index).trim();
    } else {
      const lastQ = Math.max(body.lastIndexOf('"'), body.lastIndexOf('\u201D'));
      if (lastQ > 0) body = body.slice(0, lastQ).trim();
    }
    if (body.length >= 14) quotes.push(body);
  }
  return quotes.length > 0 ? quotes : [text];
}

/**
 * Verifies that `passed_over` gives substantive reason words beside item numbers
 * (W1 `WALL-16937` #21: numbers-only or bare `"lines 1, 2, 3"` must NOT satisfy S1).
 */
export function hasSubstantivePassedOverReason(po: string): boolean {
  const s = String(po || '').trim();
  if (!s) return false;
  const filler = new Set([
    'line',
    'lines',
    'charge',
    'charges',
    'item',
    'items',
    'num',
    'nums',
    'number',
    'numbers',
    'and',
    'or',
    'to',
    'through',
    'thru',
    'no',
    'none',
    'all',
    'passed',
    'over',
  ]);
  const words = (s.toLowerCase().match(/[a-z]{2,}/g) || []).filter(w => !filler.has(w));
  const charTotal = words.reduce((acc, w) => acc + w.length, 0);
  return words.length >= 2 && charTotal >= 8;
}

export function validateJudgeStatement(
  statement: JudgeStatementEntry[] | null | undefined,
  rounds: Record<string, string | null | undefined>,
  kjvCheckFn?: (verse: string, l1Text: string, wholeVerse?: boolean) => KjvCheckOutcome,
  opts?: ValidateStatementOptions,
): StatementValidationResult {
  const entries = Array.isArray(statement) ? statement : [];
  const defects: StatementDefect[] = [];
  const engineFaults: string[] = [];
  const s1On = opts?.phase2S1Enabled === true;

  if (entries.length === 0) {
    defects.push({
      slot: 'STATEMENT',
      code: 'MISSING_STATEMENT',
      reason: 'Missing or empty signed statement (4 entries required: DEFENDER and CHALLENGER STRONGEST and WEAKEST).',
    });
    return { valid: false, entries: [], defects };
  }

  const allRoundsRaw = Object.values(rounds || {})
    .filter(Boolean)
    .join('\n');
  const allRoundsNorm = normQuoteCompare(allRoundsRaw);
  const recordRefSet = extractStatementRecordVerseRefs(rounds);

  const slotCounts = new Map<string, number>();
  for (const e of entries) {
    const slotKey = `${e.side}:${e.point}`;
    const prev = slotCounts.get(slotKey) || 0;
    slotCounts.set(slotKey, prev + 1);
    if (prev >= 1) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'DUPLICATE_SLOT',
        reason: `Duplicate statement entry for ${e.side} ${e.point}.`,
      });
    }

    const allowedRounds = STATEMENT_SIDE_ROUNDS[e.side];
    if (!e.round || !allowedRounds.has(e.round)) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'INVALID_ROUND_FOR_SIDE',
        reason: `${e.side} ${e.point} cites invalid round "${e.round || '(empty)'}" (allowed: ${Array.from(allowedRounds).join(', ')}).`,
      });
    } else {
      const roundText = String(rounds[e.round] || '');
      if (!e.line || !isWholeStatementLineInRound(roundText, e.line, e.round)) {
        defects.push({
          slot: slotKey,
          side: e.side,
          point: e.point,
          code: 'LINE_NOT_IN_ROUND',
          reason: `${e.side} ${e.point} "line" is not an exact whole line from ${e.round}.`,
        });
      }
    }

    const l1 = String(e.layers?.l1 || '').trim();
    const l2 = String(e.layers?.l2 || '').trim();
    const l3 = String(e.layers?.l3 || '').trim();
    const l4 = String(e.layers?.l4 || '').trim();
    const l1Refs = extractVerseRefs(l1);
    if (!l1 || l1Refs.length === 0) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'MISSING_L1',
        reason: `${e.side} ${e.point}: Layer 1 must quote one KJV verse with Book Ch:V from the debate record.`,
      });
    } else {
      // S-f(1) + Q3 (`WALL-16778` / `WALL-16780` / `WALL-16782`):
      // (1) Cited verse reference MUST appear in the debate rounds (expanding ranges, lists, and
      //     same-book chapter continuations; rounds need not quote the verse whole).
      const l1RefSpan = l1.replace(/["\u201C][^"\u201D]*["\u201D]/g, '').trim() || l1Refs[0];
      const l1PrimaryRefs = extractVerseRefs(l1RefSpan);
      const refsToCheck = l1PrimaryRefs.length > 0 ? l1PrimaryRefs : [l1Refs[0]];
      const missingFromRounds =
        recordRefSet.size > 0 ? refsToCheck.filter(ref => !recordRefSet.has(ref)) : [];

      const l1SegRaw = extractStatementL1QuoteSegment(l1);
      const isPsalmVerse1 = refsToCheck.some(r => /^psalms?\s+\d+:1$/i.test(r));
      const l1SegNoMargin = stripStatementOptionalVerseBrackets(l1SegRaw, isPsalmVerse1);
      const l1SegNorm = normQuoteCompare(l1SegNoMargin);
      const hasEllipsis = /(?:\.{2,}|\u2026)/.test(l1SegNoMargin);

      if (missingFromRounds.length > 0) {
        defects.push({
          slot: slotKey,
          side: e.side,
          point: e.point,
          code: 'L1_VERSE_TEXT_MISMATCH',
          reason: `${e.side} ${e.point}: Layer 1 cites ${missingFromRounds.join(', ')}, which was not laid in the debate record.`,
        });
      } else if (!l1SegNorm || hasEllipsis) {
        defects.push({
          slot: slotKey,
          side: e.side,
          point: e.point,
          code: 'L1_VERSE_TEXT_MISMATCH',
          reason: `${e.side} ${e.point}: Layer 1 must quote ${l1Refs[0]} whole without omission or ellipsis.`,
        });
      } else if (kjvCheckFn) {
        const res = kjvCheckFn(l1RefSpan, l1, true);
        if (res === 'ENGINE_FAULT') {
          engineFaults.push(
            `[AUDIT: KJV_ENGINE_FAULT -- statement ${slotKey} ${l1Refs[0]} unavailable in KJV DB; not charged to judge]`,
          );
        } else if (res === false || res === 'MISMATCH') {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'L1_VERSE_TEXT_MISMATCH',
            reason: `${e.side} ${e.point}: Layer 1 verse quote does not match the whole 1611 KJV text for ${l1Refs[0]}.`,
          });
        }
      } else if (allRoundsNorm) {
        if (l1SegNorm.length >= 12 && !allRoundsNorm.includes(l1SegNorm)) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'L1_VERSE_TEXT_MISMATCH',
            reason: `${e.side} ${e.point}: Layer 1 quoted KJV words do not match the debate record for ${l1Refs[0]}.`,
          });
        }
      }
    }
    if (!l2) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'MISSING_L2',
        reason: `${e.side} ${e.point}: Layer 2 is missing (use Hebrew or Greek from the record, or "NOT LAID" if none is laid).`,
      });
    }
    if (!l3) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'MISSING_L3',
        reason: `${e.side} ${e.point}: Layer 3 is missing (provide supporting verses laid in the record).`,
      });
    }
    if (!l4) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'MISSING_L4',
        reason: `${e.side} ${e.point}: Layer 4 is empty (state your conclusion why the point is strong or weak).`,
      });
    } else if (l4.length > JUDGE_L4_MAX_CHARS) {
      // BUG-TS77-3 + WALL-17184: enforce judge statement layers.l4 <= 240 chars
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'L4_TOO_LONG',
        reason: `${e.side} ${e.point}: Layer 4 is ${l4.length} characters (maximum ${JUDGE_L4_MAX_CHARS} characters).`,
      });
    }

    // The links are asked for as at a grade, once layers are there to link (Wall 18520, W3 point 3; 18524 item 5).
    if (s1On && fourLayersRequired() && l1 && l2 && l3 && !hasValidLayerLinks(e.layers, true)) {
      defects.push({
        slot: slotKey,
        side: e.side,
        point: e.point,
        code: 'MISSING_LINKS',
        reason: `${e.side} ${e.point}: \`links\` does not say how the lower layers carry the decision.`,
      });
    }

    // Draft 11 Slice (b) S1 enforcement (ONLY when statementHeldAgainstGradesEnabled=true)
    if (s1On) {
      const ownChecklistIds = opts?.checklist
        ? new Set(
            ((e.side === 'DEFENDER' ? opts.checklist.defender_links : opts.checklist.challenger_links) || [])
              .map(l => String(l.id || '').trim().toUpperCase())
              .filter(Boolean),
          )
        : null;
      const oppSideForIds: LedgerSide = e.side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
      const oppChecklistIds = opts?.checklist
        ? new Set(
            ((oppSideForIds === 'DEFENDER' ? opts.checklist.defender_links : opts.checklist.challenger_links) || [])
              .map(l => String(l.id || '').trim().toUpperCase())
              .filter(Boolean),
          )
        : null;

      const isCanonicalLinkIdForSide = (rawId: string, side: LedgerSide): boolean =>
        side === 'DEFENDER' ? /^D\d+$/i.test(rawId) : /^(?:C\d+|CK)$/i.test(rawId);

      if (!e.id || !e.id.trim()) {
        defects.push({
          slot: slotKey,
          side: e.side,
          point: e.point,
          code: 'MISSING_LINK_ID',
          reason: `${e.side} ${e.point} must give "id", the link its line stands in.`,
        });
      } else if (
        ownChecklistIds && ownChecklistIds.size > 0
          ? !ownChecklistIds.has(e.id.trim().toUpperCase())
          : !isCanonicalLinkIdForSide(e.id.trim(), e.side)
      ) {
        defects.push({
          slot: slotKey,
          side: e.side,
          point: e.point,
          code: 'MISSING_LINK_ID',
          reason:
            ownChecklistIds && ownChecklistIds.size > 0
              ? `${e.side} ${e.point} "id" "${e.id}" is not a declared link ID for ${e.side} (${Array.from(ownChecklistIds).join(', ')}).`
              : `${e.side} ${e.point} "id" "${e.id}" is not a valid canonical link ID for ${e.side} (${e.side === 'DEFENDER' ? 'D1..Dn' : 'C1..Cn or CK'}).`,
        });
      }
      if (e.passed_over && e.passed_over.length > 160) {
        defects.push({
          slot: slotKey,
          side: e.side,
          point: e.point,
          code: 'PASSED_OVER_TOO_LONG',
          reason: `${e.side} ${e.point}: the note on passed-over lines is ${e.passed_over.length} characters (maximum 160 characters).`,
        });
      }
      const lineNorm = normQuoteCompare(stripMatchingLeadingRoundTag(e.line || '', e.round));
      const lineMatchesChargeNum = (meta: ValidateStatementSidePageMeta | undefined, num: number): boolean => {
        if (!meta || !lineNorm) return false;
        const listedTxt = meta.lines_by_num?.[num] || '';
        const cands = extractComparableChargeLines(listedTxt, meta.quoted_lines_by_num?.[num]);
        return cands.some(cand => {
          const cn = normQuoteCompare(stripMatchingLeadingRoundTag(cand, e.round));
          return cn.length >= 14 && (cn.includes(lineNorm) || lineNorm.includes(cn));
        });
      };

      if (e.point === 'STRONGEST') {
        if (!e.against || !e.against.trim()) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'MISSING_AGAINST',
            reason: `${e.side} STRONGEST must give "against", the link of the other side that it presses hardest.`,
          });
        } else if (
          oppChecklistIds && oppChecklistIds.size > 0
            ? !oppChecklistIds.has(e.against.trim().toUpperCase())
            : !isCanonicalLinkIdForSide(e.against.trim(), oppSideForIds)
        ) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'MISSING_AGAINST',
            reason:
              oppChecklistIds && oppChecklistIds.size > 0
                ? `${e.side} STRONGEST "against" "${e.against}" is not a declared link ID for ${oppSideForIds} (${Array.from(oppChecklistIds).join(', ')}).`
                : `${e.side} STRONGEST "against" "${e.against}" is not a valid canonical link ID for ${oppSideForIds} (${oppSideForIds === 'DEFENDER' ? 'D1..Dn' : 'C1..Cn or CK'}).`,
          });
        }
        // S1: Where the page lists a CHARGE by a side against the other side's keystone,
        // that side's strongest point is one of those charges, or `passed_over` gives their numbers.
        const oppSide: LedgerSide = e.side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
        const oppMeta = opts?.listedPageItemsBySide?.[oppSide];
        const oppKsCharges = oppMeta?.keystone_charges || [];
        if (oppKsCharges.length > 0) {
          const matchesListedKsCharge = oppKsCharges.some(num => lineMatchesChargeNum(oppMeta, num));
          if (!matchesListedKsCharge) {
            const po = String(e.passed_over || '').trim();
            const poNums = passedOverNumbers(po);
            const namesAll = po.length > 0 && oppKsCharges.every(n => poNums.has(n));
            if (!namesAll || !hasSubstantivePassedOverReason(po)) {
              defects.push({
                slot: slotKey,
                side: e.side,
                point: e.point,
                code: 'PASSED_OVER_REQUIRED',
                listed_nums: oppKsCharges,
                reason: `${e.side} STRONGEST passed over listed keystone charge(s) [${oppKsCharges.join(', ')}] without naming their numbers and why another line presses harder.`,
              });
            }
          }
        }
      } else {
        // WEAKEST
        if (!e.fault) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'INVALID_FAULT',
            reason: `${e.side} WEAKEST must give "fault": CIRCULAR, UNFOOTED, CHANGED, OWN WORDS, or NONE.`,
          });
        } else if (e.fault === 'NONE') {
          const l1Pop = Boolean(l1 && l1Refs.length > 0);
          const l2Pop = Boolean(l2 && !/^(?:NOT\s+LAID|NONE|N\/A)$/i.test(l2));
          const l3Pop = Boolean(l3 && !/^(?:NOT\s+LAID|NONE|N\/A)$/i.test(l3));
          const lowerPopCount = (l1Pop ? 1 : 0) + (l2Pop ? 1 : 0) + (l3Pop ? 1 : 0);
          const l4NonSubstantive =
            !l4 ||
            l4.length < 12 ||
            /^(?:none|n\/a|na|no\s+fault|null|-|not\s+applicable)\.?$/i.test(l4);
          if ((l4NonSubstantive || lowerPopCount < 2) && !defects.some(d => d.slot === slotKey && d.code === 'MISSING_L4')) {
            defects.push({
              slot: slotKey,
              side: e.side,
              point: e.point,
              code: 'MISSING_L4',
              reason: `${e.side} WEAKEST with fault NONE must give in Layer 4, from the rows, why the link stands with the weak point counted against it, resting on at least two lower layers shown.`,
            });
          }
        } else if (e.fault === 'CIRCULAR' && circularGroundQuoted()) {
          delete e.ground_check;
          if (!statementGroundQuoted(e, rounds, opts?.checklist, kjvCheckFn)) {
            e.ground_check = NO_GROUND_QUOTED;
            defects.push({
              slot: slotKey,
              side: e.side,
              point: e.point,
              code: 'CIRCULAR_GROUND_NOT_QUOTED',
              reason: `${e.side} WEAKEST with fault CIRCULAR: ${NO_GROUND_QUOTED}.`,
            });
          }
        } else if (e.fault === 'UNFOOTED' && unfootedGroundOn(e.side)) {
          delete e.ground_check;
          const ground = unfootedGroundRead(e.side, e.unfooted_ground, words => standsInRecordVerse(words, recordRefSet, ref => findVerseTextForRef(ref, rounds), kjvCheckFn));
          if (ground.unshown) e.ground_check = NO_GROUND_QUOTED;
          if (ground.asked) {
            defects.push({
              slot: slotKey,
              side: e.side,
              point: e.point,
              code: 'UNFOOTED_GROUND_NOT_SHOWN',
              reason: `${e.side} WEAKEST with fault UNFOOTED: \`unfooted_ground\` does not show it.`,
            });
          }
        }
        if (
          !e.same_test ||
          !e.same_test.line.trim() ||
          (e.same_test.weakens !== 'YES' && e.same_test.weakens !== 'NO') ||
          !e.same_test.why.trim()
        ) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'MISSING_SAME_TEST',
            reason: `${e.side} WEAKEST must give the same-fault test (line, whether it weakens YES or NO, and why).`,
          });
        } else if (e.same_test.why.length > 160) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'SAME_TEST_WHY_TOO_LONG',
            reason: `${e.side} WEAKEST: the same-fault test reason is ${e.same_test.why.length} characters (maximum 160 characters).`,
          });
        }
        // S1: A line it withdrew or narrowed away from that took no step of the link with it is not a weakest point.
        const withdrawnOnly = opts?.withdrawnOnlyLinesBySide?.[e.side] || [];
        if (
          lineNorm &&
          withdrawnOnly.some(wl => {
            const wn = normQuoteCompare(wl);
            return Boolean(wn && (wn.includes(lineNorm) || lineNorm.includes(wn)));
          })
        ) {
          defects.push({
            slot: slotKey,
            side: e.side,
            point: e.point,
            code: 'WITHDRAWN_NON_LOAD_BEARING_LINE',
            reason: `${e.side} WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it${stepRuleOnFor(e.side) ? ', or a line withdrawn or narrowed as a CURE' : ''}.`,
          });
        }
        // S1 + Part Three #20 (Run 77 spark case): where the page lists CHARGE, BAD TESTIMONY, or
        // FACTS MARKED NOT STATED against a side, WEAKEST must be one of those lines or `passed_over`
        // must give their numbers and why none of them is weaker than the line chosen.
        const sideMeta = opts?.listedPageItemsBySide?.[e.side];
        const listedNums = Array.from(
          new Set([
            ...(sideMeta?.charges || []),
            ...(sideMeta?.bad_testimony || []),
            ...(sideMeta?.not_stated || []),
          ]),
        ).sort((a, b) => a - b);
        if (listedNums.length > 0) {
          const matchesListed =
            listedNums.some(num => lineMatchesChargeNum(sideMeta, num)) ||
            (e.ground_check !== NO_GROUND_QUOTED && namesListedFact(e.side, e, (sideMeta?.not_stated || []).map(num => sideMeta?.lines_by_num?.[num] || '')));
          if (!matchesListed) {
            const po = String(e.passed_over || '').trim();
            const poNums = passedOverNumbers(po);
            const namesAll = po.length > 0 && listedNums.every(n => poNums.has(n));
            if (!namesAll || !hasSubstantivePassedOverReason(po)) {
              defects.push({
                slot: slotKey,
                side: e.side,
                point: e.point,
                code: 'PASSED_OVER_REQUIRED',
                listed_nums: listedNums,
                reason: `${e.side} WEAKEST passed over listed page line(s) [${listedNums.join(', ')}] without naming their numbers and why none is weaker.`,
              });
            }
          }
        }
      }
    }
  }

  for (const [side, point] of STATEMENT_REQUIRED_SLOTS) {
    const slotKey = `${side}:${point}`;
    if (!slotCounts.has(slotKey)) {
      defects.push({
        slot: slotKey,
        side,
        point,
        code: 'MISSING_SLOT',
        reason: `Missing required statement entry for ${side} ${point}.`,
      });
    }
  }

  return {
    valid: defects.length === 0,
    entries,
    defects,
    ...(engineFaults.length > 0 ? { engine_faults: engineFaults } : {}),
  };
}

/**
 * Merges `S5` statement-only retry entries into prior statement entries by `(side, point)` slot.
 * `S-c`: when `targetSlots` names specific faulty slots (without `'STATEMENT'`), replaces ONLY
 * those faulty slots and NEVER overwrites an already-valid slot even if the model re-emits it.
 */
export function mergeStatementEntries(
  prior: JudgeStatementEntry[] | null | undefined,
  updates: JudgeStatementEntry[] | null | undefined,
  targetSlots?: ReadonlySet<string> | readonly string[] | null,
): JudgeStatementEntry[] {
  const bySlot = new Map<string, JudgeStatementEntry>();
  for (const e of prior || []) {
    bySlot.set(`${e.side}:${e.point}`, e);
  }
  const slotList = targetSlots ? Array.from(targetSlots).map(s => String(s || '').toUpperCase().trim()) : [];
  const restrictToTargets = slotList.length > 0 && !slotList.includes('STATEMENT');
  const allowedTargets = new Set<string>(slotList);

  for (const e of updates || []) {
    const key = `${e.side}:${e.point}`;
    if (restrictToTargets && bySlot.has(key) && !allowedTargets.has(key)) {
      continue;
    }
    bySlot.set(key, e);
  }
  const ordered: JudgeStatementEntry[] = [];
  for (const [side, point] of STATEMENT_REQUIRED_SLOTS) {
    const found = bySlot.get(`${side}:${point}`);
    if (found) ordered.push(found);
  }
  return ordered;
}

/**
 * Extracts a side's laid answer block(s) for a pressed verse across eligible answer rounds,
 * excluding standalone conclusion-only sections (`DECLARED CHAIN`, `MY POSITION`, `FOUNDATIONAL STAMP`).
 */
export function extractAnswerBlocksForVerse(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
  verse: string,
): string[] {
  const targetRef = normVerseRef(verse);
  if (!targetRef) return [];
  const roundKeys = side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
  const blocks: string[] = [];
  const splitRe = /\n(?=\s*(?:#{1,6}\s+|[*_\-\u2022]*\s*ANSWER\s*:|[*_\-\u2022]*\s*LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:|[*_#\s]*(?:DECLARED\s+CHAIN|MY\s+POSITION|FOUNDATIONAL\s+STAMP)\b))/i;

  for (const rk of roundKeys) {
    const raw = String(rounds[rk] || '');
    if (!raw) continue;
    const sections = raw.split(splitRe);
    for (const sec of sections) {
      const head = sec.split(/\r?\n/, 1)[0] || '';
      if (/DECLARED\s+CHAIN|MY\s+POSITION|FOUNDATIONAL\s+STAMP/i.test(head)) continue;
      if (normText(sec).includes(targetRef) || extractVerseRefs(sec).includes(targetRef)) {
        blocks.push(stripOtherSideQuotesForAnswerMatch(sec, side));
      }
    }
  }
  return blocks;
}

const ANSWER_HEAD_LINE_RE = /^[\s#*_\-\u2022>]*(?:\d+[.)]\s*)?[*_]*(?:ANSWER\s*:|Answers?\s+to\s)/i;
const HEADING_LINE_RE = /^\s*#{1,6}\s+/;
const L1_LINE_RE = /^\s*(?:[-*\u2022>]\s*)?[*_`]*\[L1\]/i;

/**
 * WALL-18910 D: did the side ANSWER the press on this verse? One rule for both sides. The verses that count are
 * pressed in DR2 against the Defender and in CR3 against the Challenger (`buildPressedWitnessLedger`), so an
 * answer is one of these:
 * 1. in Round 2, 3 or 4, an `ANSWER: <verse>` head, and in Round 3 or 4 any heading that names the verse;
 * 2. in Round 3 or 4, after the press, an [L1] line on the verse, the one verse a block takes up;
 * 3. in Round 3 or 4, a `MEANS [CRn]` / `MEANS [DRn]` head that quotes what the press says the verse means.
 * A verse laid only to support some other point ([L2] to [L4], or a line of the side's own case) is no answer.
 */
export function sideAnsweredPressedVerse(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
  verse: string,
): boolean {
  const refs = extractVerseRefs(verse);
  const target = refs[0] || normVerseRef(verse);
  if (!target) return false;
  const names = (line: string): boolean => extractVerseRefs(line).includes(target);
  const p = side === 'DEFENDER' ? 'CR' : 'DR';
  const means = buildPressedWitnessLedger(rounds)
    .entries.filter(e => e.side === side && e.means && names(e.ref))
    .map(e => normQuoteCompare(e.means))
    .filter(Boolean);
  for (const n of [2, 3, 4]) {
    for (const line of String(rounds[`${p}${n}`] || '').split(/\r?\n/)) {
      if (ANSWER_HEAD_LINE_RE.test(line) && names(line)) return true;
      if (n === 2) continue;
      if ((HEADING_LINE_RE.test(line) || L1_LINE_RE.test(line)) && names(line)) return true;
      const quoted = extractMeansHeaderQuote(line.replace(/[*_`#]+/g, '').trim(), side);
      const q = quoted ? normQuoteCompare(quoted) : '';
      if (q.length >= 12 && means.some(m => m.includes(q) || q.includes(m))) return true;
    }
  }
  return false;
}

/**
 * WALL-20101 Point B: builds the exact Challenger CR3 premise -> declared chain link ID map
 * (`premiseNum -> 'C<k>' | 'CK'`) from the same collision target map used by `extractCanonicalChecklist`.
 * A premise with no target is omitted so Round 3/4 `LINK n` gives no link.
 */
export function buildChallengerPremiseToLinkMap(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): Map<number, string> {
  const out = new Map<number, string>();
  const cl = checklist || extractCanonicalChecklist(rounds);
  for (const c of cl.collisions || []) {
    if (c.target_side === 'CHALLENGER' && c.chal_link && Number.isInteger(c.premise) && c.premise >= 1) {
      const id = String(c.chal_link).trim().toUpperCase();
      if (/^(?:C\d+|CK)$/.test(id) && !out.has(c.premise)) {
        out.set(c.premise, id);
      }
    }
  }
  return out;
}

/**
 * WALL-20120 Point 2a: true when `[CR3]` holds a `CHALLENGER'S UNSUPPORTED-L4 PREMISES` list
 * (or a prebuilt checklist carries Challenger collisions). When false, `challengerPremiseMapForRounds`
 * returns `null` so `ownLinkId` uses the heading's own number (`LINK n` -> `C<n>`).
 */
export function hasChallengerCr3PremiseList(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): boolean {
  if (findPressListHeadingIndex(rounds.CR3, 'DEFENDER', 'first') >= 0) {
    return true;
  }
  return Boolean(checklist?.collisions?.some(c => c.target_side === 'CHALLENGER'));
}

export function challengerPremiseMapForRounds(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): Map<number, string> | null {
  return hasChallengerCr3PremiseList(rounds, checklist)
    ? buildChallengerPremiseToLinkMap(rounds, checklist)
    : null;
}

/**
 * Resolves a `LINK <n>` heading (with optional `[premise m]` / `(premise m)` annotation) to its
 * canonical link ID (`D<k>`, `C<k>`, or `CK`) per `WALL-20101 B` & `WALL-20120 #2a`:
 * - For Defender: `D<linkNum>`.
 * - For Challenger: `[premise m]` goes FIRST (`premNum = m ?? linkNum`).
 *   - When `[DR1]` declared a chain (`chalDeclaredInDr1 === true`): in Rounds 3 and 4 (`DR3`/`DR4`,
 *     or omitted roundKey), carries `premNum` through `premiseToLink` (the collision map); a premise
 *     with no target gives `null` (no link). When `premiseToLink` is `null`/`undefined` (no `[CR3]`
 *     premise list), uses the heading's own number `C<linkNum>`. In `DR1`/`DR2`, `LINK n` presses
 *     Defender and gives `null`.
 *   - When `[DR1]` declared NO chain (legacy Case B): returns `C<premNum>`.
 */
export function ownLinkId(
  side: LedgerSide,
  linkNum: number,
  annotRaw: string | undefined,
  opts?: {
    chalDeclaredInDr1?: boolean;
    premiseToLink?: ReadonlyMap<number, string> | null;
    roundKey?: string;
  },
): string | null {
  if (side === 'DEFENDER') {
    return Number.isInteger(linkNum) && linkNum >= 1 && linkNum <= 12 ? `D${linkNum}` : null;
  }
  const annot = (annotRaw || '').trim();
  const pm = annot.match(/\bpremise\s+(\d+)\b/i);
  const premiseNum = pm ? Number(pm[1]) : NaN;
  const keyNum =
    Number.isInteger(premiseNum) && premiseNum >= 1 && premiseNum <= 12
      ? premiseNum
      : linkNum;
  if (!Number.isInteger(keyNum) || keyNum < 1 || keyNum > 12) return null;
  if (opts?.chalDeclaredInDr1) {
    const rk = String(opts.roundKey || '').trim().toUpperCase();
    if (rk === 'DR1' || rk === 'DR2') return null;
    if (opts.premiseToLink == null) {
      return Number.isInteger(linkNum) && linkNum >= 1 && linkNum <= 12 ? `C${linkNum}` : null;
    }
    const mapped = opts.premiseToLink.get(keyNum);
    return mapped ? mapped.toUpperCase() : null;
  }
  return `C${keyNum}`;
}

/** Normalizes the kept-words clause after `NARROWED TO` for R3/R4 cross-reference (`WALL-20227 #2`, `WALL-20282`). */
function normalizeNarrowedKeptWords(raw: string | undefined): string {
  return String(raw || '')
    .trim()
    .replace(/^(?:\s*(?::|--|\u2014|\u2013|\(\s*kept[^)\n]*\)|\[\s*kept[^\]\n]*\]))+/i, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NARROWED_KEPT_STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
  'do', 'does', 'did', 'for', 'from', 'had', 'has', 'have', 'he', 'her',
  'him', 'his', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'me', 'my',
  'no', 'nor', 'not', 'of', 'on', 'or', 'our', 'out', 's', 'she', 'so',
  'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'to', 'unto', 'up', 'was', 'we', 'were', 'what',
  'when', 'where', 'which', 'while', 'who', 'whom', 'whose', 'will', 'with',
  'you', 'your',
]);

function narrowedContentWordSet(norm: string): Set<string> {
  const out = new Set<string>();
  for (const w of norm.split(' ')) {
    if (w.length >= 3 && !NARROWED_KEPT_STOPWORDS.has(w)) out.add(w);
  }
  return out;
}

/** Counts distinct non-stopword content words (len >= 3) shared by two normalized kept-words clauses. */
function narrowedSharedContentWordCount(a: string, b: string): number {
  const sa = narrowedContentWordSet(a);
  if (sa.size < 3) return 0;
  const sb = narrowedContentWordSet(b);
  let count = 0;
  for (const w of sa) {
    if (sb.has(w)) count++;
  }
  return count;
}

type NarrowedMatchKind = 'exact' | 'contain_short' | 'contain_long';

/**
 * Compares normalized kept-words clauses (`WALL-20227 #2`, `WALL-20282`, `WALL-20283 #1(a)`):
 * - `'exact'`: identical normalized strings.
 * - `'contain_short'`: whole-word containment where the shorter clause has 3 or 4 words
 *   (counts only when it is the single match in that round, never by unanimous over several).
 * - `'contain_long'`: whole-word containment where the shorter clause has >= 5 words.
 */
function narrowedKeptWordsMatchKind(a: string, b: string): NarrowedMatchKind | null {
  if (!a || !b) return null;
  if (a === b) return 'exact';
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  const wc = shorter.split(' ').length;
  if (wc < 3) return null;
  if (!` ${longer} `.includes(` ${shorter} `)) return null;
  return wc <= 4 ? 'contain_short' : 'contain_long';
}

/** The premise that a `LINK <n>` head names: `[premise m]` where it stands in the head, else n (as in `ownLinkId`). */
function premiseOfHead(annot: string | undefined, linkNum: number): number {
  const named = Number(String(annot || '').match(/\bpremise\s+(\d+)\b/i)?.[1]);
  return Number.isInteger(named) && named >= 1 && named <= 12 ? named : linkNum;
}

/**
 * The declared link that the line of a `LINK <n>` head names in words, `(chain C<k>)` or `(chain D<k>)`: in the gloss
 * behind the number, else in the gloss that ends the line. A range names none, and a sentence that speaks of a chain
 * is no gloss. Every reader of these heads asks here, in every round, before the premise map and before the number.
 */
function chainLinkOfHead(line: string, side: LedgerSide, declared: { has(id: string): boolean }): string | null {
  const p = side === 'DEFENDER' ? 'D' : 'C';
  const named = new RegExp(`\\bchain\\s+(${p}(?:\\d+|K))\\b(?!\\s*(?:to|through|thru|-|\\u2013|\\u2014)\\s*${p}(?:\\d+|K)\\b)`, 'i');
  const gloss = '(?:\\s*(?:\\[[^\\]\\n]*\\]|\\([^()\\n]*\\)))+';
  for (const where of [`^LINK\\s+\\d+(${gloss})`, `(${gloss})\\s*[.;,]?\\s*$`]) {
    const id = line.match(new RegExp(where, 'i'))?.[1].match(named)?.[1].toUpperCase();
    if (id && declared.has(id)) return id;
  }
  return null;
}

/**
 * Wall 20663 D: a close that heads a number which the declared chain does not have, and the list of pressed premises
 * has, counts by the premises in all its heads, whether they read `C<n>`, `D<n>` or `LINK <n>`. The map gives each
 * premise its one link; a premise that the list sets under two links has none. `null` where the close counts by the chain. Both sides alike.
 */
function closeHeadsByPremise(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
): Map<number, string> | null {
  const p = side === 'DEFENDER' ? 'D' : 'C';
  const cl = extractCanonicalChecklist(rounds);
  const declared = new Set((side === 'DEFENDER' ? cl.defender_links : cl.challenger_links).map(l => l.id.toUpperCase()));
  if (declared.size === 0 || (side === 'CHALLENGER' && !hasDeclaredChallengerChain(rounds))) return null;
  const links = new Map<number, Set<string>>();
  for (const c of cl.collisions || []) {
    const id = c.target_side === side ? String((side === 'DEFENDER' ? c.def_link : c.chal_link) || '').trim().toUpperCase() : '';
    if (id && Number.isInteger(c.premise) && c.premise >= 1) links.set(c.premise, (links.get(c.premise) || new Set()).add(id));
  }
  // A gloss may stand between the number and its mark, as in the head of a narrowing; a round tag there quotes the other side.
  const headRe = new RegExp(`^(?:LINK\\s+(\\d+)|(?:LINK\\s+)?${p}(\\d+))((?:\\s*(?:\\[[^\\]\\n]*\\]|\\([^)\\n]*\\)))*)\\s*(?:(?::|\\.|--|\\u2014|\\u2013)\\s*(.*)|$)`, 'i');
  let byPremise = false;
  forEachOwnRoundLine(rounds, side, (line, _clean, rk) => {
    const m = rk === (side === 'DEFENDER' ? 'CR4' : 'DR4') ? line.match(headRe) : null;
    if (!m || /\[\s*[CD]R[1-4]\s*\]/i.test(m[3]) || /^\[\s*[CD]R[1-4]\s*\]/i.test(m[4] || '')) return;
    const num = m[1] ? premiseOfHead(m[3], Number(m[1])) : Number(m[2]);
    if (links.has(num) && !declared.has(`${p}${num}`)) byPremise = true;
  });
  if (!byPremise) return null;
  return new Map([...links].filter(([, ids]) => ids.size === 1).map(([n, ids]) => [n, [...ids][0]]));
}

/**
 * Hotfix 13 (`WALL-16338 B8` / `A6` + `WALL-16406 N1/ADD 2`) + `WALL-20101 B` + `WALL-20227 #2` / `WALL-20282` / `WALL-20283 #1` / `WALL-20296 C`:
 * deterministically extracts link IDs (`D<k>`, `C<k>`, or `CK`) that a side explicitly headed
 * `LINK <k>: NARROWED TO:` / `D<k>: NARROWED TO:` / `C<k>: NARROWED TO:` / `CK: NARROWED TO:`
 * (including period forms `C1. NARROWED TO` / `D1. NARROWED TO`) in its own rounds.
 * When Challenger declared a `[DR1]` chain, `LINK <n>` in `DR3`/`DR4` carries through premise `n`
 * (`[premise m]` first) to the link that premise aims at by the collision map (a premise with no
 * target gives no link). In the Close round (`CR4`/`DR4`), a named `D<n>`/`C<n>` narrowing whose
 * kept words match an R3 narrowed `LINK <k>` block holds that R3 block's resolved link only
 * (preventing one narrowed block from lighting up two links); 3-or-4-word containment counts only
 * when it is the single match in that round; a same-index (`k === n`) paraphrase sharing >= 3
 * distinct non-stopword content words resolves only when it shares strictly more content words
 * with R3 `LINK n` than with its own Round 1 link `D<n>`/`C<n>` and no other R3 block ties or
 * beats it (ties emit a trace line and keep the literal heading); and an unmapped R3 match emits
 * a trace line so no narrowing disappears silently.
 */
export function extractDeclaredNarrowedLinkIds(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
): Set<string> {
  const out = new Set<string>();
  const sidePrefix = side === 'DEFENDER' ? 'D' : 'C';
  const linkRoundKey = side === 'DEFENDER' ? 'CR3' : 'DR3';
  const closeRoundKey = side === 'DEFENDER' ? 'CR4' : 'DR4';
  const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
  const narrowedHeadRe = new RegExp(
    `^(?:LINK\\s+(\\d+)|(?:LINK\\s+)?(${sidePrefix}(?:\\d+|K)))\\.?((?:\\s*(?:\\[[^\\]\\n]*\\]|\\([^)\\n]*\\)))*)\\s*(?::|\\.(?:\\s*(?::|--|\\u2014|\\u2013))?|--|\\u2014|\\u2013)\\s*NARROWED\\s+TO\\b(.*)`,
    'i',
  );
  const closeNumRe = new RegExp(`^${sidePrefix}(\\d+)$`);
  const chalDeclared = side === 'CHALLENGER' && hasDeclaredChallengerChain(rounds);
  const chalPremMap = chalDeclared ? challengerPremiseMapForRounds(rounds) : null;
  const r3Narrowed: Array<{ linkNum: number; resolvedId: string | null; keptNorm: string }> = [];
  let r1ClaimMap: Map<string, string> | null = null;
  const getRound1LinkMap = (): Map<string, string> => {
    if (r1ClaimMap === null) {
      r1ClaimMap = new Map<string, string>();
      const cl = extractCanonicalChecklist(rounds);
      const list = side === 'DEFENDER' ? cl.defender_links : cl.challenger_links;
      for (const item of list || []) {
        const idUp = String(item.id || '').trim().toUpperCase();
        if (idUp) r1ClaimMap.set(idUp, item.claim || '');
      }
    }
    return r1ClaimMap;
  };
  const getRound1LinkClaim = (linkId: string): string => getRound1LinkMap().get(linkId) || '';
  const closeByPremise = closeHeadsByPremise(rounds, side);
  const sharedWithClaim = (keptNorm: string, id: string): number =>
    narrowedSharedContentWordCount(keptNorm, normalizeNarrowedKeptWords(getRound1LinkClaim(id)));
  /**
   * Walls 20663 D, 20705 to 20707: in a close that counts by the premises, a head `C<n>` or `LINK <n>` falls on the one
   * link of premise n. Where the link of that number is the same link, both ways of counting agree. Where they differ,
   * the head falls on the keystone only when the kept words are the keystone's own, never by the number alone.
   */
  const addByPremise = (byPremise: ReadonlyMap<number, string>, num: number, keptNorm: string): void => {
    const link = byPremise.get(num);
    const named = `${sidePrefix}${num}`;
    const cl = extractCanonicalChecklist(rounds);
    const own = side === 'DEFENDER' ? cl.defender_links : cl.challenger_links;
    const isKeystone = link !== undefined && link === own.find(l => l.is_keystone)?.id.toUpperCase();
    const shared = link && isKeystone && link !== named ? sharedWithClaim(keptNorm, link) : 0;
    if (link && (link === named || !isKeystone || (shared >= 3 && shared > sharedWithClaim(keptNorm, named)))) {
      out.add(link);
    } else {
      console.log(`[verdict_ledger] CLOSE_HEAD_BY_PREMISE_HOLDS_NO_LINK side=${side} close_heading=${named} link=${link || 'none'} kept="${keptNorm}"`);
    }
  };
  forEachOwnRoundLine(rounds, side, (headingStripped, clean, rk) => {
    const m = headingStripped.match(narrowedHeadRe);
    if (!m) return;
    const beforeMatch = clean.slice(0, clean.search(/NARROWED\s+TO/i));
    if (oppTagRe.test(beforeMatch)) return;
    const keptNorm = normalizeNarrowedKeptWords(m[4]);
    if (m[2]) {
      const named = m[2].toUpperCase();
      const numMatch = rk === closeRoundKey ? named.match(closeNumRe) : null;
      if (numMatch && keptNorm && r3Narrowed.length > 0) {
        const closeNum = Number(numMatch[1]);
        const matches = r3Narrowed
          .map(rec => ({ rec, kind: narrowedKeptWordsMatchKind(keptNorm, rec.keptNorm) }))
          .filter(
            (x): x is { rec: { linkNum: number; resolvedId: string | null; keptNorm: string }; kind: NarrowedMatchKind } =>
              x.kind !== null,
          );
        let chosen: { linkNum: number; resolvedId: string | null; keptNorm: string } | undefined;
        if (matches.length > 0) {
          const strongMatches = matches.filter(x => x.kind !== 'contain_short');
          if (strongMatches.length > 0) {
            const sameNum = strongMatches.filter(x => x.rec.linkNum === closeNum);
            const pool = sameNum.length > 0 ? sameNum : strongMatches;
            const uniqueIds = new Set(pool.map(x => x.rec.resolvedId));
            if (uniqueIds.size === 1) chosen = pool[0].rec;
          } else if (matches.length === 1) {
            // WALL-20283 #1(a): 3-or-4-word containment counts ONLY when it is the sole match in that round.
            chosen = matches[0].rec;
          }
        } else {
          // #7577 + WALL-20296 C: Same-index (k === n) Close paraphrase resolves to R3 LINK n ONLY when
          // r3Overlap >= 3, r3Overlap > r1Overlap (strictly more shared content words than with Round 1 link),
          // and no other R3 block has >= r3Overlap. A tie with Round 1 emits a trace line and keeps literal heading.
          const sameNumR3 = r3Narrowed.filter(rec => rec.linkNum === closeNum);
          if (sameNumR3.length === 1) {
            const cand = sameNumR3[0];
            const r3Overlap = narrowedSharedContentWordCount(keptNorm, cand.keptNorm);
            if (r3Overlap >= 3) {
              const otherBeatsOrTies = r3Narrowed.some(
                rec => rec !== cand && narrowedSharedContentWordCount(keptNorm, rec.keptNorm) >= r3Overlap,
              );
              if (!otherBeatsOrTies) {
                if (cand.resolvedId === named) {
                  chosen = cand;
                } else {
                  const r1Claim = getRound1LinkClaim(named);
                  const r1Overlap = r1Claim
                    ? narrowedSharedContentWordCount(keptNorm, normalizeNarrowedKeptWords(r1Claim))
                    : 0;
                  if (r3Overlap > r1Overlap) {
                    chosen = cand;
                  } else if (r3Overlap === r1Overlap) {
                    console.log(
                      `[verdict_ledger] NARROWED_PARAPHRASE_TIE side=${side} close_round=${rk} close_heading=${named} r3_round=${linkRoundKey} r3_link=LINK ${cand.linkNum} r3_overlap=${r3Overlap} r1_overlap=${r1Overlap} kept="${keptNorm}"`,
                    );
                  }
                }
              }
            }
          }
        }
        if (chosen) {
          if (chosen.resolvedId) {
            out.add(chosen.resolvedId);
          } else {
            // WALL-20283 #1(b): record one trace line when a matched R3 block belongs to an unmapped premise.
            console.log(
              `[verdict_ledger] NARROWED_UNMAPPED_PREMISE side=${side} close_round=${rk} close_heading=${named} r3_round=${linkRoundKey} r3_link=LINK ${chosen.linkNum} kept="${keptNorm}"`,
            );
          }
          return;
        }
      }
      if (numMatch && closeByPremise) {
        addByPremise(closeByPremise, Number(numMatch[1]), keptNorm);
        return;
      }
      // Wall 20453, 3: a close can keep the numbers of [DR3], which follow the pressed premises, while the
      // declared chain has other numbers. Then `C<n>` in the close is not link C<n>. It is read by the premise
      // map only where the kept words say the same: at least three content words of that other link's Round 1
      // claim, and more than of the claim of C<n>.
      const byPremise = numMatch && keptNorm ? chalPremMap?.get(Number(numMatch[1]))?.toUpperCase() : undefined;
      if (byPremise && byPremise !== named && getRound1LinkMap().has(byPremise)) {
        const other = sharedWithClaim(keptNorm, byPremise);
        if (other >= 3 && other > sharedWithClaim(keptNorm, named)) {
          out.add(byPremise);
          return;
        }
      }
      out.add(named);
      return;
    }
    const linkNum = Number(m[1]);
    let resolved: string | null = null;
    if (side === 'DEFENDER' || chalDeclared) {
      // WALL-20324 B, WALL-20717 E 1: where a LINK head explicitly names "chain C<n>" or "chain D<n>" of its own side
      // and that link was declared in Round 1, take that declared link before the premise map or the number.
      resolved = chainLinkOfHead(headingStripped, side, getRound1LinkMap());
    }
    if (!resolved && rk === closeRoundKey && closeByPremise) {
      addByPremise(closeByPremise, premiseOfHead(m[3], linkNum), keptNorm);
      return;
    }
    if (!resolved) {
      resolved = ownLinkId(side, linkNum, m[3], {
        chalDeclaredInDr1: chalDeclared,
        premiseToLink: chalPremMap,
        roundKey: rk,
      });
    }
    if (rk === linkRoundKey) {
      r3Narrowed.push({ linkNum, resolvedId: resolved, keptNorm });
    }
    if (resolved) out.add(resolved);
  });
  return out;
}

/**
 * Numeric wrapper around `ownLinkId` (returns `number` for `D<n>`/`C<n>`, `null` for `CK` or unmapped).
 * When `chalDeclaredInDr1` is true, carries `LINK <n>` (`[premise m]` first) through `premiseToLink`
 * (returning `null` when the premise has no target).
 */
export function ownLinkNum(
  side: LedgerSide,
  linkNum: number,
  annotRaw: string | undefined,
  chalDeclaredInDr1 = false,
  premiseToLink?: ReadonlyMap<number, string> | null,
): number | null {
  const id = ownLinkId(side, linkNum, annotRaw, { chalDeclaredInDr1, premiseToLink });
  if (!id) return null;
  const m = id.match(/^[DC](\d+)$/i);
  return m ? Number(m[1]) : null;
}

/** Every line of a side's own later rounds that is its own speech: no opponent section, no quoted line. */
function forEachOwnRoundLine(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
  visit: (headingStripped: string, clean: string, roundKey: string) => void,
): void {
  const chalDeclared = side === 'CHALLENGER' && hasDeclaredChallengerChain(rounds);
  const roundKeys = side === 'DEFENDER' ? ['CR2', 'CR3', 'CR4'] : chalDeclared ? ['DR2', 'DR3', 'DR4'] : ['DR3', 'DR4'];
  const skipHeadingRe =
    /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS)\b/i;
  const ownStructuralHeadingRe =
    /^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES)\b/i;

  for (const rk of roundKeys) {
    const raw = String(rounds[rk] || '');
    if (!raw.trim()) continue;
    let inExcludedSection = false;
    for (const rawLine of raw.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = rawLine.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      const isExcludedHeading = skipHeadingRe.test(headingStripped);
      const isQuotedOrOpponentRef =
        /^[-*\u2022>"'\u201c]/.test(trimmed) ||
        /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean) ||
        /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(clean);
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inExcludedSection = isExcludedHeading;
        if (inExcludedSection) continue;
      } else if (isExcludedHeading) {
        inExcludedSection = true;
        continue;
      } else if (
        inExcludedSection &&
        !isQuotedOrOpponentRef &&
        (ownStructuralHeadingRe.test(clean) || isPressListHeadingLine(clean, { lister: 'ANY' }))
      ) {
        inExcludedSection = false;
      }
      if (inExcludedSection) continue;
      if (/^[-*\u2022>\s]*["'\u201c]/.test(trimmed)) continue;
      if (/^(?:[-*\u2022>\s]*)?(?:G(?:\d+|\+)\s*)?\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean)) continue;
      if (/^SUPPORTS\s*:/i.test(headingStripped)) continue;
      visit(headingStripped, clean, rk);
    }
  }
}

const OWN_NUMERIC_LINK_HEAD_RE =
  /^LINK\s+(\d+)((?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))*)\s*(?::|--|\u2014|\u2013|$)/i;

/** Exact approved header for the Challenger block-to-link label map (`WALL-20138 #2`). */
export const CHALLENGER_LABEL_MAP_INTRO =
  "THE CHALLENGER'S BLOCKS AND THEIR CHAIN LINKS. The number in a LINK n heading of [DR3] or [DR4] is not always the number of a [DR1] chain link. Each line below names only which [DR1] chain link that heading maps to; it is a label map, not a grade on the block or the link.";

export interface ChallengerLabelMapRow {
  round: 'DR3' | 'DR4';
  linkNum: number;
  usedPremise: number | null;
  targetId: string | null;
  usedFallback: boolean;
  line: string;
}

/**
 * Resolves every numeric `LINK n` heading in `[DR3]` and `[DR4]` when a Challenger `[DR1]` chain is
 * declared, using the exact single resolver the engine counts with (`forEachOwnRoundLine`,
 * `OWN_NUMERIC_LINK_HEAD_RE`, `hasDeclaredChallengerChain`, `challengerPremiseMapForRounds`,
 * `ownLinkId`, and `checklist.fallback_target_notes`), per `WALL-20138 #2` and `WALL-20143` 1-4:
 * - Ruling 1: `ownLinkId` itself is unchanged; an id outside the declared `[DR1]` chain prints `no chain link`.
 * - Ruling 2 (Option A): `[premise m]` prints only when the premise number `m` used by the resolver
 *   differs from `n`; combines with the fallback suffix or `no chain link` when both apply.
 * - Ruling 3: `CK` prints where `ownLinkId` returns `CK` and `CK` is in the declared chain.
 * - Ruling 4: identical rendered rows in one round print once; `[DR3]` and `[DR4]` are never joined.
 */
export function resolveChallengerLabelMapRows(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): ChallengerLabelMapRow[] {
  if (!hasDeclaredChallengerChain(rounds)) return [];
  const cl = checklist || extractCanonicalChecklist(rounds);
  const premMap = challengerPremiseMapForRounds(rounds, cl);
  const chalIdSet = new Set(
    (cl.challenger_links || [])
      .map(l => String(l.id || '').trim().toUpperCase())
      .filter(Boolean),
  );
  const fallbackPrems = new Set<number>();
  if (premMap !== null) {
    for (const note of cl.fallback_target_notes || []) {
      const nm = String(note || '').match(/\bCR3\s+premise\s+(\d+)\b/i);
      if (nm) fallbackPrems.add(Number(nm[1]));
    }
  }

  const rows: ChallengerLabelMapRow[] = [];
  const seenLines = new Set<string>();
  forEachOwnRoundLine(rounds, 'CHALLENGER', (line, _clean, rk) => {
    if (rk !== 'DR3' && rk !== 'DR4') return;
    const lm = line.match(OWN_NUMERIC_LINK_HEAD_RE);
    if (!lm) return;
    const linkNum = Number(lm[1]);
    const annotRaw = lm[2];
    const resolvedRaw = ownLinkId('CHALLENGER', linkNum, annotRaw, {
      chalDeclaredInDr1: true,
      premiseToLink: premMap,
      roundKey: rk,
    });
    const targetId = resolvedRaw && chalIdSet.has(resolvedRaw) ? resolvedRaw : null;

    let usedPremise: number | null = null;
    if (premMap !== null) {
      const pm = (annotRaw || '').trim().match(/\bpremise\s+(\d+)\b/i);
      const parsedPrem = pm ? Number(pm[1]) : NaN;
      usedPremise =
        Number.isInteger(parsedPrem) && parsedPrem >= 1 && parsedPrem <= 12
          ? parsedPrem
          : linkNum;
    }

    const showPremiseBracket = usedPremise !== null && usedPremise !== linkNum;
    const usedFallback = Boolean(targetId && usedPremise !== null && fallbackPrems.has(usedPremise));
    const head = `[${rk}] LINK ${linkNum}${showPremiseBracket ? ` [premise ${usedPremise}]` : ''}`;
    const rendered = !targetId
      ? `${head}: no chain link`
      : usedFallback
        ? `${head}: ${targetId} (by the engine's fallback; [CR3] premise ${usedPremise} named no link)`
        : `${head}: ${targetId}`;

    if (seenLines.has(rendered)) return;
    seenLines.add(rendered);
    rows.push({
      round: rk,
      linkNum,
      usedPremise,
      targetId,
      usedFallback,
      line: rendered,
    });
  });
  return rows;
}

/**
 * Formats the Challenger block-to-link label map (`WALL-20138 #2` + `WALL-20143`).
 * Returns `''` (0-byte diff) unless a Challenger chain is declared AND at least one numeric
 * `LINK n` heading stands in `[DR3]` or `[DR4]`.
 */
export function formatChallengerLabelMapBlock(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): string {
  const rows = resolveChallengerLabelMapRows(rounds, checklist);
  if (rows.length === 0) return '';
  return [CHALLENGER_LABEL_MAP_INTRO, ...rows.map(r => r.line)].join('\n');
}

/**
 * The last round in which a side has a heading or line for each of its links, read by the finder of
 * `extractDeclaredNarrowedLinkIds` (same rounds, same numbers, same lines left out).
 */
export function findLastRoundOfOwnLinks(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
): Map<string, number> {
  const out = new Map<string, number>();
  const p = side === 'DEFENDER' ? 'D' : 'C';
  const linkHeadRe = OWN_NUMERIC_LINK_HEAD_RE;
  const ownIdsRe = new RegExp(
    `^(?:(?:LINK|Link|link)\\s+)?${p}(?:\\d+|K)\\b(?:\\s*(?:,|and|&|to|through|-|\\u2013)\\s*(?:and\\s+)?(?:(?:LINK|Link|link)\\s+)?${p}(?:\\d+|K)\\b)*`,
  );
  // "D1: [DR2] ..." and "D1: "..."" list the other side's words under this side's link.
  const otherSpeechRe = /^\s*(?:of\s+)?(?:[:.]|--|\u2014|\u2013)?\s*\[\s*(?:CR|DR)[1-4]\s*\]/i;
  const chalDeclaredLast = side === 'CHALLENGER' && hasDeclaredChallengerChain(rounds);
  const chalPremMapLast = chalDeclaredLast ? challengerPremiseMapForRounds(rounds) : null;
  const closeByPremise = closeHeadsByPremise(rounds, side);
  const checklist = side === 'DEFENDER' || chalDeclaredLast ? extractCanonicalChecklist(rounds) : null;
  const declared = new Set((checklist ? (side === 'DEFENDER' ? checklist.defender_links : checklist.challenger_links) : []).map(l => l.id.toUpperCase()));
  forEachOwnRoundLine(rounds, side, (line, _clean, rk) => {
    const n = Number(rk[2]);
    const lm = line.match(linkHeadRe);
    if (lm) {
      const resolved =
        chainLinkOfHead(line, side, declared) ||
        (n === 4 && closeByPremise
          ? closeByPremise.get(premiseOfHead(lm[2], Number(lm[1])))
          : ownLinkId(side, Number(lm[1]), lm[2], {
              chalDeclaredInDr1: chalDeclaredLast,
              premiseToLink: chalPremMapLast,
              roundKey: rk,
            }));
      if (resolved) out.set(resolved, n);
      return;
    }
    const im = line.match(ownIdsRe);
    if (!im || otherSpeechRe.test(line.slice(im[0].length))) return;
    const ids = im[0].match(new RegExp(`${p}(?:\\d+|K)`, 'g')) || [];
    const spoken = (id: string): void => {
      const link = n === 4 && closeByPremise && /\d$/.test(id) ? closeByPremise.get(Number(id.slice(1))) : id;
      if (link) out.set(link, n);
    };
    ids.forEach(spoken);
    const range = im[0].match(new RegExp(`^${p}(\\d+)\\s*(?:to|through|-|\\u2013)\\s*${p}(\\d+)$`, 'i'));
    if (range) for (let k = Number(range[1]); k <= Math.min(Number(range[2]), 12); k++) spoken(`${p}${k}`);
  });
  return out;
}

/**
 * Step 2 Mechanical Validator BEFORE any `BROKEN` counts (`v0.73.1`, `WALL-16021..16031`, `audit 48597`):
 * verifies fail-closed enums, 80-book 1611 KJV exactness (with engine-fault separation),
 * Operator Ruling #2 strict `[L1] === pressed_verse`, answer-block quote presence (markdown-normalized,
 * rejecting fabricated/conclusion-only quotes), single definition of `UNANSWERED` (with empty-block backing),
 * all 4 structured parts, declared link IDs, and side-scoped `decidingRefs` non-contradiction.
 */
export interface ValidateLedgerOptions {
  /** Draft 11 Part Three #22: check every KJV verse quoted in a STANDS link/collision against kjv_verses. */
  checkStandsKjv?: boolean;
  /** Draft 11 V3 / Part Three #21: flag omitted checklist items so they go to Step-2 retry once. */
  requireAllChecklistItems?: boolean;
  /** Commit 8 Draft 7 s3: hydrated 1611 KJV verse texts keyed by canonical ref (for `words` / `missed_half`). */
  kjvTextByRef?: Map<string, string> | Record<string, string>;
}

/**
 * A press left undecided without its ground is asked for once, and then stands as cast. So where a later correction
 * leaves the grade of that press as it was, the ground that is missing there refuses no correction of another item. A
 * correction that itself leaves the press undecided without a ground is refused as before: `corrected` names the items
 * that the correction rewrites, where it can rewrite one and keep its grade. No grade is changed here.
 */
export function pressStandsAsCast(d: LedgerDefect, before: VerdictLedger, after: VerdictLedger, corrected?: { idKey: string }[]): boolean {
  if (!isUndecidedPressesReturnDefect(d)) return false;
  // A case that is not named is asked for, and refuses no change of a grade, also where the correction itself leaves the press undecided.
  if (isOpenCaseReturnDefect(d)) return true;
  if (corrected?.some(c => c.idKey === d.item_id.trim().toUpperCase())) return false;
  const gradeIn = (l: VerdictLedger): string | undefined =>
    (l.collisions || []).find(c => c.id.trim().toUpperCase() === d.item_id.trim().toUpperCase())?.grade;
  return gradeIn(before) !== undefined && gradeIn(before) === gradeIn(after);
}

export function isWeighFirstFormDefect(d: { code?: string } | null | undefined): boolean {
  const c = d?.code;
  return (
    c === 'WEIGH_FIRST_ROWS_NOT_ANSWERED' ||
    c === 'WEIGH_FIRST_RULING_GRADE_DIFFER' ||
    c === 'CIRCULAR_GROUND_NOT_QUOTED' ||
    c === 'OVERRIDE_GROUND_NOT_SHOWN' ||
    c === 'OTHER_LINK_NOT_NAMED' ||
    c === 'ROWS_NOT_WEIGHED' ||
    c === 'SILENCE_IS_THE_ONLY_GROUND'
  );
}

export function parseMeaningsField(raw: unknown): LedgerMeaningEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: LedgerMeaningEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const it = item as Record<string, unknown>;
    const sideRaw = String(it.side ?? '').trim().toUpperCase();
    const side: LedgerSide | null =
      sideRaw === 'DEFENDER' || sideRaw === 'DEFENSE'
        ? 'DEFENDER'
        : sideRaw === 'CHALLENGER' || sideRaw === 'CHALLENGE'
          ? 'CHALLENGER'
          : null;
    if (!side) continue;
    const meaning = typeof it.meaning === 'string' ? it.meaning.trim() : '';
    const laid = Array.isArray(it.laid)
      ? it.laid
          .filter((x): x is string => typeof x === 'string')
          .map(x => x.trim())
          .filter(Boolean)
      : undefined;
    const rulingNorm = String(it.ruling ?? '')
      .trim()
      .toUpperCase()
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ');
    const ruling: MeaningRuling | undefined =
      rulingNorm === 'AGREES' || rulingNorm === 'RULED AGAINST' || rulingNorm === 'UNFOOTED'
        ? (rulingNorm as MeaningRuling)
        : undefined;
    out.push({
      side,
      meaning,
      ...(laid && laid.length > 0 ? { laid } : {}),
      ...(ruling ? { ruling } : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

export function parseRowsAnsweredField(raw: unknown): LedgerRowAnsweredEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: LedgerRowAnsweredEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const it = item as Record<string, unknown>;
    const rows = Array.isArray(it.rows)
      ? it.rows
          .filter((x): x is string => typeof x === 'string')
          .map(x => x.trim())
          .filter(Boolean)
      : typeof it.rows === 'string' && it.rows.trim()
        ? [it.rows.trim()]
        : [];
    const words = typeof it.words === 'string' ? it.words.trim() : '';
    const answer = typeof it.answer === 'string' ? it.answer.trim() : '';
    if (rows.length === 0 && !words && !answer) continue;
    out.push({ rows, words, answer });
  }
  return out.length > 0 ? out : undefined;
}

export function normalizeKjvWordsForSubstring(s: string): string {
  return String(s || '')
    .replace(/\[([^\]:]+)\]/g, '$1')
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^a-z0-9'\s]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function isNonTrivialWordsQuote(words: string): boolean {
  const norm = normalizeKjvWordsForSubstring(words);
  if (!norm || norm.length < 8) return false;
  return norm.split(' ').filter(Boolean).length >= 2;
}

function canonKjvRefKey(r: { book: string; chapter: number; verse: number }): string {
  const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
  return `${b} ${r.chapter}:${r.verse}`;
}

export function findVerseTextForRef(
  refStr: string,
  rounds: Record<string, string | null | undefined>,
  kjvTextByRef?: Map<string, string> | Record<string, string>,
): string | null {
  const refTrim = String(refStr || '').trim();
  if (!refTrim) return null;
  const parsedRefs = extractAllCanonicalKjvRefs(refTrim);
  const refCanon = parsedRefs.length > 0 ? canonKjvRefKey(parsedRefs[0]) : refTrim;
  const refLower = refCanon.toLowerCase();
  const refNorm = normVerseRef(refCanon);

  if (kjvTextByRef) {
    if (kjvTextByRef instanceof Map) {
      for (const [k, v] of kjvTextByRef.entries()) {
        if (!v) continue;
        const kl = String(k).trim().toLowerCase();
        if (kl === refLower || (refNorm && normVerseRef(k) === refNorm)) return v;
      }
    } else {
      for (const [k, v] of Object.entries(kjvTextByRef)) {
        if (!v) continue;
        const kl = String(k).trim().toLowerCase();
        if (kl === refLower || (refNorm && normVerseRef(k) === refNorm)) return v;
      }
    }
  }

  // Fallback for offline fixtures without hydrated kjvTextByRef: collect adjacent quoted text from rounds.
  const roundQuotes: string[] = [];
  for (const text of Object.values(rounds || {})) {
    if (!text) continue;
    const refsInText = extractAllCanonicalKjvRefs(text);
    const allRefStrings = refsInText.map(r => `${r.book} ${r.chapter}:${r.verse}`);
    const matching = refsInText.filter(r => canonKjvRefKey(r).toLowerCase() === refLower);
    for (const m of matching) {
      const q = extractAdjacentQuoteForRef(text, `${m.book} ${m.chapter}:${m.verse}`, allRefStrings);
      if (q && q.trim()) roundQuotes.push(q.trim());
    }
  }
  return roundQuotes.length > 0 ? roundQuotes.join(' ') : null;
}

function isMeaningNotShown(entry: LedgerMeaningEntry | undefined): boolean {
  if (!entry) return false;
  return /^NOT\s+SHOWN$/i.test(String(entry.meaning || '').trim());
}

function checkRowsAnsweredForSide(
  rowsAnswered: LedgerRowAnsweredEntry[] | undefined,
  printedRows: string[],
  side: LedgerSide,
  pressedLabel: string,
  rounds: Record<string, string | null | undefined>,
  kjvTextByRef?: Map<string, string> | Record<string, string>,
): { ok: boolean; reason: string } {
  if (printedRows.length === 0) return { ok: true, reason: '' };
  const canonicalizePrintedRef = (raw: string): string => {
    const parsed = extractAllCanonicalKjvRefs(raw);
    return parsed.length > 0 ? canonKjvRefKey(parsed[0]) : raw.trim();
  };
  const printedLower = new Set(printedRows.map(r => canonicalizePrintedRef(r).toLowerCase()));
  const covered = new Set<string>();
  const wordsFaults: string[] = [];
  const answerFaults: string[] = [];

  for (const entry of rowsAnswered || []) {
    const entryPrinted: string[] = [];
    const seenEntry = new Set<string>();
    for (const rawRow of entry.rows || []) {
      // s3.5: non-ref [L2] words are ignored and never marked as rows not laid.
      for (const r of extractAllCanonicalKjvRefs(rawRow)) {
        const c = canonKjvRefKey(r);
        const k = c.toLowerCase();
        if (printedLower.has(k) && !seenEntry.has(k)) {
          seenEntry.add(k);
          entryPrinted.push(c);
        }
      }
    }
    if (entryPrinted.length === 0) continue;

    if (!entry.answer || !entry.answer.trim()) {
      answerFaults.push(`empty answer for ${entryPrinted.join(', ')}`);
      continue;
    }

    const wordsRaw = String(entry.words || '').trim();
    if (!isNonTrivialWordsQuote(wordsRaw)) {
      wordsFaults.push(
        `words "${wordsRaw}" for [${entryPrinted.join(', ')}] must quote >=2 words (>=8 chars) from a printed row in that entry`,
      );
      continue;
    }

    const normWords = normalizeKjvWordsForSubstring(wordsRaw);
    const availableTexts: string[] = [];
    for (const ref of entryPrinted) {
      const txt = findVerseTextForRef(ref, rounds, kjvTextByRef);
      if (txt) availableTexts.push(txt);
    }
    if (availableTexts.length > 0) {
      const matched = availableTexts.some(t => normalizeKjvWordsForSubstring(t).includes(normWords));
      if (!matched) {
        wordsFaults.push(`words "${wordsRaw}" not found in printed row(s) [${entryPrinted.join(', ')}]`);
        continue;
      }
    }

    for (const ref of entryPrinted) {
      covered.add(ref.toLowerCase());
    }
  }

  const missing = printedRows.filter(r => !covered.has(canonicalizePrintedRef(r).toLowerCase()));
  if (missing.length === 0 && wordsFaults.length === 0 && answerFaults.length === 0) {
    return { ok: true, reason: '' };
  }
  const parts: string[] = [];
  if (missing.length > 0) {
    parts.push(`rows_answered leaves ${side} printed row(s) unanswered at ${pressedLabel}: ${missing.join(', ')}`);
  }
  if (wordsFaults.length > 0) parts.push(wordsFaults.join('; '));
  if (answerFaults.length > 0) parts.push(answerFaults.join('; '));
  return { ok: false, reason: `${parts.join('; ')}. Printed ${side} rows: ${printedRows.join(', ')}.` };
}

/**
 * Commit 8 Draft 7 (`be9f32056` s3.2-3.3, #5992/#5993): form-only validation on EVERY collision.
 * Emits ONLY non-disqualifying `WEIGH_FIRST_ROWS_NOT_ANSWERED` / `WEIGH_FIRST_RULING_GRADE_DIFFER`.
 */
export function validateWeighFirstCollision(
  c: LedgerCollisionEntry,
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
  kjvTextByRef?: Map<string, string> | Record<string, string>,
): LedgerDefect[] {
  const out: LedgerDefect[] = [];
  const cCl = (checklist?.collisions || []).find(x => x.id.trim().toUpperCase() === c.id.trim().toUpperCase());
  const pressedVerse = String(cCl?.verses?.length ? cCl.verses.join('; ') : c.pressed_verse || c.verse || '').trim();
  const pressedLabel = String(c.verse || c.pressed_verse || '').trim() || pressedVerse;

  const defMeta = extractLaidRowsAtVerse(rounds, 'DEFENDER', pressedVerse);
  const chalMeta = extractLaidRowsAtVerse(rounds, 'CHALLENGER', pressedVerse);
  const defPrinted = Array.isArray(cCl?.defender_laid_rows) ? cCl!.defender_laid_rows : defMeta.laid;
  const chalPrinted = Array.isArray(cCl?.challenger_laid_rows) ? cCl!.challenger_laid_rows : chalMeta.laid;

  const meanings = c.meanings || [];
  const defEntry = meanings.find(m => m.side === 'DEFENDER');
  const chalEntry = meanings.find(m => m.side === 'CHALLENGER');
  const rulingDiffParts: string[] = [];

  if (!defEntry) rulingDiffParts.push(`meanings missing DEFENDER entry at ${pressedLabel}`);
  if (!chalEntry) rulingDiffParts.push(`meanings missing CHALLENGER entry at ${pressedLabel}`);

  const checkMeaningEntry = (
    entry: LedgerMeaningEntry | undefined,
    side: LedgerSide,
    printed: string[],
    meta: { has_answer_block: boolean; has_press_line: boolean },
  ) => {
    if (!entry) return;
    if (isMeaningNotShown(entry)) {
      if (printed.length > 0 || meta.has_answer_block || meta.has_press_line) {
        rulingDiffParts.push(`${side} laid an answer or press line at ${pressedLabel}; meaning cannot be NOT SHOWN`);
      }
      return;
    }
    if (!entry.meaning || !entry.meaning.trim()) {
      rulingDiffParts.push(`${side} meaning is empty at ${pressedLabel}`);
    }
    if (!entry.ruling) {
      rulingDiffParts.push(`${side} meaning missing valid ruling (AGREES | RULED AGAINST | UNFOOTED) at ${pressedLabel}`);
    }
  };
  checkMeaningEntry(defEntry, 'DEFENDER', defPrinted, defMeta);
  checkMeaningEntry(chalEntry, 'CHALLENGER', chalPrinted, chalMeta);

  if (defEntry?.ruling === 'AGREES' && chalEntry?.ruling === 'AGREES' && !String(c.both_agree || '').trim()) {
    rulingDiffParts.push(`both meanings are AGREES at ${pressedLabel} but both_agree is empty`);
  }

  // s3.2 + s3.5: rows_answered check for any side ruled RULED AGAINST or UNFOOTED (when printedRows > 0).
  // Pressed verse itself counts as [L1] + any printed [L3] row = >=2 lower layers; 0 printed rows -> nothing goes back.
  const rowsNotAnsParts: string[] = [];
  for (const [side, entry, printed] of [
    ['DEFENDER', defEntry, defPrinted] as const,
    ['CHALLENGER', chalEntry, chalPrinted] as const,
  ]) {
    if (!entry || isMeaningNotShown(entry)) continue;
    if (entry.ruling === 'RULED AGAINST' || entry.ruling === 'UNFOOTED') {
      const rc = checkRowsAnsweredForSide(c.rows_answered, printed, side, pressedLabel, rounds, kjvTextByRef);
      if (!rc.ok) rowsNotAnsParts.push(rc.reason);
    }
  }
  if (rowsNotAnsParts.length > 0) {
    out.push({
      item_id: c.id,
      code: 'WEIGH_FIRST_ROWS_NOT_ANSWERED',
      reason: rowsNotAnsParts.join(' '),
    });
  }

  // s3.3: ruling-vs-grade agreement (skipped if the relevant side is NOT SHOWN).
  const defNotShown = isMeaningNotShown(defEntry);
  const chalNotShown = isMeaningNotShown(chalEntry);
  const ownSide: 'DEFENDER' | 'CHALLENGER' | 'BOTH' =
    c.def_link && !c.chal_link ? 'DEFENDER' : c.chal_link && !c.def_link ? 'CHALLENGER' : 'BOTH';
  const ownNotShown =
    ownSide === 'DEFENDER' ? defNotShown : ownSide === 'CHALLENGER' ? chalNotShown : defNotShown || chalNotShown;

  if (c.grade === 'DEFENDER_LINK_BROKEN') {
    if (!defNotShown && defEntry && defEntry.ruling !== 'RULED AGAINST') {
      rulingDiffParts.push(`DEFENDER_LINK_BROKEN requires DEFENDER ruling RULED AGAINST (got ${defEntry.ruling || 'none'})`);
    }
  } else if (c.grade === 'CHALLENGER_LINK_BROKEN') {
    if (!chalNotShown && chalEntry && chalEntry.ruling !== 'RULED AGAINST') {
      rulingDiffParts.push(
        `CHALLENGER_LINK_BROKEN requires CHALLENGER ruling RULED AGAINST (got ${chalEntry.ruling || 'none'})`,
      );
    }
  } else if (c.grade === 'UNDERDETERMINED') {
    if (!ownNotShown && defEntry && chalEntry) {
      const bothAgrees = defEntry.ruling === 'AGREES' && chalEntry.ruling === 'AGREES';
      const ownUnfooted =
        ownSide === 'DEFENDER'
          ? defEntry.ruling === 'UNFOOTED'
          : ownSide === 'CHALLENGER'
            ? chalEntry.ruling === 'UNFOOTED'
            : defEntry.ruling === 'UNFOOTED' || chalEntry.ruling === 'UNFOOTED';
      if (!bothAgrees && !ownUnfooted) {
        rulingDiffParts.push(
          `UNDERDETERMINED requires both rulings AGREES or link's own side UNFOOTED (got DEFENDER=${defEntry.ruling || 'none'}, CHALLENGER=${chalEntry.ruling || 'none'})`,
        );
      }
    }
  } else if (c.grade === 'STANDS') {
    if (!ownNotShown && defEntry && chalEntry) {
      const ownAgrees =
        ownSide === 'DEFENDER'
          ? defEntry.ruling === 'AGREES'
          : ownSide === 'CHALLENGER'
            ? chalEntry.ruling === 'AGREES'
            : defEntry.ruling === 'AGREES' && chalEntry.ruling === 'AGREES';
      if (!ownAgrees) {
        rulingDiffParts.push(
          `STANDS requires link's own side AGREES (got DEFENDER=${defEntry.ruling || 'none'}, CHALLENGER=${chalEntry.ruling || 'none'})`,
        );
      }
    }
  }

  if (rulingDiffParts.length > 0) {
    out.push({
      item_id: c.id,
      code: 'WEIGH_FIRST_RULING_GRADE_DIFFER',
      reason: rulingDiffParts.join('; '),
    });
  }
  return out;
}

/** The collisions of a sheet whose pressed verse is `verse`. */
export function collisionsAtVerse(
  verse: string,
  collisions: LedgerCollisionEntry[] | null | undefined,
  checklist?: CanonicalChecklist | null,
): LedgerCollisionEntry[] {
  const refNorm = normVerseRef(verse);
  if (!refNorm) return [];
  const colClById = new Map((checklist?.collisions || []).map(x => [x.id.trim().toUpperCase(), x]));
  return (collisions || []).filter(col => {
    const cCl = colClById.get(col.id.trim().toUpperCase());
    const colVerseNorms = new Set<string>();
    for (const v of [col.verse, col.pressed_verse || '', ...(cCl?.verses || [])]) {
      for (const r of extractAllCanonicalKjvRefs(v)) {
        const n = normVerseRef(`${r.book} ${r.chapter}:${r.verse}`);
        if (n) colVerseNorms.add(n);
      }
      const nDirect = normVerseRef(v);
      if (nDirect) colVerseNorms.add(nDirect);
    }
    return colVerseNorms.has(refNorm);
  });
}

/**
 * Commit 8 Draft 7 (`be9f32056` s3.4, #5992/#5993): form-only validation on EVERY answer check.
 * - Enforces `rows_answered` on EVERY `MISSES` (on-collision and off-collision) when printedRows > 0.
 * - Strictly at collision pressed verses, checks `MEETS` vs `RULED AGAINST` and `MISSES` + `AGREES` -> `missed_half`.
 */
export function validateWeighFirstAnswerCheck(
  ac: LedgerAnswerCheck,
  collisions: LedgerCollisionEntry[],
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
  kjvTextByRef?: Map<string, string> | Record<string, string>,
): LedgerDefect[] {
  const out: LedgerDefect[] = [];
  const acRefNorm = normVerseRef(ac.verse);
  const pvCl = (checklist?.pressed_verses || []).find(
    x => x.id.trim().toUpperCase() === ac.id.trim().toUpperCase(),
  );
  const printed =
    ac.side === 'DEFENDER'
      ? Array.isArray(pvCl?.defender_laid_rows)
        ? pvCl!.defender_laid_rows
        : extractLaidRowsAtVerse(rounds, 'DEFENDER', ac.verse).laid
      : Array.isArray(pvCl?.challenger_laid_rows)
        ? pvCl!.challenger_laid_rows
        : extractLaidRowsAtVerse(rounds, 'CHALLENGER', ac.verse).laid;

  if (ac.grade === 'MISSES') {
    const rc = checkRowsAnsweredForSide(ac.rows_answered, printed, ac.side, ac.verse, rounds, kjvTextByRef);
    if (!rc.ok) {
      out.push({
        item_id: ac.id,
        code: 'WEIGH_FIRST_ROWS_NOT_ANSWERED',
        reason: rc.reason,
      });
    }
  }

  // s3.4: collision-verse cross-check ONLY at verses that are also a collision's pressed verse.
  if (acRefNorm && (ac.grade === 'MEETS' || ac.grade === 'MISSES')) {
    const sideRulings: MeaningRuling[] = [];
    for (const col of collisionsAtVerse(ac.verse, collisions, checklist)) {
      const m = (col.meanings || []).find(x => x.side === ac.side);
      if (m && !isMeaningNotShown(m) && m.ruling) {
        sideRulings.push(m.ruling);
      }
    }
    let checkedMissedHalf = false;
    if (sideRulings.length > 0) {
      if (ac.grade === 'MEETS' && sideRulings.includes('RULED AGAINST')) {
        out.push({
          item_id: ac.id,
          code: 'WEIGH_FIRST_RULING_GRADE_DIFFER',
          reason: `MEETS on ${ac.side} ${ac.verse} conflicts with collision meaning ruling RULED AGAINST`,
        });
      } else if (
        ac.grade === 'MISSES' &&
        !sideRulings.includes('RULED AGAINST') &&
        sideRulings.includes('AGREES')
      ) {
        checkedMissedHalf = true;
        const mh = String(ac.missed_half || '').trim();
        if (!mh || !isNonTrivialWordsQuote(mh)) {
          out.push({
            item_id: ac.id,
            code: 'WEIGH_FIRST_RULING_GRADE_DIFFER',
            reason: `MISSES on ${ac.side} ${ac.verse} beside AGREES requires missed_half (>=2 words, >=8 chars from ${ac.verse})`,
          });
        } else {
          const pressedText = findVerseTextForRef(ac.verse, rounds, kjvTextByRef);
          if (pressedText) {
            const normMh = normalizeKjvWordsForSubstring(mh);
            if (!normalizeKjvWordsForSubstring(pressedText).includes(normMh)) {
              out.push({
                item_id: ac.id,
                code: 'WEIGH_FIRST_RULING_GRADE_DIFFER',
                reason: `missed_half "${mh}" is not found in pressed verse ${ac.verse}`,
              });
            }
          }
        }
      }
    }
    // #6017 Defect 1: whenever `MISSES` supplies a non-empty `missed_half` (regardless of
    // `sideRulings`: AGREES, UNFOOTED, RULED AGAINST, or off-collision), ALWAYS validate
    // `isNonTrivialWordsQuote` and verify substring match against the pressed verse.
    if (ac.grade === 'MISSES' && !checkedMissedHalf) {
      const mh = String(ac.missed_half || '').trim();
      if (mh) {
        if (!isNonTrivialWordsQuote(mh)) {
          out.push({
            item_id: ac.id,
            code: 'WEIGH_FIRST_RULING_GRADE_DIFFER',
            reason: `missed_half "${mh}" on ${ac.side} ${ac.verse} must quote >=2 words (>=8 chars) from ${ac.verse}`,
          });
        } else {
          const pressedText = findVerseTextForRef(ac.verse, rounds, kjvTextByRef);
          if (pressedText) {
            const normMh = normalizeKjvWordsForSubstring(mh);
            if (!normalizeKjvWordsForSubstring(pressedText).includes(normMh)) {
              out.push({
                item_id: ac.id,
                code: 'WEIGH_FIRST_RULING_GRADE_DIFFER',
                reason: `missed_half "${mh}" is not found in pressed verse ${ac.verse}`,
              });
            }
          }
        }
      }
    }
  }

  return out;
}

/**
 * Commit 8 Draft 7 (`be9f32056` s3.5-3.6): after the 1 send-back (or a non-send-back update),
 * stamps `weigh_first_lacks` (`ROWS NOT ANSWERED` and/or `RULING AND GRADE DIFFER`) on any
 * answer_check or collision still carrying unresolved Draft 7 form defects, and clears stale
 * Draft 7 fields on non-MISSES answer checks. Never alters any grade or vote.
 */
export function stampUnresolvedWeighFirstLacks(
  ledger: VerdictLedger,
  defects: LedgerDefect[],
): void {
  const lacksById = new Map<string, Set<WeighFirstLackLabel>>();
  for (const d of defects || []) {
    const idUp = String(d.item_id || '').trim().toUpperCase();
    if (!idUp) continue;
    let label: WeighFirstLackLabel | null = null;
    if (d.code === 'WEIGH_FIRST_ROWS_NOT_ANSWERED') label = ROWS_NOT_ANSWERED_LABEL;
    else if (d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER') label = RULING_AND_GRADE_DIFFER_LABEL;
    else if (d.code === 'OTHER_LINK_NOT_NAMED') label = NO_OTHER_LINK_NAMED;
    else if (d.code === 'ROWS_NOT_WEIGHED') label = ROWS_NOT_WEIGHED_LABEL;
    if (!label) continue;
    let set = lacksById.get(idUp);
    if (!set) {
      set = new Set<WeighFirstLackLabel>();
      lacksById.set(idUp, set);
    }
    set.add(label);
  }

  const orderedLacks = (idUp: string): WeighFirstLackLabel[] | undefined => {
    const set = lacksById.get(idUp);
    if (!set || set.size === 0) return undefined;
    const arr: WeighFirstLackLabel[] = [];
    if (set.has(ROWS_NOT_ANSWERED_LABEL)) arr.push(ROWS_NOT_ANSWERED_LABEL);
    if (set.has(RULING_AND_GRADE_DIFFER_LABEL)) arr.push(RULING_AND_GRADE_DIFFER_LABEL);
    if (set.has(NO_OTHER_LINK_NAMED)) arr.push(NO_OTHER_LINK_NAMED);
    if (set.has(ROWS_NOT_WEIGHED_LABEL)) arr.push(ROWS_NOT_WEIGHED_LABEL);
    return arr;
  };

  for (const ac of ledger.answer_checks || []) {
    const idUp = String(ac.id || '').trim().toUpperCase();
    const lacks = orderedLacks(idUp);
    if (lacks) ac.weigh_first_lacks = lacks;
    else delete ac.weigh_first_lacks;
    if (ac.grade !== 'MISSES') {
      delete ac.rows_answered;
      delete ac.missed_half;
    }
  }
  for (const c of ledger.collisions || []) {
    const idUp = String(c.id || '').trim().toUpperCase();
    const lacks = orderedLacks(idUp);
    if (lacks) c.weigh_first_lacks = lacks;
    else delete c.weigh_first_lacks;
  }
  for (const l of ledger.links || []) {
    const id = String(l.id || '').trim().toUpperCase();
    if ((defects || []).some(d => d.code === 'CIRCULAR_GROUND_NOT_QUOTED' && String(d.item_id || '').trim().toUpperCase() === id)) {
      l.ground_check = NO_GROUND_QUOTED;
    } else delete l.ground_check;
  }
}

/** Backward-compatible alias for `stampUnresolvedWeighFirstLacks`. */
export const stampUnresolvedAnswerRowsNotShown = stampUnresolvedWeighFirstLacks;

const ROUND_TAG_RE = /\b[CD]R[1-4]\b/;

/**
 * B-4 (`#22` STANDS KJV check): extracts ONLY a quoted KJV snippet directly adjacent to `refStr`
 * (immediately after `refStr` before the next canonical ref / `;` / newline, OR parenthetically
 * right after `"quote" (Book Ch:V)`). NEVER falls back to checking the first unrelated quote in `src`.
 * With `leaveRoundQuotes` (the `reason` of a grade, Wall 20487 item 5), a quotation with a round tag between it and
 * the verse, or inside the words taken, is a round's words and not the verse's, and is not given.
 */
function extractAdjacentQuoteForRef(
  src: string,
  refStr: string,
  allRefStrings: string[],
  leaveRoundQuotes = false,
): string | null {
  if (!src || !refStr) return null;
  const refEsc = refStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${refEsc}\\b`, 'gi');
  const otherEscs = allRefStrings
    .filter(r => r.toLowerCase() !== refStr.toLowerCase())
    .map(r => r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const nextRefRe = otherEscs.length > 0 ? new RegExp(`\\b(?:${otherEscs.join('|')})\\b`, 'i') : null;

  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const start = m.index;
    const afterStart = start + m[0].length;
    // 1) Quote immediately following refStr (quote-safe: NEVER split on `;` inside KJV verse quotes!
    //    Widen window to 1200 chars to handle long KJV verses with semicolons, e.g. Matthew 1:20, Romans 1:3).
    let tail = src.slice(afterStart, afterStart + 1200);
    const nlIdx = tail.indexOf('\n');
    if (nlIdx >= 0) tail = tail.slice(0, nlIdx);
    const prefixLimit = Math.min(40, tail.length);
    let qOpen = -1;
    let prefixStop = prefixLimit;
    const semiBefore = tail.slice(0, prefixLimit).indexOf(';');
    if (semiBefore >= 0) prefixStop = Math.min(prefixStop, semiBefore);
    if (nextRefRe) {
      const nrPre = tail.slice(0, prefixLimit).match(nextRefRe);
      if (nrPre && nrPre.index !== undefined) prefixStop = Math.min(prefixStop, nrPre.index);
    }
    for (let i = 0; i < prefixStop; i++) {
      if (tail[i] === '"' || tail[i] === '\u201C') {
        qOpen = i;
        break;
      }
    }
    if (qOpen >= 0) {
      const closeCh = tail[qOpen] === '\u201C' ? '\u201D' : '"';
      let qClose = -1;
      for (let i = qOpen + 1; i < tail.length; i++) {
        if (tail[i] === closeCh || (closeCh === '\u201D' && tail[i] === '"')) {
          qClose = i;
          break;
        }
      }
      if (qClose > qOpen + 4) {
        if (leaveRoundQuotes && ROUND_TAG_RE.test(tail.slice(0, qClose))) continue;
        return tail.slice(qOpen + 1, qClose);
      }
    }

    // 2) Parenthetical ref immediately after quote: `"exact KJV" (Book Ch:V)` (quote-safe, 1200 chars)
    let before = src.slice(Math.max(0, start - 1200), start);
    const lastNl = before.lastIndexOf('\n');
    if (lastNl >= 0) before = before.slice(lastNl + 1);
    const beforeQ = before.match(/["\u201C]([^"\u201D\n]{4,})["\u201D]\s*[\(\[]?\s*$/);
    if (beforeQ && beforeQ[1] && !(leaveRoundQuotes && ROUND_TAG_RE.test(beforeQ[1]))) return beforeQ[1];
  }
  return null;
}

/**
 * B-7a (Draft 11 V3 / Part Three #21): merges an incoming retry/send-back/V5 ledger onto a judge's
 * prior ledger per-item, leaving the judge's earlier valid grade intact whenever the incoming sheet
 * emits `'UNREADABLE'` or omits an item (never overwriting a valid earlier grade with UNREADABLE).
 */
export function mergeLedgerPreservingEarlierValidGrades(
  prior: VerdictLedger | null | undefined,
  incoming: VerdictLedger | null | undefined,
): VerdictLedger | null {
  if (!prior) return incoming ?? null;
  if (!incoming) return prior;

  const mergeByKey = <T>(
    prevArr: T[] | undefined,
    nextArr: T[] | undefined,
    getKey: (item: T) => string,
    isUnreadable: (item: T) => boolean,
  ): T[] => {
    const out: T[] = [];
    const idxByKey = new Map<string, number>();
    for (const item of prevArr || []) {
      const k = getKey(item);
      if (!k) continue;
      idxByKey.set(k, out.length);
      out.push(item);
    }
    for (const item of nextArr || []) {
      const k = getKey(item);
      if (!k) continue;
      const existingIdx = idxByKey.get(k);
      if (existingIdx !== undefined) {
        if (!isUnreadable(item) || isUnreadable(out[existingIdx])) {
          out[existingIdx] = item;
        }
      } else {
        idxByKey.set(k, out.length);
        out.push(item);
      }
    }
    return out;
  };

  // What an item is about stands on the earlier sheet: a reply that leaves it out does not change it (Wall 19401 B 1).
  const before = <T extends { id: string }>(list: T[] | undefined, x: T): T | undefined =>
    (list || []).find(y => String(y.id || '').trim().toUpperCase() === String(x.id || '').trim().toUpperCase());
  const links = mergeByKey(
    prior.links,
    (incoming.links || []).map(l => {
      const was = before(prior.links, l);
      return was ? { ...l, side: was.side, ...(was.is_keystone ? { is_keystone: true } : {}) } : l;
    }),
    x => String(x.id || '').trim().toUpperCase(),
    x => x.status === 'UNREADABLE',
  ).map(l => {
    if (grantFootingOn(l.side)) {
      const of = (from: VerdictLedger): KeystoneEntry[] => before(from.links, l)?.keystone_lines || [];
      const joined = joinKeystoneEntries(of(prior), of(incoming));
      return joined.length > 0 ? { ...l, keystone_lines: joined } : l;
    }
    // The keystone statement is kept when only the grade comes back, and the grade when only the statement does.
    const lines = [...(incoming.links || []), ...(prior.links || [])].find(x => x.id === l.id && x.keystone_lines?.length)?.keystone_lines;
    return lines && l.keystone_lines !== lines ? { ...l, keystone_lines: lines } : l;
  });
  const answer_checks = mergeByKey(
    prior.answer_checks,
    (incoming.answer_checks || []).map(a => {
      const was = before(prior.answer_checks, a);
      const layers = was?.grade === a.grade ? groundKept(was.layers, a.layers, a) : a.layers;
      return was ? { ...a, side: was.side, verse: a.verse || was.verse, ...(layers ? { layers } : {}) } : a;
    }),
    x => String(x.id || '').trim().toUpperCase(),
    x => x.grade === 'UNREADABLE',
  ).map(a => {
    if (a.grade === 'MISSES') return a;
    if (a.rows_answered === undefined && a.missed_half === undefined && a.weigh_first_lacks === undefined) return a;
    const copy = { ...a };
    delete copy.rows_answered;
    delete copy.missed_half;
    delete copy.weigh_first_lacks;
    return copy;
  });
  const collisions = mergeByKey(
    prior.collisions,
    (incoming.collisions || []).map(c => {
      const was = before(prior.collisions, c);
      // Of the links only the one of the pressed side is kept from the earlier sheet (Walls 19428 B, 19430 AG-4).
      const target = was?.target_side ?? c.target_side;
      const layers = was?.grade === c.grade ? groundKept(was.layers, c.layers, c) : c.layers;
      return was ? { ...c, ...(target ? { target_side: target } : {}), def_link: c.def_link || (target === 'CHALLENGER' ? null : was.def_link), chal_link: c.chal_link || (target === 'DEFENDER' ? null : was.chal_link), verse: c.verse || was.verse, ...(layers ? { layers } : {}) } : c;
    }),
    x => String(x.id || '').trim().toUpperCase(),
    x => x.grade === 'UNREADABLE',
  );
  const concede_answers = mergeByKey(
    prior.concede_answers,
    incoming.concede_answers,
    x => String(x.id || '').trim().toUpperCase(),
    () => false,
  );
  const statement_answers = mergeByKey(
    prior.statement_answers,
    (incoming.statement_answers || []).map(s => {
      const was = (prior.statement_answers || []).find(x => x.side === s.side && x.point === s.point);
      return was && !/^(?:CK|[A-Z]+\d+)/.test(s.id) ? { ...s, id: was.id } : s;
    }),
    x => `${String(x.side || '').toUpperCase()}|${String(x.point || '').toUpperCase()}`,
    () => false,
  );

  const merged: VerdictLedger = {
    ...prior,
    ...incoming,
    links,
    answer_checks,
    collisions,
    ...(concede_answers.length > 0 ? { concede_answers } : {}),
    ...(statement_answers.length > 0 ? { statement_answers } : {}),
    ...(incoming.statement && incoming.statement.length > 0
      ? { statement: incoming.statement }
      : prior.statement && prior.statement.length > 0
        ? { statement: prior.statement }
        : {}),
  };
  return withResultStatementAfter(prior, merged, incoming.result_statement);
}

export function validateJudgeLedger(
  ledger: VerdictLedger,
  rounds: Record<string, string | null | undefined>,
  kjvCheckFn?: (verse: string, l1Text: string) => KjvCheckOutcome,
  checklist?: CanonicalChecklist | null,
  opts?: ValidateLedgerOptions,
): LedgerValidationResult {
  const defects: LedgerDefect[] = [...(ledger.parse_defects || [])];
  const engineFaults: string[] = [];
  const checkStandsKjv = opts?.checkStandsKjv === true;
  const requireAllChecklistItems = opts?.requireAllChecklistItems === true;
  const checkWeighFirst = judgesWeighFirstOverrideEnabled();

  const declaredDefIds = new Set<string>(
    (checklist?.defender_links?.length
      ? checklist.defender_links.map(l => l.id)
      : (ledger.links || []).filter(l => l.side === 'DEFENDER').map(l => l.id)
    ).map(id => String(id || '').trim().toUpperCase()).filter(Boolean),
  );
  const declaredChalIds = new Set<string>(
    (checklist?.challenger_links?.length
      ? checklist.challenger_links.map(l => l.id)
      : (ledger.links || []).filter(l => l.side === 'CHALLENGER').map(l => l.id)
    ).map(id => String(id || '').trim().toUpperCase()).filter(Boolean),
  );

  const brokenDefIds = new Set<string>();
  const brokenChalIds = new Set<string>();
  for (const c of ledger.collisions || []) {
    if (c.grade === 'DEFENDER_LINK_BROKEN' && c.def_link) brokenDefIds.add(String(c.def_link).trim().toUpperCase());
    if (c.grade === 'CHALLENGER_LINK_BROKEN' && c.chal_link) brokenChalIds.add(String(c.chal_link).trim().toUpperCase());
  }

  const declaredNarrowedDef = extractDeclaredNarrowedLinkIds(rounds, 'DEFENDER');
  const declaredNarrowedChal = extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER');

  for (const l of ledger.links || []) {
    const id = l.id.trim().toUpperCase();
    // WALL-19070 B 1-2 & WALL-19081 Point 3: CK allows the same link grades as Defender's keystone.
    // When separate CK is graded UNFOOTED_L4:
    // (a) [DR1] must hold an [L4]-bearing block stating that line (not a stray last sentence, 19070 B 2);
    // (b) when separate C<k> links exist, CK must provide same_as = "C<k>" (with both lines quoted) or "NONE" (19081 Point 3).
    if (id === 'CK' && l.status === 'UNFOOTED_L4') {
      const dr1Raw = String(rounds.DR1 || rounds.gr1 || '');
      // WALL-20101 D(1): keep the DR1 [L4]-block guard ONLY where no chain was declared in Round 1
      // (matching Defender keystone symmetry when a Round 1 chain IS declared).
      if (dr1Raw.trim().length > 0 && !hasDeclaredChallengerChain(rounds)) {
        const ckClaim =
          checklist?.challenger_links?.find(cl => cl.id.trim().toUpperCase() === 'CK')?.claim ||
          extractFallbackCkFromDr1(dr1Raw);
        if (!findDr1KeystoneL4Block(dr1Raw, ckClaim)) {
          defects.push({
            item_id: l.id,
            code: 'MISSING_FOUR_PARTS',
            reason: 'Challenger keystone CK cannot be graded UNFOOTED_L4 without a [DR1] block whose [L4] states that keystone line (not a stray last sentence).',
          });
        }
      }
      const chalNumberedIds = new Set(
        (ledger.links || [])
          .filter(x => x.side === 'CHALLENGER' && /^C\d+$/i.test(x.id.trim()))
          .map(x => x.id.trim().toUpperCase()),
      );
      if (chalNumberedIds.size > 0) {
        const rawSameAs = String(l.same_as || '').trim();
        const isExplicitNone = /^NONE$/i.test(rawSameAs);
        const namedId = parseSameAsLinkId(rawSameAs);
        const validNamed = Boolean(namedId && chalNumberedIds.has(namedId) && hasBothSameAsQuotes(l));
        if (!isExplicitNone && !validNamed) {
          defects.push({
            item_id: l.id,
            code: 'MISSING_FOUR_PARTS',
            reason: 'CK graded UNFOOTED_L4 must set same_as to a Challenger link ID (e.g. "C3") with both lines quoted, or "NONE".',
          });
        }
      }
    }
    if (l.status === 'STANDS') {
      const narrowedSet = l.side === 'DEFENDER' ? declaredNarrowedDef : declaredNarrowedChal;
      if (narrowedSet.has(id)) {
        defects.push({
          item_id: l.id,
          code: 'UNREPORTED_NARROWING',
          reason: `${l.side} explicitly headed ${l.id} as "NARROWED TO"; STANDS is invalid for a link headed NARROWED TO. Re-grade ${l.id} as either NARROWED_SPARED or CONCEDED based on the debate record.`,
        });
      }
      // Draft 11 Part Three #22 (B-4): check every verse quoted in a STANDS link (`l1`, `l3`, `reason`)
      // against exact 1611 KJV using strictly adjacent ref-quote pairing (never cross-checking an unrelated quote).
      if (checkStandsKjv && kjvCheckFn) {
        const quotedSources = [
          { src: l.layers?.l1 || '', isReason: false },
          { src: l.layers?.l3 || '', isReason: false },
          { src: l.reason || '', isReason: true },
        ].filter(s => /["\u201C][^"\u201D]{4,}["\u201D]/.test(s.src));
        for (const { src, isReason } of quotedSources) {
          const refs = extractAllCanonicalKjvRefs(src);
          const allRefStrings = refs.map(r => `${r.book} ${r.chapter}:${r.verse}`);
          for (const refStr of allRefStrings) {
            const candidateQuote = extractAdjacentQuoteForRef(src, refStr, allRefStrings, isReason);
            if (!candidateQuote) continue;
            const res = kjvCheckFn(refStr, `"${candidateQuote}"`);
            if (res === 'ENGINE_FAULT') {
              engineFaults.push(`[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- STANDS ${l.id} (${refStr}) skipped KJV penalty due to engine/DB fault]`);
            } else if (res === false || res === 'MISMATCH') {
              defects.push({
                item_id: l.id,
                code: 'KJV_MISMATCH',
                reason: `${l.id} (STANDS) quote does not match exact 1611 KJV for ${refStr}`,
              });
              break;
            }
          }
        }
      }
      continue;
    }
    if (l.status !== 'NARROWED_SPARED') continue;
    const brokenSet = l.side === 'DEFENDER' ? brokenDefIds : brokenChalIds;
    if (brokenSet.has(id)) {
      defects.push({
        item_id: l.id,
        code: 'NARROWED_BROKEN_CONTRADICTION',
        reason: `${l.side} ${l.id} cannot be both NARROWED_SPARED and broken in a collision`,
      });
    }
  }

  defects.push(...openCollisionsWithoutOtherLink(ledger.collisions || [], checklist));
  if (undecidedPressesFinalEnabled()) {
    const layersRuleRaw = readTempStatementEnv('JUDGES_LAYERS_RULE_ENABLED');
    const requireLinks = Boolean(
      (layersRuleRaw != null && /^(?:1|true|yes|on)$/i.test(layersRuleRaw.trim())) ||
      judgesLeftOutLayersConsequenceEnabled(),
    );
    defects.push(...findUndecidedPressesJudgeDefects(ledger, checklist, requireLinks, rounds));
  }
  const noGround = missGroundReturns(ledger.answer_checks || [], checklist, rounds, sameVerse);
  const noGroundIds = noGround.map(r => r.id);
  for (const r of noGround) {
    defects.push({ item_id: r.id, code: 'MISS_GROUND_RETURN', reason: r.line, send_line: r.line, lacks: r.lacks });
  }
  for (const b of breakShownReturns(ledger, rounds, noGroundIds, [...pressesOnDefenderLinks(checklist), ...pressesOnChallengerLinks(checklist)])) defects.push({ item_id: b.id, code: 'BREAK_NOT_SHOWN_RETURN', reason: b.line, send_line: b.line });
  for (const p of pressReasonReturns((ledger.collisions || []).map(c => ({ id: c.id, grade: c.grade, reason: c.reason, side: collisionSideForCheck(c, checklist), checks: checksOfPress(checklist, c.id, collisionSideForCheck(c, checklist), sameVerse) })), rounds)) defects.push({ item_id: p.id, code: 'STANDS_REASON_RETURN', reason: p.line, send_line: p.line, also_ids: p.also });
  for (const f of footingLinkReturns(ledger.links)) defects.push({ item_id: f.id, code: 'FOOTING_NOT_SHOWN_RETURN', reason: f.line, send_line: f.line });
  for (const g of standsGroundsReturns(ledger.links)) defects.push({ item_id: g.id, code: 'STANDS_GROUNDS_RETURN', reason: g.line, send_line: g.line });
  for (const g of grantFootingReturns(ledger.links, checklist, rounds)) defects.push({ item_id: g.id, code: 'GRANT_FOOTING_RETURN', reason: g.line, send_line: g.line, also_ids: g.also });
  if (silenceNotAGroundEnabled()) defects.push(...decisionsGroundedOnSilence(ledger));
  if (circularGroundQuoted()) defects.push(...validateCircularGrounds(ledger.links || [], rounds, checklist, kjvCheckFn));

  const ansBySideVerse = new Map<string, AnswerGrade>();
  for (const ac of ledger.answer_checks || []) {
    const acRef = normVerseRef(ac.verse);
    if (acRef) ansBySideVerse.set(`${ac.side}|${acRef}`, ac.grade);
    if (ac.grade === 'UNANSWERED') {
      if (sideAnsweredPressedVerse(rounds, ac.side, ac.verse)) {
        defects.push({
          item_id: ac.id,
          code: 'FALSE_UNANSWERED',
          reason: `${ac.side} has a laid answer block for ${ac.verse}; UNANSWERED is valid only when no answer block exists`,
        });
      }
    }
    // The answer that is graded is the graded side's own: the other side's words neither meet nor miss for it (Wall 18922 B).
    // A round tag before the quote is no part of it; one within it can be the side's own.
    const given = String(ac.quoted_answer || '');
    const rawCheck = normQuoteCompare(stripRoundTagForQuoteMatch(given));
    if (rawCheck && !/^(?:none|no answer|n a)$/.test(rawCheck)) {
      const ownGiven = stripJudgeQuoteForAnswerMatch(given, ac.side);
      const quoted = [
        ownGiven.replace(/^\s*[[(]?\s*(?:CR|DR)[1-4]\s*[\])]?\s*[:\-]?/i, ''),
        stripRoundTagForQuoteMatch(ownGiven),
      ]
        .map(normQuoteCompare)
        .filter(Boolean);
      const own = nonConclusionRounds(rounds, ac.side);
      if (quoted.length === 0 || (own && !quoted.some(q => own.includes(q)))) {
        defects.push({
          item_id: ac.id,
          code: 'ANSWER_QUOTE_NOT_IN_BLOCK',
          reason: `${ac.id} quoted_answer is not found verbatim in ${ac.side}'s non-conclusion rounds`,
        });
      }
    }
    if (checkWeighFirst) {
      defects.push(
        ...validateWeighFirstAnswerCheck(ac, ledger.collisions || [], rounds, checklist, opts?.kjvTextByRef),
      );
    }
  }

  // Side-scoped UNDERDETERMINED collisions (`WALL-16021` Bug 3)
  const undBySideVerse = new Set<string>();
  for (const c of ledger.collisions || []) {
    if (c.grade !== 'UNDERDETERMINED') continue;
    const v = normVerseRef(c.pressed_verse || c.verse);
    if (!v) continue;
    if (c.target_side) {
      undBySideVerse.add(`${c.target_side}|${v}`);
    } else if (c.def_link && !c.chal_link) {
      undBySideVerse.add(`DEFENDER|${v}`);
    } else if (c.chal_link && !c.def_link) {
      undBySideVerse.add(`CHALLENGER|${v}`);
    } else {
      undBySideVerse.add(`DEFENDER|${v}`);
      undBySideVerse.add(`CHALLENGER|${v}`);
    }
  }

  const unfootedLinks = new Set<string>();
  for (const l of ledger.links || []) {
    if (l.status === 'UNFOOTED_L4' || l.status === 'CONCEDED') {
      unfootedLinks.add(`${l.side}|${l.id.toUpperCase()}`);
    }
  }

  for (const c of ledger.collisions || []) {
    if (checkWeighFirst) {
      defects.push(...validateWeighFirstCollision(c, rounds, checklist, opts?.kjvTextByRef));
    }
    defects.push(...weighFirstRowsDefects(c, rounds, checklist, opts?.kjvTextByRef));
    if (c.grade !== 'DEFENDER_LINK_BROKEN' && c.grade !== 'CHALLENGER_LINK_BROKEN') continue;
    const brokenSide: LedgerSide = c.grade === 'DEFENDER_LINK_BROKEN' ? 'DEFENDER' : 'CHALLENGER';
    const brokenLinkId =
      brokenSide === 'DEFENDER'
        ? String(c.def_link || '').trim().toUpperCase()
        : String(c.chal_link || '').trim().toUpperCase();
    const declaredIds = brokenSide === 'DEFENDER' ? declaredDefIds : declaredChalIds;
    if (!brokenLinkId || (declaredIds.size > 0 && !declaredIds.has(brokenLinkId))) {
      defects.push({
        item_id: c.id,
        code: 'UNDECLARED_LINK_ID',
        reason: `${c.id} breaks undeclared ${brokenSide} link ID "${brokenLinkId || '(empty)'}"`,
      });
    }

    const pressedVerse = String(c.pressed_verse || c.verse || '').trim();
    const quotedAnswer = String(c.quoted_answer || '').trim();
    const whyNotFit = String(c.why_not_fit || c.layers?.l4 || '').trim();
    const pressedRefs = extractVerseRefs(pressedVerse);
    const pressedRef = pressedRefs[0] || normVerseRef(pressedVerse);
    const pressedRefSpan = pressedVerse.replace(/["\u201C][^"\u201D]*["\u201D]/g, '').trim() || pressedVerse;
    const answerBlocks = extractAnswerBlocksForVerse(rounds, brokenSide, pressedVerse);
    const pressedGrade = pressedRef ? ansBySideVerse.get(`${brokenSide}|${pressedRef}`) : undefined;
    const claimsUnanswered =
      /\b(?:PRESSED\s+UNANSWERED|UNANSWERED)\b/i.test(`${whyNotFit} ${quotedAnswer}`) ||
      pressedGrade === 'UNANSWERED';
    const falselyUnanswered = claimsUnanswered && sideAnsweredPressedVerse(rounds, brokenSide, pressedVerse);
    const isTrueUnanswered = claimsUnanswered && !falselyUnanswered;

    // (d) All 4 parts present (allowing empty quoted_answer ONLY on true empty-block UNANSWERED, and why_not_fit fallback to layers.l4)
    if (!pressedVerse || (!quotedAnswer && !isTrueUnanswered) || !whyNotFit || !hasFourValidLayers(c.layers)) {
      defects.push({
        item_id: c.id,
        code: 'MISSING_FOUR_PARTS',
        reason: `${c.id} (${c.grade}) requires pressed_verse, quoted_answer (unless true unanswered), why_not_fit (or layers.l4), and [L4] backed by >=2 lower layers`,
      });
    } else if (hasBareMeetsWithoutRefutation(whyNotFit)) {
      defects.push(bareMeetsDefect(c.id, c.grade));
    }

    // Operator Ruling #2 (`audit 48597`, `WALL-16036 F1`): STRICT [L1] === pressed_verse (range-aware) on broken collisions.
    // `layers.l1` MUST be non-empty, contain >=1 parseable canonical verse ref, and EVERY ref in `layers.l1`
    // MUST belong to `pressedRefs` (no empty l1, no verse-less prose l1, no extra stacked verse beside pressed_verse).
    const l1Text = String(c.layers?.l1 || '').trim();
    const l1Refs = extractVerseRefs(l1Text);
    if (pressedRefs.length > 0) {
      const extraL1Refs = l1Refs.filter(r => !pressedRefs.includes(r));
      if (!l1Text || l1Refs.length === 0 || extraL1Refs.length > 0) {
        const l1Detail = !l1Text
          ? 'is empty'
          : l1Refs.length === 0
            ? 'contains no canonical verse reference'
            : `cites non-pressed verse(s) ${extraL1Refs.join(', ')}`;
        defects.push({
          item_id: c.id,
          code: 'L1_NOT_PRESSED_VERSE',
          reason: `${c.id} layers.l1 ${l1Detail} instead of strictly quoting pressed verse ${pressedRef} (supporting verses belong in layers.l3)`,
        });
      }
    }

    // (a) 80-book 1611 KJV exactness check with strict engine-fault vs judge-fault separation (`WALL-16031 3c`)
    const pressedQuoteM = pressedVerse.match(/["\u201C]([^"\u201D]+)["\u201D]/);
    if (kjvCheckFn) {
      if (!pressedRef && pressedVerse) {
        engineFaults.push(`[AUDIT: KJV_REF_PARSE_ENGINE_FAULT -- ${c.id} could not parse ref from "${pressedVerse.slice(0, 80)}"]`);
      } else if (pressedRef) {
        const evalCheck = (refExpr: string, textToVerify: string): 'OK' | 'MISMATCH' | 'ENGINE_FAULT' => {
          const res = kjvCheckFn(refExpr, textToVerify);
          if (res === true || res === 'OK') return 'OK';
          if (res === 'ENGINE_FAULT') return 'ENGINE_FAULT';
          return 'MISMATCH';
        };
        const l1RefSpan = (c.layers?.l1 || '').replace(/["\u201C][^"\u201D]*["\u201D]/g, '').trim();
        const l1CheckRef = l1Refs.length > 0 && l1RefSpan ? l1RefSpan : pressedRefSpan;
        const l1Res = c.layers?.l1 ? evalCheck(l1CheckRef, c.layers.l1) : 'OK';
        const pvRes = pressedQuoteM?.[1] ? evalCheck(pressedRefSpan, pressedQuoteM[1]) : 'OK';
        if (l1Res === 'ENGINE_FAULT' || pvRes === 'ENGINE_FAULT') {
          engineFaults.push(`[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- ${c.id} (${pressedRefSpan}) skipped KJV penalty due to engine/DB fault]`);
        } else if (l1Res === 'MISMATCH' || pvRes === 'MISMATCH') {
          defects.push({
            item_id: c.id,
            code: 'KJV_MISMATCH',
            reason: `${c.id} quote does not match exact 1611 KJV for ${pressedRefSpan}`,
          });
        }
      }
    }

    // (c) Single definition of UNANSWERED: strictly no answer block exists at pressed verse
    if (falselyUnanswered) {
      defects.push({
        item_id: c.id,
        code: 'FALSE_UNANSWERED',
        reason: `${c.id} claims UNANSWERED on ${pressedVerse}, but ${brokenSide} has a laid answer block at that verse`,
      });
    }

    // (b) Quoted answer must appear inside the side's laid answer block (markdown/quote normalized, rejecting fabricated/conclusion quotes)
    if (quotedAnswer && !isTrueUnanswered && !claimsUnanswered) {
      const rawNorm = normQuoteCompare(quotedAnswer);
      if (rawNorm) {
        const ownQuote = stripJudgeQuoteForAnswerMatch(quotedAnswer, brokenSide);
        const qNorm = normQuoteCompare(ownQuote);
        if (answerBlocks.length > 0) {
          const inBlock = Boolean(qNorm) && answerBlocks.some(b => normQuoteCompare(b).includes(qNorm));
          if (!inBlock) {
            defects.push({
              item_id: c.id,
              code: 'ANSWER_QUOTE_NOT_IN_BLOCK',
              reason: `${c.id} quoted_answer is not a verbatim substring of ${brokenSide}'s answer block at ${pressedVerse}`,
            });
          }
        } else {
          const nonConclusionText = nonConclusionRounds(rounds, brokenSide);
          if (!qNorm || (nonConclusionText && !nonConclusionText.includes(qNorm))) {
            defects.push({
              item_id: c.id,
              code: 'ANSWER_QUOTE_NOT_IN_BLOCK',
              reason: `${c.id} quoted_answer is not found verbatim in ${brokenSide}'s non-conclusion rounds`,
            });
          }
        }
      }
    }

    // (e) Exact INTERNAL_CONTRADICTION rule (`WALL-16021..16023`):
    // decidingRefs = [pressedRef, ...l1Refs] ONLY; incidental [L3] cross-refs NEVER trigger contradiction
    // (they only rescue via hasDistinctMissesBacking).
    const hasLinkFailureBacking = unfootedLinks.has(`${brokenSide}|${brokenLinkId}`);
    const l3Refs = extractVerseRefs(c.layers?.l3 || '');
    const decidingRefs: string[] = [];
    for (const r of [pressedRef, ...l1Refs]) {
      if (r && !decidingRefs.includes(r)) decidingRefs.push(r);
    }
    const hasDistinctMissesBacking = [...l1Refs, ...l3Refs].some(
      r => r !== pressedRef && ansBySideVerse.get(`${brokenSide}|${r}`) === 'MISSES',
    );
    const hasValidBacking =
      pressedGrade === 'MISSES' || isTrueUnanswered || hasLinkFailureBacking || hasDistinctMissesBacking;

    // Where the seat has its own rule on such a break, that rule stands in the place of this one (`break_shown_defender.ts`).
    if (breakShownOnFor(brokenSide)) {
      // Asked for above, once, where something is missing.
    } else if (pressedGrade === 'MEETS' && !hasDistinctMissesBacking && !hasLinkFailureBacking) {
      defects.push({
        item_id: c.id,
        code: 'INTERNAL_CONTRADICTION',
        reason: `${c.id} breaks ${brokenSide} on ${pressedVerse} while the same judge graded ${pressedVerse} MEETS`,
      });
    } else if (!hasValidBacking) {
      const contradicted = decidingRefs.find(
        r =>
          ansBySideVerse.get(`${brokenSide}|${r}`) === 'MEETS' ||
          (!breakRuleSignedWordsEnabled() && undBySideVerse.has(`${brokenSide}|${r}`)),
      );
      if (contradicted) {
        defects.push({
          item_id: c.id,
          code: 'INTERNAL_CONTRADICTION',
          reason: `${c.id} breaks ${brokenSide} on deciding verse ${contradicted}, which the same judge graded MEETS${breakRuleSignedWordsEnabled() ? '' : ' or UNDERDETERMINED'} for ${brokenSide}`,
        });
      }
    }
  }

  // Draft 11 Part Three #22 (B-4): check quoted KJV verses in STANDS collisions (`l1`, `l3`, `reason`)
  // using strictly adjacent ref-quote pairing (never testing one quote against every ref in `src`).
  if (checkStandsKjv && kjvCheckFn) {
    for (const c of ledger.collisions || []) {
      if (c.grade !== 'STANDS') continue;
      const quotedSources = [
        { src: c.layers?.l1 || '', isReason: false },
        { src: c.layers?.l3 || '', isReason: false },
        { src: c.reason || '', isReason: true },
      ].filter(s => /["\u201C][^"\u201D]{4,}["\u201D]/.test(s.src));
      for (const { src, isReason } of quotedSources) {
        const refs = extractAllCanonicalKjvRefs(src);
        const allRefStrings = refs.map(r => `${r.book} ${r.chapter}:${r.verse}`);
        for (const refStr of allRefStrings) {
          const candidateQuote = extractAdjacentQuoteForRef(src, refStr, allRefStrings, isReason);
          if (!candidateQuote) continue;
          const res = kjvCheckFn(refStr, `"${candidateQuote}"`);
          if (res === 'ENGINE_FAULT') {
            engineFaults.push(`[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- STANDS ${c.id} (${refStr}) skipped KJV penalty due to engine/DB fault]`);
          } else if (res === false || res === 'MISMATCH') {
            defects.push({
              item_id: c.id,
              code: 'KJV_MISMATCH',
              reason: `${c.id} (STANDS) quote does not match exact 1611 KJV for ${refStr}`,
            });
            break;
          }
        }
      }
    }
  }

  // Draft 11 V3 / Part Three #21: detect checklist items omitted by the judge so they go to Step-2 retry once.
  if (requireAllChecklistItems && checklist) {
    const presentLinks = new Set((ledger.links || []).map(l => l.id.trim().toUpperCase()));
    for (const cl of [...(checklist.defender_links || []), ...(checklist.challenger_links || [])]) {
      const idUp = String(cl.id || '').trim().toUpperCase();
      if (idUp && !presentLinks.has(idUp)) {
        defects.push({
          item_id: idUp,
          code: 'MISSING_ITEM',
          reason: `Link ${idUp} from the shared checklist was omitted (no grade given).`,
        });
      }
    }
    const presentAns = new Set((ledger.answer_checks || []).map(a => a.id.trim().toUpperCase()));
    for (const pv of checklist.pressed_verses || []) {
      const idUp = String(pv.id || '').trim().toUpperCase();
      if (idUp && !presentAns.has(idUp)) {
        defects.push({
          item_id: idUp,
          code: 'MISSING_ITEM',
          reason: `Answer check ${idUp} (${pv.verse}) from the shared checklist was omitted (no grade given).`,
        });
      }
    }
    const presentCols = new Set((ledger.collisions || []).map(c => c.id.trim().toUpperCase()));
    for (const cc of checklist.collisions || []) {
      const idUp = String(cc.id || '').trim().toUpperCase();
      if (idUp && !presentCols.has(idUp)) {
        defects.push({
          item_id: idUp,
          code: 'MISSING_ITEM',
          reason: `Collision ${idUp} (${cc.verse}) from the shared checklist was omitted (no grade given).`,
        });
      }
    }
  }

  return {
    valid: defects.length === 0,
    defects,
    ...(engineFaults.length > 0 ? { engine_faults: engineFaults } : {}),
  };
}

/**
 * The links whose entered concede stands on a judge's sheet: no valid OVERRIDE of that judge lifts it. Only a valid
 * OVERRIDE does; the grade of the link on the sheet does not (Wall 18992).
 */
export function concedesThatStand(
  entered: EnteredConcededLinkRef[] | null | undefined,
  answers: JudgeConcedeAnswer[] | null | undefined,
): Set<string> {
  const idOf = (x: { id?: unknown }): string => String(x.id ?? '').trim().toUpperCase();
  const withFacts = new Set((entered || []).filter(ec => ec.two_approvers || (ec.facts || []).length > 0).map(idOf));
  const lifted = new Set(
    (answers || [])
      .filter(ca => ca && !ca.not_entered_no_layers && ca.answer === 'OVERRIDE' && hasFourValidLayers(ca.layers))
      .filter(ca => !withFacts.has(idOf(ca)) || ca.override_ground_status === 'GROUND SHOWN')
      .map(idOf),
  );
  return new Set((entered || []).map(idOf).filter(id => id && !lifted.has(id)));
}

const isNullLink = (nulls: NullKeystone[], id: string | null | undefined): boolean => {
  const up = String(id || '').trim().toUpperCase();
  return up !== '' && nulls.some(k => k.ids.some(x => x.toUpperCase() === up));
};

/** The sheet without its entries on a NULL keystone and on the presses against it: nothing written there is counted. */
export function withoutNullKeystones<T extends Pick<VerdictLedger, 'links' | 'collisions'>>(ledger: T | null | undefined, nulls: NullKeystone[]): T | null | undefined {
  if (nulls.length === 0 || !ledger) return ledger;
  return {
    ...ledger,
    links: Array.isArray(ledger.links) ? ledger.links.filter(l => !isNullLink(nulls, l?.id)) : ledger.links,
    collisions: Array.isArray(ledger.collisions) ? ledger.collisions.filter(c => !isNullLink(nulls, c?.def_link) && !isNullLink(nulls, c?.chal_link)) : ledger.collisions,
  };
}

/** The concedes without those of a NULL keystone. A keystone conceded by its own words is one, whatever number the entry has. */
export const concedesOfNullKeystonesOut = <T extends { side: LedgerSide; id: string; source?: string }>(entered: T[], nulls: NullKeystone[]): T[] =>
  nulls.length === 0 ? entered : entered.filter(ec => !isNullLink(nulls, ec.id) && !(ec.source === 'KEYSTONE_SELF_CONCEDE' && nulls.some(k => k.side === ec.side)));

function withoutConcedesOfNullKeystones(opts: DeriveSeatOptions | undefined): DeriveSeatOptions | undefined {
  const nulls = opts?.null_keystones || [];
  return nulls.length === 0 ? opts : { ...opts, entered_conceded_links: concedesOfNullKeystonesOut(opts?.entered_conceded_links || [], nulls) };
}

/** The checklist of the judges and enforcers: a NULL keystone and the presses on it are named once, and are in no list (W3, Wall 20748, 3). */
export function checklistWithNullKeystones(checklist: CanonicalChecklist, nulls: NullKeystone[]): CanonicalChecklist {
  if (nulls.length === 0 || checklist.null_keystones) return checklist;
  const kept = checklist.collisions.filter(c => !isNullLink(nulls, c.def_link) && !isNullLink(nulls, c.chal_link));
  /** A verse that is pressed on another link of that side as well stays, for that link. */
  const elsewhere = (v: CanonicalPressedVerse): string | null => {
    const ref = normVerseRef(v.verse) || v.verse.toLowerCase();
    const c = kept.find(x => x.target_side === v.side && x.verses.some(w => (normVerseRef(w) || w.toLowerCase()) === ref));
    return c ? (c.def_link ?? c.chal_link) : null;
  };
  return {
    null_keystones: nulls.map(k => ({ ...k, line: nullKeystoneLine(k) })),
    ...checklist,
    defender_links: checklist.defender_links.filter(l => !isNullLink(nulls, l.id)),
    challenger_links: checklist.challenger_links.filter(l => !isNullLink(nulls, l.id)),
    pressed_verses: checklist.pressed_verses.flatMap(v => {
      if (!isNullLink(nulls, v.target_link)) return [v];
      const other = elsewhere(v);
      const ref = normVerseRef(v.verse) || v.verse.toLowerCase();
      // The press on that other link has a check of its own already.
      if (checklist.pressed_verses.some(x => x !== v && x.side === v.side && x.target_link === other && (normVerseRef(x.verse) || x.verse.toLowerCase()) === ref)) return [];
      return other ? [{ ...v, target_link: other }] : [];
    }),
    collisions: kept,
  };
}

/** Whether two references name one verse. */
export const sameVerse = (a: string, b: string): boolean => (normVerseRef(a) || normText(a)) === (normVerseRef(b) || normText(b));

/**
 * Pure Permanent 3-Line Symmetric Reducer (`Rulings 184 & 185`, `L1`):
 * - `NULL` / empty ledger fails closed safely to `UNDERDETERMINED` (zero throw).
 * - `narrow_cap = Math.max(0, narrowed_spared - 2)` per side (`Ruling 184`).
 * - `keystone` derived strictly from Defender's last/keystone link (never a separate LLM field).
 * - Standing NEVER reads `SELF-SUPPORTED` beside any failure (`total >= 1`) or broken keystone.
 * - `verdict_tag` strictly `'HELD'` (Defender stands) or `'BROKEN'` (Defender breaks) (`L1`, zero `'PARTIAL'`).
 * - 3-line verdict: Def stands -> `DEFENDER WINS`; Def breaks & Chal stands -> `CHALLENGER WINS`; Both break -> `UNDERDETERMINED`.
 */
export function deriveSeatOutcome(
  sheet: VerdictLedger | null | undefined,
  given?: DeriveSeatOptions,
): DerivedSeatOutcome {
  const nulls = given?.null_keystones || [];
  const ledger = withoutNullKeystones(sheet, nulls);
  const opts = withoutConcedesOfNullKeystones(given);
  const nullOf = (side: LedgerSide): NullKeystone | undefined => nulls.find(k => k.side === side);
  const [defNull, chalNull] = [Boolean(nullOf('DEFENDER')), Boolean(nullOf('CHALLENGER'))];
  const emptyZero: SideBreakdown = { breaks: 0, unfooted: 0, conceded: 0, narrow_cap: 0, total: 0 };
  if (!ledger || !Array.isArray(ledger.links) || !Array.isArray(ledger.collisions)) {
    return {
      verdict_tag: 'BROKEN',
      result_word: 'UNDERDETERMINED',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'COLLAPSED',
      keystone: 'BROKEN',
      def_breakdown: emptyZero,
      chal_breakdown: emptyZero,
      conceded_links: 0,
      challenger_conceded_links: 0,
      conceded_split: '0v0',
      dual_self_supported_alarm: false,
      def_chain_failed: true,
      chal_chain_failed: true,
      broken_lines_flag: 'DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN',
    };
  }
  // An empty sheet and a sheet with nothing readable both fail closed: neither derives `0v0 -> DEFENDER WINS`.
  const ansArr = Array.isArray(ledger.answer_checks) ? ledger.answer_checks : [];
  const readableLinksCount = ledger.links.filter(l => l && l.status !== 'UNREADABLE').length;
  const readableColsCount = ledger.collisions.filter(c => c && c.grade !== 'UNREADABLE').length;
  const readableAnsCount = ansArr.filter(a => a && a.grade !== 'UNREADABLE').length;
  if (readableLinksCount === 0 && readableColsCount === 0 && readableAnsCount === 0) {
    return {
      verdict_tag: 'BROKEN',
      result_word: 'UNDERDETERMINED',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'COLLAPSED',
      keystone: 'BROKEN',
      def_breakdown: emptyZero,
      chal_breakdown: emptyZero,
      conceded_links: 0,
      challenger_conceded_links: 0,
      conceded_split: '0v0',
      dual_self_supported_alarm: false,
      def_chain_failed: true,
      chal_chain_failed: true,
      broken_lines_flag: 'DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN',
    };
  }

  const evaluated = (list: PressOnLink[] | null | undefined): PressOnLink[] => (list || []).filter(p => !isNullLink(nulls, p.link));
  const defenderPresses = evaluated(opts?.defender_presses_on_links);
  const challengerPresses = evaluated(opts?.challenger_presses_on_links);
  const defenderNoGround = opts?.defender_miss_ground_rounds ? defenderMissesWithoutGround(ansArr, defenderPresses, opts.defender_miss_ground_rounds, sameVerse) : [];
  const challengerNoGround = opts?.challenger_miss_ground_rounds ? challengerMissesWithoutGround(ansArr, challengerPresses, opts.challenger_miss_ground_rounds, sameVerse) : [];
  const noGround = [...defenderNoGround, ...challengerNoGround];
  const cfoSet = new Set((opts?.cfo_sides || []).map(s => String(s || '').trim().toUpperCase()));
  const cfoDef = cfoSet.has('DEFENDER');
  const cfoChal = cfoSet.has('CHALLENGER');

  const idsOf = (g: GroundNotShown[]): string[] => g.filter(x => !x.not_on_link).map(x => x.id);
  const footingsWithoutShowing = opts?.footing_links_shown ? footingsNotShownNow(ledger.links) : [];
  const breaksWithoutShowing: BreakNotShown[] = [
    ...(opts?.defender_break_rounds ? defenderBreaksNotShown(ledger, opts.defender_break_rounds, idsOf(defenderNoGround), evaluated(opts.defender_break_presses ?? opts.defender_presses_on_links)) : []),
    ...(opts?.challenger_break_rounds ? challengerBreaksNotShown(ledger, opts.challenger_break_rounds, idsOf(challengerNoGround), evaluated(opts.challenger_break_presses ?? opts.challenger_presses_on_links)) : []),
  ];
  const brokenDef = new Set<string>();
  const brokenChal = new Set<string>();
  const brokenAt = new Map<string, string[]>();
  for (const c of ledger.collisions || []) {
    if (c.not_entered_no_layers || breaksWithoutShowing.some(b => b.id === c.id)) continue;
    for (const [rules, broken] of [[DEFENDER_COUNT_RULES, brokenDef], [CHALLENGER_COUNT_RULES, brokenChal]] as const) {
      const link = c.grade === rules.brokenGrade ? rules.linkOf(c) : null;
      if (link) {
        const id = link.trim().toUpperCase();
        broken.add(id);
        brokenAt.set(id, [...(brokenAt.get(id) || []), c.id]);
      }
    }
  }

  // Draft 11 Part Three #8 + WALL-17676 B.1: links headed ENTERED CONCEDED stand CONCEDED on this judge's
  // sheet unless the judge wrote an OVERRIDE backed by valid four layers (`hasFourValidLayers`);
  // an OVERRIDE marked `not_entered_no_layers` overrides nothing, so the concede stands.
  // Where the entry names a fact, the OVERRIDE counts only with its ground shown (Wall 18545 B).
  const standing = concedesThatStand(opts?.entered_conceded_links, opts?.concede_answers ?? ledger.concede_answers);
  const enteredConcededDef = new Set<string>();
  const enteredConcededChal = new Set<string>();
  for (const ec of opts?.entered_conceded_links || []) {
    const id = String(ec.id || '').trim().toUpperCase();
    if (!standing.has(id)) continue;
    if (ec.side === 'DEFENDER') enteredConcededDef.add(id);
    else if (ec.side === 'CHALLENGER') enteredConcededChal.add(id);
  }
  const keystoneIds = new Set((opts?.keystone_ids || []).map(id => id.trim().toUpperCase()));
  /** Whether the keystone of the side stands conceded by the entry alone, whatever links the sheet holds. */
  const keystoneConceded = (side: LedgerSide): boolean =>
    (opts?.entered_conceded_links || []).some(ec => {
      const id = String(ec.id || '').trim().toUpperCase();
      const isKeystone =
        ec.source === 'KEYSTONE_SELF_CONCEDE' || (ec.page_line_nums?.length ?? 0) > 0 || id === 'CK' || keystoneIds.has(id);
      return ec.side === side && standing.has(id) && isKeystone;
    });

  const computeSide = (
    rules: SeatCountRules,
    brokenSet: Set<string>,
    enteredConcededSet: Set<string>,
  ): {
    bd: SideBreakdown;
    unfootedSet: Set<string>;
    rawUnfootedSet: Set<string>;
    concededSet: Set<string>;
    failedSet: Set<string>;
    failedLinks: string[];
    narrowedLinks: string[];
    notAnswered: Map<string, string[]>;
    failedBy: FailedBy[];
  } => {
    const side = rules.side;
    const sideLinks = (ledger.links || []).filter(l => l.side === side);
    const unfootedSet = new Set<string>();
    const concededSet = new Set<string>();
    const narrowedLinks: string[] = [];
    const seenNarrowed = new Set<string>();
    let narrowedSpared = 0;
    // Each seat has its own rule, in its own file.
    const missed = side === 'DEFENDER' ? defenderLinksWithMissedPress(ansArr.filter(a => !defenderNoGround.some(g => g.id === a?.id)), defenderPresses, sameVerse) : challengerLinksWithMissedPress(ansArr.filter(a => !challengerNoGround.some(g => g.id === a?.id)), challengerPresses, sameVerse);

    for (const l of sideLinks) {
      const id = l.id.trim().toUpperCase();
      if (enteredConcededSet.has(id)) {
        if (!brokenSet.has(id) && !unfootedSet.has(id)) concededSet.add(id);
        continue;
      }
      if (l.not_entered_no_layers) continue;
      if (footingsWithoutShowing.some(f => f.id === id)) continue;
      const countsAs = rules.countsAs[l.status];
      if (countsAs === 'unfooted') {
        if (!brokenSet.has(id)) unfootedSet.add(id);
      } else if (countsAs === 'conceded') {
        if (!brokenSet.has(id) && !unfootedSet.has(id)) concededSet.add(id);
      } else if (countsAs === 'narrowed') {
        // F2: exclude links already broken in a collision (or failed by a missed press) so a link is never double-counted
        if (!brokenSet.has(id) && !missed.has(id)) {
          narrowedSpared++;
          if (id && !seenNarrowed.has(id)) {
            seenNarrowed.add(id);
            narrowedLinks.push(id);
          }
        }
      }
    }
    for (const ecId of enteredConcededSet) {
      if (!brokenSet.has(ecId) && !unfootedSet.has(ecId)) concededSet.add(ecId);
    }

    const rawUnfootedSet = new Set<string>(unfootedSet);
    const notAnswered = new Map([...missed].filter(([id]) => !brokenSet.has(id) && !rawUnfootedSet.has(id) && !concededSet.has(id)));

    // WALL-19070 B 1 & WALL-19081 Point 3: when separate CK is UNFOOTED_L4, count ONE failed link
    // (never double-count CK) if either:
    // (a) CK.same_as names an already-failed Challenger link C<k> with both lines quoted, OR
    // (b) CK and some C<k> are BOTH graded UNFOOTED_L4 with the same normalized Layer 1 and Layer 2
    //     (strictly both UNFOOTED_L4 so a collision break on C<k> never hides a distinct UNFOOTED_L4 fault on CK).
    if (rules.ownKeystoneLineCountsOnce && unfootedSet.has('CK')) {
      const ckEntry = sideLinks.find(x => x.id.trim().toUpperCase() === 'CK');
      if (ckEntry) {
        const preFailedSet = new Set<string>([...brokenSet, ...unfootedSet, ...concededSet, ...notAnswered.keys()]);
        const sameAsId = parseSameAsLinkId(ckEntry.same_as);
        const dedupBySameAs = Boolean(
          sameAsId &&
            sameAsId !== 'CK' &&
            preFailedSet.has(sameAsId) &&
            hasBothSameAsQuotes(ckEntry),
        );
        const ckL1 = normLayerDedupKey(ckEntry.layers?.l1);
        const ckL2 = normLayerDedupKey(ckEntry.layers?.l2);
        const dedupByBothUnfootedLayers = Boolean(
          ckL1 &&
            ckL2 &&
            sideLinks.some(other => {
              const oId = other.id.trim().toUpperCase();
              if (oId === 'CK' || !unfootedSet.has(oId)) return false;
              return (
                normLayerDedupKey(other.layers?.l1) === ckL1 &&
                normLayerDedupKey(other.layers?.l2) === ckL2
              );
            }),
        );
        if (dedupBySameAs || dedupByBothUnfootedLayers) {
          unfootedSet.delete('CK');
        }
      }
    }

    const failedSet = new Set<string>([...brokenSet, ...unfootedSet, ...concededSet, ...notAnswered.keys()]);
    const failedLinks: string[] = [];
    const seenFailed = new Set<string>();
    for (const l of sideLinks) {
      const id = l.id.trim().toUpperCase();
      if (failedSet.has(id) && !seenFailed.has(id)) {
        seenFailed.add(id);
        failedLinks.push(id);
      }
    }
    for (const id of failedSet) {
      if (!seenFailed.has(id)) {
        seenFailed.add(id);
        failedLinks.push(id);
      }
    }

    const narrowCap = Math.max(0, narrowedSpared - rules.narrowingsAllowed);
    const breaks = brokenSet.size;
    const unfooted = unfootedSet.size;
    const conceded = concededSet.size;
    const total = breaks + unfooted + conceded + narrowCap + notAnswered.size;
    return {
      bd: { breaks, unfooted, conceded, narrow_cap: narrowCap, ...(notAnswered.size > 0 ? { not_answered: notAnswered.size } : {}), total },
      unfootedSet,
      rawUnfootedSet,
      concededSet,
      failedSet,
      failedLinks,
      narrowedLinks,
      notAnswered,
      failedBy: failedLinkShownOn(side) ? failedByOf(failedLinks, brokenAt, enteredConcededSet, missed) : [],
    };
  };

  const defCalc = computeSide(DEFENDER_COUNT_RULES, brokenDef, enteredConcededDef);
  const chalCalc = computeSide(CHALLENGER_COUNT_RULES, brokenChal, enteredConcededChal);

  // F1 (`WALL-15804` / `Q2`), `WALL-19978`, & `WALL-20042 D1`:
  // - Display keystone (`explicitDefKeystoneId`) is recognized ONLY when explicitly named on the sheet
  //   (`is_keystone: true` or `opts.keystone_ids`), so a side with no named keystone never prints `KEYSTONE HELD`.
  // - Result fallback (`resultDefKeystoneId`, `WALL-20042 D1`): preserves the prior last-Defender-link fallback
  //   for chain-failure / result calculation when no Defender link is marked `is_keystone`.
  const defLinks = (ledger.links || []).filter(l => l.side === 'DEFENDER');
  const explicitDefKeystoneId = defNull
    ? ''
    : defLinks.find(l => l.is_keystone === true)?.id?.trim().toUpperCase() ||
      [...keystoneIds].find(id => defLinks.some(l => l.id.trim().toUpperCase() === id)) ||
      '';
  const hasDefKeystone = explicitDefKeystoneId !== '';
  let resultDefKeystoneId = explicitDefKeystoneId;
  // The last link that is left is not the keystone of a side whose keystone is NULL.
  if (!resultDefKeystoneId && !defNull && defLinks.length > 0) {
    let maxNum = -1;
    for (const l of defLinks) {
      const m = l.id.match(/(\d+)/);
      const n = m ? Number(m[1]) : 0;
      if (n >= maxNum) {
        maxNum = n;
        resultDefKeystoneId = l.id.trim().toUpperCase();
      }
    }
  }
  const keystoneId = explicitDefKeystoneId;
  const defKeystoneBroken =
    cfoDef ||
    keystoneConceded('DEFENDER') ||
    (resultDefKeystoneId !== '' &&
      (brokenDef.has(resultDefKeystoneId) ||
        defCalc.concededSet.has(resultDefKeystoneId) ||
        defCalc.rawUnfootedSet.has(resultDefKeystoneId) ||
        defCalc.notAnswered.has(resultDefKeystoneId)));
  const defKsExcessNarrowed =
    hasDefKeystone &&
    !defKeystoneBroken &&
    defCalc.bd.narrow_cap > 0 &&
    defCalc.narrowedLinks.includes(keystoneId);
  const keystone: DerivedSeatOutcome['keystone'] = defNull ? 'NULL' : defKeystoneBroken ? 'BROKEN' : 'STANDS';

  const chalLinks = (ledger.links || []).filter(l => l.side === 'CHALLENGER');
  const chalKeystoneId = chalNull
    ? ''
    : chalLinks.find(l => l.is_keystone === true || l.id.trim().toUpperCase() === 'CK')?.id?.trim().toUpperCase() ||
      [...keystoneIds].find(id => chalLinks.some(l => l.id.trim().toUpperCase() === id)) ||
      '';
  const hasChalKeystone = chalKeystoneId !== '';
  const chalKeystoneBroken =
    cfoChal ||
    keystoneConceded('CHALLENGER') ||
    (chalKeystoneId !== '' &&
      (brokenChal.has(chalKeystoneId) ||
        chalCalc.concededSet.has(chalKeystoneId) ||
        chalCalc.rawUnfootedSet.has(chalKeystoneId) ||
        chalCalc.notAnswered.has(chalKeystoneId)));
  const chalKsExcessNarrowed =
    hasChalKeystone &&
    !chalKeystoneBroken &&
    chalCalc.bd.narrow_cap > 0 &&
    chalCalc.narrowedLinks.includes(chalKeystoneId);
  const chal_keystone: DerivedSeatOutcome['chal_keystone'] = chalNull ? 'NULL' : hasChalKeystone || chalKeystoneBroken
    ? chalKeystoneBroken
      ? 'BROKEN'
      : 'STANDS'
    : undefined;

  // Four Settled Standing Labels (`WALL-19967 B`, `19969 A`, `19970`, `19974 A`, `19975`, `19978`):
  // - OPEN collisions include `UNDERDETERMINED`, `UNREADABLE`, `NOT_ENTERED`, empty grade, or `not_entered_no_layers`.
  // - Failed links are listed under FAILED only (never also in OPEN or NOT PRESSED).
  // - Unfinished items (`UNREADABLE`, `NOT_ENTERED`, empty status/grade, or `not_entered_no_layers`)
  //   are tracked per side so an unfinished sheet NEVER becomes `SELF-SUPPORTED`.
  // - Link counts: `total_links` = every distinct link of that side (keystone included);
  //   `sustained_links` = `Math.max(0, total_links - bd.total)` (undecided challenges count as sustained).
  const buildLinkSummary = (
    rules: SeatCountRules,
    sideLinks: LedgerLinkEntry[],
    bd: SideBreakdown,
    failedSet: Set<string>,
    failedLinks: string[],
    narrowedLinks: string[],
    sideKeystoneId: string,
    sideKeystoneFailed: boolean,
    notAnswered: Map<string, string[]>,
    failedBy: FailedBy[],
  ): SideStandingLinkSummary => {
    const side = rules.side;
    const pressedSet = new Set<string>();
    const openCandidateSet = new Set<string>();
    const unfinishedItems: string[] = [];
    const seenUnfinished = new Set<string>();
    const markUnfinished = (itemId: string) => {
      const norm = itemId.trim().toUpperCase();
      if (norm && !seenUnfinished.has(norm)) {
        seenUnfinished.add(norm);
        unfinishedItems.push(norm);
      }
    };
    for (const c of ledger.collisions || []) {
      const rawId = rules.linkOf(c);
      const id = String(rawId || '').trim().toUpperCase();
      if (rawId && (isUnfinishedGrade(rules, c.grade) || c.not_entered_no_layers === true)) {
        markUnfinished(c.id || id || 'COLLISION');
      }
      if (!id) continue;
      pressedSet.add(id);
      if (isOpenGrade(rules, c.grade, c.not_entered_no_layers)) {
        openCandidateSet.add(id);
      }
    }
    for (const a of ledger.answer_checks || []) {
      if (!a || a.side !== side) continue;
      if (isUnfinishedGrade(rules, a.grade) || a.not_entered_no_layers === true) {
        markUnfinished(a.id || 'ANSWER_CHECK');
      }
    }
    const excessNarrowedSet = new Set(
      narrowedLinks.slice(rules.narrowingsAllowed).map(id => id.trim().toUpperCase()).filter(Boolean),
    );
    const distinctLinkIds = new Set<string>();
    const openLinks: string[] = [];
    const seenOpen = new Set<string>();
    const notPressedLinks: string[] = [];
    const seenNotPressed = new Set<string>();
    for (const l of sideLinks) {
      const id = l.id.trim().toUpperCase();
      if (!id) continue;
      distinctLinkIds.add(id);
      const isUnfinishedLink = isUnfinishedGrade(rules, l.status) || l.not_entered_no_layers === true;
      if (isUnfinishedLink) markUnfinished(id);
      const isFailedOrExcess = failedSet.has(id) || excessNarrowedSet.has(id);
      const isOpenLink = openCandidateSet.has(id) || isUnfinishedLink;
      if (isOpenLink && !isFailedOrExcess && !seenOpen.has(id)) {
        seenOpen.add(id);
        openLinks.push(id);
      } else if (!isOpenLink && !isFailedOrExcess && !pressedSet.has(id) && !seenNotPressed.has(id)) {
        seenNotPressed.add(id);
        notPressedLinks.push(id);
      }
    }
    for (const id of failedSet) {
      if (id) distinctLinkIds.add(id);
    }
    if (sideKeystoneId) distinctLinkIds.add(sideKeystoneId);
    for (const id of openCandidateSet) {
      if (!failedSet.has(id) && !excessNarrowedSet.has(id) && !seenOpen.has(id)) {
        seenOpen.add(id);
        openLinks.push(id);
      }
    }
    const totalLinks = distinctLinkIds.size;
    // WALL-19995 B (confirmed WALL-19997 E): first number is links pressed and standing;
    // links nobody pressed (that did NOT fail, e.g. by own concession or excess narrowing) are counted separately as NOT CHALLENGED.
    // Keep open_links and not_pressed_links strictly disjoint for display (WALL-17728 R3 / WALL-17745 N3),
    // while counting every unpressed non-failed distinct link in notChallengedLinks so unpressed UNREADABLE/NOT_ENTERED links never inflate sustained_links.
    let notChallengedLinks = 0;
    let pressedStandingCount = 0;
    for (const id of distinctLinkIds) {
      if (failedSet.has(id) || excessNarrowedSet.has(id)) continue;
      if (pressedSet.has(id)) {
        pressedStandingCount++;
      } else {
        notChallengedLinks++;
      }
    }
    const sustainedLinks = Math.min(pressedStandingCount, Math.max(0, totalLinks - bd.total - notChallengedLinks));
    const keystonePressed = Boolean(sideKeystoneId) && pressedSet.has(sideKeystoneId);
    const keystoneStatus: KeystoneDisplayStatus | 'NONE' = sideKeystoneFailed
      ? KEYSTONE_STATUS_BROKEN
      : !sideKeystoneId
        ? 'NONE'
        : keystonePressed
          ? KEYSTONE_STATUS_HELD
          : KEYSTONE_STATUS_NOT_CHALLENGED;
    const misses = (ledger.answer_checks || []).filter(a => a && a.side === side && a.grade === 'MISSES').length;
    return {
      failed_links: failedLinks,
      ...(notAnswered.size > 0 ? { not_answered_links: [...notAnswered].map(([id, verses]) => ({ id, verses })) } : {}),
      ...(failedBy.length > 0 ? { failed_by: failedBy } : {}),
      ...(narrowedLinks.length > 0 ? { narrowed_links: narrowedLinks } : {}),
      open_links: openLinks,
      not_pressed_links: notPressedLinks,
      misses,
      keystone_id: sideKeystoneId || null,
      total_links: totalLinks,
      sustained_links: sustainedLinks,
      not_challenged_links: notChallengedLinks,
      keystone_pressed: keystonePressed,
      keystone_status: keystoneStatus,
      keystone_failed: sideKeystoneFailed,
      no_keystone_named: false,
      ...(unfinishedItems.length > 0 ? { unfinished_items: unfinishedItems } : {}),
    };
  };

  const def_links_summary = buildLinkSummary(
    DEFENDER_COUNT_RULES,
    defLinks,
    defCalc.bd,
    defCalc.failedSet,
    defCalc.failedLinks,
    defCalc.narrowedLinks,
    keystoneId,
    defKeystoneBroken,
    defCalc.notAnswered,
    defCalc.failedBy,
  );
  const chal_links_summary = buildLinkSummary(
    CHALLENGER_COUNT_RULES,
    chalLinks,
    chalCalc.bd,
    chalCalc.failedSet,
    chalCalc.failedLinks,
    chalCalc.narrowedLinks,
    chalKeystoneId,
    chalKeystoneBroken,
    chalCalc.notAnswered,
    chalCalc.failedBy,
  );

  // `WALL-19991 A` & `WALL-19988 C`: compute chain failure and sheet result FIRST with ZERO change
  // to who wins, then set the standing label and keystone display status after the sheet's result
  // is known so a losing side (or a side with no named keystone) prints `HELD` nowhere.
  const defChainBroken = cfoDef || defKeystoneBroken || defCalc.bd.total >= DEFENDER_COUNT_RULES.failedLinksThatFailTheChain;
  const chalChainBroken = cfoChal || chalKeystoneBroken || chalCalc.bd.total >= CHALLENGER_COUNT_RULES.failedLinksThatFailTheChain;
  // No chain stands on a NULL keystone, and its side cannot win.
  const def_chain_failed = defChainBroken || defNull;
  const chal_chain_failed = chalChainBroken || chalNull;
  /** A Defender that falls by nothing but its NULL keystone loses only to a keystone that was pressed and held. */
  const chalWinsOverIt =
    defChainBroken || (hasChalKeystone && !chalKeystoneBroken && !chalKsExcessNarrowed && chal_links_summary.keystone_pressed === true);

  // L1 (`WALL-15993`): verdict_tag strictly HELD (Def stands) or BROKEN (Def breaks), zero PARTIAL.
  const verdict_tag: VerdictTag = def_chain_failed ? 'BROKEN' : 'HELD';

  // Ruling 185: Permanent 3-Line Symmetric Matrix (unchanged by standing display labels).
  const result_word: SeatResultWord = !def_chain_failed
    ? 'DEFENDER WINS'
    : !chal_chain_failed && chalWinsOverIt
      ? 'CHALLENGER WINS'
      : 'UNDERDETERMINED';

  const defWon = result_word === 'DEFENDER WINS';
  const chalWon = result_word === 'CHALLENGER WINS';

  const resolveSheetKeystoneStatus = (
    ksNull: boolean,
    ksFailed: boolean,
    ksExcessNarrowed: boolean,
    hasKeystone: boolean,
    ksPressed: boolean,
    sideWon: boolean,
  ): KeystoneDisplayStatus | 'NONE' => {
    if (ksNull) return KEYSTONE_STATUS_NULL;
    // Check failed/broken BEFORE narrowed/not_challenged (`#7118`, `WALL-20042 B`, Commitment 15).
    if (ksFailed) return KEYSTONE_STATUS_BROKEN;
    if (!hasKeystone) return 'NONE';
    if (ksExcessNarrowed) return KEYSTONE_STATUS_NARROWED_EXCESS;
    if (!ksPressed) return KEYSTONE_STATUS_NOT_CHALLENGED;
    return sideWon ? KEYSTONE_STATUS_HELD : KEYSTONE_STATUS_CHALLENGED_NOT_BROKEN;
  };

  const deriveSideStanding = (
    rules: SeatCountRules,
    ksNull: boolean,
    cfo: boolean,
    ksBroken: boolean,
    ksExcessNarrowed: boolean,
    hasKeystone: boolean,
    ksPressed: boolean,
    bdTotal: number,
    openCount: number,
    unfinishedCount: number,
    sideWon: boolean,
  ): { standing: ActiveStandingLabel; noKeystoneNamed: boolean } => {
    // WALL-19995 A (Operator 14:38 CST) + WALL-20000 (Operator 14:44 CST) + WALL-20042 B/D2 + Commitment 15:
    // Case 5: 2+ links failed (or forfeit) -> COLLAPSED (keystone line says BROKEN / NARROWED (EXCESS) if keystone failed).
    if (cfo || bdTotal >= rules.failedLinksThatFailTheChain) {
      return { standing: STANDING_COLLAPSED, noKeystoneNamed: false };
    }
    // The keystone is NULL, whatever the other links are.
    if (ksNull) return { standing: STANDING_KEYSTONE_NULL, noKeystoneNamed: false };
    // Case 4: ONLY the keystone failed (broken, conceded, withdrawn, or unfooted) -> KEYSTONE BROKEN.
    if (ksBroken) {
      return { standing: STANDING_KEYSTONE_BROKEN, noKeystoneNamed: false };
    }
    if (bdTotal === 1) {
      // WALL-20042 B & WALL-20055 B: if the ONE failed link IS the keystone via 3rd excess narrowing,
      // keystone still STANDS; print ONE LINK FAILED (never KEYSTONE HELD / KEYSTONE NOT CHALLENGED).
      if (ksExcessNarrowed) {
        return { standing: STANDING_ONE_LINK_FAILED, noKeystoneNamed: false };
      }
      // Case 3 (wins) vs Case 6 (does not win, or no keystone named):
      // - No keystone named -> ONE LINK FAILED (never KEYSTONE HELD, ZERO change to who wins;
      //   WALL-20042 D2: formatStandingDisplay omits "and the side did not win" when this side won).
      // - Side DOES NOT WIN (e.g., Challenger 1 non-keystone fail vs standing Defender) -> ONE LINK FAILED.
      // - Side WINS & a listed press reached keystone -> KEYSTONE HELD.
      // - Side WINS & NO listed press reached keystone -> KEYSTONE NOT CHALLENGED.
      if (!hasKeystone) {
        return { standing: STANDING_ONE_LINK_FAILED, noKeystoneNamed: true };
      }
      if (!sideWon) {
        return { standing: STANDING_ONE_LINK_FAILED, noKeystoneNamed: false };
      }
      return {
        standing: ksPressed ? STANDING_KEYSTONE_HELD : STANDING_KEYSTONE_NOT_CHALLENGED,
        noKeystoneNamed: false,
      };
    }
    // Case 2: 0 failed, >=1 undecided (or unfinished) -> UNBROKEN.
    if (openCount > 0 || unfinishedCount > 0) {
      return { standing: STANDING_UNBROKEN, noKeystoneNamed: false };
    }
    // Case 1: 0 failed, 0 undecided -> SELF-SUPPORTED.
    return { standing: STANDING_SELF_SUPPORTED, noKeystoneNamed: false };
  };

  const defUnfinishedCount = (def_links_summary.unfinished_items || []).length;
  const chalUnfinishedCount = (chal_links_summary.unfinished_items || []).length;
  const defRes = deriveSideStanding(
    DEFENDER_COUNT_RULES,
    defNull,
    cfoDef,
    defKeystoneBroken,
    defKsExcessNarrowed,
    hasDefKeystone,
    def_links_summary.keystone_pressed === true,
    defCalc.bd.total,
    def_links_summary.open_links.length,
    defUnfinishedCount,
    defWon,
  );
  const chalRes = deriveSideStanding(
    CHALLENGER_COUNT_RULES,
    chalNull,
    cfoChal,
    chalKeystoneBroken,
    chalKsExcessNarrowed,
    hasChalKeystone,
    chal_links_summary.keystone_pressed === true,
    chalCalc.bd.total,
    chal_links_summary.open_links.length,
    chalUnfinishedCount,
    chalWon,
  );
  if (defRes.noKeystoneNamed) def_links_summary.no_keystone_named = true;
  if (chalRes.noKeystoneNamed) chal_links_summary.no_keystone_named = true;

  const defense_standing: StandingLabel = defRes.standing;
  const challenge_standing: StandingLabel = chalRes.standing;
  const unfinished_sheet = defUnfinishedCount > 0 || chalUnfinishedCount > 0;
  const keystone_status: KeystoneDisplayStatus | 'NONE' = resolveSheetKeystoneStatus(
    defNull,
    defKeystoneBroken,
    defKsExcessNarrowed,
    hasDefKeystone,
    def_links_summary.keystone_pressed === true,
    defWon,
  );
  const chal_keystone_status: KeystoneDisplayStatus | 'NONE' = resolveSheetKeystoneStatus(
    chalNull,
    chalKeystoneBroken,
    chalKsExcessNarrowed,
    hasChalKeystone,
    chal_links_summary.keystone_pressed === true,
    chalWon,
  );
  if (defNull) def_links_summary.keystone_id = nullOf('DEFENDER')?.ids[0] ?? null;
  if (chalNull) chal_links_summary.keystone_id = nullOf('CHALLENGER')?.ids[0] ?? null;
  def_links_summary.keystone_status = keystone_status;
  chal_links_summary.keystone_status = chal_keystone_status;

  // Ruling 176: 0 vs 0 ringed alarm keys strictly on raw 0v0 counts (both chains stand with 0 failed links)
  const dual_self_supported_alarm =
    !def_chain_failed && !chal_chain_failed && defCalc.bd.total === 0 && chalCalc.bd.total === 0;

  // ASK 517 SQL parity: emit `<SIDE> LINK BROKEN` ONLY when that side's chain actually FAILED (`COLLAPSED`).
  const brokenParts: string[] = [];
  if (defChainBroken) brokenParts.push('DEFENDER LINK BROKEN');
  if (chalChainBroken) brokenParts.push('CHALLENGER LINK BROKEN');
  const broken_lines_flag = brokenParts.length > 0 ? brokenParts.join(', ') : 'none';

  return {
    ...(noGround.length > 0 ? { ground_not_shown: noGround } : {}),
    ...(breaksWithoutShowing.length > 0 ? { breaks_not_shown: breaksWithoutShowing } : {}),
    ...(footingsWithoutShowing.length > 0 ? { footings_not_shown: footingsWithoutShowing } : {}),
    verdict_tag,
    result_word,
    defense_standing,
    challenge_standing,
    keystone,
    ...(chal_keystone ? { chal_keystone } : {}),
    keystone_status,
    chal_keystone_status,
    def_keystone_named: hasDefKeystone,
    chal_keystone_named: hasChalKeystone,
    ...(unfinished_sheet ? { unfinished_sheet: true } : {}),
    def_breakdown: defCalc.bd,
    chal_breakdown: chalCalc.bd,
    def_links_summary,
    chal_links_summary,
    conceded_links: defCalc.bd.total,
    challenger_conceded_links: chalCalc.bd.total,
    conceded_split: `${defCalc.bd.total}v${chalCalc.bd.total}`,
    dual_self_supported_alarm,
    def_chain_failed,
    chal_chain_failed,
    broken_lines_flag,
    ...(standing.size > 0 ? { entered_concedes_standing: [...standing] } : {}),
    ...(nulls.length > 0 ? { null_keystones: nulls } : {}),
  };
}

/**
 * Pure panel aggregator: strict majority (`> n / 2`, e.g., 2 of 3) with same verdict word decides,
 * else `UNDERDETERMINED` (fewer than 2 seated judges -> `NO VERDICT`).
 */
export function aggregatePanelOutcomes(seats: PanelSeatSummary[]): PanelVerdictResult {
  const seated = (seats || []).filter(s => s && s.removed !== true);
  const n = seated.length;
  if (n < 2) {
    return {
      outcome: 'NO VERDICT',
      panel_verdict: 'NO VERDICT',
      panel_split: n === 1 ? '1-0' : null,
      seated_count: n,
      defender_wins: 0,
      challenger_wins: 0,
      undetermined: 0,
      dual_alarm_seats: [],
      dual_self_supported_alarm: false,
    };
  }

  let dw = 0;
  let cw = 0;
  let uw = 0;
  let heldCount = 0;
  let brokenCount = 0;
  const dualAlarmSeats: string[] = [];

  for (const s of seated) {
    if (s.derived.result_word === 'DEFENDER WINS') dw++;
    else if (s.derived.result_word === 'CHALLENGER WINS') cw++;
    else uw++;
    if (s.derived.verdict_tag === 'HELD') heldCount++;
    else brokenCount++;
    if (s.derived.dual_self_supported_alarm) dualAlarmSeats.push(s.seat);
  }

  const uncountedMissingLayersSeats = (seats || []).filter(
    s => isSeatNotCounted(s),
  ).length;

  // WALL-17748 S1: when a seat was left out for missing layers and the remaining 2 seats differ
  // on Step 1 result word (Defender vs Challenger, Defender vs Underdetermined, or Challenger vs
  // Underdetermined), panel outcome and verdict MUST be NO VERDICT.
  if (uncountedMissingLayersSeats > 0 && n === 2 && dw < 2 && cw < 2 && uw < 2) {
    return {
      outcome: 'NO VERDICT',
      panel_verdict: 'NO VERDICT',
      panel_split: uw > 0 ? `${dw}-${cw}-${uw}` : '1-1',
      seated_count: n,
      defender_wins: dw,
      challenger_wins: cw,
      undetermined: uw,
      dual_alarm_seats: dualAlarmSeats,
      dual_self_supported_alarm: dualAlarmSeats.length > 0,
    };
  }

  // N3: align 2-seat HELD+BROKEN split with live governing SQL `public.derive_debate_outcome` (stages_persist.ts:1903-1959).
  if (n === 2 && heldCount === 1 && brokenCount === 1) {
    return {
      outcome: 'UNGRADED \u2014 REVIEW',
      panel_verdict: 'CONTESTED',
      panel_split: '1-1',
      seated_count: n,
      defender_wins: dw,
      challenger_wins: cw,
      undetermined: uw,
      dual_alarm_seats: dualAlarmSeats,
      dual_self_supported_alarm: dualAlarmSeats.length > 0,
    };
  }

  const maj = Math.floor(n / 2) + 1;
  const panel_verdict: PanelVerdictResult['panel_verdict'] =
    heldCount >= maj ? 'HELD' : brokenCount >= maj ? 'BROKEN' : 'SPLIT';

  let outcome: PanelVerdictResult['outcome'];
  let panel_split: string;
  if (dw * 2 > n) {
    outcome = 'DEFENDER PREVAILS';
    panel_split = `${dw}-${n - dw}`;
  } else if (cw * 2 > n) {
    outcome = 'CHALLENGER PREVAILS';
    panel_split = `${cw}-${n - cw}`;
  } else {
    outcome = 'UNDERDETERMINED';
    if (uw === n) panel_split = `${dw}-${cw}-${uw}`;
    else if (uw === 0) panel_split = `${Math.max(dw, cw)}-${Math.min(dw, cw)}`;
    else panel_split = `${dw}-${cw}-${uw}`;
  }

  return {
    outcome,
    panel_verdict,
    panel_split,
    seated_count: n,
    defender_wins: dw,
    challenger_wins: cw,
    undetermined: uw,
    dual_alarm_seats: dualAlarmSeats,
    dual_self_supported_alarm: dualAlarmSeats.length > 0,
  };
}

/** Printed only where a link failed so; every earlier line stays as it was. */
const notAnsweredTail = (bd: SideBreakdown): string => (bd.not_answered ? `, not_answered=${bd.not_answered}` : '');

export function formatSideStandingLine(
  label: 'DEFENSE STANDING' | 'CHALLENGE STANDING',
  standing: StandingLabel,
  bd: SideBreakdown,
  summary?: SideStandingLinkSummary,
  sideWon?: boolean,
): string {
  const detailTail = `(total=${bd.total}: breaks=${bd.breaks}, unfooted=${bd.unfooted}, conceded=${bd.conceded}, narrow_cap=${bd.narrow_cap}${notAnsweredTail(bd)})`;
  const head = formatStandingDisplay(standing, {
    sustainedLinks: summary?.sustained_links,
    totalLinks: summary?.total_links,
    notChallengedLinks: summary?.not_challenged_links,
    keystoneFailed: summary?.keystone_failed,
    keystoneStatus: summary?.keystone_status,
    sideWon,
    noKeystoneNamed: summary?.no_keystone_named,
    includeDefinition: true,
  });
  if (!summary) {
    return `${label}: ${head} ${detailTail}`;
  }
  const segments: string[] = [];
  // R2 (`WALL-17728`): when 3+ narrowed links add to failed links (`bd.narrow_cap > 0`),
  // print `<n> FAILED: OVER THE TWO NARROWED LINKS ALLOWED (<every narrowed link>)` on both sides alike.
  const narrowCapNote =
    bd.narrow_cap > 0 && Array.isArray(summary.narrowed_links) && summary.narrowed_links.length > 0
      ? `OVER THE TWO NARROWED LINKS ALLOWED (${summary.narrowed_links.join(', ')})`
      : '';
  const failedDetailParts: string[] = [];
  if (summary.failed_links.length > 0) failedDetailParts.push(summary.failed_links.join(', '));
  if (narrowCapNote) failedDetailParts.push(narrowCapNote);
  segments.push(
    failedDetailParts.length > 0
      ? `${bd.total} FAILED: ${failedDetailParts.join('; ')}`
      : `${bd.total} FAILED`,
  );
  if (summary.not_answered_links?.length) {
    segments.push(`PRESS NOT ANSWERED: ${summary.not_answered_links.map(l => `${l.id} (${l.verses.join(', ')})`).join('; ')}`);
  }
  const openCount = summary.open_links.length;
  const openHead = openCount === 1 ? '1 LINK OPEN' : `${openCount} LINKS OPEN`;
  segments.push(openCount > 0 ? `${openHead}: ${summary.open_links.join(', ')}` : openHead);
  if (summary.not_pressed_links.length > 0) {
    const ks = summary.keystone_id ? summary.keystone_id.toUpperCase() : '';
    const npFormatted = summary.not_pressed_links.map(id =>
      ks && id.toUpperCase() === ks ? `${id} (KEYSTONE)` : id,
    );
    segments.push(`NOT PRESSED: ${npFormatted.join(', ')}`);
  }
  segments.push(`MISSES: ${summary.misses}`);
  return `${label}: ${head} -- ${segments.join('; ')} ${detailTail}`;
}

/**
 * One-shot pure markdown renderer (never re-parsed for grading!).
 * Emits readable sections + ONE `[LEDGER DETAIL -- v0.73.0 ...]` + ONE terminal `[AUDIT v61 ...]` stamp.
 */
export function renderLedgerMarkdown(
  seat: string,
  written: VerdictLedger,
  derived: DerivedSeatOutcome,
  phase2Extras?: {
    acknowledgmentBlock?: string;
    judgeRecordBlock?: string;
    oversightAnswers?: JudgeOversightAnswer[];
    tempLayerStatements?: TempLayerStatementSeatReport | null;
    layersSendBack?: JudgeLayersSendBackReport | null;
    notCountedMissingLayersLine?: string | null;
    unfinishedSheetReplyNote?: string | null;
  },
): string {
  const ledger = withoutNullKeystones(written, derived.null_keystones || [])!;
  const fmtLayers = (l?: FourLayers): string => {
    if (!l) return '';
    const parts: string[] = [];
    if (l.l1) parts.push(`[L1] ${l.l1}`);
    if (l.l2) parts.push(`[L2] ${l.l2}`);
    if (l.l3) parts.push(`[L3] ${l.l3}`);
    if (l.links) {
      if (typeof l.links === 'string') {
        if (l.links.trim()) parts.push(`[LINKS] ${l.links.trim()}`);
      } else {
        const lkParts: string[] = [];
        for (const [k, v] of Object.entries(l.links)) {
          if (typeof v === 'string' && v.trim()) lkParts.push(`${k}: ${v.trim()}`);
        }
        if (lkParts.length > 0) parts.push(`[LINKS] ${lkParts.join(' ; ')}`);
      }
    }
    if (l.l4) parts.push(`[L4] ${l.l4}`);
    if (l.miss_ground) parts.push(missGroundText(l.miss_ground));
    if (l.open_words) parts.push(openWordsText(l));
    if (l.statement) parts.push(`STATEMENT: ${l.statement}`);
    return parts.join(' | ');
  };

  const fmtPartChange = (kind: SheetPartChange['kind'], id: string): string =>
    (ledger.sheet_part_changes || [])
      .filter(ch => ch.kind === kind && ch.id === id.trim().toUpperCase())
      .map(ch =>
        ch.taken
          ? ` -- CHANGED FROM ${ch.from} TO ${ch.to}: ${ch.why}`
          : ` -- CHANGE NOT TAKEN${ch.to ? ` (${ch.to})` : ''}: ${ch.reason || ''}`,
      )
      .join('');

  const failedBy = { DEFENDER: derived.def_links_summary?.failed_by, CHALLENGER: derived.chal_links_summary?.failed_by };
  const linkLines = (ledger.links || []).map(l => {
    const ks = l.is_keystone ? ' (KEYSTONE)' : '';
    const ne = l.not_entered_no_layers ? ` [${l.not_entered_reason || 'NOT ENTERED: NO LAYERS'}]` : '';
    const tail = [l.reason, fmtLayers(l.layers)].filter(Boolean).join(' -- ');
    const counts =
      l.status !== 'CONCEDED' && derived.entered_concedes_standing?.includes(l.id.trim().toUpperCase())
        ? ' [ENTERED CONCEDED: IT COUNTS AS CONCEDED]'
        : '';
    return `- ${l.side} ${l.id}${ks}: ${l.status}${ne}${footingNotShownMark(l.id, derived.footings_not_shown)}${counts}${failedLinkMarks(failedBy[l.side], l.id)}${l.ground_check ? ` -- ${l.ground_check}` : ''}${tail ? ` -- ${tail}` : ''}${fmtPartChange('link', l.id)}`;
  });

  const fmtRowsAnswered = (entries?: LedgerRowAnsweredEntry[]): string => {
    if (!Array.isArray(entries) || entries.length === 0) return '';
    return entries
      .map(e => {
        const rs = (e.rows || []).join(', ');
        const w = e.words ? ` "${e.words}"` : '';
        const ans = e.answer ? `: ${e.answer}` : '';
        return `[${rs}]${w}${ans}`;
      })
      .join(' ; ');
  };

  const fmtMeanings = (entries?: LedgerMeaningEntry[]): string => {
    if (!Array.isArray(entries) || entries.length === 0) return '';
    return entries
      .map(m => {
        const rul = m.ruling ? ` [${m.ruling}]` : '';
        const laid = Array.isArray(m.laid) && m.laid.length > 0 ? ` (laid: ${m.laid.join(', ')})` : '';
        return `${m.side}${rul}: ${m.meaning}${laid}`;
      })
      .join(' | ');
  };

  const ansLines = (ledger.answer_checks || []).map(a => {
    const ne = a.not_entered_no_layers ? ` [${a.not_entered_reason || 'NOT ENTERED: NO LAYERS'}]` : '';
    const q = a.quoted_answer ? ` -- ANSWER: "${a.quoted_answer}"` : '';
    const raText = a.grade === 'MISSES' ? fmtRowsAnswered(a.rows_answered) : '';
    const ra = raText ? ` -- ROWS ANSWERED: ${raText}` : '';
    const mh = a.grade === 'MISSES' && a.missed_half ? ` -- MISSED HALF: "${a.missed_half}"` : '';
    const wfLacks =
      Array.isArray(a.weigh_first_lacks) && a.weigh_first_lacks.length > 0
        ? ` -- ${a.weigh_first_lacks.join(' -- ')}`
        : '';
    const lay = [fmtLayers(a.layers), a.quote_not_found ? QUOTE_NOT_FOUND : ''].filter(Boolean).join(' -- ');
    const ng = missGroundMark(a.id, derived.ground_not_shown);
    return `- ${a.id} (${a.side} ${a.verse}): ${a.grade}${ne}${ng}${q}${ra}${mh}${wfLacks}${lay ? ` -- ${lay}` : ''}${fmtPartChange('answer_check', a.id)}`;
  });

  const colLines = (ledger.collisions || []).map(c => {
    const pairLabel =
      c.def_link && c.chal_link
        ? `${c.def_link} vs ${c.chal_link}`
        : c.def_link
          ? `${c.def_link} (DEFENDER)`
          : `${c.chal_link || '?'} (CHALLENGER)`;
    const ne = c.not_entered_no_layers ? ` [${c.not_entered_reason || 'NOT ENTERED: NO LAYERS'}]` : '';
    const q = c.quoted_answer ? ` -- ANSWER: "${c.quoted_answer}"` : '';
    const why = c.why_not_fit ? ` -- WHY: ${c.why_not_fit}` : '';
    const mText = fmtMeanings(c.meanings);
    const mSeg = mText ? ` -- MEANINGS: ${mText}` : '';
    const baSeg = c.both_agree ? ` -- BOTH AGREE: ${c.both_agree}` : '';
    const raText = fmtRowsAnswered(c.rows_answered) || (c.layers?.rows_answered || []).join(', ');
    const raSeg = raText ? ` -- ROWS ANSWERED: ${raText}` : '';
    const wfLacks =
      Array.isArray(c.weigh_first_lacks) && c.weigh_first_lacks.length > 0
        ? ` -- ${c.weigh_first_lacks.join(' -- ')}`
        : '';
    const rsn = c.reason ? ` -- REASON: ${c.reason}` : '';
    const lay = fmtLayers(c.layers);
    return `- ${c.id}: ${pairLabel} (${c.pressed_verse || c.verse}): ${c.grade}${ne}${breakNotShownMark(c.id, derived.breaks_not_shown)}${q}${why}${mSeg}${baSeg}${raSeg}${wfLacks}${rsn}${lay ? ` -- ${lay}` : ''}`;
  });

  const d = derived.def_breakdown;
  const c = derived.chal_breakdown;
  const defKsDetailTag: KeystoneDisplayStatus | 'STANDS' | 'NONE' =
    derived.keystone_status ??
    (derived.def_keystone_named === false && derived.keystone !== 'BROKEN' ? 'NONE' : derived.keystone);
  const chalKsDetailTag: KeystoneDisplayStatus | 'STANDS' | 'NONE' =
    derived.chal_keystone_status ?? derived.chal_keystone ?? 'NONE';
  const defNcDetailSeg =
    typeof derived.def_links_summary?.not_challenged_links === 'number' &&
    derived.def_links_summary.not_challenged_links > 0
      ? `, nc=${derived.def_links_summary.not_challenged_links}`
      : '';
  const chalNcDetailSeg =
    typeof derived.chal_links_summary?.not_challenged_links === 'number' &&
    derived.chal_links_summary.not_challenged_links > 0
      ? `, nc=${derived.chal_links_summary.not_challenged_links}`
      : '';
  const defLinksDetailSeg =
    typeof derived.def_links_summary?.sustained_links === 'number' &&
    typeof derived.def_links_summary?.total_links === 'number'
      ? `, links=${derived.def_links_summary.sustained_links}/${derived.def_links_summary.total_links}${defNcDetailSeg}`
      : '';
  const chalLinksDetailSeg =
    typeof derived.chal_links_summary?.sustained_links === 'number' &&
    typeof derived.chal_links_summary?.total_links === 'number'
      ? `, links=${derived.chal_links_summary.sustained_links}/${derived.chal_links_summary.total_links}${chalNcDetailSeg}`
      : '';
  const detailLine =
    `[LEDGER DETAIL -- v0.73.0 | ` +
    `DEF ${derived.defense_standing} (breaks=${d.breaks}, unfooted=${d.unfooted}, conceded=${d.conceded}, narrow_cap=${d.narrow_cap}${notAnsweredTail(d)}, KS=${defKsDetailTag}${defLinksDetailSeg}) | ` +
    `CHAL ${derived.challenge_standing} (breaks=${c.breaks}, unfooted=${c.unfooted}, conceded=${c.conceded}, narrow_cap=${c.narrow_cap}${notAnsweredTail(c)}, KS=${chalKsDetailTag}${chalLinksDetailSeg})]`;

  const auditLine =
    `[AUDIT v61: ENGINE RESULT -- SEAT: ${seat}; WORD: ${derived.result_word}; RULE: Ruling 185; BROKEN LINES ${derived.broken_lines_flag}; END]`;

  const statementLines =
    Array.isArray(ledger.statement) && ledger.statement.length > 0
      ? [
          '',
          'THE STATEMENT',
          ...ledger.statement.flatMap(st => {
            const lay = fmtLayers(st.layers);
            return [
              `- ${st.side} ${st.point} [${st.round}]: "${st.line}"`,
              ...(lay ? [`  ${lay}`] : []),
            ];
          }),
        ]
      : [];

  const checkedOverrides = (ledger.concede_answers || []).filter(ca => ca.override_ground_status);
  const concedeAnsLines =
    checkedOverrides.length > 0
      ? [
          '',
          'OVERRIDES OF A CONCEDE',
          ...checkedOverrides.map(ca => {
            const lay = fmtLayers(ca.layers);
            return `- LINK ${ca.id}, OVERRIDE by ${displaySeatName(seat)}: ${formatOverrideOutcome(ca)}${lay ? ` -- ${lay}` : ''}`;
          }),
        ]
      : [];

  const agreed = decisionStatementsEnabled()
    ? (ledger.concede_answers || []).filter(ca => !ca.override_ground_status && (ca.layers?.statement || ca.not_entered_no_layers))
    : [];
  if (agreed.length > 0) {
    concedeAnsLines.push(
      '',
      'ANSWERS TO A CONCEDE',
      ...agreed.map(ca => `- LINK ${ca.id}: ${ca.answer}${ca.not_entered_no_layers ? ` [${ca.not_entered_reason}]` : ''} -- ${fmtLayers(ca.layers)}`),
    );
  }
  const statementAnswerLines =
    decisionStatementsEnabled() && (ledger.statement_answers || []).length > 0
      ? [
          '',
          "THE ANSWERS TO THE JUDGE'S OWN STATEMENT",
          ...ledger.statement_answers!.map(
            sa => `- ${sa.side} ${sa.point} (${sa.id}): ${sa.grade}${sa.not_entered_no_layers ? ` [${sa.not_entered_reason}]` : ''} -- ${fmtLayers(sa.layers)}`,
          ),
        ]
      : [];

  const phase2AckLines =
    phase2Extras?.acknowledgmentBlock && phase2Extras.acknowledgmentBlock.trim()
      ? ['', 'THE ACKNOWLEDGMENT', phase2Extras.acknowledgmentBlock.trim()]
      : [];
  const phase2OversightAnsLines =
    Array.isArray(phase2Extras?.oversightAnswers) && phase2Extras.oversightAnswers.length > 0
      ? [
          '',
          'OVERSIGHT ANSWERS (V5)',
          ...phase2Extras.oversightAnswers.map(a => {
            const lay = fmtLayers(a.layers || undefined);
            const notAppliedTag = a.not_applied
              ? ` [NOT APPLIED${a.not_applied_reason ? `: ${a.not_applied_reason}` : ''}]`
              : '';
            return `- ${a.item_id}: ${a.answer}${a.grade ? ` -> ${a.grade}` : ''}${notAppliedTag}${a.words ? ` -- "${a.words}"` : ''}${lay ? ` | ${lay}` : ''}`;
          }),
        ]
      : [];
  const tempLayerStmtText = formatTempLayerStatementsSection(phase2Extras?.tempLayerStatements);
  const tempLayerStmtLines = tempLayerStmtText ? ['', tempLayerStmtText] : [];
  const layersSendBackText = formatJudgeLayersSendBackSection(phase2Extras?.layersSendBack, ledger);
  const layersSendBackLines = layersSendBackText ? ['', layersSendBackText] : [];
  const phase2RecordLines =
    phase2Extras?.judgeRecordBlock && phase2Extras.judgeRecordBlock.trim()
      ? ['', phase2Extras.judgeRecordBlock.trim()]
      : [];

  const notCountedBannerLines =
    phase2Extras?.notCountedMissingLayersLine && phase2Extras.notCountedMissingLayersLine.trim()
      ? [phase2Extras.notCountedMissingLayersLine.trim(), '']
      : [];
  const unfinishedNoteLines =
    phase2Extras?.unfinishedSheetReplyNote && phase2Extras.unfinishedSheetReplyNote.trim()
      ? [`NOTE IN THE JUDGE'S REPLY TO THE UNGRADED ITEMS: ${phase2Extras.unfinishedSheetReplyNote.trim()}`, '']
      : [];

  const defKsId = derived.def_links_summary?.keystone_id || '';
  const chalKsId = derived.chal_links_summary?.keystone_id || '';
  const defKsStatus = derived.keystone_status ?? (derived.keystone === 'BROKEN' ? KEYSTONE_STATUS_BROKEN : KEYSTONE_STATUS_NOT_CHALLENGED);
  const chalKsStatus = derived.chal_keystone_status ?? (derived.chal_keystone === 'BROKEN' ? KEYSTONE_STATUS_BROKEN : chalKsId ? KEYSTONE_STATUS_NOT_CHALLENGED : 'NONE');
  const defKeystoneLine = defKsId
    ? `KEYSTONE: ${defKsId} -- ${defKsStatus}`
    : defKsStatus === KEYSTONE_STATUS_BROKEN || defKsStatus === KEYSTONE_STATUS_NULL
      ? `KEYSTONE: ${defKsStatus}`
      : 'KEYSTONE: NONE (no keystone named)';
  const chalKeystoneLine = chalKsId
    ? `CHALLENGER KEYSTONE: ${chalKsId} -- ${chalKsStatus}`
    : chalKsStatus === KEYSTONE_STATUS_BROKEN || chalKsStatus === KEYSTONE_STATUS_NULL
      ? `CHALLENGER KEYSTONE: ${chalKsStatus}`
      : 'CHALLENGER KEYSTONE: NONE (no keystone named)';
  const isNotCountedUnfinished = Boolean(
    phase2Extras?.notCountedMissingLayersLine &&
      /ITEMS WITHOUT A GRADE/i.test(phase2Extras.notCountedMissingLayersLine),
  );
  const defStandingLine = isNotCountedUnfinished
    ? 'DEFENSE STANDING: NOT COUNTED (unfinished sheet)'
    : formatSideStandingLine(
        'DEFENSE STANDING',
        derived.defense_standing,
        d,
        derived.def_links_summary,
        derived.result_word === 'DEFENDER WINS',
      );
  const chalStandingLine = isNotCountedUnfinished
    ? 'CHALLENGE STANDING: NOT COUNTED (unfinished sheet)'
    : formatSideStandingLine(
        'CHALLENGE STANDING',
        derived.challenge_standing,
        c,
        derived.chal_links_summary,
        derived.result_word === 'CHALLENGER WINS',
      );

  return [
    ...notCountedBannerLines,
    ...unfinishedNoteLines,
    'DERIVED SUMMARY',
    `VERDICT: ${derived.verdict_tag}`,
    `RESULT: ${derived.result_word}`,
    defKeystoneLine,
    chalKeystoneLine,
    ...(derived.null_keystones || []).map(k => `${[k.side, k.ids[0]].filter(Boolean).join(' ')} -- ${nullKeystoneLine(k)}`),
    defStandingLine,
    chalStandingLine,
    ...(!isNotCountedUnfinished && derived.dual_self_supported_alarm
      ? [`ALARM: RULING 176 -- 0 vs 0 (DEFENSE ${derived.defense_standing} / CHALLENGE ${derived.challenge_standing})`]
      : []),
    ...phase2AckLines,
    ...statementLines,
    '',
    'LINKS',
    ...(linkLines.length ? linkLines : ['- none']),
    ...footingNotShownCounts(derived.footings_not_shown),
    '',
    'ANSWER CHECKS',
    ...(ansLines.length ? ansLines : ['- none']),
    ...missGroundCounts(derived.ground_not_shown),
    ...breakNotShownCounts(derived.breaks_not_shown),
    '',
    'COLLISIONS',
    ...(colLines.length ? colLines : ['- none']),
    ...concedeAnsLines,
    ...statementAnswerLines,
    ...resultStatementLines(ledger, resultByTheCountLine(ledger.links, failedBy)),
    ...layersSendBackLines,
    ...tempLayerStmtLines,
    ...phase2OversightAnsLines,
    ...phase2RecordLines,
    '',
    detailLine,
    auditLine,
  ].join('\n');
}

const resultStatementFields = (src: VerdictLedger): Pick<VerdictLedger, 'result_statement' | 'result_statement_older'> => ({
  ...(src.result_statement ? { result_statement: src.result_statement } : {}),
  ...(src.result_statement_older ? { result_statement_older: true } : {}),
});

/** The sheet after a reply that may have changed grades: `given` is taken where one did change, and else the first one stands. */
export function withResultStatementAfter(before: VerdictLedger, after: VerdictLedger, given: string | undefined, older = false): VerdictLedger {
  if (!decisionStatementsEnabled()) return after;
  const grades = (l: VerdictLedger): string =>
    JSON.stringify([(l.links || []).map(x => [x.id, x.status]), (l.answer_checks || []).map(x => [x.id, x.grade]), (l.collisions || []).map(x => [x.id, x.grade])]);
  if (grades(before) === grades(after)) return after;
  const { result_statement_older: _older, ...rest } = after;
  if (given) return { ...rest, result_statement: given, ...(older ? { result_statement_older: true } : {}) };
  return after.result_statement ? { ...rest, result_statement_older: true } : after;
}

/**
 * Whether the sheet holds each grade that a judge's replies end on. Where one was refused, the statement of the result
 * that came with them speaks of a grade that does not stand (Wall 19462, LOW 3).
 */
export function repliedGradesEntered(before: VerdictLedger, after: VerdictLedger, replies: ReconsiderationReply[], ref: EnforcerReferenceTable): boolean {
  const gradeIn = (l: VerdictLedger, id: string): string | undefined =>
    (l.links || []).find(x => x.id.toUpperCase() === id)?.status ?? [...(l.answer_checks || []), ...(l.collisions || [])].find(x => x.id.toUpperCase() === id)?.grade;
  const seen = new Set<string>();
  return replies.every(r => {
    const id = String(r.item_id || '').trim().toUpperCase();
    const item = (ref.items || []).find(i => i.id.trim().toUpperCase() === id);
    const kind = r.own_grade ?? item?.kind;
    if (!kind || seen.has(id)) return true;
    seen.add(id);
    const given = r.own_grade ? r.new_grade : r.action === 'HOLD' ? undefined : r.new_grade || item?.grade;
    return (given ? normalizeWaveBjGradeByKind(kind, given) : gradeIn(before, id)) === gradeIn(after, id);
  });
}

/** The result in the judge's own words, or that it was not given. The labels are the code's. */
export function resultStatementLines(ledger: VerdictLedger, byTheCount: string | null = null): string[] {
  if (ledger.result_statement) {
    return [
      '',
      ledger.result_statement_older ? "THE JUDGE'S STATEMENT OF THE RESULT (given before a grade was changed, and not given again)" : "THE JUDGE'S STATEMENT OF THE RESULT",
      ...(byTheCount ? [byTheCount] : []),
      ledger.result_statement,
    ];
  }
  return decisionStatementsEnabled() ? ['', "THE JUDGE'S STATEMENT OF THE RESULT: NOT GIVEN"] : [];
}

/**
 * Parses the write-only `[LEDGER DETAIL -- v0.73.0 ...]` line for Result table / Dashboard rendering.
 */
export function parseLedgerDetailLine(rawText: string | null | undefined): ParsedLedgerDetail | null {
  // The part of a missed press is read apart, so that every older line is read as before.
  const line = String(rawText || '').match(/\[LEDGER DETAIL [^\]]*\]/)?.[0] || '';
  const missedOf = (side: 'DEF' | 'CHAL'): number => Number(line.match(new RegExp(`\\| ${side} [^|]*?, not_answered=(\\d+)`))?.[1] || 0);
  const [defMissed, chalMissed] = [missedOf('DEF'), missedOf('CHAL')];
  const txt = String(rawText || '').replace(/(narrow_cap=\d+), not_answered=\d+/g, '$1');
  const m = txt.match(
    /\[LEDGER DETAIL -- (v[\d.]+) \| DEF (SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN) \(breaks=(\d+), unfooted=(\d+), conceded=(\d+), narrow_cap=(\d+), KS=(STANDS|HELD|NOT CHALLENGED|challenged,\s*not broken|NO FOOTING|NARROWED \(EXCESS\)|BROKEN|NULL|NONE)(?:, links=(\d+)\/(\d+)(?:, nc=(\d+))?)?\) \| CHAL (SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN) \(breaks=(\d+), unfooted=(\d+), conceded=(\d+), narrow_cap=(\d+)(?:, KS=(STANDS|HELD|NOT CHALLENGED|challenged,\s*not broken|NO FOOTING|NARROWED \(EXCESS\)|BROKEN|NULL|NONE))?(?:, links=(\d+)\/(\d+)(?:, nc=(\d+))?)?\)\]/,
  );
  if (!m) return null;
  const normKs = (
    raw: string,
  ):
    | 'STANDS'
    | 'HELD'
    | 'NOT CHALLENGED'
    | 'challenged, not broken'
    | 'NO FOOTING'
    | 'NARROWED (EXCESS)'
    | 'BROKEN'
    | 'NULL'
    | 'NONE' =>
    /^challenged,\s*not broken$/i.test(raw)
      ? 'challenged, not broken'
      : (raw as
          | 'STANDS'
          | 'HELD'
          | 'NOT CHALLENGED'
          | 'NO FOOTING'
          | 'NARROWED (EXCESS)'
          | 'BROKEN'
          | 'NULL'
          | 'NONE');
  return {
    version: m[1],
    def_standing: m[2] as StandingLabel,
    def_breaks: Number(m[3]),
    def_unfooted: Number(m[4]),
    def_conceded: Number(m[5]),
    def_narrow_cap: Number(m[6]),
    ...(defMissed ? { def_not_answered: defMissed } : {}),
    keystone: normKs(m[7]),
    ...(m[8] !== undefined && m[9] !== undefined
      ? {
          def_sustained_links: Number(m[8]),
          def_total_links: Number(m[9]),
          ...(m[10] !== undefined ? { def_not_challenged_links: Number(m[10]) } : {}),
        }
      : {}),
    chal_standing: m[11] as StandingLabel,
    chal_breaks: Number(m[12]),
    chal_unfooted: Number(m[13]),
    chal_conceded: Number(m[14]),
    chal_narrow_cap: Number(m[15]),
    ...(chalMissed ? { chal_not_answered: chalMissed } : {}),
    ...(m[16] !== undefined
      ? { chal_keystone: normKs(m[16]) }
      : {}),
    ...(m[17] !== undefined && m[18] !== undefined
      ? {
          chal_sustained_links: Number(m[17]),
          chal_total_links: Number(m[18]),
          ...(m[19] !== undefined ? { chal_not_challenged_links: Number(m[19]) } : {}),
        }
      : {}),
  };
}

/**
 * Pure diff between one judge's atomic ledger and the 1x Central `EnforcerReferenceTable`.
 */
export function diffLedgerAgainstReference(
  ledger: VerdictLedger,
  ref: EnforcerReferenceTable,
): Array<{
  item_id: string;
  kind: EnforcerReferenceItem['kind'];
  side?: LedgerSide;
  verse?: string;
  judge_grade: string;
  enforcer_grade: string;
  ref: EnforcerReferenceItem;
}> {
  const diffs: Array<{
    item_id: string;
    kind: EnforcerReferenceItem['kind'];
    side?: LedgerSide;
    verse?: string;
    judge_grade: string;
    enforcer_grade: string;
    ref: EnforcerReferenceItem;
  }> = [];

  for (const item of ref.items || []) {
    if (item.kind === 'link') {
      const l = ledger.links.find(x => x.id.toUpperCase() === item.id.toUpperCase());
      if (l && l.status !== 'UNREADABLE' && l.status !== item.grade) {
        diffs.push({ item_id: item.id, kind: 'link', judge_grade: l.status, enforcer_grade: item.grade, ref: item });
      }
    } else if (item.kind === 'answer_check') {
      const a = ledger.answer_checks.find(x => x.id.toUpperCase() === item.id.toUpperCase());
      if (a && a.grade !== 'UNREADABLE' && a.grade !== item.grade) {
        diffs.push({
          item_id: item.id,
          kind: 'answer_check',
          side: a.side,
          verse: a.verse,
          judge_grade: a.grade,
          enforcer_grade: item.grade,
          ref: item,
        });
      }
    } else if (item.kind === 'collision') {
      const c = ledger.collisions.find(x => x.id.toUpperCase() === item.id.toUpperCase());
      if (c && c.grade !== 'UNREADABLE' && c.grade !== item.grade) {
        diffs.push({ item_id: item.id, kind: 'collision', judge_grade: c.grade, enforcer_grade: item.grade, ref: item });
      }
    }
  }
  return diffs;
}

/**
 * Wave BJ Hotfix 2 (`v0.73.2`): strict closed-enum validator by `kind`, stripping any trailing
 * parenthetical gloss (e.g. `"MISSES (half-answer)"` -> `"MISSES"`). Returns `null` on illegal
 * cross-kind enums (e.g. `answer_check: "UNDERDETERMINED"` in Run 61).
 */
export function normalizeWaveBjGradeByKind(
  kind: EnforcerReferenceItem['kind'],
  rawGrade: unknown,
): string | null {
  const u = String(rawGrade ?? '')
    .trim()
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  if (!u) return null;
  if (kind === 'link') {
    if (u === 'STANDS') return 'STANDS';
    if (u === 'NARROWED_SPARED' || u === 'NARROWED') return 'NARROWED_SPARED';
    if (u === 'CONCEDED' || u === 'WITHDRAWN') return 'CONCEDED';
    if (u === 'UNFOOTED_L4' || u === 'UNEXHIBITED') return 'UNFOOTED_L4';
    return null;
  }
  if (kind === 'answer_check') {
    if (u === 'MEETS') return 'MEETS';
    if (u === 'MISSES' || u === 'FAILS') return 'MISSES';
    if (u === 'UNANSWERED') return 'UNANSWERED';
    return null;
  }
  if (kind === 'collision') {
    if (u === 'STANDS') return 'STANDS';
    if (u === 'DEFENDER_LINK_BROKEN') return 'DEFENDER_LINK_BROKEN';
    if (u === 'CHALLENGER_LINK_BROKEN') return 'CHALLENGER_LINK_BROKEN';
    if (u === 'UNDERDETERMINED') return 'UNDERDETERMINED';
    return null;
  }
  return null;
}

const ENFORCER_GRADES_ALLOWED: Record<EnforcerReferenceItem['kind'], [string, string]> = {
  link: ['link status', 'STANDS, NARROWED_SPARED, CONCEDED, UNFOOTED_L4'],
  answer_check: ['answer grade', 'MEETS, MISSES, UNANSWERED'],
  collision: ['collision grade', 'STANDS, DEFENDER_LINK_BROKEN, CHALLENGER_LINK_BROKEN, UNDERDETERMINED'],
};

/** The line that a judge gets on its own sheet for a grade that cannot be read. */
function unrecognizedGradeLine(id: string, kind: EnforcerReferenceItem['kind'], grade: unknown): string {
  const [name, allowed] = ENFORCER_GRADES_ALLOWED[kind];
  return `Unrecognized ${name} "${String(grade ?? '')}" on ${id} (allowed: ${allowed})`;
}

/** An item that the Enforcer names as our page prints it, "COLLISION P1:" or "LINK D2 (KEYSTONE)", is the item P1 or D2 (Walls 19575 A 5, 19585 C). */
export function withPlainItemIds<T extends Record<string, unknown> | null>(obj: T): T {
  if (!obj || !Array.isArray(obj.items)) return obj;
  const plainId = (id: string): string => /^(?:(?:LINK|COLLISION|ANSWER(?:\s+CHECK)?)\s+)?([DCPV]\d+|CK)(?:\s*\(KEYSTONE\))?\s*:?$/i.exec(id.trim())?.[1] ?? id;
  return { ...obj, items: obj.items.map(x => (x && typeof x === 'object' && typeof x.id === 'string' ? { ...x, id: plainId(x.id) } : x)) };
}

/** What an Enforcer's item is, by its `kind`, or by its ID where `kind` holds something else. */
export function enforcerItemKind(id: string, kindRaw: unknown): EnforcerReferenceItem['kind'] {
  const k = String(kindRaw || '').trim().toLowerCase();
  if (k === 'link' || k === 'answer_check' || k === 'collision') return k;
  return /^(?:[DC]\d+|CK)$/i.test(id) ? 'link' : /^V\d+$/i.test(id) ? 'answer_check' : 'collision';
}

function enforcerItemGrade(_id: string, kind: EnforcerReferenceItem['kind'], grade: unknown): string | null {
  return normalizeWaveBjGradeByKind(kind, grade);
}

/** The Enforcer's items whose grade cannot be read, each with the line that a judge gets for the same fault (Wall 18994, 6 a). */
export function enforcerItemsWithoutGrade(items: unknown): Array<{ id: string; line: string }> {
  return (Array.isArray(items) ? items : []).flatMap(x => {
    const id = String(x?.id || '').trim();
    if (!id) return [];
    const kind = enforcerItemKind(id, x.kind);
    if (enforcerItemGrade(id, kind, x.grade)) return [];
    return [{ id, line: unrecognizedGradeLine(id, kind, x.grade) }];
  });
}

/** Takes from the reply the grades of the items asked for, and nothing else; an item is left as it was where none can be read. */
export function takeEnforcerGrades(items: unknown[], reply: Record<string, unknown> | null, asked: string[]): unknown[] {
  const wanted = new Set(asked.map(x => x.toUpperCase()));
  const given = Array.isArray(reply?.items) ? (reply.items as Array<Record<string, unknown> | null>) : [];
  return items.map(x => {
    const it = x as Record<string, unknown> | null;
    const id = String(it?.id || '').trim();
    if (!wanted.has(id.toUpperCase())) return x;
    const kind = enforcerItemKind(id, it?.kind);
    const answers = given.filter(g => String(g?.id || '').trim().toUpperCase() === id.toUpperCase());
    const grades = new Set(answers.map(g => enforcerItemGrade(id, kind, g?.grade)));
    const [grade] = grades;
    return grades.size === 1 && grade ? { ...it, kind, grade } : x;
  });
}

/**
 * Wave BJ Hotfix 2 (`v0.73.2`): validates `E-CENTRAL-REF` items by `kind` and quarantines
 * self-contradictory pairs (`link = NARROWED_SPARED` + collision breaking that same link)
 * BEFORE `diffLedgerAgainstReference` sends diffs to judges.
 */
export function filterCentralEnforcerReference(
  rawItems: EnforcerReferenceItem[],
  checklist?: CanonicalChecklist,
): {
  items: EnforcerReferenceItem[];
  droppedInvalidEnums: string[];
  droppedContradictions: string[];
} {
  const droppedInvalidEnums: string[] = [];
  const validItems: EnforcerReferenceItem[] = [];
  for (const it of rawItems || []) {
    const id = String(it?.id || '').trim();
    if (!id) continue;
    const kind = enforcerItemKind(id, it.kind);
    const normGrade = enforcerItemGrade(id, kind, it.grade);
    if (!normGrade) {
      droppedInvalidEnums.push(`${id}:${kind}:${String(it.grade || '')}`);
      continue;
    }
    validItems.push({ ...it, id, kind, grade: normGrade });
  }

  const colTargetLinkById = new Map<string, { def_link: string | null; chal_link: string | null }>();
  for (const c of checklist?.collisions || []) {
    colTargetLinkById.set(String(c.id || '').trim().toUpperCase(), {
      def_link: c.def_link ? String(c.def_link).trim().toUpperCase() : null,
      chal_link: c.chal_link ? String(c.chal_link).trim().toUpperCase() : null,
    });
  }

  const narrowedLinkIds = new Set<string>();
  for (const it of validItems) {
    if (it.kind === 'link' && it.grade === 'NARROWED_SPARED') {
      narrowedLinkIds.add(it.id.toUpperCase());
    }
  }

  const dropIds = new Set<string>();
  const droppedContradictions: string[] = [];
  for (const it of validItems) {
    if (it.kind !== 'collision') continue;
    if (it.grade !== 'DEFENDER_LINK_BROKEN' && it.grade !== 'CHALLENGER_LINK_BROKEN') continue;
    const meta = colTargetLinkById.get(it.id.toUpperCase());
    const targetLink =
      it.grade === 'DEFENDER_LINK_BROKEN' ? meta?.def_link : meta?.chal_link;
    if (targetLink && narrowedLinkIds.has(targetLink)) {
      dropIds.add(targetLink);
      dropIds.add(it.id.toUpperCase());
      droppedContradictions.push(`${targetLink}=NARROWED_SPARED+${it.id}=${it.grade}`);
    }
  }

  const items = dropIds.size
    ? validItems.filter(it => !dropIds.has(it.id.toUpperCase()))
    : validItems;
  return { items, droppedInvalidEnums, droppedContradictions };
}

/**
 * Wave BJ Hotfix 2 (`v0.73.2`, `B3`): when a judge ignores `{"replies":[...]}` in `E-RECON`
 * and re-emits a full `{"links":...,"answer_checks":...,"collisions":...}` ledger (Run 60 `chatgpt`),
 * extract synthetic `ACCEPT` replies STRICTLY restricted to IDs in the sent `diffs` list that
 * actually changed grade and carry valid 4-layer objects (`hasFourValidLayers`).
 */
export function extractWholeLedgerReconFallback(
  rawObj: Record<string, unknown>,
  diffs: Array<{
    item_id: string;
    kind: EnforcerReferenceItem['kind'];
    judge_grade: string;
    enforcer_grade: string;
    ref: EnforcerReferenceItem;
  }>,
  checklist?: CanonicalChecklist,
  alarmOwnLedger?: VerdictLedger | null,
): ReconsiderationReply[] {
  if (
    !rawObj ||
    !Array.isArray(rawObj.links) ||
    !Array.isArray(rawObj.answer_checks) ||
    !Array.isArray(rawObj.collisions)
  ) {
    return [];
  }
  const parsed = parseJudgeLedgerJson(JSON.stringify(rawObj), checklist);
  if (!parsed) return [];
  const invalidIds = new Set<string>(
    (parsed.parse_defects || []).map(d => String(d.item_id || '').trim().toUpperCase()),
  );
  const diffIdSet = new Set<string>(
    (diffs || []).map(d => d.item_id.trim().toUpperCase()),
  );
  const out: ReconsiderationReply[] = [];
  for (const d of diffs || []) {
    const idUpper = d.item_id.trim().toUpperCase();
    if (invalidIds.has(idUpper)) continue;
    if (d.kind === 'link') {
      const l = parsed.links.find(x => x.id.toUpperCase() === idUpper);
      if (l && l.status !== d.judge_grade && hasFourValidLayers(l.layers)) {
        out.push({
          item_id: d.item_id,
          action: 'ACCEPT',
          new_grade: l.status,
          ...(l.same_as ? { same_as: l.same_as } : {}),
          ...(l.same_as_ck_quote ? { same_as_ck_quote: l.same_as_ck_quote } : {}),
          ...(l.same_as_link_quote ? { same_as_link_quote: l.same_as_link_quote } : {}),
          layers: l.layers,
          reason: l.reason,
        });
      }
    } else if (d.kind === 'answer_check') {
      const a = parsed.answer_checks.find(x => x.id.toUpperCase() === idUpper);
      if (a && a.grade !== d.judge_grade && (needsNoLayers('answer_check', a.grade) || hasFourValidLayers(a.layers))) {
        out.push({
          item_id: d.item_id,
          action: 'ACCEPT',
          new_grade: a.grade,
          quoted_answer: a.quoted_answer,
          ...(a.rows_answered ? { rows_answered: a.rows_answered } : {}),
          ...(a.missed_half ? { missed_half: a.missed_half } : {}),
          layers: a.layers,
          ...(needsNoLayers('answer_check', a.grade) ? { reason: a.layers?.statement } : {}),
        });
      }
    } else if (d.kind === 'collision') {
      const c = parsed.collisions.find(x => x.id.toUpperCase() === idUpper);
      if (c && c.grade !== d.judge_grade && hasFourValidLayers(c.layers)) {
        out.push({
          item_id: d.item_id,
          action: 'ACCEPT',
          new_grade: c.grade,
          pressed_verse: c.pressed_verse,
          quoted_answer: c.quoted_answer,
          why_not_fit: c.why_not_fit,
          ...(c.meanings ? { meanings: c.meanings } : {}),
          ...(c.both_agree ? { both_agree: c.both_agree } : {}),
          ...(c.rows_answered ? { rows_answered: c.rows_answered } : {}),
          layers: c.layers,
          reason: statementText(c.reason) ?? whyOfBreak(c.grade, c.why_not_fit),
        });
      }
    }
  }
  if (alarmOwnLedger) {
    for (const orig of alarmOwnLedger.links || []) {
      const idUpper = orig.id.trim().toUpperCase();
      if (!idUpper || diffIdSet.has(idUpper) || invalidIds.has(idUpper)) continue;
      const l = parsed.links.find(x => x.id.toUpperCase() === idUpper);
      const lReason = reasonAsStatement(l?.status, l?.reason) ?? statementText(l?.layers?.statement);
      if (l && l.status !== orig.status && decisionIsGrounded('link', l.status, l.layers, lReason)) {
        out.push({
          item_id: orig.id,
          action: 'ACCEPT',
          own_grade: 'link',
          new_grade: l.status,
          layers: l.layers,
          reason: l.reason,
        });
      }
    }
    for (const orig of alarmOwnLedger.answer_checks || []) {
      const idUpper = orig.id.trim().toUpperCase();
      if (!idUpper || diffIdSet.has(idUpper) || invalidIds.has(idUpper)) continue;
      const a = parsed.answer_checks.find(x => x.id.toUpperCase() === idUpper);
      const aStmt = statementText(a?.layers?.statement);
      if (a && a.grade !== orig.grade && decisionIsGrounded('answer_check', a.grade, a.layers, aStmt)) {
        out.push({
          item_id: orig.id,
          action: 'ACCEPT',
          own_grade: 'answer_check',
          new_grade: a.grade,
          quoted_answer: a.quoted_answer,
          ...(a.rows_answered ? { rows_answered: a.rows_answered } : {}),
          ...(a.missed_half ? { missed_half: a.missed_half } : {}),
          layers: a.layers,
          ...(aStmt ? { reason: aStmt } : {}),
        });
      }
    }
    for (const orig of alarmOwnLedger.collisions || []) {
      const idUpper = orig.id.trim().toUpperCase();
      if (!idUpper || diffIdSet.has(idUpper) || invalidIds.has(idUpper)) continue;
      const c = parsed.collisions.find(x => x.id.toUpperCase() === idUpper);
      const cReason = statementText(c?.reason) ?? (c ? whyOfBreak(c.grade, c.why_not_fit) : undefined);
      if (c && c.grade !== orig.grade && decisionIsGrounded('collision', c.grade, c.layers, cReason)) {
        out.push({
          item_id: orig.id,
          action: 'ACCEPT',
          own_grade: 'collision',
          new_grade: c.grade,
          pressed_verse: c.pressed_verse,
          quoted_answer: c.quoted_answer,
          why_not_fit: c.why_not_fit,
          ...(c.meanings ? { meanings: c.meanings } : {}),
          ...(c.both_agree ? { both_agree: c.both_agree } : {}),
          ...(c.rows_answered ? { rows_answered: c.rows_answered } : {}),
          layers: c.layers,
          reason: cReason,
        });
      }
    }
  }
  // A grade that the whole sheet leaves as it was is held; the ground that comes with it is taken.
  const kept = new Map((diffs || []).map(d => [d.item_id.trim().toUpperCase(), d.judge_grade] as const));
  for (const a of [...(alarmOwnLedger?.answer_checks || []), ...(alarmOwnLedger?.collisions || [])]) if (!kept.has(a.id.trim().toUpperCase())) kept.set(a.id.trim().toUpperCase(), a.grade);
  for (const a of parsed.answer_checks) {
    const id = a.id.toUpperCase();
    if (kept.get(id) !== a.grade || invalidIds.has(id) || !(a.layers?.miss_ground || (a.grade === 'MISSES' && a.rows_answered?.length && missGroundReadFor(a.side)))) continue;
    out.push({ item_id: a.id, action: 'HOLD', layers: a.layers, ...(a.rows_answered ? { rows_answered: a.rows_answered } : {}), reason: a.layers?.statement });
  }
  for (const c of parsed.collisions) {
    const id = c.id.toUpperCase();
    if (kept.get(id) !== c.grade || invalidIds.has(id) || !breakRowsOn(c.grade) || !c.rows_answered?.length) continue;
    out.push({ item_id: c.id, action: 'HOLD', layers: c.layers, rows_answered: c.rows_answered, reason: statementText(c.reason) ?? whyOfBreak(c.grade, c.why_not_fit) });
  }
  return out;
}

/**
 * Narrow mechanical half-answer guard (`#4365`/`#4366` + `WALL-16058`): flags ONLY a `why_not_fit`
 * that explicitly concedes `MEETS: ...` with NO subsequent refutation clause (does NOT broad-ban
 * `MEETS:` when followed by a substantive `WHY IT FAILS:` / contrast clause, avoiding false positives
 * on valid breaks like Run 61 `ergo P3`; substantive refutation adequacy is audited by Final Oversight).
 */
function bareMeetsDefect(id: string, grade: string): LedgerDefect {
  return {
    item_id: id,
    code: 'MISSING_FOUR_PARTS',
    reason: `${id} (${grade}) why_not_fit lists MEETS: steps without any refutation clause explaining why the answer fails`,
  };
}

export function hasBareMeetsWithoutRefutation(whyNotFit?: string): boolean {
  const s = String(whyNotFit || '').trim();
  const m = s.match(/\bMEETS\s*:/i);
  if (!m || m.index === undefined) return false;
  const tail = s.slice(m.index + m[0].length);
  const refutationM = tail.match(/\b(?:WHY\s+IT\s+FAILS|FAILS\s+BECAUSE|HOWEVER|YET|BUT|DOES\s+NOT|DO\s+NOT|CANNOT|OMITS|MISSES|IGNORES)\b([\s\S]*)/i);
  if (!refutationM) return true;
  return String(refutationM[1] || '').replace(/[^a-z0-9]+/gi, ' ').trim().length < 12;
}

export interface ReconValidationContext {
  rounds: Record<string, string | null | undefined>;
  checklist?: CanonicalChecklist;
  kjvCheckFn?: (verseRef: string, quotedText: string) => KjvCheckOutcome;
  kjvTextByRef?: Map<string, string> | Record<string, string>;
}

/**
 * Shared single-source-of-truth helper (`v0.73.2`, `DEF-HF2-3`) resolving a judge's
 * `E-RECON` `ACCEPT` target grade ONLY when the reply is a valid 4-layer `ACCEPT`
 * matching `refItem`'s closed-enum grade for `refItem.kind` (including when `reply.new_grade`
 * is omitted and inherits `refItem.grade`). Returns `null` for `HOLD`, layerless replies,
 * missing `refItem`, illegal enums, or `new_grade !== ref_grade` mismatches so Oversight
 * filtering, KJV hydration, and `applyReconsiderationAndOversight` stay 100% in lockstep.
 */
export function resolveValidatedReconAcceptGrade(
  reply: ReconsiderationReply | undefined,
  refItem: EnforcerReferenceItem | undefined,
): string | null {
  if (reply?.own_grade) {
    const norm = decisionIsGrounded(reply.own_grade, reply.new_grade, reply.layers, sentenceOfReply(reply, reply.new_grade))
      ? normalizeWaveBjGradeByKind(reply.own_grade, reply.new_grade)
      : null;
    return norm || null;
  }
  if (!reply || reply.action !== 'ACCEPT' || !refItem) return null;
  if (!decisionIsGrounded(refItem.kind, reply.new_grade || refItem.grade, reply.layers, sentenceOfReply(reply, reply.new_grade || refItem.grade))) return null;
  const refGrade = normalizeWaveBjGradeByKind(refItem.kind, refItem.grade);
  const targetGrade = normalizeWaveBjGradeByKind(refItem.kind, reply.new_grade || refItem.grade);
  if (!refGrade || !targetGrade || targetGrade !== refGrade) return null;
  return refGrade;
}

/**
 * Applies Phase 3 Reconsideration (`1` reply per item ID; `ACCEPT` must match `refItem.grade`
 * with valid closed enum and pass per-item `validateJudgeLedger` when `validationCtx` is supplied,
 * with a bounded retry pass (`DEF-HF2-2`) so valid paired updates such as `D4 -> NARROWED_SPARED`
 * + `P4 -> UNDERDETERMINED` succeed regardless of checklist order; `HOLD` requires valid 4-layer
 * refutation; layerless or defect-introducing reply is refused and prior grade stands) and Phase 4
 * Final-Item Oversight (`B2.5` safeguard: Enforcer reversal disagreed with by >=2 blind judges
 * does NOT apply unless Oversight APPROVEs with 4-layer grounding).
 */
export interface ApplyReconOversightOptions {
  /**
   * Draft 11 V5 / Part Three #21: when true, Final Oversight NEVER mutates the judge's ledger
   * (no VETO rewrite, no ENFORCE_CONCEDED rewrite, no OVERSIGHT_VETO / B25_UNAPPROVED refusal of
   * a judge's own ACCEPT). Qualified findings return in `pending_oversight_findings` for the judge.
   */
  oversightFindingsToJudgeOnly?: boolean;
  /** The keystones that are NULL: the highest link that is left to such a side is not its keystone. */
  null_keystones?: NullKeystone[] | null;
}

/** The judge's own statement takes the grade that its judge gives a link at Reconsideration. */
export function statementFollowsReconEnabled(): boolean {
  return /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.STATEMENT_FOLLOWS_RECON_ENABLED ?? '').trim());
}

/** Where a judge's own statement gives a link the grade that the judge now changes, it takes the new one, with its layers and words. */
function statementTakesGrade(ledger: VerdictLedger, link: string, was: string, now: string, layers?: FourLayers | null, words?: string | null): void {
  if (was === now) return;
  for (const sa of ledger.statement_answers || []) {
    if (String(sa.id || '').trim().toUpperCase() !== link || sa.grade !== was) continue;
    sa.grade = now;
    if (layers) sa.layers = withStatementOf(layers, { statement: words ?? undefined }) ?? sa.layers;
  }
}

export function applyReconsiderationAndOversight(
  ledger: VerdictLedger,
  seat: string,
  ref: EnforcerReferenceTable,
  replies: ReconsiderationReply[],
  oversight: OversightFinalDecision[],
  blindMajorityDisagreedIds?: Set<string>,
  validationCtx?: ReconValidationContext,
  opts?: ApplyReconOversightOptions,
): {
  ledger: VerdictLedger;
  applied: number;
  refused: number;
  refused_reasons?: string[];
  /** Why a grade that is the judge's own to give (`own_grade`) was not entered, in the words a judge gets for the same fault. */
  refused_own?: LedgerDefect[];
  pending_oversight_findings?: OversightPendingFinding[];
  /** Each VETO on this judge's sheet that became no finding, and why; for the log. */
  vetoes_without_finding?: Array<{ item_id: string; grade: string; why: string; reason: string }>;
} {
  const findingsToJudgeOnly = opts?.oversightFindingsToJudgeOnly === true;
  const cloneLedger = (src: VerdictLedger): VerdictLedger => ({
    ...(Array.isArray(src.dashboard_acknowledgment)
      ? { dashboard_acknowledgment: src.dashboard_acknowledgment.map(a => ({ ...a, ...(a.layers ? { layers: { ...a.layers } } : {}) })) }
      : {}),
    ...(Array.isArray(src.statement)
      ? { statement: src.statement.map(s => ({ ...s, layers: { ...s.layers } })) }
      : {}),
    ...(Array.isArray(src.statement_answers)
      ? { statement_answers: src.statement_answers.map(sa => ({ ...sa, layers: { ...sa.layers } })) }
      : {}),
    ...(Array.isArray(src.concede_answers)
      ? { concede_answers: src.concede_answers.map(ca => ({ ...ca, ...(ca.layers ? { layers: { ...ca.layers } } : {}) })) }
      : {}),
    ...resultStatementFields(src),
    links: src.links.map(x => ({ ...x })),
    answer_checks: src.answer_checks.map(x => ({
      ...x,
      ...(x.rows_answered ? { rows_answered: x.rows_answered.map(r => ({ ...r, rows: [...r.rows] })) } : {}),
      ...(x.weigh_first_lacks ? { weigh_first_lacks: [...x.weigh_first_lacks] } : {}),
    })),
    collisions: src.collisions.map(x => ({
      ...x,
      ...(x.meanings ? { meanings: x.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) })) } : {}),
      ...(x.rows_answered ? { rows_answered: x.rows_answered.map(r => ({ ...r, rows: [...r.rows] })) } : {}),
      ...(x.weigh_first_lacks ? { weigh_first_lacks: [...x.weigh_first_lacks] } : {}),
    })),
  });
  const next: VerdictLedger = cloneLedger(ledger);
  const seenIds = new Set<string>();
  const refById = new Map((ref.items || []).map(i => [i.id.toUpperCase(), i]));
  const oversightByKey = new Map(
    (oversight || []).map(o => [`${o.seat}|${o.item_id.toUpperCase()}`, o]),
  );
  const pendingOversightFindings: OversightPendingFinding[] = [];

  const baselineDefectKeys = new Set<string>();
  const reconValOpts = validationCtx?.kjvTextByRef ? { kjvTextByRef: validationCtx.kjvTextByRef } : undefined;
  if (validationCtx) {
    const baseVal = validateJudgeLedger(
      next,
      validationCtx.rounds,
      validationCtx.kjvCheckFn,
      validationCtx.checklist,
      reconValOpts,
    );
    for (const d of baseVal.defects) {
      baselineDefectKeys.add(`${d.item_id.toUpperCase()}|${d.code}`);
    }
  }

  const acceptedVetoHandled = new Set<string>();
  const refusedReasons: string[] = [];
  const refusedOwn: LedgerDefect[] = [];
  let applied = 0;
  let refused = 0;

  const tryCommitCandidate = (
    candidate: VerdictLedger,
    idKey: string,
  ): { ok: boolean; reason?: string; defects?: LedgerDefect[] } => {
    if (!validationCtx) {
      next.links = candidate.links;
      next.answer_checks = candidate.answer_checks;
      next.collisions = candidate.collisions;
      if (candidate.statement_answers) next.statement_answers = candidate.statement_answers;
      return { ok: true };
    }
    const val = validateJudgeLedger(
      candidate,
      validationCtx.rounds,
      validationCtx.kjvCheckFn,
      validationCtx.checklist,
      reconValOpts,
    );
    const introduced = val.defects.filter(
      d =>
        !isWeighFirstFormDefect(d) &&
        !pressStandsAsCast(d, next, candidate) &&
        (d.item_id.toUpperCase() === idKey ||
          !baselineDefectKeys.has(`${d.item_id.toUpperCase()}|${d.code}`)),
    );
    if (introduced.length > 0) {
      return {
        ok: false,
        reason: `${idKey}:VALIDATE_FAIL(${introduced.map(d => `${d.item_id}:${d.code}`).join(',')})`,
        defects: introduced,
      };
    }
    stampUnresolvedWeighFirstLacks(candidate, val.defects);
    next.links = candidate.links;
    next.answer_checks = candidate.answer_checks;
    next.collisions = candidate.collisions;
    if (candidate.statement_answers) next.statement_answers = candidate.statement_answers;
    return { ok: true };
  };

  interface DeferredValidateAccept {
    r: ReconsiderationReply;
    idKey: string;
    refItem: EnforcerReferenceItem;
    targetGrade: string;
    lastReason: string;
    defects?: LedgerDefect[];
  }

  const attemptApplyAccept = (
    r: ReconsiderationReply,
    idKey: string,
    refItem: EnforcerReferenceItem,
    targetGrade: string,
  ): 'APPLIED' | 'NOOP_REFUSED' | 'BARE_MEETS_REFUSED' | { deferredReason: string; defects?: LedgerDefect[] } => {
    const candidate = cloneLedger(next);
    if (refItem.kind === 'link') {
      const l = candidate.links.find(x => x.id.toUpperCase() === idKey);
      if (l && targetGrade !== l.status) {
        if (statementFollowsReconEnabled()) statementTakesGrade(candidate, idKey, l.status, targetGrade, r.layers, r.reason);
        clearStaleGradeWordsOnChange('link', l as unknown as Record<string, unknown>, l.status, targetGrade);
        l.status = targetGrade as LinkStatus;
        l.layers = r.layers;
        if (r.reason && r.reason.trim()) l.reason = r.reason.trim();
        if (targetGrade === 'UNFOOTED_L4') {
          if (r.same_as && r.same_as.trim()) l.same_as = r.same_as.trim();
          if (r.same_as_ck_quote && r.same_as_ck_quote.trim()) l.same_as_ck_quote = r.same_as_ck_quote.trim();
          if (r.same_as_link_quote && r.same_as_link_quote.trim()) l.same_as_link_quote = r.same_as_link_quote.trim();
        }
        const res = tryCommitCandidate(candidate, idKey);
        return res.ok ? 'APPLIED' : { deferredReason: res.reason || `${idKey}:VALIDATE_FAIL`, defects: res.defects };
      }
      return 'NOOP_REFUSED';
    }
    if (refItem.kind === 'answer_check') {
      const a = candidate.answer_checks.find(x => x.id.toUpperCase() === idKey);
      if (a && (targetGrade !== a.grade || r.own_grade)) {
        const same = a.grade === targetGrade ? { ...a } : null;
        clearStaleGradeWordsOnChange('answer_check', a as unknown as Record<string, unknown>, a.grade, targetGrade);
        a.grade = targetGrade as AnswerGrade;
        a.layers = withStatementOf(same ? groundKept(same.layers, r.layers, r) : r.layers, { statement: r.reason });
        if (r.quoted_answer && r.quoted_answer.trim()) {
          a.quoted_answer = r.quoted_answer.trim();
        }
        if (targetGrade === 'MISSES') {
          if (r.rows_answered && r.rows_answered.length > 0) {
            a.rows_answered = r.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
          } else {
            delete a.rows_answered;
          }
          if (r.missed_half && r.missed_half.trim()) a.missed_half = r.missed_half.trim();
          else delete a.missed_half;
          delete a.weigh_first_lacks;
        } else {
          delete a.rows_answered;
          delete a.missed_half;
          delete a.weigh_first_lacks;
        }
        const res = tryCommitCandidate(candidate, idKey);
        return res.ok ? 'APPLIED' : { deferredReason: res.reason || `${idKey}:VALIDATE_FAIL`, defects: res.defects };
      }
      return 'NOOP_REFUSED';
    }
    const c = candidate.collisions.find(x => x.id.toUpperCase() === idKey);
    if (c && (targetGrade !== c.grade || r.own_grade)) {
      const same = c.grade === targetGrade;
      clearStaleGradeWordsOnChange('collision', c as unknown as Record<string, unknown>, c.grade, targetGrade);
      c.grade = targetGrade as CollisionGrade;
      c.layers = same ? groundKept(c.layers, r.layers, r) : r.layers;
      if (r.meanings && r.meanings.length > 0) {
        c.meanings = r.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) }));
      }
      if (r.both_agree && r.both_agree.trim()) c.both_agree = r.both_agree.trim();
      else if (r.meanings && r.meanings.length > 0) delete c.both_agree;
      if (r.rows_answered && r.rows_answered.length > 0) {
        c.rows_answered = r.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
      } else if (targetGrade !== 'DEFENDER_LINK_BROKEN' && targetGrade !== 'CHALLENGER_LINK_BROKEN') {
        delete c.rows_answered;
      }
      delete c.weigh_first_lacks;
      if (targetGrade === 'DEFENDER_LINK_BROKEN' || targetGrade === 'CHALLENGER_LINK_BROKEN') {
        // Hotfix 2 (`v0.73.2`): NEVER fabricate `quoted_answer = r.layers.l4` or bare `pressed_verse = c.verse`!
        if (r.pressed_verse && r.pressed_verse.trim()) c.pressed_verse = r.pressed_verse.trim();
        if (r.quoted_answer && r.quoted_answer.trim()) c.quoted_answer = r.quoted_answer.trim();
        const wnf = (r.why_not_fit || r.reason || '').trim();
        if (wnf) c.why_not_fit = wnf;
        if (hasBareMeetsWithoutRefutation(c.why_not_fit)) {
          return 'BARE_MEETS_REFUSED';
        }
      } else {
        // Hotfix 6 (`v0.73.6`, `BUG-TS67-2`) + Commit 8 Draft 7: clear stale break fields on downgrade.
        delete c.pressed_verse;
        delete c.quoted_answer;
        delete c.why_not_fit;
        if (r.reason && r.reason.trim()) c.reason = r.reason.trim();
      }
      const res = tryCommitCandidate(candidate, idKey);
      return res.ok ? 'APPLIED' : { deferredReason: res.reason || `${idKey}:VALIDATE_FAIL`, defects: res.defects };
    }
    return 'NOOP_REFUSED';
  };

  let deferredValidate: DeferredValidateAccept[] = [];
  let pass1AcceptApplied = 0;

  const takeGroundOfKept = (idKey: string, r: ReconsiderationReply): void => {
    const x = [...next.answer_checks, ...next.collisions].find(e => e.id.toUpperCase() === idKey);
    const layers = x && keepsGradeWithGround(x, r);
    if (x && layers) x.layers = layers;
  };

  // The judge's own marks on the answers are entered first: a break at the same collision is checked against them.
  const inOrder = [...(replies || [])].sort((a, b) => Number(b.own_grade === 'answer_check') - Number(a.own_grade === 'answer_check'));
  for (const r of inOrder) {
    const idKey = String(r.item_id || '').trim().toUpperCase();
    if (!idKey || seenIds.has(idKey)) continue; // 1 reply per item ID (prevents TS58 Spark double-write)
    seenIds.add(idKey);
    const refItem: EnforcerReferenceItem | undefined = r.own_grade
      ? { id: idKey, kind: r.own_grade, grade: '', layers: {}, reason: '' }
      : refById.get(idKey);
    if (!refItem) {
      if (r.action === 'HOLD') takeGroundOfKept(idKey, r);
      continue;
    }

    // Layerless / malformed reply is refused and prior grade stands
    const held = r.action === 'HOLD' ? [...next.answer_checks, ...next.collisions].find(x => x.id.toUpperCase() === idKey)?.grade : undefined;
    if (!decisionIsGrounded(refItem.kind, held ?? (r.new_grade || refItem.grade), r.layers, sentenceOfReply(r, held ?? (r.new_grade || refItem.grade)))) {
      const onlySentence = !needsNoLayers(refItem.kind, held ?? (r.new_grade || refItem.grade)) && hasFourValidLayers(r.layers);
      refused++;
      refusedReasons.push(`${idKey}:${onlySentence ? 'MISSING_STATEMENT' : 'MISSING_4L'}`);
      if (r.own_grade) {
        const missingSentence = `missing \`${r.own_grade === 'collision' ? 'reason' : 'statement'}\``;
        const { reason } = onlySentence || needsNoLayers(r.own_grade, r.new_grade)
          ? { reason: missingSentence }
          : inspectSingleDecisionLayers(idKey, r.own_grade, r.layers, {
              roundVerseKeys: null,
              checklistVerseKeys: null,
              consequenceEnabled: judgesLeftOutLayersConsequenceEnabled(),
            });
        const alsoSentence = !needsNoLayers(r.own_grade, r.new_grade) && !onlySentence && decisionStatementsEnabled() && !sentenceOfReply(r, r.new_grade) && !statementText(r.layers?.statement);
        refusedOwn.push({ item_id: idKey, code: 'MISSING_FOUR_PARTS', reason: alsoSentence ? `${reason}; ${missingSentence}` : reason });
      }
      continue;
    }

    const ov = oversightByKey.get(`${seat}|${idKey}`);
    if (r.action === 'HOLD') {
      // Judge held with 4-layer refutation; prior grade stands unless Oversight explicitly VETOes it in the final sweep below.
      // A MEETS that is held takes the sentence of the reply, the one that Oversight reads (M4 of Wall 19274). No grade changes.
      const heldCheck = needsNoLayers(refItem.kind, held) && statementText(r.reason) ? next.answer_checks.find(x => x.id.toUpperCase() === idKey) : undefined;
      if (heldCheck) heldCheck.layers = withStatementOf(heldCheck.layers, { statement: r.reason });
      takeGroundOfKept(idKey, r);
      applied++;
      continue;
    }

    // ACCEPT path (`WALL-16058` ADD): validate closed enum by `kind` AND enforce `targetGrade === refGrade`
    const targetGrade = resolveValidatedReconAcceptGrade(r, refItem);
    if (!targetGrade) {
      refused++;
      refusedReasons.push(
        `${idKey}:GRADE_MISMATCH(got=${String(r.new_grade || '')},ref=${String(refItem.grade || '')})`,
      );
      if (r.own_grade) {
        refusedOwn.push({ item_id: idKey, code: 'INVALID_ENUM', reason: unrecognizedGradeLine(idKey, r.own_grade, r.new_grade) });
      }
      continue;
    }
    // The safeguard is for a grade taken over from the Enforcer; a judge's own grade is not one.
    if (!findingsToJudgeOnly && !r.own_grade && blindMajorityDisagreedIds?.has(idKey)) {
      const ovApproved = ov && ov.verdict === 'APPROVE' && hasFourValidLayers(ov.layers);
      if (!ovApproved) {
        acceptedVetoHandled.add(idKey);
        refused++;
        refusedReasons.push(`${idKey}:B25_UNAPPROVED`);
        continue;
      }
    }
    if (!findingsToJudgeOnly && ov && ov.verdict === 'VETO' && hasFourValidLayers(ov.layers)) {
      acceptedVetoHandled.add(idKey);
      refused++;
      refusedReasons.push(`${idKey}:OVERSIGHT_VETO`);
      continue;
    }

    const outcome = attemptApplyAccept(r, idKey, refItem, targetGrade);
    if (outcome === 'APPLIED') {
      applied++;
      pass1AcceptApplied++;
    } else if (outcome === 'BARE_MEETS_REFUSED') {
      refused++;
      refusedReasons.push(`${idKey}:BARE_MEETS_NO_REFUTATION`);
      if (r.own_grade) refusedOwn.push(bareMeetsDefect(idKey, targetGrade));
    } else if (outcome === 'NOOP_REFUSED') {
      refused++;
    } else {
      deferredValidate.push({
        r,
        idKey,
        refItem,
        targetGrade,
        lastReason: outcome.deferredReason,
        defects: outcome.defects,
      });
    }
  }

  // Bounded retry pass (`DEF-HF2-2`): if earlier ACCEPTs (e.g. `D4 -> NARROWED_SPARED`) failed
  // `validateJudgeLedger` only because a paired de-escalating ACCEPT (e.g. `P4 -> UNDERDETERMINED`)
  // appeared later in checklist order, retry them once other ACCEPTs have committed.
  let lastPassApplied = pass1AcceptApplied;
  for (let retryPass = 0; retryPass < 2 && deferredValidate.length > 0 && lastPassApplied > 0; retryPass++) {
    lastPassApplied = 0;
    const stillDeferred: DeferredValidateAccept[] = [];
    for (const item of deferredValidate) {
      const outcome = attemptApplyAccept(item.r, item.idKey, item.refItem, item.targetGrade);
      if (outcome === 'APPLIED') {
        applied++;
        lastPassApplied++;
      } else if (outcome === 'BARE_MEETS_REFUSED') {
        refused++;
        refusedReasons.push(`${item.idKey}:BARE_MEETS_NO_REFUTATION`);
        if (item.r.own_grade) refusedOwn.push(bareMeetsDefect(item.idKey, item.targetGrade));
      } else if (outcome === 'NOOP_REFUSED') {
        refused++;
      } else {
        stillDeferred.push({ ...item, lastReason: outcome.deferredReason, defects: outcome.defects });
      }
    }
    deferredValidate = stillDeferred;
  }
  for (const item of deferredValidate) {
    refused++;
    refusedReasons.push(item.lastReason);
    if (item.r.own_grade) refusedOwn.push(...(item.defects || []).map(d => ({ ...d, item_id: item.idKey })));
  }

  // Phase 4 Final-Item Oversight sweep:
  // (a) VETO: honors valid 4-layer Oversight VETOs on ALL final adverse items (including HOLDs and blind adverse items).
  // (b) ENFORCE_CONCEDED (Wave BJ HF13, Part 4 Item 2, dual proof bar WALL-16348/16365/16369):
  //     - Keystone (Block G, `is_keystone === true`, `CK`, or highest `D<n>`): requires BOTH >=2 quoted spans in `reason` AND `hasFourValidLayers(ov.layers)`.
  //     - Non-keystone `NARROWED_SPARED` link (`A3`): requires >=1 quoted span in `reason` (does NOT require `hasFourValidLayers(ov.layers)`).
  const defLinksInNext = next.links.filter(l => l.side === 'DEFENDER');
  let defKeystoneId = defLinksInNext.find(l => l.is_keystone === true)?.id?.trim().toUpperCase() || '';
  if (!defKeystoneId && defLinksInNext.length > 0 && !opts?.null_keystones?.some(k => k.side === 'DEFENDER')) {
    let maxNum = -1;
    for (const l of defLinksInNext) {
      const m = l.id.match(/(\d+)/);
      const n = m ? Number(m[1]) : 0;
      if (n >= maxNum) {
        maxNum = n;
        defKeystoneId = l.id.trim().toUpperCase();
      }
    }
  }
  const enforceHandled = new Set<string>();

  markQuotesNotFound(next.answer_checks, validationCtx?.rounds);
  for (const ov of oversight || []) {
    if (ov.seat !== seat) continue;
    const idKey = String(ov.item_id || '').trim().toUpperCase();
    if (!idKey) continue;

    if (ov.verdict === 'ENFORCE_CONCEDED') {
      if (enforceHandled.has(idKey)) continue;
      enforceHandled.add(idKey);
      const lnk = next.links.find(x => x.id.toUpperCase() === idKey);
      if (!lnk) {
        refused++;
        refusedReasons.push(`${idKey}:ENFORCE_CONCEDED_NOT_A_LINK`);
        continue;
      }
      const isKeystone =
        lnk.is_keystone === true ||
        idKey === 'CK' ||
        (lnk.side === 'DEFENDER' && defKeystoneId !== '' && idKey === defKeystoneId);
      const quoteCount = countQuotedSpans(ov.reason);
      if (isKeystone) {
        if (!hasFourValidLayers(ov.layers) || quoteCount < 2) {
          refused++;
          refusedReasons.push(`${idKey}:ENFORCE_CONCEDED_KEYSTONE_PROOF_MISSING`);
          continue;
        }
      } else {
        if (lnk.status === 'CONCEDED') continue;
        if (lnk.status !== 'NARROWED_SPARED') {
          refused++;
          refusedReasons.push(`${idKey}:ENFORCE_CONCEDED_NON_NARROWED`);
          continue;
        }
        if (quoteCount < 1) {
          refused++;
          refusedReasons.push(`${idKey}:ENFORCE_CONCEDED_QUOTES_MISSING`);
          continue;
        }
        if (
          (judgesLeftOutLayersConsequenceEnabled() && !hasFourValidLayers(ov.layers, { requireLinks: true })) ||
          (leftOutLayersConsequenceEnabled() && !hasFourValidLayers(ov.layers))
        ) {
          refused++;
          refusedReasons.push(`${idKey}:ENFORCE_CONCEDED_LAYERS_MISSING`);
          continue;
        }
      }
      if (lnk.status !== 'CONCEDED') {
        if (findingsToJudgeOnly) {
          pendingOversightFindings.push({
            seat,
            item_id: lnk.id,
            kind: 'link',
            current_grade: lnk.status,
            verdict: 'ENFORCE_CONCEDED',
            reason: ov.reason || '',
            layers: ov.layers,
          });
        } else {
          clearStaleGradeWordsOnChange('link', lnk as unknown as Record<string, unknown>, lnk.status, 'CONCEDED');
          lnk.status = 'CONCEDED';
          if (hasFourValidLayers(ov.layers)) lnk.layers = ov.layers;
          if (ov.reason) lnk.reason = `OVERSIGHT ENFORCE_CONCEDED: ${ov.reason}`;
          applied++;
        }
      }
      continue;
    }

    if (ov.verdict !== 'VETO' || !hasFourValidLayers(ov.layers)) continue;
    if (acceptedVetoHandled.has(idKey)) continue;
    acceptedVetoHandled.add(idKey);

    const col = next.collisions.find(x => x.id.toUpperCase() === idKey);
    // Wall 20487 item 2: a veto on a press that stands undecided goes to the judge too, as for a broken press.
    const vetoedUndecided = findingsToJudgeOnly && col?.grade === 'UNDERDETERMINED';
    if (col && (vetoedUndecided || col.grade === 'DEFENDER_LINK_BROKEN' || col.grade === 'CHALLENGER_LINK_BROKEN')) {
      if (findingsToJudgeOnly) {
        pendingOversightFindings.push({
          seat,
          item_id: col.id,
          kind: 'collision',
          current_grade: col.grade,
          verdict: 'VETO',
          reason: ov.reason || '',
          layers: ov.layers,
        });
      } else {
        clearStaleGradeWordsOnChange('collision', col as unknown as Record<string, unknown>, col.grade, 'UNDERDETERMINED');
        col.grade = 'UNDERDETERMINED';
        col.layers = ov.layers;
        delete col.weigh_first_lacks;
        if (ov.reason) {
          col.why_not_fit = `OVERSIGHT VETO: ${ov.reason}`;
          col.reason = `OVERSIGHT VETO: ${ov.reason}`;
        }
        applied++;
      }
      continue;
    }
    const lnk = next.links.find(x => x.id.toUpperCase() === idKey);
    if (lnk && (lnk.status === 'CONCEDED' || lnk.status === 'UNFOOTED_L4')) {
      if (findingsToJudgeOnly) {
        pendingOversightFindings.push({
          seat,
          item_id: lnk.id,
          kind: 'link',
          current_grade: lnk.status,
          verdict: 'VETO',
          reason: ov.reason || '',
          layers: ov.layers,
        });
      } else {
        clearStaleGradeWordsOnChange('link', lnk as unknown as Record<string, unknown>, lnk.status, 'STANDS');
        lnk.status = 'STANDS';
        lnk.layers = ov.layers;
        if (ov.reason) lnk.reason = `OVERSIGHT VETO: ${ov.reason}`;
        applied++;
      }
      continue;
    }
    const ans = next.answer_checks.find(x => x.id.toUpperCase() === idKey);
    if (ans && (ans.grade === 'MISSES' || ans.grade === 'UNANSWERED' || (findingsToJudgeOnly && (ans.quote_not_found || (ans.grade === 'MEETS' && changedCheckReturnsEnabled())) && statementText(ov.reason)))) {
      if (findingsToJudgeOnly) {
        pendingOversightFindings.push({
          seat,
          item_id: ans.id,
          kind: 'answer_check',
          current_grade: ans.grade,
          verdict: 'VETO',
          reason: ov.reason || '',
          layers: ov.layers,
        });
      } else {
        ans.grade = 'MEETS';
        ans.layers = withStatementOf(ov.layers, { statement: ov.reason });
        delete ans.rows_answered;
        delete ans.missed_half;
        delete ans.weigh_first_lacks;
        applied++;
      }
    }
  }

  // A veto of a press that STANDS goes to the judge beside the veto of the check it rests on, in the one return; alone it stays unsent (Wall 22201, 3).
  const vetoedChecks = pendingOversightFindings.filter(f => f.kind === 'answer_check' && f.verdict === 'VETO').map(f => f.item_id);
  for (const ov of findingsToJudgeOnly && vetoedChecks.length > 0 ? oversight || [] : []) {
    if (ov.seat !== seat || ov.verdict !== 'VETO' || !hasFourValidLayers(ov.layers) || !statementText(ov.reason)) continue;
    const c = next.collisions.find(x => x.id.toUpperCase() === String(ov.item_id || '').trim().toUpperCase());
    if (c?.grade !== 'STANDS' || pendingOversightFindings.some(f => f.item_id === c.id)) continue;
    if (!standsVetoGoesWithCheck(validationCtx?.checklist, c.id, collisionSideForCheck(c, validationCtx?.checklist), vetoedChecks, sameVerse)) continue;
    pendingOversightFindings.push({ seat, item_id: c.id, kind: 'collision', current_grade: c.grade, verdict: 'VETO', reason: ov.reason || '', layers: ov.layers });
  }

  markQuotesNotFound(next.answer_checks, validationCtx?.rounds);
  const vetoesWithoutFinding = !findingsToJudgeOnly ? [] : (oversight || []).flatMap(ov => {
    const id = String(ov.item_id || '').trim().toUpperCase();
    if (ov.seat !== seat || ov.verdict !== 'VETO' || pendingOversightFindings.some(f => f.item_id.toUpperCase() === id)) return [];
    const grade = next.collisions.find(x => x.id.toUpperCase() === id)?.grade
      ?? next.links.find(x => x.id.toUpperCase() === id)?.status
      ?? next.answer_checks.find(x => x.id.toUpperCase() === id)?.grade;
    const why = grade === undefined ? 'no such item on the sheet'
      : !hasFourValidLayers(ov.layers) ? 'the veto lacks its four layers'
      : !statementText(ov.reason) ? 'the veto gives no statement'
      : `a veto of ${grade} is not put to the judge`;
    return [{ item_id: id, grade: grade ?? '', why, reason: String(ov.reason || '') }];
  });
  return {
    ledger: next,
    applied,
    refused,
    ...(refusedReasons.length > 0 ? { refused_reasons: refusedReasons } : {}),
    ...(refusedOwn.length > 0 ? { refused_own: refusedOwn } : {}),
    ...(findingsToJudgeOnly ? { pending_oversight_findings: pendingOversightFindings } : {}),
    ...(vetoesWithoutFinding.length > 0 ? { vetoes_without_finding: vetoesWithoutFinding } : {}),
  };
}

export type OversightFormInvalidKind = 'LEFT_OUT' | 'SHEET_CHECK';

export interface OversightFormInvalidItem {
  item_id: string;
  reason: string;
  kind: OversightFormInvalidKind;
  code?: string;
}

const keptWithoutWords = (id: string): string => `${id} KEPT answer must state words answering the finding from the debate record.`;

export interface ApplyJudgeOversightAnswersResult {
  ledger: VerdictLedger;
  corrected_ids: string[];
  kept_ids: string[];
  form_invalid_items: OversightFormInvalidItem[];
  unanswered_findings: OversightPendingFinding[];
}

/**
 * Draft 11 V5 / Part Three #21 dedicated handler for a judge's answers to Final Oversight findings.
 * - NEVER passes through the Central Enforcer equality test (`resolveValidatedReconAcceptGrade`).
 * - Applies ALL of one judge's valid `CORRECTED` entries together on one candidate sheet and
 *   validates ONCE via `validateJudgeLedger` after applying them together.
 * - An unreadable or form-invalid grade leaves the judge's earlier grade intact and reports
 *   the item in `form_invalid_items` (eligible for max-1 form retry in the same turn).
 * - Unanswered findings are returned in `unanswered_findings` for Commitment 9 judge record entry.
 */
export function applyJudgeOversightAnswers(
  ledger: VerdictLedger,
  findings: OversightPendingFinding[],
  answers: JudgeOversightAnswer[],
  validationCtx?: ReconValidationContext,
  validateOpts?: ValidateLedgerOptions,
): ApplyJudgeOversightAnswersResult {
  const cloneLedger = (src: VerdictLedger): VerdictLedger => ({
    ...(Array.isArray(src.dashboard_acknowledgment)
      ? { dashboard_acknowledgment: src.dashboard_acknowledgment.map(a => ({ ...a, ...(a.layers ? { layers: { ...a.layers } } : {}) })) }
      : {}),
    ...(Array.isArray(src.statement)
      ? { statement: src.statement.map(s => ({ ...s, layers: { ...s.layers } })) }
      : {}),
    ...(Array.isArray(src.statement_answers)
      ? { statement_answers: src.statement_answers.map(sa => ({ ...sa, layers: { ...sa.layers } })) }
      : {}),
    ...(Array.isArray(src.concede_answers)
      ? { concede_answers: src.concede_answers.map(ca => ({ ...ca, ...(ca.layers ? { layers: { ...ca.layers } } : {}) })) }
      : {}),
    ...resultStatementFields(src),
    links: src.links.map(x => ({ ...x })),
    answer_checks: src.answer_checks.map(x => ({
      ...x,
      ...(x.rows_answered ? { rows_answered: x.rows_answered.map(r => ({ ...r, rows: [...r.rows] })) } : {}),
      ...(x.weigh_first_lacks ? { weigh_first_lacks: [...x.weigh_first_lacks] } : {}),
    })),
    collisions: src.collisions.map(x => ({
      ...x,
      ...(x.meanings ? { meanings: x.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) })) } : {}),
      ...(x.rows_answered ? { rows_answered: x.rows_answered.map(r => ({ ...r, rows: [...r.rows] })) } : {}),
      ...(x.weigh_first_lacks ? { weigh_first_lacks: [...x.weigh_first_lacks] } : {}),
    })),
  });

  const findingById = new Map<string, OversightPendingFinding>();
  for (const f of findings || []) {
    const k = String(f.item_id || '').trim().toUpperCase();
    if (k && !findingById.has(k)) findingById.set(k, f);
  }
  const answerById = new Map<string, JudgeOversightAnswer>();
  for (const a of answers || []) {
    const k = String(a.item_id || '').trim().toUpperCase();
    if (k && !answerById.has(k)) answerById.set(k, a);
  }

  const formInvalid: OversightFormInvalidItem[] = [];
  const keptIds: string[] = [];
  const unansweredFindings: OversightPendingFinding[] = [];

  interface CandidateCorrection {
    idKey: string;
    finding: OversightPendingFinding;
    ans: JudgeOversightAnswer;
    normGrade: string;
  }
  const validCorrections: CandidateCorrection[] = [];

  for (const [idKey, finding] of findingById.entries()) {
    const ans = answerById.get(idKey);
    if (!ans) {
      unansweredFindings.push(finding);
      continue;
    }
    const endsOn = ans.answer === 'KEPT' ? finding.current_grade : ans.grade;
    if (!decisionIsGrounded(finding.kind, endsOn, ans.layers, statementText(ans.words) ?? whyOfBreak(endsOn, ans.why_not_fit))) {
      if (needsNoLayers(finding.kind, endsOn)) {
        formInvalid.push({ item_id: finding.item_id, kind: 'LEFT_OUT', code: 'NO WORDS', reason: `${finding.item_id} MEETS must give \`words\`: one sentence that quotes the words of the answer which meet the press.` });
        continue;
      }
      if (hasFourValidLayers(ans.layers)) {
        formInvalid.push({ item_id: finding.item_id, kind: 'LEFT_OUT', code: 'NO WORDS', reason: ans.answer === 'KEPT' ? keptWithoutWords(finding.item_id) : `${finding.item_id} CORRECTED must give \`words\`: how the words and rows in its layers lead to this decision.` });
        continue;
      }
      const conseqLinksMsg = judgesLeftOutLayersConsequenceEnabled()
        ? ' and `links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision'
        : '';
      formInvalid.push({
        item_id: finding.item_id,
        kind: 'LEFT_OUT',
        code: 'NO LAYERS',
        reason: `${finding.item_id} must include valid four-layer grounding (Layers 1 to 4 with at least two lower layers${conseqLinksMsg}).`,
      });
      continue;
    }
    if (ans.answer === 'KEPT') {
      if (!ans.words.trim()) {
        formInvalid.push({
          item_id: finding.item_id,
          kind: 'LEFT_OUT',
          code: 'NO WORDS',
          reason: keptWithoutWords(finding.item_id),
        });
        continue;
      }
      keptIds.push(finding.item_id);
      continue;
    }
    // CORRECTED
    const normGrade = normalizeWaveBjGradeByKind(finding.kind, ans.grade || '');
    if (!normGrade) {
      formInvalid.push({
        item_id: finding.item_id,
        kind: 'LEFT_OUT',
        code: 'INVALID GRADE',
        reason: `${finding.item_id} CORRECTED grade "${String(ans.grade ?? '')}" is not in the closed grade set for ${finding.kind}.`,
      });
      continue;
    }
    if (
      finding.kind === 'collision' &&
      (normGrade === 'DEFENDER_LINK_BROKEN' || normGrade === 'CHALLENGER_LINK_BROKEN')
    ) {
      if (!ans.pressed_verse || !ans.quoted_answer || !ans.why_not_fit) {
        formInvalid.push({
          item_id: finding.item_id,
          kind: 'LEFT_OUT',
          code: 'MISSING BREAK FIELDS',
          reason: `${finding.item_id} (${normGrade}) requires the pressed verse, the quoted answer, and why the answer does not fit.`,
        });
        continue;
      }
      if (hasBareMeetsWithoutRefutation(ans.why_not_fit)) {
        formInvalid.push({
          item_id: finding.item_id,
          kind: 'LEFT_OUT',
          code: 'UNREFUTED MEETS',
          reason: `${finding.item_id} explanation of why the answer does not fit lists MEETS: without refutation.`,
        });
        continue;
      }
    }
    validCorrections.push({ idKey, finding, ans, normGrade });
  }

  // A MEETS that is kept takes the sentence of the answer, and the mark is set anew (Wall 19231 A 3). No grade changes.
  const keptMeets = keptIds.map(id => id.toUpperCase()).filter(k => needsNoLayers(findingById.get(k)?.kind, findingById.get(k)?.current_grade));
  if (keptMeets.length > 0) {
    ledger = cloneLedger(ledger);
    for (const a of ledger.answer_checks) {
      if (keptMeets.includes(a.id.toUpperCase())) a.layers = withStatementOf(undefined, { statement: answerById.get(a.id.toUpperCase())!.words });
    }
    markQuotesNotFound(ledger.answer_checks, validationCtx?.rounds);
  }

  // A grade that is kept takes the ground that comes with the answer.
  for (const id of keptIds.map(k => k.toUpperCase())) {
    const on = (l: VerdictLedger) => [...l.answer_checks, ...l.collisions].find(x => x.id.toUpperCase() === id);
    const x = on(ledger), layers = x && keepsGradeWithGround(x, answerById.get(id)!);
    if (!layers) continue;
    ledger = cloneLedger(ledger);
    on(ledger)!.layers = layers;
  }

  const applyBatchToClone = (batch: CandidateCorrection[]): VerdictLedger => {
    const cand = cloneLedger(ledger);
    for (const item of batch) {
      if (item.finding.kind === 'link') {
        const l = cand.links.find(x => x.id.toUpperCase() === item.idKey);
        if (l) {
          // The judge's own statement, where it gives this link the grade that the judge now changes, takes the new one.
          if (changedCheckReturnsEnabled()) statementTakesGrade(cand, item.idKey, l.status, item.normGrade, item.ans.layers, item.ans.words);
          clearStaleGradeWordsOnChange('link', l as unknown as Record<string, unknown>, l.status, item.normGrade);
          l.status = item.normGrade as LinkStatus;
          if (item.ans.layers) l.layers = item.ans.layers;
          if (item.ans.words) l.reason = item.ans.words;
          if (item.normGrade === 'UNFOOTED_L4') {
            if (item.ans.same_as && item.ans.same_as.trim()) l.same_as = item.ans.same_as.trim();
            if (item.ans.same_as_ck_quote && item.ans.same_as_ck_quote.trim()) {
              l.same_as_ck_quote = item.ans.same_as_ck_quote.trim();
            }
            if (item.ans.same_as_link_quote && item.ans.same_as_link_quote.trim()) {
              l.same_as_link_quote = item.ans.same_as_link_quote.trim();
            }
          }
        }
      } else if (item.finding.kind === 'answer_check') {
        const a = cand.answer_checks.find(x => x.id.toUpperCase() === item.idKey);
        if (a) {
          const same = a.grade === item.normGrade ? { ...a } : null;
          clearStaleGradeWordsOnChange('answer_check', a as unknown as Record<string, unknown>, a.grade, item.normGrade);
          a.grade = item.normGrade as AnswerGrade;
          if (item.ans.layers || needsNoLayers('answer_check', item.normGrade)) {
            a.layers = withStatementOf(same ? groundKept(same.layers, item.ans.layers ?? undefined, item.ans) : item.ans.layers ?? undefined, { statement: item.ans.words });
          }
          if (item.ans.quoted_answer) a.quoted_answer = item.ans.quoted_answer;
          if (item.normGrade === 'MISSES') {
            if (item.ans.rows_answered && item.ans.rows_answered.length > 0) {
              a.rows_answered = item.ans.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
            } else {
              delete a.rows_answered;
            }
            if (item.ans.missed_half && item.ans.missed_half.trim()) a.missed_half = item.ans.missed_half.trim();
            else delete a.missed_half;
            delete a.weigh_first_lacks;
          } else {
            delete a.rows_answered;
            delete a.missed_half;
            delete a.weigh_first_lacks;
          }
        }
      } else {
        const c = cand.collisions.find(x => x.id.toUpperCase() === item.idKey);
        if (c) {
          const same = c.grade === item.normGrade;
          clearStaleGradeWordsOnChange('collision', c as unknown as Record<string, unknown>, c.grade, item.normGrade);
          c.grade = item.normGrade as CollisionGrade;
          if (item.ans.layers) c.layers = same ? groundKept(c.layers, item.ans.layers, item.ans) : item.ans.layers;
          if (item.ans.meanings && item.ans.meanings.length > 0) {
            c.meanings = item.ans.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) }));
          }
          if (item.ans.both_agree && item.ans.both_agree.trim()) c.both_agree = item.ans.both_agree.trim();
          else if (item.ans.meanings && item.ans.meanings.length > 0) delete c.both_agree;
          if (item.ans.rows_answered && item.ans.rows_answered.length > 0) {
            c.rows_answered = item.ans.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
          } else if (item.normGrade !== 'DEFENDER_LINK_BROKEN' && item.normGrade !== 'CHALLENGER_LINK_BROKEN') {
            delete c.rows_answered;
          }
          delete c.weigh_first_lacks;
          if (item.normGrade === 'DEFENDER_LINK_BROKEN' || item.normGrade === 'CHALLENGER_LINK_BROKEN') {
            if (item.ans.pressed_verse) c.pressed_verse = item.ans.pressed_verse;
            if (item.ans.quoted_answer) c.quoted_answer = item.ans.quoted_answer;
            if (item.ans.why_not_fit) c.why_not_fit = item.ans.why_not_fit;
          } else {
            delete c.pressed_verse;
            delete c.quoted_answer;
            delete c.why_not_fit;
            if (item.ans.words) c.reason = item.ans.words;
          }
        }
      }
    }
    markQuotesNotFound(cand.answer_checks, validationCtx?.rounds);
    return cand;
  };

  if (validCorrections.length === 0) {
    return {
      ledger: cloneLedger(ledger),
      corrected_ids: [],
      kept_ids: keptIds,
      form_invalid_items: formInvalid,
      unanswered_findings: unansweredFindings,
    };
  }

  let candidate = applyBatchToClone(validCorrections);
  if (!validationCtx) {
    return {
      ledger: candidate,
      corrected_ids: validCorrections.map(v => v.finding.item_id),
      kept_ids: keptIds,
      form_invalid_items: formInvalid,
      unanswered_findings: unansweredFindings,
    };
  }

  const mergedValOpts: ValidateLedgerOptions | undefined =
    validateOpts || validationCtx.kjvTextByRef
      ? { ...(validateOpts || {}), ...(validationCtx.kjvTextByRef ? { kjvTextByRef: validationCtx.kjvTextByRef } : {}) }
      : undefined;

  // Baseline defects before applying V5 batch
  const baseVal = validateJudgeLedger(
    ledger,
    validationCtx.rounds,
    validationCtx.kjvCheckFn,
    validationCtx.checklist,
    mergedValOpts,
  );
  const baseKeys = new Set(baseVal.defects.map(d => `${d.item_id.toUpperCase()}|${d.code}`));

  // Validate ONCE with ALL corrections applied together (Part Three #21)
  const batchVal = validateJudgeLedger(
    candidate,
    validationCtx.rounds,
    validationCtx.kjvCheckFn,
    validationCtx.checklist,
    mergedValOpts,
  );
  const introduced = batchVal.defects.filter(
    d => !isWeighFirstFormDefect(d) && !pressStandsAsCast(d, ledger, candidate, validCorrections) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
  );
  if (introduced.length === 0) {
    stampUnresolvedWeighFirstLacks(candidate, batchVal.defects);
    return {
      ledger: candidate,
      corrected_ids: validCorrections.map(v => v.finding.item_id),
      kept_ids: keptIds,
      form_invalid_items: formInvalid,
      unanswered_findings: unansweredFindings,
    };
  }

  // Filter out only the specific corrected item(s) that introduced validation defects, keeping the rest intact
  const badIds = new Set(introduced.map(d => d.item_id.toUpperCase()));
  const keptBatch: CandidateCorrection[] = [];
  for (const item of validCorrections) {
    if (badIds.has(item.idKey)) {
      const reasons = introduced
        .filter(d => d.item_id.toUpperCase() === item.idKey)
        .map(d => `${d.code}: ${d.reason}`)
        .join('; ');
      formInvalid.push({ item_id: item.finding.item_id, kind: 'SHEET_CHECK', reason: reasons });
    } else {
      keptBatch.push(item);
    }
  }
  if (keptBatch.length === 0) {
    return {
      ledger: cloneLedger(ledger),
      corrected_ids: [],
      kept_ids: keptIds,
      form_invalid_items: formInvalid,
      unanswered_findings: unansweredFindings,
    };
  }
  // If an introduced defect targeted an item outside validCorrections (cross-item conflict), reject all conflicting ones
  const recheck = applyBatchToClone(keptBatch);
  const reVal = validateJudgeLedger(
    recheck,
    validationCtx.rounds,
    validationCtx.kjvCheckFn,
    validationCtx.checklist,
    mergedValOpts,
  );
  const reIntro = reVal.defects.filter(
    d => !isWeighFirstFormDefect(d) && !pressStandsAsCast(d, ledger, recheck, keptBatch) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
  );
  if (reIntro.length > 0) {
    for (const item of keptBatch) {
      formInvalid.push({
        item_id: item.finding.item_id,
        kind: 'SHEET_CHECK',
        reason: reIntro.map(d => `${d.item_id}:${d.code}`).join('; '),
      });
    }
    return {
      ledger: cloneLedger(ledger),
      corrected_ids: [],
      kept_ids: keptIds,
      form_invalid_items: formInvalid,
      unanswered_findings: unansweredFindings,
    };
  }
  stampUnresolvedAnswerRowsNotShown(recheck, reVal.defects);
  return {
    ledger: recheck,
    corrected_ids: keptBatch.map(v => v.finding.item_id),
    kept_ids: keptIds,
    form_invalid_items: formInvalid,
    unanswered_findings: unansweredFindings,
  };
}

// ============================================================================
// Temporary Layer-Justified Judge Statements (Draft 3 + WALL-17171)
// Default OFF (`TEMP_LAYER_STATEMENTS_ENABLED=false`), code-configured verses,
// runs once per judge BEFORE JUDGE_CONTRADICTION / ENFORCERS, zero vote override.
// ============================================================================

export const DEFAULT_TEMP_LAYER_STATEMENT_VERSES: readonly string[] = [
  'Hebrews 7:14',
  'Numbers 1:2',
  'Numbers 1:18',
];

export const TEMP_LAYER_STATEMENT_L4_MAX_CHARS = 240;

export interface TempLayerStatementsConfig {
  enabled: boolean;
  targetVerses: string[];
}

export interface TempLayerStatementsRequestOptions {
  enabled?: boolean;
  targetVerses?: string[];
}

export interface LayerLinks {
  l1?: string;
  l2?: string;
  l3?: string;
}

export interface TempLayerStatementTarget {
  id: string;
  kind: 'answer_check' | 'collision';
  side?: LedgerSide;
  link_label: string;
  verse: string;
  first_grade: string;
}

export interface TempLayerStatementEntry {
  id: string;
  kind: 'answer_check' | 'collision';
  side?: LedgerSide;
  link_label: string;
  verse: string;
  first_grade: string;
  proposed_grade: string;
  final_grade: string;
  quoted_answer: string;
  quote_round: string | null;
  quote_verified: boolean | null;
  quote_check_note: string | null;
  layers: FourLayers | null;
  links: LayerLinks | null;
  flags: string[];
  grade_changed: boolean;
  change_rejected_reason: string | null;
}

export interface TempLayerStatementCoupledResult {
  id: string;
  kind: 'collision' | 'link';
  first_grade: string;
  proposed_grade: string;
  final_grade: string;
  applied: boolean;
  rejected_reason: string | null;
  flags?: string[];
}

export interface TempLayerStatementSeatReport {
  seat: string;
  target_verses: string[];
  entries: TempLayerStatementEntry[];
  coupled_changes: TempLayerStatementCoupledResult[];
  raw_reply: string;
  no_statement_given: boolean;
  error?: string | null;
}

export interface ParsedTempLayerStatementItem {
  id: string;
  quoted_answer: string;
  layers: FourLayers | null;
  links: LayerLinks | null;
  grade: string;
  pressed_verse?: string;
  why_not_fit?: string;
  meanings?: LedgerMeaningEntry[];
  both_agree?: string;
  rows_answered?: LedgerRowAnsweredEntry[];
  missed_half?: string;
  /** As the judge wrote it: it is read once the side of the check is known. */
  miss_ground?: unknown;
  reason?: string;
}

export interface ParsedTempLayerStatementReply {
  statements: ParsedTempLayerStatementItem[];
  coupled_collisions: Array<{
    id: string;
    grade: string;
    pressed_verse?: string;
    quoted_answer?: string;
    why_not_fit?: string;
    meanings?: LedgerMeaningEntry[];
    both_agree?: string;
    rows_answered?: LedgerRowAnsweredEntry[];
    reason?: string;
    layers?: FourLayers;
  }>;
  coupled_links: Array<{
    id: string;
    status: string;
    same_as?: string;
    same_as_ck_quote?: string;
    same_as_link_quote?: string;
    reason?: string;
    layers?: FourLayers;
  }>;
}

export function readTempStatementEnv(
  key: string,
  envOverride?: Record<string, string | undefined>,
): string | undefined {
  if (envOverride && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    return envOverride[key];
  }
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  if (proc?.env && Object.prototype.hasOwnProperty.call(proc.env, key)) {
    return proc.env[key];
  }
  const deno = (globalThis as { Deno?: { env?: { get?: (k: string) => string | undefined } } }).Deno;
  if (deno?.env?.get) {
    try {
      return deno.env.get(key);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function resolveTempLayerStatementsConfig(
  override?: TempLayerStatementsRequestOptions | null,
  envOverride?: Record<string, string | undefined>,
): TempLayerStatementsConfig {
  const envRaw = readTempStatementEnv('TEMP_LAYER_STATEMENTS_ENABLED', envOverride);
  const envEnabled = envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
  const enabled = typeof override?.enabled === 'boolean' ? override.enabled : envEnabled;
  const customVerses = Array.isArray(override?.targetVerses)
    ? override.targetVerses.map(v => String(v || '').trim()).filter(Boolean)
    : [];
  return {
    enabled,
    targetVerses: customVerses.length > 0 ? customVerses : [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
  };
}

export function isSubstantiveLayerValue(val: unknown, isLowerLayer = true): boolean {
  const s = String(val ?? '').trim();
  if (!s) return false;
  if (/^[\s\-\u2013\u2014.,:;()[\]{}]+$/.test(s)) return false;
  if (/^(?:NOT\s+LAID|NONE|N\/A|NA|NULL|OMITTED|NO\s+VERSE)(?:[\s.,:;!?\-\u2013\u2014()[\]]*)$/i.test(s)) {
    return false;
  }
  if (isLowerLayer && /^(?:NOT\s+LAID|NO\s+VERSE)\b/i.test(s)) return false;
  return true;
}

export function countSubstantiveLowerLayers(layers?: FourLayers | null): number {
  if (!layers) return 0;
  let n = 0;
  if (isSubstantiveLayerValue(layers.l1, true)) n++;
  if (isSubstantiveLayerValue(layers.l2, true)) n++;
  if (isSubstantiveLayerValue(layers.l3, true)) n++;
  return n;
}

/** The flags of a statement whose layers are not all given: each missing layer by its name where none may be skipped. */
function statementLayerFlags(layers: FourLayers | null | undefined, lowerCount: number, l4Text: string): string[] {
  if (fourLayersRequired()) return layersLeftBlank(layers).map(k => `STATEMENT MISSING [${k.toUpperCase()}]`);
  if (lowerCount < 2) return ['STATEMENT MISSING TWO LOWER LAYERS'];
  return l4Text ? [] : ['STATEMENT MISSING L4 DECISION'];
}

function expandCommaVerseLists(text: string): string {
  // Expand shorthand like "Numbers 1:2, 18" or "Numbers 1:2 and 18" into explicit "Numbers 1:2; Numbers 1:18"
  return String(text || '').replace(
    /\b((?:[1-3]\s+)?[A-Za-z][A-Za-z.]*(?:\s+of\s+[A-Za-z]+)?)\s+(\d+):(\d+)(?:\s*(?:,|and)\s*(\d+))+/gi,
    match => {
      const head = match.match(/^((?:[1-3]\s+)?[A-Za-z][A-Za-z.]*(?:\s+of\s+[A-Za-z]+)?)\s+(\d+):(.*)$/i);
      if (!head) return match;
      const book = head[1];
      const chap = head[2];
      const nums = head[3].match(/\d+/g) || [];
      return nums.map(v => `${book} ${chap}:${v}`).join('; ');
    },
  );
}

function textMentionsTargetVerse(text: string, targetKeys: Set<string>): boolean {
  if (!text || targetKeys.size === 0) return false;
  const expanded = expandCommaVerseLists(text);
  const refs = extractVerseRefs(expanded);
  for (const r of refs) {
    if (targetKeys.has(r)) return true;
  }
  const direct = normVerseRef(text);
  return Boolean(direct && targetKeys.has(direct));
}

export function findTempLayerStatementTargets(
  ledger: VerdictLedger | null | undefined,
  targetVerses: readonly string[] = DEFAULT_TEMP_LAYER_STATEMENT_VERSES,
): TempLayerStatementTarget[] {
  if (!ledger) return [];
  const targetKeys = new Set<string>();
  for (const v of targetVerses) {
    const refs = extractVerseRefs(expandCommaVerseLists(v));
    for (const r of refs) targetKeys.add(r);
    const direct = normVerseRef(v);
    if (direct) targetKeys.add(direct);
  }
  if (targetKeys.size === 0) return [];

  const hasValidLayers = (ly?: FourLayers | null): boolean => hasFourValidLayers(ly || undefined);

  const targets: TempLayerStatementTarget[] = [];
  for (const ac of ledger.answer_checks || []) {
    if (ac.grade !== 'MEETS') continue;
    if (!textMentionsTargetVerse(ac.verse, targetKeys)) continue;
    if (hasValidLayers(ac.layers) || needsNoLayers('answer_check', ac.grade)) continue;
    targets.push({
      id: ac.id,
      kind: 'answer_check',
      side: ac.side,
      link_label: ac.side,
      verse: ac.verse,
      first_grade: ac.grade,
    });
  }
  for (const c of ledger.collisions || []) {
    if (c.grade !== 'UNDERDETERMINED') continue;
    const verseText = String(c.pressed_verse || c.verse || '').trim();
    const reasonText = String(c.reason || '').trim();
    if (!textMentionsTargetVerse(verseText, targetKeys) && !textMentionsTargetVerse(reasonText, targetKeys)) {
      continue;
    }
    if (hasValidLayers(c.layers)) continue;
    const linkLabel =
      c.def_link && c.chal_link
        ? `${c.def_link} vs ${c.chal_link}`
        : c.def_link || c.chal_link || c.target_side || 'LINK';
    targets.push({
      id: c.id,
      kind: 'collision',
      side: c.target_side,
      link_label: linkLabel,
      verse: verseText,
      first_grade: c.grade,
    });
  }
  return targets;
}

function stripRoundTagForQuoteMatch(quotedAnswer: string): string {
  return String(quotedAnswer || '')
    .replace(/\[\s*(?:CR[1-4]|DR[1-4])\s*\]/gi, ' ')
    .replace(/\(\s*(?:CR[1-4]|DR[1-4])\s*\)/gi, ' ')
    .replace(/^\s*(?:CR[1-4]|DR[1-4])\s*[:\-]\s*/i, '')
    .trim()
    .replace(/^["'\u201C]+|["'\u201D]+$/g, '')
    .trim();
}

export function verifyTempStatementQuotedAnswer(
  quotedAnswer: string,
  rounds: Record<string, string | null | undefined>,
  side?: LedgerSide,
): {
  isNone: boolean;
  quoteRound: string | null;
  cleanedQuote: string;
  verified: boolean | null;
  note: string | null;
} {
  const raw = String(quotedAnswer || '').trim();
  if (!raw || /^(?:NONE|NO\s+ANSWER|N\/A)$/i.test(raw)) {
    return { isNone: true, quoteRound: null, cleanedQuote: '', verified: null, note: null };
  }

  const rawTagMatch =
    raw.match(/\[\s*(CR[1-4]|DR[1-4])\s*\]/i) ||
    raw.match(/\(\s*(CR[1-4]|DR[1-4])\s*\)/i) ||
    raw.match(/^\s*(CR[1-4]|DR[1-4])\s*[:\-]/i);
  const rawStripped = stripRoundTagForQuoteMatch(raw);
  const rawNorm = normQuoteCompare(rawStripped);
  if (!rawNorm) {
    return {
      isNone: true,
      quoteRound: rawTagMatch ? rawTagMatch[1].toUpperCase() : null,
      cleanedQuote: '',
      verified: null,
      note: null,
    };
  }

  const rawOwn = side ? stripJudgeQuoteForAnswerMatch(raw, side) : raw;
  const tagMatch =
    rawOwn.match(/\[\s*(CR[1-4]|DR[1-4])\s*\]/i) ||
    rawOwn.match(/\(\s*(CR[1-4]|DR[1-4])\s*\)/i) ||
    rawOwn.match(/^\s*(CR[1-4]|DR[1-4])\s*[:\-]/i);
  const quoteRound = tagMatch ? tagMatch[1].toUpperCase() : null;

  const stripped = stripRoundTagForQuoteMatch(rawOwn);
  const qNorm = normQuoteCompare(stripped);
  if (!qNorm) {
    const refRound = rawTagMatch ? rawTagMatch[1].toUpperCase() : null;
    return {
      isNone: false,
      quoteRound: refRound,
      cleanedQuote: rawStripped,
      verified: false,
      note: `Quoted answer contains no words of ${side ? `${side}'s` : "the side's"} own.`,
    };
  }

  if (quoteRound) {
    if (side === 'DEFENDER' && !quoteRound.startsWith('CR')) {
      return {
        isNone: false,
        quoteRound,
        cleanedQuote: stripped,
        verified: false,
        note: `Quoted round [${quoteRound}] does not belong to DEFENDER.`,
      };
    }
    if (side === 'CHALLENGER' && !quoteRound.startsWith('DR')) {
      return {
        isNone: false,
        quoteRound,
        cleanedQuote: stripped,
        verified: false,
        note: `Quoted round [${quoteRound}] does not belong to CHALLENGER.`,
      };
    }
    const roundText = String(rounds[quoteRound] || '');
    const ownText = side ? stripOtherSideQuotesForAnswerMatch(roundText, side) : roundText;
    if (ownText.trim() && normQuoteCompare(ownText).includes(qNorm)) {
      return { isNone: false, quoteRound, cleanedQuote: stripped, verified: true, note: null };
    }
    return {
      isNone: false,
      quoteRound,
      cleanedQuote: stripped,
      verified: false,
      note: `Quoted answer was not found verbatim in [${quoteRound}].`,
    };
  }

  const candidateKeys =
    side === 'DEFENDER'
      ? ['CR1', 'CR2', 'CR3', 'CR4']
      : side === 'CHALLENGER'
        ? ['DR1', 'DR2', 'DR3', 'DR4']
        : ['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'];
  for (const rk of candidateKeys) {
    const roundText = String(rounds[rk] || '');
    const ownText = side ? stripOtherSideQuotesForAnswerMatch(roundText, side) : roundText;
    if (ownText.trim() && normQuoteCompare(ownText).includes(qNorm)) {
      return { isNone: false, quoteRound: rk, cleanedQuote: stripped, verified: true, note: null };
    }
  }
  return {
    isNone: false,
    quoteRound: null,
    cleanedQuote: stripped,
    verified: false,
    note: `Quoted answer was not found verbatim in ${side ? `${side}'s` : 'the'} rounds.`,
  };
}

function parseOptionalFourLayers(raw: unknown): FourLayers | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const l1 = typeof r.l1 === 'string' && r.l1.trim() ? r.l1.trim() : undefined;
  const l2 = typeof r.l2 === 'string' && r.l2.trim() ? r.l2.trim() : undefined;
  const l3 = typeof r.l3 === 'string' && r.l3.trim() ? r.l3.trim() : undefined;
  const l4 = typeof r.l4 === 'string' && r.l4.trim() ? r.l4.trim() : undefined;
  if (!l1 && !l2 && !l3 && !l4) return null;
  return { ...(l1 ? { l1 } : {}), ...(l2 ? { l2 } : {}), ...(l3 ? { l3 } : {}), ...(l4 ? { l4 } : {}) };
}

function parseOptionalLayerLinks(raw: unknown): LayerLinks | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const l1 = typeof r.l1 === 'string' && r.l1.trim() ? r.l1.trim() : undefined;
  const l2 = typeof r.l2 === 'string' && r.l2.trim() ? r.l2.trim() : undefined;
  const l3 = typeof r.l3 === 'string' && r.l3.trim() ? r.l3.trim() : undefined;
  if (!l1 && !l2 && !l3) return null;
  return { ...(l1 ? { l1 } : {}), ...(l2 ? { l2 } : {}), ...(l3 ? { l3 } : {}) };
}

export function parseTempLayerStatementReply(
  raw: string | null | undefined,
): ParsedTempLayerStatementReply | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;

  let obj: Record<string, unknown>;
  try {
    const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    obj = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (!Array.isArray(obj.statements)) return null;

  const statements: ParsedTempLayerStatementItem[] = [];
  for (const item of obj.statements) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = String(rec.id || '').trim();
    if (!id) continue;
    const rawLayers = rec.layers && typeof rec.layers === 'object' && !Array.isArray(rec.layers)
      ? (rec.layers as Record<string, unknown>)
      : null;
    const layers = parseOptionalFourLayers(rawLayers);
    const links = parseOptionalLayerLinks(rawLayers?.links ?? rec.links);
    const quotedAnswer = typeof rec.quoted_answer === 'string' ? rec.quoted_answer.trim() : '';
    const grade = String(rec.grade || '').trim().toUpperCase();
    statements.push({
      id,
      quoted_answer: quotedAnswer,
      layers,
      links,
      grade,
      ...(typeof rec.pressed_verse === 'string' && rec.pressed_verse.trim()
        ? { pressed_verse: rec.pressed_verse.trim() }
        : {}),
      ...(typeof rec.why_not_fit === 'string' && rec.why_not_fit.trim()
        ? { why_not_fit: rec.why_not_fit.trim() }
        : {}),
      ...(parseMeaningsField(rec.meanings) ? { meanings: parseMeaningsField(rec.meanings) } : {}),
      ...(typeof rec.both_agree === 'string' && rec.both_agree.trim()
        ? { both_agree: rec.both_agree.trim() }
        : {}),
      ...(parseRowsAnsweredField(rec.rows_answered) ? { rows_answered: parseRowsAnsweredField(rec.rows_answered) } : {}),
      ...(typeof rec.missed_half === 'string' && rec.missed_half.trim()
        ? { missed_half: rec.missed_half.trim() }
        : {}),
      ...(rec.miss_ground ? { miss_ground: rec.miss_ground } : {}),
      ...(typeof rec.reason === 'string' && rec.reason.trim()
        ? { reason: rec.reason.trim() }
        : {}),
    });
  }

  const coupledObj =
    obj.coupled_changes && typeof obj.coupled_changes === 'object' && !Array.isArray(obj.coupled_changes)
      ? (obj.coupled_changes as Record<string, unknown>)
      : null;
  const rawCoupledCols = Array.isArray(coupledObj?.collisions)
    ? coupledObj!.collisions
    : Array.isArray(obj.collisions)
      ? obj.collisions
      : [];
  const rawCoupledLinks = Array.isArray(coupledObj?.links)
    ? coupledObj!.links
    : Array.isArray(obj.links)
      ? obj.links
      : [];

  const coupled_collisions: ParsedTempLayerStatementReply['coupled_collisions'] = [];
  for (const rawC of rawCoupledCols) {
    if (!rawC || typeof rawC !== 'object' || Array.isArray(rawC)) continue;
    const r = rawC as Record<string, unknown>;
    const id = String(r.id || '').trim();
    const grade = String(r.grade || '').trim().toUpperCase();
    if (!id || !grade) continue;
    const layers = parseOptionalFourLayers(r.layers);
    coupled_collisions.push({
      id,
      grade,
      ...(typeof r.pressed_verse === 'string' && r.pressed_verse.trim()
        ? { pressed_verse: r.pressed_verse.trim() }
        : {}),
      ...(typeof r.quoted_answer === 'string' && r.quoted_answer.trim()
        ? { quoted_answer: r.quoted_answer.trim() }
        : {}),
      ...(typeof r.why_not_fit === 'string' && r.why_not_fit.trim()
        ? { why_not_fit: r.why_not_fit.trim() }
        : {}),
      ...(parseMeaningsField(r.meanings) ? { meanings: parseMeaningsField(r.meanings) } : {}),
      ...(typeof r.both_agree === 'string' && r.both_agree.trim()
        ? { both_agree: r.both_agree.trim() }
        : {}),
      ...(parseRowsAnsweredField(r.rows_answered) ? { rows_answered: parseRowsAnsweredField(r.rows_answered) } : {}),
      ...(typeof r.reason === 'string' && r.reason.trim() ? { reason: r.reason.trim() } : {}),
      ...(layers ? { layers } : {}),
    });
  }

  const coupled_links: ParsedTempLayerStatementReply['coupled_links'] = [];
  for (const rawL of rawCoupledLinks) {
    if (!rawL || typeof rawL !== 'object' || Array.isArray(rawL)) continue;
    const r = rawL as Record<string, unknown>;
    const id = String(r.id || '').trim();
    const status = String(r.status || r.grade || '').trim().toUpperCase();
    if (!id || !status) continue;
    const layers = parseOptionalFourLayers(r.layers);
    coupled_links.push({
      id,
      status,
      ...parseSameAsFields(r),
      ...(typeof r.reason === 'string' && r.reason.trim() ? { reason: r.reason.trim() } : {}),
      ...(layers ? { layers } : {}),
    });
  }

  return { statements, coupled_collisions, coupled_links };
}

function normalizeAnswerGradeStrict(raw: string): AnswerGrade | null {
  const u = raw.trim().toUpperCase();
  if (u === 'MEETS' || u === 'MISSES' || u === 'FAILS' || u === 'UNANSWERED') return u;
  return null;
}

function normalizeCollisionGradeStrict(raw: string): CollisionGrade | null {
  const u = raw.trim().toUpperCase().replace(/\s+/g, '_');
  if (
    u === 'STANDS' ||
    u === 'UNDERDETERMINED' ||
    u === 'DEFENDER_LINK_BROKEN' ||
    u === 'CHALLENGER_LINK_BROKEN'
  ) {
    return u;
  }
  return null;
}

function normalizeLinkStatusStrict(raw: string): LinkStatus | null {
  const u = raw.trim().toUpperCase().replace(/\s+/g, '_');
  if (u === 'STANDS' || u === 'NARROWED_SPARED' || u === 'CONCEDED' || u === 'UNFOOTED_L4') return u;
  if (u === 'WITHDRAWN') return 'CONCEDED';
  if (u === 'UNEXHIBITED') return 'UNFOOTED_L4';
  return null;
}

/**
 * Dedicated judge self-change apply path for Temporary Layer-Justified Judge Statements
 * (`WALL-17152 2(b)` + `WALL-17171`).
 * - NEVER routes through `attemptApplyAccept` (which enforces `GRADE_MISMATCH` against an enforcer target).
 * - Applies answer-check self-changes first, then collision self-changes (including coupled collisions),
 *   then coupled link changes, validating each candidate against `validateJudgeLedger`.
 * - Any self-change failing ledger checks is rejected with its exact reason and `first_grade` stands.
 * - Zero vote override: kept grades are NEVER altered, and missing/incomplete statements are recorded
 *   with exact diagnostic flags (`NO STATEMENT GIVEN`, `MEETS WITH NO ANSWER QUOTED`,
 *   `STATEMENT MISSING TWO LOWER LAYERS`, or each missing layer by name where none may be skipped).
 */
export function applyTempLayerStatementReply(params: {
  seat: string;
  ledger: VerdictLedger;
  targets: TempLayerStatementTarget[];
  targetVerses: string[];
  rawReply: string;
  rounds: Record<string, string | null | undefined>;
  kjvCheckFn?: (verse: string, l1Text: string) => KjvCheckOutcome;
  checklist?: CanonicalChecklist | null;
  valOpts?: ValidateLedgerOptions;
  error?: string | null;
}): {
  ledger: VerdictLedger;
  report: TempLayerStatementSeatReport;
  changedAnyGrade: boolean;
} {
  const cloneLedger = (src: VerdictLedger): VerdictLedger => ({
    ...src,
    links: (src.links || []).map(l => ({ ...l, ...(l.layers ? { layers: { ...l.layers } } : {}) })),
    answer_checks: (src.answer_checks || []).map(a => ({
      ...a,
      ...(a.layers ? { layers: { ...a.layers } } : {}),
    })),
    collisions: (src.collisions || []).map(c => ({
      ...c,
      ...(c.layers ? { layers: { ...c.layers } } : {}),
    })),
    ...(src.statement ? { statement: src.statement.map(s => ({ ...s })) } : {}),
    ...(src.dashboard_acknowledgment ? { dashboard_acknowledgment: [...src.dashboard_acknowledgment] } : {}),
    ...(src.concede_answers ? { concede_answers: src.concede_answers.map(ca => ({ ...ca })) } : {}),
    ...(src.statement_answers ? { statement_answers: src.statement_answers.map(sa => ({ ...sa })) } : {}),
    ...resultStatementFields(src),
  });

  let workingLedger = cloneLedger(params.ledger);
  const parsed = params.error ? null : parseTempLayerStatementReply(params.rawReply);
  if (!parsed) {
    const entries: TempLayerStatementEntry[] = params.targets.map(t => ({
      id: t.id,
      kind: t.kind,
      ...(t.side ? { side: t.side } : {}),
      link_label: t.link_label,
      verse: t.verse,
      first_grade: t.first_grade,
      proposed_grade: t.first_grade,
      final_grade: t.first_grade,
      quoted_answer: '',
      quote_round: null,
      quote_verified: null,
      quote_check_note: null,
      layers: null,
      links: null,
      flags: ['NO STATEMENT GIVEN'],
      grade_changed: false,
      change_rejected_reason: null,
    }));
    return {
      ledger: workingLedger,
      report: {
        seat: params.seat,
        target_verses: [...params.targetVerses],
        entries,
        coupled_changes: [],
        raw_reply: params.rawReply || '',
        no_statement_given: true,
        ...(params.error ? { error: params.error } : {}),
      },
      changedAnyGrade: false,
    };
  }

  const stmtById = new Map<string, ParsedTempLayerStatementItem>();
  for (const s of parsed.statements) {
    const k = s.id.trim().toUpperCase();
    if (!stmtById.has(k)) stmtById.set(k, s);
  }

  const entryById = new Map<string, TempLayerStatementEntry>();
  const changedVerseKeys = new Set<string>();
  const changedLinkIds = new Set<string>();
  const changedTargetIds = new Set<string>();
  let changedAnyGrade = false;

  const recordChangedVerse = (verseText: string): void => {
    for (const r of extractVerseRefs(expandCommaVerseLists(verseText))) changedVerseKeys.add(r);
    const d = normVerseRef(verseText);
    if (d) changedVerseKeys.add(d);
  };

  // Step 1: Process Place 1 (answer_check) targets first so MEETS -> MISSES lands before coupled collisions.
  for (const t of params.targets.filter(x => x.kind === 'answer_check')) {
    const item = stmtById.get(t.id.trim().toUpperCase());
    if (!item) {
      entryById.set(t.id, {
        id: t.id,
        kind: t.kind,
        ...(t.side ? { side: t.side } : {}),
        link_label: t.link_label,
        verse: t.verse,
        first_grade: t.first_grade,
        proposed_grade: t.first_grade,
        final_grade: t.first_grade,
        quoted_answer: '',
        quote_round: null,
        quote_verified: null,
        quote_check_note: null,
        layers: null,
        links: null,
        flags: ['NO STATEMENT GIVEN'],
        grade_changed: false,
        change_rejected_reason: null,
      });
      continue;
    }

    const qCheck = verifyTempStatementQuotedAnswer(item.quoted_answer, params.rounds, t.side);
    const lowerCount = countSubstantiveLowerLayers(item.layers);
    const l4Text = String(item.layers?.l4 || '').trim();
    const l4TooLong = l4Text.length > TEMP_LAYER_STATEMENT_L4_MAX_CHARS;
    const rawProposed = item.grade || t.first_grade;
    const normProposed = normalizeAnswerGradeStrict(rawProposed);
    const wantsChange = Boolean(item.grade) && rawProposed !== t.first_grade;

    const flags: string[] = [];
    let finalGrade = t.first_grade;
    let gradeChanged = false;
    let changeRejectedReason: string | null = null;

    if (qCheck.verified === false) {
      flags.push('QUOTE NOT FOUND VERBATIM IN ROUND');
    }
    if (l4TooLong) {
      flags.push(`L4 EXCEEDS ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS} CHARS`);
    }

    if (wantsChange) {
      if (!normProposed) {
        changeRejectedReason = `INVALID_ENUM: unrecognized answer_check grade "${rawProposed}"`;
      } else if (
        (normProposed === 'MISSES' || normProposed === 'FAILS') &&
        (lowerCount < 2 || layersLeftBlank(item.layers).length > 0 || !l4Text)
      ) {
        changeRejectedReason = `MISSING_TWO_LOWER_LAYERS: changing ${t.id} to ${normProposed} requires >=2 lower layers and non-empty l4`;
      } else if (l4TooLong) {
        changeRejectedReason = `L4_TOO_LONG: l4 is ${l4Text.length} chars (max ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS})`;
      } else if (qCheck.verified === false) {
        changeRejectedReason = `ANSWER_QUOTE_NOT_IN_ROUND: ${qCheck.note || 'quoted_answer not found verbatim'}`;
      } else {
        const baseVal = validateJudgeLedger(
          workingLedger,
          params.rounds,
          params.kjvCheckFn,
          params.checklist,
          params.valOpts,
        );
        const baseKeys = new Set(baseVal.defects.map(d => `${d.item_id.toUpperCase()}|${d.code}`));
        const trial = cloneLedger(workingLedger);
        const ac = trial.answer_checks.find(a => a.id.trim().toUpperCase() === t.id.trim().toUpperCase());
        if (ac) {
          clearStaleGradeWordsOnChange('answer_check', ac as unknown as Record<string, unknown>, ac.grade, normProposed);
          ac.grade = normProposed;
          if (!qCheck.isNone && qCheck.cleanedQuote) ac.quoted_answer = qCheck.cleanedQuote;
          if (item.layers) ac.layers = withMissGround({ ...item.layers }, item, { side: t.side, grade: normProposed });
          if (normProposed === 'MISSES') {
            if (item.rows_answered && item.rows_answered.length > 0) {
              ac.rows_answered = item.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
            } else {
              delete ac.rows_answered;
            }
            if (item.missed_half && item.missed_half.trim()) ac.missed_half = item.missed_half.trim();
            else delete ac.missed_half;
            delete ac.weigh_first_lacks;
          } else {
            delete ac.rows_answered;
            delete ac.missed_half;
            delete ac.weigh_first_lacks;
          }
          const trialVal = validateJudgeLedger(
            trial,
            params.rounds,
            params.kjvCheckFn,
            params.checklist,
            params.valOpts,
          );
          const newDefects = trialVal.defects.filter(
            d => !isWeighFirstFormDefect(d) && !pressStandsAsCast(d, workingLedger, trial) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
          );
          if (newDefects.length === 0) {
            stampUnresolvedWeighFirstLacks(trial, trialVal.defects);
            workingLedger = trial;
            finalGrade = normProposed;
            gradeChanged = true;
            changedAnyGrade = true;
            changedTargetIds.add(t.id.trim().toUpperCase());
            recordChangedVerse(t.verse);
            const pv = (params.checklist?.pressed_verses || []).find(
              p => p.id.trim().toUpperCase() === t.id.trim().toUpperCase(),
            );
            if (pv?.target_link) changedLinkIds.add(pv.target_link.trim().toUpperCase());
          } else {
            changeRejectedReason = newDefects.map(d => `${d.code}: ${d.reason}`).join('; ');
          }
        }
      }
      if (changeRejectedReason) {
        flags.push('SELF-CHANGE REJECTED (FIRST GRADE KEPT)');
      }
    }

    if (finalGrade === 'MEETS' && qCheck.isNone) {
      flags.push('MEETS WITH NO ANSWER QUOTED');
    }
    flags.push(...statementLayerFlags(item.layers, lowerCount, l4Text));

    entryById.set(t.id, {
      id: t.id,
      kind: t.kind,
      ...(t.side ? { side: t.side } : {}),
      link_label: t.link_label,
      verse: t.verse,
      first_grade: t.first_grade,
      proposed_grade: rawProposed,
      final_grade: finalGrade,
      quoted_answer: qCheck.isNone ? 'NONE' : item.quoted_answer,
      quote_round: qCheck.quoteRound,
      quote_verified: qCheck.verified,
      quote_check_note: qCheck.note,
      layers: item.layers,
      links: item.links,
      flags,
      grade_changed: gradeChanged,
      change_rejected_reason: changeRejectedReason,
    });
  }

  // Step 2: Process Place 2 (collision) targets.
  for (const t of params.targets.filter(x => x.kind === 'collision')) {
    const item = stmtById.get(t.id.trim().toUpperCase());
    if (!item) {
      entryById.set(t.id, {
        id: t.id,
        kind: t.kind,
        ...(t.side ? { side: t.side } : {}),
        link_label: t.link_label,
        verse: t.verse,
        first_grade: t.first_grade,
        proposed_grade: t.first_grade,
        final_grade: t.first_grade,
        quoted_answer: '',
        quote_round: null,
        quote_verified: null,
        quote_check_note: null,
        layers: null,
        links: null,
        flags: ['NO STATEMENT GIVEN'],
        grade_changed: false,
        change_rejected_reason: null,
      });
      continue;
    }

    const rawProposed = item.grade || t.first_grade;
    const normProposed = normalizeCollisionGradeStrict(rawProposed);
    const quoteSide: LedgerSide | undefined =
      normProposed === 'DEFENDER_LINK_BROKEN'
        ? 'DEFENDER'
        : normProposed === 'CHALLENGER_LINK_BROKEN'
          ? 'CHALLENGER'
          : t.side;
    const qCheck = verifyTempStatementQuotedAnswer(item.quoted_answer, params.rounds, quoteSide);
    const lowerCount = countSubstantiveLowerLayers(item.layers);
    const l4Text = String(item.layers?.l4 || '').trim();
    const l4TooLong = l4Text.length > TEMP_LAYER_STATEMENT_L4_MAX_CHARS;
    const wantsChange = Boolean(item.grade) && rawProposed !== t.first_grade;

    const flags: string[] = [];
    let finalGrade = t.first_grade;
    let gradeChanged = false;
    let changeRejectedReason: string | null = null;

    if (qCheck.verified === false) {
      flags.push('QUOTE NOT FOUND VERBATIM IN ROUND');
    }
    if (l4TooLong) {
      flags.push(`L4 EXCEEDS ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS} CHARS`);
    }

    if (wantsChange) {
      if (!normProposed) {
        changeRejectedReason = `INVALID_ENUM: unrecognized collision grade "${rawProposed}"`;
      } else if (
        (normProposed === 'DEFENDER_LINK_BROKEN' || normProposed === 'CHALLENGER_LINK_BROKEN') &&
        (lowerCount < 2 || layersLeftBlank(item.layers).length > 0 || !l4Text)
      ) {
        changeRejectedReason = `MISSING_TWO_LOWER_LAYERS: changing ${t.id} to ${normProposed} requires >=2 lower layers and non-empty l4`;
      } else if (l4TooLong) {
        changeRejectedReason = `L4_TOO_LONG: l4 is ${l4Text.length} chars (max ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS})`;
      } else {
        const baseVal = validateJudgeLedger(
          workingLedger,
          params.rounds,
          params.kjvCheckFn,
          params.checklist,
          params.valOpts,
        );
        const baseKeys = new Set(baseVal.defects.map(d => `${d.item_id.toUpperCase()}|${d.code}`));
        const trial = cloneLedger(workingLedger);
        const col = trial.collisions.find(c => c.id.trim().toUpperCase() === t.id.trim().toUpperCase());
        if (col) {
          clearStaleGradeWordsOnChange('collision', col as unknown as Record<string, unknown>, col.grade, normProposed);
          col.grade = normProposed;
          if (item.meanings && item.meanings.length > 0) {
            col.meanings = item.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) }));
          }
          if (item.both_agree && item.both_agree.trim()) col.both_agree = item.both_agree.trim();
          else if (item.meanings && item.meanings.length > 0) delete col.both_agree;
          if (item.rows_answered && item.rows_answered.length > 0) {
            col.rows_answered = item.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
          } else if (normProposed !== 'DEFENDER_LINK_BROKEN' && normProposed !== 'CHALLENGER_LINK_BROKEN') {
            delete col.rows_answered;
          }
          delete col.weigh_first_lacks;
          // The words of a break go with it (Wall 18922 C).
          if (normProposed === 'DEFENDER_LINK_BROKEN' || normProposed === 'CHALLENGER_LINK_BROKEN') {
            if (item.pressed_verse) col.pressed_verse = item.pressed_verse;
            if (!qCheck.isNone && qCheck.cleanedQuote) col.quoted_answer = qCheck.cleanedQuote;
            if (item.why_not_fit) col.why_not_fit = item.why_not_fit;
            else if (l4Text) col.why_not_fit = l4Text;
          } else {
            delete col.pressed_verse;
            delete col.quoted_answer;
            delete col.why_not_fit;
          }
          if (item.reason) col.reason = item.reason;
          if (item.layers) col.layers = withBreakRows({ ...item.layers }, item, normProposed);
          const trialVal = validateJudgeLedger(
            trial,
            params.rounds,
            params.kjvCheckFn,
            params.checklist,
            params.valOpts,
          );
          const newDefects = trialVal.defects.filter(
            d => !isWeighFirstFormDefect(d) && !isOpenCaseReturnDefect(d) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
          );
          if (newDefects.length === 0) {
            stampUnresolvedWeighFirstLacks(trial, trialVal.defects);
            workingLedger = trial;
            finalGrade = normProposed;
            gradeChanged = true;
            changedAnyGrade = true;
            changedTargetIds.add(t.id.trim().toUpperCase());
            recordChangedVerse(col.pressed_verse || col.verse);
            if (col.def_link) changedLinkIds.add(col.def_link.trim().toUpperCase());
            if (col.chal_link) changedLinkIds.add(col.chal_link.trim().toUpperCase());
          } else {
            changeRejectedReason = newDefects.map(d => `${d.code}: ${d.reason}`).join('; ');
          }
        }
      }
      if (changeRejectedReason) {
        flags.push('SELF-CHANGE REJECTED (FIRST GRADE KEPT)');
      }
    }

    flags.push(...statementLayerFlags(item.layers, lowerCount, l4Text));

    entryById.set(t.id, {
      id: t.id,
      kind: t.kind,
      ...(t.side ? { side: t.side } : {}),
      link_label: t.link_label,
      verse: t.verse,
      first_grade: t.first_grade,
      proposed_grade: rawProposed,
      final_grade: finalGrade,
      quoted_answer: qCheck.isNone ? 'NONE' : item.quoted_answer,
      quote_round: qCheck.quoteRound,
      quote_verified: qCheck.verified,
      quote_check_note: qCheck.note,
      layers: item.layers,
      links: item.links,
      flags,
      grade_changed: gradeChanged,
      change_rejected_reason: changeRejectedReason,
    });
  }

  // Step 3: Coupled collision and link changes resting on a changed line (WALL-17171 point 2).
  const coupledResults: TempLayerStatementCoupledResult[] = [];

  for (const cc of parsed.coupled_collisions) {
    const idUp = cc.id.trim().toUpperCase();
    if (changedTargetIds.has(idUp)) continue;
    const existingCol = workingLedger.collisions.find(c => c.id.trim().toUpperCase() === idUp);
    if (!existingCol) continue;
    const firstGrade = existingCol.grade;
    const normGrade = normalizeCollisionGradeStrict(cc.grade);
    const colTouchesChanged =
      changedTargetIds.size > 0 &&
      (textMentionsTargetVerse(existingCol.pressed_verse || existingCol.verse || '', changedVerseKeys) ||
        textMentionsTargetVerse(existingCol.reason || '', changedVerseKeys) ||
        Boolean(existingCol.def_link && changedLinkIds.has(existingCol.def_link.trim().toUpperCase())) ||
        Boolean(existingCol.chal_link && changedLinkIds.has(existingCol.chal_link.trim().toUpperCase())));

    if (!colTouchesChanged) {
      coupledResults.push({
        id: existingCol.id,
        kind: 'collision',
        first_grade: firstGrade,
        proposed_grade: cc.grade,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: 'UNCOUPLED_CHANGE: collision does not rest on a changed statement line',
      });
      continue;
    }
    if (!normGrade) {
      coupledResults.push({
        id: existingCol.id,
        kind: 'collision',
        first_grade: firstGrade,
        proposed_grade: cc.grade,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: `INVALID_ENUM: unrecognized collision grade "${cc.grade}"`,
      });
      continue;
    }
    const ccL4 = String(cc.layers?.l4 || '').trim();
    const ccLower = countSubstantiveLowerLayers(cc.layers);
    const ccFlags = statementLayerFlags(cc.layers, ccLower, ccL4);
    if (
      (normGrade === 'DEFENDER_LINK_BROKEN' || normGrade === 'CHALLENGER_LINK_BROKEN') &&
      (ccLower < 2 || layersLeftBlank(cc.layers).length > 0 || !ccL4)
    ) {
      coupledResults.push({
        id: existingCol.id,
        kind: 'collision',
        first_grade: firstGrade,
        proposed_grade: normGrade,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: `MISSING_TWO_LOWER_LAYERS: changing ${existingCol.id} to ${normGrade} requires >=2 lower layers and non-empty l4`,
      });
      continue;
    }
    if (ccL4.length > TEMP_LAYER_STATEMENT_L4_MAX_CHARS) {
      coupledResults.push({
        id: existingCol.id,
        kind: 'collision',
        first_grade: firstGrade,
        proposed_grade: normGrade,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: `L4_TOO_LONG: l4 is ${ccL4.length} chars (max ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS})`,
      });
      continue;
    }

    const baseVal = validateJudgeLedger(
      workingLedger,
      params.rounds,
      params.kjvCheckFn,
      params.checklist,
      params.valOpts,
    );
    const baseKeys = new Set(baseVal.defects.map(d => `${d.item_id.toUpperCase()}|${d.code}`));
    const trial = cloneLedger(workingLedger);
    const targetCol = trial.collisions.find(c => c.id.trim().toUpperCase() === idUp)!;
    clearStaleGradeWordsOnChange('collision', targetCol as unknown as Record<string, unknown>, targetCol.grade, normGrade);
    targetCol.grade = normGrade;
    if (cc.meanings && cc.meanings.length > 0) {
      targetCol.meanings = cc.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) }));
    }
    if (cc.both_agree && cc.both_agree.trim()) targetCol.both_agree = cc.both_agree.trim();
    else if (cc.meanings && cc.meanings.length > 0) delete targetCol.both_agree;
    if (cc.rows_answered && cc.rows_answered.length > 0) {
      targetCol.rows_answered = cc.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
    } else if (normGrade !== 'DEFENDER_LINK_BROKEN' && normGrade !== 'CHALLENGER_LINK_BROKEN') {
      delete targetCol.rows_answered;
    }
    delete targetCol.weigh_first_lacks;
    if (normGrade === 'DEFENDER_LINK_BROKEN' || normGrade === 'CHALLENGER_LINK_BROKEN') {
      if (cc.pressed_verse) targetCol.pressed_verse = cc.pressed_verse;
      if (cc.quoted_answer) {
        const cleanedCcQuote = stripRoundTagForQuoteMatch(cc.quoted_answer);
        if (cleanedCcQuote) targetCol.quoted_answer = cleanedCcQuote;
      }
      if (cc.why_not_fit) targetCol.why_not_fit = cc.why_not_fit;
      else if (ccL4) targetCol.why_not_fit = ccL4;
    } else {
      delete targetCol.pressed_verse;
      delete targetCol.quoted_answer;
      delete targetCol.why_not_fit;
    }
    if (cc.reason) targetCol.reason = cc.reason;
    if (cc.layers) targetCol.layers = { ...(firstGrade === normGrade ? groundKept<FourLayers>(targetCol.layers, withBreakRows(cc.layers, cc, normGrade), cc)! : withBreakRows(cc.layers, cc, normGrade)!) };

    const trialVal = validateJudgeLedger(
      trial,
      params.rounds,
      params.kjvCheckFn,
      params.checklist,
      params.valOpts,
    );
    const newDefects = trialVal.defects.filter(
      d => !isWeighFirstFormDefect(d) && !isOpenCaseReturnDefect(d) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
    );
    if (newDefects.length === 0) {
      stampUnresolvedWeighFirstLacks(trial, trialVal.defects);
      workingLedger = trial;
      changedAnyGrade = true;
      changedTargetIds.add(idUp);
      if (targetCol.def_link) changedLinkIds.add(targetCol.def_link.trim().toUpperCase());
      if (targetCol.chal_link) changedLinkIds.add(targetCol.chal_link.trim().toUpperCase());
      // Keep any Place 2 target entry consistent when its collision changed via coupled_changes.collisions
      for (const [k, existingEntry] of entryById.entries()) {
        if (k.trim().toUpperCase() !== idUp) continue;
        const ccQuoteSide: LedgerSide | undefined =
          normGrade === 'DEFENDER_LINK_BROKEN'
            ? 'DEFENDER'
            : normGrade === 'CHALLENGER_LINK_BROKEN'
              ? 'CHALLENGER'
              : existingEntry.side;
        const ccQCheck = cc.quoted_answer
          ? verifyTempStatementQuotedAnswer(cc.quoted_answer, params.rounds, ccQuoteSide)
          : null;
        const updatedFlags = existingEntry.flags.filter(
          f =>
            f !== 'NO STATEMENT GIVEN' &&
            !f.startsWith('STATEMENT MISSING '),
        );
        updatedFlags.push(...ccFlags);
        entryById.set(k, {
          ...existingEntry,
          proposed_grade: normGrade,
          final_grade: normGrade,
          grade_changed: normGrade !== existingEntry.first_grade,
          ...(ccQCheck && !ccQCheck.isNone
            ? {
                quoted_answer: cc.quoted_answer!,
                quote_round: ccQCheck.quoteRound,
                quote_verified: ccQCheck.verified,
                quote_check_note: ccQCheck.note,
              }
            : {}),
          ...(cc.layers ? { layers: cc.layers } : {}),
          flags: updatedFlags,
        });
      }
      coupledResults.push({
        id: existingCol.id,
        kind: 'collision',
        first_grade: firstGrade,
        proposed_grade: normGrade,
        final_grade: normGrade,
        applied: true,
        rejected_reason: null,
        ...(ccFlags.length > 0 ? { flags: ccFlags } : {}),
      });
    } else {
      coupledResults.push({
        id: existingCol.id,
        kind: 'collision',
        first_grade: firstGrade,
        proposed_grade: normGrade,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: newDefects.map(d => `${d.code}: ${d.reason}`).join('; '),
      });
    }
  }

  for (const cl of parsed.coupled_links) {
    const idUp = cl.id.trim().toUpperCase();
    const existingLink = workingLedger.links.find(l => l.id.trim().toUpperCase() === idUp);
    if (!existingLink) continue;
    const firstGrade = existingLink.status;
    const normStatus = normalizeLinkStatusStrict(cl.status);
    if (!changedLinkIds.has(idUp)) {
      coupledResults.push({
        id: existingLink.id,
        kind: 'link',
        first_grade: firstGrade,
        proposed_grade: cl.status,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: 'UNCOUPLED_CHANGE: link does not rest on a changed statement line or collision',
      });
      continue;
    }
    if (!normStatus) {
      coupledResults.push({
        id: existingLink.id,
        kind: 'link',
        first_grade: firstGrade,
        proposed_grade: cl.status,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: `INVALID_ENUM: unrecognized link status "${cl.status}"`,
      });
      continue;
    }
    const clL4 = String(cl.layers?.l4 || '').trim();
    const clFlags = statementLayerFlags(cl.layers, countSubstantiveLowerLayers(cl.layers), clL4);
    if ((normStatus === 'UNFOOTED_L4' || normStatus === 'CONCEDED') && (countSubstantiveLowerLayers(cl.layers) < 2 || layersLeftBlank(cl.layers).length > 0 || !clL4)) {
      coupledResults.push({
        id: existingLink.id,
        kind: 'link',
        first_grade: firstGrade,
        proposed_grade: normStatus,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: `MISSING_TWO_LOWER_LAYERS: changing ${existingLink.id} to ${normStatus} requires >=2 lower layers and non-empty l4`,
      });
      continue;
    }
    if (clL4.length > TEMP_LAYER_STATEMENT_L4_MAX_CHARS) {
      coupledResults.push({
        id: existingLink.id,
        kind: 'link',
        first_grade: firstGrade,
        proposed_grade: normStatus,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: `L4_TOO_LONG: l4 is ${clL4.length} chars (max ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS})`,
      });
      continue;
    }

    const baseVal = validateJudgeLedger(
      workingLedger,
      params.rounds,
      params.kjvCheckFn,
      params.checklist,
      params.valOpts,
    );
    const baseKeys = new Set(baseVal.defects.map(d => `${d.item_id.toUpperCase()}|${d.code}`));
    const trial = cloneLedger(workingLedger);
    const targetLink = trial.links.find(l => l.id.trim().toUpperCase() === idUp)!;
    clearStaleGradeWordsOnChange('link', targetLink as unknown as Record<string, unknown>, targetLink.status, normStatus);
    targetLink.status = normStatus;
    if (cl.same_as) targetLink.same_as = cl.same_as;
    if (cl.same_as_ck_quote) targetLink.same_as_ck_quote = cl.same_as_ck_quote;
    if (cl.same_as_link_quote) targetLink.same_as_link_quote = cl.same_as_link_quote;
    if (cl.reason) targetLink.reason = cl.reason;
    if (cl.layers) targetLink.layers = { ...cl.layers };

    const trialVal = validateJudgeLedger(
      trial,
      params.rounds,
      params.kjvCheckFn,
      params.checklist,
      params.valOpts,
    );
    const newDefects = trialVal.defects.filter(
      d => !isOpenCaseReturnDefect(d) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
    );
    if (newDefects.length === 0) {
      workingLedger = trial;
      changedAnyGrade = true;
      coupledResults.push({
        id: existingLink.id,
        kind: 'link',
        first_grade: firstGrade,
        proposed_grade: normStatus,
        final_grade: normStatus,
        applied: true,
        rejected_reason: null,
        ...(clFlags.length > 0 ? { flags: clFlags } : {}),
      });
    } else {
      coupledResults.push({
        id: existingLink.id,
        kind: 'link',
        first_grade: firstGrade,
        proposed_grade: normStatus,
        final_grade: firstGrade,
        applied: false,
        rejected_reason: newDefects.map(d => `${d.code}: ${d.reason}`).join('; '),
      });
    }
  }

  const orderedEntries = params.targets.map(t => entryById.get(t.id)!);
  const allMissing = orderedEntries.length > 0 && orderedEntries.every(e => e.flags.includes('NO STATEMENT GIVEN'));

  return {
    ledger: workingLedger,
    report: {
      seat: params.seat,
      target_verses: [...params.targetVerses],
      entries: orderedEntries,
      coupled_changes: coupledResults,
      raw_reply: params.rawReply || '',
      no_statement_given: allMissing,
    },
    changedAnyGrade,
  };
}

export function formatTempLayerStatementsSection(
  report: TempLayerStatementSeatReport | null | undefined,
): string {
  if (!report || !Array.isArray(report.entries) || report.entries.length === 0) return '';
  const lines: string[] = ['TEMPORARY LAYER STATEMENTS'];
  for (const e of report.entries) {
    const flagStr = e.flags.length > 0 ? ` [${e.flags.join('; ')}]` : '';
    lines.push(
      `- ${e.id} (${e.link_label} ${e.verse}): FIRST GRADE: ${e.first_grade} | FINAL GRADE: ${e.final_grade}${flagStr}`,
    );
    if (!e.flags.includes('NO STATEMENT GIVEN')) {
      if (e.quoted_answer === 'NONE' || !e.quoted_answer) {
        lines.push('  QUOTED ANSWER: NONE');
      } else {
        const verTag =
          e.quote_verified === true
            ? ` (verified in [${e.quote_round || 'round'}])`
            : e.quote_verified === false
              ? ` (NOT VERIFIED: ${e.quote_check_note || 'not found verbatim'})`
              : '';
        lines.push(`  QUOTED ANSWER: "${e.quoted_answer}"${verTag}`);
      }
      if (e.layers) {
        const lyParts: string[] = [];
        if (e.layers.l1) lyParts.push(`[L1] ${e.layers.l1}`);
        if (e.layers.l2) lyParts.push(`[L2] ${e.layers.l2}`);
        if (e.layers.l3) lyParts.push(`[L3] ${e.layers.l3}`);
        if (e.layers.l4) lyParts.push(`[L4] ${e.layers.l4}`);
        if (lyParts.length > 0) lines.push(`  LAYERS: ${lyParts.join(' | ')}`);
      }
      if (e.links) {
        const lkParts: string[] = [];
        if (e.links.l1) lkParts.push(`l1: ${e.links.l1}`);
        if (e.links.l2) lkParts.push(`l2: ${e.links.l2}`);
        if (e.links.l3) lkParts.push(`l3: ${e.links.l3}`);
        if (lkParts.length > 0) lines.push(`  LINKS: ${lkParts.join(' | ')}`);
      }
      if (e.change_rejected_reason) {
        lines.push(`  SELF-CHANGE REJECTED: ${e.change_rejected_reason}`);
      }
    }
  }
  for (const cc of report.coupled_changes || []) {
    const statusText = cc.applied
      ? 'APPLIED'
      : `REJECTED: ${cc.rejected_reason || 'failed ledger checks'}`;
    lines.push(
      `- COUPLED CHANGE (${cc.kind} ${cc.id}): FIRST GRADE: ${cc.first_grade} -> PROPOSED: ${cc.proposed_grade} | FINAL GRADE: ${cc.final_grade} (${statusText})${cc.flags?.length ? ` [${cc.flags.join('; ')}]` : ''}`,
    );
  }
  return lines.join('\n');
}

// ============================================================================
// Judges' Half of the Layers Rule (Place 1 240c) + Single Per-ID Send-Back
// (`668d4806e:fairjudge/w1/next_test/layers_rule_w1_d4.md`, `WALL-17360 #5(b)-(d)`,
// `WALL-17364 #2`, `WALL-17368 #1`). Default OFF (`JUDGES_LAYERS_RULE_ENABLED=false`).
// Strictly vote-preserving: NEVER alters, flips, or overrides a judge's grade/vote.
// ============================================================================

export interface JudgesLayersRuleConfig {
  enabled: boolean;
  consequence_enabled: boolean;
}

export interface JudgesLayersRuleRequestOptions {
  enabled?: boolean;
  consequence_enabled?: boolean;
}

export function judgesLeftOutLayersConsequenceEnabled(
  envOverride?: Record<string, string | undefined>,
): boolean {
  const envRaw = readTempStatementEnv('JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', envOverride);
  return envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
}

// ---------------------------------------------------------------------------------------------
// Unfinished judge sheet (`WALL-18227`, words and rule draft 3, git 413241720): ask once more for
// the items of the shared checklist that have no grade, then do not count the sheet.
// Own switch `UNFINISHED_SHEET_NOT_COUNTED_ENABLED`, default OFF.
// ---------------------------------------------------------------------------------------------

export function unfinishedSheetNotCountedEnabled(
  envOverride?: Record<string, string | undefined>,
): boolean {
  const envRaw = readTempStatementEnv('UNFINISHED_SHEET_NOT_COUNTED_ENABLED', envOverride);
  return envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
}

/**
 * WALL-18229 A1: print the E-PRESS result beside its pressed verse in the judges' ledger.
 * Own switch `PRESS_CHECK_MARKS_ENABLED`, default OFF.
 */
export function pressCheckMarksEnabled(envOverride?: Record<string, string | undefined>): boolean {
  const envRaw = readTempStatementEnv('PRESS_CHECK_MARKS_ENABLED', envOverride);
  return envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
}

/** The ONE shared test for a seat whose sheet is printed and not counted (missing layers or unfinished sheet). */
export function isSeatNotCounted(
  j:
    | { removed?: boolean; not_counted_missing_layers?: boolean; not_counted_unfinished_sheet?: boolean }
    | null
    | undefined,
): boolean {
  return Boolean(
    j && j.removed === true && (j.not_counted_missing_layers === true || j.not_counted_unfinished_sheet === true),
  );
}

export type UnfinishedSheetItemKind = 'link' | 'answer_check' | 'collision';

export interface UnfinishedSheetItem {
  kind: UnfinishedSheetItemKind;
  id: string;
  side: LedgerSide | null;
  verse?: string;
}

const sheetItemId = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/**
 * An item answered twice with two different grades has no grade: its entries become ONE entry whose
 * grade is `UNREADABLE`. Every other entry is returned unchanged.
 */
export function dropConflictingDuplicateGrades(ledger: VerdictLedger): VerdictLedger {
  const collapse = <T extends { id: string }>(
    arr: T[] | undefined,
    read: (x: T) => string,
    blank: (x: T) => T,
  ): T[] | undefined => {
    if (!Array.isArray(arr)) return arr;
    const gradesById = new Map<string, Set<string>>();
    for (const x of arr) {
      const g = read(x);
      if (!g || g === 'UNREADABLE') continue;
      const id = sheetItemId(x.id);
      if (!gradesById.has(id)) gradesById.set(id, new Set());
      gradesById.get(id)!.add(g);
    }
    const inConflict = new Set([...gradesById].filter(([, g]) => g.size > 1).map(([id]) => id));
    if (inConflict.size === 0) return arr;
    const done = new Set<string>();
    const out: T[] = [];
    for (const x of arr) {
      const id = sheetItemId(x.id);
      if (!inConflict.has(id)) {
        out.push(x);
      } else if (!done.has(id)) {
        done.add(id);
        out.push(blank(x));
      }
    }
    return out;
  };
  const links = collapse(ledger.links, x => x.status, x => ({ ...x, status: 'UNREADABLE' as LinkStatus }));
  const answer_checks = collapse(
    ledger.answer_checks,
    x => x.grade,
    x => ({ ...x, grade: 'UNREADABLE' as AnswerGrade }),
  );
  const collisions = collapse(
    ledger.collisions,
    x => x.grade,
    x => ({ ...x, grade: 'UNREADABLE' as CollisionGrade }),
  );
  if (links === ledger.links && answer_checks === ledger.answer_checks && collisions === ledger.collisions) {
    return ledger;
  }
  return { ...ledger, links: links!, answer_checks: answer_checks!, collisions: collisions! };
}

/** Items of the shared checklist with no grade that can be read, in checklist order. */
export function findUngradedChecklistItems(
  ledger: VerdictLedger | null | undefined,
  checklist: CanonicalChecklist | null | undefined,
): UnfinishedSheetItem[] {
  if (!checklist) return [];
  const sheet = ledger ? dropConflictingDuplicateGrades(ledger) : null;
  const graded = (
    arr: Array<{ id: string; status?: string; grade?: string; not_entered_no_layers?: boolean }> | undefined,
  ): Set<string> =>
    new Set(
      (arr || [])
        .filter(x => {
          if (!x) return false;
          const raw = String(x.status ?? x.grade ?? '').trim().toUpperCase().replace(/\s+/g, '_');
          return Boolean(raw) && raw !== 'UNREADABLE' && raw !== 'NOT_ENTERED';
        })
        .map(x => sheetItemId(x.id)),
    );
  const gradedLinks = graded(sheet?.links);
  const gradedAnswers = graded(sheet?.answer_checks);
  const gradedCollisions = graded(sheet?.collisions);
  const out: UnfinishedSheetItem[] = [];
  const addLinks = (list: CanonicalLink[] | undefined, side: LedgerSide) => {
    for (const l of list || []) {
      const id = sheetItemId(l.id);
      if (id && !gradedLinks.has(id)) out.push({ kind: 'link', id, side });
    }
  };
  addLinks(checklist.defender_links, 'DEFENDER');
  addLinks(checklist.challenger_links, 'CHALLENGER');
  for (const pv of checklist.pressed_verses || []) {
    const id = sheetItemId(pv.id);
    if (id && !gradedAnswers.has(id)) out.push({ kind: 'answer_check', id, side: pv.side || null, verse: pv.verse });
  }
  for (const c of checklist.collisions || []) {
    const id = sheetItemId(c.id);
    if (id && !gradedCollisions.has(id)) {
      out.push({ kind: 'collision', id, side: c.target_side || null, verse: c.verse });
    }
  }
  return out;
}

/** `NOT COUNTED: <n> ITEMS WITHOUT A GRADE: <IDs>`, by side. */
export function buildUnfinishedSheetNotCountedLine(items: UnfinishedSheetItem[]): string {
  const ids = (side: LedgerSide | null) => items.filter(i => i.side === side).map(i => i.id);
  const parts: string[] = [];
  const def = ids('DEFENDER');
  const chal = ids('CHALLENGER');
  const other = ids(null);
  if (def.length > 0) parts.push(`DEFENDER: ${def.join(', ')}`);
  if (chal.length > 0) parts.push(`CHALLENGER: ${chal.join(', ')}`);
  if (other.length > 0) parts.push(`OTHER: ${other.join(', ')}`);
  return `NOT COUNTED: ${items.length} ITEMS WITHOUT A GRADE: ${parts.join(' | ')}`;
}

/** End index of the JSON object, array or string that opens at `start`, or -1 when the text is cut inside it. */
function endOfJsonValue(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') {
        inString = false;
        if (depth === 0) return i;
      }
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Reads the three item arrays of a reply; from a reply that is cut off, its whole items only. */
function readSheetReplyArrays(raw: string): {
  arrays: Record<'links' | 'answer_checks' | 'collisions', unknown[]>;
  answers: Record<'concede_answers' | 'statement_answers', unknown[]>;
  changed: Record<string, unknown> | null;
  result_statement?: string;
  note: string | null;
} {
  const arrays: Record<'links' | 'answer_checks' | 'collisions', unknown[]> = {
    links: [],
    answer_checks: [],
    collisions: [],
  };
  const answers: Record<'concede_answers' | 'statement_answers', unknown[]> = {
    concede_answers: [],
    statement_answers: [],
  };
  let changed: Record<string, unknown> | null = null;
  const takeChanged = (v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) changed = v as Record<string, unknown>;
  };
  const isAnswerKey = (k: string): k is 'concede_answers' | 'statement_answers' =>
    k === 'concede_answers' || k === 'statement_answers';
  const isKey = (k: string): k is 'links' | 'answer_checks' | 'collisions' =>
    k === 'links' || k === 'answer_checks' || k === 'collisions';
  const notes: string[] = [];
  let result: string | undefined;
  const noteOf = (key: string, v: unknown) => {
    const text = key === 'result_statement' ? resultStatementOf({ result_statement: v }) : undefined;
    if (text) result = text;
    else if (typeof v === 'string' && v.trim()) notes.push(`${key}: ${v.trim()}`);
  };
  const finish = () => ({ arrays, answers, changed, ...(result ? { result_statement: result } : {}), note: notes.length > 0 ? notes.join(' | ') : null });

  const obj = parseLooseJsonObject(raw);
  if (obj) {
    for (const [k, v] of Object.entries(obj)) {
      if (isKey(k)) arrays[k] = Array.isArray(v) ? v : [];
      else if (isAnswerKey(k) && Array.isArray(v)) answers[k] = v;
      else if (k === 'changed' && v && typeof v === 'object') takeChanged(v);
      else noteOf(k, v);
    }
    return finish();
  }

  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  let i = text.indexOf('{') + 1;
  if (i <= 0) return finish();
  const skip = (re: RegExp) => {
    while (i < text.length && re.test(text[i])) i++;
  };
  while (i < text.length) {
    skip(/[\s,]/);
    if (text[i] !== '"') break;
    const keyEnd = endOfJsonValue(text, i);
    if (keyEnd < 0) break;
    const key = text.slice(i + 1, keyEnd);
    i = keyEnd + 1;
    skip(/[\s:]/);
    if ((isKey(key) || isAnswerKey(key)) && text[i] === '[') {
      const list = isKey(key) ? arrays[key] : answers[key];
      i++;
      while (i < text.length) {
        skip(/[\s,]/);
        if (text[i] !== '{') break;
        const itemEnd = endOfJsonValue(text, i);
        if (itemEnd < 0) return finish();
        try {
          list.push(JSON.parse(text.slice(i, itemEnd + 1)));
        } catch {
          // an item that is not valid JSON is not a whole item
        }
        i = itemEnd + 1;
      }
      if (text[i] !== ']') break;
      i++;
    } else if (text[i] === '"' || text[i] === '{' || text[i] === '[') {
      const valueEnd = endOfJsonValue(text, i);
      if (valueEnd < 0) break;
      if (text[i] === '"') {
        let given = text.slice(i + 1, valueEnd);
        if (key === 'result_statement') {
          try {
            given = String(JSON.parse(text.slice(i, valueEnd + 1)));
          } catch {
            // kept as it stands in the reply
          }
        }
        noteOf(key, given);
      }
      else if (key === 'changed') {
        try {
          takeChanged(JSON.parse(text.slice(i, valueEnd + 1)));
        } catch {
          // not whole
        }
      }
      i = valueEnd + 1;
    } else {
      while (i < text.length && !/[,}\]]/.test(text[i])) i++;
      if (text[i] !== ',') break;
    }
  }
  return finish();
}

/** The answer checks of a reply that was asked for these items: each under the id of the verse it names (`check_verse.ts`). */
function checksAtTheirVerse(given: unknown[], asked: UnfinishedSheetItem[], checklist: CanonicalChecklist): unknown[] {
  const ids = new Set(asked.filter(a => a.kind === 'answer_check').map(a => a.id));
  const own = (checklist.pressed_verses || []).filter(p => checkVerseOnFor(p.side) && ids.has(sheetItemId(p.id)));
  if (own.length === 0) return given;
  const idOf = (x: unknown): string => sheetItemId((x as { id?: unknown } | null)?.id);
  const isAsked = (x: unknown): boolean => Boolean(x) && typeof x === 'object' && own.some(p => sheetItemId(p.id) === idOf(x));
  const placed = (read: (x: unknown) => boolean): unknown[] => answerChecksUnderTheirIds(given.filter(read) as Record<string, unknown>[], own);
  const known = given.filter(isAsked);
  const first = placed(isAsked);
  // A check under an id that the checklist does not have answers nothing. Only where the ids of the reply are proven moved
  // (an asked id names another verse) does such an id say no more than the others, and its verse says where it belongs.
  const moved = first.length !== known.length || first.some((x, i) => idOf(x) !== idOf(known[i]));
  if (!moved) return given;
  const read = (x: unknown): boolean => isAsked(x) || (Boolean(x) && typeof x === 'object' && !checklist.pressed_verses.some(p => sheetItemId(p.id) === idOf(x)));
  return [...given.filter(x => !read(x)), ...placed(read)];
}

export interface UnfinishedSheetReplyResult {
  ledger: VerdictLedger;
  filled: UnfinishedSheetItem[];
  still_missing: UnfinishedSheetItem[];
  reply_note: string | null;
}

/**
 * Takes from the reply ONLY the items that were asked for, each with a grade of its own kind that can
 * be read. No earlier grade is changed and no grade is supplied by code. The checklist, never the
 * reply, says which side and verse an item belongs to; an answer check that names another verse is not
 * taken for it while the setting of its seat is on (`check_verse.ts`).
 */
export function applyUnfinishedSheetReply(params: {
  ledger: VerdictLedger;
  checklist: CanonicalChecklist;
  asked: UnfinishedSheetItem[];
  rawReply: string;
}): UnfinishedSheetReplyResult {
  const { checklist, asked, rawReply } = params;
  const base = dropConflictingDuplicateGrades(params.ledger);
  const { arrays, note, result_statement } = readSheetReplyArrays(rawReply);
  const askedIds = (kind: UnfinishedSheetItemKind) =>
    new Map(asked.filter(a => a.kind === kind).map(a => [a.id, a] as const));
  const askedLinks = askedIds('link');
  const askedAnswers = askedIds('answer_check');
  const askedCollisions = askedIds('collision');
  const pick = (arr: unknown[], ids: Map<string, UnfinishedSheetItem>, sideKey: 'side' | 'target_side') => {
    const out: Record<string, unknown>[] = [];
    for (const x of arr) {
      if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
      const it = x as Record<string, unknown>;
      const hit = ids.get(sheetItemId(it.id));
      if (!hit) continue;
      out.push({
        ...it,
        id: hit.id,
        ...(hit.side ? { [sideKey]: hit.side } : {}),
        ...(hit.verse ? { verse: hit.verse } : {}),
      });
    }
    return out;
  };
  const parsed = parseJudgeLedgerJson(
    JSON.stringify({
      links: pick(arrays.links, askedLinks, 'side'),
      answer_checks: pick(checksAtTheirVerse(arrays.answer_checks, asked, checklist), askedAnswers, 'side'),
      collisions: pick(arrays.collisions, askedCollisions, 'target_side'),
    }),
    checklist,
    { noDefaultGradeOnInvalid: true },
  );
  const taken = parsed ? dropConflictingDuplicateGrades(parsed) : null;
  const put = <T extends { id: string }>(prior: T[], next: T[] | undefined, read: (x: T) => string): T[] => {
    const good = new Map<string, T>();
    for (const x of next || []) if (read(x) !== 'UNREADABLE') good.set(sheetItemId(x.id), x);
    if (good.size === 0) return prior;
    const out: T[] = [];
    for (const x of prior) {
      const id = sheetItemId(x.id);
      const hit = good.get(id);
      if (!hit) out.push(x);
      else if (!out.includes(hit)) out.push(hit);
    }
    for (const x of good.values()) if (!out.includes(x)) out.push(x);
    return out;
  };
  const merged: VerdictLedger = {
    ...base,
    ...(result_statement ? { result_statement } : {}),
    links: put(base.links || [], taken?.links, x => x.status),
    answer_checks: put(base.answer_checks || [], taken?.answer_checks, x => x.grade),
    collisions: put(base.collisions || [], taken?.collisions, x => x.grade),
  };
  const still_missing = findUngradedChecklistItems(merged, checklist);
  const stillKeys = new Set(still_missing.map(m => `${m.kind}|${m.id}`));
  const filled = asked.filter(a => !stillKeys.has(`${a.kind}|${a.id}`));
  const filledIds = new Set(filled.map(f => f.id));
  const parse_defects = (base.parse_defects || []).filter(d => !filledIds.has(sheetItemId(d.item_id)));
  const { parse_defects: _prior, ...rest } = withResultStatementAfter(base, merged, result_statement);
  return {
    ledger: { ...rest, ...(parse_defects.length > 0 ? { parse_defects } : {}) },
    filled,
    still_missing,
    reply_note: note,
  };
}

export type SheetRawEntry = Record<string, unknown>;

export interface SheetReplyItems {
  /** The entry of each asked item with one grade that can be read, as the judge gave it, by item id. */
  entries: Record<string, SheetRawEntry>;
  missing: UnfinishedSheetItem[];
  /** Ids in the reply that were not asked for. They are not taken. */
  not_asked_ids: string[];
  concede_answers: unknown[];
  statement_answers: unknown[];
  changed: Record<string, unknown> | null;
  result_statement?: string;
  note: string | null;
}

const SHEET_ARRAY_OF_KIND = { link: 'links', answer_check: 'answer_checks', collision: 'collisions' } as const;

/** The grade and layers of one entry as the live reading of a sheet reads them, or null when it has no grade. */
export function readSheetEntry(
  item: UnfinishedSheetItem,
  entry: SheetRawEntry,
  checklist: CanonicalChecklist,
): { grade: string; layers?: FourLayers; collision?: LedgerCollisionEntry } | null {
  const sheet = { links: [], answer_checks: [], collisions: [], [SHEET_ARRAY_OF_KIND[item.kind]]: [entry] };
  const parsed = parseJudgeLedgerJson(JSON.stringify(sheet), checklist, { noDefaultGradeOnInvalid: true });
  if (!parsed) return null;
  const link = item.kind === 'link' ? parsed.links[0] : undefined;
  const other = item.kind === 'answer_check' ? parsed.answer_checks[0] : parsed.collisions[0];
  const grade = String(link ? link.status : (other?.grade ?? ''));
  if (!grade || grade === 'UNREADABLE') return null;
  return {
    grade,
    layers: (link ?? other)?.layers,
    ...(item.kind === 'collision' ? { collision: parsed.collisions[0] } : {}),
  };
}

/** An entry under the id, side and verse of the shared checklist, never those of the reply. */
export function underChecklistItem(item: UnfinishedSheetItem, entry: SheetRawEntry): SheetRawEntry {
  return {
    ...entry,
    id: item.id,
    ...(item.side ? { [item.kind === 'collision' ? 'target_side' : 'side']: item.side } : {}),
    ...(item.verse ? { verse: item.verse } : {}),
  };
}

/** Sheet given in parts: takes from a reply only the items asked for, each with one grade that can be read. */
export function readSheetReplyItems(
  rawReply: string,
  asked: UnfinishedSheetItem[],
  checklist: CanonicalChecklist,
): SheetReplyItems {
  const { arrays, answers, changed, result_statement, note } = readSheetReplyArrays(rawReply);
  const isEntry = (x: unknown): x is SheetRawEntry => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  const at = { ...arrays, answer_checks: checksAtTheirVerse(arrays.answer_checks, asked, checklist) };
  const entries: Record<string, SheetRawEntry> = {};
  const missing: UnfinishedSheetItem[] = [];
  for (const item of asked) {
    const given = at[SHEET_ARRAY_OF_KIND[item.kind]]
      .filter(isEntry)
      .filter(x => sheetItemId(x.id) === item.id)
      .map(x => underChecklistItem(item, x))
      .map(x => ({ entry: x, grade: readSheetEntry(item, x, checklist)?.grade ?? '' }))
      .filter(x => x.grade);
    if (new Set(given.map(x => x.grade)).size === 1) entries[item.id] = given[given.length - 1].entry;
    else missing.push(item);
  }
  const askedIds = new Set(asked.map(a => a.id));
  const not_asked_ids = [
    ...new Set(
      [...arrays.links, ...arrays.answer_checks, ...arrays.collisions]
        .filter(isEntry)
        .map(x => sheetItemId(x.id))
        .filter(id => id && !askedIds.has(id)),
    ),
  ];
  return { entries, missing, not_asked_ids, ...answers, changed, ...(result_statement ? { result_statement } : {}), note };
}

export function resolveJudgesLayersRuleConfig(
  override?: JudgesLayersRuleRequestOptions | null,
  envOverride?: Record<string, string | undefined>,
): JudgesLayersRuleConfig {
  const envRaw = readTempStatementEnv('JUDGES_LAYERS_RULE_ENABLED', envOverride);
  const envEnabled = envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
  const enabled = typeof override?.enabled === 'boolean' ? override.enabled : envEnabled;
  const consequenceEnabled =
    typeof override?.consequence_enabled === 'boolean'
      ? override.consequence_enabled
      : judgesLeftOutLayersConsequenceEnabled(envOverride);
  return { enabled, consequence_enabled: consequenceEnabled };
}

export type JudgeLayersDefectCode =
  | 'MISSING_LAYERS'
  | 'FIELD_GIVEN_TWICE'
  | 'NO_VERSE_DISALLOWED'
  | 'MISSING_TWO_LOWER_LAYERS'
  | 'LAYER_LEFT_BLANK'
  | 'MISSING_L4'
  | 'L4_TOO_LONG'
  | 'MISSING_LINKS'
  | 'KJV_MISMATCH'
  | 'KJV_EXCERPT_PARTIAL'
  | 'VERSE_NOT_IN_ROUNDS'
  | 'MISSING_STATEMENT'
  | 'QUOTE_NOT_FOUND';

export type JudgeLayersDecisionKind = 'link' | 'answer_check' | 'collision' | 'concede_answer' | 'statement_answer' | 'report_answer';

export interface JudgeLayersMissingItem {
  id: string;
  kind: JudgeLayersDecisionKind;
  side?: LedgerSide;
  verse?: string;
  grade: string;
  codes: JudgeLayersDefectCode[];
  reason: string;
}

export interface JudgeLayersSendBackViolation {
  id: string;
  kind: JudgeLayersDecisionKind;
  side?: LedgerSide;
  grade: string;
  codes: JudgeLayersDefectCode[];
  reason: string;
}

export interface JudgeLayersSendBackReport {
  seat: string;
  sent: boolean;
  target_ids: string[];
  filled_ids: string[];
  still_missing_ids: string[];
  violations: JudgeLayersSendBackViolation[];
  raw_reply: string;
  error?: string | null;
}

export function expandVerseRangesInText(text: string): string {
  const expandedLists = expandCommaVerseLists(text);
  return expandedLists.replace(
    /\b((?:[1-3]\s+)?[A-Za-z][A-Za-z.]*(?:\s+of\s+[A-Za-z]+)?)\s+(\d+):(\d+)\s*(?:-|\u2013|\u2014)\s*(\d+)\b/gi,
    (match, book: string, chap: string, v1s: string, v2s: string) => {
      const v1 = Number(v1s);
      const v2 = Number(v2s);
      if (!Number.isInteger(v1) || !Number.isInteger(v2) || v2 < v1 || v2 - v1 > 60) {
        return match;
      }
      const parts: string[] = [];
      for (let v = v1; v <= v2; v++) parts.push(`${book} ${chap}:${v}`);
      return parts.join('; ');
    },
  );
}

function buildRoundVerseKeySet(rounds?: Record<string, string | null | undefined> | null): Set<string> | null {
  if (!rounds) return null;
  const combined = Object.values(rounds)
    .map(v => String(v || '').trim())
    .filter(Boolean)
    .join('\n');
  if (!combined) return null;
  const keys = new Set<string>();
  for (const r of extractAllCanonicalKjvRefs(expandVerseRangesInText(combined))) {
    if (r.key) keys.add(r.key);
  }
  return keys;
}

function buildChecklistVerseKeySet(checklist?: CanonicalChecklist | null): Set<string> | null {
  if (!checklist) return null;
  const keys = new Set<string>();
  const addText = (txt?: string | null) => {
    if (!txt) return;
    for (const r of extractAllCanonicalKjvRefs(expandVerseRangesInText(txt))) {
      if (r.key) keys.add(r.key);
    }
  };
  for (const pv of checklist.pressed_verses || []) addText(pv.verse);
  for (const col of checklist.collisions || []) {
    addText(col.verse);
    for (const v of col.verses || []) addText(v);
  }
  return keys.size > 0 ? keys : null;
}

/**
 * Checks whether `layers.links` is present and substantive (`WALL-17700 B`, `WALL-17702 A.2`,
 * `WALL-17748 F1/F2`, `WALL-17749 #5`, `WALL-17753 #1b`).
 * - Always rejects placeholder link values (`NOT LAID`, `NONE`, `N/A`, `NULL`, `OMITTED`) and
 *   always returns `false` when zero substantive lower layers are shown.
 * - Uses shared `coerceLinksToObject` (plain object, labelled string opening at head of
 *   string/list item/sentence or anywhere with `:`, or labelled list) and requires a substantive
 *   sentence (`>= 2` alnum chars, non-placeholder) for EVERY shown lower layer (`l1`/`l2`/`l3`).
 * - When `strict` is false (switch OFF), unlabelled non-placeholder string links remain accepted
 *   for backward compatibility; when `strict` is true, unlabelled prose / `"NONE"` is refused.
 */
export function hasValidLayerLinks(layers?: FourLayers | null, strict?: boolean): boolean {
  if (!layers || layers.links === undefined || layers.links === null) return false;
  const useStrict = strict !== undefined ? strict : judgesLeftOutLayersConsequenceEnabled();
  if (!useStrict && typeof layers.links === 'string') {
    return isSubstantiveLayerValue(layers.links, false);
  }
  const shownKeys: Array<'l1' | 'l2' | 'l3'> = [];
  if (isSubstantiveLayerValue(layers.l1, true)) shownKeys.push('l1');
  if (isSubstantiveLayerValue(layers.l2, true)) shownKeys.push('l2');
  if (isSubstantiveLayerValue(layers.l3, true)) shownKeys.push('l3');
  if (shownKeys.length === 0) return false;

  const coerced = coerceLinksToObject(layers.links);
  if (coerced) {
    return linksAreEnough(shownKeys, coerced);
  }
  return false;
}

export interface FindJudgeDecisionsMissingLayersOptions {
  rounds?: Record<string, string | null | undefined> | null;
  checklist?: CanonicalChecklist | null;
  kjvCheckFn?: (ref: string, quote: string, wholeVerse?: boolean) => KjvCheckOutcome;
  engineFaults?: string[];
  targetIds?: ReadonlySet<string> | null;
  consequenceEnabled?: boolean;
  includeConcedeAnswers?: boolean;
}

/**
 * Extracts the quoted KJV text directly adjacent to a matched source citation span (e.g.
 * `Romans 1:3-4 "<Rom 1:3> <Rom 1:4>"`, `Matt 1:20 "<Matt 1:20>"; Rom 1:3 "<Rom 1:3>"`, or
 * `"<Matt 1:20>" (Matt 1:20)`), bounded strictly by neighboring citation spans so abbreviated
 * book names and verse ranges never fall through to false `KJV_MISMATCH`.
 */
function extractAdjacentQuoteForSpan(
  src: string,
  span: CanonicalKjvRefSpan,
  allSpans: CanonicalKjvRefSpan[],
  idx: number,
): string | null {
  if (!src) return null;
  const nextStart = idx + 1 < allSpans.length ? allSpans[idx + 1].start : src.length;
  const prevEnd = idx > 0 ? allSpans[idx - 1].end : 0;

  // 1) Quote immediately following the citation span (bounded by next span and newline).
  let tail = src.slice(span.end, Math.min(nextStart, span.end + 2400));
  const nlIdx = tail.indexOf('\n');
  if (nlIdx >= 0) tail = tail.slice(0, nlIdx);
  const prefixLimit = Math.min(40, tail.length);
  let prefixStop = prefixLimit;
  const semiBefore = tail.slice(0, prefixLimit).indexOf(';');
  if (semiBefore >= 0) prefixStop = Math.min(prefixStop, semiBefore);
  let qOpen = -1;
  for (let i = 0; i < prefixStop; i++) {
    if (tail[i] === '"' || tail[i] === '\u201C') {
      qOpen = i;
      break;
    }
  }
  if (qOpen >= 0) {
    const closeCh = tail[qOpen] === '\u201C' ? '\u201D' : '"';
    let qClose = -1;
    for (let i = qOpen + 1; i < tail.length; i++) {
      if (tail[i] === closeCh || (closeCh === '\u201D' && tail[i] === '"')) {
        qClose = i;
        break;
      }
    }
    if (qClose > qOpen + 4) {
      const firstQ = tail.slice(qOpen + 1, qClose);
      // For multi-verse ranges like `Romans 1:3-4 "<v3>" "<v4>"`, also gather any immediately
      // following quoted verses inside the same span segment (before the next ref or `;`).
      if (span.refs.length > 1) {
        const chunks: string[] = [firstQ];
        let cursor = qClose + 1;
        while (cursor < tail.length) {
          const rest = tail.slice(cursor);
          const nextQM = rest.match(/^[\s,:;.\u2014\u2013-]{0,20}["\u201C]([^"\u201D\n]{4,})["\u201D]/);
          if (!nextQM) break;
          chunks.push(nextQM[1]);
          cursor += nextQM[0].length;
        }
        return chunks.join(' ');
      }
      return firstQ;
    }
  }

  // 2) Parenthetical ref immediately after quote: `"exact KJV" (Matt 1:20)`
  const beforeStart = Math.max(prevEnd, span.start - 2400);
  let before = src.slice(beforeStart, span.start);
  const lastNl = before.lastIndexOf('\n');
  if (lastNl >= 0) before = before.slice(lastNl + 1);
  const beforeQ = before.match(/["\u201C]([^"\u201D\n]{4,})["\u201D]\s*[\(\[]?\s*$/);
  if (beforeQ && beforeQ[1]) return beforeQ[1];
  return null;
}

/** The `l4` and the links of a single word: they give nothing (Wall 18705 C, 18706 D). Empty while the switch is not on. */
function oneWordParts(layers: FourLayers): string[] {
  const on = readTempStatementEnv('JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED');
  if (on == null || !/^(?:1|true|yes|on)$/i.test(on.trim())) return [];
  const oneWord = (v: unknown): boolean => /^\S+$/.test(String(v ?? '').trim());
  const links = layers.links && typeof layers.links === 'object' ? Object.entries(layers.links) : [];
  return [...(oneWord(layers.l4) ? ['l4'] : []), ...links.filter(([, v]) => oneWord(v)).map(([k]) => `links.${k}`)];
}

function withoutParts(layers: FourLayers, parts: string[]): FourLayers {
  if (parts.length === 0) return layers;
  const links = layers.links && typeof layers.links === 'object'
    ? Object.fromEntries(Object.entries(layers.links).filter(([k]) => !parts.includes(`links.${k}`)))
    : layers.links;
  return { ...layers, links, ...(parts.includes('l4') ? { l4: undefined } : {}) };
}

/** The faults of one decision of a judge's sheet: those of its layers, and a statement that is not given. */
function inspectDecision(
  id: string,
  kind: JudgeLayersDecisionKind,
  given: FourLayers | undefined,
  opts: Parameters<typeof inspectSingleDecisionLayers>[3],
  reason?: string,
): { codes: JudgeLayersDefectCode[]; reason: string } {
  const res =
    kind === 'statement_answer' ? { codes: [], reason: '' } : inspectSingleDecisionLayers(id, kind, given, opts);
  const missing =
    decisionStatementsEnabled() && !statementText(given?.statement) && !((kind === 'link' || kind === 'collision') && statementText(reason));
  if (!missing) return res;
  return {
    codes: [...res.codes, 'MISSING_STATEMENT'],
    reason: [res.reason, 'missing `statement`'].filter(Boolean).join('; '),
  };
}

/** A check graded MEETS: its sentence, and the words that the sentence quotes. */
function inspectMeetsCheck(ac: LedgerAnswerCheck, rounds: Record<string, string | null | undefined> | null | undefined): ReturnType<typeof inspectDecision> {
  const said = statementText(ac.layers?.statement);
  if (!said) return { codes: ['MISSING_STATEMENT'], reason: 'missing `statement`' };
  return quoteStandsInRounds(said, ac.side, rounds)
    ? { codes: [], reason: '' }
    : { codes: ['QUOTE_NOT_FOUND'], reason: `\`statement\` quotes no words that stand in the rounds of the ${ac.side}` };
}

function inspectSingleDecisionLayers(
  id: string,
  kind: JudgeLayersDecisionKind,
  given: FourLayers | undefined,
  opts: {
    roundVerseKeys: Set<string> | null;
    checklistVerseKeys: Set<string> | null;
    kjvCheckFn?: (ref: string, quote: string, wholeVerse?: boolean) => KjvCheckOutcome;
    engineFaults?: string[];
    consequenceEnabled: boolean;
  },
): { codes: JudgeLayersDefectCode[]; reason: string } {
  const oneWord = given && typeof given === 'object' ? oneWordParts(given) : [];
  const layers = oneWord.length > 0 ? withoutParts(given!, oneWord) : given;
  if (!layers || typeof layers !== 'object' || Object.keys(layers).every(k => k === 'statement')) {
    return { codes: ['MISSING_LAYERS'], reason: 'missing `layers` (l1, l2, l3, links, l4)' };
  }
  const codes: JudgeLayersDefectCode[] = [];
  const reasons: string[] = [];
  if (layers.given_twice?.length) {
    return { codes: ['FIELD_GIVEN_TWICE'], reason: layers.given_twice.map(f => givenTwiceLine(id, f)).join(' ') };
  }
  const l1Raw = String(layers.l1 || '').trim();
  const l3Raw = String(layers.l3 || '').trim();
  const l4Raw = String(layers.l4 || '').trim();

  if (/^NO\s+VERSE\b/i.test(l1Raw)) {
    codes.push('NO_VERSE_DISALLOWED');
    reasons.push('`l1` uses NO VERSE (not open to a judge grade)');
  }

  const lowerCount = countSubstantiveLowerLayers(layers);
  if (lowerCount < 2) {
    codes.push('MISSING_TWO_LOWER_LAYERS');
    reasons.push(`fewer than 2 substantive lower layers (found ${lowerCount})`);
  }
  const blank = layersNotGivenText(layers);
  if (blank) {
    codes.push('LAYER_LEFT_BLANK');
    reasons.push(`left blank: ${blank}`);
  }

  // WALL-17700 B Bug 2: reject placeholder l4 ("NOT LAID", "NONE", "N/A", "OMITTED", etc.)
  if (!isSubstantiveLayerValue(l4Raw, false)) {
    codes.push('MISSING_L4');
    reasons.push('missing substantive `l4` decision');
  } else if (l4Raw.length > JUDGE_L4_MAX_CHARS) {
    codes.push('L4_TOO_LONG');
    reasons.push(`\`l4\` is ${l4Raw.length} chars (max ${JUDGE_L4_MAX_CHARS})`);
  }

  if (!hasValidLayerLinks(layers, opts.consequenceEnabled)) {
    codes.push('MISSING_LINKS');
    reasons.push('missing `layers.links` sentence(s) for shown lower layers');
  }

  const isVerseAllowedInRecord = (key: string): boolean => {
    if (opts.roundVerseKeys && opts.roundVerseKeys.has(key)) return true;
    if (opts.checklistVerseKeys && opts.checklistVerseKeys.has(key)) return true;
    return false;
  };
  const hasRecordVerseSet = Boolean(
    (opts.roundVerseKeys && opts.roundVerseKeys.size > 0) ||
      (opts.checklistVerseKeys && opts.checklistVerseKeys.size > 0),
  );

  if (l1Raw && !/^NO\s+VERSE\b/i.test(l1Raw)) {
    const l1Refs = extractAllCanonicalKjvRefs(expandVerseRangesInText(l1Raw));
    if (l1Refs.length === 0) {
      codes.push('NO_VERSE_DISALLOWED');
      reasons.push('`l1` names no KJV verse');
    }
    // WALL-17700 B Bug 2 + WALL-17653 #2(b): check ALL verse refs in l1 (not .some()) against laid rounds or served checklist!
    if (hasRecordVerseSet && l1Refs.length > 0) {
      const unlaidL1 = l1Refs.filter(r => !isVerseAllowedInRecord(r.key));
      if (unlaidL1.length > 0) {
        codes.push('VERSE_NOT_IN_ROUNDS');
        reasons.push(
          `\`l1\` verse(s) (${unlaidL1.map(r => `${r.book} ${r.chapter}:${r.verse}`).join(', ')}) not laid in the debate rounds or checklist`,
        );
      }
    }
    // WALL-17700 B Bug 2: check ALL verse refs/spans in l1 against KJV (supporting verse ranges like
    // `Romans 1:3-4 "<v3> <v4>"` and abbreviated multi-ref books like `Matt 1:20 "..."; Rom 1:3 "..."`).
    if (opts.kjvCheckFn && l1Refs.length > 0) {
      const refSpans = extractCanonicalKjvRefSpans(l1Raw);
      const hasQuotes = /["\u201C][^"\u201D]{4,}["\u201D]/.test(l1Raw);
      let anyMismatch = false;
      let anyPartialExcerpt = false;
      const checkRefQuote = (refExpr: string, quote: string | null): void => {
        if (!quote) {
          anyMismatch = true;
          reasons.push(`\`l1\` must quote the verse as the KJV gives it: ${refExpr}`);
          return;
        }
        const chkWhole = opts.kjvCheckFn!(refExpr, `"${quote}"`, true);
        if (chkWhole === 'ENGINE_FAULT') {
          opts.engineFaults?.push(
            `[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- LAYERS_SENDBACK ${kind} ${id} (${refExpr}) skipped KJV penalty due to engine/DB fault]`,
          );
        } else if (chkWhole === false || chkWhole === 'MISMATCH') {
          // WALL-17653 #2(b): distinguish an exact partial excerpt (which passes wholeVerse=false
          // and is completed by code when consequenceEnabled) from an altered/fabricated quote.
          const chkExcerpt = opts.kjvCheckFn!(refExpr, `"${quote}"`, false);
          if (chkExcerpt === 'OK' || chkExcerpt === true) {
            if (opts.consequenceEnabled) {
              anyPartialExcerpt = true;
            } else {
              anyMismatch = true;
              reasons.push(`\`l1\` must be the whole verse as the KJV gives it: ${refExpr}`);
            }
          } else {
            anyMismatch = true;
            reasons.push(`\`l1\` quote does not match exact 1611 KJV for ${refExpr}`);
          }
        }
      };

      if (refSpans.length > 0) {
        for (let si = 0; si < refSpans.length; si++) {
          const sp = refSpans[si];
          let quote = hasQuotes ? extractAdjacentQuoteForSpan(l1Raw, sp, refSpans, si) : null;
          if (!quote && hasQuotes && refSpans.length === 1) {
            quote = l1Raw.match(/["\u201C]([^"\u201D\n]{4,})["\u201D]/)?.[1] || null;
          }
          checkRefQuote(sp.canonicalExpr, quote);
        }
      } else {
        const allRefStrings = l1Refs.map(r => `${r.book} ${r.chapter}:${r.verse}`);
        for (const refStr of allRefStrings) {
          let quote = hasQuotes ? extractAdjacentQuoteForRef(l1Raw, refStr, allRefStrings) : null;
          if (!quote && hasQuotes && allRefStrings.length === 1) {
            quote = l1Raw.match(/["\u201C]([^"\u201D\n]{4,})["\u201D]/)?.[1] || null;
          }
          checkRefQuote(refStr, quote);
        }
      }
      if (anyMismatch) codes.push('KJV_MISMATCH');
      else if (anyPartialExcerpt) {
        codes.push('KJV_EXCERPT_PARTIAL');
        reasons.push('`l1` gave an exact partial excerpt (not whole verse)');
      }
    }
  }

  // WALL-17700 B Bug 2 + WALL-17653 #2(b): check ALL verse refs in substantive l3 against laid rounds/checklist!
  if (hasRecordVerseSet && isSubstantiveLayerValue(l3Raw, true)) {
    const l3Refs = extractAllCanonicalKjvRefs(expandVerseRangesInText(l3Raw));
    if (l3Refs.length > 0) {
      const unlaidL3 = l3Refs.filter(r => !isVerseAllowedInRecord(r.key));
      if (unlaidL3.length > 0) {
        if (!codes.includes('VERSE_NOT_IN_ROUNDS')) codes.push('VERSE_NOT_IN_ROUNDS');
        reasons.push(
          `\`l3\` verse(s) (${unlaidL3.map(r => `${r.book} ${r.chapter}:${r.verse}`).join(', ')}) not laid in the debate rounds or checklist`,
        );
      }
    }
  }

  // W4's words, Wall 18707 A.
  if (codes.length > 0) reasons.push(...oneWord.map(part => `Your answer on ${id} gives no content in ${part}. Give that layer.`));
  return { codes, reason: reasons.join('; ') };
}

/** The faults in the layers of an answer to the bad testimony report, by the same check as a grade. */
export function reportAnswerLayersInspector(
  rounds?: Record<string, string | null | undefined> | null,
  kjvCheckFn?: (ref: string, quote: string, wholeVerse?: boolean) => KjvCheckOutcome,
  engineFaults?: string[],
): (num: number, layers: FourLayers | undefined) => Array<{ code: JudgeLayersDefectCode; reason: string }> {
  const ctx = { roundVerseKeys: buildRoundVerseKeySet(rounds), checklistVerseKeys: null, kjvCheckFn, engineFaults, consequenceEnabled: true };
  return (num, layers) => {
    const { codes, reason } = inspectSingleDecisionLayers(`line ${num}`, 'report_answer', layers, ctx);
    return codes
      .filter(c => BLOCKING_JUDGE_LAYER_DEFECT_CODES.has(c) || c === 'L4_TOO_LONG')
      .map((code, i) => ({ code, reason: i === 0 ? reason : code }));
  };
}

/** The links of a decision in one line, for the transcript. */
export function layerLinksText(links: FourLayers['links']): string {
  if (!links) return '';
  if (typeof links === 'string') return links;
  return Object.entries(links)
    .filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => `${k.toUpperCase()}: ${v}`)
    .join(' ');
}

/**
 * Inspects EVERY judge decision across `links[]`, `answer_checks[]`, `collisions[]`, and (when
 * `includeConcedeAnswers` / `consequenceEnabled` is true) `concede_answers[]` (named `"CONCEDE <id>"`
 * per `WALL-17676 B.2/B.3`). NO exemption for `UNANSWERED` (`WALL-17697 #4`, `WALL-17700 A.2`).
 */
export function findJudgeDecisionsMissingLayers(
  ledger: VerdictLedger | null | undefined,
  opts?: FindJudgeDecisionsMissingLayersOptions,
): JudgeLayersMissingItem[] {
  if (!ledger) return [];
  const consequenceEnabled =
    opts?.consequenceEnabled !== undefined ? opts.consequenceEnabled : judgesLeftOutLayersConsequenceEnabled();
  const includeConcedeAnswers =
    opts?.includeConcedeAnswers !== undefined ? opts.includeConcedeAnswers : consequenceEnabled;
  const roundVerseKeys = buildRoundVerseKeySet(opts?.rounds);
  const checklistVerseKeys = buildChecklistVerseKeySet(opts?.checklist);
  const targetFilter = opts?.targetIds ?? null;
  const checkCtx = {
    roundVerseKeys,
    checklistVerseKeys,
    kjvCheckFn: opts?.kjvCheckFn,
    engineFaults: opts?.engineFaults,
    consequenceEnabled,
  };
  const missing: JudgeLayersMissingItem[] = [];

  // WALL-17748 S3: `L4_TOO_LONG` alone IS sent back once, while `applyJudgesLeftOutLayersConsequence`
  // filters strictly to `BLOCKING_JUDGE_LAYER_DEFECT_CODES` so `L4_TOO_LONG` alone is NEVER `NOT ENTERED`.
  // `KJV_EXCERPT_PARTIAL` alone stays auto-completed by code without a send-back.
  const hasActionableCodes = (codes: JudgeLayersMissingItem['codes']): boolean =>
    consequenceEnabled
      ? codes.some(c => BLOCKING_JUDGE_LAYER_DEFECT_CODES.has(c) || c === 'L4_TOO_LONG' || c === 'QUOTE_NOT_FOUND')
      : codes.length > 0;

  for (const l of ledger.links || []) {
    const idUp = String(l.id || '').trim().toUpperCase();
    if (!idUp || (targetFilter && !targetFilter.has(idUp))) continue;
    const res = inspectDecision(l.id, 'link', l.layers, checkCtx, reasonAsStatement(l.status, l.reason));
    if (hasActionableCodes(res.codes)) {
      missing.push({
        id: l.id,
        kind: 'link',
        side: l.side,
        grade: l.status,
        codes: res.codes,
        reason: res.reason,
      });
    }
  }

  for (const ac of ledger.answer_checks || []) {
    const idUp = String(ac.id || '').trim().toUpperCase();
    if (!idUp || (targetFilter && !targetFilter.has(idUp))) continue;
    const res = needsNoLayers('answer_check', ac.grade)
      ? inspectMeetsCheck(ac, opts?.rounds)
      : inspectDecision(ac.id, 'answer_check', ac.layers, checkCtx);
    if (hasActionableCodes(res.codes)) {
      missing.push({
        id: ac.id,
        kind: 'answer_check',
        side: ac.side,
        verse: ac.verse,
        grade: ac.grade,
        codes: res.codes,
        reason: res.reason,
      });
    }
  }

  for (const col of ledger.collisions || []) {
    const idUp = String(col.id || '').trim().toUpperCase();
    if (!idUp || (targetFilter && !targetFilter.has(idUp))) continue;
    // Its `reason` is its statement, as for a link; on a break `why_not_fit` says the same (Wall 19692 E).
    const res = inspectDecision(col.id, 'collision', col.layers, checkCtx, statementText(col.reason) ?? whyOfBreak(col.grade, col.why_not_fit));
    if (hasActionableCodes(res.codes)) {
      missing.push({
        id: col.id,
        kind: 'collision',
        side: col.target_side,
        verse: col.pressed_verse || col.verse,
        grade: col.grade,
        codes: res.codes,
        reason: res.reason,
      });
    }
  }

  if (decisionStatementsEnabled()) {
    // The layers of these answers are asked for with the sheet itself; here only a statement that is not given.
    for (const sa of ledger.statement_answers || []) {
      const id = statementAnswerId(sa);
      if (targetFilter && !targetFilter.has(id)) continue;
      const res = inspectDecision(id, 'statement_answer', sa.layers, checkCtx);
      if (res.codes.length > 0) missing.push({ id, kind: 'statement_answer', side: sa.side, grade: sa.grade, ...res });
    }
  }

  if (includeConcedeAnswers) {
    for (const ca of ledger.concede_answers || []) {
      const rawId = String(ca.id || '').trim().toUpperCase();
      if (!rawId) continue;
      const sendBackId = `CONCEDE ${rawId}`;
      if (targetFilter && !targetFilter.has(sendBackId)) continue;
      const side: LedgerSide = /^C/i.test(rawId) ? 'CHALLENGER' : 'DEFENDER';
      const res = inspectDecision(sendBackId, 'concede_answer', ca.layers, checkCtx);
      if (hasActionableCodes(res.codes)) {
        missing.push({
          id: sendBackId,
          kind: 'concede_answer',
          side,
          grade: ca.answer,
          codes: res.codes,
          reason: res.reason,
        });
      }
    }
  }

  return missing;
}

const statementAnswerId = (sa: { side: string; point: string }): string => `${sa.side}_${sa.point}`.trim().toUpperCase();

/**
 * Parses a judge's per-ID layers send-back reply, extracting ONLY `layers` keyed by uppercased ID.
 * Accepts either `{"items":[{"id":"V1","layers":{...}},{"id":"CONCEDE D2","layers":{...}}]}` or
 * full-ledger arrays (`links`, `answer_checks`, `collisions`, `concede_answers`).
 * Strictly ignores any `status`/`grade`/`answer` fields so a judge's vote is NEVER altered. `sheet`: by its grade the ground of a "MISSES", and the rows of a break, are read.
 */
export function parseJudgeLayersSendBackReply(raw: string | null | undefined, sheet?: Pick<VerdictLedger, 'answer_checks' | 'collisions'> | null): Map<string, FourLayers> {
  const out = new Map<string, FourLayers>();
  if (!raw || typeof raw !== 'string') return out;
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return out;

  let obj: Record<string, unknown>;
  try {
    const parsed = parseGivenOnce(cleaned.slice(firstBrace, lastBrace + 1), false);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
    obj = parsed as Record<string, unknown>;
  } catch {
    return out;
  }

  const collectArray = (arr: unknown, prefixConcede = false) => {
    if (!Array.isArray(arr)) return;
    for (const rawItem of arr) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
      const it = rawItem as Record<string, unknown>;
      // The list that was sent names an item by its kind too, "COLLISION P1"; its ID is P1 (Walls 19714 A, 19729 A).
      let idUp = String(it.id || '').trim().toUpperCase().replace(/\s+/g, ' ').replace(/^(?:COLLISION (?=P\d+$)|LINK (?=(?:[DC]\d+|[DC]K)$)|ANSWER CHECK (?=V\d+$))/, '');
      if (it.side && it.point) idUp = statementAnswerId({ side: String(it.side), point: String(it.point) });
      if (!idUp) continue;
      if (prefixConcede && !idUp.startsWith('CONCEDE ')) {
        idUp = `CONCEDE ${idUp}`;
      }
      const lyObj =
        it.layers && typeof it.layers === 'object' && !Array.isArray(it.layers)
          ? (it.layers as Record<string, unknown>)
          : it;
      const parsedLayers = parseLayersRecord({
        ...lyObj,
        ...(lyObj.links === undefined && it.links !== undefined && !Array.isArray(it.links)
          ? { links: it.links }
          : {}),
      });
      // A link or a collision may give its sentence as `reason`, as on the sheet.
      const withWords = withStatementOf(parsedLayers, /^(?:[DCP]\d+|[DC]K)$/.test(idUp) && !statementOf(it) && !(/^[DC]/.test(idUp) && reasonIsCircular(it.reason)) ? { ...it, statement: it.reason } : it, [...(sheet?.answer_checks || []), ...(sheet?.collisions || [])].find(a => a.id.trim().toUpperCase() === idUp));
      if (withWords) out.set(idUp, withWords);
    }
  };

  collectArray(obj.items, false);
  collectArray(obj.links, false);
  collectArray(obj.answer_checks, false);
  collectArray(obj.collisions, false);
  collectArray(obj.concede_answers, true);
  collectArray(obj.statement_answers, false);
  return out;
}

/**
 * Merges returned per-ID `layers` from the single send-back onto the judge's ledger WITHOUT EVER
 * altering, flipping, or overriding ANY `status`, `grade`, `answer`, or derived vote field (`WALL-17360 #5(b)`).
 */
export function applyJudgeLayersSendBackReply(params: {
  seat: string;
  ledger: VerdictLedger;
  missingItems: JudgeLayersMissingItem[];
  rawReply: string;
  rounds?: Record<string, string | null | undefined> | null;
  checklist?: CanonicalChecklist | null;
  kjvCheckFn?: (ref: string, quote: string, wholeVerse?: boolean) => KjvCheckOutcome;
  engineFaults?: string[];
  error?: string | null;
  consequenceEnabled?: boolean;
  isSecondJudging?: boolean;
}): { ledger: VerdictLedger; report: JudgeLayersSendBackReport } {
  const working = JSON.parse(JSON.stringify(params.ledger)) as VerdictLedger;
  const targetIds = params.missingItems.map(m => m.id);
  const targetIdSet = new Set(targetIds.map(id => id.trim().toUpperCase().replace(/\s+/g, ' ')));
  const returned = params.error ? new Map<string, FourLayers>() : parseJudgeLayersSendBackReply(params.rawReply, params.ledger);
  const consequenceEnabled =
    params.consequenceEnabled !== undefined ? params.consequenceEnabled : judgesLeftOutLayersConsequenceEnabled();

  // The sentence that comes back stands where the sheet has it, so that every reader of `reason` sees it (Wall 19699 E 4).
  const sentenceAsReason = (d: { reason?: string; layers?: FourLayers }): void => {
    const said = decisionStatementsEnabled() ? statementText(d.layers?.statement) : undefined;
    if (!said || statementText(d.reason)) return;
    d.reason = said;
    if (!reasonIsCircular(said)) delete d.layers!.statement;
  };

  for (const l of working.links || []) {
    const idUp = l.id.trim().toUpperCase();
    if (!targetIdSet.has(idUp)) continue;
    const inc = returned.get(idUp);
    if (inc) l.layers = mergeEntryLayers(l.layers, inc);
    sentenceAsReason(l);
  }
  for (const ac of working.answer_checks || []) {
    const idUp = ac.id.trim().toUpperCase();
    if (!targetIdSet.has(idUp)) continue;
    const inc = returned.get(idUp);
    if (inc) ac.layers = mergeEntryLayers(ac.layers, inc);
  }
  for (const col of working.collisions || []) {
    const idUp = col.id.trim().toUpperCase();
    if (!targetIdSet.has(idUp)) continue;
    const inc = returned.get(idUp);
    if (inc) col.layers = mergeEntryLayers(col.layers, inc);
    sentenceAsReason(col);
  }
  for (const ca of working.concede_answers || []) {
    const sendBackId = `CONCEDE ${String(ca.id || '').trim().toUpperCase()}`;
    if (!targetIdSet.has(sendBackId)) continue;
    const inc = returned.get(sendBackId);
    if (inc) ca.layers = mergeEntryLayers(ca.layers, inc);
  }
  for (const sa of working.statement_answers || []) {
    const inc = targetIdSet.has(statementAnswerId(sa)) ? returned.get(statementAnswerId(sa)) : undefined;
    if (inc?.statement) sa.layers = { ...sa.layers, statement: inc.statement };
  }
  const resultGiven = params.error ? undefined : resultStatementOf(parseLooseJsonObject(params.rawReply));
  if (resultGiven && !working.result_statement) working.result_statement = resultGiven;

  const remaining = findJudgeDecisionsMissingLayers(working, {
    rounds: params.rounds,
    checklist: params.checklist,
    kjvCheckFn: params.kjvCheckFn,
    engineFaults: params.engineFaults,
    targetIds: targetIdSet,
    consequenceEnabled,
    includeConcedeAnswers: consequenceEnabled || targetIds.some(id => /^CONCEDE\s+/i.test(id)),
  });
  const remainingSet = new Set(remaining.map(r => r.id.trim().toUpperCase().replace(/\s+/g, ' ')));
  const filledIds = targetIds.filter(id => !remainingSet.has(id.trim().toUpperCase().replace(/\s+/g, ' ')));
  const stillMissingIds = remaining.map(r => r.id);
  const violations: JudgeLayersSendBackViolation[] = remaining.map(r => ({
    id: r.id,
    kind: r.kind,
    ...(r.side ? { side: r.side } : {}),
    grade: r.grade,
    codes: r.codes,
    reason: r.reason,
  }));

  return {
    ledger: working,
    report: {
      seat: params.seat,
      sent: true,
      target_ids: targetIds,
      filled_ids: filledIds,
      still_missing_ids: stillMissingIds,
      violations,
      raw_reply: params.rawReply || '',
      ...(params.error ? { error: params.error } : {}),
      ...(params.isSecondJudging ? { is_second_judging: true } : {}),
    },
  };
}

/**
 * Blocking defect codes that make a judge ruling `NOT ENTERED: NO LAYERS` under `WALL-17653 #2(b)`.
 * Explicitly excludes `L4_TOO_LONG` alone and `KJV_EXCERPT_PARTIAL` (exact excerpt completed by code).
 */
export const BLOCKING_JUDGE_LAYER_DEFECT_CODES = new Set<JudgeLayersDefectCode>([
  'MISSING_LAYERS',
  'FIELD_GIVEN_TWICE',
  'NO_VERSE_DISALLOWED',
  'MISSING_TWO_LOWER_LAYERS',
  'LAYER_LEFT_BLANK',
  'MISSING_L4',
  'MISSING_LINKS',
  'VERSE_NOT_IN_ROUNDS',
  'KJV_MISMATCH',
  'MISSING_STATEMENT',
]);

/**
 * `WALL-17653 #2(b)`: completes exact partial KJV excerpts in `layers.l1` from `kjvMap` while
 * NEVER altering a misquoted/fabricated verse (only completes when `kjvCheckFn(ref, quote, false) === 'OK'`).
 */
export function completeExactKjvExcerptsInLedger(
  ledger: VerdictLedger,
  kjvMap?: Map<string, string> | null,
  kjvCheckFn?: (ref: string, quote: string, wholeVerse?: boolean) => KjvCheckOutcome,
): VerdictLedger {
  if (!kjvMap || kjvMap.size === 0 || !kjvCheckFn) return ledger;
  const kjvLower = new Map<string, string>();
  for (const [k, v] of kjvMap.entries()) {
    kjvLower.set(String(k).trim().toLowerCase(), String(v || '').trim());
  }
  const completeLayers = (ly?: FourLayers): FourLayers | undefined => {
    if (!ly || !ly.l1) return ly;
    const l1Raw = String(ly.l1).trim();
    const refs = extractAllCanonicalKjvRefs(expandVerseRangesInText(l1Raw));
    if (refs.length !== 1) return ly;
    const r = refs[0];
    const refStr = `${r.book} ${r.chapter}:${r.verse}`;
    const pipeKey = `${r.book}|${r.chapter}|${r.verse}`.toLowerCase();
    const fullVerse = kjvLower.get(r.key) || kjvLower.get(pipeKey);
    if (!fullVerse) return ly;
    const quoteM = l1Raw.match(/["\u201C]([^"\u201D\n]{4,})["\u201D]/);
    if (!quoteM) return ly;
    const q = quoteM[1];
    if (kjvCheckFn(refStr, `"${q}"`, true) === 'OK') return ly;
    if (kjvCheckFn(refStr, `"${q}"`, false) !== 'OK') return ly; // NEVER alter a misquoted verse!
    return { ...ly, l1: `${refStr} "${fullVerse}"` };
  };
  const next = JSON.parse(JSON.stringify(ledger)) as VerdictLedger;
  for (const l of next.links || []) if (l.layers) l.layers = completeLayers(l.layers);
  for (const ac of next.answer_checks || []) if (ac.layers) ac.layers = completeLayers(ac.layers);
  for (const col of next.collisions || []) if (col.layers) col.layers = completeLayers(col.layers);
  for (const ca of next.concede_answers || []) if (ca.layers) ca.layers = completeLayers(ca.layers);
  return next;
}

export interface JudgesLeftOutLayersConsequenceResult {
  ledger: VerdictLedger;
  derived: DerivedSeatOutcome;
  notEnteredItems: JudgeLayersMissingItem[];
  defNotEnteredIds: string[];
  chalNotEnteredIds: string[];
  notCountedLine: string | null;
}

/**
 * `WALL-17653 #2(b),(d),(f)` + `WALL-17676 B.1`:
 * After a seat's single layers send-back, completes any exact partial KJV excerpts, marks every
 * decision still having blocking missing/invalid layers as `NOT ENTERED: NO LAYERS` (counting for
 * neither side; an unentered `OVERRIDE` overrides nothing so the concede stands; an unentered
 * `AGREE` changes nothing), and computes ONE fresh `deriveSeatOutcome` from the entered rulings.
 */
export function applyJudgesLeftOutLayersConsequence(params: {
  ledger: VerdictLedger;
  rounds?: Record<string, string | null | undefined> | null;
  checklist?: CanonicalChecklist | null;
  kjvMap?: Map<string, string> | null;
  kjvCheckFn?: (ref: string, quote: string, wholeVerse?: boolean) => KjvCheckOutcome;
  engineFaults?: string[];
  deriveOpts?: DeriveSeatOptions;
}): JudgesLeftOutLayersConsequenceResult {
  const completed = completeExactKjvExcerptsInLedger(params.ledger, params.kjvMap, params.kjvCheckFn);
  const working = JSON.parse(JSON.stringify(completed)) as VerdictLedger;

  // Clear any prior flags before computing the authoritative single-pass state.
  for (const l of working.links || []) {
    delete l.not_entered_no_layers;
    delete l.not_entered_reason;
  }
  for (const ac of working.answer_checks || []) {
    delete ac.not_entered_no_layers;
    delete ac.not_entered_reason;
  }
  for (const col of working.collisions || []) {
    delete col.not_entered_no_layers;
    delete col.not_entered_reason;
  }
  for (const ca of [...(working.concede_answers || []), ...(working.statement_answers || [])]) {
    delete ca.not_entered_no_layers;
    delete ca.not_entered_reason;
  }

  markQuotesNotFound(working.answer_checks, params.rounds);
  const allDefects = findJudgeDecisionsMissingLayers(working, {
    rounds: params.rounds,
    checklist: params.checklist,
    kjvCheckFn: params.kjvCheckFn,
    engineFaults: params.engineFaults,
    consequenceEnabled: true,
    includeConcedeAnswers: true,
  });
  const blocking = allDefects.filter(m => m.codes.some(c => BLOCKING_JUDGE_LAYER_DEFECT_CODES.has(c)));
  const blockingByKey = new Map<string, JudgeLayersMissingItem>();
  for (const m of blocking) {
    blockingByKey.set(`${m.kind}:${m.id.trim().toUpperCase()}`, m);
  }

  const noStatementOnly = (m: JudgeLayersMissingItem): boolean => m.codes.length === 1 && m.codes[0] === 'MISSING_STATEMENT';
  const notEntered = (key: string): string =>
    noStatementOnly(blockingByKey.get(key)!) ? 'NOT ENTERED: NO STATEMENT' : 'NOT ENTERED: NO LAYERS';
  working.links = (working.links || []).map(l =>
    blockingByKey.has(`link:${l.id.trim().toUpperCase()}`)
      ? { ...l, not_entered_no_layers: true, not_entered_reason: notEntered(`link:${l.id.trim().toUpperCase()}`) }
      : l,
  );
  working.answer_checks = (working.answer_checks || []).map(ac =>
    blockingByKey.has(`answer_check:${ac.id.trim().toUpperCase()}`)
      ? { ...ac, not_entered_no_layers: true, not_entered_reason: notEntered(`answer_check:${ac.id.trim().toUpperCase()}`) }
      : ac,
  );
  working.collisions = (working.collisions || []).map(col =>
    blockingByKey.has(`collision:${col.id.trim().toUpperCase()}`)
      ? { ...col, not_entered_no_layers: true, not_entered_reason: notEntered(`collision:${col.id.trim().toUpperCase()}`) }
      : col,
  );
  if (Array.isArray(working.concede_answers)) {
    working.concede_answers = working.concede_answers.map(ca => {
      const key = `concede_answer:CONCEDE ${String(ca.id || '').trim().toUpperCase()}`;
      return blockingByKey.has(key)
        ? { ...ca, not_entered_no_layers: true, not_entered_reason: notEntered(key) }
        : ca;
    });
  }

  if (Array.isArray(working.statement_answers)) {
    working.statement_answers = working.statement_answers.map(sa => {
      const key = `statement_answer:${statementAnswerId(sa)}`;
      return blockingByKey.has(key) ? { ...sa, not_entered_no_layers: true, not_entered_reason: notEntered(key) } : sa;
    });
  }

  const defNotEnteredIds: string[] = [];
  const chalNotEnteredIds: string[] = [];
  const otherNotEnteredIds: string[] = [];
  for (const m of blocking) {
    let side = m.side;
    if (!side && m.kind === 'collision') {
      const idUp = m.id.trim().toUpperCase();
      const col = (working.collisions || []).find(c => c.id.trim().toUpperCase() === idUp);
      const chkCol = (params.checklist?.collisions || []).find(c => String(c.id || '').trim().toUpperCase() === idUp);
      if (col?.target_side) side = col.target_side;
      else if (chkCol?.target_side) side = chkCol.target_side;
      else if (col?.def_link && !col?.chal_link) side = 'DEFENDER';
      else if (col?.chal_link && !col?.def_link) side = 'CHALLENGER';
    }
    if (side === 'DEFENDER') defNotEnteredIds.push(m.id);
    else if (side === 'CHALLENGER') chalNotEnteredIds.push(m.id);
    else otherNotEnteredIds.push(m.id);
  }

  let notCountedLine: string | null = null;
  if (blocking.length > 0) {
    const sideParts: string[] = [];
    if (defNotEnteredIds.length > 0) sideParts.push(`DEFENDER: ${defNotEnteredIds.join(', ')}`);
    if (chalNotEnteredIds.length > 0) sideParts.push(`CHALLENGER: ${chalNotEnteredIds.join(', ')}`);
    if (otherNotEnteredIds.length > 0) sideParts.push(`OTHER: ${otherNotEnteredIds.join(', ')}`);
    notCountedLine = `NOT COUNTED: ${blocking.length} RULINGS WITHOUT LAYERS: ${sideParts.join(' | ')}`;
    const onlyStatement = blocking.filter(noStatementOnly).map(m => m.id);
    if (onlyStatement.length > 0) notCountedLine += ` (only the statement is missing: ${onlyStatement.join(', ')})`;
  }

  // The answers of the sheet as it now stands: an OVERRIDE that was just marked not entered lifts nothing.
  // Forward any explicit keystone IDs from `params.checklist` so checklist-named keystones stay honored.
  const checklistKeystoneIds = [
    ...(params.checklist?.defender_links || []).filter(l => l.is_keystone).map(l => l.id),
    ...(params.checklist?.challenger_links || []).filter(l => l.is_keystone).map(l => l.id),
  ];
  const mergedKeystoneIds = [
    ...new Set([...(params.deriveOpts?.keystone_ids || []), ...checklistKeystoneIds]),
  ];
  const derived = deriveSeatOutcome(
    working,
    params.deriveOpts || mergedKeystoneIds.length > 0
      ? {
          ...(params.deriveOpts || {}),
          concede_answers: working.concede_answers,
          ...(mergedKeystoneIds.length > 0 ? { keystone_ids: mergedKeystoneIds } : {}),
        }
      : undefined,
  );
  return {
    ledger: working,
    derived,
    notEnteredItems: blocking,
    defNotEnteredIds,
    chalNotEnteredIds,
    notCountedLine,
  };
}

function resolveFinalGradeForLayersViolation(
  v: JudgeLayersSendBackViolation,
  finalLedger?: VerdictLedger | null,
): string {
  if (!finalLedger) return v.grade;
  const idUp = String(v.id || '').trim().toUpperCase();
  if (!idUp) return v.grade;
  if (v.kind === 'link') {
    const hit = (finalLedger.links || []).find(l => String(l.id || '').trim().toUpperCase() === idUp);
    if (hit?.status) return hit.status;
  } else if (v.kind === 'answer_check') {
    const hit = (finalLedger.answer_checks || []).find(ac => String(ac.id || '').trim().toUpperCase() === idUp);
    if (hit?.grade) return hit.grade;
  } else if (v.kind === 'collision') {
    const hit = (finalLedger.collisions || []).find(c => String(c.id || '').trim().toUpperCase() === idUp);
    if (hit?.grade) return hit.grade;
  } else if (v.kind === 'statement_answer') {
    const hit = (finalLedger.statement_answers || []).find(sa => statementAnswerId(sa) === idUp);
    if (hit?.grade) return hit.grade;
  } else if (v.kind === 'concede_answer') {
    const bare = idUp.replace(/^CONCEDE\s+/i, '');
    const hit = (finalLedger.concede_answers || []).find(ca => String(ca.id || '').trim().toUpperCase() === bare);
    if (hit?.answer) return hit.answer;
  }
  return v.grade;
}

export function countNotEnteredNoLayers(ledger: VerdictLedger | null | undefined): number {
  if (!ledger) return 0;
  let n = 0;
  for (const l of ledger.links || []) if (l.not_entered_no_layers === true) n++;
  for (const ac of ledger.answer_checks || []) if (ac.not_entered_no_layers === true) n++;
  for (const c of ledger.collisions || []) if (c.not_entered_no_layers === true) n++;
  for (const ca of [...(ledger.concede_answers || []), ...(ledger.statement_answers || [])]) if (ca.not_entered_no_layers === true) n++;
  return n;
}

export function formatJudgeLayersSendBackSection(
  report: JudgeLayersSendBackReport | null | undefined,
  finalLedger?: VerdictLedger | null,
): string {
  if (!report || !Array.isArray(report.violations) || report.violations.length === 0) return '';
  const lines: string[] = ['LAYERS RULE VIOLATIONS (AFTER 1 SEND-BACK)'];
  for (const v of report.violations) {
    const finalGrade = resolveFinalGradeForLayersViolation(v, finalLedger);
    lines.push(`- ${v.id} (${v.kind}, grade=${finalGrade}): ${v.codes.join(', ')} -- ${v.reason}`);
  }
  return lines.join('\n');
}
