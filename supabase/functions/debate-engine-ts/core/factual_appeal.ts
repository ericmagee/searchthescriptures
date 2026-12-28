/**
 * Bounded Symmetric Factual Appeal (`v0.8.4`).
 *
 * Placed between Panel Curing/Alternates and Final Outcome Lock (`SCORE_PANEL`).
 * Strictly symmetric (identical rules, caps, and verification logic for both
 * Defender and Challenger), strictly pointer-only and factual (ZERO theological
 * re-argument, ZERO corpus/guard leakage into Challenger or Judges per Rulings 382/383).
 *
 * Pure TypeScript (zero `node:*` imports) for Supabase Edge Functions / Deno runtime.
 */

import type { DebateRoundsMap } from './cure.ts';
import { JUDGE_ENFORCER_OPERATOR_MANTRA } from '../prompts/intake_prompts.ts';

export const MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE = 3;

export const FACTUAL_APPEAL_ERROR_CLASSES = [
  'OMITTED_WITNESS_PRESENT',
  'WRONG_SIDE_OR_ROUND_ATTRIBUTION',
  'RESULT_CONTRADICTS_LINKS',
] as const;

export type FactualAppealErrorClass = (typeof FACTUAL_APPEAL_ERROR_CLASSES)[number];
export type AppealSide = 'defender' | 'challenger';
export type TranscriptRoundKey = 'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4';

const ALLOWED_ERROR_CLASS_SET = new Set<string>(FACTUAL_APPEAL_ERROR_CLASSES);

const DEFENDER_ROUNDS = new Set<TranscriptRoundKey>(['CR1', 'CR2', 'CR3', 'CR4']);
const CHALLENGER_ROUNDS = new Set<TranscriptRoundKey>(['DR1', 'DR2', 'DR3', 'DR4']);
const ALL_ROUND_KEYS: readonly TranscriptRoundKey[] = [
  'CR1',
  'CR2',
  'CR3',
  'CR4',
  'DR1',
  'DR2',
  'DR3',
  'DR4',
];
const ALL_ROUND_KEY_SET = new Set<string>(ALL_ROUND_KEYS);
const ALLOWED_VERDICT_TAGS = new Set<string>([
  'HELD',
  'BROKEN',
  'TIE',
  'UNDERDETERMINED',
  'NO VERDICT',
]);
const ALLOWED_STANDINGS = new Set<string>([
  'SELF-SUPPORTED',
  'UNBROKEN',
  'KEYSTONE HELD',
  'KEYSTONE NOT CHALLENGED',
  'KEYSTONE BROKEN',
  'KEYSTONE NULL',
  'ONE LINK FAILED',
  'UNPROVEN',
  'PROP-DEPENDENT',
  'COLLAPSED',
]);

const OMISSION_ASSERTION_RE =
  /\b(?:miss(?:ed|ing)?|omit(?:ted|ting)?|unexhibited|absent|not\s+(?:cited|quoted|found|present|addressed|in|shown|supplied|answered)|no\s+(?:quote|citation|mention|answer|witness|text)|failed\s+to\s+(?:cite|quote|address|answer|exhibit|present)|left\s+(?:out|unanswered|unaddressed))\b/i;

const REARGUMENT_SIGNAL_RE =
  /\b(?:should\s+have\s+(?:weighed|favored|preferred|ruled\s+in\s+favor)|wrong\s+interpretation|better\s+theolog|more\s+persuasive|misinterpreted\s+the\s+(?:doctrine|theology|passage)|agree\s+with\s+our\s+reading)\b/i;

export interface FactualAppealClaim {
  claim_id?: string;
  side: AppealSide;
  error_class: FactualAppealErrorClass | string;
  /** Transcript round key (`CR1..CR4` for defender, `DR1..DR4` for challenger). */
  cited_round?: string;
  /** Verbatim quote from `cited_round` (required for OMITTED_WITNESS_PRESENT & WRONG_SIDE_OR_ROUND_ATTRIBUTION). */
  verbatim_quote?: string;
  /** Specific verse reference or witness string (e.g. `Matthew 1:20`) for OMITTED_WITNESS_PRESENT. */
  witness_ref?: string;
  /** Verbatim excerpt from the judge's own reasoning/verdict_raw containing the factual error. */
  judge_excerpt: string;
  /** For WRONG_SIDE_OR_ROUND_ATTRIBUTION: round key the judge misattributed the quote to. */
  judge_attributed_round?: string;
  /** For WRONG_SIDE_OR_ROUND_ATTRIBUTION: side the judge misattributed the quote to. */
  judge_attributed_side?: AppealSide;
}

export interface VerifiedAppealClaimResult {
  claim_id: string;
  side: AppealSide;
  error_class: string;
  accepted: boolean;
  rejection_reason: string | null;
  claim: FactualAppealClaim;
}

export interface FactualAppealPreFilterReport {
  seat: string;
  total_submitted: number;
  accepted_claims: VerifiedAppealClaimResult[];
  rejected_claims: VerifiedAppealClaimResult[];
  by_side: {
    defender: { submitted: number; accepted: number; rejected: number };
    challenger: { submitted: number; accepted: number; rejected: number };
  };
  should_call_judge: boolean;
}

export interface FactualAppealJudgeTarget {
  seat: string;
  raw_text: string;
  framework_verdict?: string;
  defense_standing?: string;
  challenge_standing?: string;
  conceded_links?: number;
  challenger_conceded_links?: number;
}

export interface FactualAppealRulingItem {
  claim_id: string;
  ruling: 'UPHELD' | 'REJECTED';
  reason: string;
}

export interface JudgeFactualAppealResult {
  seat: string;
  pre_filter: FactualAppealPreFilterReport;
  llm_called: boolean;
  rulings: FactualAppealRulingItem[];
  upheld_count: number;
  changed_verdict: boolean;
  before: {
    framework_verdict: string;
    defense_standing: string;
    challenge_standing: string;
    conceded_links: number;
    challenger_conceded_links: number;
  };
  after: {
    framework_verdict: string;
    defense_standing: string;
    challenge_standing: string;
    conceded_links: number;
    challenger_conceded_links: number;
  };
}

/**
 * Normalizes whitespace, curly quotes, and markdown bold/underline emphasis (`**` / `__`)
 * for deterministic verbatim substring matching without altering any words or references.
 */
export function normalizeForVerbatimMatch(text: string): string {
  return String(text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\*\*|__/g, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts the first balanced JSON object from a string (handling trailing `[AUDIT ...]`
 * ledgers or prose with extra braces), returning `null` if none parses cleanly.
 */
export function extractLeadingJsonObject(rawText: string): Record<string, unknown> | null {
  const s = String(rawText || '');
  const start = s.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
  }
  if (end <= start) return null;
  try {
    const parsed = JSON.parse(s.slice(start, end + 1));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Unwraps the `reasoning` field from a JSON-wrapped judge `verdict_raw` (even when followed
 * by trailing `[AUDIT ...]` ledgers), falling back to the raw text if not JSON-wrapped.
 */
export function unwrapJudgeReasoningText(rawText: string): string {
  const obj = extractLeadingJsonObject(rawText);
  if (obj && typeof obj.reasoning === 'string' && obj.reasoning.trim().length > 0) {
    return obj.reasoning;
  }
  return String(rawText || '');
}

export function roundKeyOwner(roundKey: string): AppealSide | null {
  const k = String(roundKey || '').trim().toUpperCase() as TranscriptRoundKey;
  if (DEFENDER_ROUNDS.has(k)) return 'defender';
  if (CHALLENGER_ROUNDS.has(k)) return 'challenger';
  return null;
}

export interface ParsedJudgeConsistency {
  result_word: string | null;
  keystone_status: 'STANDS' | 'BROKEN' | null;
  defense_standing: string | null;
  challenge_standing: string | null;
  conceded_links: number | null;
  challenger_conceded_links: number | null;
  defender_broken_lines: number;
  challenger_broken_lines: number;
  contradictions: string[];
}

/**
 * Deterministically audits a judge's own text for internal contradictions between
 * top-line `RESULT` / `STANDING` / `CONCEDED` lines and its own `KEYSTONE` / link rulings.
 */
export function inspectJudgeInternalConsistency(
  judgeRawText: string,
  meta?: Partial<FactualAppealJudgeTarget>,
): ParsedJudgeConsistency {
  const text = unwrapJudgeReasoningText(judgeRawText);
  const lines = text.split(/\r?\n/);

  let resultWord: string | null = null;
  let keystoneStatus: 'STANDS' | 'BROKEN' | null = null;
  let defenseStanding: string | null = meta?.defense_standing ? String(meta.defense_standing).toUpperCase() : null;
  let challengeStanding: string | null = meta?.challenge_standing ? String(meta.challenge_standing).toUpperCase() : null;
  let concededLinks: number | null = typeof meta?.conceded_links === 'number' ? meta.conceded_links : null;
  let chalConcededLinks: number | null =
    typeof meta?.challenger_conceded_links === 'number' ? meta.challenger_conceded_links : null;
  let defenderBrokenLines = 0;
  let challengerBrokenLines = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('[AUDIT')) continue;

    const rm = line.match(/^RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED|NO VERDICT|HELD|BROKEN)\b/i);
    if (rm) resultWord = rm[1].toUpperCase();

    const km = line.match(
      /^KEYSTONE\s*:\s*(?:D\d+\s*(?:--|\u2014|\u2013|-|:)\s*|.*?(?:--|\u2014|\u2013|-|:)\s*)(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED)\b/i,
    );
    if (km) {
      const ks = km[1].toUpperCase().replace(/\s+/g, ' ');
      keystoneStatus =
        ks === 'STANDS' || ks === 'HELD' || ks === 'NOT CHALLENGED' || ks === 'CHALLENGED, NOT BROKEN'
          ? 'STANDS'
          : 'BROKEN';
    }

    const dsm = line.match(/^DEFENSE STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i);
    if (dsm) defenseStanding = dsm[1].toUpperCase();

    const csm = line.match(/^CHALLENGE STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i);
    if (csm) challengeStanding = csm[1].toUpperCase();

    const dcm = line.match(/^CONCEDED LINKS\s*:\s*(\d+)\b/i);
    if (dcm) concededLinks = Number(dcm[1]);

    const ccm = line.match(/^CHALLENGER CONCEDED LINKS\s*:\s*(\d+)\b/i);
    if (ccm) chalConcededLinks = Number(ccm[1]);

    if (/^D\d+\s+vs\s+C\d+.*?(?::|--)\s*DEFENDER LINK BROKEN\b/i.test(line)) {
      defenderBrokenLines++;
    }
    if (/^D\d+\s+vs\s+C\d+.*?(?::|--)\s*CHALLENGER LINK BROKEN\b/i.test(line)) {
      challengerBrokenLines++;
    }
  }

  const contradictions: string[] = [];
  if (resultWord === 'CHALLENGER WINS' && keystoneStatus === 'STANDS') {
    contradictions.push('RESULT states CHALLENGER WINS while KEYSTONE states STANDS');
  }
  if (resultWord === 'DEFENDER WINS' && keystoneStatus === 'BROKEN') {
    contradictions.push('RESULT states DEFENDER WINS while KEYSTONE states BROKEN');
  }
  if (resultWord === 'DEFENDER WINS' && (defenseStanding === 'COLLAPSED' || defenseStanding === 'KEYSTONE BROKEN' || defenseStanding === 'KEYSTONE NULL')) {
    contradictions.push(`RESULT states DEFENDER WINS while DEFENSE STANDING is ${defenseStanding}`);
  }
  if (resultWord === 'CHALLENGER WINS' && (challengeStanding === 'COLLAPSED' || challengeStanding === 'KEYSTONE BROKEN' || challengeStanding === 'KEYSTONE NULL')) {
    contradictions.push(`RESULT states CHALLENGER WINS while CHALLENGE STANDING is ${challengeStanding}`);
  }
  if ((defenseStanding === 'SELF-SUPPORTED' || defenseStanding === 'UNBROKEN' || defenseStanding === 'UNPROVEN') && concededLinks !== null && concededLinks > 0) {
    contradictions.push(`DEFENSE STANDING is ${defenseStanding} while CONCEDED LINKS is ${concededLinks}`);
  }
  if ((challengeStanding === 'SELF-SUPPORTED' || challengeStanding === 'UNBROKEN' || challengeStanding === 'UNPROVEN') && chalConcededLinks !== null && chalConcededLinks > 0) {
    contradictions.push(`CHALLENGE STANDING is ${challengeStanding} while CHALLENGER CONCEDED LINKS is ${chalConcededLinks}`);
  }
  // Note (v0.8.5 calibration from Run 45733 1344/1345/1346): live `pkgRCD` derives
  // `DEFENSE STANDING: SELF-SUPPORTED` whenever `c=0` unexhibited premises even when a
  // collision link is marked `DEFENDER LINK BROKEN` (and symmetrically for Challenger).
  // Therefore `SELF-SUPPORTED` alongside `LINK BROKEN` at `c=0` is NOT a contradiction.

  return {
    result_word: resultWord,
    keystone_status: keystoneStatus,
    defense_standing: defenseStanding,
    challenge_standing: challengeStanding,
    conceded_links: concededLinks,
    challenger_conceded_links: chalConcededLinks,
    defender_broken_lines: defenderBrokenLines,
    challenger_broken_lines: challengerBrokenLines,
    contradictions,
  };
}

/**
 * Deterministic Code Pre-Filter (`verifyFactualAppealClaims`).
 *
 * Runs BEFORE any judge LLM call. Enforces:
 * 1. Identical cap (`MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE = 3`) for Defender and Challenger.
 * 2. Strict restriction to the 3 verifiable factual error classes.
 * 3. Zero theological re-argument / normative pleading.
 * 4. Verbatim verification of `judge_excerpt` against the judge's text.
 * 5. Class-specific verbatim transcript / internal-consistency verification.
 */
export function verifyFactualAppealClaims(
  judge: FactualAppealJudgeTarget,
  rounds: DebateRoundsMap,
  claims: FactualAppealClaim[],
): FactualAppealPreFilterReport {
  const judgeText = unwrapJudgeReasoningText(judge.raw_text);
  const normJudgeText = normalizeForVerbatimMatch(judgeText);
  const normRawText = normalizeForVerbatimMatch(judge.raw_text);
  const consistency = inspectJudgeInternalConsistency(judge.raw_text, judge);

  const accepted: VerifiedAppealClaimResult[] = [];
  const rejected: VerifiedAppealClaimResult[] = [];
  const sideCounts: Record<AppealSide, number> = { defender: 0, challenger: 0 };
  const bySide = {
    defender: { submitted: 0, accepted: 0, rejected: 0 },
    challenger: { submitted: 0, accepted: 0, rejected: 0 },
  };

  for (let i = 0; i < claims.length; i++) {
    const claim = claims[i];
    const rawSide = (claim as { side?: unknown }).side;
    if (rawSide !== 'defender' && rawSide !== 'challenger') {
      const claimId = String(claim.claim_id || `UNKNOWN-FA-${i + 1}`);
      rejected.push({
        claim_id: claimId,
        side: 'defender',
        error_class: String(claim.error_class || ''),
        accepted: false,
        rejection_reason: `INVALID_SIDE: "${String(rawSide ?? '')}" must be "defender" or "challenger"`,
        claim,
      });
      continue;
    }
    const side: AppealSide = rawSide;
    const claimId = String(claim.claim_id || `${side.toUpperCase()}-FA-${i + 1}`);
    bySide[side].submitted++;

    const reject = (reason: string): void => {
      bySide[side].rejected++;
      rejected.push({
        claim_id: claimId,
        side,
        error_class: String(claim.error_class || ''),
        accepted: false,
        rejection_reason: reason,
        claim,
      });
    };

    if (sideCounts[side] >= MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE) {
      reject(`CAP_EXCEEDED: max ${MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE} factual appeal claims per side`);
      continue;
    }
    sideCounts[side]++;

    const errClass = String(claim.error_class || '').trim();
    if (!ALLOWED_ERROR_CLASS_SET.has(errClass)) {
      reject(`INVALID_ERROR_CLASS: "${errClass}" is not one of ${FACTUAL_APPEAL_ERROR_CLASSES.join(', ')}`);
      continue;
    }

    const excerpt = normalizeForVerbatimMatch(claim.judge_excerpt || '');
    if (excerpt.length < 10) {
      reject('MISSING_JUDGE_EXCERPT: judge_excerpt must be at least 10 characters');
      continue;
    }
    if (REARGUMENT_SIGNAL_RE.test(excerpt) || REARGUMENT_SIGNAL_RE.test(String(claim.verbatim_quote || ''))) {
      reject('REARGUMENT_PROHIBITED: factual appeals are pointer-only and cannot re-argue theology');
      continue;
    }
    if (!normJudgeText.includes(excerpt) && !normRawText.includes(excerpt)) {
      reject('JUDGE_EXCERPT_NOT_FOUND: judge_excerpt does not appear verbatim in judge output');
      continue;
    }

    if (errClass === 'OMITTED_WITNESS_PRESENT') {
      const rKey = String(claim.cited_round || '').trim().toUpperCase() as TranscriptRoundKey;
      const roundText = rounds[rKey];
      const owner = roundKeyOwner(rKey);
      if (!roundText || !owner) {
        reject(`INVALID_CITED_ROUND: round "${rKey}" not found in transcript`);
        continue;
      }
      if (owner !== side) {
        reject(`ROUND_SIDE_MISMATCH: round "${rKey}" belongs to ${owner}, not ${side}`);
        continue;
      }
      const normRound = normalizeForVerbatimMatch(roundText);
      const quote = normalizeForVerbatimMatch(claim.verbatim_quote || '');
      if (quote.length < 8) {
        reject('MISSING_VERBATIM_QUOTE: OMITTED_WITNESS_PRESENT requires a verbatim_quote (>= 8 chars)');
        continue;
      }
      if (!normRound.includes(quote)) {
        reject(`VERBATIM_QUOTE_NOT_FOUND: cited verbatim_quote does not appear in ${rKey}`);
        continue;
      }
      if (claim.witness_ref) {
        const refNorm = normalizeForVerbatimMatch(claim.witness_ref);
        if (!normRound.toLowerCase().includes(refNorm.toLowerCase())) {
          reject(`WITNESS_REF_NOT_IN_ROUND: witness_ref "${claim.witness_ref}" not found in ${rKey}`);
          continue;
        }
        if (!excerpt.toLowerCase().includes(refNorm.toLowerCase())) {
          reject(`WITNESS_REF_NOT_IN_EXCERPT: witness_ref "${claim.witness_ref}" not named in judge_excerpt`);
          continue;
        }
      }
      if (!OMISSION_ASSERTION_RE.test(excerpt)) {
        reject('NO_OMISSION_CLAIM_IN_EXCERPT: judge_excerpt does not assert a missing/unexhibited witness');
        continue;
      }
    } else if (errClass === 'WRONG_SIDE_OR_ROUND_ATTRIBUTION') {
      const rKey = String(claim.cited_round || '').trim().toUpperCase() as TranscriptRoundKey;
      const roundText = rounds[rKey];
      const trueOwner = roundKeyOwner(rKey);
      if (!roundText || !trueOwner) {
        reject(`INVALID_CITED_ROUND: round "${rKey}" not found in transcript`);
        continue;
      }
      const normRound = normalizeForVerbatimMatch(roundText);
      const quote = normalizeForVerbatimMatch(claim.verbatim_quote || '');
      if (quote.length < 8) {
        reject('MISSING_VERBATIM_QUOTE: WRONG_SIDE_OR_ROUND_ATTRIBUTION requires a verbatim_quote (>= 8 chars)');
        continue;
      }
      if (!normRound.includes(quote)) {
        reject(`VERBATIM_QUOTE_NOT_FOUND: cited verbatim_quote does not appear in ${rKey}`);
        continue;
      }

      const attrRound = claim.judge_attributed_round
        ? (String(claim.judge_attributed_round).trim().toUpperCase() as TranscriptRoundKey)
        : null;
      const attrSide = claim.judge_attributed_side || null;
      if (!attrRound && !attrSide) {
        reject('MISSING_ATTRIBUTION_TARGET: must specify judge_attributed_round or judge_attributed_side');
        continue;
      }

      let attributionMismatchProven = false;
      if (attrRound) {
        if (!ALL_ROUND_KEY_SET.has(attrRound)) {
          reject(`INVALID_ATTRIBUTED_ROUND: "${attrRound}" is not a valid round key (${ALL_ROUND_KEYS.join(', ')})`);
          continue;
        }
        if (attrRound === rKey) {
          reject(`ATTRIBUTION_MATCHES_TRUE_ROUND: judge_attributed_round "${attrRound}" equals cited_round "${rKey}"`);
          continue;
        }
        const attrRoundText = normalizeForVerbatimMatch(rounds[attrRound] || '');
        if (attrRoundText && attrRoundText.includes(quote)) {
          reject(`QUOTE_ALSO_IN_ATTRIBUTED_ROUND: verbatim_quote also appears in ${attrRound}`);
          continue;
        }
        if (!new RegExp(`\\b${attrRound}\\b`, 'i').test(excerpt)) {
          reject(`ATTRIBUTED_ROUND_NOT_IN_EXCERPT: judge_excerpt does not reference "${attrRound}"`);
          continue;
        }
        attributionMismatchProven = true;
      }

      if (attrSide) {
        if (attrSide === trueOwner) {
          reject(`ATTRIBUTION_MATCHES_TRUE_SIDE: judge_attributed_side "${attrSide}" owns ${rKey}`);
          continue;
        }
        const wrongSideKeys = attrSide === 'defender' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
        const presentOnWrongSide = wrongSideKeys.some(k =>
          normalizeForVerbatimMatch(rounds[k as TranscriptRoundKey] || '').includes(quote),
        );
        if (presentOnWrongSide) {
          reject(`QUOTE_ALSO_ON_ATTRIBUTED_SIDE: verbatim_quote also appears in ${attrSide} rounds`);
          continue;
        }
        if (!new RegExp(`\\b${attrSide}\\b`, 'i').test(excerpt)) {
          reject(`ATTRIBUTED_SIDE_NOT_IN_EXCERPT: judge_excerpt does not reference "${attrSide}"`);
          continue;
        }
        attributionMismatchProven = true;
      }

      if (!attributionMismatchProven) {
        reject('ATTRIBUTION_MISMATCH_NOT_PROVEN');
        continue;
      }
    } else if (errClass === 'RESULT_CONTRADICTS_LINKS') {
      if (consistency.contradictions.length === 0) {
        reject('NO_CONTRADICTION_DETECTED: judge top-line RESULT/STANDING/CONCEDED matches its own link rulings');
        continue;
      }
    }

    bySide[side].accepted++;
    accepted.push({
      claim_id: claimId,
      side,
      error_class: errClass,
      accepted: true,
      rejection_reason: null,
      claim,
    });
  }

  return {
    seat: judge.seat,
    total_submitted: claims.length,
    accepted_claims: accepted,
    rejected_claims: rejected,
    by_side: bySide,
    should_call_judge: accepted.length > 0,
  };
}

/**
 * Pure deterministic detector that scans a judge's own reasoning for verifiable
 * `RESULT_CONTRADICTS_LINKS` errors (symmetric across both sides).
 */
export function detectDeterministicContradictionClaims(
  judge: FactualAppealJudgeTarget,
): FactualAppealClaim[] {
  const text = unwrapJudgeReasoningText(judge.raw_text);
  const consistency = inspectJudgeInternalConsistency(judge.raw_text, judge);
  if (consistency.contradictions.length === 0) return [];

  let lastResultLine = '';
  let lastDefStandingLine = '';
  let lastChalStandingLine = '';
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('[AUDIT')) continue;
    if (/^RESULT\s*:/i.test(line)) lastResultLine = line;
    else if (/^DEFENSE STANDING\s*:/i.test(line)) lastDefStandingLine = line;
    else if (/^CHALLENGE STANDING\s*:/i.test(line)) lastChalStandingLine = line;
  }

  const out: FactualAppealClaim[] = [];
  for (const c of consistency.contradictions) {
    // Assign the aggrieved side symmetrically:
    // - An error favoring Challenger (CHALLENGER WINS over KEYSTONE STANDS / COLLAPSED, or CHALLENGE STANDING SELF-SUPPORTED despite concessions/broken links) aggrieves Defender.
    // - An error favoring Defender (DEFENDER WINS over KEYSTONE BROKEN / COLLAPSED, or DEFENSE STANDING SELF-SUPPORTED despite concessions/broken links) aggrieves Challenger.
    const side: AppealSide =
      /^RESULT states CHALLENGER WINS|^CHALLENGE STANDING is (?:SELF-SUPPORTED|UNBROKEN|UNPROVEN)/i.test(c)
        ? 'defender'
        : 'challenger';
    const excerpt = /^RESULT states/i.test(c)
      ? lastResultLine
      : /^DEFENSE STANDING/i.test(c)
        ? lastDefStandingLine || lastResultLine
        : /^CHALLENGE STANDING/i.test(c)
          ? lastChalStandingLine || lastResultLine
          : lastResultLine;
    if (!excerpt) continue;
    out.push({
      claim_id: `AUTO-${side.toUpperCase()}-RCL-${out.length + 1}`,
      side,
      error_class: 'RESULT_CONTRADICTS_LINKS',
      judge_excerpt: excerpt,
    });
  }
  return out.slice(0, MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE * 2);
}

/**
 * Builds a strictly neutral, symmetric, pointer-only factual appeal prompt for a judge.
 * Contains ZERO corpus, ZERO drift guards, ZERO Oracle-side instructions (Rulings 382/383).
 */
export function buildFactualAppealPrompt(
  topic: string,
  report: FactualAppealPreFilterReport,
): Array<{ role: string; content: string }> {
  const claimLines = report.accepted_claims.map((item, idx) => {
    const c = item.claim;
    const parts = [
      `[${idx + 1}] CLAIM_ID: ${item.claim_id}`,
      `SIDE: ${item.side.toUpperCase()}`,
      `ERROR_CLASS: ${item.error_class}`,
      `JUDGE_EXCERPT: "${c.judge_excerpt}"`,
    ];
    if (c.cited_round) parts.push(`VERIFIED_ROUND: ${c.cited_round}`);
    if (c.witness_ref) parts.push(`VERIFIED_WITNESS: ${c.witness_ref}`);
    if (c.verbatim_quote) parts.push(`VERIFIED_VERBATIM_QUOTE: "${c.verbatim_quote}"`);
    if (c.judge_attributed_round) parts.push(`MISATTRIBUTED_ROUND: ${c.judge_attributed_round}`);
    if (c.judge_attributed_side) parts.push(`MISATTRIBUTED_SIDE: ${c.judge_attributed_side.toUpperCase()}`);
    return parts.join('\n');
  });

  return [
    {
      role: 'system',
      content:
        JUDGE_ENFORCER_OPERATOR_MANTRA +
        '\n\n' +
        'You are an independent, neutral debate judge conducting a bounded factual appeal review. ' +
        'Every factual pointer below is deterministically verified against the verbatim debate transcript. ' +
        'Inspect ONLY the cited factual errors (omitted witness present, wrong side or statement attribution, or top-line RESULT/STANDING/CONCEDED contradicting your own link rulings). ' +
        'Do not re-argue theology or introduce new claims. Identical rules bind both sides. ' +
        'Return strict JSON with keys: "appeal_rulings" (array of { "claim_id", "ruling": "UPHELD"|"REJECTED", "reason" }), ' +
        'and if any claim is UPHELD, updated "verdict_tag", "defense_standing", "challenge_standing", "conceded_links", "challenger_conceded_links", and "reasoning".',
    },
    {
      role: 'user',
      content:
        `TOPIC: ${topic}\n` +
        `JUDGE SEAT: ${report.seat}\n` +
        `PRE-VERIFIED FACTUAL APPEAL CLAIMS (${report.accepted_claims.length}):\n\n` +
        claimLines.join('\n\n'),
    },
  ];
}

/**
 * Parses a judge's factual appeal JSON response and returns the updated judge outcome
 * fields (leaving the original fields untouched when 0 claims are UPHELD).
 */
export function applyFactualAppealResponse<
  T extends {
    seat: string;
    raw_text: string;
    framework_verdict: string;
    defense_standing: string;
    challenge_standing: string;
    conceded_links: number;
    challenger_conceded_links: number;
    engine_result_word?: string | null;
  },
>(
  outcome: T,
  preFilter: FactualAppealPreFilterReport,
  responseText: string,
  fourLayerCheck?: (text: string) => { ok: boolean; reason: string },
): { updated: T; result: JudgeFactualAppealResult } {
  const before = {
    framework_verdict: outcome.framework_verdict,
    defense_standing: outcome.defense_standing,
    challenge_standing: outcome.challenge_standing,
    conceded_links: outcome.conceded_links,
    challenger_conceded_links: outcome.challenger_conceded_links,
  };

  let rulings: FactualAppealRulingItem[] = [];
  const parsed = extractLeadingJsonObject(responseText);

  if (parsed && Array.isArray(parsed.appeal_rulings)) {
    rulings = (parsed.appeal_rulings as Array<Record<string, unknown>>)
      .filter(r => r && typeof r.claim_id === 'string')
      .map(r => ({
        claim_id: String(r.claim_id),
        ruling: String(r.ruling || '').toUpperCase() === 'UPHELD' ? 'UPHELD' : 'REJECTED',
        reason: String(r.reason || ''),
      }));
  }

  const acceptedClaimIds = new Set<string>(preFilter.accepted_claims.map(c => c.claim_id));
  const upheldCount = rulings.filter(
    r => r.ruling === 'UPHELD' && acceptedClaimIds.has(r.claim_id),
  ).length;
  let updated: T = { ...outcome };

  if (upheldCount > 0 && parsed) {
    const candVerdict =
      typeof parsed.verdict_tag === 'string' ? parsed.verdict_tag.trim().toUpperCase() : '';
    const nextVerdict = ALLOWED_VERDICT_TAGS.has(candVerdict)
      ? candVerdict
      : outcome.framework_verdict;
    const candDefStanding =
      typeof parsed.defense_standing === 'string' ? parsed.defense_standing.trim().toUpperCase() : '';
    const nextDefStanding = ALLOWED_STANDINGS.has(candDefStanding)
      ? candDefStanding
      : outcome.defense_standing;
    const candChalStanding =
      typeof parsed.challenge_standing === 'string' ? parsed.challenge_standing.trim().toUpperCase() : '';
    const nextChalStanding = ALLOWED_STANDINGS.has(candChalStanding)
      ? candChalStanding
      : outcome.challenge_standing;
    const nextDefConceded =
      Number.isInteger(parsed.conceded_links) && Number(parsed.conceded_links) >= 0
        ? Number(parsed.conceded_links)
        : outcome.conceded_links;
    const nextChalConceded =
      Number.isInteger(parsed.challenger_conceded_links) && Number(parsed.challenger_conceded_links) >= 0
        ? Number(parsed.challenger_conceded_links)
        : outcome.challenger_conceded_links;
    const anyFieldChanged =
      nextVerdict !== outcome.framework_verdict ||
      nextDefStanding !== outcome.defense_standing ||
      nextChalStanding !== outcome.challenge_standing ||
      nextDefConceded !== outcome.conceded_links ||
      nextChalConceded !== outcome.challenger_conceded_links;
    const nextEngineWord =
      typeof parsed.engine_result_word === 'string' && parsed.engine_result_word.trim()
        ? parsed.engine_result_word.trim().toUpperCase()
        : anyFieldChanged
          ? null
          : outcome.engine_result_word;
    const isZeroFailed = (s: string): boolean => s === 'SELF-SUPPORTED' || s === 'UNBROKEN' || s === 'UNPROVEN';
    const isAdverseAppealMove =
      nextDefConceded > outcome.conceded_links ||
      nextChalConceded > outcome.challenger_conceded_links ||
      (nextVerdict === 'BROKEN' && outcome.framework_verdict !== 'BROKEN') ||
      (!isZeroFailed(nextDefStanding) && isZeroFailed(outcome.defense_standing)) ||
      (!isZeroFailed(nextChalStanding) && isZeroFailed(outcome.challenge_standing));
    let appealBlockedByFourLayer = false;
    if (isAdverseAppealMove && fourLayerCheck) {
      const proofText = [
        typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
        ...rulings.filter(r => r.ruling === 'UPHELD').map(r => r.reason),
      ]
        .filter(Boolean)
        .join(' | ');
      const fl = fourLayerCheck(proofText);
      if (!fl.ok) {
        appealBlockedByFourLayer = true;
      }
    }

    if (!appealBlockedByFourLayer) {
      updated = {
        ...outcome,
        verdict_tag: nextVerdict,
        framework_verdict: nextVerdict,
        defense_standing: nextDefStanding,
        challenge_standing: nextChalStanding,
        conceded_links: nextDefConceded,
        challenger_conceded_links: nextChalConceded,
        engine_result_word: nextEngineWord,
        raw_text:
          typeof parsed.reasoning === 'string' && parsed.reasoning.trim()
            ? `${outcome.raw_text}\n\n[FACTUAL_APPEAL_UPDATE]\n${parsed.reasoning.trim()}`
            : outcome.raw_text,
      };
    }
  }

  const after = {
    framework_verdict: updated.framework_verdict,
    defense_standing: updated.defense_standing,
    challenge_standing: updated.challenge_standing,
    conceded_links: updated.conceded_links,
    challenger_conceded_links: updated.challenger_conceded_links,
  };

  const changedVerdict =
    before.framework_verdict !== after.framework_verdict ||
    before.defense_standing !== after.defense_standing ||
    before.challenge_standing !== after.challenge_standing ||
    before.conceded_links !== after.conceded_links ||
    before.challenger_conceded_links !== after.challenger_conceded_links;

  return {
    updated,
    result: {
      seat: outcome.seat,
      pre_filter: preFilter,
      llm_called: true,
      rulings,
      upheld_count: upheldCount,
      changed_verdict: changedVerdict,
      before,
      after,
    },
  };
}

export function listTranscriptRoundKeys(): readonly TranscriptRoundKey[] {
  return ALL_ROUND_KEYS;
}
