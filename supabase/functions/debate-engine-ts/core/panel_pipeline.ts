/**
 * Phase 6 Deterministic Panel Pipeline (Rev 50 v2 Parity, v0.9.0).
 *
 * Clean modular composition over existing battle-tested Rev 50 core/* and handlers/* modules:
 * - runPanelPayloads: deterministic K-* audit chain + B7 + L2/unquoted footing + cross-seat check
 * - runCureEvaluate: Trim A + BB-7417 + B7 + WHICH HOLDS / opening prose / synthetic retraction sync
 * - runEnforcerAudit: K-S3 followup (Trim D-d1) + Judge Enforcer parsing + Retry/Resend detection
 * - runSendBackBuild / applySendBackReply: 60-cap prioritization, Trim D-d2, pkgRCD, stale K-C sync
 * - runRereadAndGate: E-REREAD + pkgDLU + dedupNotAppliedGateItems + gateEvaluateReply (pkgBNS)
 * - runAlternateMerge: conceded_split + enforcer_log >=2000-char dedup + alternates/drv_removed
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 */

import { challengerKeystoneHeld, evaluateOption1ChainSurvival } from './contracts.ts';
import { isPressListHeadingLine } from './press_list_heading.ts';
import { displaySeatName } from './model_display_names.ts';
import { isNonBreakingEnforcerLine, undecidedPressesFinalEnabled } from './undecided_presses.ts';
import {
  b7Diff,
  b7ScanZeroUnmetPresses,
  buildSyntheticRetractionLine,
  checkKTally,
  computeEffectivePremiseDenominator,
  countVoidPremisesForSide,
  enfLive,
  enfUncured,
  evaluateCureReplySubstance,
  evaluateTrialSkippedCureItem,
  extractMultilineCureBlocks,
  extractWhichHoldsSide,
  filterCurePromptItems,
  filterEnforcerFollowupRows,
  hasKeystoneOwnUnfootedEntry,
  isCureItemBlockingCorrectedCount,
  isSoftCureQuestion,
  kconReplyEngagesFlaggedPair,
  krulText,
  mergeRevisedTallyForCureCheck,
  parseRoundTally,
  reconcileStaleKcUncured,
  rewriteVerdictSummary,
  syncWhichHoldsAfterCure,
  type CureRuleItemLike,
  type DebateRoundsMap,
  type KTallyCheckOptions,
  type KTallyCheckResult,
  type KTallyViolation,
  type KsuSentenceUnit,
  type ParsedRoundTally,
  type RoundTallyEntry,
} from './cure.ts';
export {
  checkKTally,
  extractWhichHoldsSide,
  parseRoundTally,
  type KTallyCheckOptions,
  type KTallyCheckResult,
  type KTallyViolation,
  type ParsedRoundTally,
  type RoundTallyEntry,
} from './cure.ts';
import {
  extractChoiceText,
  parseEs2Replies,
  parseFourLayerWhy,
  type EnforcerItemMeta,
} from './enforcer_parse.ts';
import { listTranscriptRoundKeys } from './factual_appeal.ts';
import { givesWordOf, servedWordsOf } from './original_words.ts';
import { areDistinctNoVerseQuotes, coerceLinksToObject, enforcerLinksEverywhereEnabled, fourLayersRequired, isApocryphaKey, isSubstantiveLinkValue } from './readers_layers_rule.ts';
import {
  bnsRefuse,
  dedupNotAppliedGateItems,
  eLayGateCure2024,
  evaluateSck624Reply,
  gateEvaluateReply,
  gateForcedSegs2024,
  gateLineFor,
  gbEmit2024,
  isHardEvictingGateItem,
  isHardSck624Item,
  scanSck624SelfCheck,
  type BnsFactSpec,
  type GateItemSpec,
  type NotAppliedCandidate,
  type Sck624Item,
} from './gate.ts';
import {
  L3_MAX_VERSES,
  L3_MAX_VERSES_RULE,
  applyCureReplyEdits,
  auditPostRecomputeContradictions,
  checkL3VerseCap,
  checkL4TwoLayerFooting,
  checkStandingCountSync,
  checkSubstantiveL4Inference,
  expectedStandingForCount,
  extractCountedPremiseNumsFromLine,
  isPureStatedConcessionLine,
  isSubstantiveJudgeRewriteLine,
  layAllRulCards,
  parsePremiseToLinkMap,
  runDeterministicCureAudit,
  runRechk2024,
  scanPkgLayFourLayerProof,
  verifyL4RefBoundQuotesAgainstKjv,
  type DeterministicCureAuditOptions,
} from './panel_cure_audit.ts';
import { isR398UnprovenPrefixLine, scanR398UnprovenPress, type R398PressItem } from './r398.ts';
import { __RL, STAND } from './rl.ts';
import {
  checkEcwQuoteGrounded,
  classifySendBackEvictionTier,
  disambiguateBarePremiseCardSide,
  ecwGateCheck,
  ecwKeep3,
  evaluateHoldUnaUnd,
  evaluateSendBackTransportFailure,
  extractAtIssueLines,
  filterSameVerdictEAns,
  formatB7MultiVerseTarget,
  formatRechkAuditTag,
  isSameGradeEnforcerDisagree,
  isSendBackSilenceExempt,
  isUndBroken,
  parseRetractedForcedLine,
  parseSendBackReply,
  parseSendBackTransportFailureStamp,
  prioritizeSendBackItems,
  prioritizeSendBackWithCompanions,
  rechk2024Pairs,
  resolvePremiseCardLinkId,
  rev590Hits,
  sbApply,
  scanEChainFootedMark,
  scanPkgOorCloseConcessions,
  scanPkgUnaLines,
  sendBackRecordLabel,
  shouldInjectAssumeSendBack,
  shouldSkipCollisionForCloseCon,
  sweepDuplicateGroundMarkersInText,
  syncAppliedPairMentions,
  syncDefenderKeystoneCard,
  syncKeystoneRulingCard,
  syncOpeningVerdictProse,
  syncResultTrailerLine,
  vp1Oor2024,
  type SendBackItemSpec,
  type SendBackQueueItemLike,
  type SendBackSilenceCheckItem,
} from './sendback.ts';
import { md5Hex } from './text_utils.ts';
import { isSeatNotCounted } from './verdict_ledger.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import {
  extractAcxItems,
  verifyAcxKeepQuote,
  type AcxEnvelopeInput,
} from '../handlers/sendback_extract.ts';
import type { EnforcerLogEntry, JudgeSeatOutcome, Rev45Flags } from '../orchestrator/types.ts';

const VALID_FRAMEWORK_VERDICTS = new Set(['HELD', 'PARTIAL', 'BROKEN']);

const PIPELINE_CAP_ONLY_RE =
  /(?:\b(?:L4\s+field\s+length\s+MAX\s+is\s+(?:130|240)\s+char|exceeds\s+(?:100|130|240|\d+)-character\s+maximum|exceeds\s+6-verse\s+maximum|6-verse\s+maximum)\b|\[L3\]\s+MAX\s+6\s+verses)/i;

function formatPipelineFourLayerReject(prefix: string, reason: string): string {
  const kind = PIPELINE_CAP_ONLY_RE.test(String(reason || ''))
    ? 'failed cap check (E-4L)'
    : 'failed four-layer check (E-4L)';
  return `${prefix} ${kind}: ${reason}`;
}

function extractFrameworkVerdictFromText(
  text: string,
  parsedTag: string | null | undefined,
  fallback: string,
): string {
  const clean = String(text || '').replace(/[*_`]+/g, '');
  const clauseM = clean.match(/^\s*CLAUSE\s*:\s*(BROKEN|PARTIAL|HELD)-\d+\b/im);
  if (clauseM) return clauseM[1].toUpperCase();
  const upperTag = String(parsedTag || '').trim().toUpperCase();
  if (VALID_FRAMEWORK_VERDICTS.has(upperTag)) return upperTag;
  const line1 = clean.split('\n').map(l => l.trim()).find(Boolean) || '';
  const leadM = line1.match(/^(BROKEN|PARTIAL|HELD)\b/);
  if (leadM) return leadM[1].toUpperCase();
  return fallback || 'HELD';
}

function extractPairGradesFromText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  // Wave BE (`BUG-TS52-2`): accept `--` / `\u2014` / `\u2013` separator alongside `:` / whitespace
  // so post-send-back rewrites like `D3 vs C5 -- UNDERDETERMINED;` parse cleanly into pkgRCD.
  const rx =
    /^(?:[-\u2022]|\d+[.)])?\s*(?:P\d+\s*[:.)-]?\s*)?(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?(?:[^:\n]*:\s*|\s*(?:--|\u2014|\u2013)\s*|\s+)(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i;
  for (const raw of String(text || '').split('\n')) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const m = clean.match(rx);
    if (!m) continue;
    const pair = m[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase();
    out[pair] = m[2].replace(/\s+/g, ' ').toUpperCase();
  }
  return out;
}

function syncOutcomeScalarsFromText(
  outcome: JudgeSeatOutcome,
  text: string,
  rounds?: DebateRoundsMap | null,
): JudgeSeatOutcome {
  const reparsed = runParseJudgment({
    seat: outcome.seat,
    raw_payload: text,
    rounds: rounds || null,
  });
  const s = reparsed.summary;
  const unwrapped = reparsed.unwrapped_text || krulText(text).T;

  // Parse STANDING / CONCEDED / RESULT directly via __RL.readLine on unwrapped text so
  // plain-text post-cure and post-send-back judgments never lose updated scalars.
  let lineDefStanding: string | null = null;
  let lineChalStanding: string | null = null;
  let lineDefConceded: number | null = null;
  let lineChalConceded: number | null = null;
  let lineResultWord: string | null = null;

  for (const rawLine of String(unwrapped || '').split('\n')) {
    const parsed = __RL.readLine(rawLine);
    if (!parsed.form || !parsed.f) continue;
    if (parsed.form === 'STANDING') {
      const side = String(parsed.f.side || '').toUpperCase();
      const stand = String(parsed.f.standing || '').toUpperCase();
      if (side === 'DEFENSE' && stand) lineDefStanding = stand;
      if (side === 'CHALLENGE' && stand) lineChalStanding = stand;
    } else if (parsed.form === 'CONCEDED') {
      const side = String(parsed.f.side || '').toUpperCase();
      const nVal = Number(parsed.f.n);
      if (Number.isInteger(nVal) && nVal >= 0) {
        if (side === 'DEFENDER') lineDefConceded = nVal;
        if (side === 'CHALLENGER') lineChalConceded = nVal;
      }
    } else if (parsed.form === 'RESULT') {
      const rw = String(parsed.f.result || '').toUpperCase();
      if (rw) lineResultWord = rw;
    }
  }

  const frameworkVerdict = extractFrameworkVerdictFromText(
    unwrapped,
    s.verdict_tag,
    outcome.framework_verdict,
  );
  const defStanding = lineDefStanding || s.defense_standing || outcome.defense_standing || '';
  const chalStanding = lineChalStanding || s.challenge_standing || outcome.challenge_standing || '';
  const defConceded =
    lineDefConceded !== null
      ? lineDefConceded
      : typeof s.conceded_links === 'number' && Number.isInteger(s.conceded_links)
        ? s.conceded_links
        : outcome.conceded_links;
  const chalConceded =
    lineChalConceded !== null
      ? lineChalConceded
      : typeof s.challenger_conceded_links === 'number' && Number.isInteger(s.challenger_conceded_links)
        ? s.challenger_conceded_links
        : outcome.challenger_conceded_links;
  const engineWord = lineResultWord || s.engine_result_word || outcome.engine_result_word || null;
  return {
    ...outcome,
    raw_text: text,
    verdict_tag: frameworkVerdict,
    framework_verdict: frameworkVerdict,
    defense_standing: defStanding,
    challenge_standing: chalStanding,
    conceded_links: defConceded,
    challenger_conceded_links: chalConceded,
    engine_result_word: engineWord,
    conceded_split: {
      defender_conceded: defConceded,
      challenger_conceded: chalConceded,
    },
  };
}

export interface PanelPayloadAuditResult {
  outcome: JudgeSeatOutcome;
  audit_marks: string[];
  b7_hits: number;
  l2_unbound: number;
  initial_uncured: number;
  live_count?: number;
  trial_count?: number;
}

/**
 * Runs deterministic Panel Payloads checks on a single judge outcome (`NEW-TS1-1`):
 * parses legacy/structured fields, runs the full LIVE + TRIAL `K-*` cure audit chain
 * (`K-B`, `K-C`, `K-SC`, `K-SU`, `K-FCR3`, `K-G1/4/6/7/8`, `K-F`, `K-V`, `K-CON`, `K-S3`,
 * `K-U`, `E-B7`, plus TRIAL `K-LB`, `K-L2`, `K-RUL`, `K-KJV`, `K-CMT`, `K-P`, `K-R`),
 * preserves any pre-existing drv_items, and computes initial drv_uncured via `enfUncured`.
 */
export function runPanelPayloadsForSeat(
  outcome: JudgeSeatOutcome,
  rounds: DebateRoundsMap,
  auditOpts?: Omit<DeterministicCureAuditOptions, 'rounds'>,
): PanelPayloadAuditResult {
  const parsed = runParseJudgment({
    seat: outcome.seat,
    raw_payload: outcome.raw_text,
    rounds,
  });
  const audit = runDeterministicCureAudit(outcome.raw_text, {
    rounds,
    ...(auditOpts || {}),
  });
  const existingItems: CureRuleItemLike[] = Array.isArray(outcome.drv_items)
    ? outcome.drv_items.map(x => ({ ...x }))
    : [];

  for (const item of audit.items) {
    const dup = existingItems.some(
      x =>
        String(x.rule || '') === String(item.rule || '') &&
        String(x.link || '') === String(item.link || '') &&
        String(x.line || '').slice(0, 80) === String(item.line || '').slice(0, 80),
    );
    if (!dup) {
      existingItems.push({ ...item });
    }
  }

  const auditMarks: string[] = [...(outcome.audit_marks || [])];
  for (const mk of audit.marks) {
    if (!auditMarks.includes(mk)) auditMarks.push(mk);
  }
  // Wave M v2 (`WALL-15093 G4/G6`): deterministic K-TALLY check (zero model call; requires
  // ROUND TALLY on live v0.22.0 judgments unless allowMissingRoundTally=true for legacy replay;
  // non-evicting via SOFT_CURE_QUESTION_RULES).
  const kTallyRes = checkKTally(outcome.raw_text, {
    allowMissingForLegacy: auditOpts?.allowMissingRoundTally === true,
  });
  if (!kTallyRes.ok) {
    for (const v of kTallyRes.violations) {
      const dup = existingItems.some(
        x => String(x.rule || '') === 'K-TALLY' && String(x.link || '') === v.link,
      );
      if (!dup) {
        existingItems.push({
          rule: 'K-TALLY',
          side: 'JUDGE',
          link: v.link,
          line: v.line,
          why: v.why,
        });
      }
      const mk = `[AUDIT v50: DEBATE RULE VIOLATION (K-TALLY) -- ${v.link}: ${v.why}]`;
      if (!auditMarks.includes(mk)) auditMarks.push(mk);
    }
  }
  if (audit.b7_hits > 0 && !auditMarks.some(m => m.includes('E-B7 hits='))) {
    auditMarks.push(`[AUDIT v50: E-B7 hits=${audit.b7_hits}]`);
  }

  // Wave 2B/2C deterministic code-checked rows (pkgR398 only here; pkgOOR / E-OOR & E-CHAIN
  // run once in runEnforcerAudit to avoid duplicating E-OOR/E-CHAIN Send-Back items, P0-S3-4).
  const deterministicSb: Array<Record<string, unknown>> = [...(outcome.sb_items || [])];
  const activeRoundKeys = listTranscriptRoundKeys(rounds);
  if (activeRoundKeys.length > 0) {
    const unprovenList: R398PressItem[] = (auditOpts?.pressedWitnesses || [])
      .filter(pw => pw.status === 'UNPROVEN')
      .map(pw => ({
        side: pw.side,
        premise: pw.premise,
        verse_key: pw.ref,
        raw_ref: pw.ref,
      }));
    const r398Hits = scanR398UnprovenPress(outcome.raw_text, unprovenList);
    for (const h of r398Hits) {
      if (!auditMarks.includes(h.audit_tag)) auditMarks.push(h.audit_tag);
      const normH = String(h.line || '').replace(/[*_`]+/g, '').trim().toLowerCase();
      const dup = deterministicSb.some(
        x =>
          String(x.rule || '') === 'E-R398' &&
          String(x.line || '').replace(/[*_`]+/g, '').trim().toLowerCase() === normH,
      );
      if (!dup) {
        deterministicSb.push({
          sid: `S${deterministicSb.length + 1}`,
          rule: 'E-R398',
          r398: true,
          line: h.line,
          why: `UNPROVEN press (${h.verse_key}) graded ${h.grade} instead of UNPROVEN (ruling 398)`,
          four_layer_ok: false,
        });
      }
    }
  }

  const initialUncured = countNonHeldUncured(existingItems);
  const s = parsed.summary;
  const frameworkVerdict =
    outcome.framework_verdict ||
    extractFrameworkVerdictFromText(parsed.unwrapped_text || outcome.raw_text, s.verdict_tag, 'HELD');
  const defConceded = Number.isInteger(outcome.conceded_links)
    ? outcome.conceded_links
    : Number(s.conceded_links ?? 0);
  const chalConceded = Number.isInteger(outcome.challenger_conceded_links)
    ? outcome.challenger_conceded_links
    : Number(s.challenger_conceded_links ?? 0);

  const updated: JudgeSeatOutcome = {
    ...outcome,
    verdict_tag: frameworkVerdict,
    framework_verdict: frameworkVerdict,
    defense_standing: outcome.defense_standing || s.defense_standing || '',
    challenge_standing: outcome.challenge_standing || s.challenge_standing || '',
    conceded_links: defConceded,
    challenger_conceded_links: chalConceded,
    conceded_split: outcome.conceded_split ?? {
      defender_conceded: defConceded,
      challenger_conceded: chalConceded,
    },
    engine_result_word: outcome.engine_result_word ?? s.engine_result_word ?? null,
    drv_items: existingItems,
    drv_uncured: initialUncured,
    audit_marks: auditMarks,
    sb_items: deterministicSb.length > 0 ? deterministicSb : outcome.sb_items,
    verdict_raw_before_cure: outcome.verdict_raw_before_cure ?? outcome.raw_text,
  };

  return {
    outcome: updated,
    audit_marks: auditMarks,
    b7_hits: audit.b7_hits,
    l2_unbound: audit.l2_unbound,
    initial_uncured: initialUncured,
    live_count: audit.live_count,
    trial_count: audit.trial_count,
  };
}

export interface CureEvaluateResult {
  outcome: JudgeSeatOutcome;
  fum_needed: boolean;
  blocking_corrected_count: boolean;
  sync_notes: string[];
}

/**
 * Deterministic Panel Cure evaluator (Rev 50 parity):
 * - Applies Trim A trial-only skipping (filterCurePromptItems / evaluateTrialSkippedCureItem)
 * - Evaluates live items against judge cure reply
 * - Checks BB-7417 (isCureItemBlockingCorrectedCount exact LIB[1270]/LIB[1282] parity)
 * - Runs REV50-5a/5b/5c sync (retraction -- POINT: P<n>, WHICH HOLDS, opening verdict prose)
 */
function isHeldCureItem(item: { status?: string | null } | null | undefined): boolean {
  return String(item?.status || '').trim().toUpperCase() === 'HELD';
}

function countNonHeldUncured(items: Array<{ rule?: string | null; status?: string | null; silent?: boolean | null; trial_skipped?: boolean | null } | null | undefined> | null | undefined): number {
  return enfUncured((items || []).filter(x => !isHeldCureItem(x)));
}

export function runCureEvaluate(
  outcome: JudgeSeatOutcome,
  cureReplyText: string | null,
  flags: Pick<Rev45Flags, 'cure_trial_resend'>,
  rounds?: DebateRoundsMap | null,
  opts?: {
    sentenceUnits?: KsuSentenceUnit[] | null;
    kjvMap?: Map<string, string> | Record<string, string> | null;
  },
): CureEvaluateResult {
  const filtered = filterCurePromptItems(outcome.drv_items, flags.cure_trial_resend);
  const syncNotes: string[] = [];

  if (filtered.skipLlm || cureReplyText === null) {
    const graded = filtered.allItems.map(it => {
      if (String(it.status || '').toUpperCase() === 'HELD') {
        return { ...it, live: false, silent: false, status: 'HELD' as unknown as typeof it.status };
      }
      const short = evaluateTrialSkippedCureItem(it, flags.cure_trial_resend, filtered.liveItems.length);
      return short.handled ? { ...it, ...short } : it;
    });
    const uncured = countNonHeldUncured(graded);
    const blocking = graded.some(it => isCureItemBlockingCorrectedCount(it));
    return {
      outcome: {
        ...outcome,
        drv_items: graded,
        drv_uncured: uncured,
        cure_skipped_trial_only: filtered.trialOnlySkip,
        cure_llm_called: false,
        fum_called: false,
        removed: uncured > 0,
        removed_reason: uncured > 0 ? 'drv_uncured > 0' : null,
      },
      fum_needed: false,
      blocking_corrected_count: blocking,
      sync_notes: syncNotes,
    };
  }

  const reply = String(cureReplyText || '');

  // Full LIB[701..1311] Cure Check substance evaluation (`evaluateCureReplySubstance`)
  const substance = evaluateCureReplySubstance(filtered.allItems, reply, {
    cureTrialResend: flags.cure_trial_resend,
    rounds: rounds || null,
    sentenceUnits: opts?.sentenceUnits || null,
    originalJudgmentText: outcome.raw_text,
  });

  const replyLines = reply.split('\n').map(l => l.replace(/[*_`]+/g, '').trim()).filter(Boolean);
  const cureRoundsText = rounds ? Object.values(rounds).filter(Boolean).join('\n\n') : '';
  const graded = filtered.allItems.map((it, idx) => {
    if (String(it.status || '').toUpperCase() === 'HELD') {
      return { ...it, live: false, silent: false, status: 'HELD' as unknown as typeof it.status };
    }
    const sub = substance.items[idx];
    if (!sub) return it;
    if (sub.trial_skipped) {
      return {
        ...it,
        status: 'UNCURED' as const,
        why: sub.why,
        response_line: null,
        trial_skipped: true,
        silent: false,
      };
    }
    if (it.status === 'CURED') return it;
    let status = sub.status;
    let why = sub.why;
    // Wave AN (`BUG-R34-3`): never carry Cure 1's stale `it.response_line` onto a FUM
    // `"no written cure response"` audit row when `sub.response_line` is `null`.
    let respLine = sub.response_line ?? null;
    // Recognize explicit RETRACT <pair/link> lines (matching LIB[1548] synthetic retraction path;
    // P1-S3-4: reject negative phrasing like "I do not retract"; Wave AA BUG-TS23-8c: for K-CON,
    // require explicit reference to K-CON / CONTRADICTION / LINK <n> / <D|C><n> so an unrelated
    // RETRACT line never silently marks K-CON CURED without updating the verdict text).
    const NEG_RET_EARLY_RE = /\b(?:do\s+not|does\s+not|did\s+not|will\s+not|cannot|can't|won't|never|not|no)\s+retract(?:ed|ion)?\b/i;
    const ruleUpEarly = String(it.rule || '').toUpperCase();
    const layKindEarly = String((it as Record<string, unknown>).kind || '').toUpperCase();
    // Wave AN v4 (`WALL-15725 T2`): also include reasoned-retract rules `K-G1`, `K-G4`, `K-G7`, `K-C`
    // so bare `RETRACT` without round + quoted words/verse cannot bypass `evaluateCureReplySubstance` (`core/cure.ts:4014`).
    const forbidsBareRetractEarly =
      ['K-G6', 'K-G8', 'K-S3', 'K-L4LEN', 'K-AC-MISS', 'K-W', 'K-V', 'K-RUL', 'K-G1', 'K-G4', 'K-G7', 'K-C'].includes(
        ruleUpEarly,
      ) ||
      ((ruleUpEarly === 'K-LYR' || ruleUpEarly === 'E-LAY') &&
        ['RESULT', 'KEYSTONE', 'ADVERSE-AC', 'ADVERSE-PREM'].includes(layKindEarly));
    if (status !== 'CURED' && !forbidsBareRetractEarly && /\bRETRACT\b/i.test(reply)) {
      const linkTok = String(it.link || it.pair || '').trim().toLowerCase();
      const isKConRule = String(it.rule || '').toUpperCase() === 'K-CON';
      const kconNumM = linkTok.match(/\b(?:link\s+|[dc])(\d+)\b/i);
      const kconLinkTag = kconNumM
        ? `${/challenger/i.test(String(it.side || linkTok)) ? 'c' : 'd'}${kconNumM[1]}`
        : '';
      const retractLine = replyLines.find(ln => {
        if (!/\bRETRACT(?:ED)?\b/i.test(ln) || NEG_RET_EARLY_RE.test(ln) || /\bUNCURED\b/i.test(ln)) {
          return false;
        }
        const low = ln.toLowerCase();
        if (isKConRule) {
          // Wave AA v2 (`WALL-15483 F4`): a K-CON retraction MUST also quote/engage the flagged
          // EARLIER/CLOSING pair so an off-target retraction (Run 23 `81975`) stays UNCURED!
          const namesKcon =
            /\bk-con\b|\bcontradiction\b/i.test(low) ||
            (Boolean(linkTok) && low.includes(linkTok)) ||
            (Boolean(kconNumM) && new RegExp(`\\blink\\s+${kconNumM![1]}\\b`, 'i').test(low)) ||
            (Boolean(kconLinkTag) && new RegExp(`\\b${kconLinkTag}\\b`, 'i').test(low));
          return namesKcon && kconReplyEngagesFlaggedPair(it, ln);
        }
        return !linkTok || low.includes(linkTok);
      });
      if (retractLine) {
        // Wave AS (`WALL-15804` / `DEF-WAS-1`): `K-SC` retraction requires a concrete replacement KEYSTONE or RULING fix;
        // strip any leading `RETRACT(ED): <old KEYSTONE line>` echo so echoing the flagged line never self-cures.
        const isKscRule = String(it.rule || '').toUpperCase() === 'K-SC';
        const isUngroundedKeystoneBreak = /graded\s+(?:BROKEN|WITHDRAWN)\b/i.test(String(it.why || ''));
        const replyWithoutRetractEcho = reply.replace(
          /\bRETRACT(?:ED)?\s*(?::|--|\u2014|\u2013|-)?\s*KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:STANDS|BROKEN|WITHDRAWN)\b/gi,
          '',
        );
        const kscHasConcreteFix =
          !isKscRule ||
          (isUngroundedKeystoneBreak
            ? /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i.test(replyWithoutRetractEcho)
            : /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:BROKEN|WITHDRAWN)\b/i.test(replyWithoutRetractEcho) ||
              /\bRULING\s*(?:--|\u2014|\u2013|:)\s*[^\n]{0,48}\b(?:D\d+|keystone)\b[^\n]{0,48}\b(?:STANDS|BROKEN|WITHDRAWN)\b/i.test(
                replyWithoutRetractEcho,
              ) ||
              /\bCONCEDED\s+LINKS\s*:\s*\d+/i.test(replyWithoutRetractEcho));
        if (kscHasConcreteFix) {
          status = 'CURED';
          why = `retracted (${String(it.rule || 'K-B')})`;
          respLine = retractLine;
        }
      }
    }
    // Wave AC v3.1 (`DEF-WAC3-3`, `WALL-15510/15514`) + Wave AE v4 (`WALL-15551` F3): ALL
    // substantive Cure rewrites in EITHER direction (zero `K-TALLY`/`K-F` exemption) MUST carry
    // substantive four-layer proof; missing `kjvMap` or debate rounds FAILS CLOSED.
    let rejectedByE4l = false;
    let e4lMatchedRawLine: string | null = null;
    {
      let effectiveResp = respLine;
      if (!effectiveResp && replyLines.length > 0) {
        const linkKey = String(it.link || it.pair || '').trim().toLowerCase();
        const lineHeadM = String(it.line || '')
          .replace(/[*_`]+/g, '')
          .trim()
          .match(/^(DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|KEYSTONE|RESULT|CLAUSE|WHICH\s+HOLDS|D\d+\s+vs\.?\s+C\d+|FINAL|TALLY\s+TOTAL|RULING|PREMISES?|VERDICT)\b/i);
        const headTok = lineHeadM ? lineHeadM[1].replace(/\s+/g, ' ').toLowerCase() : '';
        effectiveResp =
          replyLines.find(ln => {
            const low = ln.toLowerCase();
            return (Boolean(linkKey) && low.includes(linkKey)) || (Boolean(headTok) && low.includes(headTok));
          }) ||
          (replyLines.length === 1 ? replyLines[0] : null);
      }
      if (effectiveResp) {
        // Wave AF (`BUG-R27-4L-2` / `WALL-15568` B5): extract full embedded collision / OOR / ruling
        // payload lines from combined multi-line cure blocks (e.g. `Item 1 \u2014 D1 vs C1 ... D1 vs C1 (Matthew 1:18): UNDERDETERMINED ...`)
        // AND handle bare `CHANGE TO <GRADE>` (with or without colon) after `Item N \u2014 ...` headers!
        const embeddedPayloadM = effectiveResp.match(
          /(?:^|\s)((?:D\d+\s+vs\.?\s+C\d+(?:\s*\([^)]*\))?\s*:\s*(?:UNDERDETERMINED|STANDS|HOLDS|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|LINK\s+BROKEN|BROKEN|SPLIT)\b|(?:Line\s*:\s*)?(?:DEFENDER|CHALLENGER)\s*\|\s*\[?(?:CR|DR)[1-4]\]?\s*\|)[\s\S]+)$/i,
        );
        const changeM = effectiveResp.match(/\bCHANGE\s+TO\s*:\s*([\s\S]+)$/i);
        const kChangeM = effectiveResp.match(
          /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*\s*K-[A-Z0-9-]+(?:\s*\([^)]*\))?\s*:\s*CHANGE(?:\s+TO)?\s*(?:--|:|\|\||\u2014|\u2013)\s*([\s\S]+)$/i,
        );
        const strippedPrefix = effectiveResp
          .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*\s*/i, '')
          .replace(/^(?:ITEM|SENDBACK)\s*#?\s*\d+\s*(?:\([^)]*\))?\s*(?::|\|\||--|\u2014|\u2013)?\s*/i, '')
          .replace(/^K-[A-Z0-9-]+(?:\s*\([^)]*\))?\s*(?::|\|\||--|\u2014|\u2013)?\s*/i, '')
          .replace(/^(?:CHANGE(?:\s+TO)?|RESTATED|CORRECTED|REVISED|CURED)(?:\s*\([^)]*\))?\s*(?::|\|\||--|\u2014|\u2013)?\s*/i, '')
          .trim();
        const candLine = embeddedPayloadM
          ? embeddedPayloadM[1].trim()
          : changeM
            ? changeM[1].trim()
            : kChangeM
              ? kChangeM[1].trim()
              : strippedPrefix;
        const isRetraction = /^\s*(?:RETRACTED|WITHDRAWN)\b/i.test(candLine);
        const isKL4Len = String(it.rule || '').toUpperCase() === 'K-L4LEN';
        const isKAcMiss = String(it.rule || '').toUpperCase() === 'K-AC-MISS';
        const isSubstantiveCure =
          !isRetraction &&
          !isKAcMiss &&
          (isKL4Len ||
            isSubstantiveJudgeRewriteLine(candLine) ||
            (String(it.rule || '').toUpperCase() === 'K-S3' && /\bTOUCHES\s+NO\s+LINK\b/i.test(effectiveResp)));
        let computedFourLayerOk: boolean | undefined;
        if (isSubstantiveCure) {
          // Wave AJ (`W-AJ-2`, Run 31 `grok K-F id=85457`): never let `embeddedPayloadM` (or
          // `changeM`/`kChangeM`) slice off a valid `[L1]..[L4]` proof block placed before a
          // trailing `D<n> vs C<m>: <GRADE>` summary line within the same matched cure item.
          const countLayerTags = (s: string): number =>
            (['[L1]', '[L2]', '[L3]', '[L4]'] as const).filter(t => s.toUpperCase().includes(t)).length;
          let e4lSubject =
            countLayerTags(effectiveResp) > countLayerTags(candLine)
              ? embeddedPayloadM && typeof embeddedPayloadM.index === 'number' && embeddedPayloadM.index > 0
                ? effectiveResp.slice(0, embeddedPayloadM.index).trim()
                : effectiveResp
              : candLine;
          // Wave AJ v3 (`F3`): K-L4LEN runs inside the layers ruling. When the judge keeps its own
          // `[L1]`-`[L3]` and sends only the trimmed `[L4]` in its reply, combine the original line's
          // `[L1]`-`[L3]` footing with the judge's trimmed `[L4]` and validate dynamically via
          // `checkEnforcerFourLayerSubstance` (if <2 lower layers or E-4L fails, hold as ordinary E-4L!).
          if (isKL4Len && !/\[L1\]/i.test(e4lSubject)) {
            const origLine = String(it.line || '').trim();
            if (origLine) {
              const merged = applyCureReplyEdits(origLine, effectiveResp, [
                { ...it, status: 'CURED', response_line: effectiveResp },
              ]);
              e4lSubject = merged.applied_count > 0 ? merged.text : `${origLine} | ${effectiveResp}`;
            }
          }
          const fl =
            opts?.kjvMap && cureRoundsText
              ? checkEnforcerFourLayerSubstance(
                  e4lSubject,
                  isKL4Len ? 'K-L4LEN' : 'E-LAY',
                  cureRoundsText,
                  opts.kjvMap,
                  { verdict: 'DISAGREE', flaggedLine: String(it.line || '') },
                )
              : {
                  ok: false,
                  reason: 'ENFORCER HELD (E-4L): kjvMap or roundsText absent (fail-closed)',
                };
          computedFourLayerOk = fl.ok;
          if (!fl.ok) {
            if (status === 'CURED') {
              status = 'UNCURED';
              why = formatPipelineFourLayerReject('Cure rewrite', fl.reason);
            }
            rejectedByE4l = true;
            e4lMatchedRawLine = effectiveResp;
          }
        }
        return {
          ...it,
          status,
          why,
          response_line: respLine,
          silent: !reply.trim(),
          ...(computedFourLayerOk !== undefined ? { four_layer_ok: computedFourLayerOk } : {}),
          ...(rejectedByE4l ? { e4l_rejected: true, e4l_matched_line: e4lMatchedRawLine } : {}),
        };
      }
    }
    return {
      ...it,
      status,
      why,
      response_line: respLine,
      silent: !reply.trim(),
      ...(rejectedByE4l ? { e4l_rejected: true, e4l_matched_line: e4lMatchedRawLine } : {}),
    };
  });

  // Apply structured CHANGE TO / RESTATED / CORRECTED rewrites from cure reply (`NEW-TS1-1`).
  // Wave AA v2 (`WALL-15483 F1`) + Wave AC v3.1 (`DEF-WAC3-3`) + Wave AC v3.3 (`WALL-15518 X1`):
  // build `editableItems` directly from `graded` excluding ONLY `HELD`, `trial_skipped`,
  // `e4l_rejected`, and uncured `K-CON` items (preserving exact live `d385479` editability for
  // non-`K-CON`, non-`HELD`, non-`e4l_rejected` items) and strip markdown-normalized blocked lines.
  const normMdLine = (s: string): string => s.replace(/[*_`]+/g, '').trim();
  const blockedRespLines = new Set<string>();
  const editableItems: typeof graded = [];
  for (const g of graded) {
    const rec = g as { e4l_rejected?: boolean; e4l_matched_line?: string | null };
    const isKcon = String(g?.rule || '').toUpperCase() === 'K-CON';
    const eligible =
      !isHeldCureItem(g) &&
      !g.trial_skipped &&
      !rec.e4l_rejected &&
      (!isKcon || g.status === 'CURED');
    if (eligible) {
      editableItems.push(g);
    } else {
      if (g.response_line) blockedRespLines.add(normMdLine(String(g.response_line)));
      if (rec.e4l_matched_line) blockedRespLines.add(normMdLine(String(rec.e4l_matched_line)));
    }
  }
  const safeReplyForEdits =
    blockedRespLines.size > 0
      ? reply
          .split('\n')
          .filter(ln => !blockedRespLines.has(normMdLine(ln)))
          .join('\n')
      : reply;
  const editRes =
    editableItems.length > 0
      ? applyCureReplyEdits(outcome.raw_text, safeReplyForEdits, editableItems)
      : { text: outcome.raw_text, applied_count: 0, notes: [] as string[] };
  let updatedRaw = editRes.text;
  for (const n of editRes.notes) syncNotes.push(n);

  // Re-run K-RECHK (`LIB[613, 1562, 2451]`) on changed cure text: record newly introduced
  // violations as real cure items (E-RECHK / K-RECHK) instead of dead prose notes.
  const rechkAuditMarks: string[] = [];
  if (updatedRaw !== outcome.raw_text) {
    const rechkHits = runRechk2024(outcome.raw_text, updatedRaw, { rounds: rounds || {} });
    const pairFindings = rechk2024Pairs([[outcome.raw_text, updatedRaw, 'CURE']], rounds || {});
    const auditTag = formatRechkAuditTag(outcome.seat, pairFindings);
    if (auditTag) rechkAuditMarks.push(auditTag);
    for (const rh of rechkHits) {
      if (rh.status === 'NEW') {
        graded.push({
          rule: 'K-RECHK',
          link: rh.id,
          line: rh.line,
          why: `K-RECHK (${rh.rule}): ${rh.why}`,
          live: false,
          status: 'RECORD-ONLY',
          reason: `K-RECHK newly introduced on cure rewrite: ${rh.why}`,
        });
      }
    }
  }

  // Apply REV50-5b WHICH HOLDS sync + REV50-5c opening verdict prose sync on updated raw_text
  // Wave AU (`BUG-R41-1`): delegate directly to `syncWhichHoldsAfterCure` so both line-start and
  // inline `| WHICH HOLDS:` / `; WHICH HOLDS:` lines sync cleanly while preserving prefixes before `|`.
  const wh = syncWhichHoldsAfterCure(
    updatedRaw,
    outcome.framework_verdict,
    outcome.engine_result_word || null,
    false,
  );
  if (wh.changed && wh.old_line && wh.new_line) {
    updatedRaw = updatedRaw.replace(wh.old_line, wh.new_line);
    syncNotes.push(`WHICH HOLDS synced -> ${wh.want_side}`);
  }
  const openSync = syncOpeningVerdictProse(
    updatedRaw,
    outcome.framework_verdict,
    outcome.framework_verdict,
  );
  if (openSync.changed) {
    updatedRaw = openSync.text;
    syncNotes.push('Opening verdict summary prose synced');
  }

  // Apply REV50-5a synthetic retraction line ONLY for explicitly retracted collision pair(s)
  // when at least one non-K-TALLY live item was cured (`WALL-15099 V1`: K-TALLY-only cures
  // can NEVER retract or mutate prior collision rulings).
  const hasNonTallyLive = graded.some(
    it => !isHeldCureItem(it) && !it.trial_skipped && String(it?.rule || '').toUpperCase() !== 'K-TALLY',
  );
  const retractedPairs = new Set<string>();
  const NEG_RETRACT_RE = /\b(?:do\s+not|does\s+not|did\s+not|will\s+not|cannot|can't|won't|never|not|no)\s+retract(?:ed|ion)?\b/i;
  const normRetPair = (raw: string): string | null => {
    const m = String(raw || '').match(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    return m ? `${m[1].toUpperCase()} vs ${m[2].toUpperCase()}` : null;
  };
  const uncuredPairs = new Set<string>();
  for (const g of graded) {
    if (isHeldCureItem(g) || g.trial_skipped) continue;
    const p = normRetPair(String(g.link || g.pair || ''));
    if (!p) continue;
    if (g.status === 'CURED') {
      // Wave AN v4 (`WALL-15725 T2`) + Wave AO (`BUG-R35-1`, Run 35 `qwen4max 88236`):
      // honor canonical `<RULE> (<pair>): RETRACTED ...` items accepted as CURED via retraction,
      // EXCEPT when the judge's cure line is a grounded substantive `CHANGE TO` rewrite carrying
      // `[L1]`/`GROUND:` whose prose merely mentions `RETRACTED` (e.g. `OPEN: ... FORCED line is RETRACTED`).
      const respStr = String(g.response_line || '');
      const isGroundedChangeRewrite =
        /\b(?:CHANGE(?:\s+TO)?|REGRADE)\s*(?:--|\u2014|\u2013|:)/i.test(respStr) &&
        /\bGROUND\s*:/i.test(respStr) &&
        /\[L1\]/i.test(respStr);
      if (/\bretract/i.test(String(g.why || '')) && !isGroundedChangeRewrite) {
        retractedPairs.add(p);
      }
    } else {
      uncuredPairs.add(p);
    }
  }
  // Wave AN v4.1 (`AN-10`): an UNCURED item on pair `p` blocks regex-level raw-text retraction
  // mutation even if another non-retract item on `p` (e.g. `K-L4LEN`) was CURED; genuine
  // retraction cures on `p` are already added directly to `retractedPairs` above.
  const canRetractPair = (p: string): boolean => !uncuredPairs.has(p);
  if (hasNonTallyLive) {
    for (const rawReplyLine of replyLines) {
      if (NEG_RETRACT_RE.test(rawReplyLine)) continue;
      const rlParsed = __RL.readLine(rawReplyLine);
      if (rlParsed.form === 'RETRACTED' && rlParsed.f?.pair) {
        const pNorm = normRetPair(String(rlParsed.f.pair));
        if (pNorm && canRetractPair(pNorm)) retractedPairs.add(pNorm);
        continue;
      }
      const posRet = rawReplyLine.match(
        /^(?:(?:CURED|ITEM\s*\d+|K-[A-Z0-9-]+)(?:\s*\([^)]*\))?\s*(?:--|:|\|\|)\s*)*RETRACT(?:ED)?\b[^\n]*?\b(D\d+)\s+vs\.?\s+(C\d+)\b/i,
      );
      if (posRet) {
        const pNorm = `${posRet[1].toUpperCase()} vs ${posRet[2].toUpperCase()}`;
        if (canRetractPair(pNorm)) retractedPairs.add(pNorm);
        continue;
      }
      const pfxRet = rawReplyLine.match(
        /^(?:(?:CURED|ITEM\s*\d+|K-[A-Z0-9-]+)\s*)*\(?\s*(D\d+)\s+vs\.?\s+(C\d+)\s*\)?\s*(?:--|:|\|\|)\s*(?:CURED\s*(?:--|:)\s*)?RETRACT(?:ED)?\b/i,
      );
      if (pfxRet) {
        const pNorm = `${pfxRet[1].toUpperCase()} vs ${pfxRet[2].toUpperCase()}`;
        if (canRetractPair(pNorm)) retractedPairs.add(pNorm);
      }
    }
    for (const blk of extractMultilineCureBlocks(reply)) {
      if (!blk.body || NEG_RETRACT_RE.test(blk.body)) continue;
      if (!/\bRETRACT(?:ED)?\b/i.test(blk.body)) continue;
      if (
        /\b(?:CHANGE(?:\s+TO)?|REGRADE)\s*(?:--|\u2014|\u2013|:)/i.test(blk.body) &&
        /\bGROUND\s*:/i.test(blk.body) &&
        /\[L1\]/i.test(blk.body)
      ) {
        continue;
      }
      const hdrPair = normRetPair(blk.header);
      if (hdrPair && canRetractPair(hdrPair)) {
        retractedPairs.add(hdrPair);
      }
    }
  }
  for (const targetPair of retractedPairs) {
    const pairPat = targetPair.replace(/\s+vs\s+/i, '\\s+vs\\.?\\s+');
    const pointRx = new RegExp(`^(${pairPat}[^\\n]*--\\s*POINT:\\s*P\\d+[^\\n]*)$`, 'im');
    const pointLine = updatedRaw.match(pointRx);
    if (pointLine) {
      const origPointLine = String(outcome.raw_text || '').match(pointRx);
      const alreadyRewrittenGrounded = Boolean(
        origPointLine &&
          origPointLine[1] !== pointLine[1] &&
          /:\s*(?:UNDERDETERMINED|STANDS|WITHDRAWN)\b/i.test(pointLine[1]) &&
          /\bGROUND\s*:/i.test(pointLine[1]) &&
          /\[L1\]/i.test(pointLine[1]) &&
          !/retracted\s+(?:in\s+the|during)\s+cure/i.test(pointLine[1]),
      );
      if (alreadyRewrittenGrounded) {
        syncNotes.push(`Grounded cure rewrite preserved for ${targetPair} (synthetic retraction stub skipped)`);
        continue;
      }
      const syn = buildSyntheticRetractionLine(pointLine[1], targetPair, 'UNDERDETERMINED', {
        reason: 'retracted during cure',
      });
      updatedRaw = updatedRaw.replace(pointLine[1], syn);
      syncNotes.push(`Retraction applied for ${targetPair} with POINT token (${syn.slice(0, 60)})`);
    }
  }

  // Wave AS (`BUG-R39-3`, Run 39 `spark 1487` & `WALL-15805` item 5): whenever cure modified
  // `COLLISION POINTS` or `CONCEDED LINKS`, run `syncPostSendBackJudgmentLines` so derived `RULING`
  // cards, `LINK TALLY` (`P1..Pn`), `TALLY TOTAL`, `CLAUSE`, `STANDING`, `RESULT`, `WHICH HOLDS`,
  // and `FINAL` stay 100% synced with the cured judgment text BEFORE scalar re-parsing.
  if (updatedRaw !== outcome.raw_text) {
    const beforeGrades = extractPairGradesFromText(outcome.raw_text);
    const afterGrades = extractPairGradesFromText(updatedRaw);
    const cureMovedPairs: Array<{ pair: string; old_grade: string; new_grade: string }> = [];
    for (const [pairKey, newG] of Object.entries(afterGrades)) {
      const oldG = beforeGrades[pairKey];
      if (oldG && oldG !== newG) {
        cureMovedPairs.push({ pair: pairKey, old_grade: oldG, new_grade: newG });
      }
    }
    const cureChangedAnswerChecks = collectChangedAnswerChecksBetweenTexts(outcome.raw_text, updatedRaw);
    const postCureSync = syncPostSendBackJudgmentLines(updatedRaw, {
      origVerdict: outcome.framework_verdict,
      syncStandingAndResult: true,
      hadSendBack: false,
      rounds: rounds || null,
      ...(cureMovedPairs.length > 0 ? { movedPairs: cureMovedPairs } : {}),
      ...(cureChangedAnswerChecks.length > 0 ? { changedAnswerChecks: cureChangedAnswerChecks } : {}),
    });
    if (postCureSync.text !== updatedRaw) {
      updatedRaw = postCureSync.text;
      syncNotes.push(`Post-cure derived lines synced (${postCureSync.updated_cards} update(s))`);
    }
  }

  // Re-parse scalars when cure modified judgment text and run LIB[1548] rewriteVerdictSummary
  let syncedOutcome =
    updatedRaw !== outcome.raw_text
      ? syncOutcomeScalarsFromText(outcome, updatedRaw, rounds || null)
      : { ...outcome, raw_text: updatedRaw };

  if (syncedOutcome.framework_verdict !== outcome.framework_verdict) {
    const sumRw = rewriteVerdictSummary(
      syncedOutcome.raw_text,
      outcome.framework_verdict,
      syncedOutcome.framework_verdict,
      false,
    );
    if (sumRw.changed) {
      syncedOutcome = { ...syncedOutcome, raw_text: sumRw.text };
      syncNotes.push(`Verdict summary rewritten ${outcome.framework_verdict} -> ${syncedOutcome.framework_verdict}`);
    }
  }

  const uncured = countNonHeldUncured(graded);
  const uncuredCureRules = [
    ...new Set(
      graded
        .filter(it => !it.trial_skipped && !isHeldCureItem(it) && countNonHeldUncured([it]) > 0)
        .map(it => String(it.rule || 'CURE').trim())
        .filter(Boolean),
    ),
  ];
  const blocking = graded.some(it => isCureItemBlockingCorrectedCount(it));
  const fumNeeded = graded.some(it => !it.trial_skipped && !isHeldCureItem(it) && countNonHeldUncured([it]) > 0 && !it.silent);

  return {
    outcome: {
      ...syncedOutcome,
      drv_items: graded,
      drv_uncured: uncured,
      cure_skipped_trial_only: false,
      cure_llm_called: true,
      fum_called: false,
      removed: uncured > 0,
      removed_reason:
        uncured > 0
          ? uncuredCureRules.length > 0
            ? `live cure item uncured [${uncuredCureRules.join(', ')}]`
            : 'live cure item uncured'
          : null,
      audit_marks: [...(outcome.audit_marks || []), ...rechkAuditMarks, ...syncNotes.map(n => `[AUDIT v50: ${n}]`)],
    },
    fum_needed: fumNeeded,
    blocking_corrected_count: blocking,
    sync_notes: syncNotes,
  };
}

export interface JudgeEnforcerExtractedItem {
  id: string;
  seat: string;
  rule: string;
  line: string;
  grade?: string;
  at_issue_lines?: string[];
  /** Wave AQ (`RULE E-PREM` per-premise split): exact physical `CONCEDED LINKS:` judgment line for collision-safe Send-Back grouping. */
  target_line?: string;
  /** Wave AQ (`RULE E-PREM` per-premise split): 1-based premise number graded by this item. */
  premise_num?: number;
}

export interface ParsedConcededPremiseEntry {
  side: 'DEFENDER' | 'CHALLENGER';
  premise_num: number;
  grade: 'COUNTED' | 'SPARED' | 'VOID' | '';
  clause: string;
  header_label: 'CONCEDED LINKS' | 'CHALLENGER CONCEDED LINKS';
  declared_count: number | null;
}

/**
 * Wave AQ (`RULE E-PREM` per-premise split + `WALL-15771` F1 fail-closed parity guard):
 * parse individual premise clauses from a `CONCEDED LINKS:` or `CHALLENGER CONCEDED LINKS:` line,
 * expanding grouped ranges (`Premises 1-5 are spared`), lists (`Premises 3, 4 and 5 counted`,
 * `Premises 1, 2, and 5 are spared`), and `Spared:` / `Counted:` section headers while deduplicating
 * follow-up explanation sentences per premise.
 *
 * Fail-closed (`F1`): NEVER defaults an undecided premise to `'COUNTED'`. When `enforceCountParity`
 * is true (default), returns `[]` whenever ANY premise has no decided grade OR the number of parsed
 * `COUNTED` premises disagrees with the declared integer `N` in `CONCEDED LINKS: <N>`, so
 * `extractJudgeEnforcerItems` safely falls back to emitting 1 whole-line `E-PREM` item.
 */
export function parseConcededLinksPerPremise(
  rawLine: string,
  opts?: { enforceCountParity?: boolean },
): ParsedConcededPremiseEntry[] {
  const enforceCountParity = opts?.enforceCountParity !== false;
  const clean = String(rawLine || '').replace(/[*_`]+/g, '').trim();
  const headM = clean.match(/^(CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS)\s*:\s*(\d+)?\s*(?:--|\u2014|\u2013|-|:)?\s*([\s\S]*)$/i);
  if (!headM) return [];
  const headerLabel = headM[1].replace(/\s+/g, ' ').toUpperCase() as 'CONCEDED LINKS' | 'CHALLENGER CONCEDED LINKS';
  const side: 'DEFENDER' | 'CHALLENGER' = headerLabel.startsWith('CHALLENGER') ? 'CHALLENGER' : 'DEFENDER';
  const declaredCount = headM[2] !== undefined ? Number(headM[2]) : null;
  const body = (headM[3] || '').trim();
  if (!body) return [];

  const expandPremiseNums = (numSpec: string): number[] => {
    const nums: number[] = [];
    // Wave AQ (`DEF-WAQ-4a`): support Oxford comma (`, and`, `, &`), plain `,`, `and`, `&`, and ranges (`1-5`, `4-6`, `1 to 5`)
    const rangeTokens = numSpec
      .split(/\s*(?:,\s*(?:and|&)\s*|,\s*|\s+(?:and|&)\s*)\s*/i)
      .map(s => s.trim())
      .filter(Boolean);
    for (const tok of rangeTokens) {
      const rm = tok.match(/^(\d+)\s*(?:-|\u2013|\u2014|\bto\b)\s*(\d+)$/i);
      if (rm) {
        const a = Number(rm[1]);
        const b = Number(rm[2]);
        if (a >= 1 && b >= a && b <= 20) {
          for (let k = a; k <= b; k++) nums.push(k);
        }
      } else {
        const sm = tok.match(/^(\d+)$/);
        if (sm) {
          const v = Number(sm[1]);
          if (v >= 1 && v <= 20) nums.push(v);
        }
      }
    }
    return [...new Set(nums)];
  };

  // Locate every `Premise <n>` / `Premises <list/range>` anchor in body (supporting Oxford comma + trailing ranges)
  const anchorRe =
    /\bPremises?\s+(\d+(?:\s*(?:-|\u2013|\u2014|\bto\b)\s*\d+)?(?:\s*(?:,\s*(?:and|&)\s*|,\s*|\s+(?:and|&)\s*)\d+(?:\s*(?:-|\u2013|\u2014|\bto\b)\s*\d+)?)*)/gi;
  const matches: Array<{ start: number; end: number; numSpec: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = anchorRe.exec(body)) !== null) {
    // Skip mid-quote references inside double quotes
    const before = body.slice(0, m.index);
    const quoteCount = (before.match(/"/g) || []).length;
    if (quoteCount % 2 === 1) continue;
    matches.push({ start: m.index, end: m.index + m[0].length, numSpec: m[1] });
  }
  if (matches.length === 0) return [];

  const byNum = new Map<number, { grade: 'COUNTED' | 'SPARED' | 'VOID' | ''; clause: string; isGrouped: boolean }>();
  let sectionMode: 'NONE' | 'SPARED' | 'COUNTED' = 'NONE';
  let pendingCoordinatedNums: number[] = [];
  let pendingCoordinatedStart = -1;

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const prevEnd = i === 0 ? 0 : matches[i - 1].end;
    const prefixBetween = body.slice(prevEnd, cur.start).trim();
    // Wave AQ (`DEF-WAQ-4b`): track BOTH `Spared:` and `Counted:`/`Conceded:`/`Unexhibited:` section headers
    if (/\bSpared(?:\s+and\s+not\s+counted)?\s*:\s*$/i.test(prefixBetween)) {
      sectionMode = 'SPARED';
    } else if (/\b(?:Counted|Conceded|Unexhibited)\s*:\s*$/i.test(prefixBetween)) {
      sectionMode = 'COUNTED';
    }

    const nextStart = i + 1 < matches.length ? matches[i + 1].start : body.length;
    let seg = body.slice(cur.start, nextStart).trim();
    // Trim trailing section header (`Spared:` / `Counted:` / `Conceded:` / `Unexhibited:`) belonging to the NEXT segment
    const trailingSectionHead = seg.match(
      /(?:[.;]\s*|\s+)(?:Spared(?:\s+and\s+not\s+counted)?|Counted|Conceded|Unexhibited)\s*:\s*$/i,
    );
    if (trailingSectionHead && trailingSectionHead.index !== undefined) {
      seg = seg.slice(0, trailingSectionHead.index).trim();
    }
    const nums = expandPremiseNums(cur.numSpec);
    if (nums.length === 0) continue;

    // Wave AQ (`DEF-WAQ-4c`): detect coordinated repeated-anchor lists like
    // `Premise 1, Premise 2, and Premise 5 are spared.` where leading anchors have only connector text
    // after the number, deferring grade assignment until the trailing shared predicate!
    const rawAfterNum = seg.slice(cur.end - cur.start).trim();
    if (i + 1 < matches.length && /^(?:,\s*(?:and|&)?|and|&)?$/i.test(rawAfterNum)) {
      if (pendingCoordinatedStart < 0) pendingCoordinatedStart = cur.start;
      for (const n of nums) pendingCoordinatedNums.push(n);
      continue;
    }

    seg = seg.replace(/[;,\s]+$/, '').trim();
    const effectiveNums =
      pendingCoordinatedNums.length > 0 ? [...new Set([...pendingCoordinatedNums, ...nums])] : nums;
    const effectiveClause =
      pendingCoordinatedStart >= 0
        ? body
            .slice(pendingCoordinatedStart, nextStart)
            .replace(/(?:[.;]\s*|\s+)(?:Spared(?:\s+and\s+not\s+counted)?|Counted|Conceded|Unexhibited)\s*:\s*$/i, '')
            .replace(/[;,\s]+$/, '')
            .trim()
        : seg;
    const isGrouped = effectiveNums.length > 1;
    pendingCoordinatedNums = [];
    pendingCoordinatedStart = -1;

    // Classify this segment's grade from its leading ruling wording (`WALL-15771` F1:
    // NEVER default undecided text to 'COUNTED'; recognize clear positive sparing phrasing like
    // `are footed and answered` / `is spared` / `not counted`, and leave undecided text as '').
    const afterNum = seg.slice(cur.end - cur.start).trim();
    const headWindow = afterNum.slice(0, 90);
    const explicitHeadRuling = afterNum.match(
      /^(?:\([^)]*\)\s*)?(?::|--|\u2014|\u2013)\s*(UNEXHIBITED|CONCEDED|COUNTED|SPARED|NOT\s+COUNTED|VOID)\b/i,
    );
    const positiveSparedRe =
      /\b(?:NOT\s+COUNTED|SPARED\s+AND\s+NOT\s+COUNTED|(?:ARE|IS)\s+(?:SPARED|FOOTED\s+AND\s+ANSWERED|EXHIBITED\s+AND\s+ANSWERED|EXHIBITED\s+AND\s+SPARED|HELD(?!\s+(?:(?:AS|TO\s+BE)\s+)?(?:CONCEDED|UNEXHIBITED|COUNTED|VOID|BROKEN|WITHDRAWN|UNFOOTED|UNANSWERED|FAILED)\b))|STANDS(?!\s+(?:(?:AS|TO\s+BE)\s+)?(?:CONCEDED|UNEXHIBITED|COUNTED|VOID|BROKEN|WITHDRAWN|UNFOOTED|UNANSWERED|FAILED)\b))\b/i;
    const negatedPositiveRe =
      /\b(?:(?:NOT|NO|NEVER|UN)\s*(?:SPARED|FOOTED|ANSWERED|HELD|STANDS)|(?:STANDS?|HELD)\s+(?:(?:AS|TO\s+BE)\s+)?(?:CONCEDED|UNEXHIBITED|COUNTED|VOID|BROKEN|WITHDRAWN|UNFOOTED|UNANSWERED|FAILED))\b/i;
    let grade: 'COUNTED' | 'SPARED' | 'VOID' | '';
    if (explicitHeadRuling) {
      const tok = explicitHeadRuling[1].replace(/\s+/g, ' ').toUpperCase();
      if (tok === 'VOID') grade = 'VOID';
      else if (tok === 'SPARED' || tok === 'NOT COUNTED') grade = 'SPARED';
      else grade = 'COUNTED';
    } else if (sectionMode === 'SPARED') {
      grade = 'SPARED';
    } else if (sectionMode === 'COUNTED') {
      if (/\bVOID\b/i.test(headWindow) && !/\bNOT\s+VOID\b/i.test(headWindow)) grade = 'VOID';
      else if (positiveSparedRe.test(headWindow) && !negatedPositiveRe.test(headWindow)) grade = 'SPARED';
      else grade = 'COUNTED';
    } else if (/\bVOID\b/i.test(headWindow) && !/\bNOT\s+VOID\b/i.test(headWindow)) {
      grade = 'VOID';
    } else if (
      (positiveSparedRe.test(headWindow) && !negatedPositiveRe.test(headWindow)) ||
      /^(?:\([^)]*\)\s*)?(?::|--|-|,)?\s*SPARED\b/i.test(headWindow) ||
      (/\bSPARED\b/i.test(headWindow.slice(0, 45)) && !/\bNOT\s+SPARED\b/i.test(headWindow.slice(0, 45)))
    ) {
      grade = 'SPARED';
    } else if (/\b(?:UNEXHIBITED|CONCEDED|COUNTED)\b/i.test(headWindow)) {
      grade = 'COUNTED';
    } else if (
      (/\b(?:SPARED|NOT\s+COUNTED)\b/i.test(afterNum) && !/\bNOT\s+SPARED\b/i.test(afterNum)) ||
      (positiveSparedRe.test(afterNum) && !negatedPositiveRe.test(afterNum))
    ) {
      grade = 'SPARED';
    } else if (
      declaredCount === 0 &&
      !negatedPositiveRe.test(headWindow) &&
      !/\b(?:NOT\s+SPARED|BROKEN|WITHDRAWN|UNFOOTED|UNANSWERED|FAILED)\b/i.test(headWindow)
    ) {
      grade = 'SPARED';
    } else {
      // Fail-closed (`WALL-15771` F1): never guess COUNTED when no explicit ruling word is present
      grade = '';
    }

    for (const n of effectiveNums) {
      const existing = byNum.get(n);
      if (!existing) {
        byNum.set(n, { grade, clause: effectiveClause, isGrouped });
      } else {
        // Wave AQ (`DEF-WAQ-4d`): preserve full clause when a same-premise prose re-mention occurred
        // mid-parenthesis (e.g. `Premise 2: UNEXHIBITED (Premise 2 did not answer Matt 1:16)`),
        // or attach follow-up explanation sentence to a short grouped summary without duplicating the item.
        const openParens = (existing.clause.match(/\(/g) || []).length;
        const closeParens = (existing.clause.match(/\)/g) || []).length;
        if (openParens > closeParens || /[(,:;-]$/.test(existing.clause)) {
          existing.clause = `${existing.clause}${existing.clause.endsWith('(') ? '' : ' '}${effectiveClause}`.trim();
        } else if (existing.isGrouped && effectiveClause && !existing.clause.includes(effectiveClause)) {
          existing.clause = `${existing.clause}; ${effectiveClause}`;
        }
      }
    }
  }

  const entries: ParsedConcededPremiseEntry[] = [...byNum.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([premise_num, info]) => ({
      side,
      premise_num,
      grade: info.grade,
      clause: info.clause.slice(0, 700),
      header_label: headerLabel,
      declared_count: declaredCount,
    }));

  // Fail-closed parity guard (`WALL-15771` F1): if any premise has an undecided grade OR the count of
  // parsed COUNTED premises disagrees with the declared integer `N`, return [] so the caller falls
  // back cleanly to 1 whole-line `E-PREM` item rather than inventing a grade the judge never wrote.
  if (enforceCountParity) {
    if (entries.some(e => e.grade === '')) return [];
    if (declaredCount !== null) {
      const countedTotal = entries.filter(e => e.grade === 'COUNTED').length;
      if (countedTotal !== declaredCount) return [];
    }
  }

  return entries;
}

/**
 * Wave AY (`Ruling 138`): deterministic Dual-`SELF-SUPPORTED` detector (`E-DSS` / `K-DSS`).
 * Parses live `DEFENSE STANDING:` and `CHALLENGE STANDING:` lines from unwrapped judgment text
 * first (matching `syncOutcomeScalarsFromText`), falling back to structured standings when absent.
 */
export function hasDualSelfSupportedStanding(
  rawText: unknown,
  fallbackDef?: string | null,
  fallbackChal?: string | null,
): boolean {
  const unwrapped = krulText(rawText).T;
  let lineDef: string | null = null;
  let lineChal: string | null = null;
  for (const rawLine of String(unwrapped || '').split('\n')) {
    const parsed = __RL.readLine(rawLine);
    if (!parsed.form || !parsed.f) continue;
    if (parsed.form === 'STANDING') {
      const side = String(parsed.f.side || '').toUpperCase();
      const stand = String(parsed.f.standing || '').toUpperCase();
      if (side === 'DEFENSE' && stand) lineDef = stand;
      if (side === 'CHALLENGE' && stand) lineChal = stand;
    }
  }
  const defStand = (lineDef || String(fallbackDef || '')).trim().toUpperCase();
  const chalStand = (lineChal || String(fallbackChal || '')).trim().toUpperCase();
  const isZeroFailedStanding = (s: string): boolean =>
    s === 'SELF-SUPPORTED' || s === 'UNBROKEN' || s === 'UNPROVEN';
  return isZeroFailedStanding(defStand) && isZeroFailedStanding(chalStand);
}

/**
 * Wave BH (`BUG-TS56-2` / `Ruling 176` / `Ruling 179`): parses a judge's first-read standing
 * (before Send-Back/Gate/pkgRCD) and formats a concise audit trail showing first-read -> overrides -> final.
 */
export function extractStandingSnapshotFromText(
  rawText: unknown,
  fallback?: {
    framework_verdict?: string | null;
    defense_standing?: string | null;
    challenge_standing?: string | null;
    conceded_links?: number | null;
    challenger_conceded_links?: number | null;
  } | null,
): {
  framework_verdict: string;
  defense_standing: string;
  challenge_standing: string;
  conceded_links: number;
  challenger_conceded_links: number;
} {
  const unwrapped = krulText(rawText).T;
  let verdict = String(fallback?.framework_verdict || '').trim().toUpperCase() || 'UNKNOWN';
  let defStand = String(fallback?.defense_standing || '').trim().toUpperCase() || 'UNKNOWN';
  let chalStand = String(fallback?.challenge_standing || '').trim().toUpperCase() || 'UNKNOWN';
  let defC = Number.isFinite(Number(fallback?.conceded_links)) ? Number(fallback?.conceded_links) : 0;
  let chalC = Number.isFinite(Number(fallback?.challenger_conceded_links))
    ? Number(fallback?.challenger_conceded_links)
    : 0;
  if (unwrapped.trim()) {
    const firstLine = unwrapped.split('\n').map(l => l.trim()).find(Boolean) || '';
    const vm = firstLine.replace(/[*_`]+/g, '').match(/^(HELD|PARTIAL|BROKEN)\b/i);
    if (vm) verdict = vm[1].toUpperCase();
    for (const rawLine of unwrapped.split('\n')) {
      const parsed = __RL.readLine(rawLine);
      if (parsed.form === 'STANDING' && parsed.f) {
        const side = String(parsed.f.side || '').toUpperCase();
        const stand = String(parsed.f.standing || '').toUpperCase();
        const cNum = Number(parsed.f.c);
        if (side === 'DEFENSE' && stand) {
          defStand = stand;
          if (Number.isFinite(cNum)) defC = cNum;
        }
        if (side === 'CHALLENGE' && stand) {
          chalStand = stand;
          if (Number.isFinite(cNum)) chalC = cNum;
        }
      } else if (parsed.form === 'CONCEDED' && parsed.f) {
        const side = String(parsed.f.side || '').toUpperCase();
        const nNum = Number(parsed.f.n);
        if (Number.isFinite(nNum)) {
          if (side === 'DEFENDER') defC = nNum;
          if (side === 'CHALLENGER') chalC = nNum;
        }
      }
    }
  }
  return {
    framework_verdict: verdict,
    defense_standing: defStand,
    challenge_standing: chalStand,
    conceded_links: defC,
    challenger_conceded_links: chalC,
  };
}

export function buildRuling176SeatTrail(
  outcome: Pick<
    JudgeSeatOutcome,
    | 'seat'
    | 'raw_text'
    | 'framework_verdict'
    | 'defense_standing'
    | 'challenge_standing'
    | 'conceded_links'
    | 'challenger_conceded_links'
    | 'verdict_raw_before_cure'
    | 'first_read_standing'
  > &
    Partial<Pick<JudgeSeatOutcome, 'api_model'>>,
  logs: EnforcerLogEntry[] = [],
): string {
  const firstRead =
    outcome.first_read_standing ||
    (outcome.verdict_raw_before_cure
      ? extractStandingSnapshotFromText(outcome.verdict_raw_before_cure, outcome)
      : {
          framework_verdict: outcome.framework_verdict,
          defense_standing: outcome.defense_standing,
          challenge_standing: outcome.challenge_standing,
          conceded_links: outcome.conceded_links,
          challenger_conceded_links: outcome.challenger_conceded_links,
        });
  const seatLogs = (logs || []).filter(l => l && l.seat === outcome.seat);
  const ruleCounts = new Map<string, number>();
  for (const l of seatLogs) {
    const st = String(l.cure_status || '').toUpperCase();
    const rule = String(l.rule || '').toUpperCase();
    if (!rule || rule === 'K-DSS' || rule === 'E-DSS') continue;
    if (
      (l.kind === 'enforcer_check' && st === 'DISAGREE') ||
      (l.kind === 'send_back' && (st === 'CURED' || st === 'APPLIED'))
    ) {
      const key = l.kind === 'send_back' ? `SB/${rule}` : rule;
      ruleCounts.set(key, (ruleCounts.get(key) || 0) + 1);
    }
  }
  const hasPkgRcd = /\(pkgRCD\)/i.test(String(outcome.raw_text || ''));
  const overrideParts = [...ruleCounts.entries()]
    .slice(0, 6)
    .map(([k, n]) => (n > 1 ? `${k}x${n}` : k));
  if (hasPkgRcd) overrideParts.push('pkgRCD');
  const normSt = (v: unknown): string => String(v || '').trim().toUpperCase() || 'NOT STORED';
  const firstStr = `${firstRead.framework_verdict} DEF ${normSt(firstRead.defense_standing)}(${firstRead.conceded_links})/CHAL ${normSt(firstRead.challenge_standing)}(${firstRead.challenger_conceded_links})`;
  const finalStr = `${outcome.framework_verdict} DEF ${normSt(outcome.defense_standing)}(${outcome.conceded_links})/CHAL ${normSt(outcome.challenge_standing)}(${outcome.challenger_conceded_links})`;
  const ovStr = overrideParts.length > 0 ? overrideParts.join(', ') : 'none';
  return `${displaySeatName(outcome.seat, outcome.api_model)}: first-read ${firstStr} -> overrides [${ovStr}] -> final ${finalStr}`;
}

/**
 * Wave AU (`v0.57.0`, `Ruling 127`): Enforcer rules stripped from Stage-1 premise/result
 * second-guessing across primary and alternate paths.
 */
export const RULING_127_STRIPPED_ENFORCER_RULES = new Set<string>(['E-PREM', 'E-HOLD', 'E-RES']);

/**
 * Extracts checkable Judge Enforcer items (`E-ANS`, `E-COL`, `E-KEY`, `E-TALLY`)
 * from seated judgments so stageEnforcers can run the real cached Judge Enforcer check
 * (`NEW-TS1-8`), respecting `LIB[2976]` unproven-prefix skipping (`isR398UnprovenPrefixLine`),
 * `pkgECB`/`pkgECS` closing-contradiction stamp guards (`shouldSkipCollisionForCloseCon`),
 * `BUG-45606-1` `AT ISSUE:` extraction (`extractAtIssueLines`), and Wave AU (`Ruling 127`)
 * stripping of `E-PREM`, `E-HOLD`, and `E-RES` premise/result second-guessing.
 */
export function extractJudgeEnforcerItems(
  outcomes: JudgeSeatOutcome[],
): JudgeEnforcerExtractedItem[] {
  const out: JudgeEnforcerExtractedItem[] = [];
  let seq = 0;
  for (const j of outcomes) {
    if (j.removed) continue;
    const raw = krulText(j.raw_text || '').T;
    const atIssueLines = extractAtIssueLines(j.raw_text || '');
    for (const rawLine of raw.split('\n')) {
      const ln = rawLine.trim();
      if (!ln) continue;
      if (/^ANSWER CHECK\s*:/i.test(ln)) {
        if (isR398UnprovenPrefixLine(ln)) continue;
        const gm = ln.match(/--\s*(MEETS|MISSES|FAILS)\b/i);
        out.push({
          id: `S${++seq}.1`,
          seat: j.seat,
          rule: 'E-ANS',
          line: ln,
          grade: gm ? gm[1].toUpperCase() : undefined,
        });
      } else if (/^D\d+\s+vs\.?\s+C\d+\b/i.test(ln)) {
        if (shouldSkipCollisionForCloseCon(ln)) continue;
        const colGm = ln.match(
          /^D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)]*\))?[^:\n]*:\s*(?:WITHDRAWN\s+AFTER\s+AN\s+UNANSWERED\s+WITNESS\s*(?:--|\u2014|\u2013)\s*)?(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i,
        );
        out.push({
          id: `B${++seq}.1`,
          seat: j.seat,
          rule: 'E-COL',
          line: ln,
          grade: colGm ? colGm[1].replace(/\s+/g, ' ').toUpperCase() : undefined,
          at_issue_lines: atIssueLines,
        });
      } else if (/^KEYSTONE\s*:/i.test(ln)) {
        const keyGm = ln.match(/^KEYSTONE\s*:\s*(?:D\d+\s*(?:--|\u2014|\u2013|-|:)\s*)?(STANDS|BROKEN|WITHDRAWN)\b/i);
        out.push({
          id: `Z${++seq}.1`,
          seat: j.seat,
          rule: 'E-KEY',
          line: ln,
          grade: keyGm ? keyGm[1].toUpperCase() : undefined,
        });
      } else if (/^P\d+\s*(?:\(\s*D\d+\s+vs\.?\s+C\d+\s*\))?\s*:\s*(?:DEFENDER|CHALLENGER|SPLIT)(?=\s*(?:--|\u2014|\u2013|\||$))/i.test(ln)) {
        out.push({ id: `T${++seq}.1`, seat: j.seat, rule: 'E-TALLY', line: ln });
      }
    }
    // Wave AY (`Ruling 138`): emit 1 warm-cache `E-DSS` (`H<n>.1`, SOFT tier) alarm item when
    // both opposing sides are graded `SELF-SUPPORTED` on the same seat. Zero items on normal seats.
    if (hasDualSelfSupportedStanding(raw, j.defense_standing, j.challenge_standing)) {
      const summaryLines = raw
        .split('\n')
        .map(l => l.trim())
        .filter(l => {
          const c = l.replace(/[*_`]+/g, '').trim();
          return /^(?:DEFENSE\s+STANDING|CHALLENGE\s+STANDING|KEYSTONE|RESULT)\s*:/i.test(c);
        });
      const defSt = String(j.defense_standing || '').trim().toUpperCase() || 'NOT STORED';
      const chalSt = String(j.challenge_standing || '').trim().toUpperCase() || 'NOT STORED';
      const dssLine =
        summaryLines.length > 0
          ? summaryLines.join(' | ')
          : `DEFENSE STANDING: ${defSt} | CHALLENGE STANDING: ${chalSt}`;
      out.push({
        id: `H${++seq}.1`,
        seat: j.seat,
        rule: 'E-DSS',
        line: dssLine,
        grade: `DEFENSE ${defSt} / CHALLENGE ${chalSt}`,
        at_issue_lines: atIssueLines,
      });
    }
  }
  return out;
}

export interface EnforcerAuditResult {
  logs: EnforcerLogEntry[];
  disagreements: Array<{
    seat: string;
    id: string;
    rule: string;
    flagged_line: string;
    reason: string;
    right?: string;
    judge_grade?: string;
    ecw_held?: boolean;
    und?: { kind: 'E-HOLD-UND' | 'E-HOLD-UNA' };
    lay?: { kind: string; trial: boolean; link?: string };
    /** Wave AC v3 (`WALL-15510/15514`): MUST be true before any item may be sent to a judge. */
    four_layer_ok: boolean;
    /** Wave AQ (`RULE E-PREM` per-premise split): exact physical `CONCEDED LINKS:` judgment line. */
    target_line?: string;
    /** Wave AQ (`RULE E-PREM` per-premise split): 1-based premise number graded by this item. */
    premise_num?: number;
  }>;
  missing_ids: string[];
  unacknowledged_ids?: string[];
}

// ============================================================================
// Wave AC v3 (`v0.39.0`, `WALL-15510/15511/15514`): unified fail-closed four-layer substance validator
// ============================================================================

/** All Enforcer and Gate rules subject to substantive four-layer proof (`AGREE` and `DISAGREE` alike). */
export const ENFORCER_FOUR_LAYER_RULES: ReadonlySet<string> = new Set([
  'E-ANS',
  'E-COL',
  'E-PREM',
  'E-HOLD',
  'E-RES',
  'E-KEY',
  'E-TALLY',
  'E-REREAD',
  'E-SYN',
  'E-ASSUME',
  'E-PRESS',
  'E-CLOSECON',
  'K-S3',
  'E-HOLD-UNA',
  'E-HOLD-UND',
  'E-OOR',
  'E-CHAIN',
  'E-LAY',
  'E-R398',
  'E-GATE',
  'E-SCK',
  'E-RECHK',
  'K-G7',
  'K-CNT',
  'E-LATE-GATE',
  'E-VOID',
  'K-W',
  'E-GCA',
  'E-RTL',
  'E-WHL',
  'E-KSC',
  'E-CON',
  'E-APPLY',
  'E-GATE B7',
  'E-GATE B',
  'E-GATE M',
  'K-RECHK',
  'E-REVCLOSE',
  'E-DSS',
]);

export const ENFORCER_FOUR_LAYER_HOLD_PREFIX =
  'ENFORCER HELD (E-4L: lacks substantive [L1]+[L3]+[L4] from quoted record)';

export const ENFORCER_FOUR_LAYER_AGREE_HOLD_PREFIX =
  'ENFORCER HELD (E-4L-AGREE-HELD: AGREE lacks substantive [L1]+[L3]+[L4] from quoted record)';

export interface EnforcerFourLayerCheck {
  ok: boolean;
  exempt: boolean;
  missing: string[];
  reason: string;
}

const E4L_CANONICAL_BOOK_PAT = [
  '[12]\\s+(?:Chronicles|Chr|Corinthians|Cor|Esdras|Esd|Kings|Kgs|Maccabees|Macc|Peter|Pet|Samuel|Sam|Thessalonians|Thess|Timothy|Tim)',
  '[1-3]\\s+(?:John|Jn)',
  'Prayer of Azariah and the Song of the Three Jews',
  'Song of the Three (?:Holy )?Children',
  'Prayer of Azariah',
  'Sirach \\(Ecclesiasticus\\)',
  'Bel and the Dragon',
  'Letter of Jeremiah',
  'Epistle of Jeremy',
  'Prayer of Manass(?:eh|ah|es)',
  'Additions to Esther',
  'Wisdom of Solomon',
  'Song of Solomon',
  'Song of Songs',
  'Rest of Esther',
  'Ecclesiasticus',
  'Deuteronomy', 'Ecclesiastes', 'Lamentations', 'Philippians',
  'Colossians', 'Galatians', 'Ephesians', 'Leviticus', 'Nehemiah',
  'Revelation', 'Revelations', 'Zechariah', 'Zephaniah',
  'Habakkuk', 'Jeremiah', 'Proverbs', 'Canticles',
  'Ezekiel', 'Genesis', 'Hebrews', 'Malachi', 'Matthew', 'Numbers', 'Obadiah', 'Philemon', 'Susanna',
  'Baruch', 'Daniel', 'Esther', 'Exodus', 'Haggai', 'Isaiah', 'Joshua', 'Judges', 'Judith', 'Psalms?', 'Romans', 'Sirach', 'Wisdom',
  'Hosea', 'James', 'Jonah', 'Micah', 'Nahum', 'Titus', 'Tobit',
  'Acts', 'Amos', 'Ezra', 'Joel', 'John', 'Jude', 'Luke', 'Mark', 'Ruth',
  'Job',
  'Ecclus', 'Deut', 'Exod', 'Ezek', 'Josh', 'Judg', 'Matt', 'Obad', 'Phil', 'Prov', 'Zech', 'Zeph',
  'Eccl', 'Esth', 'Bar', 'Bel', 'Col', 'Dan', 'Eph', 'Gal', 'Gen', 'Hab', 'Hag', 'Heb', 'Hos', 'Isa',
  'Jas', 'Jdt', 'Jer', 'Lam', 'Lev', 'Mal', 'Mic', 'Nah', 'Neh', 'Num', 'Rev', 'Rom', 'Sir', 'Sus', 'Tob', 'Wis',
  'Ex', 'Jn', 'Lk', 'Mk', 'Mt', 'Ps',
].join('|');

const E4L_BOOK_ALIASES: Readonly<Record<string, string>> = {
  psalm: 'psalms',
  ps: 'psalms',
  'song of songs': 'song of solomon',
  canticles: 'song of solomon',
  sirach: 'sirach (ecclesiasticus)',
  sir: 'sirach (ecclesiasticus)',
  ecclesiasticus: 'sirach (ecclesiasticus)',
  ecclus: 'sirach (ecclesiasticus)',
  'wisdom of solomon': 'wisdom',
  wis: 'wisdom',
  revelations: 'revelation',
  rev: 'revelation',
  'prayer of manasseh': 'prayer of manassah',
  'prayer of manasses': 'prayer of manassah',
  'song of the three children': 'prayer of azariah and the song of the three jews',
  'song of the three holy children': 'prayer of azariah and the song of the three jews',
  'prayer of azariah': 'prayer of azariah and the song of the three jews',
  'additions to esther': 'rest of esther',
  'epistle of jeremy': 'letter of jeremiah',
  bel: 'bel and the dragon',
  sus: 'susanna',
  tob: 'tobit',
  jdt: 'judith',
  bar: 'baruch',
  mt: 'matthew',
  matt: 'matthew',
  mk: 'mark',
  lk: 'luke',
  jn: 'john',
  rom: 'romans',
  '1 cor': '1 corinthians',
  '2 cor': '2 corinthians',
  gal: 'galatians',
  eph: 'ephesians',
  phil: 'philippians',
  col: 'colossians',
  '1 thess': '1 thessalonians',
  '2 thess': '2 thessalonians',
  '1 tim': '1 timothy',
  '2 tim': '2 timothy',
  heb: 'hebrews',
  jas: 'james',
  '1 pet': '1 peter',
  '2 pet': '2 peter',
  '1 jn': '1 john',
  '2 jn': '2 john',
  '3 jn': '3 john',
  gen: 'genesis',
  ex: 'exodus',
  exod: 'exodus',
  lev: 'leviticus',
  num: 'numbers',
  deut: 'deuteronomy',
  josh: 'joshua',
  judg: 'judges',
  '1 sam': '1 samuel',
  '2 sam': '2 samuel',
  '1 kgs': '1 kings',
  '2 kgs': '2 kings',
  '1 chr': '1 chronicles',
  '2 chr': '2 chronicles',
  neh: 'nehemiah',
  esth: 'esther',
  prov: 'proverbs',
  eccl: 'ecclesiastes',
  isa: 'isaiah',
  jer: 'jeremiah',
  lam: 'lamentations',
  ezek: 'ezekiel',
  dan: 'daniel',
  hos: 'hosea',
  obad: 'obadiah',
  mic: 'micah',
  nah: 'nahum',
  hab: 'habakkuk',
  zeph: 'zephaniah',
  hag: 'haggai',
  zech: 'zechariah',
  mal: 'malachi',
  '1 esd': '1 esdras',
  '2 esd': '2 esdras',
  '1 macc': '1 maccabees',
  '2 macc': '2 maccabees',
};

const E4L_NUM_BOOK_NEXT_PAT =
  '(?:Chronicles|Corinthians|Esdras|John|Kings|Maccabees|Peter|Samuel|Thessalonians|Timothy)';

const E4L_VERSE_REF_RE = new RegExp(
  `(?<![A-Za-z0-9])(${E4L_CANONICAL_BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?((?:\\s*,\\s*\\d{1,3}(?!\\s*(?::|${E4L_NUM_BOOK_NEXT_PAT}\\b))(?:\\s*[-\\u2013]\\s*\\d{1,3})?)*)`,
  'gi',
);

const E4L_L2_STOPWORDS: ReadonlySet<string> = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'these', 'those', 'not', 'but', 'are', 'was',
  'were', 'been', 'being', 'have', 'has', 'had', 'does', 'did', 'will', 'would', 'shall', 'should',
  'can', 'could', 'may', 'might', 'must', 'into', 'onto', 'upon', 'over', 'under', 'only', 'also',
  'both', 'each', 'every', 'other', 'some', 'such', 'than', 'then', 'there', 'their', 'them', 'they',
  'here', 'where', 'when', 'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'same', 'own',
  'word', 'words', 'term', 'terms', 'phrase', 'clause', 'form', 'forms', 'root', 'stem',
  'greek', 'hebrew', 'aramaic', 'kjv', 'english', 'original', 'language', 'source',
  'verb', 'verbs', 'noun', 'nouns', 'participle', 'infinitive', 'aorist', 'passive', 'active',
  'present', 'future', 'perfect', 'imperfect', 'plural', 'singular', 'neuter', 'masculine', 'feminine',
  'gloss', 'glosses', 'lexicon', 'strong', 'strongs', 'number', 'numbered', 'entry', 'sheet',
  'mean', 'means', 'meaning', 'meant', 'sense', 'senses', 'read', 'reads', 'reading', 'carries',
  'carry', 'denotes', 'refers', 'names', 'states', 'says', 'said', 'uses', 'used', 'using',
  'text', 'verse', 'verses', 'passage', 'record', 'round', 'rounds', 'quoted', 'quote', 'cited',
  'shows', 'shown', 'proves', 'never', 'nothing', 'none', 'neither', 'either', 'without', 'within',
  'about', 'above', 'after', 'again', 'against', 'before', 'between', 'during', 'through',
  'whatever', 'whichever', 'however', 'something', 'anything', 'everything', 'always', 'still',
  'just', 'even', 'like', 'very', 'much', 'more', 'most', 'less', 'make', 'makes', 'made',
  'give', 'gives', 'given', 'take', 'takes', 'taken', 'come', 'comes', 'came', 'goes', 'went',
  'true', 'false', 'right', 'wrong', 'valid', 'invalid', 'clear', 'clearly', 'plain', 'plainly',
  'exact', 'exactly', 'literal', 'literally', 'actually', 'simply', 'merely', 'rather', 'cannot',
  'because', 'since', 'while', 'though', 'although', 'unless', 'until',
  'defender', 'challenger', 'judge', 'enforcer', 'link', 'premise', 'claim', 'grade',
  'in', 'of', 'to', 'as', 'at', 'by', 'is', 'on', 'or', 'be', 'no', 'so', 'it', 'an', 'up',
  'we', 'he', 'me', 'my', 'us', 'do', 'go', 'if', 'am',
]);

const E4L_CANON_DB_BOOKS: Readonly<Record<string, string>> = {
  '1 chronicles': '1 Chronicles', '1 corinthians': '1 Corinthians', '1 esdras': '1 Esdras',
  '1 john': '1 John', '1 kings': '1 Kings', '1 maccabees': '1 Maccabees', '1 peter': '1 Peter',
  '1 samuel': '1 Samuel', '1 thessalonians': '1 Thessalonians', '1 timothy': '1 Timothy',
  '2 chronicles': '2 Chronicles', '2 corinthians': '2 Corinthians', '2 esdras': '2 Esdras',
  '2 john': '2 John', '2 kings': '2 Kings', '2 maccabees': '2 Maccabees', '2 peter': '2 Peter',
  '2 samuel': '2 Samuel', '2 thessalonians': '2 Thessalonians', '2 timothy': '2 Timothy',
  '3 john': '3 John',
  acts: 'Acts', amos: 'Amos', baruch: 'Baruch', 'bel and the dragon': 'Bel and the Dragon',
  colossians: 'Colossians', daniel: 'Daniel', deuteronomy: 'Deuteronomy', ecclesiastes: 'Ecclesiastes',
  ephesians: 'Ephesians', esther: 'Esther', exodus: 'Exodus', ezekiel: 'Ezekiel', ezra: 'Ezra',
  galatians: 'Galatians', genesis: 'Genesis', habakkuk: 'Habakkuk', haggai: 'Haggai',
  hebrews: 'Hebrews', hosea: 'Hosea', isaiah: 'Isaiah', james: 'James', jeremiah: 'Jeremiah',
  job: 'Job', joel: 'Joel', john: 'John', jonah: 'Jonah', joshua: 'Joshua', jude: 'Jude',
  judges: 'Judges', judith: 'Judith', lamentations: 'Lamentations', 'letter of jeremiah': 'Letter of Jeremiah',
  leviticus: 'Leviticus', luke: 'Luke', malachi: 'Malachi', mark: 'Mark', matthew: 'Matthew',
  micah: 'Micah', nahum: 'Nahum', nehemiah: 'Nehemiah', numbers: 'Numbers', obadiah: 'Obadiah',
  philemon: 'Philemon', philippians: 'Philippians',
  'prayer of azariah and the song of the three jews': 'Prayer of Azariah and the Song of the Three Jews',
  'prayer of manassah': 'Prayer of Manassah', proverbs: 'Proverbs', psalms: 'Psalms',
  'rest of esther': 'Rest of Esther', revelation: 'Revelation', romans: 'Romans', ruth: 'Ruth',
  'sirach (ecclesiasticus)': 'Sirach (Ecclesiasticus)', 'song of solomon': 'Song of Solomon',
  susanna: 'Susanna', titus: 'Titus', tobit: 'Tobit', wisdom: 'Wisdom', zechariah: 'Zechariah',
  zephaniah: 'Zephaniah',
};

function e4lNormBook(raw: string): string {
  const low = String(raw || '').replace(/\s+/g, ' ').trim().toLowerCase();
  return E4L_BOOK_ALIASES[low] || low;
}

/**
 * Maps a raw book name or alias (e.g. `"Sirach"`, `"Ecclesiasticus"`, `"Psalm"`) to its exact
 * `public.kjv_verses` canonical book string (e.g. `"Sirach (Ecclesiasticus)"`, `"Psalms"`), or
 * returns `null` when unrecognized.
 */
export function e4lCanonDbBook(raw: string): string | null {
  const canon = e4lNormBook(raw);
  return E4L_CANON_DB_BOOKS[canon] || null;
}

export interface CanonicalKjvRefSpan {
  raw: string;
  start: number;
  end: number;
  book: string;
  chapter: number;
  canonicalExpr: string;
  refs: Array<{ book: string; chapter: number; verse: number; key: string }>;
}

/**
 * Extracts source-ordered canonical KJV reference spans (preserving raw source offsets,
 * abbreviated book names like `Matt 1:20` / `Rom 1:3`, and ranges like `Romans 1:3-4`)
 * so callers can match each citation span to its adjacent quotation accurately.
 */
export function extractCanonicalKjvRefSpans(text: string): CanonicalKjvRefSpan[] {
  const out: CanonicalKjvRefSpan[] = [];
  const src = String(text || '');
  if (!src) return out;
  E4L_VERSE_REF_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = E4L_VERSE_REF_RE.exec(src)) !== null) {
    const dbBook = e4lCanonDbBook(m[1]);
    if (!dbBook) continue;
    const ch = Number(m[2]);
    const vStart = Number(m[3]);
    const vEnd = m[4] ? Number(m[4]) : vStart;
    if (!Number.isInteger(ch) || ch < 1 || !Number.isInteger(vStart) || vStart < 1) continue;
    const refs: Array<{ book: string; chapter: number; verse: number; key: string }> = [];
    const seen = new Set<string>();
    const addVerse = (v: number): void => {
      if (!Number.isInteger(v) || v < 1) return;
      const key = `${dbBook.toLowerCase()} ${ch}:${v}`;
      if (seen.has(key)) return;
      seen.add(key);
      refs.push({ book: dbBook, chapter: ch, verse: v, key });
    };
    const hi = Math.min(vEnd, vStart + 30);
    for (let v = vStart; v <= hi; v++) addVerse(v);
    if (m[5]) {
      for (const tok of m[5].split(',')) {
        const rm = tok.trim().match(/^(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?$/);
        if (!rm) continue;
        const a = Number(rm[1]);
        const b = rm[2] ? Math.min(Number(rm[2]), a + 30) : a;
        for (let v = a; v <= b; v++) addVerse(v);
      }
    }
    if (refs.length === 0) continue;
    const tailMatch = m[0].match(/(\d{1,3}:\d{1,3}[\s\d,\-\u2013]*)$/);
    const tailSpec = tailMatch ? tailMatch[1].trim() : `${ch}:${vStart}`;
    out.push({
      raw: m[0],
      start: m.index,
      end: m.index + m[0].length,
      book: dbBook,
      chapter: ch,
      canonicalExpr: `${dbBook} ${tailSpec}`,
      refs,
    });
  }
  return out;
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`, `WALL-16031 3c`): extracts ALL canonical 80-book 1611 KJV +
 * Apocrypha `Book Ch:V` refs directly from arbitrary text (including untagged JSON strings,
 * expanding verse ranges `v1-v2` and comma lists `v1, v2`).
 */
export function extractAllCanonicalKjvRefs(
  text: string,
): Array<{ book: string; chapter: number; verse: number; key: string }> {
  const out: Array<{ book: string; chapter: number; verse: number; key: string }> = [];
  const seen = new Set<string>();
  const src = String(text || '');
  if (!src) return out;
  E4L_VERSE_REF_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = E4L_VERSE_REF_RE.exec(src)) !== null) {
    const dbBook = e4lCanonDbBook(m[1]);
    if (!dbBook) continue;
    const ch = Number(m[2]);
    const vStart = Number(m[3]);
    const vEnd = m[4] ? Number(m[4]) : vStart;
    const addVerse = (v: number): void => {
      if (!Number.isInteger(ch) || ch < 1 || !Number.isInteger(v) || v < 1) return;
      const key = `${dbBook.toLowerCase()} ${ch}:${v}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ book: dbBook, chapter: ch, verse: v, key });
    };
    const hi = Math.min(vEnd, vStart + 30);
    for (let v = vStart; v <= hi; v++) addVerse(v);
    if (m[5]) {
      for (const tok of m[5].split(',')) {
        const rm = tok.trim().match(/^(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?$/);
        if (!rm) continue;
        const a = Number(rm[1]);
        const b = rm[2] ? Math.min(Number(rm[2]), a + 30) : a;
        for (let v = a; v <= b; v++) addVerse(v);
      }
    }
  }
  return out;
}

/**
 * Normalizes a single 80-book 1611 KJV + Apocrypha reference to canonical lowercase `"<book> <ch>:<v>"`
 * (or `"<book> <ch>:<v1>-<v2>"` when a range is explicitly requested), returning `""` if unparseable.
 */
export function normalizeCanonicalKjvRef(raw: unknown): string {
  const refs = extractAllCanonicalKjvRefs(String(raw ?? ''));
  return refs.length > 0 ? refs[0].key : '';
}

/**
 * Extracts all canonical 1611 KJVA `Book Ch:V` references cited inside `[L1]` and `[L3]` segments
 * of an Enforcer or Reread reply (expanding ranges and comma lists), normalized to exact
 * `public.kjv_verses` canonical book names and lowercase lookup keys (`WALL-15016 V2`).
 */
export function extractFourLayerVerseRefs(
  replyText: string,
): Array<{ book: string; chapter: number; verse: number; key: string }> {
  const out: Array<{ book: string; chapter: number; verse: number; key: string }> = [];
  const seen = new Set<string>();
  const lines = String(replyText || '').split(/\r?\n/);
  for (const ln of lines) {
    if (!/\[L[134]\]/i.test(ln)) continue;
    const layers = parseFourLayerWhy(ln);
    const l4Segs = layers.l4Blocks && layers.l4Blocks.length > 0 ? layers.l4Blocks : layers.l4 ? [layers.l4] : [];
    const segs = [layers.l1 || '', ...layers.l3, ...l4Segs].filter(Boolean);
    for (const seg of segs) {
      for (const r of e4lRefs(seg)) {
        const dbBook = E4L_CANON_DB_BOOKS[r.canonBook];
        if (!dbBook) continue;
        const chapter = Number(r.ch);
        const verse = Number(r.v);
        if (!Number.isInteger(chapter) || !Number.isInteger(verse)) continue;
        const key = `${dbBook} ${chapter}:${verse}`.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ book: dbBook, chapter, verse, key });
      }
    }
  }
  return out;
}

function e4lFold(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201f\u2033]/g, '"')
    .replace(/[\[\]]/g, ' ')
    .replace(/[^a-z0-9':\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function e4lRefs(seg: string): Array<{ book: string; canonBook: string; ch: string; v: string; key: string }> {
  const out: Array<{ book: string; canonBook: string; ch: string; v: string; key: string }> = [];
  const seen = new Set<string>();
  const pushSpan = (book: string, canonBook: string, ch: string, v1: number, v2: number) => {
    const hi = v2 >= v1 && v2 - v1 <= 20 ? v2 : v1;
    for (let v = v1; v <= hi; v++) {
      const vs = String(v);
      const key = `${canonBook} ${ch}:${vs}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ book, canonBook, ch, v: vs, key });
    }
  };
  for (const m of String(seg || '').matchAll(E4L_VERSE_REF_RE)) {
    const book = m[1].replace(/\s+/g, ' ').trim();
    const canonBook = e4lNormBook(book);
    const ch = m[2];
    const v1 = Number(m[3]);
    const v2 = m[4] ? Number(m[4]) : v1;
    pushSpan(book, canonBook, ch, v1, v2);
    const tail = m[5] || '';
    if (tail) {
      for (const tm of tail.matchAll(/,\s*(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/g)) {
        const tv1 = Number(tm[1]);
        const tv2 = tm[2] ? Number(tm[2]) : tv1;
        pushSpan(book, canonBook, ch, tv1, tv2);
      }
    }
  }
  return out;
}

function e4lQuotes(seg: string): string[] {
  const s = String(seg || '');
  const pick = (re: RegExp) =>
    [...s.matchAll(re)].map(m => m[1].trim()).filter(q => q.split(/\s+/).filter(Boolean).length >= 2);
  // Double (straight or curly) quotes first; single quotes only when no double-quoted words exist,
  // so an apostrophe (`Strong's`) never pairs with a real quote mark.
  const dbl = pick(/["\u201c]([^"\u201c\u201d]{3,}?)["\u201d]/g);
  return dbl.length ? dbl : pick(/(?:^|[\s(:|])['\u2018]([^'\u2018\u2019]{3,}?)['\u2019](?=$|[\s),.;:|])/g);
}

/** A quote stands in the record when every ellipsis-separated part (folded) is a substring of it. */
function e4lQuoteInRecord(q: string, rtFold: string): boolean {
  const parts = String(q || '')
    .split(/\.{3}|\u2026/)
    .map(p => e4lFold(p))
    .filter(p => p.length > 0);
  return parts.length > 0 && parts.every(p => rtFold.includes(p));
}

function e4lLookupKjvMap(
  kjvMap: Map<string, string> | Record<string, string> | null | undefined,
  ref: { book: string; canonBook: string; ch: string; v: string },
): string | null {
  if (!kjvMap) return null;
  const titleCanon = ref.canonBook.replace(/(^|\s)([a-z])/g, (_, sp: string, ch: string) => `${sp}${ch.toUpperCase()}`);
  const cands = [
    `${ref.canonBook} ${ref.ch}:${ref.v}`,
    `${titleCanon} ${ref.ch}:${ref.v}`,
    `${ref.book} ${ref.ch}:${ref.v}`,
    `${ref.book.toLowerCase()} ${ref.ch}:${ref.v}`,
  ];
  if (ref.canonBook === 'psalms') {
    cands.push(`psalm ${ref.ch}:${ref.v}`, `Psalm ${ref.ch}:${ref.v}`);
  }
  if (kjvMap instanceof Map) {
    for (const c of cands) {
      const hit = kjvMap.get(c);
      if (hit) return hit;
    }
    const wantLow = new Set(cands.map(c => c.toLowerCase()));
    for (const [k, v] of kjvMap.entries()) {
      if (wantLow.has(String(k).toLowerCase()) && v) return v;
    }
    return null;
  }
  for (const c of cands) {
    const hit = kjvMap[c];
    if (hit) return hit;
  }
  const wantLow = new Set(cands.map(c => c.toLowerCase()));
  for (const [k, v] of Object.entries(kjvMap)) {
    if (wantLow.has(String(k).toLowerCase()) && v) return v;
  }
  return null;
}

export const E4L_L2_NA_SENTINEL_RE =
  /^(?:(?:not\s+laid(?:\s*(?:--|-|:|,|\().*)?)|(?:no\s+(?:lexical|greek|hebrew|greek\/hebrew|hebrew\/greek|source[- ]language|original[- ]language|word)\s+(?:point|term|word|issue|matter|dispute|change)?\s*(?:at\s+issue|is\s+at\s+issue|required|applicable|in\s+dispute|contested|pressed)?)|(?:none(?:\s+(?:at\s+issue|required|applicable))?)|(?:n\/a|na|not\s+applicable|not\s+at\s+issue|no\s+word\s+at\s+issue|no\s+lexical\s+issue))\.?$/i;

const E4L_HEB_GRK_TOKEN_RE = /[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]{2,}/g;

function e4lStripLexDiacritics(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7\u02bc\u02bb\u02be\u02bf'\u2019`]/g, '')
    .toLowerCase();
}

function e4lExtractLaidTransliterationMap(rt: string): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const s = String(rt || '');
  if (!s) return out;
  const record = (rawWord: string, strongs: string): void => {
    const norm = e4lStripLexDiacritics(rawWord.replace(/^-+|-+$/g, ''));
    if (norm.length < 2 || E4L_L2_STOPWORDS.has(norm)) return;
    const sn = strongs.toUpperCase();
    let set = out.get(norm);
    if (!set) {
      set = new Set<string>();
      out.set(norm, set);
    }
    set.add(sn);
  };
  // Pattern 1: Strong's number followed by a written/transliterated form on the same line:
  // e.g. `G2590 karpos:`, `G4690 (sperma)`, `G4690 (sperma, "seed")`, `G4690 *sperma*`,
  // `G4690 sperma ("seed")`, `G4690: sperma`. Excludes multi-word English glosses in parens
  // like `G1080 (to procreate)` or `G3751 (physical loins)` and never crosses newlines (`BUG-TS90-7`).
  const afterRe =
    /\b([GH]\d{1,5})\b(?:[ \t]*[:=-][ \t]*[*_]*([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,})[*_]*|[ \t]+\([ \t]*[*_]*([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,})[*_]*(?=[ \t]*[,):;])|[ \t]+[*_]+([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,})[*_]+|[ \t]+([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,})(?=[ \t]*[:(,)]))/gi;
  for (const m of s.matchAll(afterRe)) {
    record(m[2] || m[3] || m[4] || m[5] || '', m[1]);
  }
  // Pattern 2: unquoted written/transliterated form immediately before a Strong's number on the same line:
  // e.g. `*karpos* (G2590)`, `*karpos* G2590`, `(ginosko, G1097)`, `sperma (G4690)`, `zera', H2233`.
  // Requires explicit comma/paren punctuation or markdown emphasis (never bare prose like `beside G16`
  // or cross-newline `GRANTS\n\nG1`) and excludes quoted English glosses like `"seed" (G4690)` (`BUG-TS90-7`).
  const beforeRe =
    /(?<![A-Za-z0-9"\u201c])(?:[*_]*([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,})[*_]*(?![A-Za-z0-9"\u201d])(?:[ \t]*,[ \t]*|[ \t]*\([ \t]*)|[*_]+([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,})[*_]+(?![A-Za-z0-9"\u201d])[ \t]+)\b([GH]\d{1,5})\b/gi;
  for (const m of s.matchAll(beforeRe)) {
    record(m[1] || m[2] || '', m[3]);
  }
  return out;
}

function e4lExtractLaidTransliterations(rt: string): Set<string> {
  return new Set(e4lExtractLaidTransliterationMap(rt).keys());
}

function e4lClassifyL2Segment(
  seg: string,
  rt: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): { namesLexical: boolean; valid: boolean } {
  if (!seg) return { namesLexical: false, valid: false };
  const strongs = seg.match(/\b[GH]\d{1,5}\b/gi) || [];
  // DEF-WL-2(a): explicit Strong's citation must stand in roundsText (zero prose fallback on fabricated tags)
  if (strongs.length > 0) {
    return {
      namesLexical: true,
      valid: strongs.some(sn => new RegExp(`\\b${sn}\\b`, 'i').test(rt)),
    };
  }
  // F2 (`WALL-17891 #3`, `WALL-17895`, `WALL-17896 #2`): when no Strong's number is cited,
  // a word counts ONLY if it is in Hebrew or Greek script standing in `rt`, OR is the
  // transliterated/written form of a word laid with its Strong's number (`[GH]\d+`) in `rt`.
  const headPart =
    seg.split(/[:=]|--|\b(?:means?|denotes?|refers?\s+to|applies?\s+to|is\s+used|carries?)\b/i)[0] || seg;
  const hebGrkTokens = headPart.match(E4L_HEB_GRK_TOKEN_RE) || [];
  if (hebGrkTokens.length > 0) {
    const rtStrip = e4lStripLexDiacritics(rt);
    const matched = hebGrkTokens.some(tok => {
      const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (
        new RegExp(
          `(?<![\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff])${esc}(?![\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff])`,
          'i',
        ).test(rt)
      ) {
        return true;
      }
      const norm = e4lStripLexDiacritics(tok);
      if (norm.length < 2) return false;
      const escNorm = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(
        `(?<![\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff])${escNorm}(?![\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff])`,
        'i',
      ).test(rtStrip);
    });
    return { namesLexical: true, valid: matched };
  }
  const quotedLex = [
    ...headPart.matchAll(/["\u201c']([A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'-]{2,})["\u201d']/g),
  ]
    .map(m => e4lStripLexDiacritics(m[1].replace(/^['-]+|['-]+$/g, '')))
    .filter(w => w.length >= 2 && !E4L_L2_STOPWORDS.has(w));
  const bareTokens = (
    headPart.match(/[A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,}/g) ||
    []
  )
    .map(w => e4lStripLexDiacritics(w.replace(/^['-]+|['-]+$/g, '')))
    .filter(w => w.length >= 2 && !E4L_L2_STOPWORDS.has(w));
  const candidates = [...new Set([...quotedLex, ...bareTokens])];
  if (candidates.length === 0) return { namesLexical: false, valid: false };
  // WALL-17928 / WALL-17923 F1: a written form that is also a word of the KJV text (`kjvMap` values)
  // is NOT taken as a laid Hebrew/Greek word in `[L2]` (e.g. `"house"` when rounds print `"house (H1004)"`);
  // Strong's numbers and Hebrew/Greek script above remain treated as named regardless of adjacent English words.
  const kjvWords = new Set<string>();
  if (kjvMap) {
    const vals = kjvMap instanceof Map ? kjvMap.values() : Object.values(kjvMap);
    for (const vt of vals) {
      const toks = String(vt || '').match(/[A-Za-z]{2,}/g) || [];
      for (const t of toks) kjvWords.add(t.toLowerCase());
    }
  }
  const laidForms = e4lExtractLaidTransliterations(rt);
  if (candidates.some(tok => !kjvWords.has(tok) && laidForms.has(tok))) {
    return { namesLexical: true, valid: true };
  }
  // A word that is NAMED ("the word X", or X alone) and stands nowhere in the rounds is held, as before (`WL-B5b`, `WALL-17920`).
  if (!/^\W*(?:no|not|none)\b/i.test(headPart)) {
    const m = headPart.match(
      /\b(?:word|verb|noun|term)\s+["\u201c'*_]*([A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb'-]+)/i,
    );
    let w = e4lStripLexDiacritics((m || [])[1] || '');
    if (w.length < 2 || E4L_L2_STOPWORDS.has(w)) w = bareTokens.length === 1 ? bareTokens[0] : '';
    if (w && !new RegExp(`(?<![a-z])${w.replace(/[^a-z\u00e0-\u024f-]/g, '.')}(?![a-z])`).test(e4lStripLexDiacritics(rt))) {
      return { namesLexical: true, valid: false };
    }
  }
  return { namesLexical: false, valid: false };
}

function e4lQuotesMatchNamedVerse(
  quotes: string[],
  refs: Array<{ book: string; canonBook: string; ch: string; v: string; key: string }>,
  rtFold: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): { ok: boolean; mismatchNamedVerse: boolean; missingFromKjvMap: boolean } {
  if (!quotes.length) return { ok: false, mismatchNamedVerse: false, missingFromKjvMap: false };
  // WALL-15016 V2: FAIL CLOSED when kjvMap is absent or lacks the named verse(s) -- zero fallback to roundsText.
  if (!kjvMap) return { ok: false, mismatchNamedVerse: false, missingFromKjvMap: true };
  const kjvTexts: string[] = [];
  for (const r of refs) {
    const vt = e4lLookupKjvMap(kjvMap, r);
    if (vt) kjvTexts.push(vt);
  }
  if (kjvTexts.length === 0) {
    return { ok: false, mismatchNamedVerse: false, missingFromKjvMap: true };
  }
  // WALL-15016 V1: EVERY quoted span in [L1] and in the counted [L3] MUST stand in BOTH
  // that named verse's KJV text (joined across consecutive named verses for ranges like Matthew 1:24-25)
  // AND the debate record (`rtFold`).
  const namedFold = e4lFold(kjvTexts.join(' '));
  const allInNamedVerse = quotes.every(q => e4lQuoteInRecord(q, namedFold));
  if (!allInNamedVerse) return { ok: false, mismatchNamedVerse: true, missingFromKjvMap: false };
  const allInRecord = quotes.every(q => e4lQuoteInRecord(q, rtFold));
  return { ok: allInRecord, mismatchNamedVerse: false, missingFromKjvMap: false };
}

/**
 * Checks that an Enforcer DISAGREE reason proves its right grade in the four layers, from the quoted
 * debate record (`roundsText`) and KJV verse text (`kjvMap`), for either side alike (Rulings 382/383
 * neutral: no corpus text is used, only the debaters' own rounds and 1611 KJV text):
 * - `[L1]` names a canonical 1611 KJV `Book Ch:V` standing in the record and quotes exact KJV words
 *   (2+ words) standing in that named verse and in the record;
 * - `[L3]` names at least one distinct second canonical `Book Ch:V` standing in the record and quotes
 *   exact KJV words (2+ words) standing in that named verse and in the record (enforcing RULE ONE VERSE /
 *   Isaiah 28:10 -- no single-verse `[L1]+[L2]+[L4]` override, WALL-15010 G2 & G3);
 * - `[L2]` when present (word meaning at issue) is validated against the record (Strong's number when
 *   cited, or non-stopword lexical headword when no Strong's is cited);
 * - `[L4]` is a non-empty footed sentence (`L4 field length MAX is 130 char.`).
 * Rules outside `ENFORCER_FOUR_LAYER_RULES` are exempt (`ok: true, exempt: true`).
 */
export interface EnforcerFourLayerSubstanceOptions {
  /** Enforcer verdict (`AGREE` | `DISAGREE` | etc.); used for hold-prefix tagging. */
  verdict?: string;
  /** Optional flagged judge line being reviewed; triggers mandatory `[L2]` when a Greek/Hebrew/Strong's word is pressed. */
  flaggedLine?: string;
  /** Optional Enforcer `RIGHT:` grade (used to enforce `#25` equal `OPEN:` duty on `E-COL` `RIGHT: UNDERDETERMINED`). */
  right?: string | null;
  /** Opt-in `NO VERSE` support (`WALL-17884 #3(b)`): enabled ONLY by callers whose prompt allows `[L1] NO VERSE` (`E-SYN`). */
  allowNoVerse?: boolean;
}

// Wave AD v1 (`BUG-TS25-3` + `DEF-WAD1-2`): 100% topic-neutral word-at-issue detector.
// Requires `[L2]` on Hebrew Strong's (`H1..H99999`), Greek Strong's >= 31 (`G31..G99999`),
// `G1..G30` with Strong's/lexical context or parenthetical gloss `G12 (...)`, Greek/Hebrew Unicode,
// non-badge `[L2]`, or generic original-language lexical phrases -- NEVER on `LAYERS: [L1][L2][L3][L4]`
// tally badges or bare Gate/Grant IDs like `in G3` (`G1..G30` without lexical context).
const E4L_WORD_AT_ISSUE_RE =
  /\bH[1-9]\d{0,4}\b|\bG(?:[3-9]\d|[1-9]\d{2,4})\b|\bG(?:[1-9]|[12]\d|30)\s*\(|\b(?:Strong'?s?|Hebrew|Greek|Aramaic|lexicon|gloss)\b[^.\n]{0,40}\bG(?:[1-9]|[12]\d|30)\b|\bG(?:[1-9]|[12]\d|30)\b[^.\n]{0,30}\b(?:Strong'?s?|Hebrew|Greek|Aramaic|lexicon|gloss)\b|[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]|\[L2\]|\b(?:meaning\s+of\s+the\s+word|original\s+(?:Hebrew|Greek|Aramaic)|(?:Hebrew|Greek|Aramaic)\s+(?:word|verb|noun|term|phrase|preposition)|lexicon\s+gloss|Strong'?s?\s+number)\b/i;

function stripE4lLayerBadges(text: string): string {
  return String(text || '')
    .replace(/\bLAYERS\s*:\s*(?:\[L[1-4]\]\s*)+/gi, ' ')
    .replace(
      /\b(?:exhibits?|has|have|with|carry|carries)\s+\[L1\](?:\s*[,\/&]\s*|\s+and\s+)\[L2\](?:(?:\s*[,\/&]\s*|\s+and\s+)\[L[34]\])*/gi,
      ' ',
    );
}

/**
 * Unified fail-closed substantive four-layer validator (`WALL-15510/15511/15514`, Rulings 382/383 neutral):
 * - Covers BOTH `DISAGREE` and `AGREE` across ALL Enforcer and Gate rules in `ENFORCER_FOUR_LAYER_RULES`;
 * - Fails closed on empty `roundsText` or missing `kjvMap`;
 * - `[L1]`: 1 canonical 1611 KJV `Book Ch:V` standing in `roundsText` + quoted KJV words standing in BOTH that verse and `roundsText`;
 * - `[L2]`: validated against `roundsText` whenever present, AND REQUIRED whenever a Hebrew/Greek/Strong's word is pressed;
 * - `[L3]`: at least 1 distinct second canonical `Book Ch:V` standing in `roundsText` + quoted KJV words standing in BOTH that verse and `roundsText`;
 * - `[L4]`: substantive forward inference (`checkSubstantiveL4Inference`, rejecting bar-restating prose while preserving lawful Ruling 421 absence form).
 */
export function checkEnforcerFourLayerSubstance(
  why: string,
  _rule: string,
  roundsText: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
  opts?: EnforcerFourLayerSubstanceOptions,
): EnforcerFourLayerCheck {
  // Wave AC v3.1 (`DEF-WAC3-2`, `WALL-15510/15514`): ZERO silent unknown-rule exemption --
  // EVERY rule (including `E-APPLY S<n>`, `E-GATE B7`, `E-GATE B`, `E-GATE M`, `K-RECHK`,
  // `E-REVCLOSE`, etc.) fails closed on substantive four-layer validation.
  const verdictUp = String(opts?.verdict || 'DISAGREE').toUpperCase();
  const holdPrefix = (
    verdictUp === 'AGREE' ? ENFORCER_FOUR_LAYER_AGREE_HOLD_PREFIX : ENFORCER_FOUR_LAYER_HOLD_PREFIX
  ).replace('[L1]+[L3]', fourLayersRequired() ? '[L1]+[L2]+[L3]' : '[L1]+[L3]');
  const rt = String(roundsText || '');
  if (!rt.trim()) {
    const missing = ['roundsText absent (fail-closed)'];
    return {
      ok: false,
      exempt: false,
      missing,
      reason: `${holdPrefix}: ${missing.join('; ')}`,
    };
  }
  const rtFold = e4lFold(rt);
  const recordRefKeys = new Set(e4lRefs(rt).map(r => r.key));
  const layers = parseFourLayerWhy(why);
  const missing: string[] = [];

  // [L1]: a canonical verse in the record + quoted words standing in that named verse & the record
  // (or, ONLY when opt-in `opts.allowNoVerse === true` on `E-SYN`, `[L1] NO VERSE` with a `[CD]R[1-4]`
  // round tag + quoted words standing in the rounds, `WALL-17884 #3(b)`, `WALL-17897 #2`, `WALL-17900 #2`).
  const l1Keys = new Set<string>();
  const isNoVerseL1 =
    Boolean(opts?.allowNoVerse) &&
    !fourLayersRequired() &&
    layers.l1 !== null &&
    /^NO\s+VERSE\b/i.test(layers.l1.trim());
  let noVerseL1Quotes: string[] = [];
  if (layers.l1 === null || !layers.l1) {
    missing.push('[L1] absent');
  } else if (isNoVerseL1) {
    const hasRoundTag = /\[?[CD]R[1-4]\]?/i.test(layers.l1);
    const quotes = e4lQuotes(layers.l1);
    noVerseL1Quotes = quotes;
    if (!hasRoundTag) {
      missing.push('[L1] NO VERSE cites no round tag ([CR1]-[CR4] or [DR1]-[DR4])');
    }
    if (!quotes.length) {
      missing.push('[L1] NO VERSE quotes no words from the record');
    } else if (!quotes.every(q => e4lQuoteInRecord(q, rtFold))) {
      missing.push('[L1] NO VERSE quoted words do not stand in the record');
    }
  } else {
    const refs = e4lRefs(layers.l1);
    const distinctL1Keys = new Set(refs.map(r => r.key));
    const inRecRefs = refs.filter(r => recordRefKeys.has(r.key));
    if (!refs.length) missing.push('[L1] names no Book Ch:V');
    else if (distinctL1Keys.size > 1) {
      missing.push('[L1] carries multiple scriptures (keep 1 scripture in [L1] and move supporting verses to [L3])');
    } else if (!inRecRefs.length) {
      missing.push(`[L1] ${refs[0].book} ${refs[0].ch}:${refs[0].v} not in the record`);
    } else {
      for (const r of inRecRefs) l1Keys.add(r.key);
    }
    const quotes = e4lQuotes(layers.l1);
    if (!quotes.length) {
      missing.push('[L1] quotes no KJV words');
    } else {
      const qChk = e4lQuotesMatchNamedVerse(quotes, inRecRefs.length ? inRecRefs : refs, rtFold, kjvMap);
      if (!qChk.ok) {
        missing.push(
          qChk.missingFromKjvMap
            ? '[L1] named verse not loaded in kjvMap (fail-closed)'
            : qChk.mismatchNamedVerse
              ? '[L1] quoted words do not stand in the named KJV verse'
              : '[L1] quoted words do not stand in the record',
        );
      }
    }
  }

  // [L2]: explicit omitted sentinels (including `NOT LAID`, alone or with trailing reason) are
  // stripped BEFORE any word search (`WALL-17884 #3(a)`, `WALL-17887 #2`, `WALL-17891 #3`).
  // When no word is at issue, an `[L2]` that names no Strong's number, no Hebrew/Greek script,
  // and no laid transliterated form is read as LEFT OUT (not held, and not counted as a lower
  // layer); when a Hebrew/Greek or Strong's word IS at issue, any left-out or non-lexical `[L2]`
  // is HELD (`WALL-17895`, `WALL-17896 #2`).
  const nonEmptyL2 = layers.l2.filter(seg => Boolean(seg && seg.trim()));
  // With no layer to skip, [L2] is always shown; its word is laid in the rounds or stands on the served sheet.
  const l2Record = fourLayersRequired() ? [rt, ...[...l1Keys].map(servedWordsOf)].join('\n') : rt;
  const wordAtIssue =
    fourLayersRequired() ||
    E4L_WORD_AT_ISSUE_RE.test(stripE4lLayerBadges(String(opts?.flaggedLine || ''))) ||
    E4L_WORD_AT_ISSUE_RE.test(stripE4lLayerBadges(String(layers.l1 || ''))) ||
    E4L_WORD_AT_ISSUE_RE.test(stripE4lLayerBadges(String(layers.l4 || '')));
  const effectiveL2 = nonEmptyL2.filter(seg => !E4L_L2_NA_SENTINEL_RE.test(seg.trim()));
  let l2Valid = false;
  if (fourLayersRequired() && l1Keys.size > 0 && [...l1Keys].every(isApocryphaKey)) {
    // The record holds no original word of an Apocrypha verse: none is asked for.
  } else if (effectiveL2.length > 0) {
    const l2Checks = effectiveL2.map(seg => e4lClassifyL2Segment(seg, l2Record, kjvMap));
    l2Valid = l2Checks.some(c => c.valid);
    const l2NamedAnyLexical = l2Checks.some(c => c.namesLexical);
    if (!l2Valid) {
      if (l2NamedAnyLexical) {
        missing.push('[L2] cites no Strongs number or lexical term standing in the record');
      } else if (wordAtIssue) {
        missing.push(fourLayersRequired() ? '[L2] absent' : '[L2] absent when a Hebrew/Greek or Strongs word is at issue');
      }
    } else if (fourLayersRequired() && l1Keys.size > 0 && !givesWordOf(effectiveL2.join(' '), [...l1Keys])) {
      missing.push('[L2] gives no Hebrew or Greek word of the [L1] verse');
    }
  } else if (wordAtIssue) {
    missing.push(fourLayersRequired() ? '[L2] absent' : '[L2] absent when a Hebrew/Greek or Strongs word is at issue');
  }

  // [L3]: REQUIRED distinct second canonical Book Ch:V standing in the record + quoted KJV words
  // standing in that named verse & the record (WALL-15010 G2/G3, WALL-15016 V1/V2).
  // Under opt-in `allowNoVerse` (`E-SYN` `[L1] NO VERSE`, `WALL-17897 #2`, `WALL-17900 #2`), `[L3]`
  // is REQUIRED and must carry EITHER a supporting KJV verse (no round tag needed) OR other quoted
  // words of the record with their round tag that are distinct from `[L1]` (not identical or substring).
  const E4L_L3_NO_VERSE_NA_RE =
    /^(?:no\s+verse(?:\s*(?:--|-|:|,|\().*)?|not\s+laid(?:\s*(?:--|-|:|,|\().*)?|none|n\/a|na|not\s+applicable)\.?$/i;
  const rawNonEmptyL3 = layers.l3.filter(seg => Boolean(seg && seg.trim()));
  const nonEmptyL3 = isNoVerseL1
    ? rawNonEmptyL3.filter(seg => !E4L_L3_NO_VERSE_NA_RE.test(seg.trim()))
    : rawNonEmptyL3;
  const matchedL3Keys = new Set<string>();
  const verifiedL3Segs: string[] = [];
  if (nonEmptyL3.length === 0) {
    missing.push(
      isNoVerseL1
        ? '[L3] absent (NO VERSE requires a distinct second round-tagged quote or supporting verse in [L3])'
        : '[L3] absent (single-verse override prohibited)',
    );
  } else {
    let l3Ok = false;
    let l3HasDistinctRef = false;
    let l3HasQuote = false;
    let l3DuplicateNoVerseQuote = false;
    let l3MismatchNamedVerse = false;
    let l3MissingFromKjvMap = false;
    const allL3DistinctKeys = new Set<string>();
    const cleanL3CapSegs: string[] = [];
    for (const seg of nonEmptyL3) {
      const segForCap = seg.split(
        /--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY\s+IT\s+FAILS|POINT|CARRIED\s+BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\|\||\n/i,
      )[0];
      cleanL3CapSegs.push(segForCap);
      const segRefs = e4lRefs(seg);
      let matchedVerseSeg = false;
      if (segRefs.length > 0) {
        for (const r of e4lRefs(segForCap)) {
          if (!l1Keys.has(r.key)) allL3DistinctKeys.add(r.key);
        }
        const distinctInRec = segRefs.filter(r => !l1Keys.has(r.key) && recordRefKeys.has(r.key));
        if (distinctInRec.length > 0) {
          l3HasDistinctRef = true;
          const qs = e4lQuotes(seg);
          if (qs.length > 0) {
            l3HasQuote = true;
            const qChk = e4lQuotesMatchNamedVerse(qs, distinctInRec, rtFold, kjvMap);
            if (qChk.ok) {
              l3Ok = true;
              matchedVerseSeg = true;
              verifiedL3Segs.push(seg);
              for (const r of distinctInRec) matchedL3Keys.add(r.key);
            } else {
              if (qChk.mismatchNamedVerse) l3MismatchNamedVerse = true;
              if (qChk.missingFromKjvMap) l3MissingFromKjvMap = true;
            }
          }
        }
      }
      if (!matchedVerseSeg && isNoVerseL1) {
        const hasTag = /\[?[CD]R[1-4]\]?/i.test(seg);
        const qs = e4lQuotes(seg);
        if (hasTag) l3HasDistinctRef = true;
        if (qs.length) l3HasQuote = true;
        if (hasTag && qs.length > 0 && qs.every(q => e4lQuoteInRecord(q, rtFold))) {
          if (areDistinctNoVerseQuotes(noVerseL1Quotes, qs)) {
            l3Ok = true;
            verifiedL3Segs.push(seg);
          } else {
            l3DuplicateNoVerseQuote = true;
          }
        }
      }
    }
    const l3Cap = checkL3VerseCap(cleanL3CapSegs, l1Keys);
    const totalL3VerseCount = Math.max(l3Cap.count, allL3DistinctKeys.size);
    if (totalL3VerseCount > L3_MAX_VERSES) {
      missing.push(`[L3] has ${totalL3VerseCount} verses. ${L3_MAX_VERSES_RULE}`);
    }
    if (!l3Ok) {
      if (l3DuplicateNoVerseQuote) {
        missing.push('[L3] NO VERSE quote duplicates or overlaps [L1] (must quote different words from the record)');
      } else if (!l3HasDistinctRef) missing.push('[L3] names no distinct Book Ch:V from the record');
      else if (!l3HasQuote) missing.push('[L3] quotes no KJV words');
      else if (l3MissingFromKjvMap && !l3MismatchNamedVerse) missing.push('[L3] named verse not loaded in kjvMap (fail-closed)');
      else if (l3MismatchNamedVerse) missing.push('[L3] quoted words do not stand in the named KJV verse');
      else missing.push('[L3] quoted words do not stand in the record');
    }
  }

  // [L4]: substantive forward inference (rejects bar-restating prose; preserves lawful Ruling 421 absence form)
  // plus Wave AE v3 (`WALL-15548` Item 1, Follow the Precepts Ch. 2): `[L4]` must actually stand on
  // `>= 2` distinct shown lower layers among `[L1]`, `[L2]` (when shown & valid), and `[L3]`.
  const exhibitedCount = l1Keys.size + matchedL3Keys.size;
  const l4Primary = String(layers.l4 || '');
  const nonBreakingLine =
    undecidedPressesFinalEnabled() && isNonBreakingEnforcerLine(_rule, why, opts);
  const l4Sub = checkSubstantiveL4Inference(l4Primary, exhibitedCount, layers, undefined, nonBreakingLine);
  if (!l4Sub.ok) {
    missing.push(l4Sub.reason);
  } else {
    const l4Blocks = layers.l4Blocks && layers.l4Blocks.length > 0 ? layers.l4Blocks : [l4Primary];
    const barFailOther = l4Blocks.find(
      blk => blk !== l4Primary && !checkSubstantiveL4Inference(blk, exhibitedCount, layers, undefined, nonBreakingLine).ok,
    );
    if (barFailOther) {
      missing.push(checkSubstantiveL4Inference(barFailOther, exhibitedCount, layers, undefined, nonBreakingLine).reason);
    } else {
      const l4Joined = l4Blocks.join(' ');
      // Wave AF (`WALL-15564` K1): verify EVERY verse-bound quote inside `[L4]` stands verbatim in
      // that named verse's KJV text (`kjvMap`), failing closed when `kjvMap` is absent.
      const k1Chk = verifyL4RefBoundQuotesAgainstKjv(l4Joined, kjvMap, layers.l2);
      if (!k1Chk.ok) {
        missing.push(k1Chk.reason);
      } else if (l1Keys.size > 0 && verifiedL3Segs.length > 0) {
        const twoLayer = checkL4TwoLayerFooting(l4Joined, {
          l1: layers.l1,
          l2: nonEmptyL2,
          l3: verifiedL3Segs,
          l2Valid,
        });
        if (!twoLayer.ok) {
          missing.push(twoLayer.reason);
        }
      }
    }
  }

  // Wave AM Stage 2 (`#25` / `DEF-FC-5b`): Equal duties for Enforcers and Judges on `E-COL`
  // `RIGHT: UNDERDETERMINED` -- require `-- OPEN: <what the record leaves open>` quoting at least
  // 6 words from each side (the same duty that binds a judge on an `UNDERDETERMINED` collision).
  if (
    String(_rule || '').trim().toUpperCase() === 'E-COL' &&
    String(opts?.right || '').trim().toUpperCase() === 'UNDERDETERMINED'
  ) {
    const openMatch = String(why || '').match(/\bOPEN\s*:\s*([\s\S]+)$/i);
    const undecidedOn = undecidedPressesFinalEnabled();
    if (!openMatch || !openMatch[1].trim()) {
      missing.push(
        undecidedOn
          ? 'E-COL RIGHT: UNDERDETERMINED lacks -- OPEN: naming the step of the link that the rows conflict with or the part of the press left unmet (quoting at least 6 words in a row of it)'
          : 'E-COL RIGHT: UNDERDETERMINED lacks -- OPEN: stating what the record leaves open (quoting at least 6 words from each side)',
      );
    } else {
      const openQuotes = [
        ...openMatch[1].matchAll(
          /["\u201c]([^"\u201c\u201d\n]{6,400})["\u201d]|(?<![A-Za-z])['\u2018](?!s\b|S\b|\s)((?:[^'\u2018\u2019\n]|['\u2019](?=[A-Za-z])){6,400}?)['\u2019](?![A-Za-z])/g,
        ),
      ]
        .map(m => String(m[1] || m[2] || '').trim())
        .filter(Boolean);
      // Wave BE (`WALL-15934` Item S2 / Ruling 165, Run 52 `96365` `B6.1`): also preserve
      // round-tagged side quotes containing inner straight double quotes (e.g.
      // `[DR4] "the line of "begat" reaches Joseph";`) so embedded term quotes do not split
      // one 6+ word side quotation into two <6-word fragments.
      for (const seg of openMatch[1].split(/;\s*|(?=\[(?:CR|DR)[1-4]\])/i)) {
        const tm = seg.match(/^\s*\[(?:CR|DR)[1-4]\]\s*["\u201c]([^;\n]{6,400})["\u201d]/i);
        if (tm && tm[1]) {
          const inner = tm[1].trim();
          if (inner && !/["\u201d]\s*(?:vs\.?|versus|and|or)\s*["\u201c]/i.test(inner)) {
            openQuotes.push(inner);
          }
        }
      }
      const distinctSixWordQuotes = [
        ...new Set(
          openQuotes
            .map(q => q.toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim())
            .filter(norm => norm.split(/\s+/).filter(Boolean).length >= 6),
        ),
      ];
      const minQuotes = undecidedOn ? 1 : 2;
      if (distinctSixWordQuotes.length < minQuotes) {
        missing.push(
          undecidedOn
            ? 'E-COL RIGHT: UNDERDETERMINED OPEN: must quote at least 6 words in a row of the open step or unmet press (at least 1 >=6-word quote)'
            : 'E-COL RIGHT: UNDERDETERMINED OPEN: must quote at least 6 words from each side (2 distinct >=6-word quotes)',
        );
      }
    }
  }

  if (!missing.length) return { ok: true, exempt: false, missing, reason: '' };
  return {
    ok: false,
    exempt: false,
    missing,
    reason: `${holdPrefix}: ${missing.join('; ')}`,
  };
}

export interface CloseEnforcerLinksCheck {
  ok: boolean;
  missing: string[];
  reason: string;
  linksRaw: string;
  parsedLinks: Record<string, string> | null;
}

/**
 * Extracts the `[LINKS] ...` segment standing between `[L3]` and `[L4]` in a Close Enforcer
 * note line (handling both `| [L4]` and bare `[L4]` without a pipe, while preserving inline
 * mentions of `[L4]` inside a link sentence when a later structural `| [L4]` opens Layer 4).
 */
function extractCloseEnforcerLinksSegment(note: string): string | null {
  const s = String(note || '')
    .replace(/(?:\*\*|__|`)+\s*(\[\s*(?:LINKS|L[1-4])\s*\])\s*(?:\*\*|__|`)*/gi, '$1')
    .replace(/(\[\s*(?:LINKS|L[1-4])\s*\])\s*(?:\*\*|__|`)+/gi, '$1');
  const m = /\[\s*LINKS\s*\]\s*:?/i.exec(s);
  if (!m) return null;
  const start = m.index + m[0].length;
  const tail = s.slice(start);
  // Prefer the last pipe/newline-delimited `[L4]` tag after `[LINKS]`; fall back to the last `[L4]` tag.
  let end = tail.length;
  const pipedL4 = [...tail.matchAll(/(?:\||\r?\n)\s*\[\s*L\s*4\s*\]/gi)];
  if (pipedL4.length > 0) {
    end = pipedL4[pipedL4.length - 1].index ?? tail.length;
  } else {
    const bareL4 = [...tail.matchAll(/\[\s*L\s*4\s*\]/gi)];
    if (bareL4.length > 0) {
      end = bareL4[bareL4.length - 1].index ?? tail.length;
    }
  }
  return tail.slice(0, end).replace(/[\s|;]+$/, '').trim();
}

/**
 * Close Enforcer `[LINKS]` gate (`WALL-17887 #1`, `WALL-17890 #1`, `WALL-17891 #2`, `WALL-17907`):
 * runs ONLY in the Close Enforcer's own gate when `CLOSE_ENFORCER_LINKS_ENABLED=true`.
 * Checks:
 * 1. `[LINKS]` parsed via shared `coerceLinksToObject` holds a substantive link (`isSubstantiveLinkValue`)
 *    for every lower layer shown (`[L1]`, `[L2]` when shown and not left out, `[L3]`), printing exact
 *    W1 Draft 1 reason `[LINKS] does not hold the link from [L<n>] to the inference`.
 * 2. (`WALL-17890 #1(a)`) Any quoted words inside `[LINKS]` must stand in a cited verse of the line
 *    OR in the rounds of the debate.
 * 3. (`WALL-17890 #1(b)` + `WALL-17891 #2`) Any NAMED Hebrew/Greek word inside `[LINKS]` (a Strong's
 *    number `[GH]\d+`, Hebrew/Greek letters, or a laid written/transliterated form -- NEVER bare
 *    English `"Greek"` or `"Hebrew"`) must also be shown in `[L2]`, else held with exact reason
 *    `[LINKS] names a Hebrew or Greek word that [L2] does not show`.
 */
export function checkCloseEnforcerLinks(
  note: string,
  roundsText: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): CloseEnforcerLinksCheck {
  const rt = String(roundsText || '');
  const rtFold = e4lFold(rt);
  const layers = parseFourLayerWhy(note);
  const nonEmptyL2 = layers.l2.filter(seg => Boolean(seg && seg.trim()));
  const effectiveL2 = nonEmptyL2.filter(seg => !E4L_L2_NA_SENTINEL_RE.test(seg.trim()));
  const l2Record = fourLayersRequired() ? [rt, ...e4lRefs(layers.l1 || '').map(r => servedWordsOf(r.key))].join('\n') : rt;
  const l2Shown = effectiveL2.some(seg => e4lClassifyL2Segment(seg, l2Record).valid);

  const requiredKeys: Array<'l1' | 'l2' | 'l3'> = [];
  if (layers.l1 && layers.l1.trim()) requiredKeys.push('l1');
  if (l2Shown) requiredKeys.push('l2');
  if (layers.l3.some(seg => Boolean(seg && seg.trim()))) requiredKeys.push('l3');
  if (requiredKeys.length === 0) {
    requiredKeys.push('l1', 'l3');
  }

  const linksRaw = extractCloseEnforcerLinksSegment(note);
  const parsedLinks = linksRaw ? coerceLinksToObject(linksRaw) : null;
  const missing: string[] = [];

  const held = requiredKeys.filter(k => isSubstantiveLinkValue(parsedLinks?.[k] || ''));
  for (const key of fourLayersRequired() && held.length >= 2 ? [] : requiredKeys) {
    const label = key.toUpperCase();
    const val = parsedLinks ? parsedLinks[key] : '';
    if (!val || !isSubstantiveLinkValue(val)) {
      missing.push(`[LINKS] does not hold the link from [${label}] to the inference`);
    }
  }

  if (linksRaw) {
    // WALL-17890 #1(a): quoted words inside `[LINKS]` pass when standing in a cited verse OR in roundsText.
    const linksQuotes = e4lQuotes(linksRaw);
    if (linksQuotes.length > 0) {
      const citedRefs = [
        ...e4lRefs(layers.l1 || ''),
        ...layers.l3.flatMap(seg => e4lRefs(seg)),
      ];
      const citedVerseTexts: string[] = [];
      for (const r of citedRefs) {
        const vt = e4lLookupKjvMap(kjvMap, r);
        if (vt) citedVerseTexts.push(vt);
      }
      const citedVersesFold = citedVerseTexts.length > 0 ? e4lFold(citedVerseTexts.join(' ')) : '';
      const ungroundedQuote = linksQuotes.some(
        q => !e4lQuoteInRecord(q, rtFold) && !(citedVersesFold && e4lQuoteInRecord(q, citedVersesFold)),
      );
      if (ungroundedQuote) {
        missing.push('[LINKS] quoted words do not stand in any cited verse or in the rounds');
      }
    }

    // WALL-17890 #1(b) + WALL-17891 #2: any NAMED Hebrew/Greek word in `[LINKS]` (Strong's number,
    // Hebrew/Greek script, or laid written/transliterated form -- NEVER bare "Greek" or "Hebrew")
    // must also be shown in `[L2]`.
    const l2Joined = effectiveL2.join(' ; ');
    const l2Stripped = e4lStripLexDiacritics(l2Joined);
    const l2StrongsSet = new Set((l2Joined.match(/\b[GH][1-9]\d{0,4}\b/gi) || []).map(x => x.toUpperCase()));

    let namesHiddenLexical = false;

    // (i) Strong's numbers named in `[LINKS]`
    const linkStrongs = [...new Set((linksRaw.match(/\b[GH][1-9]\d{0,4}\b/gi) || []).map(x => x.toUpperCase()))];
    for (const sn of linkStrongs) {
      if (!l2Shown || !l2StrongsSet.has(sn)) {
        namesHiddenLexical = true;
        break;
      }
    }

    // (ii) Hebrew/Greek script tokens named in `[LINKS]`
    if (!namesHiddenLexical) {
      const linkScriptTokens = linksRaw.match(E4L_HEB_GRK_TOKEN_RE) || [];
      for (const tok of linkScriptTokens) {
        if (!l2Shown) {
          namesHiddenLexical = true;
          break;
        }
        const norm = e4lStripLexDiacritics(tok);
        if (norm.length < 2) continue;
        const escNorm = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const inL2Script = new RegExp(
          `(?<![\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff])${escNorm}(?![\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff])`,
          'i',
        ).test(l2Stripped);
        if (!inL2Script) {
          // Also allow if `[LINKS]` pairs this Greek/Hebrew token immediately with a Strong's tag that IS in `[L2]`
          const escRaw = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const nearM = linksRaw.match(new RegExp(`${escRaw}[^.;|\\n]{0,25}\\b([GH][1-9]\\d{0,4})\\b`, 'i'));
          if (!nearM || !l2StrongsSet.has(nearM[1].toUpperCase())) {
            namesHiddenLexical = true;
            break;
          }
        }
      }
    }

    // (iii) Laid written/transliterated forms named in `[LINKS]` (strip multi-word English quotes
    // so ordinary KJV quotes never false-fire, while keeping single-word quotes and unquoted terms).
    // WALL-17923 F1 + WALL-17925 #3: a written form that is also a word of the KJV text (`kjvMap`
    // values) is NOT taken as a named Hebrew or Greek word in `[LINKS]` (e.g. `"house"` or `"numbered"`
    // when rounds print `"house (H1004)"`); Strong's numbers (i) and Hebrew/Greek script (ii) above
    // remain flagged regardless of any English word beside them.
    if (!namesHiddenLexical) {
      const laidMap = e4lExtractLaidTransliterationMap(rt);
      if (laidMap.size > 0) {
        const kjvWords = new Set<string>();
        if (kjvMap) {
          const vals = kjvMap instanceof Map ? kjvMap.values() : Object.values(kjvMap);
          for (const vt of vals) {
            const toks = String(vt || '').match(/[A-Za-z]{2,}/g) || [];
            for (const t of toks) kjvWords.add(t.toLowerCase());
          }
        }
        const linksForTranslit = linksRaw.replace(/["\u201c]([^"\u201c\u201d\n]+)["\u201d]/g, (full, inner: string) =>
          inner.trim().split(/\s+/).filter(Boolean).length >= 2 ? ' ' : full,
        );
        const latinTokens =
          linksForTranslit.match(
            /[A-Za-z\u00C0-\u024F\u1E00-\u1FFF][A-Za-z\u00C0-\u024F\u1E00-\u1FFF\u02bc\u02bb\u02be\u02bf'\u2019-]{1,}/g,
          ) || [];
        for (const rawTok of latinTokens) {
          const norm = e4lStripLexDiacritics(rawTok.replace(/^['-]+|['-]+$/g, ''));
          if (norm.length < 2 || E4L_L2_STOPWORDS.has(norm) || kjvWords.has(norm)) continue;
          const strongsForWord = laidMap.get(norm);
          if (!strongsForWord) continue;
          if (!l2Shown) {
            namesHiddenLexical = true;
            break;
          }
          const escNorm = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const wordInL2 = new RegExp(`(?<![a-z0-9])${escNorm}(?![a-z0-9])`, 'i').test(l2Stripped);
          const strongsInL2 = [...strongsForWord].some(sn => l2StrongsSet.has(sn));
          if (!wordInL2 && !strongsInL2) {
            namesHiddenLexical = true;
            break;
          }
        }
      }
    }

    if (namesHiddenLexical) {
      missing.push('[LINKS] names a Hebrew or Greek word that [L2] does not show');
    }
  }

  return {
    ok: missing.length === 0,
    missing,
    reason: missing.join('; '),
    linksRaw: linksRaw || '',
    parsedLinks,
  };
}

/**
 * The four-layer check and, beside it, the check of the links (words: git 3ffe3ce80). `linksOnly`: the layers stand and
 * only a link is missing, so the send-back may not change the verdict.
 */
export function checkEnforcerLine(
  why: string,
  rule: string,
  roundsText: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
  opts?: EnforcerFourLayerSubstanceOptions,
): EnforcerFourLayerCheck & { linksOnly?: boolean } {
  const chk = checkEnforcerFourLayerSubstance(why, rule, roundsText, kjvMap, opts);
  if (!enforcerLinksEverywhereEnabled()) return chk;
  const links = checkCloseEnforcerLinks(why, roundsText, kjvMap);
  if (links.ok) return chk;
  return {
    ...chk,
    ok: false,
    missing: [...chk.missing, ...links.missing],
    reason: chk.ok ? links.reason : `${chk.reason}; ${links.reason}`,
    linksOnly: chk.ok,
  };
}

/**
 * Deterministic Enforcer & Judge Enforcer audit parser:
 * - Honors Trim D-d1 (filterEnforcerFollowupRows keeps K-S3 only)
 * - Parses ENFORCER: lines via parseEs2Replies (with extractChoiceText envelope safety)
 * - Applies Rev 46 pkgECW quote grounding (`checkEcwQuoteGrounded`) on `E-COL` STANDS pushes
 * - Tags `E-HOLD-UND` / `E-HOLD-UNA` metadata for downstream Send-Back verification
 * - Collects DISAGREE items (preserving exact seat, rule, right, and flagged_line) to feed Send-Back.
 */
export function runEnforcerAudit(
  outcomes: JudgeSeatOutcome[],
  expectedItems: Array<string | JudgeEnforcerExtractedItem>,
  enforcerReplyText: string | Record<string, unknown> | null,
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  roundsText?: string,
  opts?: {
    rounds?: DebateRoundsMap | null;
    kjvMap?: Map<string, string> | Record<string, string> | null;
    closeConfirmed?: Array<{ side?: string; link?: number | string; why?: string }> | null;
    /** P1-S3-3: skip deterministic seat scans (`pkgUNA`/`E-OOR`/`E-CHAIN`/`E-LAY`/`E-REVCLOSE`) on retry/K-S3 helper passes. */
    skipDeterministicScans?: boolean;
    /** P1-S3-3: skip emitting duplicate `ENFORCER_FOLLOWUP` K-S3 rows when already logged by the K-S3 pass. */
    skipKs3Followup?: boolean;
  },
): EnforcerAuditResult {
  const logs: EnforcerLogEntry[] = [];
  const disagreements: EnforcerAuditResult['disagreements'] = [];
  const nowIso = new Date().toISOString();

  // Trim D-d1 + Wave R (`BUG-TS15-10`): emit one deduplicated `ENFORCER_FOLLOWUP` row per `(seat, rule)`
  // instead of N identical `seat='panel'` duplicates when a single seat carries multiple `K-S3` items
  // (Run 15 rows `78755..78762`).
  if (!opts?.skipKs3Followup) {
    for (const j of outcomes) {
      const seatFollowup = filterEnforcerFollowupRows(j.drv_items || []);
      if (seatFollowup.length === 0) continue;
      const byRule = new Map<string, typeof seatFollowup>();
      for (const row of seatFollowup) {
        const rk = String(row.rule || 'K-S3');
        const arr = byRule.get(rk) || [];
        arr.push(row);
        byRule.set(rk, arr);
      }
      for (const [rk, rows] of byRule.entries()) {
        const firstLine = rows.map(r => String(r.line || '').trim()).find(Boolean) || null;
        logs.push({
          run_token: runToken,
          seat: j.seat || 'panel',
          seat_role: seatRole,
          kind: 'enforcer_check',
          rule: rk,
          item: 'ENFORCER_FOLLOWUP',
          flagged_line: firstLine,
          cure_status: 'CHECKED',
          cure_reason:
            rows.length > 1
              ? `Rev 45 v2 Trim D-d1 K-S3 followup (${rows.length} items)`
              : 'Rev 45 v2 Trim D-d1 K-S3 followup',
          at: nowIso,
        });
      }
    }
  }

  const missingIds: string[] = [];
  const normalizedItems: JudgeEnforcerExtractedItem[] = expectedItems.map(x =>
    typeof x === 'string'
      ? { id: x, seat: outcomes[0]?.seat || 'panel', rule: 'E-ANS', line: '' }
      : x,
  );

  const replyStr =
    typeof enforcerReplyText === 'string'
      ? enforcerReplyText
      : enforcerReplyText
        ? extractChoiceText(enforcerReplyText)
        : '';

  // Wave AA (`OP-ENF-ACK`): require explicit AGREE/DISAGREE + non-blank grounded statement (>= 6 chars,
  // rejecting placeholders like ok/none/n/a/skip/NO ANSWER) on every listed flag ID; omitted, `NO ANSWER`,
  // or blank/placeholder replies are flagged in `missing_ids` (triggering 1 bounded targeted retry) and `unacknowledged_ids`.
  const isGroundedEnforcerStatement = (why: string | null | undefined): boolean => {
    const w = String(why || '').trim();
    return w.length >= 6 && !/^(?:ok|yes|no|none|n\/a|skip|skipped|blank|no\s+answer|-+)$/i.test(w);
  };
  const unacknowledgedIds: string[] = [];

  if (replyStr && normalizedItems.length > 0) {
    const metas: EnforcerItemMeta[] = normalizedItems.map(it => ({
      id: it.id,
      seat: it.seat,
      rule: it.rule,
      grade: it.grade,
      flagged_line: it.line,
    }));
    const parsed = parseEs2Replies(
      [{ ids: metas }],
      [{ choices: [{ message: { content: replyStr } }] }],
    );
    for (const it of normalizedItems) {
      const hit = parsed.v2[it.id];
      if (!hit || hit.v === 'NO ANSWER' || !isGroundedEnforcerStatement(hit.why)) {
        missingIds.push(it.id);
        unacknowledgedIds.push(it.id);
        continue;
      }
      let cureReason = hit.why;
      // Wave P (`BUG-TS13-8`): suppress same-grade `DISAGREE` (e.g. Run 13 row 78061 where judge
      // already graded `UNDERDETERMINED` and Enforcer wrote `DISAGREE -- RIGHT: UNDERDETERMINED`)
      // before running downstream checks or queueing a redundant send-back.
      let sameGradeHeld = false;
      if (hit.v === 'DISAGREE') {
        const sg = isSameGradeEnforcerDisagree(it.rule, it.grade, it.line, hit.right);
        if (sg.suppress && sg.reason) {
          sameGradeHeld = true;
          cureReason = `${sg.reason}: ${hit.why}`;
        }
      }
      let ecwHeld = false;
      if (hit.v === 'DISAGREE' && !sameGradeHeld && roundsText) {
        const ecw = ecwGateCheck({
          rule: it.rule,
          enforcerRight: hit.right,
          enforcerWhy: hit.why,
          judgeLine: it.line,
          roundsText,
          atIssueLines: it.at_issue_lines || [],
        });
        if (ecw.hold) {
          ecwHeld = true;
          cureReason = `${ecw.reason}: ${hit.why}`;
        }
      }
      // Wave M Part B (`WALL-15075`): E-TALLY structurally preserves the judge's vote -- an enforcer
      // DISAGREE that attempts to specify `RIGHT: DEFENDER|CHALLENGER|SPLIT` (instead of `FOLLOWS |
      // DOES NOT FOLLOW`) is held and never pushed to Send-Back.
      let tallyVoteHeld = false;
      if (
        !sameGradeHeld &&
        it.rule === 'E-TALLY' &&
        hit.v === 'DISAGREE' &&
        (/\bRIGHT\s*:\s*(?:DEFENDER|CHALLENGER|SPLIT)\b/i.test(hit.why) ||
          (hit.right && !/^(?:FOLLOWS|DOES NOT FOLLOW)$/.test(hit.right)))
      ) {
        tallyVoteHeld = true;
        cureReason = `ENFORCER HELD (E-TALLY vote-preservation, WALL-15075: use RIGHT: FOLLOWS | DOES NOT FOLLOW only, never tell a judge how to vote): ${hit.why}`;
      }
      // Wave AC v3 (`WALL-15510/15511/15514`): EVERY Enforcer verdict (`DISAGREE` AND `AGREE` alike)
      // must prove its ground across substantive four layers ([L1]+[L2 when word at issue]+[L3]+[L4])
      // against the quoted debate record and fail-closed kjvMap (failing closed on empty roundsText too!).
      let e4lHeld = false;
      if (
        (hit.v === 'DISAGREE' || hit.v === 'AGREE') &&
        !sameGradeHeld &&
        !ecwHeld &&
        !tallyVoteHeld
      ) {
        const e4l = checkEnforcerFourLayerSubstance(
          hit.why,
          it.rule,
          roundsText || '',
          opts?.kjvMap || null,
          { verdict: hit.v, flaggedLine: it.line, right: hit.right },
        );
        if (!e4l.ok) {
          e4lHeld = true;
          cureReason = `${e4l.reason}: ${hit.why}`;
        }
      }
      // Wave AU (`Ruling 127` defense-in-depth): never emit `DISAGREE` for stripped premise/result
      // rules (`E-PREM`, `E-HOLD`, `E-RES`) even if passed directly to `runEnforcerAudit`.
      let ruling127Held = false;
      if (
        !sameGradeHeld &&
        !ecwHeld &&
        !tallyVoteHeld &&
        !e4lHeld &&
        hit.v === 'DISAGREE' &&
        RULING_127_STRIPPED_ENFORCER_RULES.has(it.rule)
      ) {
        ruling127Held = true;
        cureReason = `ENFORCER HELD (Ruling 127: ${it.rule} premise/result second-guessing stripped): ${hit.why}`;
      }
      const heldNow = sameGradeHeld || ecwHeld || tallyVoteHeld || e4lHeld || ruling127Held;

      // Exact Rev 49 UND.isUndBroken (`E-HOLD-UND`, `ASK 515`) & `pkgUNA` (`E-HOLD-UNA`) tagging
      const undMeta: { kind: 'E-HOLD-UND' | 'E-HOLD-UNA' } | undefined =
        hit.v === 'DISAGREE' && (it.rule === 'E-HOLD' || it.rule === 'E-COL') && /\bUNDERDETERMINED\b/i.test(it.line)
          ? /\bUNANSWERED\b/i.test(hit.why)
            ? { kind: 'E-HOLD-UNA' }
            : isUndBroken(it.line, hit.right, hit.why)
              ? { kind: 'E-HOLD-UND' }
              : undefined
          : undefined;

      logs.push({
        run_token: runToken,
        seat: it.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: it.rule,
        item: it.id,
        flagged_line: it.line || null,
        response_line: `${it.id} -- ${hit.v}${hit.right ? ` -- RIGHT: ${hit.right}` : ''} -- ${hit.why}`,
        cure_status: heldNow ? 'HELD' : hit.v,
        cure_reason:
          hit.v === 'DISAGREE' && !heldNow && hit.right
            ? `ENFORCER DISAGREE (right: ${hit.right}): ${cureReason} (judge wrote ${it.grade || 'line'})`
            : cureReason,
        at: nowIso,
      });
      if (hit.v === 'DISAGREE' && !heldNow) {
        disagreements.push({
          seat: it.seat,
          id: it.id,
          rule: it.rule,
          flagged_line: it.line,
          reason: hit.why,
          right: hit.right,
          judge_grade: it.grade,
          four_layer_ok: true,
          ...(it.target_line ? { target_line: it.target_line } : {}),
          ...(typeof it.premise_num === 'number' ? { premise_num: it.premise_num } : {}),
          ...(undMeta ? { und: undMeta } : {}),
        });
      }
    }
  }

  // Exact Rev 49 deterministic upstream checks on active seats (run ONCE per seat pass; skipped on retry/ks3 passes, P1-S3-3):
  // 1) pkgUNA (`E-HOLD-UNA` on UNDERDETERMINED lines lacking [L1] / open-point grounds)
  // 2) pkgOOR (`E-OOR`), E-CHAIN (`scanEChainFootedMark`), pkgLAY (`E-LAY`), and pkgACX `rev590Hits` (`E-REVCLOSE`)
  let detSeq = 0;
  const normDetLine = (s: unknown) => String(s || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const hasDisagreement = (seat: string, rule: string, line: string) => {
    const nl = normDetLine(line);
    return disagreements.some(d => d.seat === seat && d.rule === rule && normDetLine(d.flagged_line) === nl);
  };
  if (!opts?.skipDeterministicScans) for (const j of outcomes) {
    if (j.removed || !j.raw_text) continue;
    // Wave AV (`BUG-R42-1`): unwrap JSON-wrapped judge payloads once via `krulText` before running
    // deterministic line-based scans (`E-HOLD-UNA`, `E-OOR`, `E-CHAIN`, `E-LAY`, `E-REVCLOSE`) so
    // seats whose `raw_text` remained JSON-wrapped after curing never skip `E-LAY`.
    const seatText = krulText(j.raw_text).T || j.raw_text;
    const unaHits = scanPkgUnaLines(seatText);
    for (const u of unaHits) {
      const existing = disagreements.find(
        d => d.seat === j.seat && d.flagged_line.trim().toLowerCase() === u.flagged_line.trim().toLowerCase(),
      );
      if (existing) {
        if (!existing.und) existing.und = { kind: 'E-HOLD-UNA' };
        continue;
      }
      const id = `UNA${++detSeq}.1`;
      disagreements.push({
        seat: j.seat,
        id,
        rule: 'E-HOLD',
        flagged_line: u.flagged_line,
        reason: u.why,
        und: { kind: 'E-HOLD-UNA' },
        four_layer_ok: false,
      });
      logs.push({
        run_token: runToken,
        seat: j.seat,
        seat_role: seatRole,
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'E-HOLD',
        item: u.item,
        flagged_line: u.flagged_line,
        cure_status: 'HELD',
        cure_reason: `ENFORCER CANDIDATE HELD (E-4L: awaiting Enforcer four-layer grounding): ${u.why}`,
        at: nowIso,
      });
    }

    if (opts?.rounds) {
      for (const oor of scanPkgOorCloseConcessions(seatText, opts.rounds)) {
        const oorLine = oor.flagged_line || oor.snippet;
        if (hasDisagreement(j.seat, 'E-OOR', oorLine)) continue;
        const id = `OOR${++detSeq}.1`;
        disagreements.push({
          seat: j.seat,
          id,
          rule: 'E-OOR',
          flagged_line: oorLine,
          reason: oor.why,
          four_layer_ok: false,
        });
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-OOR',
          item: `${oor.side} [${oor.round}]`,
          flagged_line: oorLine,
          cure_status: 'HELD',
          cure_reason: `ENFORCER CANDIDATE HELD (E-4L: awaiting Enforcer four-layer grounding): ${oor.why}`,
          at: nowIso,
        });
      }
      for (const ch of scanEChainFootedMark(seatText, opts.rounds)) {
        if (hasDisagreement(j.seat, 'E-CHAIN', ch.line)) continue;
        const id = `CHN${++detSeq}.1`;
        disagreements.push({
          seat: j.seat,
          id,
          rule: 'E-CHAIN',
          flagged_line: ch.line,
          reason: ch.why,
          four_layer_ok: false,
        });
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-CHAIN',
          item: `${ch.side} LINK ${ch.link_num}`,
          flagged_line: ch.line,
          cure_status: 'HELD',
          cure_reason: `ENFORCER CANDIDATE HELD (E-4L: awaiting Enforcer four-layer grounding): ${ch.why}`,
          at: nowIso,
        });
      }
    }

    // Exact Rev 49 LIB[2912] / LIB[3497] pkgLAY (`E-LAY`) in Send-Back/Enforcer stage (AFTER PANEL_CURING & ENFORCERS)
    if (opts?.rounds || opts?.kjvMap) {
      const layHits = scanPkgLayFourLayerProof(seatText, opts?.kjvMap || null, opts?.rounds || null);
      for (const y of layHits) {
        const layMeta = { kind: y.kind, trial: Boolean(y.trial), link: y.link, ...(y.nocol ? { nocol: true } : {}) };
        const layWhy = `LAYERS (pkgLAY, Commitment 13, ${y.trial ? 'TRIAL' : 'ENFORCED'}): ${y.why}`;
        if (y.trial) {
          logs.push({
            run_token: runToken,
            seat: j.seat,
            seat_role: seatRole,
            judge_model: j.api_model,
            kind: 'enforcer_check',
            rule: 'E-LAY',
            item: `LAYERS ${y.kind} ${y.link || ''}`.trim(),
            flagged_line: y.line,
            cure_status: 'RECORD-ONLY',
            cure_reason: `TRIAL rule (recorded only, not sent; it removes no seat): ${layWhy}`,
            at: nowIso,
          });
          continue;
        }
        const existing = disagreements.find(
          d => d.seat === j.seat && d.flagged_line.replace(/[*_`]+/g, '').trim() === y.line.replace(/[*_`]+/g, '').trim(),
        );
        if (existing) {
          if (!existing.lay) {
            existing.lay = layMeta;
            existing.reason = `${existing.reason} | ${layWhy}`;
          }
          continue;
        }
        const id = `LAY${++detSeq}.1`;
        disagreements.push({
          seat: j.seat,
          id,
          rule: 'E-LAY',
          flagged_line: y.line,
          reason: layWhy,
          lay: layMeta,
          four_layer_ok: false,
        });
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-LAY',
          item: `LAYERS ${y.kind} ${y.link || ''}`.trim(),
          flagged_line: y.line,
          cure_status: 'HELD',
          cure_reason: `ENFORCER CANDIDATE HELD (E-4L: awaiting Enforcer four-layer grounding): ${layWhy}`,
          at: nowIso,
        });
      }
    }

    if (opts?.closeConfirmed && opts.closeConfirmed.length > 0) {
      for (const rv of rev590Hits(seatText, opts.closeConfirmed)) {
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-REVCLOSE',
          item: `${rv.side} LINK ${rv.link}`,
          flagged_line: rv.line,
          cure_status: 'RECORD-ONLY',
          cure_reason: rv.why,
          at: nowIso,
        });
      }
    }

    // Wave AY (`Ruling 138`): deterministic `K-DSS` RECORD-ONLY bell telemetry whenever a seat
    // grades both opposing sides `SELF-SUPPORTED` (always recorded even if Enforcer agrees).
    if (hasDualSelfSupportedStanding(seatText, j.defense_standing, j.challenge_standing)) {
      const defSt = String(j.defense_standing || '').trim().toUpperCase() || 'NOT STORED';
      const chalSt = String(j.challenge_standing || '').trim().toUpperCase() || 'NOT STORED';
      const dssLines = seatText
        .split('\n')
        .map(l => l.trim())
        .filter(l => /^(?:DEFENSE|CHALLENGE)\s+STANDING\s*:/i.test(l.replace(/[*_`]+/g, '')));
      logs.push({
        run_token: runToken,
        seat: j.seat,
        seat_role: seatRole,
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'K-DSS',
        item: 'DUAL-SELF-SUPPORTED',
        flagged_line:
          dssLines.join(' | ') ||
          `DEFENSE STANDING: ${defSt} | CHALLENGE STANDING: ${chalSt}`,
        cure_status: 'RECORD-ONLY',
        cure_reason:
          `0 vs 0 alarm: DEFENSE ${defSt} / CHALLENGE ${chalSt}`,
        at: nowIso,
      });
    }
  }

  return { logs, disagreements, missing_ids: missingIds, unacknowledged_ids: unacknowledgedIds };
}

export interface SendBackBuildResult {
  items: SendBackItemSpec[];
  /** Wave AC v3 (`WALL-15510/15514`): ungrounded items (`four_layer_ok !== true`) dropped fail-closed. */
  held_ungrounded: SendBackItemSpec[];
  overflow_count: number;
  assume_injected: boolean;
  assume_silence_exempt: boolean;
}

/**
 * Builds the prioritized <=60 Send-Back item list for a judge seat:
 * - Honors Trim D-d2 (E-ASSUME excluded unless assume_enforce === true; injects via extractAcxItems when enabled)
 * - Filters same-verdict E-ANS items (REV49-3)
 * - Pairs companions BEFORE slicing to 60 via prioritizeSendBackWithCompanions (BUG-45685-3)
 * - Enriches multi-verse E-B7 targets via formatB7MultiVerseTarget
 */
export function runSendBackBuild(
  rawItems: SendBackItemSpec[],
  flags: Pick<Rev45Flags, 'assume_enforce'>,
  sameVerdictEAnsFilter = true,
  opts?: {
    acxEnvelope?: AcxEnvelopeInput | null;
    verdictRaw?: string;
    companions?: SendBackItemSpec[];
    rounds?: DebateRoundsMap | null;
    kjvMap?: Map<string, string> | Record<string, string> | null;
    injectELay?: boolean;
  },
): SendBackBuildResult {
  const assumeInjected = shouldInjectAssumeSendBack(flags.assume_enforce);
  const assumeSilenceExempt = isSendBackSilenceExempt({ rule: 'E-ASSUME' }, flags.assume_enforce);
  let filtered = rawItems.filter(it => {
    if (it.rule === 'E-ASSUME' && !assumeInjected) return false;
    return true;
  });

  // Inject pkgACX E-ASSUME items ONLY when assume_enforce === true (standard parseable S<digits> IDs, P0-S3-4)
  if (assumeInjected && opts?.acxEnvelope && opts?.verdictRaw) {
    const acxExtracted = extractAcxItems(opts.acxEnvelope, opts.verdictRaw);
    for (const ax of acxExtracted) {
      filtered.push({
        sid: `S${filtered.length + 1}`,
        rule: 'E-ASSUME',
        line: ax.line,
        why: `E-ASSUME (${ax.side} Premise ${ax.n}): fact "${ax.fact}" was BOTH NOT STATED (pkgACX)`,
        four_layer_ok: false,
      });
    }
  }

  // Exact Rev 49 LIB[2912]: inject LIVE pkgLAY (`E-LAY`) items in Send Back Build when requested
  if (opts?.injectELay && opts?.verdictRaw) {
    const unwrappedVerdict = krulText(opts.verdictRaw).T || opts.verdictRaw;
    const layHits = scanPkgLayFourLayerProof(unwrappedVerdict, opts.kjvMap || null, opts.rounds || null);
    for (const y of layHits) {
      if (y.trial) continue;
      const normY = y.line.replace(/[*_`]+/g, '').trim();
      if (filtered.some(x => String(x.line || '').replace(/[*_`]+/g, '').trim() === normY)) continue;
      filtered.push({
        sid: `S${filtered.length + 1}`,
        rule: 'E-LAY',
        line: y.line,
        why: `LAYERS (pkgLAY, Commitment 13, ENFORCED): ${y.why}`,
        four_layer_ok: false,
        ...({ lay: { kind: y.kind, trial: false, link: y.link, ...(y.nocol ? { nocol: true } : {}) } } as Record<string, unknown>),
      });
    }
  }

  // Wave AC v3 (`WALL-15510/15514`): fail-closed four-layer gate -- ONLY items explicitly grounded
  // with `four_layer_ok === true` may enter the outgoing Send-Back queue; every ungrounded candidate
  // (`four_layer_ok !== true`) is dropped and surfaced in `held_ungrounded`.
  const heldUngrounded: SendBackItemSpec[] = [];
  filtered = filtered.filter(it => {
    if (it.four_layer_ok === true) return true;
    heldUngrounded.push(it);
    return false;
  });

  // P0-S3-4: deduplicate deterministic/repeated items by (rule, normalized line) before prioritizing
  const seenRuleLine = new Set<string>();
  filtered = filtered.filter(it => {
    const lnNorm = String(it.line || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!lnNorm) return true;
    const key = `${String(it.rule || '').toUpperCase()}|${lnNorm}`;
    if (seenRuleLine.has(key)) return false;
    seenRuleLine.add(key);
    return true;
  });

  if (sameVerdictEAnsFilter) {
    filtered = filtered.filter(it => {
      if (it.rule !== 'E-ANS') return true;
      const rec = it as unknown as Record<string, unknown>;
      if (rec.judge_grade != null && rec.enforcer_right != null) {
        return !filterSameVerdictEAns(rec.judge_grade, rec.enforcer_right).suppress;
      }
      return true;
    });
  }

  // Format multi-verse E-B7 prompt target phrasing when refs array is attached
  filtered = filtered.map(it => {
    const rec = it as unknown as { b7_refs?: string[]; b7_verses?: string };
    if (it.rule === 'E-B7' && Array.isArray(rec.b7_refs) && rec.b7_refs.length > 1) {
      const targetPhrase = formatB7MultiVerseTarget(rec.b7_refs, rec.b7_verses);
      if (!String(it.why || '').includes(targetPhrase)) {
        return { ...it, why: `${String(it.why || '')} Update ${targetPhrase}.`.trim() };
      }
    }
    return it;
  });

  // P0-S3-4: ensure every outgoing Send-Back item carries a unique canonical `S<digits>` ID
  // matching live n8n `Send Back Build` (`S1..S60`) so `parseSendBackReply` parses 100% of items.
  const ensureCanonicalSids = (list: SendBackItemSpec[]): SendBackItemSpec[] => {
    const seen = new Set<string>();
    const needsReindex = list.some(x => {
      const sid = String(x.sid || '').trim();
      if (!/^S\d+$/i.test(sid)) return true;
      const up = sid.toUpperCase();
      if (seen.has(up)) return true;
      seen.add(up);
      return false;
    });
    if (!needsReindex) return list;
    return list.map((x, idx) => ({ ...x, sid: `S${idx + 1}` }));
  };

  const companions = (opts?.companions || []) as unknown as SendBackQueueItemLike[];
  if (companions.length === 0) {
    const selected = prioritizeSendBackItems(
      filtered as unknown as SendBackQueueItemLike[],
      60,
      flags.assume_enforce,
    );
    return {
      items: ensureCanonicalSids(selected as unknown as SendBackItemSpec[]),
      held_ungrounded: heldUngrounded,
      overflow_count: Math.max(0, filtered.length - selected.length),
      assume_injected: assumeInjected,
      assume_silence_exempt: assumeSilenceExempt,
    };
  }
  const { selected, overflow } = prioritizeSendBackWithCompanions(
    filtered as unknown as SendBackQueueItemLike[],
    companions,
    60,
    flags.assume_enforce,
  );
  return {
    items: ensureCanonicalSids(selected as unknown as SendBackItemSpec[]),
    held_ungrounded: heldUngrounded,
    overflow_count: overflow.length,
    assume_injected: assumeInjected,
    assume_silence_exempt: assumeSilenceExempt,
  };
}

export interface PostSendBackSyncResult {
  text: string;
  updated_cards: number;
  retracted_forced: number;
  clause_synced: boolean;
  opening_synced: boolean;
  keystone_card_synced: boolean;
  standing_synced?: boolean;
  result_synced?: boolean;
  tally_synced?: boolean;
}

/**
 * NEW-TS2-6 (`pkgRCD` post-send-back / post-gate housekeeping):
 * 1. Updates stale `RULING -- Challenger/Defender premise N -- UNEXHIBITED`,
 *    `RULING -- Premise N against the defender/challenger -- UNEXHIBITED`, and bare
 *    `RULING -- Premise N -- UNEXHIBITED` cards whenever the final `CONCEDED LINKS` /
 *    `CHALLENGER CONCEDED LINKS` line spares that premise (Run TS2 Terra 1360 L125/135,
 *    Qwen 4 Max L110/116/122).
 * 2. Updates stale `RULING -- D<i> vs C<j> -- DEFENDER/CHALLENGER LINK BROKEN` cards and
 *    retracts stale `FORCED: D<i> vs C<j>` lines when `COLLISION POINTS` cleared the pair
 *    to `UNDERDETERMINED` or `STANDS` (Qwen 4 Max L28/30/33, L128/134/140).
 * 3. Syncs stale `RULING -- KEYSTONE D<n>` cards against `KEYSTONE: D<n> -- STANDS|BROKEN`
 *    (Qwen 4 Max L146/150).
 * 4. Syncs stale `CLAUSE: ... n=<n> w=<w> k=<k>` and opening `BROKEN/PARTIAL/HELD` Line 1
 *    prose against actual post-send-back `k`, `w`, `n`, keystone, and defense standing
 *    (Qwen 4 Max L1 & L17).
 */
/**
 * Wave AK (`W-AK-8`, Run 32 `chatgpt 1466` Commitment 15 Keystone Guard):
 * Deterministic Commitment 15 consistency enforcement: a judge CANNOT keep `KEYSTONE: D<n> -- STANDS`
 * while its own `CONCEDED LINKS` line explicitly counts `LINK <n>` (or a Premise `<p>` mapped to `LINK <n>`
 * in `DR2`, or Premise `<n>` explicitly ruled `CONCEDED` when `DR2` is absent). Rewrites the keystone
 * line to `BROKEN` with full non-destructive `[superseded original STANDS under Commitment 15 (pkgRCD): ...]`
 * provenance and syncs any stale `RULING -- D<n> keystone -- STANDS` card.
 */
export interface DefenderKeystoneCountedPremiseHit {
  counted: boolean;
  keyNum: number | null;
  keyState: string | null;
  directLinkHit: boolean;
  mappedPrem: number | null;
}

/**
 * Wave AR (`BUG-R38-1`):
 * Resolves whether a judgment's `CONCEDED LINKS` line already counts the Defender Keystone `D<n>`'s
 * own link or mapped `DR2` premise (used by the Stage-1 `E-KEY RIGHT: STANDS` flip-flop guard in
 * `orchestrator/stages_panel.ts`).
 */
export function findDefenderKeystoneCountedPremise(
  rawText: string,
  rounds?: { DR2?: string | null } | null,
  opts?: { fallbackKeystoneLine?: string | null },
): DefenderKeystoneCountedPremiseHit {
  const empty: DefenderKeystoneCountedPremiseHit = {
    counted: false,
    keyNum: null,
    keyState: null,
    directLinkHit: false,
    mappedPrem: null,
  };
  const input = String(rawText || '');
  if (!input.trim()) return empty;
  const unwrapped = krulText(input).T || input;
  const lines = unwrapped.split('\n');
  const cleanLeading = (s: string): string => s.replace(/[*_`]+/g, '').replace(/^[\s\-\u2022>#]+/, '').trim();
  const kLine =
    lines.find(l => /^KEYSTONE\s*:/i.test(cleanLeading(l))) ||
    (opts?.fallbackKeystoneLine && /^KEYSTONE\s*:/i.test(cleanLeading(opts.fallbackKeystoneLine))
      ? opts.fallbackKeystoneLine
      : null);
  const dConcLine = lines.find(l => /^CONCEDED\s+LINKS\s*:/i.test(cleanLeading(l)));
  if (!kLine || !dConcLine) return empty;
  const kClean = cleanLeading(kLine);
  const km = kClean.match(
    /^KEYSTONE\s*:\s*D(\d+)(?:\s+vs\.?\s+C\d+)?(?:\s*\([^)]*\))?\s*(?:(?:--|\u2014|\u2013|-|:)\s*|\s+)(STANDS|BROKEN|WITHDRAWN|UNDERDETERMINED)\b/i,
  );
  if (!km) return empty;
  const keyNum = Number(km[1]);
  const keyState = km[2].toUpperCase();
  const dConcClean = cleanLeading(dConcLine);
  const dConcM = dConcClean.match(/^CONCEDED\s+LINKS\s*:\s*(\d+)/i);
  const dConc = dConcM ? Number(dConcM[1]) : 0;
  if (dConc <= 0) {
    return { counted: false, keyNum, keyState, directLinkHit: false, mappedPrem: null };
  }
  const countedPrems = extractCountedPremiseNumsFromLine(dConcLine);
  const dConcStripped = dConcClean.replace(
    /\b(?:no\s+(?:link|premise)\s+is|none\s+(?:is|are))\s+(?:CONCEDED|UNEXHIBITED|WITHDRAWN)\b[^.;\n]*/gi,
    '',
  );
  const directLinkHit = new RegExp(
    `\\b(?:LINK\\s+${keyNum}|D${keyNum})\\b[^;\\n]*\\b(?:UNEXHIBITED|CONCEDED|WITHDRAWN)\\b`,
    'i',
  ).test(dConcStripped);
  const premToLink = rounds?.DR2 ? parsePremiseToLinkMap(rounds.DR2, 'D') : new Map<number, number>();
  let mappedPrem: number | null = null;
  if (premToLink.size > 0) {
    const found = countedPrems.find(p => premToLink.get(p) === keyNum);
    if (found !== undefined) mappedPrem = found;
  } else {
    const inlineMapped = countedPrems.find(p =>
      new RegExp(`\\bPremise\\s+${p}\\b[^;\\n]{0,40}\\(\\s*(?:LINK\\s+${keyNum}|D${keyNum})\\b`, 'i').test(
        dConcStripped,
      ),
    );
    if (inlineMapped !== undefined) {
      mappedPrem = inlineMapped;
    } else if (countedPrems.includes(keyNum)) {
      mappedPrem = keyNum;
    }
  }
  return {
    counted: directLinkHit || mappedPrem !== null,
    keyNum,
    keyState,
    directLinkHit,
    mappedPrem,
  };
}

/**
 * Wave AS (`v0.55.0`, Item 1 / `WALL-15804` / Ruling 116):
 * Automatic count-only Commitment 15 keystone flipping (`W-AK-8` Defender & `W-AL-1` Challenger)
 * has been retired (removed to keep 0 dead exports under `W2-01`). Counted premises lower standing
 * (`PROP-DEPENDENT` at c=1, `COLLAPSED` at c>=2) without rewriting `KEYSTONE: STANDS` to `BROKEN`.
 */

export function collectMovedLinksBetweenTexts(beforeText: string, afterText: string): string[] {
  const moved = new Set<string>();
  // Wave R (`BUG-TS15-4`): unwrap JSON-wrapped raw judge payloads via `krulText` so diff helpers
  // never receive raw JSON strings (Run 15 JSON-wrapped seats).
  const bText = krulText(beforeText).T;
  const aText = krulText(afterText).T;
  const beforePairs = extractPairGradesFromText(bText);
  const afterPairs = extractPairGradesFromText(aText);
  for (const [pk, oldG] of Object.entries(beforePairs)) {
    const newG = afterPairs[pk];
    if (!newG || oldG === newG) continue;
    const pm = pk.match(/^(D\d+)\s+VS\s+(C\d+)$/i);
    if (!pm) continue;
    if (oldG === 'DEFENDER LINK BROKEN' && newG !== 'DEFENDER LINK BROKEN') {
      moved.add(pm[1].toUpperCase());
    }
    if (oldG === 'CHALLENGER LINK BROKEN' && newG !== 'CHALLENGER LINK BROKEN') {
      moved.add(pm[2].toUpperCase());
    }
  }
  const extractConceded = (txt: string, re: RegExp): Set<number> => {
    const ln = txt.split('\n').find(l => re.test(l));
    return ln ? new Set(extractCountedPremiseNumsFromLine(ln)) : new Set<number>();
  };
  const oldDefC = extractConceded(bText, /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*\d+/i);
  const newDefC = extractConceded(aText, /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*\d+/i);
  for (const n of oldDefC) if (!newDefC.has(n)) moved.add(`D${n}`);
  const oldChalC = extractConceded(bText, /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i);
  const newChalC = extractConceded(aText, /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i);
  for (const n of oldChalC) if (!newChalC.has(n)) moved.add(`C${n}`);
  return [...moved];
}

/** Wave L Item 7 (`BUG-TS9-STALE-TAIL`): noun-phrase link-failure tails (`D6's collision failure`). */
export const STALE_TAIL_NOUN_FAILURE_RE =
  /(?:'s|\u2019s)?\s+(?:collision\s+failure|link\s+failure|timing\s+failure|failure\s+at\s+(?:the\s+)?collision)\b/i;
/** Wave L Item 7: concessive phrases that keep a failure note asserted (`does not change the fact ...`). */
export const STALE_TAIL_CONCESSIVE_RE = /\b(?:does|do|did)\s+not\s+(?:change|alter|affect|undo|erase|remove)\b/gi;
/** Wave L Item 7: `no <collision/rule> ... breaks/fails` negates the failure verb's own subject. */
export const STALE_TAIL_NO_SUBJECT_NEGATION_RE = /\b(?:no|nothing)\s+(?:[\w-]+\s+){0,6}?(?:breaks?|fails?)\b/i;
/** Wave L Item 7: spelled-out UNEXHIBITED/CONCEDED grade count on a CHAIN MARK line. */
export const STALE_TAIL_GRADE_COUNT_RE =
  /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:(?:UNEXHIBITED|CONCEDED)\s+(?:grades?|premises?|links?)|(?:[a-z-]+\s+){0,2}(?:grades?|premises?|links?)\s+(?:are|is|were|was|remain|remains|stand|stands)\s+(?:counted\s+(?:as\s+)?)?(?:UNEXHIBITED|CONCEDED))\b/i;
/** Wave P (`BUG-TS13-2`) + Wave Q (`BUG-TS14-2`) + Wave R (`BUG-TS15-4`) + Wave S (`BUG-TS16-2`) + Wave W (`BUG-TS19-5`) + Wave X (`BUG-TS20-5`) + Wave Y (`BUG-TS21-1`) + Wave Z (`BUG-TS22-5`) + Wave AA (`BUG-TS23-4`): singular/uncounted stale conceded-premise and unanswered-press prose on a summary/CHAIN MARK/FLOATING line whose side now has 0 conceded links after recompute (including `answer to one listed press fails` and `does not fit that account as answered`, Run 23 `1437 L1/L107`). */
export const STALE_TAIL_ZERO_CONCEDED_PROSE_RE =
  /\b(?:(?:[DC]\d+(?:['\u2019]s)?\s+(?:[a-z-]+\s+){0,3})?(?:premises?|links?|gaps?|steps?|claims?|readings?|assumptions?|assertions?)\s+(?:is|was|remains|are|were|remain|stand|stands)\s+(?:counted\s+(?:as\s+)?)?(?:unexhibited|conceded)|premises?\s+\d+(?:\s*,\s*\d+)*(?:\s*,?\s*and\s+\d+)?\s+(?:is|was|remains|are|were|remain)\s+counted|[DC]\d+(?:['\u2019]s)?\s+(?:unexhibited|conceded)\s+[a-z][a-z-]*|[DC]\d+\s+(?:is|was|remains)\s+(?:counted\s+(?:as\s+)?)?(?:unexhibited|conceded)|counted\s+(?:as\s+)?(?:unexhibited|conceded)|(?:gap|premise|link)\s+counted\s+above|(?:one|\d+|a)\s+(?:pressed\s+)?(?:analogy|witness|press|premise)\s+(?:is|was|remains)\s+unanswered|fail(?:s|ed)?\s+the\s+count|(?:the\s+)?(?:separate\s+)?(?:given-fact|assumed-fact|unanswered-witness|counted)\s+defect\s+(?:affects?|breaks?|overturns?|decides?|defeats?)\s+the\s+verdict|(?:notwithstanding|despite)\s+(?:(?:the|its|those|these|one|two|three|four|five|six|\d+)\s+){0,2}unanswered\s+(?:press(?:es)?|witness(?:es)?|premises?)|(?:the\s+)?(?:one|two|three|four|five|six|\d+)\s+(?:challenger|defender)\s+(?:premises?|links?)\s+counted\s+above\s+fail(?:s|ed)?|answers?\s+to\s+(?:(?:the|one|two|three|four|five|six|\d+)\s+){0,2}(?:listed|pressed)\s+(?:press(?:es)?|witness(?:es)?)\s+(?:do|did)\s+not\s+(?:meet|show\s+the\s+fit)|(?:the\s+)?answers?\s+to\s+(?:(?:one|a|the|two|three|four|five|six|\d+)\s+){0,2}(?:listed\s+|pressed\s+)?press(?:es)?\s+fail(?:s|ed)?|does\s+not\s+fit\s+(?:that|the)\s+account\s+as\s+answered|links?\s+cannot\s+take\s+(?:these|those|the)\s+rows?)\b/i;

export interface ChangedAnswerCheckDelta {
  side: 'DEF' | 'CHAL';
  verse: string;
  old_grade: 'MEETS' | 'MISSES' | 'FAILS';
  new_grade: 'MEETS' | 'MISSES' | 'FAILS';
  delta_meets: number;
  /** Optional nearest same-side `ANSWER CHECK:` verses around this line for block-aware per-point routing. */
  neighbor_verses?: string[];
  /** Wave W (`BUG-TS19-5`): explicit premise number tagged on the `ANSWER CHECK:` line (e.g. `[CR4, defender Premise 3]` -> `3`) for exact premise->link->point routing before verse heuristics. */
  premise_num?: number | null;
  /** Wave W (`BUG-TS19-5`): explicit link ID (`D<n>`/`C<n>`) tagged on the `ANSWER CHECK:` line, when present. */
  link_id?: string | null;
}

/**
 * Wave Q (`BUG-TS14-2`) + Wave W (`BUG-TS19-5`): detects `ANSWER CHECK:` lines whose grade
 * (`MEETS`/`MISSES`/`FAILS`) changed between `beforeText` and `afterText` (e.g. after `E-ANS`
 * send-back or Gate edits), returning exact side + verse + `delta_meets` (`+1` / `-1`) +
 * explicit `premise_num`/`link_id` (when tagged) + neighbor verses for Step `5c` tally sync.
 */
interface ParsedAnswerCheckEntry {
  lineIdx: number;
  side: 'DEF' | 'CHAL';
  verse: string;
  grade: 'MEETS' | 'MISSES' | 'FAILS';
  premise_num: number | null;
  link_id: string | null;
}

/**
 * Wave BB (`BUG-R50-2`): Parse all `ANSWER CHECK:` lines with `MEETS|MISSES|FAILS`, tolerating
 * `[CRn]`/`[DRn]`-omitted Send-Back/Gate `CHANGE TO` updates (e.g. TS50 Terra L50 `ANSWER CHECK:
 * Hebrews 7:14 -- MEETS`, L57 `ANSWER CHECK: Isaiah 7:14 -- MEETS`) by inheriting side from the
 * nearest preceding (or following) tagged `ANSWER CHECK:` line.
 */
function parseAnswerCheckEntries(lines: string[]): ParsedAnswerCheckEntry[] {
  const raw: Array<{
    lineIdx: number;
    explicitSide: 'DEF' | 'CHAL' | null;
    verse: string;
    grade: 'MEETS' | 'MISSES' | 'FAILS';
    premise_num: number | null;
    link_id: string | null;
    headerPart: string;
  }> = [];
  for (let idx = 0; idx < lines.length; idx++) {
    const cl = lines[idx]
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .trim();
    if (!/^ANSWER\s+CHECK\s*:/i.test(cl)) continue;
    const gm = cl.match(/(?:--|\u2014|\u2013)\s*(MEETS|MISSES|FAILS)\b/i);
    if (!gm) continue;
    const sm =
      cl.match(/\[\s*(CR|DR)\s*[1-4]\b[^\]]*\]/i) ||
      cl.match(/(?:--|\u2014|\u2013)\s*(CR|DR)[1-4]\b/i);
    let explicitSide: 'DEF' | 'CHAL' | null = sm ? (/^CR/i.test(sm[1]) ? 'DEF' : 'CHAL') : null;
    const headerPart =
      cl.split(/(?:--|\u2014|\u2013)\s*(?:MEANS\s*:|ANSWER\s*:|MEETS\b|MISSES\b|FAILS\b)/i)[0] ||
      (sm ? sm[0] : cl);
    if (!explicitSide) {
      if (/\bDEFENDER\b/i.test(headerPart)) explicitSide = 'DEF';
      else if (/\bCHALLENGER\b/i.test(headerPart)) explicitSide = 'CHAL';
    }
    const vm = cl.match(/^ANSWER\s+CHECK\s*:\s*(.+?)\s*(?:--|\u2014|\u2013)/i);
    const grade = gm[1].toUpperCase() as 'MEETS' | 'MISSES' | 'FAILS';
    const premM = headerPart.match(/\b(?:(defender|challenger)\s+)?Premise\s+(\d+)\b/i);
    const linkM =
      explicitSide === 'DEF'
        ? headerPart.match(/\b(D\d+)\b/i)
        : explicitSide === 'CHAL'
          ? headerPart.match(/\b(C\d+)\b/i)
          : headerPart.match(/\b([DC]\d+)\b/i);
    if (!explicitSide && linkM) {
      explicitSide = /^D/i.test(linkM[1]) ? 'DEF' : 'CHAL';
    }
    raw.push({
      lineIdx: idx,
      explicitSide,
      verse: (vm ? vm[1] : '').trim(),
      grade,
      premise_num: premM ? Number(premM[2]) : null,
      link_id: linkM ? linkM[1].toUpperCase() : null,
      headerPart,
    });
  }
  const out: ParsedAnswerCheckEntry[] = [];
  for (let i = 0; i < raw.length; i++) {
    let side = raw[i].explicitSide;
    if (!side) {
      for (let p = i - 1; p >= 0; p--) {
        if (raw[p].explicitSide) {
          side = raw[p].explicitSide;
          break;
        }
      }
    }
    if (!side) {
      for (let n = i + 1; n < raw.length; n++) {
        if (raw[n].explicitSide) {
          side = raw[n].explicitSide;
          break;
        }
      }
    }
    if (!side) continue;
    let premiseNum = raw[i].premise_num;
    if (premiseNum !== null) {
      const pm = raw[i].headerPart.match(/\b(defender|challenger)\s+Premise\s+\d+\b/i);
      if (pm && (side === 'DEF' ? !/^d/i.test(pm[1]) : !/^c/i.test(pm[1]))) {
        premiseNum = null;
      }
    }
    out.push({
      lineIdx: raw[i].lineIdx,
      side,
      verse: raw[i].verse,
      grade: raw[i].grade,
      premise_num: premiseNum,
      link_id: raw[i].link_id,
    });
  }
  return out;
}

export function collectChangedAnswerChecksBetweenTexts(
  beforeText: string,
  afterText: string,
): ChangedAnswerCheckDelta[] {
  // Wave R (`BUG-TS15-4`): unwrap JSON-wrapped judgment payloads before scanning ANSWER CHECK lines.
  const before = parseAnswerCheckEntries(String(krulText(beforeText).T || '').split('\n'));
  const after = parseAnswerCheckEntries(String(krulText(afterText).T || '').split('\n'));
  const deltas: ChangedAnswerCheckDelta[] = [];
  for (const side of ['DEF', 'CHAL'] as const) {
    const bSide = before.filter(x => x.side === side);
    const aSide = after.filter(x => x.side === side);
    const len = Math.min(bSide.length, aSide.length);
    for (let i = 0; i < len; i++) {
      const oldG = bSide[i].grade;
      const newG = aSide[i].grade;
      if (oldG === newG) continue;
      const deltaMeets = (newG === 'MEETS' ? 1 : 0) - (oldG === 'MEETS' ? 1 : 0);
      if (deltaMeets !== 0) {
        const neighbors: string[] = [];
        for (let d = 1; d <= 4; d++) {
          if (i - d >= 0 && aSide[i - d].verse) neighbors.push(aSide[i - d].verse);
          if (i + d < aSide.length && aSide[i + d].verse) neighbors.push(aSide[i + d].verse);
        }
        deltas.push({
          side,
          verse: aSide[i].verse || bSide[i].verse,
          old_grade: oldG,
          new_grade: newG,
          delta_meets: deltaMeets,
          neighbor_verses: neighbors,
          premise_num: aSide[i].premise_num ?? bSide[i].premise_num ?? null,
          link_id: aSide[i].link_id ?? bSide[i].link_id ?? null,
        });
      }
    }
  }
  return deltas;
}

const STALE_TAIL_COUNT_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

export function staleTailWordToCount(tok: string): number | null {
  const t = String(tok || '').trim().toLowerCase();
  if (/^\d+$/.test(t)) return Number(t);
  return Object.prototype.hasOwnProperty.call(STALE_TAIL_COUNT_WORDS, t) ? STALE_TAIL_COUNT_WORDS[t] : null;
}

export function collectMovedConcededSidesBetweenTexts(
  beforeText: string,
  afterText: string,
): Array<'DEFENDER' | 'CHALLENGER'> {
  const sides: Array<'DEFENDER' | 'CHALLENGER'> = [];
  // Wave R (`BUG-TS15-4`): unwrap JSON-wrapped raw judgment payloads via `krulText`.
  const bText = krulText(beforeText).T;
  const aText = krulText(afterText).T;
  const readCount = (txt: string, re: RegExp): number | null => {
    const ln = txt.split('\n').find(l => re.test(l));
    const m = ln ? ln.replace(/[*_`]+/g, '').match(/CONCEDED\s+LINKS\s*:\s*(\d+)/i) : null;
    return m ? Number(m[1]) : null;
  };
  const oldDefN = readCount(bText, /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*\d+/i);
  const newDefN = readCount(aText, /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*\d+/i);
  if (oldDefN !== null && newDefN !== null && oldDefN !== newDefN) sides.push('DEFENDER');
  const oldChalN = readCount(bText, /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i);
  const newChalN = readCount(aText, /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i);
  if (oldChalN !== null && newChalN !== null && oldChalN !== newChalN) sides.push('CHALLENGER');
  return sides;
}

export function syncPostSendBackJudgmentLines(
  rawText: string,
  opts?: {
    movedPairs?: Array<{ pair: string; old_grade: string; new_grade: string; sid: string }>;
    movedLinks?: Iterable<string>;
    movedConcededSides?: Iterable<'DEFENDER' | 'CHALLENGER'>;
    origVerdict?: string | null;
    /** Wave M (`BUG-TS11-GATE-STALE-LINES`): sync standalone DEFENSE/CHALLENGE STANDING and RESULT lines against recomputed counts/rd386 (default true; pass false pre-Gate so soft E-SCK asks the judge once first). */
    syncStandingAndResult?: boolean;
    /** Wave N (`BUG-TS12-1`): true when send-back or Gate changed `WHICH HOLDS` so Step `5c` syncs `FINAL`. */
    whichHoldsChanged?: boolean;
    /** Wave Q (`BUG-TS14-2`): `ANSWER CHECK:` lines whose `MEETS`/`MISSES`/`FAILS` grade changed in this step. */
    changedAnswerChecks?: ChangedAnswerCheckDelta[];
    /** Wave BC (`WALL-15923 1(c)`): true only when the seat actually underwent a send-back (`sbItems.length > 0`); false on cure-only or 0-send-back seats so stamps omit "after send-back recompute". */
    hadSendBack?: boolean;
    /** Wave T v3 (`BUG-TS17-5` / Claude `WALL-15323 B2(a)`) + Wave U (`W4 N1`): rounds map (`DR2`/`CR3`/`CR2`) or explicit premise->link maps so bare `Premise N` cards map to their true link ID instead of blindly assuming `Premise n === Link n`. */
    rounds?: { DR2?: string; CR3?: string; CR2?: string; [key: string]: string | undefined };
    defPremiseToLink?: Map<number, number> | Record<number, number>;
    chalPremiseToLink?: Map<number, number> | Record<number, number>;
    /** Wave BH (`WALL-15966 B6`): sides whose Gate standing/conceded edit was rejected (RECORD-ONLY/failed Gate) and must NOT be overwritten by pkgRCD. */
    blockedStandingSides?: Iterable<'DEFENDER' | 'CHALLENGER'>;
  },
): PostSendBackSyncResult {
  // Wave Q (`BUG-TS14-1`): sweep untouched pass-1 / K-SU collision lines so 0 duplicate `GROUND:`
  // markers survive post-send-back sync.
  let text = sweepDuplicateGroundMarkersInText(String(rawText || ''));
  let textLines = text.split('\n');
  let updatedCards = 0;
  let retractedForced = 0;
  let clauseSynced = false;
  let openingSynced = false;
  let keystoneCardSynced = false;
  let standingSynced = false;
  let resultSynced = false;
  let tallySynced = false;
  const doSyncStandingAndResult = opts?.syncStandingAndResult !== false;
  const hasSendBack = opts?.hadSendBack !== false;
  const recomputeTag = hasSendBack ? 'after send-back recompute (pkgRCD)' : 'recompute (pkgRCD)';
  const recomputeGateTag = hasSendBack ? 'after send-back/gate recompute (pkgRCD)' : 'recompute (pkgRCD)';
  const recomputeShort = hasSendBack ? 'after send-back' : 'recompute';
  const movedConcededSides = new Set<'DEFENDER' | 'CHALLENGER'>(opts?.movedConcededSides || []);
  const blockedStandingSides = new Set<'DEFENDER' | 'CHALLENGER'>(opts?.blockedStandingSides || []);
  // Wave V v2 (Claude `BUG F2`): track premises moved to `SPARED (pkgRCD)` (both freshly flipped
  // and already-spared on idempotent re-runs) so stale non-header prose asserting that spared
  // premise is still counted gets annotated cleanly without touching protected header/card lines.
  const sparedPremises = new Map<string, { side: 'DEFENDER' | 'CHALLENGER'; pNum: number; linkId: string | null }>();
  const recordSparedPremise = (
    side: 'DEFENDER' | 'CHALLENGER',
    pNum: number,
    linkId: string | null,
  ): void => {
    const key = `${side}:${pNum}`;
    const prev = sparedPremises.get(key);
    if (!prev || (!prev.linkId && linkId)) {
      sparedPremises.set(key, { side, pNum, linkId });
    }
  };

  const movedPairs = opts?.movedPairs || [];
  // Wave K v3 (`WALL-14956 N1`): track links actually moved off BROKEN/UNEXHIBITED by send-back,
  // Gate, or pkgRCD recompute so `markSupersededStaleLinkTail` NEVER stamps an unmoved raw judge
  // self-contradiction as `[superseded after send-back recompute (pkgRCD): ...]`.
  const movedLinks = new Set<string>();
  if (opts?.movedLinks) {
    for (const id of opts.movedLinks) {
      const norm = String(id || '').trim().toUpperCase();
      if (/^[DC]\d+$/.test(norm)) movedLinks.add(norm);
    }
  }
  const movedPairsByKey = new Map<string, { dMoved: boolean; cMoved: boolean }>();
  for (const mp of movedPairs) {
    const pm = String(mp.pair || '').trim().match(/^(D\d+)\s+VS\.?\s+(C\d+)$/i);
    if (!pm) continue;
    const oldG = String(mp.old_grade || '').toUpperCase();
    const newG = String(mp.new_grade || '').toUpperCase();
    const pairKey = `${pm[1].toUpperCase()} VS ${pm[2].toUpperCase()}`;
    const entry = movedPairsByKey.get(pairKey) || { dMoved: false, cMoved: false };
    if (oldG === 'DEFENDER LINK BROKEN' && newG !== 'DEFENDER LINK BROKEN') {
      movedLinks.add(pm[1].toUpperCase());
      entry.dMoved = true;
    }
    if (oldG === 'CHALLENGER LINK BROKEN' && newG !== 'CHALLENGER LINK BROKEN') {
      movedLinks.add(pm[2].toUpperCase());
      entry.cMoved = true;
    }
    movedPairsByKey.set(pairKey, entry);
  }
  if (movedPairs.length > 0) {
    const synced = syncAppliedPairMentions(textLines, movedPairs);
    if (synced.updated_count > 0) {
      textLines = synced.lines;
      updatedCards += synced.updated_count;
    }
  }

  const finalPairGrades = extractPairGradesFromText(textLines.join('\n'));
  // Wave S (`BUG-TS16-2` / Claude `WALL-15279 B2b`): map `P<n>` point labels from `POINTS AT ISSUE`
  // and `COLLISION POINTS` to their `{ dId, cId, pairKey }` so bare point-label ruling cards
  // (`RULING -- P1 -- DEFENDER LINK BROKEN`, `chatgpt 1416 L38-47`) and `KEYSTONE` prose (`broken at P1 and P4`,
  // `L17`) resolve deterministically to their actual post-send-back collision pair grades.
  const pointToPair: Record<string, { dId: string; cId: string; pairKey: string }> = {};
  for (const ln of textLines) {
    const cl = ln.replace(/[*_`]+/g, '').trim();
    const pmA = cl.match(/^(P\d+)\s*(?::|--|\u2014|\u2013|\()\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (pmA) {
      const pt = pmA[1].toUpperCase();
      const dId = pmA[2].toUpperCase();
      const cId = pmA[3].toUpperCase();
      if (!pointToPair[pt]) pointToPair[pt] = { dId, cId, pairKey: `${dId} VS ${cId}` };
      continue;
    }
    const pmB = cl.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b[^\n]*\bPOINT\s*:\s*(P\d+)\b/i);
    if (pmB) {
      const pt = pmB[3].toUpperCase();
      const dId = pmB[1].toUpperCase();
      const cId = pmB[2].toUpperCase();
      if (!pointToPair[pt]) pointToPair[pt] = { dId, cId, pairKey: `${dId} VS ${cId}` };
    }
  }
  const dConcLine = textLines.find(l => /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*\d+/i.test(l));
  const cConcLine = textLines.find(l => /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i.test(l));
  const readConcededTotal = (ln: string | undefined): number | null => {
    const m = ln ? ln.replace(/[*_`]+/g, '').match(/CONCEDED\s+LINKS\s*:\s*(\d+)/i) : null;
    return m ? Number(m[1]) : null;
  };
  const defConcededTotal = readConcededTotal(dConcLine);
  const chalConcededTotal = readConcededTotal(cConcLine);
  const rawDefCounted = dConcLine ? new Set(extractCountedPremiseNumsFromLine(dConcLine)) : null;
  const rawChalCounted = cConcLine ? new Set(extractCountedPremiseNumsFromLine(cConcLine)) : null;
  // Wave T (`BUG-TS17-2`) + Wave BC (`WALL-15923 1(b)`): fail closed whenever `CONCEDED LINKS: N`
  // yields fewer parsed premise numbers than declared `N` (`parsed.size < declaredCount`) so
  // truncated/corrupted lines never blindly flip kept UNEXHIBITED/CONCEDED RULING cards to SPARED
  // (`sol 1417 L107`, `TS51 1519 sol L17/L18/L40/L45`).
  const defCounted =
    rawDefCounted && defConcededTotal !== null && rawDefCounted.size < defConcededTotal
      ? null
      : rawDefCounted;
  const chalCounted =
    rawChalCounted && chalConcededTotal !== null && rawChalCounted.size < chalConcededTotal
      ? null
      : rawChalCounted;

  // Wave T v3 (`BUG-TS17-5` / Claude `WALL-15323 B2(a)`) + Wave U (`W4 N1` / `WALL-15337`/`15340`):
  // build premise->link lookup maps from `CONCEDED LINKS` inline `(LINK N)` / `(D/C<k>)` hints,
  // fallback round (`CR2` when `CR3` items carry no `LINK n`), primary round (`DR2`/`CR3`), and explicit opts.
  const buildPremiseMap = (
    concLine: string | undefined,
    primaryRoundText: string | undefined,
    fallbackRoundText: string | undefined,
    expectedPrefix: 'D' | 'C',
    explicitMap: Map<number, number> | Record<number, number> | undefined,
  ): Map<number, number> => {
    const out = new Map<number, number>();
    if (concLine) {
      const cleanConc = concLine.replace(/[*_`]+/g, '');
      const concRe = new RegExp(`\\bPremise\\s+(\\d+)\\s*\\(\\s*(?:LINK\\s+|${expectedPrefix})(\\d+)\\b`, 'gi');
      for (const m of cleanConc.matchAll(concRe)) {
        out.set(Number(m[1]), Number(m[2]));
      }
    }
    if (fallbackRoundText) {
      for (const [p, l] of parsePremiseToLinkMap(fallbackRoundText, expectedPrefix).entries()) {
        out.set(p, l);
      }
    }
    if (primaryRoundText) {
      for (const [p, l] of parsePremiseToLinkMap(primaryRoundText, expectedPrefix).entries()) {
        out.set(p, l);
      }
    }
    if (explicitMap) {
      if (explicitMap instanceof Map) {
        for (const [p, l] of explicitMap.entries()) out.set(Number(p), Number(l));
      } else {
        for (const [k, v] of Object.entries(explicitMap)) {
          const p = Number(k);
          const l = Number(v);
          if (Number.isInteger(p) && Number.isInteger(l) && l > 0) out.set(p, l);
        }
      }
    }
    return out;
  };
  const defPremToLink = buildPremiseMap(dConcLine, opts?.rounds?.DR2, undefined, 'D', opts?.defPremiseToLink);
  const chalPremToLink = buildPremiseMap(cConcLine, opts?.rounds?.CR3, opts?.rounds?.CR2, 'C', opts?.chalPremiseToLink);

  // 0b. Wave BI (`BUG-TS57-3`): when a collision was retracted off `BROKEN` (e.g. `Helium` `D6 vs C3`
  //     retracted to `UNDERDETERMINED`), clear any stale `Premise N: UNEXHIBITED` item tied solely to
  //     that retracted collision (`C3` / `D<k>` in `movedLinks` and no longer broken) and decrement
  //     its side's `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` header cleanly so `RULING` cards,
  //     `STANDING`, `RESULT`, and `FINAL` stay 100% synchronized. Never clears unmoved links or
  //     independent non-collision grounds (`CONCEDED (stated)`, `STILL-ASSERT`, `OUTSIDE APPEAL`,
  //     `LOAD-BEARING DROP`, `borrowed from contested`, `Commitment 5`, `unanswered` witness).
  let effectiveDefConcededTotal = defConcededTotal;
  let effectiveChalConcededTotal = chalConcededTotal;
  let effectiveDefCounted = defCounted ? new Set(defCounted) : null;
  let effectiveChalCounted = chalCounted ? new Set(chalCounted) : null;
  if (movedLinks.size > 0) {
    const independentPremGroundRe =
      /\b(?:CONCEDED\s*\(stated\)|LOAD-BEARING\s+DROP|STILL-ASSERT|OUTSIDE\s+APPEAL|borrowed\s+from\s+contested|Commitment\s+5\b|unanswered\b|left\s+unanswered|no\s+layer\s+footing|fewer\s+than\s+two)\b/i;
    const isLinkStillBrokenEarly = (linkId: string): boolean => {
      const id = linkId.toUpperCase();
      const isDef = id.startsWith('D');
      for (const [pk, gr] of Object.entries(finalPairGrades)) {
        if (isDef ? pk.startsWith(`${id} VS `) : pk.endsWith(` VS ${id}`)) {
          if (isDef && gr === 'DEFENDER LINK BROKEN') return true;
          if (!isDef && gr === 'CHALLENGER LINK BROKEN') return true;
        }
      }
      if (isDef && textLines.some(l => new RegExp(`^\\s*[*_\`]*${id}\\s*:\\s*WITHDRAWN\\b`, 'i').test(l))) {
        return true;
      }
      return false;
    };
    const buildRulingPremLinkMap = (side: 'DEFENDER' | 'CHALLENGER'): Map<number, string> => {
      const m = new Map<number, string>();
      const sidePat = side === 'DEFENDER' ? 'defender' : 'challenger';
      const pfx = side === 'DEFENDER' ? 'D' : 'C';
      const rx = new RegExp(
        `RULING\\s*(?:--|\\u2014|\\u2013|:)\\s*${sidePat}\\s+Premise\\s+(\\d+)\\s*\\(\\s*(${pfx}\\d+)\\s*\\)`,
        'i',
      );
      for (const ln of textLines) {
        const hit = ln.replace(/[*_`]+/g, '').match(rx);
        if (hit) m.set(Number(hit[1]), hit[2].toUpperCase());
      }
      return m;
    };
    const reconcileRetractedCollisionPremises = (side: 'DEFENDER' | 'CHALLENGER'): void => {
      if (blockedStandingSides.has(side)) return;
      const pfx = side === 'DEFENDER' ? 'D' : 'C';
      const clearedSideLinks = new Set(
        [...movedLinks].filter(id => id.startsWith(pfx) && !isLinkStillBrokenEarly(id)),
      );
      if (clearedSideLinks.size === 0) return;
      const concRe =
        side === 'DEFENDER'
          ? /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*(\d+)/i
          : /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*(\d+)/i;
      const concIdx = textLines.findIndex(l => concRe.test(l));
      if (concIdx < 0) return;
      const premMap = side === 'DEFENDER' ? defPremToLink : chalPremToLink;
      const rulingPremMap = buildRulingPremLinkMap(side);
      const clearedPremises: Array<{ pNum: number; linkId: string }> = [];
      const stopHdrRe =
        /^(?:COLLISION\s+POINTS|ANSWER\s+CHECK|LINK\s+TALLY|POINTS\s+AT\s+ISSUE|WHOLE\s+POSITIONS|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|OUT-OF-ROUND|RULING\b|DEFENDER\s+CHAIN|CHALLENGER\s+CHAIN|\[AUDIT\b)/i;
      for (let li = concIdx + 1; li < textLines.length; li++) {
        const rawLn = textLines[li];
        const cl = rawLn.replace(/[*_`]+/g, '').trim();
        if (!cl || stopHdrRe.test(cl)) break;
        const pm = cl.match(/^(?:[-\u2022]|\d+[.)])?\s*Premise\s+(\d+)\b(?:\s*\(\s*([DC]\d+)\s*\))?\s*(?::|--|\u2014|\u2013)\s*UNEXHIBITED\b/i);
        if (!pm) continue;
        if (/SPARED\s*\(pkgRCD/i.test(cl)) continue;
        if (independentPremGroundRe.test(cl)) continue;
        const pNum = Number(pm[1]);
        const mappedLinkNum = premMap.get(pNum);
        const linkId =
          (pm[2] ? pm[2].toUpperCase() : null) ||
          (mappedLinkNum ? `${pfx}${mappedLinkNum}` : null) ||
          rulingPremMap.get(pNum) ||
          null;
        if (!linkId || !clearedSideLinks.has(linkId)) continue;
        textLines[li] = rawLn.replace(
          /\bUNEXHIBITED\b/i,
          `SPARED (pkgRCD; superseded original UNEXHIBITED after retracted ${linkId} collision)`,
        );
        clearedPremises.push({ pNum, linkId });
        recordSparedPremise(side, pNum, linkId);
        updatedCards++;
      }
      if (clearedPremises.length > 0) {
        // Wave BI (`DEF-WBI-2`): derive `newN` strictly from the actual remaining non-spared
        // `Premise <n>: UNEXHIBITED|CONCEDED` bullets (`rem.size`) instead of blindly subtracting
        // `clearedPremises.length` from `oldN`, so an already-decremented header (`c=2` with 3
        // bullets incl. 1 stale bullet) is NEVER double-decremented to `c=1`.
        const rem = new Set<number>();
        for (let k = concIdx + 1; k < textLines.length; k++) {
          const c2 = textLines[k].replace(/[*_`]+/g, '').trim();
          if (!c2 || stopHdrRe.test(c2)) break;
          const m2 = c2.match(
            /^(?:[-\u2022]|\d+[.)])?\s*Premise\s+(\d+)\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*(?:UNEXHIBITED|CONCEDED)\b/i,
          );
          if (m2 && !/SPARED\s*\(pkgRCD/i.test(c2)) rem.add(Number(m2[1]));
        }
        const newN = rem.size;
        const concRaw = textLines[concIdx];
        const numM = concRaw.match(/^(\s*[*_`]*?(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*)(\d+)([\s\S]*)$/i);
        if (numM) {
          const oldN = Number(numM[2]);
          if (newN !== oldN) {
            const rest = numM[3] || '';
            const cleanedRest = rest
              .replace(/\bCounted\s*\(\s*\d+\s*\)\s*:/i, `Counted (${newN}):`)
              .replace(/\s*\[superseded\s+original\s+\d+\s+[^\]]*\]/gi, '');
            textLines[concIdx] = `${numM[1]}${newN} [superseded original ${oldN} ${recomputeTag}]${cleanedRest}`;
            updatedCards++;
          }
          if (side === 'DEFENDER') {
            effectiveDefConcededTotal = newN;
            effectiveDefCounted = rem;
          } else {
            effectiveChalConcededTotal = newN;
            effectiveChalCounted = rem;
          }
          movedConcededSides.add(side);
        }
      }
    };
    reconcileRetractedCollisionPremises('DEFENDER');
    reconcileRetractedCollisionPremises('CHALLENGER');
    text = textLines.join('\n');
  }

  const syncCardAppliedLine = (cardIdx: number, newGrade: string): void => {
    const isNonAdverse = /\b(?:SPARED|UNDERDETERMINED|STANDS)\b/i.test(newGrade);
    for (let j = cardIdx + 1; j < textLines.length && j <= cardIdx + 8; j++) {
      const al = textLines[j];
      const alClean = al.replace(/[*_`]+/g, '').trim();
      if (!alClean || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(alClean) || /^\[AUDIT\b/.test(al)) break;
      if (/^APPLIED(?:\s*\[superseded\s+(?:after\s+send-back\s+)?recompute[^\]]*\])?\s*:/i.test(alClean)) {
        if (isNonAdverse) {
          // Wave E v3 (`WALL-14792 Item 4 / B3`): preserve judge's verbatim original APPLIED reasoning
          // text and prefix-mark the label idempotently so re-running never double-prefixes.
          const leadWs = (al.match(/^(\s*)/) || ['', ''])[1];
          const bodyMatch = al.match(
            /^\s*[*_`]*APPLIED(?:\s*\[superseded\s+(?:after\s+send-back\s+)?recompute[^\]]*\])?\s*[*_`]*:\s*[*_`]*(.*)$/i,
          );
          const originalBody = (
            bodyMatch
              ? bodyMatch[1]
              : alClean.replace(/^APPLIED(?:\s*\[superseded\s+(?:after\s+send-back\s+)?recompute[^\]]*\])?\s*:\s*/i, '')
          ).trim();
          textLines[j] =
            `${leadWs}APPLIED [superseded ${recomputeTag}: grade moved to ${newGrade}]: ${originalBody}`;
        } else {
          const nw = al.replace(
            /;\s*so\s+[^.;\n]*\b(?:UNEXHIBITED|CONCEDED|BROKEN|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN)\b[^.;\n]*\.?/i,
            `; so ${newGrade} (pkgRCD).`,
          );
          if (nw !== al) textLines[j] = nw;
        }
        break;
      }
    }
  };

  // Wave X (`BUG-TS20-4`): detect declared `KEYSTONE: D<n> -- STANDS` link so single-link keystone
  // cards (`RULING -- D6 -- BROKEN`) resolve to `'STANDS'` (not `'UNDERDETERMINED'`) when pairs are UNDERDETERMINED.
  const keystoneStandsLine = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const keystoneStandsM = keystoneStandsLine
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i);
  const keystoneStandsId = keystoneStandsM ? keystoneStandsM[1].toUpperCase() : null;

  const getLinkActualGrade = (linkId: string, singleLinkCard = false): string | null => {
    const id = linkId.toUpperCase();
    const isDef = id.startsWith('D');
    const matchingGrades: string[] = [];
    for (const [pk, gr] of Object.entries(finalPairGrades)) {
      if (isDef ? pk.startsWith(`${id} VS `) : pk.endsWith(` VS ${id}`)) {
        matchingGrades.push(gr);
      }
    }
    if (isDef && textLines.some(l => new RegExp(`^\\s*[*_\`]*${id}\\s*:\\s*WITHDRAWN\\b`, 'i').test(l))) {
      return 'WITHDRAWN';
    }
    if (!matchingGrades.length) return null;
    if (isDef && matchingGrades.includes('DEFENDER LINK BROKEN')) return 'DEFENDER LINK BROKEN';
    if (!isDef && matchingGrades.includes('CHALLENGER LINK BROKEN')) return 'CHALLENGER LINK BROKEN';
    if (singleLinkCard && isDef && keystoneStandsId === id) {
      return 'STANDS';
    }
    if (matchingGrades.includes('UNDERDETERMINED') && !matchingGrades.includes(isDef ? 'CHALLENGER LINK BROKEN' : 'DEFENDER LINK BROKEN')) {
      return 'UNDERDETERMINED';
    }
    return 'STANDS';
  };

  for (let idx = 0; idx < textLines.length; idx++) {
    const raw = textLines[idx];
    const clean = raw.replace(/[*_`]+/g, '').trim();

    // 1. Retract stale FORCED: D<i> vs C<j> (WALL-14668 side-aware cleanup + Wave X `BUG-TS20-3`:
    //    MEANS [DR*] / ANSWER [CR*] breaks DEFENDER; MEANS [CR*] / ANSWER [DR*] breaks CHALLENGER;
    //    add ONLY the link whose side actually moved off broken to `movedLinks`, never the un-broken opponent link!)
    const parsedRetForced = parseRetractedForcedLine(clean);
    const pkgRcdRetForced = !parsedRetForced
      ? clean.match(/^RETRACTED\s*:\s*FORCED\s+(D\d+)\s+vs\.?\s+(C\d+)\s*\(/i)
      : null;
    if (parsedRetForced || pkgRcdRetForced) {
      const rfm = pkgRcdRetForced || clean.match(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/i);
      if (rfm) {
        const dId = rfm[1].toUpperCase();
        const cId = rfm[2].toUpperCase();
        const pairKey = `${dId} VS ${cId}`;
        const actual = finalPairGrades[pairKey];
        const mpInfo = movedPairsByKey.get(pairKey);
        const movedTagM = clean.match(/\b([DC]\d+)\s+moved\s+off\s+broken\b/i);
        const meansRetM = clean.match(/\bMEANS\s*\[?\s*(CR|DR)\s*[1-4]\s*\]?/i);
        const ansRetM = clean.match(/\bANSWER\s*\[?\s*(CR|DR)\s*[1-4]\s*\]?/i);
        const retBreaksSide: 'DEFENDER' | 'CHALLENGER' | null = movedTagM
          ? movedTagM[1].toUpperCase().startsWith('D')
            ? 'DEFENDER'
            : 'CHALLENGER'
          : meansRetM
            ? meansRetM[1].toUpperCase() === 'CR'
              ? 'CHALLENGER'
              : 'DEFENDER'
            : ansRetM
              ? ansRetM[1].toUpperCase() === 'CR'
                ? 'DEFENDER'
                : 'CHALLENGER'
              : null;
        if (mpInfo) {
          if (mpInfo.dMoved) movedLinks.add(dId);
          if (mpInfo.cMoved) movedLinks.add(cId);
        } else if (retBreaksSide === 'DEFENDER') {
          if (actual && actual !== 'DEFENDER LINK BROKEN') movedLinks.add(dId);
        } else if (retBreaksSide === 'CHALLENGER') {
          if (actual && actual !== 'CHALLENGER LINK BROKEN') movedLinks.add(cId);
        } else if (actual) {
          // Fallback for already-retracted legacy lines: check explicit `original <SIDE> LINK BROKEN`
          // annotations first (`1426 qwen4max` `D6 vs C5` -> `CHALLENGER` only, never `D6`), then
          // side-specific failure prose, falling back to both sides only when original side is unknown.
          const origPairRe = new RegExp(
            `\\b${dId}\\s+vs\\.?\\s+${cId}\\b[^\\n]*\\boriginal\\s+(DEFENDER|CHALLENGER)\\s+LINK\\s+BROKEN\\b`,
            'i',
          );
          const origSideM = text.match(origPairRe);
          if (origSideM) {
            if (/^D/i.test(origSideM[1])) movedLinks.add(dId);
            else movedLinks.add(cId);
          } else if (actual === 'CHALLENGER LINK BROKEN') {
            movedLinks.add(dId);
          } else if (actual === 'DEFENDER LINK BROKEN') {
            movedLinks.add(cId);
          } else {
            const chalHasForcedRef = textLines.some(l =>
              new RegExp(`\\b${cId}\\b[^\\n]{0,120}\\b(?:FORCED|fails?\\s+at|broken\\s+at)\\b`, 'i').test(l),
            );
            const defHasForcedRef = textLines.some(
              l =>
                !/^\s*[*_`]*KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i.test(l) &&
                new RegExp(`\\b${dId}\\b[^\\n]{0,120}\\b(?:FORCED|fails?\\s+at|broken\\s+at)\\b`, 'i').test(l),
            );
            if (chalHasForcedRef && !defHasForcedRef) {
              movedLinks.add(cId);
            } else if (defHasForcedRef && !chalHasForcedRef) {
              movedLinks.add(dId);
            } else {
              movedLinks.add(dId);
              movedLinks.add(cId);
            }
          }
        }
      }
      continue;
    }
    const fm = clean.match(/^FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (fm) {
      const pairKey = `${fm[1].toUpperCase()} VS ${fm[2].toUpperCase()}`;
      const actual = finalPairGrades[pairKey];
      const meansM = clean.match(/\bMEANS\s*\[?\s*(CR|DR)\s*[1-4]\s*\]?/i);
      const ansM = clean.match(/\bANSWER\s*\[?\s*(CR|DR)\s*[1-4]\s*\]?/i);
      const forcedBreaksSide: 'DEFENDER' | 'CHALLENGER' | null = meansM
        ? meansM[1].toUpperCase() === 'CR'
          ? 'CHALLENGER'
          : 'DEFENDER'
        : ansM
          ? ansM[1].toUpperCase() === 'CR'
            ? 'DEFENDER'
            : 'CHALLENGER'
          : null;
      const isStaleForced = Boolean(
        actual &&
          (forcedBreaksSide === 'DEFENDER'
            ? actual !== 'DEFENDER LINK BROKEN'
            : forcedBreaksSide === 'CHALLENGER'
              ? actual !== 'CHALLENGER LINK BROKEN'
              : actual !== 'DEFENDER LINK BROKEN' && actual !== 'CHALLENGER LINK BROKEN'),
      );
      if (isStaleForced) {
        textLines[idx] = `RETRACTED: FORCED ${fm[1].toUpperCase()} vs ${fm[2].toUpperCase()} (superseded ${recomputeShort}: pair is now ${actual}; pkgRCD)`;
        retractedForced++;
        if (forcedBreaksSide === 'DEFENDER') movedLinks.add(fm[1].toUpperCase());
        else if (forcedBreaksSide === 'CHALLENGER') movedLinks.add(fm[2].toUpperCase());
        else {
          movedLinks.add(fm[1].toUpperCase());
          movedLinks.add(fm[2].toUpperCase());
        }
      }
      continue;
    }

    const rHeader = clean.match(
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(.+)$/i,
    );
    if (!rHeader) continue;
    const subj = rHeader[1].trim();
    const rGrade = rHeader[2].trim().replace(/\s+/g, ' ').toUpperCase();

    // 2. Stale collision RULING card contradicting COLLISION POINTS (incl. compound KEYSTONE cards via REV49-6,
    //    Wave H `BUG-TS7-PKGRCD-2` optional `Collision `/`Pair ` prefix, Wave N `BUG-TS12-2` optional `P<n>, ` prefix,
    //    Wave P `BUG-TS13-1` parenthesized `P<n> (D<i> vs C<j>)` headers, and Wave S `BUG-TS16-2` bare
    //    point-label cards `RULING -- P1 -- DEFENDER LINK BROKEN` resolved via `pointToPair`).
    const colM = subj.match(/^(?:P\d+(?:,\s*|\s*\(\s*|\s+))?(?:(?:Collision|Pair)\s+)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    const barePointM = !colM ? subj.match(/^(?:(?:Collision|Point)\s+)?(P\d+)(?:\s*\([^)]*\))?$/i) : null;
    const resolvedPair = colM
      ? {
          dId: colM[1].toUpperCase(),
          cId: colM[2].toUpperCase(),
          pairKey: `${colM[1].toUpperCase()} VS ${colM[2].toUpperCase()}`,
        }
      : barePointM
        ? pointToPair[barePointM[1].toUpperCase()] || null
        : null;
    if (resolvedPair && /\(PKGRCD\)/.test(rGrade) && !/\bBROKEN\b/.test(rGrade)) {
      const { dId, cId, pairKey } = resolvedPair;
      const actual = finalPairGrades[pairKey];
      const mpInfo = movedPairsByKey.get(pairKey);
      if (mpInfo) {
        if (mpInfo.dMoved) movedLinks.add(dId);
        if (mpInfo.cMoved) movedLinks.add(cId);
      } else {
        const origPairRe = new RegExp(
          `\\b${dId}\\s+vs\\.?\\s+${cId}\\b[^\\n]*\\boriginal\\s+(DEFENDER|CHALLENGER)\\s+LINK\\s+BROKEN\\b`,
          'i',
        );
        const origSideM = text.match(origPairRe);
        if (origSideM) {
          if (/^D/i.test(origSideM[1])) movedLinks.add(dId);
          else movedLinks.add(cId);
        } else {
          if (actual && actual !== 'DEFENDER LINK BROKEN') movedLinks.add(dId);
          if (actual && actual !== 'CHALLENGER LINK BROKEN') movedLinks.add(cId);
        }
      }
      continue;
    }
    if (resolvedPair && /\bBROKEN\b/.test(rGrade)) {
      const { dId, cId, pairKey } = resolvedPair;
      const actual = finalPairGrades[pairKey];
      const defKsSync = syncDefenderKeystoneCard(raw, actual || '');
      if (defKsSync.stale_defender_break) {
        textLines[idx] = defKsSync.updated_line;
        syncCardAppliedLine(idx, actual || 'STANDS');
        updatedCards++;
        keystoneCardSynced = true;
        movedLinks.add(dId);
        continue;
      }
      const rulingBroken = rGrade.includes('CHALLENGER LINK BROKEN')
        ? 'CHALLENGER LINK BROKEN'
        : 'DEFENDER LINK BROKEN';
      if (actual && actual !== rulingBroken) {
        const sepM = raw.match(/^(.*?RULING\s*(?:--|\u2014|\u2013|:)\s*.+?\s*(?:--|\u2014|\u2013)\s*)([\s\S]+)$/i);
        if (sepM) {
          const updatedTail = sepM[2].replace(
            /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/gi,
            `${actual} (pkgRCD)`,
          );
          textLines[idx] = `${sepM[1]}${updatedTail}`;
        } else {
          textLines[idx] = raw.replace(
            /((?:--|\u2014|\u2013)\s*)(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/gi,
            `$1${actual} (pkgRCD)`,
          );
        }
        syncCardAppliedLine(idx, actual);
        updatedCards++;
        movedLinks.add(rulingBroken === 'CHALLENGER LINK BROKEN' ? cId : dId);
      }
      continue;
    }

    // 2b. WALL-14668 + Wave X (`BUG-TS20-4`): Stale bare single-link RULING card (e.g. `RULING -- D1 -- BROKEN`,
    //     `RULING -- D6 -- BROKEN`, `RULING -- Link D1 -- DEFENDER LINK BROKEN`, `RULING -- C1 -- CHALLENGER LINK BROKEN`)
    const bareLinkM = subj.match(/^(?:(?:defender|challenger)\s+)?(?:link\s+)?(D\d+|C\d+)(?:\s*\([^)]*\))?$/i);
    if (bareLinkM && /\(PKGRCD\)/.test(rGrade) && !/\bBROKEN\b/.test(rGrade)) {
      const linkId = bareLinkM[1].toUpperCase();
      movedLinks.add(linkId);
      // Wave X (`BUG-TS20-4`): normalize pre-v0.33.0 `RULING -- D6 -- UNDERDETERMINED (pkgRCD)` to
      // `STANDS (pkgRCD)` when `KEYSTONE: D6 -- STANDS` is intact (`1428 chatgpt L94/L98`).
      if (keystoneStandsId === linkId && /\bUNDERDETERMINED\s*\(PKGRCD\)/i.test(rGrade)) {
        const fixedHead = raw.replace(/\bUNDERDETERMINED\s*\(pkgRCD\)/i, 'STANDS (pkgRCD)');
        if (fixedHead !== raw) {
          textLines[idx] = fixedHead;
          updatedCards++;
          for (let j = idx + 1; j < textLines.length && j <= idx + 6; j++) {
            const al = textLines[j];
            if (!al.trim() || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(al.replace(/[*_`]+/g, '').trim())) break;
            if (/^[*_`]*APPLIED\b/i.test(al.trim())) {
              const fixedApp = al.replace(
                new RegExp(`(grade\\s+moved\\s+to\\s+${linkId}\\s+)UNDERDETERMINED\\b`, 'i'),
                '$1STANDS',
              );
              if (fixedApp !== al) textLines[j] = fixedApp;
              break;
            }
          }
        }
      }
      continue;
    }
    if (bareLinkM && /\bBROKEN\b/.test(rGrade)) {
      const linkId = bareLinkM[1].toUpperCase();
      const isDefLink = linkId.startsWith('D');
      const actualLink = getLinkActualGrade(linkId, true);
      const stillBroken = isDefLink
        ? actualLink === 'DEFENDER LINK BROKEN'
        : actualLink === 'CHALLENGER LINK BROKEN';
      if (actualLink && !stillBroken) {
        const sepM = raw.match(/^(.*?RULING\s*(?:--|\u2014|\u2013|:)\s*.+?\s*(?:--|\u2014|\u2013)\s*)([\s\S]+)$/i);
        if (sepM) {
          const updatedTail = sepM[2].replace(
            /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/gi,
            `${actualLink} (pkgRCD)`,
          );
          textLines[idx] = `${sepM[1]}${updatedTail}`;
        } else {
          textLines[idx] = raw.replace(
            /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/gi,
            `${actualLink} (pkgRCD)`,
          );
        }
        syncCardAppliedLine(idx, `${linkId} ${actualLink}`);
        updatedCards++;
        movedLinks.add(linkId);
      }
      continue;
    }

    // 3. Stale premise RULING card (explicit side, bare, OR compound premise + link like
    //    `RULING -- defender premise 6 and D6 -- UNEXHIBITED AND BROKEN` / `SPARED (pkgRCD) AND BROKEN`, WALL-14668):
    //    replaces ALL stale UNEXHIBITED/CONCEDED and BROKEN tokens in the grade tail (not just the first!).
    const hasPremBrokenOrUnx =
      /\b(?:UNEXHIBITED|CONCEDED)\b/.test(rGrade) || /\bBROKEN\b/.test(rGrade);
    if (hasPremBrokenOrUnx && !/\bVOID\b/.test(rGrade)) {
      // Wave R (`BUG-TS15-5`): also match `Defender-listed Premise N` / `Challenger-listed Premise N`
      // (`ergo 1409 L45, L51, L57, L63`).
      const mExplicitA = subj.match(/^(defender|challenger)(?:-listed|\s+listed)?\s+Premise\s+(\d+)\b/i);
      // Wave AA (`BUG-TS23-5`): match `Premise C4 (defender's list 4)` / `Premise D2 (challenger's list 2)`
      // (Run 23 `qwen4max 1435 L95-99`) before `mExplicitB`/`mBare` so `C<n>` resolves strictly to CHALLENGER
      // and `D<n>` resolves strictly to DEFENDER using the list number when present.
      const mExplicitLinkPrem = !mExplicitA
        ? subj.match(/^Premise\s+([DC])(\d+)\b(?:\s*\([^)]*\blist\s+(\d+)\b[^)]*\))?/i)
        : null;
      // Wave H (`BUG-TS7-PKGRCD-1`): match parenthetical side labels including
      // `Premise 1 (LINK 1, against the defender)` and `Premise 6 (against the challenger)`
      // so they NEVER fall through to `mBare` and invert sides.
      const mExplicitB = !mExplicitA && !mExplicitLinkPrem
        ? subj.match(
            /^Premise\s+(\d+)\s*\((?:[^)]*\bagainst\s+the\s+|[^)]*\bfor\s+the\s+|\s*)?(defender|challenger)\b[^)]*\)/i,
          )
        : null;
      const mExplicitC = !mExplicitA && !mExplicitLinkPrem && !mExplicitB
        ? subj.match(/^Premise\s+(\d+)\b[^(\n.;]{0,40}\bagainst\s+the\s+(defender|challenger)\b/i)
        : null;
      const mBare = !mExplicitA && !mExplicitLinkPrem && !mExplicitB && !mExplicitC ? subj.match(/^Premise\s+(\d+)\b/i) : null;

      let side: 'DEFENDER' | 'CHALLENGER' | null = null;
      let pNum: number | null = null;
      if (mExplicitA) {
        side = /^d/i.test(mExplicitA[1]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = Number(mExplicitA[2]);
      } else if (mExplicitLinkPrem) {
        side = /^d/i.test(mExplicitLinkPrem[1]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = mExplicitLinkPrem[3] ? Number(mExplicitLinkPrem[3]) : Number(mExplicitLinkPrem[2]);
      } else if (mExplicitB) {
        side = /^d/i.test(mExplicitB[2]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = Number(mExplicitB[1]);
      } else if (mExplicitC) {
        side = /^d/i.test(mExplicitC[2]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = Number(mExplicitC[1]);
      } else if (mBare) {
        pNum = Number(mBare[1]);
        const cands: Array<'DEFENDER' | 'CHALLENGER'> = [];
        if (effectiveDefCounted && !effectiveDefCounted.has(pNum)) cands.push('DEFENDER');
        if (effectiveChalCounted && !effectiveChalCounted.has(pNum)) cands.push('CHALLENGER');
        // Wave P (`BUG-TS13-6`) + Wave S (`BUG-TS16-1` / Claude `WALL-15279 B2a`): when
        // `movedConcededSides` identifies the side(s) whose conceded count actually moved
        // (e.g. Run 16 `sol 1415` DEFENDER 3 -> 1 keeping Premise 6, CHALLENGER stayed 0 -> 0),
        // restrict bare `Premise N` sparing strictly to `movedConcededSides` so an untouched
        // opposite side NEVER hijacks a still-counted Defender Premise 6 card to `SPARED (C6)`.
        const effectiveCands =
          movedConcededSides.size > 0
            ? cands.filter(s => movedConcededSides.has(s))
            : cands;
        const otherSideStillCounted =
          effectiveCands.length === 1 &&
          ((effectiveCands[0] === 'DEFENDER' && Boolean(effectiveChalCounted?.has(pNum))) ||
            (effectiveCands[0] === 'CHALLENGER' && Boolean(effectiveDefCounted?.has(pNum))));
        if (effectiveCands.length > 0) {
          side = disambiguateBarePremiseCardSide(
            textLines,
            idx,
            pNum,
            effectiveCands,
            null,
            otherSideStillCounted,
          );
        }
      }

      if (side && pNum !== null) {
        const premMap = side === 'DEFENDER' ? defPremToLink : chalPremToLink;
        const resolvedLink = resolvePremiseCardLinkId(subj, side, premMap);
        const countedSet = side === 'DEFENDER' ? effectiveDefCounted : effectiveChalCounted;
        const premiseSpared = Boolean(countedSet && !countedSet.has(pNum));
        const subjLinkM = subj.match(/\b(D\d+|C\d+)\b/i);
        const compoundLinkId = subjLinkM ? subjLinkM[1].toUpperCase() : null;
        const compoundLinkActual = compoundLinkId ? getLinkActualGrade(compoundLinkId) : null;
        const compoundLinkStillBroken = compoundLinkId
          ? compoundLinkId.startsWith('D')
            ? compoundLinkActual === 'DEFENDER LINK BROKEN'
            : compoundLinkActual === 'CHALLENGER LINK BROKEN'
          : false;

        const sepM = raw.match(/^(.*?RULING\s*(?:--|\u2014|\u2013|:)\s*.+?\s*(?:--|\u2014|\u2013)\s*)([\s\S]+)$/i);
        const headPrefix = sepM ? sepM[1] : '';
        let tail = sepM ? sepM[2] : raw;
        let cardChanged = false;

        if (premiseSpared && /\b(?:UNEXHIBITED|CONCEDED)\b/i.test(tail)) {
          const nw = tail.replace(
            /\b(?:UNEXHIBITED|CONCEDED(?:\s*\([^)]*\))?)\b/gi,
            'SPARED (pkgRCD)',
          );
          if (nw !== tail) {
            tail = nw;
            cardChanged = true;
          }
        }
        if (/\bBROKEN\b/i.test(tail)) {
          if (compoundLinkId && compoundLinkActual && !compoundLinkStillBroken) {
            const nw = tail.replace(
              /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/gi,
              `${compoundLinkActual} (pkgRCD)`,
            );
            if (nw !== tail) {
              tail = nw;
              cardChanged = true;
            }
          } else if (!compoundLinkId && premiseSpared) {
            const nw = tail.replace(
              /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/gi,
              'SPARED (pkgRCD)',
            );
            if (nw !== tail) {
              tail = nw;
              cardChanged = true;
            }
          }
        }

        if (cardChanged) {
          tail = tail
            .replace(/\(pkgRCD\)\s*\(pkgRCD\)/gi, '(pkgRCD)')
            .replace(/SPARED\s*\(pkgRCD\)(?:\s*(?:and|&|\/|,)\s*SPARED\s*\(pkgRCD\))+/gi, 'SPARED (pkgRCD)');
          textLines[idx] = sepM ? `${headPrefix}${tail}` : tail;
          const sparedLabel = resolvedLink
            ? `SPARED (${resolvedLink})`
            : `SPARED (${side === 'DEFENDER' ? 'defender' : 'challenger'} Premise ${pNum})`;
          syncCardAppliedLine(idx, sparedLabel);
          updatedCards++;
          movedConcededSides.add(side);
          recordSparedPremise(side, pNum, resolvedLink ? resolvedLink.toUpperCase() : null);
          if (resolvedLink) movedLinks.add(resolvedLink.toUpperCase());
          if (compoundLinkId) movedLinks.add(compoundLinkId);
        }
      }
    } else if (/SPARED\s*\(pkgRCD\)/i.test(raw)) {
      const mPremSparedA = subj.match(/^(defender|challenger)(?:-listed|\s+listed)?\s+Premise\s+(\d+)\b/i);
      const mPremSparedB = subj.match(
        /^Premise\s+(\d+)\s*\((?:[^)]*\bagainst\s+the\s+|[^)]*\bfor\s+the\s+|\s*)?(defender|challenger)\b[^)]*\)/i,
      );
      const mPremSparedC = subj.match(/^Premise\s+(\d+)\b[^(\n.;]{0,40}\bagainst\s+the\s+(defender|challenger)\b/i);
      if (mPremSparedA) {
        const spSide: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(mPremSparedA[1]) ? 'DEFENDER' : 'CHALLENGER';
        const spNum = Number(mPremSparedA[2]);
        movedConcededSides.add(spSide);
        const spResolved = resolvePremiseCardLinkId(subj, spSide, spSide === 'DEFENDER' ? defPremToLink : chalPremToLink);
        recordSparedPremise(spSide, spNum, spResolved ? spResolved.toUpperCase() : null);
        if (spResolved) movedLinks.add(spResolved.toUpperCase());
      } else if (mPremSparedB) {
        const spSide: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(mPremSparedB[2]) ? 'DEFENDER' : 'CHALLENGER';
        const spNum = Number(mPremSparedB[1]);
        movedConcededSides.add(spSide);
        const spResolved = resolvePremiseCardLinkId(subj, spSide, spSide === 'DEFENDER' ? defPremToLink : chalPremToLink);
        recordSparedPremise(spSide, spNum, spResolved ? spResolved.toUpperCase() : null);
        if (spResolved) movedLinks.add(spResolved.toUpperCase());
      } else if (mPremSparedC) {
        const spSide: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(mPremSparedC[2]) ? 'DEFENDER' : 'CHALLENGER';
        const spNum = Number(mPremSparedC[1]);
        movedConcededSides.add(spSide);
        const spResolved = resolvePremiseCardLinkId(subj, spSide, spSide === 'DEFENDER' ? defPremToLink : chalPremToLink);
        recordSparedPremise(spSide, spNum, spResolved ? spResolved.toUpperCase() : null);
        if (spResolved) movedLinks.add(spResolved.toUpperCase());
      }
      if (/SPARED\s*\(pkgRCD\)\s*(?:and|&|\/|,)\s*SPARED\s*\(pkgRCD\)/i.test(raw)) {
        const deduped = raw.replace(
          /SPARED\s*\(pkgRCD\)(?:\s*(?:and|&|\/|,)\s*SPARED\s*\(pkgRCD\))+/gi,
          'SPARED (pkgRCD)',
        );
        if (deduped !== raw) {
          textLines[idx] = deduped;
          updatedCards++;
        }
      }
    }
  }

  const sideHasAnyRemainingBrokenLink = (side: 'DEFENDER' | 'CHALLENGER'): boolean => {
    const wantBroken = side === 'DEFENDER' ? 'DEFENDER LINK BROKEN' : 'CHALLENGER LINK BROKEN';
    if (Object.values(finalPairGrades).some(gr => gr === wantBroken)) return true;
    if (side === 'DEFENDER' && textLines.some(l => /^\s*[*_`]*D\d+\s*:\s*WITHDRAWN\b/i.test(l))) {
      return true;
    }
    return false;
  };

  // 3b. Wave K (`WALL-14925 P3`): mark stale link-failure tails on DEFENDER/CHALLENGER CHAIN MARK,
  //     KEYSTONE: D<n> -- STANDS, RULING -- KEYSTONE ... CLAIM:, and RESULT: lines when pkgRCD/send-back
  //     recompute cleared that link so it is no longer broken (preserving original judge prose verbatim).
  const markSupersededStaleLinkTail = (
    line: string,
    sideFilter: 'DEFENDER' | 'CHALLENGER' | 'BOTH',
    chainMarkSide?: 'DEFENDER' | 'CHALLENGER',
    implicitLinkId?: string,
  ): string | null => {
    if (/\[superseded\s+(?:after\s+send-back\s+)?recompute/i.test(line)) return null;
    if (
      /\b(?:reference\s+to\s+[^.\n]{0,40}\s+is\s+withdrawn|no\s+longer\s+stands|superseded)\b/i.test(
        line,
      )
    ) {
      return null;
    }
    const clean = line.replace(/[*_`]+/g, '');
    const staleRefs: Array<{ id: string; actual: string }> = [];
    const seenIds = new Set<string>();

    const checkLinkId = (idRaw: string): void => {
      const id = idRaw.toUpperCase();
      if (seenIds.has(id)) return;
      if (!movedLinks.has(id)) return;
      if (sideFilter === 'DEFENDER' && !id.startsWith('D')) return;
      if (sideFilter === 'CHALLENGER' && !id.startsWith('C')) return;
      const actual = getLinkActualGrade(id);
      if (!actual) return;
      const stillBroken = id.startsWith('D')
        ? actual === 'DEFENDER LINK BROKEN' || actual === 'WITHDRAWN'
        : actual === 'CHALLENGER LINK BROKEN';
      if (!stillBroken) {
        seenIds.add(id);
        staleRefs.push({ id, actual });
      }
    };

    // Split into clause segments (including concessive `, although/though/while/whereas/yet/but`, `, where`, and `even though`)
    // so negated assertions (`neither withdrawn nor broken`, `does not refute`) never mask a trailing stale break clause
    // and unrelated healthy links in earlier clauses are never tagged.
    const clauses = clean.split(
      /[.;]|--|\u2014|,\s*(?=(?:where|even\s+though|although|though|while|whereas|yet|but|notwithstanding)\b)|\s+(?=even\s+though\b)/i,
    );
    for (const cl of clauses) {
      // Wave L Item 7 (BUG-TS9-STALE-TAIL) + Wave M (BUG-TS11-GATE-STALE-LINES) + Wave P (BUG-TS13-2) + Wave X (BUG-TS20-5):
      // catch noun-phrase failure tails (`D6's collision failure`), whole-chain exclusion tails
      // (`the chain is excluded at its collisions`), adjective-modified collision tails
      // (`fails at its textual collision`), and pressed-row failure tails (`fail at the meaning of the pressed rows`).
      const hasWholeChainExcluded =
        /\b(?:(?:the\s+)?chain\s+is\s+)?excluded\s+at\s+(?:its|the)\s+collisions?\b/i.test(cl);
      const hasFailVerb =
        /\b(?:breaks?(?:\s+at\s+(?:(?:its\s+own|its|the)\s+)?(?:[a-z]+\s+){0,2}collisions?)?|is\s+broken|both\s+broken|broken\s+at\s+(?:(?:(?:its\s+own|its|the)\s+)?(?:[a-z]+\s+){0,2}collisions?|P\d+)|notwithstanding\s+(?:the\s+)?broken\s+(?:supporting\s+)?links?|loses?\s+(?:on|at\s+(?:(?:its\s+own|its|the)\s+)?(?:[a-z]+\s+){0,2}collisions?)|fails?\s+on|fails?\s+with\b|fit\s+fails?|links?\s+fail(?:\s+under\b)?|failure\s+(?:is|was)\s+a\s+failure\s+of\s+fit\b|fail(?:s|ed)?\s+at\s+(?:(?:its\s+own|its|the)\s+)?(?:(?:meaning|text|wording)\s+of\s+(?:the\s+)?)?(?:[a-z]+\s+){0,2}(?:collisions?|pressed\s+rows?|P\d+)|proposed\s+proof\s+fails?|both\s+fail|is\s+not\s+fitted\s+to|cannot\s+take\b)\b/i.test(
          cl,
        ) ||
        hasWholeChainExcluded ||
        STALE_TAIL_NOUN_FAILURE_RE.test(cl);
      if (!hasFailVerb) continue;
      // Wave X (`BUG-TS20-3`): on a Defender-scoped line (such as `KEYSTONE: D6 -- STANDS`), never attribute
      // an explicitly Challenger-possessive failure clause (`where the challenger's loins-fixing limb fails`)
      // to Defender `D6` (and symmetrically for Challenger-scoped lines).
      if (
        sideFilter === 'DEFENDER' &&
        /\bchallenger(?:'s|\u2019s)?\b/i.test(cl) &&
        !/\b(?:defender(?:'s|\u2019s)?|D\d+)\b/i.test(cl)
      ) {
        continue;
      }
      if (
        sideFilter === 'CHALLENGER' &&
        /\bdefender(?:'s|\u2019s)?\b/i.test(cl) &&
        !/\b(?:challenger(?:'s|\u2019s)?|C\d+)\b/i.test(cl)
      ) {
        continue;
      }
      // Concessive `does not change/alter/affect ...` keeps the failure note asserted, so it is not a
      // negation of the failure (ergo 1392 L164). `no <rule/collision> ... breaks` IS a negation
      // (ergo 1392 L15 `so no collision or conceded-link rule breaks the keystone`).
      const negScan = cl.replace(STALE_TAIL_CONCESSIVE_RE, ' ');
      if (
        /\b(?:neither|nor|does\s+not|do\s+not|did\s+not|cannot\s+(?:break|refute|overturn|defeat|exclude|invalidate|undermine)|not\s+(?:(?:graded|ruled|found|marked)\s+)?broken|not\s+excluded|not\s+refuted|fails?\s+to\s+break|unrefuted|survives?)\b/i.test(
          negScan,
        ) ||
        STALE_TAIL_NO_SUBJECT_NEGATION_RE.test(negScan)
      ) {
        continue;
      }
      for (const lm of cl.matchAll(/\b([DC]\d+)\b/gi)) {
        checkLinkId(lm[1]);
      }
      // Wave S (`BUG-TS16-2`): also map point labels (`broken at P1 and P4`, `chatgpt 1416 L17`)
      // via `pointToPair` so cleared point breaks are detected on `KEYSTONE` / `RESULT` / `CHAIN MARK`.
      for (const pm of cl.matchAll(/\b(P\d+)\b/gi)) {
        const mapped = pointToPair[pm[1].toUpperCase()];
        if (mapped) {
          checkLinkId(mapped.dId);
          checkLinkId(mapped.cId);
        }
      }
      // Also catch `"although its fit fails at the collision"`, `"but it fails on the meaning..."`,
      // `"even though its temporal reconciliation fails at collision P6"`,
      // `"even though its conclusion fails at the pressed rows"`, or
      // `"but their knowing inference loses at the collision"` (`sol 1417 L148`) when link ID(s)
      // appeared in the preceding clause.
      if (
        staleRefs.length === 0 &&
        /\b(?:its\s+fit\s+fails?|(?:it\s+)?fails?\s+on|(?:fails?|loses?)\s+at\s+(?:(?:its\s+own|its|the)\s+)?(?:[a-z]+\s+){0,2}(?:collisions?|pressed\s+rows?)|breaks?\s+at\s+(?:(?:its\s+own|its|the)\s+)?(?:[a-z]+\s+){0,2}collisions?)\b/i.test(
          cl,
        )
      ) {
        const lineIds = [...clean.matchAll(/\b([DC]\d+)\b/gi)].map(m => m[1].toUpperCase());
        const filteredIds = lineIds.filter(id =>
          sideFilter === 'DEFENDER' ? id.startsWith('D') : sideFilter === 'CHALLENGER' ? id.startsWith('C') : true,
        );
        if (filteredIds.length === 1) {
          checkLinkId(filteredIds[0]);
        } else if (filteredIds.length > 1) {
          const allNonBroken = filteredIds.every(id => {
            const actual = getLinkActualGrade(id);
            if (!actual) return true;
            return id.startsWith('D')
              ? actual !== 'DEFENDER LINK BROKEN' && actual !== 'WITHDRAWN'
              : actual !== 'CHALLENGER LINK BROKEN';
          });
          if (allNonBroken) {
            for (const id of filteredIds) checkLinkId(id);
          }
        }
      }
      // Wave M (`BUG-TS11-GATE-STALE-LINES`): on `RULING -- KEYSTONE D<n> -- STANDS` CLAIM lines
      // that say `"the conclusion link is ... broken at its own collision"` without repeating `D<n>`,
      // bind the keystone link ID from the card header (`qwen4max 1397` L149).
      if (staleRefs.length === 0 && implicitLinkId) {
        checkLinkId(implicitLinkId);
      }
      // Wave M (`BUG-TS11-GATE-STALE-LINES`) + Wave P (`BUG-TS13-2`): on CHAIN MARK lines asserting
      // an un-numbered failure clause (e.g. `"the chain is excluded at its collisions"`, Run 11 seat 1397 L158,
      // or `"though it fails at collision"`, Run 13 seat 1405 L113) without naming a specific link ID in the
      // clause, bind all cleared movedLinks on that side strictly when recompute moved at least one link on
      // that side AND 0 links on that side remain broken/withdrawn (`WALL-14956 N1`).
      if (staleRefs.length === 0 && chainMarkSide && (hasWholeChainExcluded || !/\b[DC]\d+\b/i.test(cl))) {
        const sidePrefix = chainMarkSide === 'DEFENDER' ? 'D' : 'C';
        const sortedMoved = [...movedLinks]
          .filter(id => id.startsWith(sidePrefix))
          .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
        if (sortedMoved.length > 0 && !sideHasAnyRemainingBrokenLink(chainMarkSide)) {
          for (const id of sortedMoved) checkLinkId(id);
        }
      }
    }

    // Wave L Item 7 + Wave P (`BUG-TS13-2`): on a CHAIN MARK line, a spelled-out UNEXHIBITED/CONCEDED
    // grade count that disagrees with that side's post-recompute CONCEDED LINKS count -- OR singular
    // counted-premise prose (`"the house gap counted above"`, `"premise is counted unexhibited"`) when
    // that side's conceded count is now 0 -- is stale. Strictly gated on recompute actually moving a link
    // or conceded count on that side so an unmoved raw judge self-contradiction is never stamped (`WALL-14956 N1`).
    let staleCount: { actual: number } | null = null;
    if (chainMarkSide) {
      const cm = clean.match(STALE_TAIL_GRADE_COUNT_RE);
      const stated = cm ? staleTailWordToCount(cm[1]) : null;
      const actual = chainMarkSide === 'DEFENDER' ? effectiveDefConcededTotal : effectiveChalConcededTotal;
      const sidePrefix = chainMarkSide === 'DEFENDER' ? 'D' : 'C';
      const sideMoved =
        [...movedLinks].some(id => id.startsWith(sidePrefix)) || movedConcededSides.has(chainMarkSide);
      if (stated !== null && actual !== null && stated !== actual && sideMoved) {
        staleCount = { actual };
      } else if (actual === 0 && sideMoved) {
        for (const cl of clauses) {
          if (!STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test(cl)) continue;
          if (
            /\b(?:(?:not|never|no\s+longer)\s+(?:counted|unexhibited|conceded|fail(?:s|ed|ing)?\s+the\s+count)|(?:does|do|did)\s+not\s+(?:fail\s+the\s+count|affect\s+the\s+verdict)|(?:no|zero|neither|none(?:\s+of)?)\b[^.;\n]{0,35}\b(?:counted|unexhibited|conceded|fail(?:s|ed)?\s+the\s+count|defect\s+affects?\s+the\s+verdict))\b/i.test(
              cl,
            )
          ) {
            continue;
          }
          staleCount = { actual: 0 };
          break;
        }
      }
    }

    if (staleRefs.length === 0 && !staleCount) return null;
    const parts: string[] = [];
    if (staleRefs.length) {
      parts.push(`${staleRefs.map(r => `${r.id} is now ${r.actual}`).join(', ')}; prior failure note no longer stands`);
    }
    if (staleCount) parts.push(`count is now ${staleCount.actual}`);
    return `${line.trimEnd()} [superseded ${recomputeTag}: ${parts.join('; ')}]`;
  };

  // 3a. Wave Q (`WALL-15175 2d`): sync stale `RULING -- KEYSTONE D<n>` cards BEFORE Step `3b`
  //     so `RULING -- keystone D6 -- STANDS (derived by the engine from KEYSTONE)` has its
  //     header & `APPLIED:` synced first AND Step `3b` immediately supersedes any stale `CLAIM:`
  //     line (e.g. `qwen4max 1406 L131`: `"and both fail."`) on the very first sync pass.
  text = textLines.join('\n');
  const keystoneLineEarly = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const kmEarly = keystoneLineEarly
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i);
  if (kmEarly && (kmEarly[2].toUpperCase() === 'STANDS' || kmEarly[2].toUpperCase() === 'BROKEN' || kmEarly[2].toUpperCase() === 'CONCEDED')) {
    const syncedKey = syncKeystoneRulingCard(
      text,
      kmEarly[1].toUpperCase(),
      kmEarly[2].toUpperCase() as 'STANDS' | 'BROKEN' | 'CONCEDED',
      hasSendBack,
    );
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
      if (kmEarly[2].toUpperCase() === 'STANDS') movedLinks.add(kmEarly[1].toUpperCase());
    }
  }

  // Defensive pass (`WALL-15175 2d`): ensure any already-recomputed `(pkgRCD)` or
  // `(derived by the engine from KEYSTONE)` non-adverse `RULING` card whose `APPLIED:` line
  // still lacks `[superseded after send-back recompute ...]` gets prefix-marked idempotently.
  for (let idx = 0; idx < textLines.length; idx++) {
    const clean = textLines[idx].replace(/[*_`]+/g, '').trim();
    const rh = clean.match(
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(UNDERDETERMINED|STANDS|SPARED)\s*\((?:pkgRCD|derived\s+by\s+the\s+engine\s+from\s+KEYSTONE)\)/i,
    );
    if (!rh) continue;
    const targetGrade = rh[2].toUpperCase();
    for (let j = idx + 1; j < textLines.length && j <= idx + 8; j++) {
      const alClean = textLines[j].replace(/[*_`]+/g, '').trim();
      if (!alClean || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(alClean) || /^\[AUDIT\b/.test(textLines[j])) break;
      if (/^APPLIED\s*:/i.test(alClean) && !/\[superseded\s+(?:after\s+send-back\s+)?recompute/i.test(alClean)) {
        syncCardAppliedLine(idx, targetGrade);
        updatedCards++;
        break;
      }
    }
  }

  for (let idx = 0; idx < textLines.length; idx++) {
    const raw = textLines[idx];
    const clean = raw.replace(/[*_`]+/g, '').trim();
    let sideForTail: 'DEFENDER' | 'CHALLENGER' | 'BOTH' | null = null;
    if (/^DEFENDER\s+CHAIN\s+MARK\s*:/i.test(clean)) {
      sideForTail = 'DEFENDER';
    } else if (/^CHALLENGER\s+CHAIN\s+MARK\s*:/i.test(clean)) {
      sideForTail = 'CHALLENGER';
    } else if (/^DEFENSE\s+STANDING\s*:/i.test(clean)) {
      // Wave X (`BUG-TS20-5`): also stamp stale retracted link failure prose on standalone STANDING lines
      // (e.g. `1426 qwen4max L20`: `C1, C2 and C5 fail at the meaning of the pressed rows` after C5 moved to UNDERDETERMINED).
      sideForTail = 'DEFENDER';
    } else if (/^CHALLENGE\s+STANDING\s*:/i.test(clean)) {
      sideForTail = 'CHALLENGER';
    } else if (/^CONCEDED\s+LINKS\s*:/i.test(clean)) {
      // Wave AV (`BUG-R42-4`): stamp stale retracted `<SIDE> LINK BROKEN at P<n>` notes on CONCEDED LINKS lines (`1496 L19`).
      sideForTail = 'DEFENDER';
    } else if (/^CHALLENGER\s+CONCEDED\s+LINKS\s*:/i.test(clean)) {
      sideForTail = 'CHALLENGER';
    } else if (/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:STANDS|BROKEN|CONCEDED)\b/i.test(clean)) {
      sideForTail = 'DEFENDER';
    } else if (/^RESULT\s*:/i.test(clean)) {
      sideForTail = 'BOTH';
    } else if (
      /^(?:(?:BROKEN|HELD|PARTIAL)\s*(?:\.|--|\u2014|\u2013)|FLOATING\s*\[L4\]\s*:)/i.test(clean) &&
      (movedLinks.size > 0 || movedConcededSides.size > 0)
    ) {
      // Wave S (`BUG-TS16-2`) + Wave Z (`BUG-TS22-5`) + Wave AV (`BUG-R42-4`): stamp stale retracted link,
      // standing, un-numbered `<SIDE> LINK BROKEN`, AND zero-conceded failure prose on opening summary
      // (`HELD.` / `HELD --` / `BROKEN.` / `PARTIAL.`) and `FLOATING [L4]:` lines when recompute cleared that side.
      let curOpen = raw;
      const markedOpen = markSupersededStaleLinkTail(raw, 'BOTH');
      if (markedOpen) {
        curOpen = markedOpen;
      }
      const openNotes: string[] = [];
      const addClearedSideBreakNote = (side: 'DEFENDER' | 'CHALLENGER'): void => {
        if (sideHasAnyRemainingBrokenLink(side)) return;
        const prefix = side === 'DEFENDER' ? 'D' : 'C';
        const clearedIds = [...movedLinks]
          .filter(id => id.startsWith(prefix))
          .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
        if (clearedIds.length === 0) return;
        const breakRe =
          side === 'DEFENDER'
            ? /\bDEFENDER\s+LINK\s+BROKEN\b/i
            : /\bCHALLENGER\s+LINK\s+BROKEN\b/i;
        const negBreakRe =
          side === 'DEFENDER'
            ? /\b(?:no|zero|0|neither|not)\s+DEFENDER\s+LINK\s+BROKEN\b/i
            : /\b(?:no|zero|0|neither|not)\s+CHALLENGER\s+LINK\s+BROKEN\b/i;
        if (!breakRe.test(clean) || negBreakRe.test(clean)) return;
        const desc = clearedIds
          .map(id => `${id} is now ${getLinkActualGrade(id) || 'UNDERDETERMINED'}`)
          .join(', ');
        if (!curOpen.includes(desc)) {
          openNotes.push(`${desc}; prior failure note no longer stands`);
        }
      };
      addClearedSideBreakNote('DEFENDER');
      addClearedSideBreakNote('CHALLENGER');
      const staleChalProp =
        movedConcededSides.has('CHALLENGER') &&
        chalConcededTotal === 0 &&
        /\bchallenger[^.\n]{0,160}\b(?:prop-dependent|keystone held|keystone not challenged|one link failed)\b/i.test(clean);
      const staleDefProp =
        movedConcededSides.has('DEFENDER') &&
        defConcededTotal === 0 &&
        /\bdefender[^.\n]{0,160}\b(?:prop-dependent|keystone held|keystone not challenged|one link failed)\b/i.test(clean);
      if (staleDefProp && !/DEFENSE\s+STANDING\s+is\s+now\s+SELF-SUPPORTED/i.test(curOpen)) {
        openNotes.push('DEFENSE STANDING is now SELF-SUPPORTED');
      }
      if (staleChalProp && !/CHALLENGE\s+STANDING\s+is\s+now\s+SELF-SUPPORTED/i.test(curOpen)) {
        openNotes.push('CHALLENGE STANDING is now SELF-SUPPORTED');
      }
      // Wave Z (`BUG-TS22-5`): check side-scoped zero-conceded stale failure prose on opening summary
      // and `FLOATING [L4]:` lines strictly when that side moved AND now has 0 conceded & 0 broken links.
      const zeroConcededNegRe =
        /\b(?:(?:not|never|no\s+longer)\s+(?:counted|unexhibited|conceded|fail(?:s|ed|ing)?\s+the\s+count)|(?:does|do|did)\s+not\s+(?:fail\s+the\s+count|affect\s+the\s+verdict)|(?:no|zero|neither|none(?:\s+of)?)\b[^.;\n]{0,35}\b(?:counted|unexhibited|conceded|unanswered|fail(?:s|ed)?\s+the\s+count|defect\s+affects?\s+the\s+verdict))\b/i;
      const openClauses = clean.split(
        /[.;]|--|\u2014|,\s*(?=(?:where|even\s+though|although|though|while|whereas|yet|but|notwithstanding)\b)|\s+(?=even\s+though\b)/i,
      );
      const checkZeroConcededSide = (side: 'DEFENDER' | 'CHALLENGER', total: number | null): boolean => {
        if (total !== 0 || sideHasAnyRemainingBrokenLink(side)) return false;
        const prefix = side === 'DEFENDER' ? 'D' : 'C';
        const moved = movedConcededSides.has(side) || [...movedLinks].some(id => id.startsWith(prefix));
        if (!moved) return false;
        const sideWordRe = side === 'DEFENDER' ? /\bdefen(?:der|se)\b/i : /\bchalleng(?:er|e)\b/i;
        const otherWordRe = side === 'DEFENDER' ? /\bchalleng(?:er|e)\b/i : /\bdefen(?:der|se)\b/i;
        for (const cl of openClauses) {
          if (!STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test(cl)) continue;
          if (zeroConcededNegRe.test(cl)) continue;
          if (sideWordRe.test(cl) || (!otherWordRe.test(cl) && movedConcededSides.size === 1)) {
            return true;
          }
        }
        return false;
      };
      if (
        checkZeroConcededSide('DEFENDER', effectiveDefConcededTotal) &&
        !/DEFENDER\s+count\s+is\s+now\s+0/i.test(curOpen)
      ) {
        openNotes.push('DEFENDER count is now 0');
      }
      if (
        checkZeroConcededSide('CHALLENGER', effectiveChalConcededTotal) &&
        !/CHALLENGER\s+count\s+is\s+now\s+0/i.test(curOpen)
      ) {
        openNotes.push('CHALLENGER count is now 0');
      }
      if (openNotes.length > 0) {
        if (/\[superseded\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\):[^\]]+\]$/i.test(curOpen)) {
          curOpen = curOpen.replace(/\]$/, `; ${openNotes.join('; ')}]`);
        } else if (!/\[superseded\s+(?:after\s+send-back\s+)?recompute/i.test(curOpen)) {
          curOpen = `${curOpen.trimEnd()} [superseded ${recomputeTag}: ${openNotes.join('; ')}]`;
        }
      }
      if (curOpen !== raw) {
        textLines[idx] = curOpen;
        updatedCards++;
      }
      continue;
    } else if (
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)(?:[^\n]*\bKEYSTONE\b.*|\s*D\d+\s*)(?:--|\u2014|\u2013)\s*(?:STANDS|UNDERDETERMINED)\b/i.test(
        clean,
      )
    ) {
      const rKeyM =
        clean.match(/\bKEYSTONE\s+(D\d+)\b/i) ||
        clean.match(/\bRULING\s*(?:--|\u2014|\u2013|:)\s*(D\d+)\b/i);
      const rKeyId = rKeyM ? rKeyM[1].toUpperCase() : undefined;
      for (let j = idx + 1; j < textLines.length && j <= idx + 6; j++) {
        const subClean = textLines[j].replace(/[*_`]+/g, '').trim();
        if (!subClean || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(subClean)) break;
        if (/^CLAIM\s*:/i.test(subClean)) {
          const markedClaim = markSupersededStaleLinkTail(textLines[j], 'DEFENDER', undefined, rKeyId);
          if (markedClaim) {
            textLines[j] = markedClaim;
            updatedCards++;
          }
        } else if (/^APPLIED\s*:/i.test(subClean) && movedLinks.size > 0) {
          const markedApplied = markSupersededStaleLinkTail(textLines[j], 'DEFENDER', 'DEFENDER');
          if (markedApplied) {
            textLines[j] = markedApplied;
            updatedCards++;
          }
        }
      }
      continue;
    } else if (
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)[^\n]*(?:--|\u2014|\u2013)\s*(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/i.test(
        clean,
      ) &&
      movedLinks.size > 0
    ) {
      // Wave S (`BUG-TS16-2`): on a still-BROKEN ruling card whose `APPLIED:` line cites an
      // already-retracted sibling link (`qwen4max 1414 L48`: `D4 denies, both broken`), mark ONLY
      // the cleared sibling link without altering the still-broken link's card grade.
      for (let j = idx + 1; j < textLines.length && j <= idx + 6; j++) {
        const subClean = textLines[j].replace(/[*_`]+/g, '').trim();
        if (!subClean || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(subClean)) break;
        if (/^APPLIED\s*:/i.test(subClean)) {
          const markedApp = markSupersededStaleLinkTail(textLines[j], 'BOTH');
          if (markedApp) {
            textLines[j] = markedApp;
            updatedCards++;
          }
          break;
        }
      }
      continue;
    } else if (
      /^P\d+\s*\(\s*D\d+\s+vs\.?\s+C\d+\s*\)\s*:/i.test(clean) &&
      movedLinks.size > 0
    ) {
      // Wave S (`BUG-TS16-2`): on a round-tally `P<n> (D<i> vs C<j>)` line whose `BASIS:` cites
      // a retracted link (`qwen4max 1414 L138`: `fails with D4 and D5`), stamp ONLY the cleared link.
      const markedPt = markSupersededStaleLinkTail(raw, 'BOTH');
      if (markedPt) {
        textLines[idx] = markedPt;
        updatedCards++;
      }
      continue;
    }
    if (sideForTail) {
      const chainMarkSide =
        /^DEFENDER\s+CHAIN\s+MARK\s*:/i.test(clean)
          ? 'DEFENDER'
          : /^CHALLENGER\s+CHAIN\s+MARK\s*:/i.test(clean)
            ? 'CHALLENGER'
            : undefined;
      const marked = markSupersededStaleLinkTail(raw, sideForTail, chainMarkSide);
      if (marked) {
        textLines[idx] = marked;
        updatedCards++;
      }
    }
  }

  // 3c. Wave V v2/v3/v4 (Claude `BUG F2` + `DEF-WV2-1` + `DEF-WV3-3`): annotate remaining
  //     non-header prose lines that explicitly assert a `pkgRCD`-spared premise is still
  //     counted/unexhibited, idempotently, with ZERO unlabeled fallback:
  //     - Every stamped line MUST explicitly anchor to the spared premise (`Premise <sp.pNum>`)
  //       or its mapped link (`<D|C><linkNum>`, `P<k> (D<i> vs C<j>)`, or bracketed
  //       `[CR/DR/R<n>, ... LINK <linkNum>]` parsed across the full line) with matching side.
  //     - Enforces strict side matching (`defender` vs `challenger`) across BOTH premise-named
  //       and link-named clauses so opposite-side lines are NEVER stamped.
  if (sparedPremises.size > 0) {
    const sparedList = [...sparedPremises.values()];
    const protectedLineRe =
      /^(?:(?:CHALLENGER\s+)?CONCEDED\s+LINKS|(?:DEFENSE|CHALLENGE)\s+STANDING|(?:[-\u2022]|\d+[.)])?\s*RULING\b|CLAIM\s*:|RECORD\s*:|RULE\s*:|APPLIED\b|CLAUSE\s*:|KEYSTONE\s*:|VERDICT\s*:|RESULT\s*:|\[AUDIT\b|CITATION\s+CHECK\s*:|TALLY\s+TOTAL\s*:|FINAL\s*:|POINTS\s+AT\s+ISSUE\b|(?:ROUND|LINK)\s+TALLY\b|(?:DEFENDER|CHALLENGER)\s*\|\s*(?:CR|DR)[1-4]\b)/i;
    const staleCountAssertionRe =
      /\b(?:(?:is|are|was|were)\s+(?:separately\s+|independently\s+)?counted(?:\s+(?:under|as)\s+(?:STILL-ASSERT|UNEXHIBITED|OUTSIDE\s+APPEAL|LOAD-BEARING\s+DROP))?|counted\s+(?:under|as)\s+(?:STILL-ASSERT|UNEXHIBITED|OUTSIDE\s+APPEAL|LOAD-BEARING\s+DROP)|remained\s+unexhibited|remains?\s+unexhibited|is\s+unexhibited|fail(?:s|ed)?\s+the\s+count|(?:the\s+)?counted\s+(?:defect|gap|failure)\s+(?:in|on|at|for)\s+(?:(?:defender|challenger)(?:'s|-listed|\s+listed)?\s+)?(?:premise|link)\s+\d+)\b/i;

    const clauseSplitRe =
      /(?:[.;]|--|\u2014|\u2013|\s+(?:but|while|whereas|even\s+though|although|though)\s+|\s+and\s+(?=(?:its|the|premise|link|[dc]\d+|that)\b))/i;
    const negatedCountRe =
      /\b(?:(?:not|never|no\s+longer|neither)\s+(?:a\s+)?(?:separately\s+|independently\s+)?(?:counted|unexhibited|fail(?:s|ed|ing)?\s+the\s+count)|no\s+counted\s+(?:defect|gap|failure)|(?:does|do|did)\s+not\s+fail\s+the\s+count|(?:no|zero|neither|none(?:\s+of)?)\b[^.;\n]{0,35}\bfail(?:s|ed)?\s+the\s+count)\b/i;

    for (let idx = 0; idx < textLines.length; idx++) {
      const raw = textLines[idx];
      if (!raw.trim() || /\[superseded\b/i.test(raw)) continue;
      const clean = raw.replace(/[*_`]+/g, '').trim();
      if (protectedLineRe.test(clean)) continue;
      if (!staleCountAssertionRe.test(clean)) continue;

      // Parse full-line bracketed `[CR/DR/R<n>, ... LINK <k>]` tags (without stopping at `-`)
      // and `P<n> (D<i> vs C<j>)` line headers cleanly.
      const bracketLinks: Array<{ side: 'DEFENDER' | 'CHALLENGER' | null; linkNum: number }> = [];
      for (const bm of clean.matchAll(/\[\s*(CR|DR|R)[1-4][^\]\n]*?\bLINK\s+(\d+)\b[^\]]*\]/gi)) {
        const rp = bm[1].toUpperCase();
        bracketLinks.push({
          side: rp === 'CR' ? 'DEFENDER' : rp === 'DR' ? 'CHALLENGER' : null,
          linkNum: Number(bm[2]),
        });
      }
      const pointHeadM = clean.match(/^P\d+\s*\(\s*(D\d+)\s+vs\.?\s+(C\d+)\s*\)/i);
      const headDefLink = pointHeadM ? pointHeadM[1].toUpperCase() : null;
      const headChalLink = pointHeadM ? pointHeadM[2].toUpperCase() : null;

      const clauses = clean
        .split(clauseSplitRe)
        .map(c => c.trim())
        .filter(Boolean);

      const matchedLabels: string[] = [];
      for (let ci = 0; ci < clauses.length; ci++) {
        const cl = clauses[ci];
        if (!staleCountAssertionRe.test(cl)) continue;
        if (negatedCountRe.test(cl)) continue;

        const prevCl = ci > 0 ? clauses[ci - 1] : '';
        const anaphoricPrev = /^(?:that|it|this|which)\b/i.test(cl) ? prevCl : '';
        const clPremNums = [...cl.matchAll(/\bPremise\s+(\d+)\b/gi)].map(m => Number(m[1]));

        for (const sp of sparedList) {
          const stillCountedSet = sp.side === 'DEFENDER' ? effectiveDefCounted : effectiveChalCounted;
          if (stillCountedSet && stillCountedSet.has(sp.pNum)) continue;

          const sidePrefix = sp.side === 'DEFENDER' ? 'D' : 'C';
          const oppPrefix = sp.side === 'CHALLENGER' ? 'D' : 'C';
          const oppWord = sp.side === 'CHALLENGER' ? 'defender' : 'challenger';
          const ownWord = sp.side === 'CHALLENGER' ? 'challenger' : 'defender';
          const oppSideRe = new RegExp(`\\b${oppWord}(?:'s|-listed|\\s+listed)?\\b`, 'i');
          const ownSideRe = new RegExp(`\\b${ownWord}(?:'s|-listed|\\s+listed)?\\b`, 'i');
          const oppLinkRe = new RegExp(`\\b${oppPrefix}\\d+\\b`, 'i');
          const ownLinkRe = new RegExp(`\\b${sidePrefix}\\d+\\b`, 'i');
          const explicitOppPremRe = new RegExp(
            `\\b${oppWord}(?:'s|-listed|\\s+listed)?\\s+(?:premise|link|answer)\\b`,
            'i',
          );

          // Strict side guard (`DEF-WV3-3` + `DEF-WV4-1(a)`): if the asserting clause (or its
          // anaphoric antecedent / subject prefix) explicitly names the OPPOSITE side word or
          // opposite-side link (`D<n>` vs `C<n>`) without naming this spared premise's own side
          // word or link, skip so `P5 (D5 vs C5): ... BASIS: D5 remains unexhibited` is NEVER stamped!
          const sideContext = anaphoricPrev ? `${anaphoricPrev} ${cl}` : cl;
          if (explicitOppPremRe.test(sideContext)) continue;
          if (oppSideRe.test(cl) && !ownSideRe.test(cl)) continue;
          if (oppLinkRe.test(cl) && !ownSideRe.test(cl) && !ownLinkRe.test(cl)) continue;
          if (
            anaphoricPrev &&
            oppLinkRe.test(anaphoricPrev) &&
            !ownSideRe.test(anaphoricPrev) &&
            !ownLinkRe.test(anaphoricPrev) &&
            !ownSideRe.test(cl) &&
            !ownLinkRe.test(cl)
          ) {
            continue;
          }
          if (
            clPremNums.length > 0 &&
            !ownSideRe.test(cl) &&
            oppSideRe.test(prevCl) &&
            !ownSideRe.test(prevCl)
          ) {
            continue;
          }

          // Case 1: Clause explicitly names one or more `Premise <k>` numbers.
          if (clPremNums.length > 0) {
            if (clPremNums.includes(sp.pNum)) {
              const lbl = `Premise ${sp.pNum}`;
              if (!matchedLabels.includes(lbl)) matchedLabels.push(lbl);
            }
            continue;
          }

          // Case 2: Clause explicitly names the spared premise's mapped link (`<D|C><k>` / `LINK <k>`),
          //         anaphorically continues a preceding clause naming that link (`The C5 narrowing ...; that is counted`),
          //         or sits on a line anchored to that exact link via `[CR/DR/R<n>, ... LINK <k>]` or `P<n> (D<i> vs C<j>)`.
          const targetLinkNum = sp.linkId ? Number(sp.linkId.replace(/^[DC]/i, '')) : sp.pNum;
          const targetLinkId = sp.linkId ? sp.linkId.toUpperCase() : `${sidePrefix}${sp.pNum}`;
          const targetLinkRe = new RegExp(`\\b(?:LINK\\s+${targetLinkNum}|${targetLinkId})\\b`, 'i');
          const sameSideAnyLinkRe = new RegExp(`\\b(?:LINK\\s+\\d+|${sidePrefix}\\d+)\\b`, 'gi');

          // Strip bracketed `[CR/DR/R<n>, ...]` tags before testing bare `LINK <k>` on `cl` so an
          // opposite-side `[CR3, LINK 5]` tag inside `cl` never masquerades as Challenger `LINK 5`.
          const clNoBracket = cl.replace(/\[\s*(?:CR|DR|R)[1-4][^\]\n]*\]/gi, ' ');
          const clOppBracketRe =
            sp.side === 'CHALLENGER'
              ? /\[\s*CR[1-4][^\]\n]*\bLINK\s+\d+\b[^\]]*\]/i
              : /\[\s*DR[1-4][^\]\n]*\bLINK\s+\d+\b[^\]]*\]/i;
          if (clOppBracketRe.test(cl) && !ownSideRe.test(clNoBracket) && !targetLinkRe.test(clNoBracket)) {
            continue;
          }

          const clSameSideLinks = [...clNoBracket.matchAll(sameSideAnyLinkRe)];
          const clauseLinkMatch = targetLinkRe.test(clNoBracket);
          if (clSameSideLinks.length > 0 && !clauseLinkMatch) continue;

          const anaphoricPrevNoBracket = anaphoricPrev.replace(/\[\s*(?:CR|DR|R)[1-4][^\]\n]*\]/gi, ' ');
          const anaphoricLinkMatch =
            Boolean(anaphoricPrev) &&
            targetLinkRe.test(anaphoricPrevNoBracket) &&
            !(oppSideRe.test(anaphoricPrev) && !ownSideRe.test(anaphoricPrev));

          const bracketLinkMatch = bracketLinks.some(
            b =>
              b.linkNum === targetLinkNum &&
              (b.side === null || b.side === sp.side),
          );
          // `DEF-WV4-1(b)`: only let an opposite-side bracket tag elsewhere on the line block stamping
          // when the asserting clause itself does NOT explicitly name the spared side's target link!
          const bracketHasOnlyOtherLink = bracketLinks.length > 0 && !bracketLinkMatch;
          if (bracketHasOnlyOtherLink && !clauseLinkMatch && !anaphoricLinkMatch) continue;

          const pointHeadLink = sp.side === 'DEFENDER' ? headDefLink : headChalLink;
          const pointHeadMatch = Boolean(pointHeadLink && pointHeadLink === targetLinkId);

          if (clauseLinkMatch || anaphoricLinkMatch || bracketLinkMatch || pointHeadMatch) {
            const lbl = `Premise ${sp.pNum}`;
            if (!matchedLabels.includes(lbl)) matchedLabels.push(lbl);
          }
        }
      }

      if (matchedLabels.length > 0) {
        textLines[idx] = `${raw.trimEnd()} [superseded -- ${matchedLabels.join(', ')} SPARED (pkgRCD)]`;
        updatedCards++;
      }
    }
  }

  // 3d. Wave X (`WALL-15400 N1`/`T1`): advisory-only flag on `ANSWER CHECK: ... -- MISSES|FAILS` lines
  //     whose verse/premise is linked to a `pkgRCD`-spared premise or retracted collision on THAT SAME
  //     side (`grok 1423 L78`, `chatgpt 1428 L48`). Strictly NEVER regrades `MISSES`/`FAILS` to `MEETS`
  //     so `TALLY TOTAL` / `ANSWER CHECKS` and `checkKTally` stay 100% intact and idempotent.
  if (sparedPremises.size > 0 || movedLinks.size > 0) {
    const AC_VERSE_RE =
      /\b((?:[1-3]\s+)?(?:Song of Solomon|[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?))\s+(\d{1,3}):(\d{1,3})\b/g;
    const normAcVerse = (s: string): string =>
      s.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase();
    const extractAcVerses = (s: string): string[] => {
      const outV: string[] = [];
      AC_VERSE_RE.lastIndex = 0;
      let vm: RegExpExecArray | null;
      while ((vm = AC_VERSE_RE.exec(s)) !== null) {
        outV.push(normAcVerse(`${vm[1]} ${vm[2]}:${vm[3]}`));
      }
      return outV;
    };

    const sparedEntries: Array<{
      side: 'DEFENDER' | 'CHALLENGER';
      label: string;
      pNum: number | null;
      linkId: string | null;
      verses: Set<string>;
    }> = [];
    for (const sp of sparedPremises.values()) {
      const stillCountedSet = sp.side === 'DEFENDER' ? effectiveDefCounted : effectiveChalCounted;
      if (stillCountedSet && stillCountedSet.has(sp.pNum)) continue;
      const sidePrefix = sp.side === 'DEFENDER' ? 'D' : 'C';
      const resolvedLinkId = sp.linkId ? sp.linkId.toUpperCase() : `${sidePrefix}${sp.pNum}`;
      const actual = getLinkActualGrade(resolvedLinkId);
      const stillBroken =
        sp.side === 'DEFENDER'
          ? actual === 'DEFENDER LINK BROKEN' || actual === 'WITHDRAWN'
          : actual === 'CHALLENGER LINK BROKEN';
      if (stillBroken) continue;
      sparedEntries.push({
        side: sp.side,
        label: `${sp.side === 'DEFENDER' ? 'Defender' : 'Challenger'} Premise ${sp.pNum} (${resolvedLinkId})`,
        pNum: sp.pNum,
        linkId: resolvedLinkId,
        verses: new Set<string>(),
      });
    }
    for (const ml of movedLinks) {
      const side: 'DEFENDER' | 'CHALLENGER' = ml.startsWith('D') ? 'DEFENDER' : 'CHALLENGER';
      const actual = getLinkActualGrade(ml);
      const stillBroken =
        side === 'DEFENDER'
          ? actual === 'DEFENDER LINK BROKEN' || actual === 'WITHDRAWN'
          : actual === 'CHALLENGER LINK BROKEN';
      if (stillBroken) continue;
      if (!sparedEntries.some(e => e.side === side && e.linkId === ml)) {
        sparedEntries.push({
          side,
          label: ml,
          pNum: null,
          linkId: ml,
          verses: new Set<string>(),
        });
      }
    }

    // Populate verse anchors for each spared/moved entry from POINTS AT ISSUE, COLLISION POINTS, and spared RULING cards.
    // Wave AA (`BUG-TS23-6` / Run 23 `1435 L52`): restrict pair-line verse extraction to primary `[L1]` / collision
    // heading BEFORE `[L3]` so a trailing `[L3]` cross-ref (e.g. `Luke 1:35` on `P3 (D3 vs C4)`) NEVER hijacks
    // a verse belonging to a still-broken/still-counted link (`C1` / `P2`).
    const activeBrokenVersesBySide: Record<'DEFENDER' | 'CHALLENGER', Set<string>> = {
      DEFENDER: new Set<string>(),
      CHALLENGER: new Set<string>(),
    };
    for (let li = 0; li < textLines.length; li++) {
      const cl = textLines[li].replace(/[*_`]+/g, '').trim();
      const pairM =
        cl.match(/^P\d+\s*(?::|--|\u2014|\u2013|\()\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i) ||
        cl.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b/i);
      if (pairM) {
        const dId = pairM[1].toUpperCase();
        const cId = pairM[2].toUpperCase();
        const primaryPart = cl.split(/\[L3\]/i)[0] || cl;
        const lineVerses = extractAcVerses(primaryPart);
        const allLineVerses = extractAcVerses(cl);
        const dGrade = getLinkActualGrade(dId);
        const cGrade = getLinkActualGrade(cId);
        if (dGrade === 'DEFENDER LINK BROKEN' || dGrade === 'WITHDRAWN') {
          for (const v of allLineVerses) activeBrokenVersesBySide.DEFENDER.add(v);
        }
        if (cGrade === 'CHALLENGER LINK BROKEN') {
          for (const v of allLineVerses) activeBrokenVersesBySide.CHALLENGER.add(v);
        }
        for (const e of sparedEntries) {
          if (e.linkId === dId || e.linkId === cId) {
            for (const v of lineVerses) e.verses.add(v);
          }
        }
        continue;
      }
      const rCardM = cl.match(/^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(.+)$/i);
      if (rCardM && /SPARED\s*\(pkgRCD\)/i.test(rCardM[2])) {
        const cardBlock = textLines.slice(li, Math.min(textLines.length, li + 6)).join(' ');
        const cardVerses = extractAcVerses(cardBlock);
        const pmLink = rCardM[1].match(/\bPremise\s+([DC])(\d+)\b(?:\s*\([^)]*\blist\s+(\d+)\b[^)]*\))?/i);
        const pm = !pmLink ? rCardM[1].match(/\bPremise\s+(\d+)\b/i) : null;
        const pNumCard = pmLink ? Number(pmLink[3] || pmLink[2]) : pm ? Number(pm[1]) : null;
        const sideHint = pmLink
          ? /^d/i.test(pmLink[1])
            ? 'DEFENDER'
            : 'CHALLENGER'
          : /\bchallenger\b/i.test(rCardM[1])
            ? 'CHALLENGER'
            : /\bdefender\b/i.test(rCardM[1])
              ? 'DEFENDER'
              : null;
        for (const e of sparedEntries) {
          if (pNumCard !== null && e.pNum === pNumCard) {
            if (!sideHint || sideHint === e.side) {
              for (const v of cardVerses) e.verses.add(v);
            }
          }
        }
      }
    }

    for (let idx = 0; idx < textLines.length; idx++) {
      const raw = textLines[idx];
      if (!raw.trim() || /\[(?:NOTE|superseded)\b/i.test(raw)) continue;
      const cl = raw.replace(/[*_`]+/g, '').trim();
      if (!/^ANSWER\s+CHECK\s*:/i.test(cl)) continue;
      if (!/(?:--|\u2014|\u2013)\s*(?:MISSES|FAILS)\b/i.test(cl)) continue;
      const roundM = cl.match(/\[\s*(CR|DR)\s*[1-4]\b/i);
      if (!roundM) continue;
      const acSide: 'DEFENDER' | 'CHALLENGER' = roundM[1].toUpperCase() === 'CR' ? 'DEFENDER' : 'CHALLENGER';
      const headVerseM = cl.match(
        /^ANSWER\s+CHECK\s*:\s*((?:[1-3]\s+)?(?:Song of Solomon|[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+\d{1,3}:\d{1,3})/i,
      );
      const acVerse = headVerseM ? normAcVerse(headVerseM[1]) : null;
      const explicitPremM = cl.match(/\bPremise\s+(\d+)\b/i);
      const explicitPremNum = explicitPremM ? Number(explicitPremM[1]) : null;
      const explicitLinkM = cl.match(new RegExp(`\\b(${acSide === 'DEFENDER' ? 'D' : 'C'}\\d+)\\b`, 'i'));
      const explicitLink = explicitLinkM ? explicitLinkM[1].toUpperCase() : null;

      const hit = sparedEntries.find(e => {
        if (e.side !== acSide) return false;
        if (explicitPremNum !== null && e.pNum === explicitPremNum) return true;
        if (explicitLink && e.linkId === explicitLink) return true;
        if (acVerse && e.verses.has(acVerse) && !activeBrokenVersesBySide[acSide].has(acVerse)) return true;
        return false;
      });
      if (hit) {
        textLines[idx] = `${raw.trimEnd()} [NOTE (pkgRCD): linked ${hit.label} was spared/retracted ${hasSendBack ? 'after send-back' : 'on recompute'}; ANSWER CHECK grade left unchanged]`;
      }
    }
  }

  text = textLines.join('\n');

  // 4a. Re-verify stale RULING -- KEYSTONE D<n> card against KEYSTONE line (idempotent; Wave AS:
  //     count-only Commitment 15 keystone rewrite retired, genuine STANDS/BROKEN/WITHDRAWN cards stay synced).
  const keystoneLine = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const km = keystoneLine
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i);
  if (km && (km[2].toUpperCase() === 'STANDS' || km[2].toUpperCase() === 'BROKEN' || km[2].toUpperCase() === 'WITHDRAWN' || km[2].toUpperCase() === 'CONCEDED')) {
    const syncedKey = syncKeystoneRulingCard(
      text,
      km[1].toUpperCase(),
      km[2].toUpperCase() as 'STANDS' | 'BROKEN' | 'WITHDRAWN' | 'CONCEDED',
      hasSendBack,
    );
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
    }
  }

  // 4b. Wave M (`BUG-TS11-GATE-STALE-LINES`): when send-back/Gate recompute moved a side's
  //     conceded links or link grades and left its standalone `DEFENSE STANDING:` or
  //     `CHALLENGE STANDING:` line stale (`qwen4max 1397` L17 `PROP-DEPENDENT -- L=6 c=2` vs
  //     L18 `CONCEDED LINKS: 0`), rewrite it idempotently preserving verbatim original prose.
  //     Guarded by `sideMoved` so unmoved raw judge self-contradictions are NEVER masked (WALL-14956 N1).
  if (doSyncStandingAndResult) {
    const syncStandaloneStanding = (
      side: 'DEFENDER' | 'CHALLENGER',
      actualC: number | null,
    ): void => {
      if (actualC === null) return;
      // Wave BH (`WALL-15966 B6`): never overwrite a side's stored standing via pkgRCD
      // when Gate rejected (RECORD-ONLY / failed Gate) that side's standing/conceded edit.
      if (blockedStandingSides.has(side)) return;
      const sidePrefix = side === 'DEFENDER' ? 'D' : 'C';
      const sideMoved =
        movedConcededSides.has(side) ||
        [...movedLinks].some(id => id.startsWith(sidePrefix));
      if (!sideMoved) return;
      const label = side === 'DEFENDER' ? 'DEFENSE STANDING' : 'CHALLENGE STANDING';
      const standRe =
        side === 'DEFENDER'
          ? new RegExp(`^\\s*[*_\`]*DEFENSE\\s+STANDING\\s*:\\s*(${STAND})\\b`, 'i')
          : new RegExp(`^\\s*[*_\`]*CHALLENGE\\s+STANDING\\s*:\\s*(${STAND})\\b`, 'i');
      const sIdx = textLines.findIndex(l => standRe.test(l));
      if (sIdx < 0) return;
      const sRaw = textLines[sIdx];
      const sClean = sRaw.replace(/[*_`]+/g, '').trim();
      const sm = sClean.match(
        new RegExp(`^(?:DEFENSE|CHALLENGE)\\s+STANDING\\s*:\\s*(${STAND})\\b(.*)$`, 'i'),
      );
      if (!sm) return;
      const oldStand = sm[1].toUpperCase();
      const rest = sm[2] || '';
      const lm = rest.match(/\bL\s*=\s*(\d+)/i);
      const cm = rest.match(/\bc\s*=\s*(\d+)/i);
      const oldL = lm ? Number(lm[1]) : null;
      const oldC = cm ? Number(cm[1]) : null;
      const expectedStand = deriveStandingForErt386(text, side, oldStand, actualC) || oldStand;
      if (oldStand === expectedStand && (oldC === null || oldC === actualC)) return;
      const leadWs = (sRaw.match(/^(\s*)/) || ['', ''])[1];
      // Wave BH (`WALL-15966 C1`): allow idempotent re-superseding when standing moves again
      // after an earlier supersede tag, preserving the earliest original standing cleanly.
      const prevSupStandM = rest.match(
        new RegExp(`\\[superseded\\s+original\\s+((?:${STAND})(?:\\s*\\(c=\\d+\\))?)\\s+[^\\]]*\\]`, 'i'),
      );
      const strippedRest = rest
        .replace(
          /\s*(?:--|\u2014|\u2013)?\s*\[superseded\s+original\s+[^\]]+\]\s*/gi,
          '',
        )
        .trim();
      const origProse = strippedRest
        .replace(/^\s*(?:--|\u2014|\u2013|:)?\s*(?:L\s*=\s*\d+\s*,?\s*)?(?:c\s*=\s*\d+\s*)?(?:--|\u2014|\u2013|:)?\s*/i, '')
        .trim();
      const lPart = oldL !== null ? `L=${oldL} ` : '';
      const oldDesc = prevSupStandM
        ? prevSupStandM[1].trim()
        : oldC !== null
          ? `${oldStand} (c=${oldC})`
          : oldStand;
      const proseSuffix = origProse ? `: ${origProse}` : '';
      textLines[sIdx] =
        `${leadWs}${label}: ${expectedStand} -- ${lPart}c=${actualC} -- [superseded original ${oldDesc} ${recomputeTag}${proseSuffix}]`;
      text = textLines.join('\n');
      standingSynced = true;
      updatedCards++;
    };
    syncStandaloneStanding('DEFENDER', effectiveDefConcededTotal);
    syncStandaloneStanding('CHALLENGER', effectiveChalConcededTotal);
  }

  // 5. Recompute CLAUSE and Line 1 opening verdict summary when actual k/w/standing disagree
  let actualDefBroken = 0;
  let actualWithdrawn = 0;
  for (const grade of Object.values(finalPairGrades)) {
    if (grade === 'DEFENDER LINK BROKEN') actualDefBroken++;
  }
  for (const raw of textLines) {
    if (/^\s*[*_`]*D\d+\s*:\s*WITHDRAWN\b/i.test(raw)) actualWithdrawn++;
  }
  const defStandLine = textLines.find(l => /^\s*[*_`]*DEFENSE\s+STANDING\s*:/i.test(l));
  const defStand =
    defStandLine
      ?.replace(/[*_`]+/g, '')
      .match(new RegExp(`DEFENSE\\s+STANDING\\s*:\\s*(${STAND})\\b`, 'i'))?.[1]
      ?.toUpperCase() || null;
  let keyState = km ? km[2].toUpperCase() : null;
  // Wave AZ (`BUG-R48-3`): when `0` textual `DEFENDER LINK BROKEN` collisions remain and the
  // keystone is not `WITHDRAWN`, reconcile a stale standalone `KEYSTONE: D<n> -- BROKEN` line
  // whenever that keystone link moved off broken or an updated `WHICH HOLDS:` line (e.g. Gate
  // `E-SCK` `94684`) explicitly states `KEYSTONE: D<n> -- STANDS`.
  if (km && keyState === 'BROKEN' && actualDefBroken === 0) {
    const kId = km[1].toUpperCase();
    const isWithdrawnK = getLinkActualGrade(kId) === 'WITHDRAWN';
    const isUnfootedK = hasKeystoneOwnUnfootedEntry(textLines, kId);
    const whichHoldsStatesKeyStands = textLines.some(
      l =>
        /^\s*[*_`]*WHICH\s+HOLDS\s*:/i.test(l) &&
        new RegExp(`\\bKEYSTONE\\s*:\\s*${kId}\\s*(?:--|\\u2014|\\u2013|-|:)\\s*STANDS\\b`, 'i').test(
          l.replace(/[*_`]+/g, ''),
        ),
    );
    if (!isWithdrawnK && !isUnfootedK && (movedLinks.has(kId) || whichHoldsStatesKeyStands)) {
      const keyIdx = textLines.findIndex(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
      if (keyIdx >= 0 && !/\[superseded\s+original\s+BROKEN\b/i.test(textLines[keyIdx])) {
        const leadWs = (textLines[keyIdx].match(/^(\s*)/) || ['', ''])[1];
        textLines[keyIdx] =
          `${leadWs}KEYSTONE: ${kId} -- STANDS -- [superseded original BROKEN ${recomputeGateTag}: 0 textual DEFENDER LINK BROKEN collisions]`;
        text = textLines.join('\n');
        keyState = 'STANDS';
        keystoneCardSynced = true;
        updatedCards++;
      }
    }
  }

  const clauseIdx = textLines.findIndex(l => /^\s*[*_`]*CLAUSE\s*:/i.test(l));
  let derivedVerdict: 'BROKEN' | 'PARTIAL' | 'HELD' | null = null;
  if (clauseIdx >= 0) {
    const clClean = textLines[clauseIdx].replace(/[*_`]+/g, '').trim();
    const clM = clClean.match(/^CLAUSE\s*:\s*(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|HELD-1)\b/i);
    const nm = clClean.match(/\bn\s*=\s*(\d+)/i);
    const wm = clClean.match(/\bw\s*=\s*(\d+)/i);
    const km2 = clClean.match(/\bk\s*=\s*(\d+)/i);
    if (clM && nm && km2) {
      const nVal = Number(nm[1]);
      const wVal = actualWithdrawn;
      const kVal = actualDefBroken;
      const oldTag = clM[1].toUpperCase();
      const oldW = wm ? Number(wm[1]) : 0;
      const oldK = Number(km2[1]);
      let wantTag: 'BROKEN-1' | 'BROKEN-2' | 'PARTIAL-1' | 'PARTIAL-2' | 'HELD-1';
      if (kVal >= 1) wantTag = 'BROKEN-1';
      else if ((nVal > 0 && 2 * wVal > nVal) || keyState === 'WITHDRAWN' || keyState === 'BROKEN' || keyState === 'CONCEDED') wantTag = 'BROKEN-2';
      else if (wVal >= 1) wantTag = 'PARTIAL-1';
      else if (defStand === 'COLLAPSED' || defStand === 'KEYSTONE BROKEN' || defStand === 'KEYSTONE NULL') wantTag = 'PARTIAL-2';
      else wantTag = 'HELD-1';
      derivedVerdict = wantTag.startsWith('BROKEN')
        ? 'BROKEN'
        : wantTag.startsWith('PARTIAL')
          ? 'PARTIAL'
          : 'HELD';
      const chalStandLine = textLines.find(l => /^\s*[*_`]*CHALLENGE\s+STANDING\s*:/i.test(l));
      const chalStand =
        chalStandLine
          ?.replace(/[*_`]+/g, '')
          .match(new RegExp(`CHALLENGE\\s+STANDING\\s*:\\s*(${STAND})\\b`, 'i'))?.[1]
          ?.toUpperCase() || null;
      const resIdx = textLines.findIndex(l => /^\s*[*_`]*RESULT\s*:/i.test(l));
      if (oldTag !== wantTag || oldK !== kVal || oldW !== wVal) {
        textLines[clauseIdx] = `CLAUSE: ${wantTag} -- n=${nVal} w=${wVal} k=${kVal}`;
        if (resIdx >= 0 && defStand && chalStand) {
          textLines[resIdx] = syncResultTrailerLine(textLines[resIdx], wantTag, defStand, chalStand);
        }
        text = textLines.join('\n');
        clauseSynced = true;
      } else if (resIdx >= 0 && defStand && chalStand) {
        const syncedRes = syncResultTrailerLine(textLines[resIdx], wantTag, defStand, chalStand);
        if (syncedRes !== textLines[resIdx]) {
          textLines[resIdx] = syncedRes;
          text = textLines.join('\n');
          updatedCards++;
        }
      }
    }
  }

  // 5c. Wave N (`BUG-TS12-1` / Claude `WALL-15113` `B1`): BEFORE Step `5b` (and `ert386`),
  //     whenever send-back/Gate moved collisions or `WHICH HOLDS` (or `checkKTally` reports a
  //     post-send-back mismatch), deterministically recompute every misaligned `P<n>` line under
  //     Pure Tally (`DEFENDER LINK BROKEN|WITHDRAWN -> CHALLENGER`, `CHALLENGER LINK BROKEN -> DEFENDER`,
  //     `UNDERDETERMINED|STANDS -> SPLIT`), update `TALLY TOTAL` (recomputing `ANSWER CHECKS` counts
  //     when present), and sync `FINAL` to `WHICH HOLDS` while preserving original `ANSWER CHECKS:`,
  //     `LAYERS:`, and `BASIS:` verbatim and remaining 100% idempotent.
  const parsedTally5c = parseRoundTally(text);
  const tallyCheck5c = parsedTally5c.present
    ? checkKTally(text, { allowMissingForLegacy: false })
    : null;
  const hasSupersededTallyLine5c = textLines.some(l =>
    /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*P\d+\b[^\n]*\[superseded\s+original\s+(?:DEFENDER|CHALLENGER|SPLIT|DEF|CHAL)\b[^\]]*(?:after\s+send-back\s+)?recompute/i.test(
      l,
    ) ||
    /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*TALLY\s+TOTAL\b[^\n]*\[superseded\s+original\s+(?:TALLY\s+TOTAL|ANSWER\s+CHECKS)\b[^\]]*(?:after\s+send-back\s+)?recompute/i.test(
      l,
    ),
  );
  const changedAnswerChecks = Array.isArray(opts?.changedAnswerChecks)
    ? opts.changedAnswerChecks.filter(x => x && x.delta_meets !== 0)
    : [];
  const extractBodyResultWord = (
    linesArr: string[],
  ): 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null => {
    let found: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null = null;
    for (const rawL of linesArr) {
      const cl = rawL
        .replace(/[*_`]+/g, '')
        .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
        .trim();
      if (!cl || /^\[AUDIT\b/i.test(cl)) continue;
      const m = cl.match(/^RESULT\s*:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/i);
      if (m) {
        found = m[1].replace(/\s+/g, ' ').toUpperCase() as
          | 'DEFENDER WINS'
          | 'CHALLENGER WINS'
          | 'UNDERDETERMINED';
      }
    }
    return found;
  };
  const syncFinalLine = (
    linesArr: string[],
    targetFinal: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED',
    allowInsert: boolean,
    insertAfterIdx: number,
    sourceLabel: string,
  ): boolean => {
    const finalLineRe =
      /^(\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*FINAL\s*[*_`]*:\s*[*_`]*)(DEFENDER|CHALLENGER|UNDERDETERMINED)\b(.*)$/i;
    const fIdx = linesArr.findIndex(l => !/^\s*\[AUDIT\b/i.test(l) && finalLineRe.test(l));
    if (fIdx >= 0) {
      const fm = linesArr[fIdx].match(finalLineRe)!;
      const curFinal = fm[2].toUpperCase() as 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED';
      if (curFinal === targetFinal) return false;
      const prevOrigM = (fm[3] || '').match(
        /\[superseded\s+original\s+(DEFENDER|CHALLENGER|UNDERDETERMINED)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]/i,
      );
      const origFinal = (prevOrigM ? prevOrigM[1].toUpperCase() : curFinal) as
        | 'DEFENDER'
        | 'CHALLENGER'
        | 'UNDERDETERMINED';
      const restAfter = (fm[3] || '')
        .replace(
          /^\s*(?:(?:--|\u2014|\u2013)\s*)?\[superseded\s+original\s+(?:DEFENDER|CHALLENGER|UNDERDETERMINED)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]\s*/i,
          '',
        )
        .trim();
      const tailPart = restAfter
        ? /^(?:--|\u2014|\u2013|\|)/.test(restAfter)
          ? ` ${restAfter}`
          : ` -- ${restAfter}`
        : '';
      linesArr[fIdx] =
        targetFinal === origFinal
          ? `${fm[1]}${targetFinal}${tailPart}`
          : `${fm[1]}${targetFinal} -- [superseded original ${origFinal} ${recomputeTag}]${tailPart}`;
      return true;
    }
    if (allowInsert && insertAfterIdx >= 0) {
      linesArr.splice(insertAfterIdx + 1, 0, `FINAL: ${targetFinal} -- [synced by pkgRCD from ${sourceLabel}]`);
      return true;
    }
    return false;
  };
  const bodyResult5cEntry = extractBodyResultWord(textLines);
  const hasUndeterminedFinalMismatch5c =
    bodyResult5cEntry === 'UNDERDETERMINED' &&
    Boolean(parsedTally5c.final_side) &&
    parsedTally5c.final_side !== 'UNDERDETERMINED';
  if (
    parsedTally5c.present &&
    (movedLinks.size > 0 ||
      movedPairs.length > 0 ||
      movedConcededSides.size > 0 ||
      opts?.whichHoldsChanged === true ||
      changedAnswerChecks.length > 0 ||
      clauseSynced ||
      keystoneCardSynced ||
      retractedForced > 0 ||
      hasSupersededTallyLine5c ||
      hasUndeterminedFinalMismatch5c ||
      (tallyCheck5c && !tallyCheck5c.ok))
  ) {
    const pointToPair5c = new Map<string, string>();
    const gradeByPair5c = new Map<string, string>();
    const gradeByPoint5c = new Map<string, string>();
    const pointContextText5c = new Map<string, string>();
    const linkRulingContext5c = new Map<string, string>();
    const appendCtx = (map: Map<string, string>, key: string, seg: string): void => {
      map.set(key, `${map.get(key) || ''} ${seg}`.trim());
    };
    // Wave N v4 (`WALL-15125` Fix 1 + `WALL-15132` R1): parse ONLY served rulebook grades
    // (`DEFENDER LINK BROKEN`, `CHALLENGER LINK BROKEN`, `UNDERDETERMINED`, `STANDS`), including
    // trailing `<grade>` after `WITHDRAWN AFTER AN UNANSWERED WITNESS -- `; leave bare `WITHDRAWN`
    // and unserved `BOTH BROKEN` untouched.
    // Wave BE (`BUG-TS52-2`): accept `--` / `\u2014` / `\u2013` separator alongside `:` / whitespace.
    const colPairRe5c =
      /^(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?(?:[^:\n]*:\s*|\s*(?:--|\u2014|\u2013)\s*|\s+)(?:WITHDRAWN\s+AFTER\s+AN\s+UNANSWERED\s+WITNESS\s*(?:--|\u2014|\u2013)\s*)?(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS)\b/i;
    const retractedSet5c = new Set<string>();
    for (const rm of text.matchAll(/\[AUDIT v21:[^\]]*?; RETRACTED: ([^\]]*)\]/g)) {
      for (const tok of rm[1].split(/\s*,\s*/)) {
        if (/^D\d+\s+vs\.?\s+C\d+$/i.test(tok.trim())) {
          retractedSet5c.add(tok.trim().toUpperCase().replace(/\s+VS\.?\s+/, ' VS '));
        }
      }
    }
    let activeRulingLink5c: string | null = null;
    for (const rawL of textLines) {
      const cl = rawL
        .replace(/[*_`]+/g, '')
        .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
        .trim();
      if (!cl || /^\[AUDIT\b/i.test(cl)) continue;
      const rPremM = cl.match(/^RULING\s*(?:--|\u2014|\u2013|:)\s*(defender|challenger)\s+Premise\s+(\d+)\b/i);
      if (rPremM) {
        const rSide: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(rPremM[1]) ? 'DEFENDER' : 'CHALLENGER';
        activeRulingLink5c = resolvePremiseCardLinkId(
          cl,
          rSide,
          rSide === 'DEFENDER' ? defPremToLink : chalPremToLink,
        );
        if (activeRulingLink5c) appendCtx(linkRulingContext5c, activeRulingLink5c, cl);
        continue;
      }
      if (/^(?:RULING\s*(?:--|\u2014|\u2013|:)|(?:ROUND|LINK)\s+TALLY|CITATION\s+CHECK|DEFENDER\s+CHAIN\s+MARK|CHALLENGER\s+CHAIN\s+MARK)/i.test(cl)) {
        activeRulingLink5c = null;
      } else if (activeRulingLink5c && /^(?:CLAIM|NAMED\s+BY|APPLIED)\s*:/i.test(cl)) {
        appendCtx(linkRulingContext5c, activeRulingLink5c, cl);
      }
      const pai = cl.match(/^P(\d+)\s*:\s*(D\d+\s+vs\.?\s+C\d+)\b/i);
      if (pai) {
        const pt = `P${pai[1]}`;
        pointToPair5c.set(pt, pai[2].replace(/\s+vs\.?\s+/i, ' VS ').toUpperCase());
        appendCtx(pointContextText5c, pt, cl);
        continue;
      }
      const cm = cl.match(colPairRe5c);
      if (cm) {
        const pk = cm[1].replace(/\s+vs\.?\s+/i, ' VS ').toUpperCase();
        const gr = cm[2].replace(/\s+/g, ' ').toUpperCase();
        if (!retractedSet5c.has(pk) || !/LINK BROKEN$/.test(gr)) {
          gradeByPair5c.set(pk, gr);
          const pm = cl.match(/--\s*POINT\s*:\s*(P\d+)\b/i);
          if (pm) {
            const pt = pm[1].toUpperCase();
            gradeByPoint5c.set(pt, gr);
            appendCtx(pointContextText5c, pt, cl);
            if (!pointToPair5c.has(pt)) pointToPair5c.set(pt, pk);
          }
        }
      }
    }
    const pureAwardForGrade = (gr: string | null): 'DEFENDER' | 'CHALLENGER' | 'SPLIT' | null => {
      if (!gr) return null;
      if (gr === 'DEFENDER LINK BROKEN') return 'CHALLENGER';
      if (gr === 'CHALLENGER LINK BROKEN') return 'DEFENDER';
      if (gr === 'UNDERDETERMINED' || gr === 'STANDS') return 'SPLIT';
      return null;
    };

    const pLineRe5c =
      /^(\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*P(\d+)\s*(?:\(\s*(D\d+\s+vs\.?\s+C\d+)\s*\))?\s*[*_`]*:\s*[*_`]*)(DEFENDER|CHALLENGER|SPLIT)(?=\s*(?:--|\u2014|\u2013|\||\[|\r?$))([^\r\n]*)(\r?)$/i;
    let dCnt = 0;
    let cCnt = 0;
    let sCnt = 0;
    let pLineCount = 0;
    let tallyChanged = false;
    const pEntries5c: Array<{
      lineIdx: number;
      ptKey: string;
      pairKey: string | null;
      pLineMoved: boolean;
    }> = [];
    for (let i = 0; i < textLines.length; i++) {
      const rawL = textLines[i];
      if (/^\s*\[AUDIT\b/i.test(rawL)) continue;
      const pm = rawL.match(pLineRe5c);
      if (!pm) continue;
      pLineCount++;
      const prefix = pm[1];
      const ptKey = `P${pm[2]}`;
      const pairKey = pm[3]
        ? pm[3].replace(/\s+vs\.?\s+/i, ' VS ').toUpperCase()
        : pointToPair5c.get(ptKey) || null;
      const curAward = pm[4].toUpperCase() as 'DEFENDER' | 'CHALLENGER' | 'SPLIT';
      const tail = pm[5] || '';
      const cr = pm[6] || '';
      const resolvedGr = (pairKey ? gradeByPair5c.get(pairKey) : null) || gradeByPoint5c.get(ptKey) || null;
      const wantAward = pureAwardForGrade(resolvedGr) || curAward;
      if (wantAward !== curAward) {
        const strippedTail = tail.replace(
          /^\s*(?:(?:--|\u2014|\u2013)\s*)?\[superseded\s+original\s+(?:DEFENDER|CHALLENGER|SPLIT)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]\s*/i,
          '',
        );
        const restNorm = strippedTail.trim();
        const restSuffix = restNorm
          ? /^(?:--|\u2014|\u2013|\|)/.test(restNorm)
            ? ` ${restNorm}`
            : ` -- ${restNorm}`
          : '';
        textLines[i] =
          `${prefix}${wantAward} -- [superseded original ${curAward} ${recomputeTag}]${restSuffix}${cr}`;
        tallyChanged = true;
      }
      const pairParts = pairKey ? pairKey.split(/\s+VS\s+/i) : [];
      const awardFlippedFromSideToSplit =
        wantAward === 'SPLIT' &&
        (curAward === 'DEFENDER' ||
          curAward === 'CHALLENGER' ||
          /\[superseded\s+original\s+(?:DEFENDER|CHALLENGER)\s+(?:after\s+send-back\s+)?recompute/i.test(
            textLines[i],
          ));
      const pLineMoved =
        wantAward !== curAward ||
        /\[superseded\s+original\s+(?:DEFENDER|CHALLENGER|SPLIT)\s+(?:after\s+send-back\s+)?recompute/i.test(
          textLines[i],
        ) ||
        pairParts.some(id => movedLinks.has(id.toUpperCase()));
      pEntries5c.push({ lineIdx: i, ptKey, pairKey, pLineMoved });

      // Wave P (`BUG-TS13-2`) + Wave Q (`BUG-TS14-2`): when a recomputed `P<n>` line is now non-broken
      // (`UNDERDETERMINED` / `STANDS`) and its `BASIS:` clause still asserts a link break, `FORCED`
      // line, or one-sided failure rationale (`chatgpt 1408 L108`: `"does not fit the sign as answered"`),
      // append a trailing superseded note idempotently while preserving `-- BASIS: <original>` verbatim.
      if (resolvedGr === 'UNDERDETERMINED' || resolvedGr === 'STANDS') {
        // Wave T v3 (`BUG-TS17-7` / Claude `WALL-15323 B3`): on moved `SPLIT` `P<n>` tally lines,
        // replace ONLY the exact structured token `BASIS: DEFENDER/CHALLENGER LINK BROKEN` with
        // `BASIS: <actual> (pkgRCD; original <oldToken>)` even if `[superseded after send-back recompute...]`
        // is already appended, preserving all following free prose verbatim and remaining idempotent.
        if (pLineMoved && wantAward === 'SPLIT') {
          const basisTokRe =
            /(\b[*_`]*BASIS[*_`]*\s*:\s*[*_`]*)(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN)\b/i;
          if (basisTokRe.test(textLines[i])) {
            textLines[i] = textLines[i].replace(
              basisTokRe,
              (_m, pfx: string, oldTok: string) =>
                `${pfx}${resolvedGr} (pkgRCD; original ${oldTok.replace(/\s+/g, ' ').toUpperCase()})`,
            );
            tallyChanged = true;
          }
        }
        if (pLineMoved && !/\[superseded\s+(?:after\s+send-back\s+)?recompute/i.test(textLines[i])) {
          const lineNoCr = textLines[i].replace(/\r$/, '');
          const basisM = lineNoCr.match(
            /(?:--|\u2014|\u2013)\s*[*_`]*BASIS[*_`]*\s*:\s*([\s\S]+)$/i,
          );
          if (basisM) {
            const basisBody = basisM[1];
            const saysBroken =
              /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|(?:[DC]\d+|link)\s+(?:is|was|graded)\s+(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?broken|with\s+(?:a\s+)?FORCED(?:\s+line)?|(?:does|do|did)\s+not\s+(?:fit|stand|carry|answer|meet)|cannot\s+(?:stand|fit|sustain)|fails?\s+(?:to\s+(?:fit|answer|meet|stand)|at\s+collision|on\s+the)|defeats?|refutes?|overturns?|disproves?|contradicts?|unexhibited|conceded)\b/i.test(
                basisBody,
              );
            const negatedBroken =
              /\b(?:no\s+link\s+(?:is\s+)?broken|not\s+broken|neither\b[^.;\n]*\bbroken)\b/i.test(basisBody);
            const alreadyNeutral =
              /\b(?:UNDERDETERMINED|STANDS|remains?\s+open|leaves?\s+[^.;\n]{0,40}\bopen|coexist|both\s+stand|settle\s+neither|neither\s+side\s+breaks?)\b/i.test(
                basisBody,
              );
            if ((saysBroken && !negatedBroken) || (awardFlippedFromSideToSplit && !alreadyNeutral && !negatedBroken)) {
              const pairDisp = pairKey ? pairKey.replace(/\s+VS\s+/i, ' vs ') : ptKey;
              textLines[i] =
                `${lineNoCr.trimEnd()} [superseded ${recomputeTag}: ${pairDisp} is now ${resolvedGr}]${cr}`;
              tallyChanged = true;
            }
          }
        }
      }
      if (wantAward === 'DEFENDER') dCnt++;
      else if (wantAward === 'CHALLENGER') cCnt++;
      else sCnt++;
    }

    const parsedAc5c = parseAnswerCheckEntries(textLines);
    const acStats = {
      DEF: { meets: 0, misses: 0, fails: 0, total: 0 },
      CHAL: { meets: 0, misses: 0, fails: 0, total: 0 },
    };
    for (const ent of parsedAc5c) {
      if (ent.grade === 'MEETS') acStats[ent.side].meets++;
      else if (ent.grade === 'MISSES') acStats[ent.side].misses++;
      else acStats[ent.side].fails++;
      acStats[ent.side].total++;
    }

    // Wave Q (`BUG-TS14-2`) + Wave BB (`BUG-R50-2`): recompute per-point `ANSWER CHECKS: DEF m/t MEETS,
    // CHAL a/b MEETS` directly from the final post-Send-Back/Gate `ANSWER CHECK:` lines whenever the
    // `P1..Pn` totals align cleanly with `parsedAc5c` (fixing both judge initial miscounts like TS50
    // Ergo `P5: 8/8 -> 6/8` and `[CR4]`-omitted `CHANGE TO` updates like TS50 Terra `P6: 4/8 -> 6/8`),
    // falling back to the bounded `changedAnswerChecks` delta router for synthetic/partial fixtures.
    if (pEntries5c.length > 0 && (changedAnswerChecks.length > 0 || parsedAc5c.length > 0)) {
      const normRefTokens = (v: string): { full: string; bookChap: string; verses: number[] } => {
        const clean = v.replace(/\s+/g, ' ').trim();
        const m = clean.match(/^((?:[1-3]\s+)?[A-Za-z]+(?:\s+of\s+[A-Za-z]+)?)\s+(\d+):(\d+)(?:\s*-\s*(\d+))?/i);
        if (!m) return { full: clean.toLowerCase(), bookChap: '', verses: [] };
        const book = m[1].replace(/^Psalm$/i, 'Psalms').toLowerCase();
        const ch = m[2];
        const v1 = Number(m[3]);
        const v2 = m[4] ? Number(m[4]) : v1;
        const verses: number[] = [];
        for (let k = v1; k <= Math.min(v2, v1 + 10); k++) verses.push(k);
        return { full: `${book} ${ch}:${v1}`, bookChap: `${book} ${ch}:`, verses };
      };
      const ctxMatchesVerse = (ctxLow: string, refStr: string): number => {
        const tok = normRefTokens(refStr);
        if (!tok.bookChap || !ctxLow) return 0;
        for (const vNum of tok.verses) {
          const singleRe = new RegExp(`\\b${tok.bookChap.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\d+-)?${vNum}\\b`);
          const rangeRe = new RegExp(`\\b${tok.bookChap.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)-(\\d+)\\b`, 'g');
          if (singleRe.test(ctxLow)) return 10;
          for (const rm of ctxLow.matchAll(rangeRe)) {
            if (vNum >= Number(rm[1]) && vNum <= Number(rm[2])) return 10;
          }
        }
        if (ctxLow.includes(tok.bookChap)) return 3;
        return 0;
      };
      const pointSideRe = (side: 'DEF' | 'CHAL'): RegExp =>
        side === 'DEF'
          ? /(\bDEF(?:ENDER)?\s+)(\d+)\s*\/\s*(\d+)(\s+MEETS\b)/i
          : /(\bCHAL(?:LENGER)?\s+)(\d+)\s*\/\s*(\d+)(\s+MEETS\b)/i;
      const getPointSideCount = (lineIdx: number, side: 'DEF' | 'CHAL'): { m: number; t: number } | null => {
        const acSeg = textLines[lineIdx].match(
          /ANSWER\s+CHECKS?\s*:\s*([\s\S]+?)(?=\s*(?:(?:--|\u2014|\u2013)\s*(?:LAYERS|BASIS)\s*:|(?:(?:--|\u2014|\u2013)\s*)?\[superseded\b)|$)/i,
        );
        if (!acSeg) return null;
        const sm = acSeg[1].match(pointSideRe(side));
        return sm ? { m: Number(sm[2]), t: Number(sm[3]) } : null;
      };
      // Wave Q v2 (`WALL-15184` FIX 2): preserve an explicit `pkgRCD` audit trail whenever a
      // per-point `ANSWER CHECKS:` numerator changes, keeping the judge's first original count on
      // multi-flip updates (e.g. `2/4 -> 3/4 -> 4/4` logs `2/4`), supporting independent `DEF` and
      // `CHAL` tags on the same `P<n>` line, and stripping the tag cleanly if flips cancel back to
      // the original numerator.
      const setPointSideCount = (lineIdx: number, side: 'DEF' | 'CHAL', newM: number): boolean => {
        let updated = false;
        let origM = -1;
        let origT = '';
        const cr = textLines[lineIdx].endsWith('\r') ? '\r' : '';
        let lineNoCr = cr ? textLines[lineIdx].slice(0, -1) : textLines[lineIdx];
        lineNoCr = lineNoCr.replace(
          /(ANSWER\s+CHECKS?\s*:\s*)([\s\S]+?)(?=\s*(?:(?:--|\u2014|\u2013)\s*(?:LAYERS|BASIS)\s*:|(?:(?:--|\u2014|\u2013)\s*)?\[superseded\b)|$)/i,
          (_all, head: string, body: string) => {
            const nextBody = body.replace(
              pointSideRe(side),
              (mFull, p1: string, oldMStr: string, tStr: string, p4: string) => {
                const parsedOldM = Number(oldMStr);
                if (parsedOldM === newM) return mFull;
                updated = true;
                origM = parsedOldM;
                origT = tStr;
                return `${p1}${newM}/${tStr}${p4}`;
              },
            );
            return `${head}${nextBody}`;
          },
        );
        if (!updated) return false;
        const sideTagRe = new RegExp(
          `\\s*\\[superseded\\s+original\\s+${side}\\s+(\\d+)\\s*\\/\\s*(\\d+)\\s+MEETS\\s+(?:after\\s+send-back\\s+)?recompute\\s*\\(pkgRCD\\)\\]`,
          'i',
        );
        const existingTag = lineNoCr.match(sideTagRe);
        if (existingTag) {
          if (Number(existingTag[1]) === newM && existingTag[2] === origT) {
            lineNoCr = lineNoCr.replace(sideTagRe, '').trimEnd();
          }
        } else {
          lineNoCr = `${lineNoCr.trimEnd()} [superseded original ${side} ${origM}/${origT} MEETS ${recomputeTag}]`;
        }
        textLines[lineIdx] = `${lineNoCr}${cr}`;
        return true;
      };
      const getEntryCtxLow = (ent: { lineIdx?: number; ptKey: string; pairKey: string | null }): string => {
        const parts: string[] = [pointContextText5c.get(ent.ptKey) || ''];
        if (typeof ent.lineIdx === 'number' && textLines[ent.lineIdx]) {
          parts.push(textLines[ent.lineIdx]);
        }
        if (ent.pairKey) {
          for (const lk of ent.pairKey.split(/\s+VS\s+/i)) {
            const rCtx = linkRulingContext5c.get(lk.toUpperCase());
            if (rCtx) parts.push(rCtx);
          }
        }
        return parts.join(' ').replace(/\bPsalm\b/gi, 'Psalms').toLowerCase();
      };

      // Wave BB (`BUG-R50-2`): Direct final-`ANSWER CHECK` alignment recomputation per side.
      // Aligns each `P1..Pn` (size `t_i`) to its exact non-overlapping ordered slice of final
      // `ANSWER CHECK:` lines (`sum(t_i) <= sideAc.length`), eliminating cumulative delta drift
      // over judge-written initial numerators. Sides whose `ANSWER CHECK:` lines carry explicit
      // `premise_num`/`link_id` tags (`WW-5b` non-contiguous order) skip contiguous slicing and
      // stay on Pass 0 exact link/premise routing.
      const directlyRecomputedSides = new Set<'DEF' | 'CHAL'>();
      for (const side of ['DEF', 'CHAL'] as const) {
        const sideAc = parsedAc5c.filter(x => x.side === side);
        if (sideAc.length === 0) continue;
        if (sideAc.some(x => x.link_id !== null || x.premise_num !== null)) continue;
        const pCounts = pEntries5c.map(ent => getPointSideCount(ent.lineIdx, side));
        if (!pCounts.every((c): c is { m: number; t: number } => Boolean(c && c.t > 0))) continue;
        const totals = pCounts.map(c => c.t);
        const sumT = totals.reduce((a, b) => a + b, 0);
        const N = sideAc.length;
        const K = pEntries5c.length;
        if (sumT <= 0 || sumT > N) continue;

        const ctxLows = pEntries5c.map(ent => getEntryCtxLow(ent));
        const suffixMin = new Array<number>(K + 1).fill(0);
        for (let i = K - 1; i >= 0; i--) suffixMin[i] = suffixMin[i + 1] + totals[i];

        const windowVerseScore = (i: number, s: number): number => {
          let sc = 0;
          const ctx = ctxLows[i];
          const t = totals[i];
          for (let j = s; j < s + t; j++) {
            sc += ctxMatchesVerse(ctx, sideAc[j].verse);
          }
          return sc;
        };

        let starts: number[] | null = null;
        if (sumT === N) {
          // Wave BC (`BUG-R51-1`): even when `sumT === N`, judges may list `ANSWER CHECK:` blocks
          // in side-link order (`C1..CK` / `D1..DK`, e.g. TS51 `1518 qwen4max` where `P1..P6` pair
          // `D1..D6` with permuted `C6,C3,C1,C4,C2,C5`) or another permutation rather than `P1..PK`.
          // Score identity order, side-link order, and (for `K <= 10`) exact block-permutation DP
          // by verse match, keeping identity order whenever verse scores tie or confirm it.
          const idStarts: number[] = [];
          let cur = 0;
          for (let i = 0; i < K; i++) {
            idStarts.push(cur);
            cur += totals[i];
          }
          const scoreStarts = (cand: number[]): number => {
            let totalSc = 0;
            for (let i = 0; i < K; i++) totalSc += windowVerseScore(i, cand[i]);
            return totalSc;
          };
          let bestStarts = idStarts;
          let bestScore = scoreStarts(idStarts);

          const linkNumRe = side === 'DEF' ? /\bD(\d+)\b/i : /\bC(\d+)\b/i;
          const linkNums = pEntries5c.map(ent => {
            const lm = ent.pairKey ? ent.pairKey.match(linkNumRe) : null;
            return lm ? Number(lm[1]) : null;
          });
          if (linkNums.every((n): n is number => n !== null) && new Set(linkNums).size === K) {
            const linkOrder = Array.from({ length: K }, (_, i) => i).sort((a, b) => linkNums[a] - linkNums[b]);
            if (linkOrder.some((idx, pos) => idx !== pos)) {
              const linkStarts = new Array<number>(K).fill(0);
              let lCur = 0;
              for (const idx of linkOrder) {
                linkStarts[idx] = lCur;
                lCur += totals[idx];
              }
              const linkScore = scoreStarts(linkStarts);
              if (linkScore > bestScore) {
                bestStarts = linkStarts;
                bestScore = linkScore;
              }
            }
          }

          if (K > 1 && K <= 10) {
            const totalMasks = 1 << K;
            const NEG = -1e9;
            const dpMask = new Float64Array(totalMasks).fill(NEG);
            const prevIdx = new Int32Array(totalMasks).fill(-1);
            const maskLen = new Int32Array(totalMasks);
            dpMask[0] = 0;
            for (let mask = 0; mask < totalMasks; mask++) {
              if (mask > 0) {
                const lsb = mask & -mask;
                const bit = Math.clz32(lsb) ^ 31;
                maskLen[mask] = maskLen[mask ^ lsb] + totals[bit];
              }
              const baseVal = dpMask[mask];
              if (baseVal <= NEG / 2) continue;
              const pos = maskLen[mask];
              for (let i = 0; i < K; i++) {
                if (mask & (1 << i)) continue;
                const nextMask = mask | (1 << i);
                const cand = baseVal + windowVerseScore(i, pos);
                if (cand > dpMask[nextMask]) {
                  dpMask[nextMask] = cand;
                  prevIdx[nextMask] = i;
                }
              }
            }
            const fullMask = totalMasks - 1;
            if (dpMask[fullMask] > bestScore) {
              const dpStarts = new Array<number>(K).fill(0);
              let curMask = fullMask;
              let ok = true;
              while (curMask > 0) {
                const idx = prevIdx[curMask];
                if (idx < 0) {
                  ok = false;
                  break;
                }
                const prevM = curMask ^ (1 << idx);
                dpStarts[idx] = maskLen[prevM];
                curMask = prevM;
              }
              if (ok) {
                const groundedCount = dpStarts.filter((st, idx) => windowVerseScore(idx, st) > 0).length;
                if (groundedCount >= Math.ceil(K / 2)) {
                  bestStarts = dpStarts;
                }
              }
            }
          }
          starts = bestStarts;
        } else {
          // Exact DP over ordered non-overlapping windows `[s_i, s_i + t_i - 1]`
          const NEG = -1e9;
          const dp: number[][] = Array.from({ length: K }, () => new Array<number>(N).fill(NEG));
          const prevStart: number[][] = Array.from({ length: K }, () => new Array<number>(N).fill(-1));
          const maxStart0 = N - suffixMin[0];
          for (let s = 0; s <= maxStart0; s++) {
            dp[0][s] = windowVerseScore(0, s);
          }
          for (let i = 1; i < K; i++) {
            const minS = totals.slice(0, i).reduce((a, b) => a + b, 0);
            const maxS = N - suffixMin[i];
            for (let s = minS; s <= maxS; s++) {
              const wSc = windowVerseScore(i, s);
              let bestVal = NEG;
              let bestP = -1;
              const prevLen = totals[i - 1];
              for (let p = 0; p + prevLen <= s; p++) {
                if (dp[i - 1][p] <= NEG / 2) continue;
                const contigBonus = p + prevLen === s ? 0.01 : 0;
                const cand = dp[i - 1][p] + wSc + contigBonus;
                if (cand > bestVal) {
                  bestVal = cand;
                  bestP = p;
                }
              }
              if (bestP >= 0) {
                dp[i][s] = bestVal;
                prevStart[i][s] = bestP;
              }
            }
          }
          let bestEndVal = NEG;
          let bestLastS = -1;
          for (let s = 0; s <= N - totals[K - 1]; s++) {
            if (dp[K - 1][s] > bestEndVal) {
              bestEndVal = dp[K - 1][s];
              bestLastS = s;
            }
          }
          if (bestLastS >= 0) {
            const candStarts = new Array<number>(K).fill(0);
            let curS = bestLastS;
            for (let i = K - 1; i >= 0; i--) {
              candStarts[i] = curS;
              curS = prevStart[i][curS];
            }
            const groundedCount = candStarts.filter((st, idx) => windowVerseScore(idx, st) > 0).length;
            if (bestEndVal > 0 && groundedCount >= Math.ceil(K / 2)) {
              starts = candStarts;
            }
          }
        }

        if (starts) {
          directlyRecomputedSides.add(side);
          for (let i = 0; i < K; i++) {
            const st = starts[i];
            const t = totals[i];
            let meetsCnt = 0;
            for (let j = st; j < st + t; j++) {
              if (sideAc[j].grade === 'MEETS') meetsCnt++;
            }
            if (setPointSideCount(pEntries5c[i].lineIdx, side, meetsCnt)) {
              tallyChanged = true;
            }
          }
        }
      }

      const fallbackAnswerChecks = changedAnswerChecks.filter(fl => !directlyRecomputedSides.has(fl.side));
      if (fallbackAnswerChecks.length > 0) {
        // Build same-side ANSWER CHECK verse sequence so even callers without explicit `neighbor_verses`
        // get block-aware neighbor affinity (e.g. `Isaiah 7:14` surrounded by `Matthew 1:23` & `Luke 1:34` -> `P6`).
        const acSideVerses: Record<'DEF' | 'CHAL', string[]> = { DEF: [], CHAL: [] };
        for (const ent of parsedAc5c) {
          if (ent.verse) acSideVerses[ent.side].push(ent.verse);
        }
        const lookupNeighbors = (fl: ChangedAnswerCheckDelta, occCursor: Map<string, number>): string[] => {
          if (Array.isArray(fl.neighbor_verses) && fl.neighbor_verses.length > 0) {
            return fl.neighbor_verses;
          }
          const seq = acSideVerses[fl.side];
          const targetTok = normRefTokens(fl.verse);
          const cKey = `${fl.side}|${targetTok.full}`;
          const startAt = occCursor.get(cKey) || 0;
          let foundIdx = -1;
          for (let k = startAt; k < seq.length; k++) {
            const kt = normRefTokens(seq[k]);
            if (
              kt.full === targetTok.full ||
              (kt.bookChap && kt.bookChap === targetTok.bookChap && kt.verses.some(v => targetTok.verses.includes(v)))
            ) {
              foundIdx = k;
              occCursor.set(cKey, k + 1);
              break;
            }
          }
          if (foundIdx < 0) return [];
          const outN: string[] = [];
          for (let d = 1; d <= 4; d++) {
            if (foundIdx - d >= 0) outN.push(seq[foundIdx - d]);
            if (foundIdx + d < seq.length) outN.push(seq[foundIdx + d]);
          }
          return outN;
        };
        const occCursor = new Map<string, number>();
        const enrichedFlips = fallbackAnswerChecks.map(fl => ({
          fl,
          neighbors: lookupNeighbors(fl, occCursor),
        }));

        // Score each eligible P<n> using direct verse match (+10 exact / +3 chapter),
        // neighbor-block verse match (weighted closer neighbors first), and moved-point tie-breaker (+2).
        // Require positive verse or neighbor evidence unless strictly 1 eligible point has headroom.
        const scoreFlipForEntry = (
          fl: ChangedAnswerCheckDelta,
          neighbors: string[],
          ent: { lineIdx: number; ptKey: string; pairKey: string | null; pLineMoved: boolean },
        ): { total: number; evidence: number; exact: boolean } => {
          const cnt = getPointSideCount(ent.lineIdx, fl.side);
          if (!cnt || cnt.t <= 0) return { total: -1, evidence: 0, exact: false };
          const nextM = cnt.m + fl.delta_meets;
          if (nextM < 0 || nextM > cnt.t) return { total: -1, evidence: 0, exact: false };
          const ctxLow = getEntryCtxLow(ent);
          const vScore = ctxMatchesVerse(ctxLow, fl.verse);
          let nScore = 0;
          for (let ni = 0; ni < neighbors.length; ni++) {
            const nm = ctxMatchesVerse(ctxLow, neighbors[ni]);
            if (nm >= 10) nScore += ni < 2 ? 6 : 3;
          }
          const evidence = vScore + nScore;
          const moveBonus = ent.pLineMoved ? 2 : 0;
          return { total: evidence + moveBonus, evidence, exact: vScore >= 10 };
        };
        // Wave W (`BUG-TS19-5`): Pass 0 routes `ANSWER CHECK:` flips that carry an explicit
        // `link_id` or `premise_num` mapped via `defPremToLink`/`chalPremToLink` (e.g. Run 19
        // `sol 1424` `[CR4, defender Premise 2]` -> `D6` -> `P6` and `[CR4, defender Premise 3]`
        // -> `D5` -> `P5`) DIRECTLY to their exact `P<n>` entry BEFORE verse/neighbor heuristics
        // so shared verses (`Luke 1:35`, `Matthew 1:18`) can never cross-contaminate adjacent points.
        const resolveFlipTargetLink = (fl: ChangedAnswerCheckDelta): string | null => {
          if (fl.link_id && /^[DC]\d+$/i.test(fl.link_id)) return fl.link_id.toUpperCase();
          if (typeof fl.premise_num === 'number' && fl.premise_num > 0) {
            const pMap = fl.side === 'DEF' ? defPremToLink : chalPremToLink;
            const mappedNum = pMap.get(fl.premise_num);
            if (typeof mappedNum === 'number' && mappedNum > 0) {
              return `${fl.side === 'DEF' ? 'D' : 'C'}${mappedNum}`;
            }
          }
          return null;
        };
        // Wave AA (`BUG-TS23-6` / Run 23 `1435 L75-81`): shared guard across ALL 3 routing passes
        // (Pass 0 exact link, Pass 1 exact verse, Pass 2 neighbor/fallback) so `pkgRCD` NEVER inflates
        // the sum of per-point `P1..Pn` `ANSWER CHECKS:` numerators past `acStats[side].meets` (or drags
        // it below on negative delta).
        const canApplyPointSideDelta = (side: 'DEF' | 'CHAL', delta: number): boolean => {
          if (acStats[side].total <= 0) return true;
          let sideSum = 0;
          let sideTotal = 0;
          for (const pe of pEntries5c) {
            const pc = getPointSideCount(pe.lineIdx, side);
            if (pc) {
              sideSum += pc.m;
              sideTotal += pc.t;
            }
          }
          if (sideTotal !== acStats[side].total) return true;
          if (delta > 0 && sideSum >= acStats[side].meets) return false;
          if (delta < 0 && sideSum <= acStats[side].meets) return false;
          return true;
        };

        const pass0Rem: Array<{ fl: ChangedAnswerCheckDelta; neighbors: string[] }> = [];
        for (const item of enrichedFlips) {
          const targetLink = resolveFlipTargetLink(item.fl);
          if (targetLink) {
            const exactLinkEntries = pEntries5c.filter(ent => {
              if (!ent.pairKey) return false;
              const parts = ent.pairKey.split(/\s+VS\s+/i).map(s => s.trim().toUpperCase());
              if (!parts.includes(targetLink)) return false;
              const cur = getPointSideCount(ent.lineIdx, item.fl.side);
              return Boolean(cur && cur.t > 0 && cur.m + item.fl.delta_meets >= 0 && cur.m + item.fl.delta_meets <= cur.t);
            });
            if (exactLinkEntries.length === 1) {
              const chosen = exactLinkEntries[0];
              const cur = getPointSideCount(chosen.lineIdx, item.fl.side)!;
              if (
                canApplyPointSideDelta(item.fl.side, item.fl.delta_meets) &&
                setPointSideCount(chosen.lineIdx, item.fl.side, cur.m + item.fl.delta_meets)
              ) {
                tallyChanged = true;
              }
              continue;
            }
          }
          pass0Rem.push(item);
        }

        const remainingFlips: Array<{ fl: ChangedAnswerCheckDelta; neighbors: string[] }> = [];
        for (const item of pass0Rem) {
          const scored = pEntries5c
            .map(ent => ({ ent, sc: scoreFlipForEntry(item.fl, item.neighbors, ent) }))
            .filter(x => x.sc.total >= 0 && x.sc.exact);
          const maxScore = scored.reduce((acc, x) => Math.max(acc, x.sc.total), -1);
          const winners = scored.filter(x => x.sc.total === maxScore);
          if (winners.length === 1) {
            const cur = getPointSideCount(winners[0].ent.lineIdx, item.fl.side)!;
            if (
              canApplyPointSideDelta(item.fl.side, item.fl.delta_meets) &&
              setPointSideCount(winners[0].ent.lineIdx, item.fl.side, cur.m + item.fl.delta_meets)
            ) {
              tallyChanged = true;
            }
          } else {
            remainingFlips.push(item);
          }
        }
        for (const item of remainingFlips) {
          const eligible = pEntries5c
            .map(ent => ({ ent, sc: scoreFlipForEntry(item.fl, item.neighbors, ent) }))
            .filter(x => x.sc.total >= 0);
          if (eligible.length === 0) continue;
          const withEvidence = eligible.filter(x => x.sc.evidence > 0);
          const pool = withEvidence.length > 0 ? withEvidence : eligible.length === 1 ? eligible : [];
          if (pool.length === 0) continue;
          const maxScore = pool.reduce((acc, x) => Math.max(acc, x.sc.total), -1);
          const winners = pool.filter(x => x.sc.total === maxScore);
          const chosen = winners[0].ent;
          const cur = getPointSideCount(chosen.lineIdx, item.fl.side);
          if (
            canApplyPointSideDelta(item.fl.side, item.fl.delta_meets) &&
            cur &&
            cur.m + item.fl.delta_meets >= 0 &&
            cur.m + item.fl.delta_meets <= cur.t
          ) {
            if (setPointSideCount(chosen.lineIdx, item.fl.side, cur.m + item.fl.delta_meets)) {
              tallyChanged = true;
            }
          }
        }
      }
    }

    const hasAcCounts = acStats.DEF.total > 0 || acStats.CHAL.total > 0;
    // Wave AA (`BUG-TS23-6`): when a judgment has strictly 1 contested point (`P1`), keep its
    // `ANSWER CHECKS:` numerators in exact sync with `acStats` so `P1` and `TALLY TOTAL` always agree.
    if (hasAcCounts && pEntries5c.length === 1) {
      const p0 = pEntries5c[0];
      const syncSingleSide = (side: 'DEF' | 'CHAL') => {
        if (acStats[side].total <= 0) return;
        const sideRx =
          side === 'DEF'
            ? /(\bDEF(?:ENDER)?\s+)(\d+)\s*\/\s*(\d+)(\s+MEETS\b)/i
            : /(\bCHAL(?:LENGER)?\s+)(\d+)\s*\/\s*(\d+)(\s+MEETS\b)/i;
        const m = textLines[p0.lineIdx].match(sideRx);
        if (m && Number(m[3]) === acStats[side].total && Number(m[2]) !== acStats[side].meets) {
          textLines[p0.lineIdx] = textLines[p0.lineIdx].replace(sideRx, `$1${acStats[side].meets}/${acStats[side].total}$4`);
          tallyChanged = true;
        }
      };
      syncSingleSide('DEF');
      syncSingleSide('CHAL');
    }
    const recomputedAcStr = hasAcCounts
      ? `ANSWER CHECKS: DEF ${acStats.DEF.meets}/${acStats.DEF.total} MEETS (${acStats.DEF.misses} MISSES, ${acStats.DEF.fails} FAILS) | CHAL ${acStats.CHAL.meets}/${acStats.CHAL.total} MEETS (${acStats.CHAL.misses} MISSES, ${acStats.CHAL.fails} FAILS)`
      : null;

    let tIdx = -1;
    if (pLineCount > 0) {
      const totalLineRe5c =
        /^(\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*TALLY\s+TOTAL\s*[*_`]*:\s*[*_`]*)(DEFENDER\s*(?:=|:)?\s*(\d+)\s*(?:\||,|;)\s*CHALLENGER\s*(?:=|:)?\s*(\d+)\s*(?:\||,|;)\s*SPLIT\s*(?:=|:)?\s*(\d+))([^\r\n]*)(\r?)$/i;
      tIdx = textLines.findIndex(l => !/^\s*\[AUDIT\b/i.test(l) && totalLineRe5c.test(l));
      if (tIdx >= 0) {
        const tm = textLines[tIdx].match(totalLineRe5c)!;
        const oldD = Number(tm[3]);
        const oldC = Number(tm[4]);
        const oldS = Number(tm[5]);
        const rawTail = tm[6] || '';
        const tCr = tm[7] || '';
        const tailWithoutTag = rawTail
          .replace(
            /\s*(?:--|\u2014|\u2013)\s*\[superseded\s+original\s+(?:TALLY\s+TOTAL|ANSWER\s+CHECKS)[^\]]*\]/gi,
            '',
          )
          .trim();
        const hasOldAc = /ANSWER\s+CHECKS?\s*:/i.test(tailWithoutTag);
        const existingAcPart = hasOldAc
          ? tailWithoutTag.replace(/^(?:--|\u2014|\u2013)\s*/, '').trim()
          : '';
        // Wave Q (`BUG-TS14-4` / `sol 1407 L126`): compare numeric counts rather than punctuation,
        // and NEVER emit a no-op `[superseded original TALLY TOTAL DEFENDER X | CHALLENGER Y | SPLIT Z]`
        // when `DEFENDER | CHALLENGER | SPLIT` did not change!
        const parseAcNums = (s: string) => {
          const dm = s.match(
            /\bDEF(?:ENDER)?\s+(\d+)\s*\/\s*(\d+)\s+MEETS(?:\s*\(\s*(\d+)\s+MISSES\s*,\s*(\d+)\s+FAILS\s*\))?/i,
          );
          const cm = s.match(
            /\bCHAL(?:LENGER)?\s+(\d+)\s*\/\s*(\d+)\s+MEETS(?:\s*\(\s*(\d+)\s+MISSES\s*,\s*(\d+)\s+FAILS\s*\))?/i,
          );
          if (!dm || !cm) return null;
          return {
            dm: Number(dm[1]),
            dt: Number(dm[2]),
            dmi: dm[3] !== undefined ? Number(dm[3]) : null,
            df: dm[4] !== undefined ? Number(dm[4]) : null,
            cm: Number(cm[1]),
            ct: Number(cm[2]),
            cmi: cm[3] !== undefined ? Number(cm[3]) : null,
            cf: cm[4] !== undefined ? Number(cm[4]) : null,
          };
        };
        const tallyNumsChanged = oldD !== dCnt || oldC !== cCnt || oldS !== sCnt;
        const parsedOldAc = hasOldAc ? parseAcNums(existingAcPart) : null;
        const acNumsChanged = Boolean(
          recomputedAcStr &&
            hasOldAc &&
            (!parsedOldAc ||
              parsedOldAc.dm !== acStats.DEF.meets ||
              parsedOldAc.dt !== acStats.DEF.total ||
              (parsedOldAc.dmi !== null && parsedOldAc.dmi !== acStats.DEF.misses) ||
              (parsedOldAc.df !== null && parsedOldAc.df !== acStats.DEF.fails) ||
              parsedOldAc.cm !== acStats.CHAL.meets ||
              parsedOldAc.ct !== acStats.CHAL.total ||
              (parsedOldAc.cmi !== null && parsedOldAc.cmi !== acStats.CHAL.misses) ||
              (parsedOldAc.cf !== null && parsedOldAc.cf !== acStats.CHAL.fails)),
        );
        if (tallyNumsChanged) {
          const acDisplay = acNumsChanged && recomputedAcStr ? recomputedAcStr : existingAcPart || recomputedAcStr;
          const acSuffix = acDisplay ? ` -- ${acDisplay}` : tailWithoutTag ? ` ${tailWithoutTag}` : '';
          const origSummary = `DEFENDER ${oldD} | CHALLENGER ${oldC} | SPLIT ${oldS}`;
          textLines[tIdx] =
            `${tm[1]}DEFENDER ${dCnt} | CHALLENGER ${cCnt} | SPLIT ${sCnt}${acSuffix} -- [superseded original TALLY TOTAL ${origSummary} ${recomputeTag}]${tCr}`;
          tallyChanged = true;
        } else if (acNumsChanged && recomputedAcStr) {
          textLines[tIdx] =
            `${tm[1]}DEFENDER ${dCnt} | CHALLENGER ${cCnt} | SPLIT ${sCnt} -- ${recomputedAcStr} -- [superseded original ANSWER CHECKS ${recomputeTag}]${tCr}`;
          tallyChanged = true;
        }
      }
    }

    // Wave AX (`BUG-R43-2`): derive `FINAL:` from `RESULT:` when `RESULT:` is `UNDERDETERMINED`
    // (syncing `FINAL: UNDERDETERMINED` instead of inheriting `WHICH HOLDS: DEFENDER/CHALLENGER`),
    // while keeping `FINAL: CHALLENGER` on `CHALLENGER WINS` and `FINAL: DEFENDER` on `DEFENDER WINS`.
    const bodyResult5c = extractBodyResultWord(textLines);
    const whichHolds5c = extractWhichHoldsSide(textLines.join('\n'));
    const wantFinal5c: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' | null =
      bodyResult5c === 'UNDERDETERMINED'
        ? 'UNDERDETERMINED'
        : bodyResult5c === 'CHALLENGER WINS' && opts?.whichHoldsChanged !== true
          ? 'CHALLENGER'
          : bodyResult5c === 'DEFENDER WINS' && opts?.whichHoldsChanged !== true
            ? 'DEFENDER'
            : whichHolds5c ||
              (bodyResult5c === 'CHALLENGER WINS'
                ? 'CHALLENGER'
                : bodyResult5c === 'DEFENDER WINS'
                  ? 'DEFENDER'
                  : null);
    if (wantFinal5c) {
      const insertAfterIdx =
        tIdx >= 0
          ? tIdx
          : pEntries5c.length > 0
            ? pEntries5c[pEntries5c.length - 1].lineIdx
            : -1;
      const finalSource5c = bodyResult5c === 'UNDERDETERMINED' ? 'RESULT' : 'WHICH HOLDS';
      if (syncFinalLine(textLines, wantFinal5c, parsedTally5c.has_tally_header, insertAfterIdx, finalSource5c)) {
        tallyChanged = true;
      }
    }

    if (tallyChanged) {
      text = textLines.join('\n');
      tallySynced = true;
      updatedCards++;
    }
  }

  // 5b. Wave M (`BUG-TS11-GATE-STALE-LINES`): after CLAUSE / STANDING recompute, when send-back or
  //     Gate moved links/standings and the body `RESULT:` line's written word (`CHALLENGER WINS` /
  //     `DEFENDER WINS` / `UNDERDETERMINED`) disagrees with recomputed `rd386` (`qwen4max 1397` L14
  //     `RESULT: CHALLENGER WINS` vs `[AUDIT v61] WORD: UNDERDETERMINED`), supersede it idempotently
  //     while preserving the judge's original prose verbatim. Never runs on unmoved raw judgments.
  if (
    doSyncStandingAndResult &&
    (movedLinks.size > 0 ||
      movedConcededSides.size > 0 ||
      clauseSynced ||
      standingSynced ||
      keystoneCardSynced ||
      retractedForced > 0 ||
      Boolean(opts?.whichHoldsChanged))
  ) {
    const resIdx5b = textLines.findIndex(l => /^\s*[*_`]*RESULT\s*:/i.test(l));
    if (resIdx5b >= 0) {
      const defStandLine5b = textLines.find(l => /^\s*[*_`]*DEFENSE\s+STANDING\s*:/i.test(l));
      const chalStandLine5b = textLines.find(l => /^\s*[*_`]*CHALLENGE\s+STANDING\s*:/i.test(l));
      const chalStand5b =
        chalStandLine5b
          ?.replace(/[*_`]+/g, '')
          .match(new RegExp(`CHALLENGE\\s+STANDING\\s*:\\s*(${STAND})\\b`, 'i'))?.[1]
          ?.toUpperCase() || null;
      const effectiveVerdict5b =
        derivedVerdict ||
        (Object.keys(finalPairGrades).length > 0 || keyState === 'WITHDRAWN' || keyState === 'BROKEN'
          ? actualDefBroken > 0 || keyState === 'WITHDRAWN' || keyState === 'BROKEN'
            ? 'BROKEN'
            : actualWithdrawn > 0 || defStand === 'COLLAPSED' || defStand === 'KEYSTONE BROKEN' || defStand === 'KEYSTONE NULL'
              ? 'PARTIAL'
              : 'HELD'
          : null);
      const P5b = rcLines386(text);
      const ret5b = ret386(text, '');
      const resolveBlockedSideC = (
        standLine: string | undefined,
        stand: string | null,
        fallbackC: number | null,
      ): number | null => {
        const lineCm = standLine?.replace(/[*_`]+/g, '').match(/\bc\s*=\s*(\d+)/i);
        if (lineCm) return Number(lineCm[1]);
        if (stand === 'COLLAPSED') return Math.max(2, fallbackC ?? 0);
        if (stand === 'KEYSTONE BROKEN') return Math.max(1, fallbackC ?? 1);
        if (stand === 'PROP-DEPENDENT' || stand === 'KEYSTONE HELD' || stand === 'KEYSTONE NOT CHALLENGED' || stand === 'ONE LINK FAILED') return 1;
        if (stand === 'SELF-SUPPORTED' || stand === 'UNBROKEN' || stand === 'UNPROVEN') return 0;
        return fallbackC;
      };
      // Wave BH (`WALL-15966 B6`): when Gate rejected a side's standing/conceded edit, preserve
      // that side's stored standing & conceded count in Step 5b so RESULT/WHICH HOLDS/FINAL
      // cannot silently flip against the Gate-rejected standing.
      const dst5b = blockedStandingSides.has('DEFENDER')
        ? defStand
        : deriveStandingForErt386(text, 'DEFENDER', defStand, effectiveDefConcededTotal);
      const cst5b = blockedStandingSides.has('CHALLENGER')
        ? chalStand5b
        : deriveStandingForErt386(text, 'CHALLENGER', chalStand5b, effectiveChalConcededTotal);
      const cd5b = blockedStandingSides.has('DEFENDER')
        ? resolveBlockedSideC(defStandLine5b, defStand, effectiveDefConcededTotal)
        : effectiveDefConcededTotal;
      const cc5b = blockedStandingSides.has('CHALLENGER')
        ? resolveBlockedSideC(chalStandLine5b, chalStand5b, effectiveChalConcededTotal)
        : effectiveChalConcededTotal;
      const tally5bCheck = checkKTally(text, { allowMissingForLegacy: false });
      const tally5b = tally5bCheck.ok && tally5bCheck.parsed.present ? tally5bCheck.parsed : null;
      const r5b = rd386({
        verdict: effectiveVerdict5b,
        dst: dst5b,
        cst: cst5b,
        cd: cd5b,
        cc: cc5b,
        col: P5b.col.concat(P5b.ls || []),
        retracted: ret5b,
        key: P5b.key ? P5b.key.raw : null,
        whichHolds: P5b.whichHolds ?? null,
        tally: tally5b
          ? { defender: tally5b.defender, challenger: tally5b.challenger, split: tally5b.split }
          : null,
        exclusivity: P5b.exclusivity ? P5b.exclusivity.raw : null,
        emptyRawText: !String(text || '').trim(),
        chalKeystoneHeld: challengerKeystoneHeld(text),
      });
      const resRawLine = textLines[resIdx5b];
      const resCleanLine = resRawLine.replace(/[*_`]+/g, '').trim();
      const rwM = resCleanLine.match(
        /^RESULT\s*:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/i,
      );
      let writtenWord5b: string | null = null;
      if (rwM) {
        const writtenWord = rwM[1].replace(/\s+/g, ' ').toUpperCase();
        writtenWord5b = writtenWord;
        const prevSupM = resCleanLine.match(
          /\[superseded\s+original\s+(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]/i,
        );
        const origWrittenWord = prevSupM ? prevSupM[1].replace(/\s+/g, ' ').toUpperCase() : writtenWord;
        if (r5b.word && r5b.word !== writtenWord) {
          const leadWs = (resRawLine.match(/^(\s*)/) || ['', ''])[1];
          const tailAfterWord = resCleanLine
            .slice(rwM[0].length)
            .replace(
              /^\s*\[superseded\s+original\s+(?:DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]\s*/i,
              '',
            )
            .replace(/^\s*(?:--|\u2014|\u2013|:)\s*/, '')
            .trim();
          const tailPart = tailAfterWord ? ` -- ${tailAfterWord}` : '';
          textLines[resIdx5b] =
            r5b.word === origWrittenWord
              ? `${leadWs}RESULT: ${r5b.word}${tailPart}`
              : `${leadWs}RESULT: ${r5b.word} [superseded original ${origWrittenWord} ${recomputeTag}]${tailPart}`;
          text = textLines.join('\n');
          resultSynced = true;
          updatedCards++;
        }
      }

      // Wave AS (`WALL-15804`) + Wave AX (`BUG-R43-2`) + Wave BH (`WALL-15966 C1`):
      // - Whenever recomputed RESULT is `DEFENDER WINS` or `CHALLENGER WINS`, idempotently
      //   supersede ALL contradicting non-AUDIT `WHICH HOLDS:` lines (even when multiple exist)
      //   and `FINAL:` while preserving judge prose verbatim.
      // - Whenever recomputed RESULT is `UNDERDETERMINED`, sync `FINAL:` cleanly to `UNDERDETERMINED`.
      const activeResultWord5b = r5b.word || writtenWord5b;
      const wantWhSide5b: 'DEFENDER' | 'CHALLENGER' | null =
        activeResultWord5b === 'CHALLENGER WINS'
          ? 'CHALLENGER'
          : activeResultWord5b === 'DEFENDER WINS'
            ? 'DEFENDER'
            : null;
      const wantFinal5b: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' | null =
        activeResultWord5b === 'CHALLENGER WINS'
          ? 'CHALLENGER'
          : activeResultWord5b === 'DEFENDER WINS'
            ? 'DEFENDER'
            : activeResultWord5b === 'UNDERDETERMINED'
              ? 'UNDERDETERMINED'
              : null;
      if (wantWhSide5b || wantFinal5b) {
        let sideLineChanged = false;
        if (wantWhSide5b) {
          const whLineRe5b =
            /^((?:[^\n]*?(?:\||;)\s*|\s*(?:[-\u2022>]|#+|\d+[.)])?\s*)[*_`]*WHICH\s+HOLDS\s*[*_`]*:\s*[*_`]*["\u201c]?\s*)(DEFENDER|CHALLENGER)\b([^\n]*)$/i;
          for (let whIdx5b = 0; whIdx5b < textLines.length; whIdx5b++) {
            if (/^\s*\[AUDIT\b/i.test(textLines[whIdx5b]) || !whLineRe5b.test(textLines[whIdx5b])) continue;
            const whm = textLines[whIdx5b].match(whLineRe5b)!;
            const curWh = whm[2].toUpperCase();
            if (curWh !== wantWhSide5b) {
              const prevSupWhM = (whm[3] || '').match(
                /\[superseded\s+original\s+(DEFENDER|CHALLENGER)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]/i,
              );
              const origWhSide = prevSupWhM ? prevSupWhM[1].toUpperCase() : curWh;
              const restAfter = (whm[3] || '')
                .replace(
                  /^\s*(?:(?:--|\u2014|\u2013)\s*)?\[superseded\s+original\s+(?:DEFENDER|CHALLENGER)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]\s*/i,
                  '',
                )
                .trim();
              const tailPart = restAfter
                ? /^(?:--|\u2014|\u2013|\|)/.test(restAfter)
                  ? ` ${restAfter}`
                  : ` -- ${restAfter}`
                : '';
              textLines[whIdx5b] =
                wantWhSide5b === origWhSide
                  ? `${whm[1]}${wantWhSide5b}${tailPart}`
                  : `${whm[1]}${wantWhSide5b} -- [superseded original ${origWhSide} ${recomputeTag}]${tailPart}`;
              sideLineChanged = true;
            }
            // Wave BI (`BUG-TS57-3`): when `WHICH HOLDS` flipped side (e.g. Terra 1537 `CHALLENGER -> DEFENDER`)
            // and its preserved trailing `DECIDES [L4]:` / `WHY IT FAILS:` prose still asserts old-side failure
            // (`does not fit`, `fails`, `cannot take`, `substitutes`), mark that trailing rationale superseded
            // idempotently so stale old-side rationale never stands unmarked under the new winner.
            const curWhLine = textLines[whIdx5b];
            const supOrigM = curWhLine.match(
              /\[superseded\s+original\s+(DEFENDER|CHALLENGER)\s+(?:after\s+send-back\s+)?recompute\s*\(pkgRCD\)\]/i,
            );
            if (
              supOrigM &&
              !/\[superseded\s+prior\s+(?:DEFENDER|CHALLENGER)\s+rationale\b/i.test(curWhLine) &&
              /\b(?:DECIDES\s*\[L4\]|WHY\s+IT\s+FAILS)\s*:/i.test(curWhLine) &&
              /\b(?:does\s+not\s+fit|fails?|cannot\s+take|substitutes)\b/i.test(curWhLine)
            ) {
              textLines[whIdx5b] = `${curWhLine.trimEnd()} [superseded prior ${supOrigM[1].toUpperCase()} rationale ${recomputeTag}]`;
              sideLineChanged = true;
            }
          }
        }
        if (wantFinal5b && syncFinalLine(textLines, wantFinal5b, false, -1, 'RESULT')) {
          sideLineChanged = true;
        }
        if (sideLineChanged) {
          text = textLines.join('\n');
          updatedCards++;
        }
      }
    }
  }

  // Wave P (`BUG-TS13-3`): also derive `effectiveOpeningVerdict` when a judgment omits a `CLAUSE:`
  // line (e.g. Run 13 seat 1405) so an already-superseded or post-send-back `VERDICT SUMMARY: PARTIAL`
  // line updates to `HELD` cleanly after `E-GATE` moves `DEFENSE STANDING: COLLAPSED -> SELF-SUPPORTED`.
  const hasSupersededOpeningSummary =
    /^\s*[*_`]*VERDICT\s+SUMMARY\s*:\s*[*_`]*(?:HELD|BROKEN|PARTIAL)\b[^\n]*\(\s*superseded\s+original\b/im.test(
      text,
    );
  const effectiveOpeningVerdict: 'BROKEN' | 'PARTIAL' | 'HELD' | null =
    derivedVerdict ||
    ((movedLinks.size > 0 ||
      movedConcededSides.size > 0 ||
      standingSynced ||
      resultSynced ||
      keystoneCardSynced ||
      retractedForced > 0 ||
      Boolean(opts?.origVerdict) ||
      hasSupersededOpeningSummary) &&
    (Object.keys(finalPairGrades).length > 0 || Boolean(defStand))
      ? actualDefBroken > 0 || keyState === 'WITHDRAWN'
        ? 'BROKEN'
        : actualWithdrawn > 0 || defStand === 'COLLAPSED' || defStand === 'KEYSTONE BROKEN' || defStand === 'KEYSTONE NULL'
          ? 'PARTIAL'
          : 'HELD'
      : null);

  if (effectiveOpeningVerdict) {
    const openRes = syncOpeningVerdictProse(
      text,
      opts?.origVerdict || null,
      effectiveOpeningVerdict,
    );
    if (openRes.changed) {
      text = openRes.text;
      openingSynced = true;
    }
  }

  return {
    text,
    updated_cards: updatedCards,
    retracted_forced: retractedForced,
    clause_synced: clauseSynced,
    opening_synced: openingSynced,
    keystone_card_synced: keystoneCardSynced,
    standing_synced: standingSynced,
    result_synced: resultSynced,
    tally_synced: tallySynced,
  };
}

export interface SendBackApplyAndGateResult {
  outcome: JudgeSeatOutcome;
  not_applied_count: number;
  gate_items: GateItemSpec[];
  late_gate_items: GateItemSpec[];
  gate_cured_count: number;
  gate_uncured_count: number;
  alt_needed: boolean;
  logs: EnforcerLogEntry[];
}

export interface RereadAndGateOptions {
  rounds?: DebateRoundsMap | null;
  kjvMap?: Map<string, string> | Record<string, string> | null;
  extraGateItems?: Array<Omit<GateItemSpec, 'gid'>>;
  /** Wave AC v3 (`WALL-15514` Item 2): exact grounded (`four_layer_ok === true`) Gate items sent to the judge. */
  groundedGateItems?: GateItemSpec[];
  sendbackError?: string | null;
  acxSourceQuotes?: string[];
  assumeEnforce?: boolean;
  isLateGate?: boolean;
  /** Wave AZ (`BUG-R48-3` / `DEF-WAZ-1`): primary `E-RECHK` keys vetoed by Ergo Oversight at `PANEL_GATE_GROUND` so vetoed items downgrade their `K-RECHK` telemetry and never re-queue via `postGateTotalRechk`. */
  vetoedPrimaryGateKeys?: string[];
}

/**
 * Wave BA (`WALL-15903 A3`, `Ruling 150`): returns `true` when an `E-TALLY` Send-Back `CHANGE TO`
 * reply keeps the exact same active `(DEFENDER|CHALLENGER) LINK BROKEN` verdict as `flaggedLine`
 * while only swapping the tally winner label (`DEFENDER`/`CHALLENGER`/`SPLIT`).
 */
export function isLabelOnlyETallyKeepBreak(
  flaggedLine: string | null | undefined,
  toLine: string | null | undefined,
): boolean {
  const clean = (s: string | null | undefined) => String(s || '').replace(/[*_`]+/g, '').trim();
  const f = clean(flaggedLine);
  const t = clean(toLine);
  if (!f || !t) return false;
  const extractActiveBreak = (s: string): 'DEFENDER LINK BROKEN' | 'CHALLENGER LINK BROKEN' | null => {
    const stripped = s.replace(
      /\b(?:not|no\s+longer|withdraw(?:s|n|ing)?|retract(?:s|ed|ing)?|clear(?:s|ed|ing)?)\s+(?:a\s+|the\s+)?(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/gi,
      '',
    );
    const m = stripped.match(/\b(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i);
    return m ? (`${m[1].toUpperCase()} LINK BROKEN` as 'DEFENDER LINK BROKEN' | 'CHALLENGER LINK BROKEN') : null;
  };
  const fBreak = extractActiveBreak(f);
  const tBreak = extractActiveBreak(t);
  if (!fBreak || !tBreak || fBreak !== tBreak) return false;
  const tallyLabelRe =
    /^(?:[-\u2022]\s*)?(?:P\d+\s*\(\s*D\d+\s+vs\.?\s+C\d+\s*\)|D\d+\s+vs\.?\s+C\d+)\s*:\s*(DEFENDER|CHALLENGER|SPLIT)\b/i;
  const fm = f.match(tallyLabelRe);
  const tm = t.match(tallyLabelRe);
  if (!fm || !tm) return false;
  return fm[1].toUpperCase() !== tm[1].toUpperCase();
}

/**
 * Applies a judge's Send-Back reply, runs post-send-back `b7Diff(T0, T1, rounds)` and
 * `E-SCK` standing-vs-count reconciliation (`NEW-TS1-4`), merges any `E-REREAD` `DISAGREE`/
 * `pkgDLU` Gate items (`NEW-TS1-5`), deduplicates `NOT APPLIED` Gate items (`REV50-1d`),
 * evaluates Gate reply with hardened `REV50-1c bnsRefuse` + `REV50-1e GATE KEEP pkgBNS` closure,
 * reconciles stale `K-C` uncured (`REV49-1`), and ALWAYS re-parses final `raw_text` via
 * `runParseJudgment()` so scalar `framework_verdict`, `defense_standing`, `challenge_standing`,
 * `conceded_links`, `challenger_conceded_links`, `engine_result_word`, and `conceded_split`
 * never stay stale.
 */
export function runRereadAndGate(
  outcome: JudgeSeatOutcome,
  sbItems: SendBackItemSpec[],
  sbReplyText: string | null,
  gateReplyText: string | null,
  bnsFacts: BnsFactSpec[],
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  opts?: RereadAndGateOptions,
): SendBackApplyAndGateResult {
  const logs: EnforcerLogEntry[] = [];
  const nowIso = new Date().toISOString();
  const rounds = opts?.rounds || {};
  const seatHadSendBack = Array.isArray(sbItems) && sbItems.length > 0;
  const T0 = krulText(outcome.raw_text).T;
  const roundsTextJoined = Object.values(rounds || {}).filter(Boolean).join('\n\n');
  // Wave AE v4 (`WALL-15551` F3): ALWAYS define `sbFourLayerCheck` and FAIL CLOSED when `kjvMap`
  // or `roundsTextJoined` is absent.
  const sbFourLayerCheck = (candText: string, rule: string, flaggedLine?: string) => {
    if (!opts?.kjvMap || !roundsTextJoined) {
      return {
        ok: false,
        reason: 'ENFORCER HELD (E-4L): kjvMap or roundsText absent (fail-closed)',
      };
    }
    const chk = checkEnforcerFourLayerSubstance(candText, rule, roundsTextJoined, opts.kjvMap, {
      verdict: 'DISAGREE',
      flaggedLine,
    });
    return { ok: chk.ok, reason: chk.reason };
  };
  let text = outcome.raw_text;
  const notAppliedCandidates: NotAppliedCandidate[] = [];
  const allMovedLinksAcrossSbAndGate = new Set<string>();
  const allMovedConcededSidesAcrossSbAndGate = new Set<'DEFENDER' | 'CHALLENGER'>();
  const eLayGateQueue: Array<{
    sid?: string;
    key?: string;
    line: string;
    why?: string;
    lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean };
  }> = [];
  let appliedAnySb = false;
  let dssUpdatedStructure = false;
  let sbTransportFailDelta = 0;
  let sbSilentUncured = 0;
  const silentGateKeys = new Set<string>();
  const silentItemsMeta: Array<{ sid: string; key: string; rule: string }> = [];
  const silentCuredKeys = new Set<string>();
  const silentDroppedKeys = new Set<string>();

  // Fail-closed REV49-2 send-back transport error guard
  if (opts?.sendbackError && sbItems.length > 0) {
    const tf = evaluateSendBackTransportFailure(opts.sendbackError, sbItems);
    if (tf.fail_closed && tf.audit_stamp) {
      sbTransportFailDelta = tf.drv_uncured_delta;
      const parsedStamp = parseSendBackTransportFailureStamp(tf.audit_stamp);
      text = `${text}\n${tf.audit_stamp}`;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'E-SEND-FAIL',
        item: 'TRANSPORT',
        flagged_line: null,
        cure_status: 'UNCURED',
        cure_reason: `Send-back transport failure (${parsedStamp.items_count} enforced items): ${parsedStamp.err || opts.sendbackError}`,
        at: nowIso,
      });
    }
  }

  if (sbItems.length > 0 && !opts?.sendbackError) {
    const parsedSb = sbReplyText ? parseSendBackReply(sbReplyText, sbItems) : {};
    const changes: SendBackItemSpec[] = [];
    for (const it of sbItems) {
      const ans = parsedSb[it.sid] || parsedSb[String(it.sid || '').toUpperCase()];
      const itLay = (it as unknown as { lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean } | null }).lay;
      const recLabel = sendBackRecordLabel({
        rule: it.rule,
        acx: it.rule === 'E-ASSUME',
        acxLive: opts?.assumeEnforce === true,
        b7: it.rule === 'E-B7',
        r398: it.rule === 'E-R398',
      });

      // P0-S3-2 (live LIB[2784] SILENCE rule) + Wave B (`WALL-14653` W1 `(a)-(c)`):
      // HARD unanswered Send-Back items are marked SILENT, routed to Gate, and counted in drv_uncured;
      // SOFT/exempt items are sent back once, recorded as RECORD-ONLY, and silence NEVER evicts!
      if (!ans) {
        const exempt = isSendBackSilenceExempt(
          it as unknown as SendBackSilenceCheckItem,
          opts?.assumeEnforce === true,
        );
        const isSoftSb =
          exempt ||
          classifySendBackEvictionTier(
            it as unknown as SendBackSilenceCheckItem & { soft?: boolean; eviction_tier?: 'HARD' | 'SOFT' },
            opts?.assumeEnforce === true,
          ) === 'SOFT';
        const sidEsc = String(it.sid || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const named = Boolean(
          sbReplyText && sidEsc && new RegExp(`\\b${sidEsc}(?!\\w)`, 'i').test(sbReplyText),
        );
        logs.push({
          run_token: runToken,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: String(it.rule || 'E-ANS'),
          item: it.sid,
          flagged_line: it.line || null,
          cure_status: isSoftSb ? 'RECORD-ONLY' : 'UNCURED',
          cure_reason: isSoftSb
            ? `SEND-BACK NO ANSWER (${exempt ? 'exempt/record-only' : 'Wave B SOFT 1-time question'} ${String(it.rule || '')}; recorded, silence never evicts)`
            : named
              ? `SEND-BACK WRITTEN, NOT READ: reply names ${it.sid} without parseable SENDBACK/RESPONSE line; counted in drv_uncured (LIB[2784])`
              : `SEND-BACK SILENT: no written answer to ${it.sid} (${String(it.rule || 'E-ANS')}); counted in drv_uncured (silence rule, LIB[2784])`,
          at: nowIso,
        });
        if (!isSoftSb) {
          sbSilentUncured++;
          const silentSidUp = String(it.sid || '').trim().toUpperCase();
          const silentRuleStr = String(it.rule || 'E-ANS').trim();
          if (it.rule === 'E-LAY') {
            const gKey = `E-LAY|${it.sid}`;
            silentGateKeys.add(gKey);
            silentItemsMeta.push({ sid: silentSidUp, key: gKey, rule: silentRuleStr });
            const origSilentDetail = String(it.why || '').trim();
            eLayGateQueue.push({
              sid: it.sid,
              key: gKey,
              line: it.line || '',
              lay: itLay || undefined,
              why: `SILENT: no written answer to E-LAY send-back ${it.sid} (${itLay?.kind || 'LAYERS'}); counted in drv_uncured (LIB[2784]). Write CHANGE TO with [L1], [L2], [L3], and [L4].${origSilentDetail ? ` Original defect: ${origSilentDetail}` : ''}`,
            });
          } else {
            const gKey = `SILENT|${it.sid}`;
            silentGateKeys.add(gKey);
            silentItemsMeta.push({ sid: silentSidUp, key: gKey, rule: silentRuleStr });
            notAppliedCandidates.push({
              kind: 'SILENT',
              sid: it.sid,
              why: `SILENT: no written answer to send-back ${it.sid} (${silentRuleStr}); counted in drv_uncured (LIB[2784])${recLabel}`,
              lines: it.line ? [it.line] : [],
            });
          }
        }
        continue;
      }

      if (ans && ans.ans === 'KEEP' && it.rule === 'E-ASSUME' && opts?.acxSourceQuotes?.length) {
        const factM = String(it.why || '').match(/fact\s+"([^"]+)"/i);
        const keepCheck = verifyAcxKeepQuote(ans.why || ans.line, opts.acxSourceQuotes, factM ? factM[1] : String(it.why || ''));
        if (!keepCheck.matched) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `E-ASSUME KEEP quote not verified (${keepCheck.reason})${recLabel}`,
            lines: it.line ? [it.line] : [],
            bns: true,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-ASSUME',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: `SEND-BACK KEEP rejected${recLabel}${keepCheck.reason}`,
            at: nowIso,
          });
          continue;
        }
      }
      // Exact Rev 49 UND.cure: KEEP on E-HOLD-UND/E-HOLD-UNA/E-UNG does not cure
      const itUnd = (it as unknown as { und?: { kind?: string } | null }).und;
      if (ans && ans.ans === 'KEEP' && itUnd?.kind) {
        const keepUnd = evaluateHoldUnaUnd({ rule: it.rule, und: itUnd }, '', { ans: 'KEEP', why: ans.why });
        if (!keepUnd.cured) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `${keepUnd.why}${recLabel}`,
            lines: it.line ? [it.line] : [],
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: keepUnd.kind,
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: keepUnd.why,
            at: nowIso,
          });
          continue;
        }
      }

      // Exact Rev 49 LIB[2796] + LIB[3951]: E-LAY Send-Back evaluation (KEEP uncured -> Gate E-LAY; CHANGE TO verified via full LIB[3497] LAY.cure)
      if (it.rule === 'E-LAY' && !(itLay && itLay.trial)) {
        if (ans && ans.ans === 'KEEP') {
          // Wave AV (`BUG-R42-2`): preserve original E-LAY detector reason (e.g., missing `"D6 vs C<m>"`
          // collision label) when routing KEEP -> Gate so the judge is never blindfolded at Gate.
          const origKeepDetail = String(it.why || '').trim();
          const labelHint = /collision\s+label|names\s+no\s+collision\s+line|D\d+\s+vs\.?\s+C/i.test(origKeepDetail)
            ? ' Name the collision label (D<n> vs C<m>) and'
            : '';
          eLayGateQueue.push({
            sid: it.sid,
            key: `E-LAY|${it.sid}`,
            line: it.line || '',
            lay: itLay || undefined,
            why: `KEEP does not cure E-LAY (${itLay?.kind || 'LAYERS'}):${labelHint} CHANGE TO with [L1], [L2], [L3], and [L4].${origKeepDetail ? ` Original defect: ${origKeepDetail}` : ''}`,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-LAY',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: 'SEND-BACK KEEP rejected on E-LAY (routed to Gate E-LAY)',
            at: nowIso,
          });
          continue;
        }
        if (ans && ans.ans === 'CHANGE' && ans.to) {
          const layGateRes = eLayGateCure2024(
            {
              gid: it.sid,
              key: `E-LAY|${it.sid}`,
              lines: it.line ? [it.line] : [],
              lay: itLay || undefined,
            },
            { ans: 'CHANGE', to: ans.to, why: ans.why, line: ans.line },
            { rounds, kjvMap: opts?.kjvMap || null },
          );
          if (!layGateRes.cured) {
            const whyLay = layGateRes.why || 'E-LAY CHANGE TO still lacks required layers';
            eLayGateQueue.push({
              sid: it.sid,
              key: `E-LAY|${it.sid}`,
              line: it.line || '',
              lay: itLay || undefined,
              why: `E-LAY (LIB[2796]): ${whyLay}`,
            });
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: 'E-LAY',
              item: it.sid,
              flagged_line: it.line || null,
              cure_status: 'UNCURED',
              cure_reason: whyLay,
              at: nowIso,
            });
            continue;
          }
        }
      }

      // Wave AF (`WALL-15568` B3 / Run 26 B2) + Wave AG (`#3237` `opus 84418` / `WALL-15572` `W4 N1`):
      // symmetric four-layer check on the judge's own kept line (`E-PREM` included via `layAllRulCards`!).
      // Evaluate `ans.why` FIRST when `ans.why` carries `[L1]`..`[L4]`, falling back to `[it.line, ...cards, ans.why]`.
      // Pure verbatim `CONCEDED (stated)` record-citation lines are exempt.
      if (
        ans &&
        ans.ans === 'KEEP' &&
        it.rule !== 'E-TALLY' &&
        it.rule !== 'E-ASSUME' &&
        it.rule !== 'E-LAY' &&
        it.line &&
        isSubstantiveJudgeRewriteLine(it.line) &&
        !isPureStatedConcessionLine(it.line, ans.why) &&
        opts?.kjvMap &&
        roundsTextJoined
      ) {
        const whyParsed = parseFourLayerWhy(ans.why || '');
        const whyHasFullLayers = Boolean(whyParsed.l1 && whyParsed.l3.length > 0 && whyParsed.l4);
        let keepFl: EnforcerFourLayerCheck;
        if (whyHasFullLayers) {
          keepFl = sbFourLayerCheck(ans.why || '', String(it.rule || 'E-KEY'), it.line);
        } else {
          // Wave AL (`W-AL-4` / `B7`): when the judge's original kept line alone already carries
          // full valid four-layer footing, accept it directly without concatenating extra `cards`/
          // `ans.why` verses that could push a lawful <= 6-verse line over the 6-verse cap.
          const lineParsed = parseFourLayerWhy(it.line || '');
          const lineHasFullLayers = Boolean(lineParsed.l1 && lineParsed.l3.length > 0 && lineParsed.l4);
          const lineOnlyFl = lineHasFullLayers
            ? sbFourLayerCheck(it.line, String(it.rule || 'E-KEY'), it.line)
            : null;
          if (lineOnlyFl && lineOnlyFl.ok) {
            keepFl = lineOnlyFl;
          } else {
            const isPremKeep =
              it.rule === 'E-PREM' ||
              /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(
                it.line.replace(/[*_`]+/g, '').trim(),
              );
            const cards = isPremKeep
              ? layAllRulCards(
                  outcome.raw_text || '',
                  /\bCHALLENGER\b/i.test(it.line) ? 'CHALLENGER' : 'DEFENDER',
                )
              : [];
            const keepPayload = [it.line, ...cards, ans.why].filter(Boolean).join(' | ');
            keepFl = sbFourLayerCheck(keepPayload, String(it.rule || 'E-KEY'), it.line);
          }
        }
        if (!keepFl.ok) {
          const isDssRule =
            String(it.rule || '').toUpperCase() === 'E-DSS' ||
            String(it.rule || '').toUpperCase() === 'K-DSS';
          const keepFlWhy = formatPipelineFourLayerReject(
            'Send-Back KEEP rejected: kept judge line',
            keepFl.reason,
          );
          if (isDssRule) {
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: String(it.rule || 'E-DSS'),
              item: it.sid,
              flagged_line: it.line,
              cure_status: 'RECORD-ONLY',
              cure_reason: `Wave B SOFT 1-time question (Ruling 138 E-DSS KEEP recorded without Gate/eviction): ${keepFlWhy}`,
              at: nowIso,
            });
            continue;
          }
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `${keepFlWhy}${recLabel}`,
            lines: [it.line],
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: String(it.rule || 'E-APPLY'),
            item: it.sid,
            flagged_line: it.line,
            cure_status: 'UNCURED',
            cure_reason: keepFlWhy,
            at: nowIso,
          });
          continue;
        }
      }

      // Wave BB (`BUG-R50-1`): log Rev 49 ECW.keep3 `CURED` strictly AFTER symmetric `keepFl`
      // four-layer check passes so a rejected `[L4] > 130c` KEEP never emits contradictory
      // `CURED` + `UNCURED` rows (`TS50` Terra `95500/95501`, Sol `95512/95513`).
      if (ans && ans.ans === 'KEEP' && (it.rule === 'E-COL' || it.rule === 'E-HOLD')) {
        const roundsAll = Object.values(rounds || {}).filter(Boolean).join('\n');
        const k3 = ecwKeep3(ans.why || ans.line, roundsAll, extractAtIssueLines(text));
        if (k3) {
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: it.rule,
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'CURED',
            cure_reason: `KEEP that ${k3}`,
            at: nowIso,
          });
        }
      }

      if (ans && ans.ans === 'CHANGE' && ans.to) {
        const isDssRule =
          String(it.rule || '').toUpperCase() === 'E-DSS' ||
          String(it.rule || '').toUpperCase() === 'K-DSS';
        if (isDssRule) {
          const dssTargetSpecs = resolveDssMultiTargetChanges(
            text,
            it.sid,
            ans.to,
            sbReplyText || '',
          );
          const validDssChanges: SendBackItemSpec[] = [];
          let lastDssRejectWhy = '';
          for (let ci = 0; ci < dssTargetSpecs.length; ci++) {
            const spec = dssTargetSpecs[ci];
            const bnsWhy = bnsRefuse(spec.to, bnsFacts);
            if (bnsWhy) {
              lastDssRejectWhy = bnsWhy;
              continue;
            }
            if (isSubstantiveJudgeRewriteLine(spec.to) && !isPureStatedConcessionLine(spec.to, ans.why)) {
              const fl = sbFourLayerCheck(
                [spec.to, ans.why].filter(Boolean).join(' | '),
                String(it.rule || 'E-DSS'),
                spec.targetLine,
              );
              if (!fl.ok) {
                lastDssRejectWhy = formatPipelineFourLayerReject('Send-Back CHANGE TO', fl.reason);
                continue;
              }
            }
            validDssChanges.push({
              ...it,
              sid: ci === 0 ? it.sid : `${it.sid}_${ci + 1}`,
              line: spec.targetLine,
              ans: 'CHANGE',
              to: spec.to,
            });
          }
          if (validDssChanges.length > 0) {
            for (const vc of validDssChanges) changes.push(vc);
            dssUpdatedStructure = true;
          } else {
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: String(it.rule || 'E-DSS'),
              item: it.sid,
              flagged_line: it.line || null,
              cure_status: 'RECORD-ONLY',
              cure_reason:
                lastDssRejectWhy ||
                'Wave B SOFT 1-time question (Ruling 138 E-DSS CHANGE TO had no resolvable target line; recorded without Gate/eviction)',
              at: nowIso,
            });
          }
          continue;
        }
        // Exact Rev 49 vp1Oor2024 (`LIB[2688]`) validation on E-OOR CHANGE TO
        if (it.rule === 'E-OOR') {
          const oorCheck = vp1Oor2024(ans.to, rounds);
          if (oorCheck && oorCheck.status === 'UNCURED') {
            notAppliedCandidates.push({
              kind: 'NOT APPLIED',
              sid: it.sid,
              why: `E-OOR CHANGE TO rejected (vp1Oor2024): ${oorCheck.why}`,
              lines: it.line ? [it.line] : [],
              to: ans.to,
              origRule: 'E-OOR',
            });
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: 'E-OOR',
              item: it.sid,
              flagged_line: it.line || null,
              cure_status: 'UNCURED',
              cure_reason: oorCheck.why,
              at: nowIso,
            });
            continue;
          }
        }
        const holdCheck = evaluateHoldUnaUnd(
          it as unknown as { rule?: string; item?: string; und?: { kind?: string } | null },
          ans.to,
          {
            ans: 'CHANGE',
            why: ans.why,
            ...(sbFourLayerCheck
              ? { fourLayerCheck: (txt: string) => sbFourLayerCheck(txt, String(it.rule || 'E-HOLD'), it.line) }
              : {}),
          },
        );
        if (!holdCheck.cured) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `${holdCheck.why}${recLabel}`,
            lines: it.line ? [it.line] : [],
            to: ans.to,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: holdCheck.kind,
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: holdCheck.why,
            at: nowIso,
          });
          continue;
        }
        const bnsWhy = bnsRefuse(ans.to, bnsFacts);
        if (bnsWhy) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: bnsWhy,
            lines: it.line ? [it.line] : [],
            to: ans.to,
            bns: true,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-APPLY',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'NOT APPLIED',
            cure_reason: bnsWhy,
            at: nowIso,
          });
          continue;
        }
        // Wave AE v3/v4 (`WALL-15548` Item 5; `WALL-15551` F3): EVERY substantive Send-Back
        // `CHANGE TO` rewrite in EITHER direction (zero `E-TALLY`/`E-LAY` exemption, fail-closed
        // when `kjvMap` or `rounds` absent) MUST carry substantive four-layer proof before mutating `T1`,
        // except pure verbatim `CONCEDED (stated)` record-citation lines (`#3239` Item 4).
        if (isSubstantiveJudgeRewriteLine(ans.to) && !isPureStatedConcessionLine(ans.to, ans.why)) {
          const fl = sbFourLayerCheck(
            [ans.to, ans.why].filter(Boolean).join(' | '),
            String(it.rule || 'E-COL'),
            it.line,
          );
          if (!fl.ok) {
            const flWhy = formatPipelineFourLayerReject('Send-Back CHANGE TO', fl.reason);
            notAppliedCandidates.push({
              kind: 'NOT APPLIED',
              sid: it.sid,
              why: flWhy,
              lines: it.line ? [it.line] : [],
              to: ans.to,
            });
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: String(it.rule || 'E-APPLY'),
              item: it.sid,
              flagged_line: it.line || null,
              cure_status: 'UNCURED',
              cure_reason: flWhy,
              at: nowIso,
            });
            continue;
          }
        }
        // Wave BA (`WALL-15903 A3`, `Ruling 150`): reject label-only `E-TALLY` swaps that keep
        // the flagged `(DEFENDER|CHALLENGER) LINK BROKEN` standing while only changing the tally
        // winner label (`CHALLENGER -> DEFENDER`). Preserves `WALL-15099 V1` non-evicting safety.
        if (
          String(it.rule || '').toUpperCase() === 'E-TALLY' &&
          it.four_layer_ok === true &&
          isLabelOnlyETallyKeepBreak(it.line, ans.to)
        ) {
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-TALLY',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason:
              'WALL-15903 A3: E-TALLY reply kept the flagged LINK BROKEN intact and changed only the tally label',
            at: nowIso,
          });
          continue;
        }
        changes.push({ ...it, ans: 'CHANGE', to: ans.to });
        // WALL-15099 V1: E-TALLY send-backs can NEVER emit FORCED additions onto prior rulings
        if (String(it.rule || '').toUpperCase() !== 'E-TALLY') {
          const forcedSegs = gateForcedSegs2024([ans.fz, ans.why]);
          for (const fseg of forcedSegs) {
            changes.push({
              sid: `${it.sid}_F`,
              line: it.line,
              rule: it.rule,
              ans: 'CHANGE',
              to: fseg,
              forced_add: true,
            });
          }
        }
      }
    }
    const isTallyOnlySb =
      sbItems.length > 0 && sbItems.every(it => String(it.rule || '').toUpperCase() === 'E-TALLY');
    const applied = sbApply(text, changes);
    text = applied.T1;
    appliedAnySb = applied.applied.length > 0;
    for (const iss of applied.issues) {
      const origCh = changes.find(c => c.sid === iss.sid);
      const origRuleUp = String(origCh?.rule || '').toUpperCase();
      const isSoftNonEvictingNotApplied =
        origRuleUp === 'E-TALLY' || origRuleUp === 'E-DSS' || origRuleUp === 'K-DSS';
      if (iss.kind === 'NOT APPLIED' && !isSoftNonEvictingNotApplied) {
        const bnsReason = iss.to ? bnsRefuse(iss.to, bnsFacts) : null;
        notAppliedCandidates.push({
          kind: iss.kind,
          sid: iss.sid,
          why: bnsReason || iss.why,
          lines: iss.lines,
          to: iss.to,
          bns: Boolean(bnsReason),
        });
      }
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: origRuleUp === 'E-DSS' || origRuleUp === 'K-DSS' ? origRuleUp : 'E-APPLY',
        item: iss.sid,
        flagged_line: iss.lines?.[0] || null,
        cure_status: origRuleUp === 'E-DSS' || origRuleUp === 'K-DSS' ? 'RECORD-ONLY' : iss.kind,
        cure_reason: iss.why,
        at: nowIso,
      });
    }

    // Apply REV50-5d APPLIED pair sync + NEW-TS2-6 post-send-back pkgRCD / header sync
    // (WALL-15099 V1: skipped on E-TALLY-only send-backs so tally edits NEVER alter prior rulings)
    const pairGradeRe =
      /^(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i;
    const movedPairs: Array<{ pair: string; old_grade: string; new_grade: string; sid: string }> = [];
    for (const ch of changes) {
      if (!applied.applied.includes(ch.sid)) continue;
      if (String(ch.rule || '').toUpperCase() === 'E-TALLY') continue;
      const oldM = String(ch.line || '').trim().match(pairGradeRe);
      const newM = String(ch.to || '').trim().match(pairGradeRe);
      if (oldM && newM && oldM[2].toUpperCase() !== newM[2].toUpperCase()) {
        movedPairs.push({
          pair: oldM[1].toUpperCase().replace(/\s+/g, ' '),
          old_grade: oldM[2].replace(/\s+/g, ' '),
          new_grade: newM[2].replace(/\s+/g, ' ').toUpperCase(),
          sid: ch.sid,
        });
      }
    }
    if (appliedAnySb && !isTallyOnlySb) {
      // Wave N (`BUG-TS12-1`): if the judge's send-back reply carried an explicit valid
      // `CORRECTED ROUND TALLY` / `TALLY TOTAL` / `FINAL` block (like `sol 77890`), apply ONLY
      // those pure-tally updates when deterministic `checkKTally` passes before Step `5c`.
      const sbUnwrapped = krulText(sbReplyText).T;
      if (/(?:CORRECTED\s+(?:ROUND|LINK)\s+TALLY|TALLY\s+TOTAL\s*:|FINAL\s*:)/i.test(sbUnwrapped)) {
        const mergedTallyCand = mergeRevisedTallyForCureCheck(text, sbUnwrapped);
        if (
          mergedTallyCand !== text &&
          checkKTally(mergedTallyCand, { allowMissingForLegacy: false }).ok
        ) {
          text = mergedTallyCand;
        }
      }
      // Wave R (`BUG-TS15-4`): pass unwrapped `T0` instead of raw JSON-wrapped `outcome.raw_text`.
      const sbMovedLinks = collectMovedLinksBetweenTexts(T0, text);
      const sbMovedConcededSides = collectMovedConcededSidesBetweenTexts(T0, text);
      const sbChangedAnswerChecks = collectChangedAnswerChecksBetweenTexts(T0, text);
      const sbWhichHoldsChanged =
        extractWhichHoldsSide(T0) !== extractWhichHoldsSide(text);
      for (const id of sbMovedLinks) allMovedLinksAcrossSbAndGate.add(id);
      for (const side of sbMovedConcededSides) allMovedConcededSidesAcrossSbAndGate.add(side);
      // Pre-Gate sync keeps standalone STANDING and RESULT untouched (`syncStandingAndResult: false`)
      // so SOFT `E-SCK` still gives the judge its 1-time chance to rewrite them in its own words;
      // post-Gate sync runs with `syncStandingAndResult: true` so no stale line ever persists.
      const sbSynced = syncPostSendBackJudgmentLines(text, {
        movedPairs,
        movedLinks: sbMovedLinks,
        movedConcededSides: sbMovedConcededSides,
        origVerdict: outcome.framework_verdict,
        syncStandingAndResult: false,
        hadSendBack: seatHadSendBack,
        whichHoldsChanged: sbWhichHoldsChanged,
        changedAnswerChecks: sbChangedAnswerChecks,
        rounds,
      });
      text = sbSynced.text;
    }
  }

  // REV50-1d: deduplicate same-line NOT APPLIED gate items + emit E-LAY Gate items (`LIB[3950]` `gbEmit2024`)
  // Wave AC v3 (`WALL-15514` Item 2): deterministic Gate items start with `four_layer_ok: false` until
  // grounded via `groundSendBackCandidatesWithEnforcer` (zero bookkeeping exemption for E-SCK/K-G7/K-CNT!).
  const deduped = dedupNotAppliedGateItems(notAppliedCandidates);
  let gateItems: GateItemSpec[] = deduped.map((d, idx) => ({
    gid: `G${idx + 1}`,
    kind: d.kind,
    src: d.src,
    key: d.key,
    lines: d.lines,
    live: true,
    bns: d.bns,
    ...(d.origRule ? { origRule: d.origRule } : {}),
    why: d.why,
    four_layer_ok: false,
  }));
  if (eLayGateQueue.length > 0) {
    for (const lg of gbEmit2024(eLayGateQueue, gateItems.length + 1)) {
      if (!gateItems.some(g => g.key === lg.key)) gateItems.push({ ...lg, four_layer_ok: false });
    }
  }

  // NEW-TS1-4a + Wave 3 K-RECHK (`LIB[613, 1562, 2451]`): post-send-back E-B7 + real E-RECHK Gate enforcement
  const rechkAuditMarks: string[] = [];
  if (appliedAnySb) {
    const postB7 = b7Diff(T0, text, rounds);
    for (const b7Item of postB7) {
      if (!gateItems.some(g => g.key === b7Item.key)) {
        gateItems.push({
          gid: `G${gateItems.length + 1}`,
          kind: b7Item.kind,
          src: b7Item.src,
          key: b7Item.key,
          lines: b7Item.lines,
          live: b7Item.live,
          soft: true,
          eviction_tier: 'SOFT',
          b7: b7Item.b7,
          why: b7Item.why,
          four_layer_ok: false,
        });
      }
    }

    // Real K-RECHK enforcement on newly introduced Send-Back violations (routed to Gate + enforcer_log).
    // Wave A (`BUG-B`): filter through `enfLive({ rule: rh.rule })` so TRIAL rules log RECORD-ONLY
    // and never promote to removing LIVE Gate items.
    const sbRechkHits = runRechk2024(T0, text, { rounds });
    const sbRechkPairs = rechk2024Pairs([[T0, text, 'SENDBACK']], rounds);
    const rechkTag = formatRechkAuditTag(outcome.seat, sbRechkPairs);
    if (rechkTag) rechkAuditMarks.push(rechkTag);
    // Wave AQ (`BUG-R37-1` + `DEF-WAQ-1`): distinguish standing-vs-count `K-G7` (SOFT per Wave B
    // `WALL-14653` W1 `(b)`) from HARD `K-G7 (<SIDE> OOR COUNTED)` (Wave AN `BUG-R34-8` / Ruling 412).
    const isStandingVsCountKG7Rechk = (line: string, why: string, key = ''): boolean => {
      const combined = `${key}\n${line}\n${why}`;
      if (/OUT-OF-ROUND|OOR\s+COUNTED/i.test(combined)) return false;
      return /\b(?:DEFENSE|CHALLENGE|DEFENDER|CHALLENGER)\s+STANDING\b/i.test(combined);
    };
    for (const rh of sbRechkHits) {
      if (rh.status !== 'NEW') continue;
      const isLiveRechk = enfLive({ rule: rh.rule });
      const isSoftRechk =
        isSoftCureQuestion({ rule: rh.rule }) ||
        (String(rh.rule || '').toUpperCase() === 'K-G7' && isStandingVsCountKG7Rechk(rh.line, rh.why, rh.id));
      const rKey = `E-RECHK|${rh.rule}|${rh.id}`;
      const isVetoedRechk = Array.isArray(opts?.vetoedPrimaryGateKeys) && opts.vetoedPrimaryGateKeys.includes(rKey);
      // Wave B (`BUG-TS4-9`): K-RECHK itself is a non-evicting detector/router (Gate logs CURED/UNCURED
      // and decides eviction for live items), so K-RECHK always records `RECORD-ONLY`.
      // Wave N (`BUG-TS12-1` `B2`): `K-TALLY` inside `K-RECHK` stays SOFT / non-evicting.
      // Wave AZ (`BUG-R48-3` / `DEF-WAZ-1`): when an `E-RECHK` Gate candidate was vetoed/dropped
      // at `PANEL_GATE_GROUND`, record the downgraded `GATE CANDIDATE HELD/VETOED` reason directly.
      const baseRechkReason = isLiveRechk
        ? isSoftRechk
          ? `K-RECHK (${rh.rule}, SOFT non-evicting) newly introduced on send-back rewrite (routed to Gate): ${rh.why}`
          : `K-RECHK (${rh.rule}) newly introduced on send-back rewrite (routed to Gate): ${rh.why}`
        : `K-RECHK (${rh.rule}, TRIAL) newly introduced on send-back rewrite (record-only, not routed to Gate): ${rh.why}`;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'K-RECHK',
        item: rh.id,
        flagged_line: rh.line,
        cure_status: 'RECORD-ONLY',
        cure_reason: isVetoedRechk
          ? `GATE CANDIDATE HELD/VETOED (E-ERGO-OVERSIGHT): ${baseRechkReason.replace(/\s*\(routed to Gate\)/gi, '')}`
          : baseRechkReason,
        at: nowIso,
      });
      if (!isLiveRechk) continue;
      if (!gateItems.some(g => g.key === rKey)) {
        if (rh.rule === 'K-LYR') {
          const layGate = gbEmit2024([{ sid: rh.id, key: rKey, line: rh.line, why: `E-LAY (${rh.rule}): ${rh.why}` }], gateItems.length + 1);
          for (const lg of layGate) gateItems.push({ ...lg, four_layer_ok: false });
        } else {
          const rechkLines = [rh.line, ...(Array.isArray(rh.extra_lines) ? rh.extra_lines : [])].filter(Boolean);
          gateItems.push({
            gid: `G${gateItems.length + 1}`,
            kind: 'RECHK',
            src: 'E-RECHK',
            key: rKey,
            lines: rechkLines.length > 0 ? rechkLines : [rh.line],
            live: true,
            soft: isSoftRechk,
            eviction_tier: isSoftRechk ? 'SOFT' : 'HARD',
            why: `K-RECHK (${rh.rule}) newly introduced by send-back change: ${rh.why}. CHANGE TO a compliant line or RETRACTED.`,
            four_layer_ok: false,
          });
        }
      }
    }
  }

  // Wave AX (`BUG-R43-4` Part b, Commitment 5 consistency check, Ruling 127 judge re-offer,
  // Ruling 73 non-evicting SOFT): mechanically offer back to the judge any counted UNEXHIBITED
  // premise where 100% of its listed PRESSED WITH witnesses read MEETS (0 MISSES/FAILS).
  // Strictly non-evicting (`SOFT`), deduplicated by key, and skipped on Late Gate.
  if (!opts?.isLateGate) {
    const zeroUnmetB7 = b7ScanZeroUnmetPresses(text, rounds);
    for (const b7Item of zeroUnmetB7) {
      if (!gateItems.some(g => g.key === b7Item.key)) {
        gateItems.push({
          gid: `G${gateItems.length + 1}`,
          kind: b7Item.kind,
          src: b7Item.src,
          key: b7Item.key,
          lines: b7Item.lines,
          live: b7Item.live,
          soft: true,
          eviction_tier: 'SOFT',
          b7: b7Item.b7,
          why: b7Item.why,
          four_layer_ok: false,
        });
      }
    }
  }

  // NEW-TS1-5: merge actionable E-REREAD DISAGREE / pkgDLU / explicit extraGateItems into Gate BEFORE SCK624
  for (const extra of opts?.extraGateItems || []) {
    if (!gateItems.some(g => g.key === extra.key)) {
      gateItems.push({
        ...extra,
        gid: `G${gateItems.length + 1}`,
        four_layer_ok: extra.four_layer_ok === true,
      });
    }
  }

  // NEW-TS1-4b + Wave 2C SCK624 (`LIB[3858]`, ASK 624.5) + Wave B (`WALL-14653` W1 `(b)`):
  // Split E-SCK into HARD (`E-GCA(a)` GCA_PAIR, `E-RTL RETRACTION`, `E-WHL`, `E-KSC`) vs
  // SOFT (standing-vs-count `E-GCA(b)` and `E-RTL` non-retraction ruling mismatch: asked once, recorded, never evicts).
  // Wave Y v2 (`BUG-TS21-5(c)` / `DEF-WY1-2`): deduplicate identical standing-vs-count mismatch items when
  // K-RECHK (`K-G7`) already emitted an `E-RECHK|K-G7|*` Gate item for the same side (`DEFENDER` or `CHALLENGER`),
  // deriving side strictly from structured key or line-start headers (never free-text prose inside `lines`),
  // upgrading that single item with both lines and symmetric two-way cure options.
  const getRechkKG7Side = (g: GateItemSpec): 'DEFENDER' | 'CHALLENGER' => {
    const k = String(g.key || '');
    if (/\|CHALLENGER\b/i.test(k)) return 'CHALLENGER';
    if (/\|DEFENDER\b/i.test(k)) return 'DEFENDER';
    const glines = Array.isArray(g.lines) ? g.lines : [];
    if (glines.length > 0) {
      if (glines.some(l => /^\s*[*_`]*\s*(?:CHALLENGE(?:R)?\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS)\s*:/i.test(l))) {
        return 'CHALLENGER';
      }
      if (glines.some(l => /^\s*[*_`]*\s*(?:DEFENSE\s+STANDING|CONCEDED\s+LINKS)\s*:/i.test(l))) {
        return 'DEFENDER';
      }
    }
    if (/\bCHALLENGER\s+STANDING\s+(?:is|reports)\b/i.test(String(g.why || ''))) return 'CHALLENGER';
    return 'DEFENDER';
  };
  const isStandingVsCountKG7Gate = (g: GateItemSpec): boolean => {
    const combined = `${String(g.key || '')}\n${(g.lines || []).join('\n')}\n${String(g.why || '')}`;
    if (/OUT-OF-ROUND|OOR\s+COUNTED/i.test(combined)) return false;
    return /\b(?:DEFENSE|CHALLENGE|DEFENDER|CHALLENGER)\s+STANDING\b/i.test(combined);
  };
  const matchesRechkKG7Side = (g: GateItemSpec, side: 'DEFENDER' | 'CHALLENGER'): boolean =>
    g.src === 'E-RECHK' &&
    String(g.key || '').startsWith('E-RECHK|K-G7|') &&
    isStandingVsCountKG7Gate(g) &&
    getRechkKG7Side(g) === side;
  const sck624Items: Sck624Item[] = [];
  const hasExtraResultGate = (opts?.extraGateItems || []).some(
    eg => /E-RES|RESULT/i.test(String(eg.key || '')) || /RESULT/i.test(String(eg.kind || '')),
  );
  if (!opts?.isLateGate && (appliedAnySb || (sbItems.length > 0 && sbReplyText))) {
    const sckMismatches = checkStandingCountSync(text);
    for (const mm of sckMismatches) {
      const sckKey = `E-SCK|${mm.side}`;
      const standLbl = mm.side === 'DEFENDER' ? 'DEFENSE STANDING' : 'CHALLENGE STANDING';
      const concLbl = mm.side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS';
      const symmetricWhy =
        `${mm.why}. Decide which of the two disagreeing lines reflects your actual reading and CHANGE TO that corrected line so ${standLbl} and ${concLbl} agree: ` +
        `(1) CHANGE TO your ${concLbl} line (naming the counted premise(s) and count that justify ${mm.standing}), OR ` +
        `(2) CHANGE TO your ${standLbl} line (setting standing to ${mm.expected_standing} with c=${mm.conceded_count} to match ${concLbl}: ${mm.conceded_count}). ` +
        `A KEEP does not cure this disagreement.`;
      const existingKG7 = gateItems.find(g => matchesRechkKG7Side(g, mm.side));
      if (existingKG7) {
        existingKG7.lines = [mm.standing_line, mm.conceded_line];
        // Wave AQ (`BUG-R37-1`): preserve Wave B (`WALL-14653` W1 `(b)`) SOFT non-evicting tier on dedup!
        existingKG7.soft = true;
        existingKG7.eviction_tier = 'SOFT';
        existingKG7.why = `K-RECHK (K-G7) newly introduced by send-back change: ${symmetricWhy}`;
        continue;
      }
      if (!gateItems.some(g => g.key === sckKey)) {
        gateItems.push({
          gid: `G${gateItems.length + 1}`,
          kind: 'STANDING VS COUNT',
          src: 'E-SCK',
          key: sckKey,
          lines: [mm.standing_line, mm.conceded_line],
          live: true,
          soft: true,
          eviction_tier: 'SOFT',
          why: symmetricWhy,
          four_layer_ok: false,
        });
      }
    }
  }
  if (!opts?.isLateGate && (appliedAnySb || (opts?.extraGateItems && opts.extraGateItems.length > 0))) {
    for (const sck of scanSck624SelfCheck(text)) {
      // Avoid duplicating a RESULT Gate item already routed via E-REREAD pkgDLU or RESULT DIFFERS
      if (sck.rule === 'E-RTL' && !isHardSck624Item(sck) && (hasExtraResultGate || gateItems.some(g => g.kind === 'RESULT DIFFERS'))) {
        continue;
      }
      // Avoid duplicating E-GCA(b) when checkStandingCountSync or E-RECHK|K-G7 already emitted that side's item
      const sckSide: 'DEFENDER' | 'CHALLENGER' = sck.side === 'CHALLENGER' ? 'CHALLENGER' : 'DEFENDER';
      if (
        sck.rule === 'E-GCA' &&
        !isHardSck624Item(sck) &&
        gateItems.some(g => g.key === `E-SCK|${sckSide}` || matchesRechkKG7Side(g, sckSide))
      ) {
        continue;
      }
      const sckKey = `SCK624|${sck.rule}|${sck.sid}`;
      const hardSck = isHardSck624Item(sck);
      if (!gateItems.some(g => g.key === sckKey)) {
        const assignedGid = `G${gateItems.length + 1}`;
        sck624Items.push({ ...sck, gid: assignedGid, eviction_tier: hardSck ? 'HARD' : 'SOFT' });
        gateItems.push({
          gid: assignedGid,
          kind: `SCK624 ${sck.rule}`,
          src: 'E-SCK',
          key: sckKey,
          lines: sck.lines,
          live: true,
          soft: !hardSck,
          eviction_tier: hardSck ? 'HARD' : 'SOFT',
          why: `${sck.why}. A KEEP does not cure this item (ASK 624.5).`,
          four_layer_ok: false,
        });
      }
    }
  }

  let gateCured = 0;
  let gateUncured = 0;
  let silentCuredInGate = 0;
  let silentUncuredInGate = 0;
  const deferredLateGateGids = new Set<string>();
  const uncuredGateReasons: string[] = [];
  let resultCuredByGate = false;
  const lateGateItems: GateItemSpec[] = [];

  // Wave AC v3 (`WALL-15514` Item 2) + Wave AM (`1C`): when the orchestrator supplies the grounded
  // (`four_layer_ok === true`) Gate subset actually sent to the judge, evaluate ONLY those grounded
  // items AND credit/drop any silent Send-Back item that Gate Enforcer grounding / Ergo oversight
  // declined to ground so a judge is NEVER evicted on an item the Enforcer itself failed to ground.
  const sentSck624Items = opts?.groundedGateItems
    ? (() => {
        const verifiedGrounded = opts.groundedGateItems.filter(g => g.four_layer_ok === true);
        const groundedKeySet = new Set(verifiedGrounded.map(g => g.key));
        const droppedSilentSids = new Set<string>();
        for (const sk of silentGateKeys) {
          if (!groundedKeySet.has(sk)) {
            silentDroppedKeys.add(sk);
            const sidPart = sk.split('|')[1];
            if (sidPart) droppedSilentSids.add(sidPart.toUpperCase());
          }
        }
        if (droppedSilentSids.size > 0) {
          for (const lg of logs) {
            if (
              lg.kind === 'send_back' &&
              lg.cure_status === 'UNCURED' &&
              droppedSilentSids.has(String(lg.item || '').trim().toUpperCase())
            ) {
              lg.cure_status = 'RECORD-ONLY';
            }
          }
        }
        gateItems = verifiedGrounded;
        const gidByKey = new Map(verifiedGrounded.map(g => [g.key, g.gid]));
        return sck624Items
          .filter(s => gidByKey.has(`SCK624|${s.rule}|${s.sid}`))
          .map(s => ({ ...s, gid: gidByKey.get(`SCK624|${s.rule}|${s.sid}`)! }));
      })()
    : sck624Items;

  const gateRejectedStandingSides = new Set<'DEFENDER' | 'CHALLENGER'>();
  if (gateItems.length > 0 && gateReplyText) {
    const preGateTextForSync = text;
    const evalRes = gateEvaluateReply(
      text,
      gateItems,
      gateReplyText,
      rounds,
      bnsFacts,
      opts?.kjvMap || null,
      sbFourLayerCheck,
    );
    text = evalRes.T1;
    // Wave BH (`WALL-15966 B6`): track Gate-rejected (`cured === false`, excluding `deferred_to_late_gate`)
    // standing/conceded items so neither `evaluateSck624Reply` nor `pkgRCD` overwrites stored standing
    // from a Gate-rejected (`RECORD-ONLY` / failed Gate) edit.
    const rejectedEvalGids = new Set(
      evalRes.res
        .filter(r => !r.cured && r.deferred_to_late_gate !== true)
        .map(r => r.gid),
    );
    const curedGateStandingSides = new Set<'DEFENDER' | 'CHALLENGER'>();
    const resolveGateItemStandingSide = (it: GateItemSpec | undefined): 'DEFENDER' | 'CHALLENGER' | null => {
      if (!it) return null;
      const k = String(it.key || '');
      const ls = (it.lines || []).join('\n');
      const isStandKind =
        it.kind === 'STANDING VS COUNT' ||
        /GCA_STAND\||K-G7\|/i.test(k) ||
        /^\s*[*_`]*\s*(?:DEFENSE\s+STANDING|CHALLENGE\s+STANDING|(?:CHALLENGER\s+)?CONCEDED\s+LINKS)\s*:/im.test(ls);
      if (!isStandKind) return null;
      if (/\|CHALLENGER\b/i.test(k) || /^\s*[*_`]*\s*(?:CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS)\s*:/im.test(ls)) {
        return 'CHALLENGER';
      }
      return 'DEFENDER';
    };
    for (const r of evalRes.res) {
      const srcIt = gateItems.find(g => g.gid === r.gid);
      const sd = resolveGateItemStandingSide(srcIt);
      if (!sd) continue;
      if (r.cured) curedGateStandingSides.add(sd);
      else if (r.deferred_to_late_gate !== true) gateRejectedStandingSides.add(sd);
    }
    for (const sd of curedGateStandingSides) gateRejectedStandingSides.delete(sd);

    if (evalRes.res.some(r => r.cured)) {
      const gateMovedLinks = collectMovedLinksBetweenTexts(preGateTextForSync, text);
      const gateMovedConcededSides = collectMovedConcededSidesBetweenTexts(preGateTextForSync, text);
      const gateChangedAnswerChecks = collectChangedAnswerChecksBetweenTexts(preGateTextForSync, text);
      const gateWhichHoldsChanged =
        extractWhichHoldsSide(T0) !== extractWhichHoldsSide(text);
      for (const id of gateMovedLinks) allMovedLinksAcrossSbAndGate.add(id);
      for (const side of gateMovedConcededSides) allMovedConcededSidesAcrossSbAndGate.add(side);
      text = syncPostSendBackJudgmentLines(text, {
        movedLinks: allMovedLinksAcrossSbAndGate,
        movedConcededSides: allMovedConcededSidesAcrossSbAndGate,
        origVerdict: outcome.framework_verdict,
        syncStandingAndResult: true,
        hadSendBack: seatHadSendBack,
        whichHoldsChanged: gateWhichHoldsChanged,
        changedAnswerChecks: gateChangedAnswerChecks,
        rounds,
        blockedStandingSides: gateRejectedStandingSides,
      }).text;
    }

    // P0-S3-1 + Wave AC v3.1 (`DEF-WAC3-1`) + Wave BH (`WALL-15966 B6`): Evaluate SCK624 items via exact
    // LIB[3946-3947] evaluateSck624Reply excluding any `gid` already rejected by `evalRes.res` (e.g. E-4L).
    const allowedSck624Items = sentSck624Items.filter(s => !rejectedEvalGids.has(String(s.gid || '')));
    const sckEval =
      allowedSck624Items.length > 0
        ? evaluateSck624Reply(allowedSck624Items, gateReplyText, text, sbFourLayerCheck, opts?.kjvMap || null)
        : null;
    const sckByRule = new Map((sckEval?.results || []).map(r => [`SCK624|${r.rule}|${r.sid}`, r]));
    if (sckEval?.updatedText && sckEval.updatedText !== text) {
      const sckMovedLinks = collectMovedLinksBetweenTexts(text, sckEval.updatedText);
      const sckMovedConcededSides = collectMovedConcededSidesBetweenTexts(text, sckEval.updatedText);
      const sckChangedAnswerChecks = collectChangedAnswerChecksBetweenTexts(text, sckEval.updatedText);
      const sckWhichHoldsChanged =
        extractWhichHoldsSide(T0) !== extractWhichHoldsSide(sckEval.updatedText);
      for (const id of sckMovedLinks) allMovedLinksAcrossSbAndGate.add(id);
      for (const side of sckMovedConcededSides) allMovedConcededSidesAcrossSbAndGate.add(side);
      text = syncPostSendBackJudgmentLines(sckEval.updatedText, {
        movedLinks: allMovedLinksAcrossSbAndGate,
        movedConcededSides: allMovedConcededSidesAcrossSbAndGate,
        origVerdict: outcome.framework_verdict,
        syncStandingAndResult: true,
        hadSendBack: seatHadSendBack,
        whichHoldsChanged: sckWhichHoldsChanged,
        changedAnswerChecks: sckChangedAnswerChecks,
        rounds,
        blockedStandingSides: gateRejectedStandingSides,
      }).text;
    }

    // Collect newly introduced post-gate E-GATE B7 items from evalRes.late for Late Gate (`P0-13`)
    if (!opts?.isLateGate && Array.isArray(evalRes.late) && evalRes.late.length > 0) {
      for (const lateEntry of evalRes.late) {
        for (const b7Item of lateEntry.items || []) {
          if (!lateGateItems.some(lg => lg.key === b7Item.key)) {
            lateGateItems.push({
              gid: `G${lateGateItems.length + 1}`,
              kind: b7Item.kind,
              src: b7Item.src || 'E-GATE B7',
              key: b7Item.key,
              lines: b7Item.lines || [],
              live: b7Item.live !== false,
              soft: true,
              eviction_tier: 'SOFT',
              b7: b7Item.b7,
              ...(lateEntry.g ? { parent_gid: lateEntry.g } : {}),
              why: b7Item.why,
              four_layer_ok: false,
            });
          }
        }
      }
    }

    // Also check if Gate edits introduced any NEW post-gate HARD SCK624 disagreement for Late Gate
    // (Wave B W1 `(b)`/`(c)`: SOFT E-SCK items are asked at most once and NEVER looped into Late Gate!)
    // Wave R v2 (`WALL-15214` Fix 3): link each `LATE_SCK624` item to its exact primary-Gate `CHANGE TO`
    // parent `gid` so Late-Gate credit applies ONLY to that parent `gid` and never to an unrelated same-rule `KEEP`.
    if (!opts?.isLateGate) {
      const priorSckKeys = new Set(sck624Items.map(s => `${s.rule}|${s.lines.join('|')}`));
      const usedParentGids = new Set<string>();
      for (const postSck of scanSck624SelfCheck(text)) {
        if (!isHardSck624Item(postSck)) continue;
        const postLinesSig = postSck.lines.join('|');
        if (!priorSckKeys.has(`${postSck.rule}|${postLinesSig}`)) {
          const lKey = `LATE_SCK624|${postSck.rule}|${postSck.sid}`;
          if (!lateGateItems.some(lg => lg.key === lKey)) {
            let matchedParentGid: string | undefined;
            for (const pSck of sck624Items) {
              if (!pSck.gid || usedParentGids.has(pSck.gid)) continue;
              if (pSck.rule !== postSck.rule) continue;
              if (pSck.side && postSck.side && pSck.side !== postSck.side) continue;
              const pEval = sckByRule.get(`SCK624|${pSck.rule}|${pSck.sid}`);
              if (!pEval || pEval.cured || pEval.action !== 'CHANGE') continue;
              const exactLinesMatch =
                Array.isArray(pEval.still_open_lines) && pEval.still_open_lines.join('|') === postLinesSig;
              const exactKeyMatch =
                Boolean(postSck.key) &&
                (pEval.still_open_key === postSck.key || (Boolean(pSck.key) && pSck.key === postSck.key));
              if (exactLinesMatch || exactKeyMatch) {
                matchedParentGid = pSck.gid;
                usedParentGids.add(pSck.gid);
                break;
              }
            }
            lateGateItems.push({
              gid: `G${lateGateItems.length + 1}`,
              kind: `SCK624 ${postSck.rule}`,
              src: 'E-SCK',
              key: lKey,
              lines: postSck.lines,
              live: true,
              soft: true,
              eviction_tier: 'SOFT',
              ...(matchedParentGid ? { parent_gid: matchedParentGid } : {}),
              why: `${postSck.why}. A KEEP does not cure this item (ASK 624.5).`,
              four_layer_ok: false,
            });
          }
        }
      }

      // Wave AZ (`BUG-R48-3`): collect newly introduced or unpresented post-Gate `K-RECHK (K-SC)`
      // hits (`KEYSTONE: D<n> -- BROKEN` with `0` `DEFENDER LINK BROKEN` collisions) into
      // `lateGateItems` as non-evicting `SOFT` (`four_layer_ok: false` so `runSeatLateGate`
      // grounds them through Primary Enforcer + Amazon Ergo 1.0 Oversight per `WALL-15514`).
      const postGateOnlyRechk = runRechk2024(preGateTextForSync, text, { rounds });
      const postGateTotalRechk = runRechk2024(T0, text, { rounds });
      const blockedPrimaryRechkKeys = new Set([
        ...gateItems.map(g => g.key),
        ...(opts?.vetoedPrimaryGateKeys || []),
      ]);
      const postGateRechkCandidates = [
        ...postGateOnlyRechk.filter(rh => rh.status === 'NEW' && rh.rule === 'K-SC'),
        ...postGateTotalRechk.filter(
          rh =>
            rh.status === 'NEW' &&
            rh.rule === 'K-SC' &&
            !blockedPrimaryRechkKeys.has(`E-RECHK|${rh.rule}|${rh.id}`),
        ),
      ];
      for (const rh of postGateRechkCandidates) {
        const lKey = `LATE_RECHK|${rh.rule}|${rh.id}`;
        if (!lateGateItems.some(lg => lg.key === lKey)) {
          const rechkLines = [rh.line, ...(Array.isArray(rh.extra_lines) ? rh.extra_lines : [])].filter(Boolean);
          lateGateItems.push({
            gid: `G${lateGateItems.length + 1}`,
            kind: 'RECHK',
            src: 'E-RECHK',
            key: lKey,
            lines: rechkLines.length > 0 ? rechkLines : [rh.line],
            live: true,
            soft: true,
            eviction_tier: 'SOFT',
            why: `K-RECHK (${rh.rule}) post-Gate: ${rh.why}. CHANGE TO a compliant line or RETRACTED.`,
            four_layer_ok: false,
          });
        }
      }
    }

    // Wave AW (`Ruling 73`): unify Gate eviction strictly on `isHardEvictingGateItem` (Group A.3
    // adverse BROKEN claims only). Every non-allowlisted Gate item still runs and logs cleanly as
    // `RECORD-ONLY`, never incrementing `gateUncured` or `drv_uncured` and never evicting the seat.
    const isSoftGateItem = (g: GateItemSpec | undefined): boolean => !isHardEvictingGateItem(g);

    for (const r of evalRes.res) {
      const srcItem = gateItems.find(g => g.gid === r.gid);
      const sckOverride = srcItem ? sckByRule.get(srcItem.key) : undefined;
      const e4lGateRejected = !r.cured && /\bE-4L\b/i.test(String(r.why || ''));
      const isCured = e4lGateRejected ? false : sckOverride ? sckOverride.cured : r.cured;
      const whyStr = e4lGateRejected ? r.why : sckOverride ? sckOverride.why : r.why;
      const softItem = isSoftGateItem(srcItem);
      if (isCured) {
        gateCured++;
        if (srcItem && silentGateKeys.has(srcItem.key)) {
          silentCuredInGate++;
          silentCuredKeys.add(srcItem.key);
        }
        if (srcItem && (srcItem.kind === 'RESULT DIFFERS' || /E-RES|RESULT/i.test(srcItem.key))) {
          resultCuredByGate = true;
        }
      } else if (srcItem?.live !== false && !softItem) {
        gateUncured++;
        // Wave E v2 (`WALL-14784 P5/B2`): preserve exact uncured gate reason/tag
        uncuredGateReasons.push(
          `${r.gid} (${srcItem?.src || 'E-GATE'}/${srcItem?.kind || 'UNCURED'}): ${String(whyStr || 'uncured')}`,
        );
        if (srcItem && silentGateKeys.has(srcItem.key)) {
          silentUncuredInGate++;
        }
        if (!opts?.isLateGate && r.deferred_to_late_gate === true) {
          deferredLateGateGids.add(r.gid);
        }
        // Wave R v2 (`WALL-15214` Fix 3): when a HARD primary-Gate E-SCK `CHANGE TO` (never `KEEP`)
        // produced a rewritten line queued into Late Gate (`LATE_SCK624`), mark ONLY the exact
        // matching parent `gid` deferred so curing its Late Gate item never credits an unrelated same-rule `KEEP`.
        if (
          !opts?.isLateGate &&
          sckOverride &&
          sckOverride.action === 'CHANGE' &&
          lateGateItems.some(lg => lg.key.startsWith('LATE_SCK624|') && lg.parent_gid === r.gid)
        ) {
          deferredLateGateGids.add(r.gid);
        }
      }
      const targetLine = srcItem ? gateLineFor(srcItem, srcItem.lines?.[0] || '') || srcItem.lines?.[0] || null : null;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: sckOverride ? 'E-SCK' : opts?.isLateGate ? 'E-LATE-GATE' : 'E-GATE',
        item: r.gid,
        flagged_line: targetLine,
        cure_status: isCured ? 'CURED' : softItem || srcItem?.live === false ? 'RECORD-ONLY' : 'UNCURED',
        cure_reason:
          !isCured && softItem
            ? `${whyStr} (Wave B SOFT 1-time question: recorded, non-evicting)`
            : whyStr,
        at: nowIso,
      });
    }
  } else if (gateItems.length > 0 && !gateReplyText) {
    const liveUnanswered = gateItems.filter(g => isHardEvictingGateItem(g));
    gateUncured = liveUnanswered.length;
    for (const g of liveUnanswered) {
      uncuredGateReasons.push(
        `${g.gid} (${g.src || 'E-GATE'}/${g.kind || 'UNCURED'}): no gate reply`,
      );
    }
  }

  // Wave M (`BUG-TS11-GATE-STALE-LINES`) + Wave AX (`BUG-R43-2` / `DEF-WAX-1`):
  // if send-back or Gate moved any link or conceded count, or if a clean 0-sendback / 0-cure
  // `UNDERDETERMINED` seat still carries a stale `FINAL: DEFENDER`/`CHALLENGER` (or omits `FINAL:`),
  // run one final idempotent sync pass so stale STANDING, RESULT, or FINAL lines never persist.
  const finalWhichHoldsChanged =
    extractWhichHoldsSide(T0) !== extractWhichHoldsSide(text);
  const finalTallyParsed = parseRoundTally(text);
  let bodyResultAfterGate: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null = null;
  for (const rawL of String(text || '').split('\n')) {
    const cl = rawL
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .trim();
    if (!cl || /^\[AUDIT\b/i.test(cl)) continue;
    const rm = cl.match(/^RESULT\s*:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/i);
    if (rm) {
      bodyResultAfterGate = rm[1].replace(/\s+/g, ' ').toUpperCase() as
        | 'DEFENDER WINS'
        | 'CHALLENGER WINS'
        | 'UNDERDETERMINED';
    }
  }
  const missingFinalAfterGate =
    finalTallyParsed.has_tally_header &&
    !finalTallyParsed.final_side &&
    (Boolean(extractWhichHoldsSide(text)) || bodyResultAfterGate === 'UNDERDETERMINED');
  const undeterminedFinalMismatchAfterGate =
    bodyResultAfterGate === 'UNDERDETERMINED' &&
    Boolean(finalTallyParsed.final_side) &&
    finalTallyParsed.final_side !== 'UNDERDETERMINED';
  if (
    allMovedLinksAcrossSbAndGate.size > 0 ||
    allMovedConcededSidesAcrossSbAndGate.size > 0 ||
    finalWhichHoldsChanged ||
    missingFinalAfterGate ||
    undeterminedFinalMismatchAfterGate ||
    dssUpdatedStructure
  ) {
    text = syncPostSendBackJudgmentLines(text, {
      movedLinks: allMovedLinksAcrossSbAndGate,
      movedConcededSides: allMovedConcededSidesAcrossSbAndGate,
      origVerdict: outcome.framework_verdict,
      syncStandingAndResult: true,
      hadSendBack: seatHadSendBack,
      whichHoldsChanged: finalWhichHoldsChanged,
      rounds,
      blockedStandingSides: gateRejectedStandingSides,
    }).text;
  }

  // Wave Q (`BUG-TS14-1`): final idempotent sweep collapsing any untouched pass-1 / K-SU duplicate
  // `GROUND:` markers on collision lines before scalar re-parse & persist.
  text = sweepDuplicateGroundMarkersInText(text);

  // REV49-1: reconcile stale K-C uncured if send-back/gate resolved the broken link
  const finalPairGrades = extractPairGradesFromText(text);
  const uncuredKcList = (outcome.drv_items || [])
    .filter(it => it && it.status !== 'CURED')
    .map(it => ({
      rule: String(it.rule || ''),
      pair: String(it.pair || it.link || ''),
    }));
  const kcRec = reconcileStaleKcUncured(uncuredKcList, finalPairGrades, resultCuredByGate);

  // NEW-TS1-4c: ALWAYS re-parse final judgment text into structured scalars & conceded_split
  const reparsedOutcome = syncOutcomeScalarsFromText(outcome, text, rounds);
  // Wave A (`BUG-C-SILENT`) + Wave AM (`1C`): clear cured SILENT send-back items AND any silent
  // items declined by Gate Enforcer grounding / Ergo oversight from `effectiveSbSilentUncured`,
  // while ALWAYS evicting if a grounded silent item remains uncured or silent at Gate (LIB[2784]).
  const silentDroppedByGrounding = silentDroppedKeys.size;
  const effectiveSbSilentUncured = Math.max(
    0,
    sbSilentUncured - silentCuredInGate - silentDroppedByGrounding,
  );
  const silentOverlapInGate =
    !gateReplyText
      ? gateItems.filter(g => g.live && silentGateKeys.has(g.key)).length
      : silentUncuredInGate;
  const effectiveGateUncured = Math.max(0, gateUncured - silentOverlapInGate);

  // Wave A (`BUG-E`, `W4 N4` / `W1 N4`) + Wave R v2 (`WALL-15214` Fix 3):
  // When Late Gate runs, credit each deferred primary-Gate parent `gid` strictly by its exact
  // `parent_gid` link (all Late Gate items carrying `parent_gid === g.gid` must be cured); if
  // legacy callers supply Late Gate items without `parent_gid`, retain the exact `lateAllCured`
  // marker-only check on `deferred_to_late_gate === true`.
  const lateAllCured = Boolean(opts?.isLateGate && gateItems.length > 0 && gateReplyText && gateUncured === 0);
  const priorGateItems = Array.isArray(outcome.gate_items) ? outcome.gate_items : [];
  const lateGidCuredMap = new Map<string, boolean>();
  if (opts?.isLateGate && gateItems.length > 0 && gateReplyText) {
    for (const lg of logs) {
      if (lg.kind === 'send_back' && (lg.rule === 'E-LATE-GATE' || lg.rule === 'E-SCK') && lg.item) {
        lateGidCuredMap.set(lg.item, lg.cure_status === 'CURED');
      }
    }
  }
  const hasExplicitParentGids = Boolean(opts?.isLateGate && gateItems.some(g => Boolean(g.parent_gid)));
  const creditedParentGids = new Set<string>();
  if (opts?.isLateGate && gateReplyText) {
    if (hasExplicitParentGids) {
      const byParent = new Map<string, GateItemSpec[]>();
      for (const g of gateItems) {
        if (!g.parent_gid) continue;
        const arr = byParent.get(g.parent_gid) || [];
        arr.push(g);
        byParent.set(g.parent_gid, arr);
      }
      for (const [pgid, children] of byParent.entries()) {
        if (children.every(ch => lateGidCuredMap.get(ch.gid) === true)) {
          creditedParentGids.add(pgid);
        }
      }
    } else if (lateAllCured) {
      for (const g of priorGateItems) {
        if (g && g.deferred_to_late_gate === true && typeof g.gid === 'string') {
          creditedParentGids.add(g.gid);
        }
      }
    }
  }
  const priorDeferredParents = opts?.isLateGate
    ? priorGateItems.filter(
        g => Boolean(g) && g.deferred_to_late_gate === true && typeof g.gid === 'string' && creditedParentGids.has(g.gid),
      ).length
    : 0;
  const lateGateParentCredit =
    priorDeferredParents > 0 ? Math.min(outcome.drv_uncured, priorDeferredParents) : 0;

  const finalUncured = Math.max(
    0,
    outcome.drv_uncured -
      lateGateParentCredit +
      sbTransportFailDelta +
      effectiveSbSilentUncured +
      kcRec.drv_uncured_delta +
      effectiveGateUncured,
  );
  const removed = finalUncured > 0;

  const nextGateItems: Array<Record<string, unknown>> = opts?.isLateGate
    ? [
        ...priorGateItems.map(g => ({
          ...g,
          ...(g && g.deferred_to_late_gate === true && typeof g.gid === 'string' && creditedParentGids.has(g.gid)
            ? { deferred_to_late_gate: false, late_gate_cured: true }
            : {}),
        })),
        ...gateItems.map(g => ({ ...g, late_gate: true })),
      ]
    : gateItems.map(g => ({
        ...g,
        ...(deferredLateGateGids.has(g.gid) ? { deferred_to_late_gate: true } : {}),
      }));

  // Wave E v2 (`WALL-14784 P5/B3`): run deterministic post-recompute contradiction check
  const postRecomputeAudit = auditPostRecomputeContradictions(text);
  const postRecomputeMarks = postRecomputeAudit.audit_mark ? [postRecomputeAudit.audit_mark] : [];
  // Wave AM (`1C`): build `silentRuleTags` strictly from the actual remaining uncured silent items
  // (never from all `sbItems` including answered or grounded-dropped items).
  const silentRuleTags = [
    ...new Set(
      silentItemsMeta
        .filter(m => !silentCuredKeys.has(m.key) && !silentDroppedKeys.has(m.key))
        .map(m => m.rule)
        .filter(Boolean),
    ),
  ];

  return {
    outcome: {
      ...reparsedOutcome,
      drv_uncured: finalUncured,
      removed,
      removed_reason: removed
        ? outcome.removed_reason ||
          (sbTransportFailDelta > 0
            ? 'send-back transport failure'
            : effectiveSbSilentUncured > 0
              ? silentRuleTags.length > 0
                ? `send-back silent [${silentRuleTags.join(', ')}]`
                : 'send-back silent'
              : gateUncured > 0
                ? uncuredGateReasons.length > 0
                  ? `gate uncured [${uncuredGateReasons.join('; ')}]`
                  : 'gate uncured'
                : 'drv_uncured > 0')
        : null,
      audit_marks: [...(reparsedOutcome.audit_marks || []), ...rechkAuditMarks, ...postRecomputeMarks],
      gate_items: nextGateItems,
    },
    not_applied_count: notAppliedCandidates.length,
    gate_items: gateItems,
    late_gate_items: lateGateItems,
    gate_cured_count: gateCured,
    gate_uncured_count: gateUncured,
    alt_needed: removed,
    logs,
  };
}

/**
 * Evaluates a dedicated 2nd-pass Late Gate reply (`isLateGate = true`, `P0-13`) against
 * newly introduced post-gate `E-GATE B7` or `SCK624` items.
 */
export function runLateGateEvaluate(
  outcome: JudgeSeatOutcome,
  lateItems: GateItemSpec[],
  lateReplyText: string | null,
  bnsFacts: BnsFactSpec[],
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  rounds?: DebateRoundsMap | null,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): SendBackApplyAndGateResult {
  return runRereadAndGate(
    outcome,
    [],
    null,
    lateReplyText,
    bnsFacts,
    runToken,
    seatRole,
    {
      rounds: rounds || {},
      kjvMap: kjvMap || null,
      extraGateItems: lateItems.map(({ gid: _g, ...rest }) => rest),
      isLateGate: true,
    },
  );
}

export interface AlternateMergeResult {
  seated: JudgeSeatOutcome[];
  removed: JudgeSeatOutcome[];
  panel_effective: string[];
  alternates_payload: Array<{
    removed_seat: string;
    alternate_seat: string;
    alternate_api_model: string;
  }>;
  drv_removed_payload: Array<{
    seat: string;
    replaced_by: string | null;
    verdict_raw: string;
    removed_reason?: string | null;
    uncured_reasons?: string[];
  }>;
  deduped_enforcer_log: EnforcerLogEntry[];
}

export interface PrimaryAlternatePairing {
  primarySeated: JudgeSeatOutcome[];
  primaryRemoved: JudgeSeatOutcome[];
  altsReplacing: JudgeSeatOutcome[];
  replacedPrimary: JudgeSeatOutcome[];
  unreplacedPrimary: JudgeSeatOutcome[];
  seated: JudgeSeatOutcome[];
}

/**
 * Pair seated alternates strictly 1:1 with removed PRIMARY panel seats eligible for
 * alternate replacement (`isSeatNotCounted`, `WALL-17791 R2`).
 * Seats not counted (missing layers or an unfinished sheet) are NEVER replaced by alternates and always stay
 * in `unreplacedPrimary` regardless of primary seat order.
 */
export function pairPrimaryRemovedWithAlternates(
  primaryJudgments: JudgeSeatOutcome[],
  altSeated: JudgeSeatOutcome[],
): PrimaryAlternatePairing {
  const primarySeated = (primaryJudgments || []).filter(j => !j.removed);
  const primaryRemoved = (primaryJudgments || []).filter(j => j.removed);
  const replaceableRemoved = primaryRemoved.filter(j => !isSeatNotCounted(j));
  const leftOutRemoved = primaryRemoved.filter(j => isSeatNotCounted(j));
  const replacedCount = Math.min((altSeated || []).length, replaceableRemoved.length, 2);
  const altsReplacing = (altSeated || []).slice(0, replacedCount);
  const replacedPrimary = replaceableRemoved.slice(0, replacedCount);
  const unreplacedPrimary = [...leftOutRemoved, ...replaceableRemoved.slice(replacedCount)];
  const seated = [...primarySeated, ...altsReplacing].slice(0, 3);
  return {
    primarySeated,
    primaryRemoved,
    altsReplacing,
    replacedPrimary,
    unreplacedPrimary,
    seated,
  };
}

/**
 * Exact Rev 50 Alternate Merge + enforcer_log >=2000-char prompt/reply deduplication
 * (matches scratch/ts_phase6_panel_spec.md §3.3 & §3.5).
 */
export function runAlternateMerge(
  panelJudgments: JudgeSeatOutcome[],
  alt1Judgments: JudgeSeatOutcome[],
  alt2Judgments: JudgeSeatOutcome[],
  allLogs: EnforcerLogEntry[],
  alt3Judgments: JudgeSeatOutcome[] = [],
): AlternateMergeResult {
  const allAlts = [...alt1Judgments, ...alt2Judgments, ...alt3Judgments];
  const altsSeated = allAlts.filter(j => !j.removed);
  const { altsReplacing, replacedPrimary, unreplacedPrimary, seated } =
    pairPrimaryRemovedWithAlternates(panelJudgments, altsSeated);
  const removed = [...panelJudgments, ...allAlts].filter(j => j.removed);

  const alternatesPayload: AlternateMergeResult['alternates_payload'] = [];
  const drvRemovedPayload: AlternateMergeResult['drv_removed_payload'] = [];

  replacedPrimary.forEach((rem, idx) => {
    const rep = altsReplacing[idx];
    alternatesPayload.push({
      removed_seat: rem.seat,
      alternate_seat: rep.seat,
      alternate_api_model: rep.api_model,
    });
    const uncuredReasons = [
      ...(rem.removed_reason ? [rem.removed_reason] : []),
      ...(rem.drv_items || [])
        .filter(it => it && it.status !== 'CURED')
        .map(it => `${String(it.rule || 'ITEM')}: ${String(it.why || it.status || 'UNCURED')}`),
    ];
    drvRemovedPayload.push({
      seat: rem.seat,
      replaced_by: rep.seat,
      verdict_raw: rem.raw_text,
      removed_reason: rem.removed_reason || null,
      ...(uncuredReasons.length > 0 ? { uncured_reasons: [...new Set(uncuredReasons)].slice(0, 8) } : {}),
    });
  });

  // Deduplicate identical prompt_sent / full_reply strings >= 2000 chars keyed by md5Hex.
  // Keep prompt_sent_full_md5 / full_reply_full_md5 intact on out through SCORE_PANEL so
  // stagePersistAndDrive -> dedupeEnforcerLogRows compares uncut hashes before DB write strip.
  const seenPrompt = new Map<string, string>();
  const seenReply = new Map<string, string>();
  const dedupedLogs = allLogs.map((row, i) => {
    const out: EnforcerLogEntry = { ...row };
    const promptFullMd5 = typeof out.prompt_sent_full_md5 === 'string' && out.prompt_sent_full_md5.trim()
      ? out.prompt_sent_full_md5.trim()
      : null;
    const replyFullMd5 = typeof out.full_reply_full_md5 === 'string' && out.full_reply_full_md5.trim()
      ? out.full_reply_full_md5.trim()
      : null;
    const refTag = `row ${i + 1} of the run log: seat ${row.seat}, kind ${row.kind || 'enforcer_check'}, rule ${row.rule}, item ${row.item}`;
    if (typeof out.prompt_sent === 'string' && out.prompt_sent.length >= 2000) {
      const pKey = promptFullMd5 || md5Hex(out.prompt_sent);
      const prev = seenPrompt.get(pKey);
      if (prev) out.prompt_sent = `[SAME prompt_sent AS ${prev}]`;
      else seenPrompt.set(pKey, refTag);
    }
    if (typeof out.full_reply === 'string' && out.full_reply.length >= 2000) {
      const rKey = replyFullMd5 || md5Hex(out.full_reply);
      const prev = seenReply.get(rKey);
      if (prev) out.full_reply = `[SAME full_reply AS ${prev}]`;
      else seenReply.set(rKey, refTag);
    }
    return out;
  });

  // Compute conceded_split (__CSP) on every seated judgment
  const seatedWithSplit = seated.map(j => ({
    ...j,
    conceded_split: j.conceded_split ?? {
      defender_conceded: j.conceded_links,
      challenger_conceded: j.challenger_conceded_links,
    },
  }));

  return {
    seated: seatedWithSplit,
    removed,
    panel_effective: [...seatedWithSplit.map(j => j.seat), ...unreplacedPrimary.map(j => j.seat)],
    alternates_payload: alternatesPayload,
    drv_removed_payload: drvRemovedPayload,
    deduped_enforcer_log: dedupedLogs,
  };
}

// ============================================================================
// Wave B (`v0.14.0`, BUG-TS4-4): Exact Live n8n `LIB[1286]` `rd386` / `ert386`
// ============================================================================

export interface Rc386CollisionEntry {
  link: string;
  grade: string | null;
  raw?: string;
  unread?: string;
  ls?: boolean;
  cec?: string;
}

export interface Rc386LinesResult {
  col: Rc386CollisionEntry[];
  clause: { raw: string; u: string } | null;
  key: { raw: string; u: string } | null;
  result: { raw: string; u: string } | null;
  st: Record<string, { raw: string; u: string }>;
  cn: Record<string, { raw: string; u: string }>;
  wdn: number;
  ls: Rc386CollisionEntry[];
  whichHolds?: 'DEFENDER' | 'CHALLENGER' | null;
  exclusivity?: { raw: string; u: string } | null;
}

export interface Ret386RestatedInfo {
  restated: boolean;
  grade: string | null;
}

export type Ret386List = string[] & { rs?: Record<string, Ret386RestatedInfo> };

export interface Rd386TallyInput {
  defender: number;
  challenger: number;
  split: number;
}

export interface Rd386Input {
  verdict?: string | null;
  dst?: string | null;
  cst?: string | null;
  cd?: number | null;
  cc?: number | null;
  col?: Rc386CollisionEntry[];
  retracted?: Ret386List | string[];
  key?: string | null;
  /** Optional `WHICH HOLDS` side (`'DEFENDER' | 'CHALLENGER' | null`) or raw `WHICH HOLDS:` line. */
  whichHolds?: string | null;
  /** Optional parsed `ROUND TALLY` counts (`null`/omitted on legacy pre-Wave-M rows). */
  tally?: Rd386TallyInput | null;
  /** Optional draft `EXCLUSIVITY:` line for `BAR` precedence. */
  exclusivity?: string | null;
  /** Wave AT (`C1(a)`): true when `verdict_raw` is explicitly empty/missing -> `UNDERDETERMINED`. */
  emptyRawText?: boolean;
  /** The judgment says HELD of the Challenger's keystone. */
  chalKeystoneHeld?: boolean;
}

export interface Rd386Result {
  word: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null;
  tie: boolean;
  why: string | null;
  /** Wave P v3 (`N5` / `WALL-15157` Item 3): true ONLY when the Wave M unbroken 0v0 HELD branch fired. */
  unbroken0v0Held?: boolean;
}

export interface Ert386FieldsInput {
  verdict_tag?: string | null;
  defense_standing?: string | null;
  challenge_standing?: string | null;
  conceded_links?: number | null;
  challenger_conceded_links?: number | null;
}

export interface Ert386Result {
  word: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null;
  tie: boolean;
  why: string | null;
  tag: string;
  v62Tag: string | null;
  supersededTags: string[];
  updatedRaw: string;
  brokenLines: string[];
  retracted: string[];
}

function norm386Key(x: unknown): string {
  return String(x || '').toUpperCase().replace(/\s+VS\.?\s+/, ' VS ').trim();
}

function rcOne386(s: unknown): string {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function cureSafe386(s: unknown): string {
  return String(s)
    .replace(/[\r\n]+/g, ' ')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .replace(/;(\s*(?:SEAT|ITEM|RULE|RESULT|KINDS|WHY|LINE|STATEMENT|JUDGE STATEMENT):)/g, ',$1');
}

function ri5Rd386(line: string): ReturnType<typeof __RL.readLine> | null {
  try {
    const r = __RL.readLine(String(line == null ? '' : line));
    return r && r.form && r.f && !(r.f as { restated?: boolean }).restated ? r : null;
  } catch {
    return null;
  }
}

function rcObjEnd386(t: string, a: number): number {
  let d = 0;
  let q = false;
  for (let i = a; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '\\') i++;
      else if (c === '"') q = false;
      continue;
    }
    if (c === '"') q = true;
    else if (c === '{') d++;
    else if (c === '}' && --d === 0) return i + 1;
  }
  return -1;
}

function cureJText386(raw: unknown, panel = true): string {
  const s = String(raw || '');
  if (!panel) {
    const i = s.indexOf('\n\n[AUDIT');
    return i < 0 ? s : s.slice(0, i);
  }
  const a = s.indexOf('{');
  const b = a < 0 ? -1 : rcObjEnd386(s, a);
  if (b > 0) {
    try {
      const o = JSON.parse(s.slice(a, b)) as Record<string, unknown>;
      if (o && typeof o.reasoning === 'string') return o.reasoning;
      if (o && typeof o.reason === 'string') return o.reason;
    } catch {
      // fall through
    }
    const m = s.slice(a, b).match(/"reason(?:ing)?"\s*:\s*"([\s\S]*)"\s*\}\s*$/);
    if (m) {
      return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
  }
  return krulText(s).T;
}

/**
 * Exact live n8n `LIB[1286]` `ks586` (`ASK 586 J1`):
 * parses the grade word of a `KEYSTONE:` line (`STANDS`, `BROKEN`, `WITHDRAWN`, `UNDERDETERMINED`), or `null`.
 */
export function ks586(k: unknown): string | null {
  const t = String(k || '')
    .replace(/[*_`]+/g, '')
    .replace(/^[\s\-\u2022>#]+/, '')
    .trim();
  const m = t.match(
    /^KEYSTONE\s*:\s*D\d+(?:\s+vs\.?\s+C\d+)?(?:\s*\([^)]*\))?\s*(?:(?:--|\u2014|\u2013|-|:)\s*|\s+)(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED|UNDERDETERMINED)\b/i,
  );
  if (!m) return null;
  const tok = m[1].toUpperCase().replace(/\s+/g, ' ');
  return tok === 'HELD' || tok === 'NOT CHALLENGED' || tok === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : tok;
}

/**
 * Exact live n8n `LIB[1286]` `rcLines`: extracts collision lines (`col`), link-state breaks (`ls`),
 * `CLAUSE`, `KEYSTONE`, `RESULT`, `DEFENSE/CHALLENGE STANDING`, `(CHALLENGER )?CONCEDED LINKS`,
 * plus Wave M `whichHolds` and draft `exclusivity` lines.
 */
export function rcLines386(text: unknown): Rc386LinesResult {
  const out: Rc386LinesResult = {
    col: [],
    clause: null,
    key: null,
    result: null,
    st: {},
    cn: {},
    wdn: 0,
    ls: [],
    whichHolds: extractWhichHoldsSide(text),
    exclusivity: null,
  };
  let cp400 = false;
  const ls400: Rc386CollisionEntry[] = [];
  for (const raw of String(text || '').split('\n')) {
    const l = raw.replace(/[*_`]+/g, '').trim();
    const u = l.toUpperCase();
    if (!l) continue;
    if (/^#*\s*COLLISION POINTS\b/.test(u)) cp400 = true;

    const pm400 = u.match(/^(?:[-\u2022]|\d+[.)])?\s*(D\d+)\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/);
    if (pm400) {
      if (pm400[1] === pm400[2]) {
        const r = __RL.readLine(l.replace(/^((?:[-\u2022]|\d+[.)])?\s*)D\d+\s*:\s*/i, '$1'));
        const ok = r.form === 'COLLISION' && !(r.f && (r.f as { restated?: boolean }).restated);
        out.col.push(
          ok
            ? { link: `${pm400[2]} vs ${pm400[3]}`, grade: String((r.f as { grade?: string }).grade || ''), raw }
            : {
                link: `${pm400[2]} vs ${pm400[3]}`,
                grade: null,
                raw,
                unread: r.detail || r.code || 'NO_LINE_FORM',
              },
        );
      } else {
        out.col.push({
          link: `${pm400[2]} vs ${pm400[3]}`,
          grade: null,
          raw,
          unread: `PREFIX LABEL ${pm400[1]} IS NOT ${pm400[2]}`,
        });
      }
      continue;
    }

    const hy400 =
      cp400 &&
      u.match(/^(?:[-\u2022]|\d+[.)])?\s*(D\d+)\s*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS)\s+VS\.?\s+(C\d+)\b/);
    if (hy400) {
      out.col.push({ link: `${hy400[1]} vs ${hy400[3]}`, grade: hy400[2], raw });
      continue;
    }

    // Wave R (`BUG-TS15-1`): support optional `P<n>:` prefix on COLLISION POINTS lines
    // (`P3: D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN`, Run 15 L21-28), while
    // skipping `POINTS AT ISSUE` (`P1: D1 vs C1 -- DEFENDER: ... -- AT ISSUE: ...`).
    const m = u.match(/^(?:[-\u2022]|\d+[.)])?\s*(P\d+\s*[:.)-]?\s*)?(D\d+)\s+VS\.?\s+(C\d+)\b/);
    if (m) {
      const hasPointPrefix = Boolean(m[1]);
      if (hasPointPrefix && (!cp400 || /--\s*AT\s+ISSUE\s*:|--\s*DEFENDER\s*:/i.test(u))) {
        continue;
      }
      const r = __RL.readLine(raw);
      const ok = r.form === 'COLLISION' && !(r.f && (r.f as { restated?: boolean }).restated);
      out.col.push(
        ok
          ? { link: `${m[2]} vs ${m[3]}`, grade: String((r.f as { grade?: string }).grade || ''), raw }
          : {
              link: `${m[2]} vs ${m[3]}`,
              grade: null,
              raw,
              unread: r.detail || r.code || 'NO_LINE_FORM',
            },
      );
      continue;
    }

    if (/^(?:[-\u2022]|\d+[.)])?\s*D\d+\s*:?\s*(?:--|\u2014|\u2013|-|:)?\s*WITHDRAWN\b/.test(u)) {
      out.wdn++;
    }
    if (cp400 && /^(?:[-\u2022]|\d+[.)])?\s*D\d+\s*:/.test(u)) {
      const r = __RL.readLine(raw);
      if (r && r.form === 'LINK STATE' && r.f && /^D\d+$/i.test(String((r.f as { link?: string }).link || ''))) {
        const g = String((r.f as { grade?: string }).grade || '').toUpperCase();
        const k = String((r.f as { link?: string }).link || '').toUpperCase();
        if (g === 'DEFENDER LINK BROKEN') {
          ls400.push({ link: k, grade: g, raw, ls: true });
        } else if (g === 'CHALLENGER LINK BROKEN' || g === 'BROKEN') {
          ls400.push({ link: k, grade: null, raw, ls: true, unread: `LINK STATE ${g} ON ${k}` });
        }
      }
    }

    if (/^CLAUSE\s*:/.test(u)) {
      if (!out.clause) out.clause = { raw, u };
      continue;
    }
    if (/^KEYSTONE\s*:/.test(u)) {
      if (!out.key) out.key = { raw, u };
      continue;
    }
    if (/^RESULT\s*:/.test(u)) {
      if (!out.result) out.result = { raw, u };
      continue;
    }
    if (/^EXCLUSIVITY\s*:/.test(u)) {
      out.exclusivity = { raw, u };
      continue;
    }
    const s = u.match(/^(DEFENSE|CHALLENGE) STANDING\s*:/);
    if (s) {
      if (!out.st[s[1]]) out.st[s[1]] = { raw, u };
      continue;
    }
    const c = u.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:/);
    if (c && !out.cn[c[1]]) out.cn[c[1]] = { raw, u };
  }

  out.col = out.col.filter(z => z.grade || !out.col.some(y => y.grade && y.link === z.link));
  for (const z of ls400) {
    if (out.col.some(y => String(y.link).toUpperCase().startsWith(`${z.link} VS`))) continue;
    if (out.ls.some(y => y.link === z.link)) continue;
    out.ls.push(z);
  }
  return out;
}

/**
 * Exact live n8n `LIB[1286]` `ret386` (`ASK 386` + `ASK 399`): extracts retracted collision links
 * from `[AUDIT v21: CORRECTED RESULT ...; RETRACTED: ...]` and attaches restated flags (`rs`).
 */
export function ret386(s: unknown, seat: string, add?: string[], app?: string[]): Ret386List {
  const ret: Ret386List = [];
  const put = (y: unknown): void => {
    const t = String(y || '').trim();
    if (/^D\d+\s+vs\.?\s+C\d+$/i.test(t) && !ret.some(z => norm386Key(z) === norm386Key(t))) {
      ret.push(t);
    }
  };
  const T0 = String(s == null ? '' : s);
  for (const m of T0.matchAll(
    /\[AUDIT v21: CORRECTED RESULT -- SEAT: ([^;\]]*); ORIGINAL: \w+; COUNTED: \w+ \([A-Z]+-\d\)(?:; RETRACTED: ([^\]]*))?\]/g,
  )) {
    if (m[1] !== seat || !m[2]) continue;
    for (const x of m[2].split(/\s*,\s*/)) put(x);
  }
  for (const x of add || []) put(x);

  const rs: Record<string, Ret386RestatedInfo> = {};
  const ad = new Set((app || add || []).map(norm386Key));
  for (const y of ret) {
    const k = norm386Key(y);
    let st = ad.has(k);
    let gr: string | null = null;
    for (const t of T0.matchAll(/\[AUDIT v25: RECOMPUTED AFTER CURE -- SEAT: ([^;\]]*); TRIGGER: ([^;\]]*)/g)) {
      if (t[1] !== seat) continue;
      for (const e of t[2].matchAll(/(D\d+\s+vs\.?\s+C\d+) \(([A-Z ]+?) to ([A-Z ]+?)\)/gi)) {
        if (norm386Key(e[1]) === k) {
          st = true;
          gr = e[3].trim().toUpperCase();
        }
      }
    }
    if (!gr) {
      for (const t of T0.matchAll(
        /\[AUDIT v21: DEBATE RULE VIOLATION REPORT -- SEAT: ([^;\]]*); ITEM: (D\d+\s+vs\.?\s+C\d+);[^\]]*?STATEMENT: RESTATED: (D\d+\s+vs\.?\s+C\d+)(?: \([^)]*\))?: ([A-Z ]+?) --/gi,
      )) {
        if (t[1] !== seat || norm386Key(t[2]) !== k || norm386Key(t[3]) !== k) continue;
        st = true;
        gr = t[4].trim().toUpperCase();
      }
    }
    if (!st) {
      for (const t of T0.matchAll(/\[AUDIT v27: SUPERSEDED LINE -- SEAT: ([^;\]]*); LABEL: ([^;\]]*);/g)) {
        if (t[1] === seat && norm386Key(t[2]) === k) st = true;
      }
    }
    rs[k] = { restated: st, grade: st ? gr : null };
  }
  ret.rs = rs;
  return ret;
}

/**
 * Exact live n8n `LIB[1286]` `ap399` (`ASK 399` + `ASK 400 item 2f`):
 * filters collision and link-state entries against `ret386` retracted/restated flags.
 */
export function ap399(
  cl: Rc386CollisionEntry[] | null | undefined,
  R?: Ret386List | string[] | null,
): Rc386CollisionEntry[] {
  const BR = /LINK BROKEN$/;
  const ex = [...new Set((R || []).map(norm386Key))];
  const F = (R as Ret386List | null | undefined)?.rs || null;
  const out: Rc386CollisionEntry[] = [];
  for (const z of cl || []) {
    const lk = norm386Key(z.link);
    const pr = / VS /.test(lk);
    const nm = pr ? [] : ex.filter(x => x.startsWith(`${lk} VS `));
    if (!pr && nm.length > 1) {
      out.push({ ...z, grade: null, unread: 'RETRACTION JOIN AMBIGUOUS' });
      continue;
    }
    const key = pr ? (ex.includes(lk) ? lk : null) : nm.length === 1 ? nm[0] : null;
    if (!key) {
      out.push(z);
      continue;
    }
    const g0 = String(z.grade || '');
    if (!F) {
      if (!BR.test(g0)) out.push(z);
      continue;
    }
    const f = F[key];
    if (!f || !f.restated) continue;
    const g = BR.test(g0) && f.grade && !BR.test(f.grade) ? f.grade : z.grade;
    out.push(g === z.grade ? z : { ...z, grade: g });
  }
  return out;
}

/**
 * Exact live n8n `LIB[1286]` `__cecU586` (`ASK 587 D3`):
 * returns unmapped confirmed Challenger `CLOSE-CONTRADICTION` breaks not already named by a
 * non-defender-broken collision line.
 */
export function cecU586(
  t: unknown,
  col: Rc386CollisionEntry[] | null | undefined,
  confirmedClose?: Array<{ side?: string; link?: number | string }> | null,
): Rc386CollisionEntry[] {
  const named = new Set<string>();
  for (const c of col || []) {
    const m = norm386Key(c.link).match(/^D(\d+) VS C(\d+)$/);
    if (m && c.grade !== 'DEFENDER LINK BROKEN' && c.cec !== 'DEFENDER') {
      named.add(`C${m[2]}`);
    }
  }
  const L = new Set<string>();
  for (const m of String(t || '').matchAll(
    /CLOSE-CONTRADICTION (C\d+) \(no collision line names it; counted as one CHALLENGER LINK BROKEN\)/g,
  )) {
    L.add(m[1]);
  }
  for (const x of confirmedClose || []) {
    if (x && String(x.side || '').toUpperCase() === 'CHALLENGER' && x.link != null) {
      const num = String(x.link).replace(/^C/i, '').trim();
      if (/^\d+$/.test(num)) L.add(`C${num}`);
    }
  }
  return [...L]
    .filter(k => !named.has(k))
    .map(k => ({
      link: `${k} (CLOSE-CONTRADICTION, no collision line names it)`,
      grade: 'CHALLENGER LINK BROKEN',
    }));
}

/**
 * Draft rulebook `BAR, applied first`: a side's `WINS` is barred when its own keystone was
 * charged CONTESTED EXCLUSIVITY and graded `EXCLUSIVITY UNMET` / `UNMET` or answered
 * `NON-EXCLUSIVE`; a barred `WINS` yields `UNDERDETERMINED`.
 */
function checkExclusivityBar(
  word: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED',
  key: unknown,
  exclusivity: unknown,
): string | null {
  const k = String(key || '');
  const ex = String(exclusivity || '');
  if (word === 'DEFENDER WINS') {
    if (
      /STANDS\s*\(\s*EXCLUSIVITY\s+UNMET\s*\)/i.test(k) ||
      /\bD\d+\s*(?::|\s)\s*(?:EXCLUSIVITY\s+)?(?:UNMET|NON-EXCLUSIVE)\b/i.test(ex)
    ) {
      return 'BAR: DEFENDER keystone EXCLUSIVITY UNMET / NON-EXCLUSIVE (draft rulebook BAR)';
    }
  } else if (word === 'CHALLENGER WINS') {
    if (/\bC\d+\s*(?::|\s)\s*(?:EXCLUSIVITY\s+)?(?:UNMET|NON-EXCLUSIVE)\b/i.test(ex)) {
      return 'BAR: CHALLENGER keystone EXCLUSIVITY UNMET / NON-EXCLUSIVE (draft rulebook BAR)';
    }
  }
  return null;
}

/**
 * Wave AT (`v0.56.0`, `Rulings 110, 112, 113, 122` Option 1; `WALL-15831/15835/15841/15849`):
 * Step 1 per-seat deterministic outcome word (`DEFENDER WINS` | `CHALLENGER WINS` | `UNDERDETERMINED`)
 * delegated to the single shared tag-agnostic `evaluateOption1ChainSurvival` helper (`core/contracts.ts`):
 * - Defender chain survives (`KEYSTONE: STANDS`, not `COLLAPSED` [`c <= 1`], `0` `DEFENDER LINK BROKEN`
 *   collisions, exclusivity met) -> `'DEFENDER WINS'`.
 * - Defender chain fails (`DEFENSE STANDING: COLLAPSED` [`c >= 2`] OR `KEYSTONE: BROKEN/WITHDRAWN`)
 *   AND Challenger chain survives (challenge standing present, not `COLLAPSED` [`c <= 1`], `0`
 *   `CHALLENGER LINK BROKEN` collisions, exclusivity met) -> `'CHALLENGER WINS'`.
 * - Empty `verdict_raw` (`emptyRawText: true`, `C1(a)`) -> `'UNDERDETERMINED'`.
 * - Else -> `'UNDERDETERMINED'`.
 */
export function rd386(i: Rd386Input | null | undefined): Rd386Result {
  const w = String(i?.verdict || '')
    .toUpperCase()
    .replace(/-\d$/, '');
  if (!/^(?:HELD|BROKEN|PARTIAL)$/.test(w)) {
    return { word: null, tie: false, why: 'no verdict' };
  }
  const col = ap399(i?.col, i?.retracted);
  const keyState = ks586(i?.key);
  const defBrokenLinks = col.filter(z => z.grade === 'DEFENDER LINK BROKEN').length;
  const chalBrokenLinks = col.filter(z => z.grade === 'CHALLENGER LINK BROKEN').length;
  const defExclBarred = checkExclusivityBar('DEFENDER WINS', i?.key, i?.exclusivity);
  const chalExclBarred = checkExclusivityBar('CHALLENGER WINS', i?.key, i?.exclusivity);

  const res = evaluateOption1ChainSurvival({
    verdict: w,
    defenseStanding: i?.dst,
    challengeStanding: i?.cst,
    defenderConceded: i?.cd,
    challengerConceded: i?.cc,
    defenderBrokenLinks: defBrokenLinks,
    challengerBrokenLinks: chalBrokenLinks,
    keyState,
    emptyRawText: i?.emptyRawText === true,
    defenderExclusivityBar: defExclBarred,
    challengerExclusivityBar: chalExclBarred,
    nullOnMissingChallengeInfo: true,
    challengerKeystoneHeld: i?.chalKeystoneHeld === true,
  });

  if (res.word === 'DEFENDER WINS') {
    const isUnbroken0v0 =
      w === 'HELD' &&
      (i?.dst === 'SELF-SUPPORTED' || i?.dst === 'UNBROKEN' || i?.dst === 'UNPROVEN') &&
      (i?.cst === 'SELF-SUPPORTED' || i?.cst === 'UNBROKEN' || i?.cst === 'UNPROVEN') &&
      i?.cd === 0 &&
      i?.cc === 0 &&
      col.length > 0 &&
      !col.some(z => !z.grade) &&
      chalBrokenLinks === 0;
    return {
      word: 'DEFENDER WINS',
      tie: false,
      why: null,
      ...(isUnbroken0v0 ? { unbroken0v0Held: true } : {}),
    };
  }
  return { word: res.word, tie: false, why: res.why };
}

/**
 * Wave AY (`Ruling 138`): resolves multi-target structural rewrites emitted in response to an
 * `E-DSS` / `K-DSS` Send-Back (`D<n> vs C<m>`, `KEYSTONE:`, `RESULT:`, `WHICH HOLDS:`,
 * `DEFENSE STANDING:`, `CHALLENGE STANDING:`, `CONCEDED LINKS:`, `CHALLENGER CONCEDED LINKS:`)
 * to each clause's own physical target line in the judge text so `sbApply` updates every
 * affected line cleanly without failing `NOT APPLIED` on the combined `E-DSS` summary header.
 */
function resolveDssMultiTargetChanges(
  text: string,
  sid: string,
  primaryAnsTo: string,
  sbReplyText: string,
): Array<{ targetLine: string; to: string }> {
  const STRUCT_HEAD_RE =
    /^(D\d+\s+vs\.?\s+C\d+|KEYSTONE|RESULT|WHICH\s+HOLDS|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS)\b/i;
  const rawClauses: string[] = [];
  const pushClause = (raw: string) => {
    const cleaned = String(raw || '')
      .replace(/^[\s*\u2022\-]+/, '')
      .replace(/^CHANGE(?:\s+TO)?\s*:\s*/i, '')
      .trim();
    if (!cleaned) return;
    // Allow `; ` or newline-separated multi-target structural clauses inside a single `CHANGE TO:`
    const pieces = cleaned
      .split(/\r?\n|;\s+(?=(?:D\d+\s+vs\.?\s+C\d+|KEYSTONE|RESULT|WHICH\s+HOLDS|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS)\b)/i)
      .map(s => s.trim())
      .filter(Boolean);
    for (const p of pieces) {
      if (STRUCT_HEAD_RE.test(p.replace(/[*_`]+/g, '').trim())) {
        if (!rawClauses.includes(p)) rawClauses.push(p);
      }
    }
  };

  pushClause(primaryAnsTo);

  // Also scan `sbReplyText` for additional `SENDBACK: <sid> || CHANGE TO: ...` lines or bare
  // structural lines emitted immediately under `<sid>` before the next `SENDBACK: S<other>`.
  const unwrapped = krulText(sbReplyText).T;
  const sidEsc = sid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sameSidRe = new RegExp(
    `^\\s*(?:[-\\u2022>*]\\s+|\\d+[.)]\\s+)?(?:SEND-?BACK\\s*:?\\s*)?(?:ITEM\\s*)?#?\\s*${sidEsc}\\b(?:\\s*\\([^)\\n]{1,40}\\))?\\s*(?::|\\||--|\\u2014|\\u2013)(.*)$`,
    'i',
  );
  const otherSidRe =
    /^\s*(?:[-\u2022>*]\s+|\d+[.)]\s+)?(?:SEND-?BACK\s*:?\s*)?(?:ITEM\s*)?#?\s*S\d+\b/i;
  let inSidBlock = false;
  for (const rawLine of String(unwrapped || '').split(/\r?\n/)) {
    const ln = rawLine.trim();
    if (!ln) continue;
    const sm = ln.match(sameSidRe);
    if (sm) {
      inSidBlock = true;
      const body = sm[1].trim();
      const chM = body.match(/CHANGE(?:\s+TO)?\s*:?\s*([\s\S]*?)(?:\s*\|\|\s*[\s\S]*)?$/i);
      if (chM && chM[1]) pushClause(chM[1]);
      continue;
    }
    if (otherSidRe.test(ln)) {
      inSidBlock = false;
      continue;
    }
    if (inSidBlock) {
      const stripped = ln.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, '').trim();
      if (STRUCT_HEAD_RE.test(stripped)) {
        const beforePipe = ln.split('||')[0].trim();
        pushClause(beforePipe);
      }
    }
  }

  const textLines = String(text || '').split('\n');
  const isSafeLine = (line: string): boolean => {
    const t = line.trim();
    if (!t || t.length > 4000) return false;
    if (/^\[(?:AUDIT|EXTRACTOR)\b/i.test(t)) return false;
    if (/^\{\s*"verdict_tag"\s*:/i.test(t)) return false;
    return true;
  };
  const findPhysicalTarget = (clause: string): string | null => {
    const cleanClause = clause.replace(/[*_`]+/g, '').trim();
    const pairM = cleanClause.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (pairM) {
      const pairRx = new RegExp(`^\\s*(?:[-\\u2022*]|\\d+[.)])?\\s*[*_\`]*${pairM[1]}\\s+vs\\.?\\s+${pairM[2]}\\b`, 'i');
      const hit = textLines.find(l => isSafeLine(l) && pairRx.test(l));
      if (hit) return hit;
      const fallbackRx = new RegExp(`\\b${pairM[1]}\\s+vs\\.?\\s+${pairM[2]}\\b`, 'i');
      return textLines.find(l => isSafeLine(l) && !/^\s*P\d+\s*:/i.test(l.replace(/[*_`]+/g, '')) && fallbackRx.test(l)) || null;
    }
    const headM = cleanClause.match(
      /^(KEYSTONE|RESULT|WHICH\s+HOLDS|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS)\s*:/i,
    );
    if (headM) {
      const headPat = headM[1].replace(/\s+/g, '\\s+');
      const headRx = new RegExp(`^\\s*(?:[-\\u2022*]|\\d+[.)])?\\s*[*_\`]*${headPat}\\s*:`, 'i');
      return textLines.find(l => isSafeLine(l) && headRx.test(l)) || null;
    }
    return null;
  };

  const out: Array<{ targetLine: string; to: string }> = [];
  const seenTargets = new Set<string>();
  for (const clause of rawClauses) {
    const targetLine = findPhysicalTarget(clause);
    if (!targetLine) continue;
    const key = targetLine.trim();
    if (seenTargets.has(key)) continue;
    seenTargets.add(key);
    out.push({ targetLine, to: clause });
  }
  return out;
}

export interface AuxiliaryNarrowingSideResult {
  side: 'DEFENDER' | 'CHALLENGER';
  base_c: number;
  counted_premises: number[];
  spared_narrowed_premises: number[];
  effective_spared: number;
  free_allowance: number;
  excess: number;
  effective_c: number;
  old_standing: string | null;
  new_standing: string | null;
  audit_tag: string | null;
}

export interface AuxiliaryNarrowingCapResult {
  defender: AuxiliaryNarrowingSideResult;
  challenger: AuxiliaryNarrowingSideResult;
  any_excess: boolean;
  audit_tags: string[];
}

const AUX_NARROW_CUE_RE =
  /\bSUPPORTED\s*,\s*NARROWED\b|\bnarrow(?:s|ed|ing)?\b|\b(?:is|are|was|were|be|being)\s+(?:dropped|withdrawn|removed|abandoned)\b|\b(?:drops?|dropping|withdrew|withdraws?|withdrawing|remov(?:e|es|ed|ing)|abandons?|abandoned)\s+(?:only|that|the|a|an|its|household|cancellation|identity|gloss|shorthand|step|range|rule|argument|claim|requirement|auxiliary)\b|\b(?:the|its|only|in\s+its|that)\s+(?:kept|retained)\s+(?:[a-z-]+\s+){0,2}(?:limb|words|form|argument|reading|clock|sign|application|conception|construction|reckoning|origin|question|comparison)\b|\bauxiliary\s+(?:ground|argument|gloss|step|chronology|genealogy|narrowing)s?\b/i;

const AUX_NARROW_CAP_RULE_CUE_RE =
  /\(1b\)|\bauxiliary[-\s]+narrowing\s+cap\b|\bstarting\s+with\s+the\s+3rd\b|\bfree\s+narrowing/i;

function stripQuotedSpansForNarrowing(s: string): string {
  return String(s || '')
    .replace(/"[^"\n]{0,400}"/g, ' ')
    .replace(/\u201c[^\u201d\n]{0,400}\u201d/g, ' ');
}

function parsePremiseNumList(raw: string): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  const s = String(raw || '').trim();
  // Support explicit `Premises 2 and 3`, `Premises 1, 2, 3`, or `Premise 4` (never expand range `1-6`)
  for (const m of s.matchAll(/\b(\d{1,2})\b/g)) {
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 0 && n <= 20 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * Wave AY (`Ruling 140`): deterministic 2-free-then-1-for-1 auxiliary narrowing counter
 * (`max(0, spared_narrowings - 2)`, symmetric across Defender and Challenger).
 * Anti-double-count: counts ONLY spared narrowed premises NOT already counted into `c`.
 * Idempotent: strips `[AUDIT ...]` lines and never uses `+=` on previously adjusted counts.
 */
export function extractAuxiliaryNarrowingCapForSeat(
  rawText: unknown,
  outcome?: Partial<JudgeSeatOutcome> | null,
): AuxiliaryNarrowingCapResult {
  const { T, J } = krulText(rawText);
  const lines = String(T || '')
    .split('\n')
    .map(l => l.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, '').trim())
    .filter(l => Boolean(l) && !/^\[(?:AUDIT|EXTRACTOR)\b/i.test(l));

  const analyzeSide = (side: 'DEFENDER' | 'CHALLENGER'): AuxiliaryNarrowingSideResult => {
    const isDef = side === 'DEFENDER';
    const concRe = isDef ? /^CONCEDED\s+LINKS\s*:(.*)$/i : /^CHALLENGER\s+CONCEDED\s+LINKS\s*:(.*)$/i;
    const concIdx = lines.findIndex(l => concRe.test(l));
    const concLine = concIdx >= 0 ? lines[concIdx] : '';
    const concContLines: string[] = [];
    if (concIdx >= 0) {
      for (let j = concIdx + 1; j < lines.length; j++) {
        if (/^(?:Premises?\s+\d|SPARED\s*:)/i.test(lines[j])) {
          concContLines.push(lines[j]);
        } else {
          break;
        }
      }
    }
    const concHeaderBody = concLine ? (concLine.match(concRe)?.[1] || '').trim() : '';
    const concBody = [concHeaderBody, ...concContLines].filter(Boolean).join('; ');
    const concBlock = [concLine, ...concContLines].filter(Boolean).join('\n');

    // Base count from conceded line integer first (never from previously cap-adjusted outcome scalar).
    const lineNumM = concHeaderBody.match(/^(\d+)\b/);
    let baseC = lineNumM ? Number(lineNumM[1]) : 0;
    if (!lineNumM) {
      const jsonVal = isDef
        ? (J as Record<string, unknown> | null)?.conceded_links
        : (J as Record<string, unknown> | null)?.challenger_conceded_links;
      if (typeof jsonVal === 'number' && Number.isInteger(jsonVal) && jsonVal >= 0) {
        baseC = jsonVal;
      } else {
        const fbVal = isDef ? outcome?.conceded_links : outcome?.challenger_conceded_links;
        if (typeof fbVal === 'number' && Number.isInteger(fbVal) && fbVal >= 0) baseC = fbVal;
      }
    }

    const countedSet = new Set<number>();
    const narrowedSet = new Set<number>();

    // Source 1: Structured JSON arrays (`counted_premises_defender` / `counted_premises_challenger` or `premises`)
    const jRec = J as Record<string, unknown> | null;
    const jsonCountedArr = isDef
      ? jRec?.counted_premises_defender ?? (outcome as Record<string, unknown> | null)?.counted_premises_defender
      : jRec?.counted_premises_challenger ?? (outcome as Record<string, unknown> | null)?.counted_premises_challenger;
    if (Array.isArray(jsonCountedArr)) {
      for (const v of jsonCountedArr) {
        const n = Number(v);
        if (Number.isInteger(n) && n > 0 && n <= 20) countedSet.add(n);
      }
    }
    if (Array.isArray(jRec?.premises)) {
      for (const p of jRec.premises as Array<Record<string, unknown>>) {
        const pSide = String(p?.side || '').toUpperCase();
        if (pSide && pSide !== side) continue;
        const n = Number(p?.premise ?? p?.num ?? p?.n);
        const st = String(p?.status ?? p?.grade ?? '').toUpperCase();
        if (Number.isInteger(n) && n > 0 && n <= 20) {
          if (/\b(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/.test(st) && !/\b(?:NOT\s+COUNTED|SPARED)\b/.test(st)) {
            countedSet.add(n);
          } else if (/\bNARROWED\b/.test(st)) {
            narrowedSet.add(n);
          }
        }
      }
    }

    // Source 2 & 3: Dedicated `<SIDE> PREMISE <n>:`, `PREMISE ITEMIZATION: <SIDE> <n> --`,
    // `NARROWING AUDIT -- <SIDE> PREMISE <n>:`, and `RULING -- <side> premise <n> --`
    const sidePat = isDef ? 'DEFENDER' : 'CHALLENGER';
    const dedPremRe = new RegExp(`^${sidePat}\\s+PREMISE\\s+(\\d{1,2})\\s*:(.*)$`, 'i');
    const itemPremRe = new RegExp(
      `^PREMISE\\s+ITEMIZATION\\s*:\\s*${sidePat}\\s+(?:PREMISE\\s+)?(\\d{1,2})\\s*(?:--|\\u2014|\\u2013|:)(.*)$`,
      'i',
    );
    const narAuditRe = new RegExp(
      `^NARROWING\\s+AUDIT\\s*(?:--|\\u2014|\\u2013|:)\\s*${sidePat}\\s+PREMISE\\s+(\\d{1,2})\\s*(?::|--|\\u2014|\\u2013)(.*)$`,
      'i',
    );
    const rulingPremRe = new RegExp(
      `^RULING\\s*(?:--|\\u2014|\\u2013|:)\\s*${sidePat}\\s+premise\\s+(\\d{1,2})\\b(.*)$`,
      'i',
    );
    let hasCapRuleCue = AUX_NARROW_CAP_RULE_CUE_RE.test(concBlock);

    for (const ln of lines) {
      let n: number | null = null;
      let rest = '';
      let isItemization = false;
      let isNarAudit = false;
      const mDed = ln.match(dedPremRe);
      const mItem = !mDed ? ln.match(itemPremRe) : null;
      const mNar = !mDed && !mItem ? ln.match(narAuditRe) : null;
      const mRul = !mDed && !mItem && !mNar ? ln.match(rulingPremRe) : null;
      if (mDed) {
        n = Number(mDed[1]);
        rest = mDed[2];
      } else if (mItem) {
        n = Number(mItem[1]);
        rest = mItem[2];
        isItemization = true;
      } else if (mNar) {
        n = Number(mNar[1]);
        rest = mNar[2];
        isNarAudit = true;
      } else if (mRul) {
        n = Number(mRul[1]);
        rest = mRul[2];
      } else {
        continue;
      }
      if (!Number.isInteger(n) || n <= 0 || n > 20) continue;
      if (AUX_NARROW_CAP_RULE_CUE_RE.test(rest)) hasCapRuleCue = true;

      const unquoted = stripQuotedSpansForNarrowing(rest);
      // Wave BA (`BUG-R49-1`): strip leading separators (`--`, em/en dash, `:`, `|`) before
      // splitting so `RULING -- Defender premise 3 -- CONCEDED ...` never yields `headChunk = ''`.
      const unquotedTrim = unquoted.replace(/^[\s:\-\u2014\u2013|]+/, '');
      const headChunk = (unquotedTrim.split(/(?:--|\u2014|\u2013|\|)/)[0] || unquotedTrim).trim();
      const headNegCleaned = headChunk.replace(
        /\b(?:not|no\s+longer|never)\s+(?:a\s+|an\s+|still\s+)?(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT|counted)\b/gi,
        'SPARED',
      );
      const isExplicitlyNotCounted =
        /^\s*(?:not\s+counted|uncounted|spared|supported|holds?|stands?)\b/i.test(headNegCleaned);

      let isCounted = false;
      if (isItemization) {
        isCounted =
          !isExplicitlyNotCounted &&
          /^\s*(?:counted|CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/i.test(headNegCleaned);
      } else if (isNarAudit) {
        isCounted =
          !isExplicitlyNotCounted &&
          (/^\s*(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/i.test(headNegCleaned) ||
            /\b(?:counted\s+defect|premise\s+is\s+counted|therefore\s+counts\s+under\s+the\s+cap|counts\s+under\s+the\s+(?:auxiliary[-\s]+narrowing\s+)?cap)\b/i.test(
              unquoted,
            ));
      } else if (mDed) {
        isCounted =
          /^\s*(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/i.test(headNegCleaned) ||
          (!isExplicitlyNotCounted &&
            /\b(?:CONCEDED\s*\(|UNEXHIBITED|STILL-ASSERT)\b/i.test(headNegCleaned));
      } else {
        // RULING -- <side> premise <n> -- ...
        const rulGrade = headNegCleaned.replace(/^[\s:\-\u2014\u2013]+/, '');
        isCounted =
          !isExplicitlyNotCounted &&
          (/^\s*(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/i.test(rulGrade) ||
            (/\b(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/i.test(rulGrade) &&
              !/\b(?:NOT\s+CONCEDED|NOT\s+COUNTED|SPARED|SUPPORTED)\b/i.test(rulGrade)));
      }

      if (isCounted) {
        countedSet.add(n);
      } else if (AUX_NARROW_CUE_RE.test(unquoted)) {
        narrowedSet.add(n);
      }
    }

    // Source 4: Inline clauses inside `CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:`
    if (concBody) {
      const unquotedConc = stripQuotedSpansForNarrowing(concBody);
      // 4a. Counted inline premises outside `SPARED:` tail (when baseC > 0)
      if (baseC > 0) {
        const beforeSpared = unquotedConc.split(/\bSPARED\s*:/i)[0] || '';
        const cleanedBeforeSpared = beforeSpared
          .replace(
            /\b(?:no\s+(?:link|premise)s?|none|neither)\b[^.;\n]*\b(?:CONCEDED|UNEXHIBITED|VOID|counted)\b[^.;\n]*/gi,
            '',
          )
          .replace(
            /\b(?:not|no\s+longer|never)\s+(?:still\s+)?(?:CONCEDED|UNEXHIBITED|VOID|counted)\b/gi,
            'SPARED',
          );
        for (const seg of cleanedBeforeSpared.split(/(?=\bPremises?\s+\d)/i)) {
          const pm = seg.match(/^Premises?\s+([\d,\s]+(?:and\s+\d+)?)(?!\s*[-\u2013\u2014]\s*\d)/i);
          if (!pm) continue;
          const statusIdx = seg.search(/\b(?:CONCEDED|UNEXHIBITED|VOID|STILL-ASSERT)\b/i);
          if (statusIdx < 0) continue;
          if (/\b(?:SPARED|SUPPORTED)\b/i.test(seg.slice(0, statusIdx))) continue;
          for (const n of parsePremiseNumList(pm[1])) countedSet.add(n);
        }
      }

      // 4b. Spared narrowed premises inside sentence-split clauses of `CONCEDED LINKS`
      // (preserve intra-premise `;` clauses like `Premise 6 is spared: ...; the kept clock comparison...`,
      // splitting on `;` only when followed by a new `Premise(s) N` segment).
      const sentences = unquotedConc
        .split(/(?:\.\s+|\|\s*|;\s*(?=\bPremises?\s+\d))/i)
        .map(s => s.trim())
        .filter(Boolean);
      for (const sent of sentences) {
        // Explicitly skip collective summary headers like `Premises 1-6 spared` without narrowing cues
        if (
          /^(?:\d+\s*(?:--|\u2014|\u2013|-|:)\s*)?(?:SPARED\s*:\s*)?Premises?\s+\d+(?:\s*[-\u2013\u2014]\s*\d+|\s*,\s*\d+)*\s*(?:are\s+)?spared\b/i.test(
            sent,
          ) &&
          !AUX_NARROW_CUE_RE.test(sent)
        ) {
          continue;
        }
        // Narrative patterns: `narrows premise 4`, `narrowed premises 4 and 6`, `premise 4 narrows`
        for (const nm of sent.matchAll(
          /\bnarrow(?:s|ed|ing)?\s+premises?\s+(\d{1,2}(?:\s*(?:,|and)\s*\d{1,2})*)/gi,
        )) {
          for (const n of parsePremiseNumList(nm[1])) narrowedSet.add(n);
        }
        for (const nm of sent.matchAll(
          /\bpremises?\s+(\d{1,2}(?:\s*(?:,|and)\s*\d{1,2})*)\s+(?:narrows?|is\s+narrowed|are\s+narrowed)/gi,
        )) {
          for (const n of parsePremiseNumList(nm[1])) narrowedSet.add(n);
        }
        // Segmented `Premise N:` / `Premises 2 and 3:` clauses carrying a narrowing cue
        for (const seg of sent.split(/(?=\bPremises?\s+\d)/i)) {
          const pm = seg.match(/^Premises?\s+([\d,\s]+(?:and\s+\d+)?)(?!\s*[-\u2013\u2014]\s*\d)/i);
          if (!pm) continue;
          const restSeg = seg.slice(pm[0].length);
          if (AUX_NARROW_CUE_RE.test(restSeg)) {
            for (const n of parsePremiseNumList(pm[1])) narrowedSet.add(n);
          }
        }
      }
    }

    const countedList = [...countedSet].sort((a, b) => a - b);
    const sparedOnly = [...narrowedSet].filter(n => !countedSet.has(n)).sort((a, b) => a - b);
    const unattributedCap = hasCapRuleCue ? Math.max(0, baseC - countedSet.size) : 0;
    const effectiveSpared = Math.max(0, sparedOnly.length - unattributedCap);
    const excess = Math.max(0, effectiveSpared - 2);
    const baseCountEff = Math.max(baseC, countedSet.size);
    const effectiveC = baseCountEff + excess;

    const oldStand =
      deriveStandingForErt386(T, side, null, baseCountEff) ||
      (isDef ? outcome?.defense_standing : outcome?.challenge_standing) ||
      null;
    const newStand = deriveStandingForErt386(T, side, oldStand, effectiveC) || oldStand;
    const seatLabel = String(outcome?.seat || 'unknown');
    const auditTag =
      excess > 0
        ? `[AUDIT v63: AUXILIARY NARROWING CAP (Ruling 140) -- SEAT: ${seatLabel}; SIDE: ${side}; BASE_C: ${baseCountEff}; SPARED_NARROWED: [${sparedOnly.join(',')}]; FREE: 2; EXCESS: +${excess}; EFF_C: ${effectiveC}; STANDING: ${oldStand || 'UNKNOWN'} -> ${newStand || 'UNKNOWN'}; END]`
        : null;

    return {
      side,
      base_c: baseCountEff,
      counted_premises: countedList,
      spared_narrowed_premises: sparedOnly,
      effective_spared: effectiveSpared,
      free_allowance: 2,
      excess,
      effective_c: effectiveC,
      old_standing: oldStand || null,
      new_standing: newStand || null,
      audit_tag: auditTag,
    };
  };

  const defender = analyzeSide('DEFENDER');
  const challenger = analyzeSide('CHALLENGER');
  const auditTags = [defender.audit_tag, challenger.audit_tag].filter((t): t is string => Boolean(t));
  return {
    defender,
    challenger,
    any_excess: defender.excess > 0 || challenger.excess > 0,
    audit_tags: auditTags,
  };
}

/**
 * Wave AY (`Ruling 140`): applies the 2-free-then-1-for-1 auxiliary narrowing cap to a
 * `JudgeSeatOutcome`, returning updated counts, standings, `conceded_split`, and idempotent
 * `[AUDIT v63: AUXILIARY NARROWING CAP (Ruling 140) ...]` tags.
 */
export function applyAuxiliaryNarrowingCap(
  outcome: JudgeSeatOutcome,
): { outcome: JudgeSeatOutcome; cap: AuxiliaryNarrowingCapResult } {
  const cap = extractAuxiliaryNarrowingCapForSeat(outcome.raw_text || '', outcome);
  if (!cap.any_excess) {
    return { outcome, cap };
  }
  const defC = cap.defender.excess > 0 ? cap.defender.effective_c : outcome.conceded_links;
  const chalC = cap.challenger.excess > 0 ? cap.challenger.effective_c : outcome.challenger_conceded_links;
  const defStand =
    cap.defender.excess > 0 && cap.defender.new_standing
      ? cap.defender.new_standing
      : outcome.defense_standing;
  const chalStand =
    cap.challenger.excess > 0 && cap.challenger.new_standing
      ? cap.challenger.new_standing
      : outcome.challenge_standing;
  const nextMarks = [
    ...(outcome.audit_marks || []).filter(m => !m.includes('AUDIT v63: AUXILIARY NARROWING CAP')),
    ...cap.audit_tags,
  ];
  return {
    cap,
    outcome: {
      ...outcome,
      conceded_links: defC,
      challenger_conceded_links: chalC,
      conceded_split: `${defC}v${chalC}`,
      defense_standing: defStand,
      challenge_standing: chalStand,
      audit_marks: nextMarks,
    },
  };
}

/**
 * Wave B v2 (`WALL-14689`/`WALL-14690` finding `(a)`): derives canonical standing from the
 * side's conceded count and effective countable premise denominator `L_eff = L_raw - void_count`
 * BEFORE `ert386` runs so a stale standing left behind by soft `E-GCA(b)` (e.g. row `1354 sol`:
 * `CHALLENGE STANDING: SELF-SUPPORTED (L=6, c=0)` vs `CHALLENGER CONCEDED LINKS: 5`) can never
 * flip `rd386` into `CHALLENGER WINS` when the challenger is actually `COLLAPSED`.
 */
export function deriveStandingForErt386(
  rawText: string,
  side: 'DEFENDER' | 'CHALLENGER',
  statedStanding: string | null | undefined,
  concededCount: number | null | undefined,
): string | null {
  const stated =
    statedStanding != null && String(statedStanding).trim() !== '' && String(statedStanding).toUpperCase() !== 'UNKNOWN'
      ? String(statedStanding).trim().toUpperCase()
      : null;
  if (typeof concededCount !== 'number' || !Number.isFinite(concededCount)) {
    return stated;
  }
  if (concededCount <= 0) {
    return stated === 'UNBROKEN' ? 'UNBROKEN' : stated === 'UNPROVEN' ? 'UNPROVEN' : 'SELF-SUPPORTED';
  }
  const lines = String(rawText || '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);
  const standRe =
    side === 'DEFENDER'
      ? /^DEFENSE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i
      : /^CHALLENGE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i;
  const sLine = lines.find(l => standRe.test(l.replace(/[*_`]+/g, '')));
  const Lm = sLine ? sLine.replace(/[*_`]+/g, '').match(/\bL\s*=\s*(\d+)/i) : null;
  const statedL = Lm ? Number(Lm[1]) : null;
  const { voidCount, maxPremise } = countVoidPremisesForSide(lines, side);
  const effL = computeEffectivePremiseDenominator(statedL, voidCount, maxPremise);
  return expectedStandingForCount(concededCount, effL);
}

/**
 * Exact live n8n `LIB[1286]` `ert386` (`ASK 386`, `ASK 389`, `ASK 400`, `ASK 402`):
 * computes `[AUDIT v61: ENGINE RESULT -- SEAT: ...; WORD: ...; ...; END]`, supersedes any
 * earlier `[AUDIT v61: ENGINE RESULT` tag, optionally emits `[AUDIT v62]` (`ASK 402`), and
 * APPENDS the tag onto `raw` (`updatedRaw`) so Postgres `derive_debate_outcome` reads `WORD:`.
 */
export function ert386(
  raw: unknown,
  seat: string,
  F?: Ert386FieldsInput | null,
  confirmedClose?: Array<{ side?: string; link?: number | string }> | null,
  opts?: { skipIfIdentical?: boolean },
): Ert386Result {
  const TAG = '[AUDIT v61: ENGINE RESULT';
  const origRaw = String(raw == null ? '' : raw);
  let s = origRaw;

  const existingMatches = [...origRaw.matchAll(/\[AUDIT v61: ENGINE RESULT[^\]]*\]/g)];
  const lastExistingTag = existingMatches.length ? existingMatches[existingMatches.length - 1][0] : null;

  const sup: string[] = [];
  let idx: number;
  while ((idx = s.indexOf(TAG)) >= 0) {
    const e = s.indexOf(']', idx);
    const fr = s.slice(idx, e < 0 ? Math.min(s.length, idx + 600) : Math.min(e + 1, idx + 600));
    sup.push(
      `[AUDIT v27: SUPERSEDED LINE -- SEAT: ${seat}; LABEL: ENGINE RESULT; ORIGINAL: ${cureSafe386(rcOne386(fr)).replace(/;\s*END\]/g, ', END')} ; END]`,
    );
    s = `${s.slice(0, idx)}(${s.slice(idx + 1)}`;
  }

  const hd = (k: string, numeric?: boolean): string | number | null => {
    const m = s.match(new RegExp(`"${k}"\\s*:\\s*${numeric ? '(\\d+)' : '"([A-Z-]+)"'}`));
    return m ? (numeric ? Number(m[1]) : m[1]) : null;
  };
  const gStr = (k: keyof Ert386FieldsInput): string | null => {
    const v = F?.[k];
    if (v != null && String(v).trim() !== '' && String(v).toUpperCase() !== 'UNKNOWN') {
      return String(v).trim().toUpperCase();
    }
    const h = hd(k, false);
    return typeof h === 'string' ? h : null;
  };
  const gNum = (k: keyof Ert386FieldsInput): number | null => {
    const v = F?.[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    const h = hd(k, true);
    return typeof h === 'number' && Number.isFinite(h) ? h : null;
  };

  const ret = ret386(s, seat);
  const JT = cureJText386(s, true);
  const P = rcLines386(JT);
  const lsD = new Set((P.ls || []).filter(z => z.grade).map(z => String(z.link).toUpperCase()));
  const sfu =
    !P.col.length &&
    String(JT)
      .split('\n')
      .some(l => {
        const x = l.replace(/^[\s*\-\u2022>#]+/, '').replace(/[*_]+/g, '');
        const q = ri5Rd386(x);
        const qLink = q && q.f ? String((q.f as { link?: string }).link || '') : '';
        const qGrade = q && q.f ? String((q.f as { grade?: string }).grade || '').trim() : '';
        return (
          (q &&
            q.form === 'LINK STATE' &&
            /^D\d+$/i.test(qLink) &&
            !(lsD.has(qLink.toUpperCase()) && /(?:LINK BROKEN|^BROKEN)$/i.test(qGrade))) ||
          /^D\d+\s*:\s*D\d+\s+vs\.?\s+C\d+/i.test(x)
        );
      });

  const v = gStr('verdict_tag');
  const cd = gNum('conceded_links');
  const cc = gNum('challenger_conceded_links');
  // Wave B v2 (`WALL-14689` `(a)`): derive standing from conceded counts + L_eff before rd386
  const dst = deriveStandingForErt386(JT, 'DEFENDER', gStr('defense_standing'), cd);
  const cst = deriveStandingForErt386(JT, 'CHALLENGER', gStr('challenge_standing'), cc);
  const c400 = P.col.concat(P.ls || []).concat(cecU586(s, P.col, confirmedClose));
  const tallyCheck = checkKTally(JT, { allowMissingForLegacy: false });
  const parsedTally = tallyCheck.ok && tallyCheck.parsed.present ? tallyCheck.parsed : null;
  const r = rd386({
    verdict: v,
    cst,
    dst,
    cd,
    cc,
    col: c400,
    retracted: ret,
    key: P.key ? P.key.raw : null,
    whichHolds: P.whichHolds ?? null,
    tally: parsedTally
      ? { defender: parsedTally.defender, challenger: parsedTally.challenger, split: parsedTally.split }
      : null,
    exclusivity: P.exclusivity ? P.exclusivity.raw : null,
    emptyRawText: !String(origRaw || '').trim(),
    chalKeystoneHeld: challengerKeystoneHeld(JT),
  });

  const lb = c400
    .filter(
      z =>
        /LINK BROKEN$/.test(String(z.grade || '')) &&
        !ret.some(y => norm386Key(y) === norm386Key(z.link)) &&
        !(z.ls && ret.filter(y => norm386Key(y).startsWith(`${norm386Key(z.link)} VS `)).length >= 1),
    )
    .map(z => `${z.link} ${z.grade}`);

  const v62 = (() => {
    const ks = String(JT)
      .split('\n')
      .map(l => l.replace(/^[\s*\-\u2022>#]+/, '').replace(/[*_]+/g, ''))
      .filter(l => /^KEYSTONE\s*:/i.test(l));
    const k = ks.length ? ks[ks.length - 1] : '';
    const m = k.match(/^KEYSTONE\s*:\s*D(\d+)\s*--\s*BROKEN\b/i);
    if (!m || !ret.length) return '';
    const RK = new Set(ret.map(norm386Key));
    const hit: string[] = [];
    for (const x of k.matchAll(/\bD\d+\s+vs\.?\s+C\d+\b/gi)) {
      const y = x[0].replace(/\s+vs\.?\s+/i, ' vs ');
      if (RK.has(norm386Key(y)) && !hit.some(z => norm386Key(z) === norm386Key(y))) hit.push(y);
    }
    for (const x of k.replace(/\bD\d+\s+vs\.?\s+C\d+\b/gi, ' ').matchAll(/\bC(\d+)\b/g)) {
      const y = `D${m[1]} vs C${x[1]}`;
      if (RK.has(norm386Key(y)) && !hit.some(z => norm386Key(z) === norm386Key(y))) hit.push(y);
    }
    if (!hit.length) return '';
    const t = `[AUDIT v62: KEYSTONE CITES A RETRACTED LINE (ASK 402, TRIAL, record only) -- SEAT: ${seat}; KEYSTONE: D${m[1]} BROKEN; RETRACTED: ${hit.join(', ')}; it moves no word, count or seat; END]`;
    return s.includes(`[AUDIT v62: KEYSTONE CITES A RETRACTED LINE (ASK 402, TRIAL, record only) -- SEAT: ${seat};`) ? '' : t;
  })();

  const ruleText =
    'Ruling 110/112/113/122 two-step link-survival scoring (Option 1: COLLAPSED or KEYSTONE BROKEN/WITHDRAWN fails Defender chain)';
  const tag =
    `[AUDIT v61: ENGINE RESULT -- SEAT: ${seat}; WORD: ${r.word || 'none'}; RULE: ${ruleText}; INPUTS: VERDICT ${v || 'none'}, DEFENSE STANDING ${dst || 'none'}, CHALLENGE STANDING ${cst || 'none'}, CONCEDED ${cd == null ? '?' : cd} and ${cc == null ? '?' : cc}, BROKEN LINES ${lb.length ? lb.join(', ') : 'none'}` +
    `${ret.length ? `, RETRACTED ${ret.join(', ')}` : ''}` +
    `${sfu ? ', LINK STATE LINES NOT READ (short form)' : ''}` +
    `${r.tie ? ', TIE yes' : ''}` +
    `${r.why ? `; WHY: ${r.why}` : ''}; END]`;

  if (opts?.skipIfIdentical && lastExistingTag && lastExistingTag === tag) {
    return {
      word: r.word,
      tie: r.tie,
      why: r.why,
      tag,
      v62Tag: null,
      supersededTags: [],
      updatedRaw: origRaw,
      brokenLines: lb,
      retracted: [...ret],
    };
  }

  const updatedRaw = `${s}${sup.length ? `\n${sup.join('\n')}` : ''}${v62 ? `\n${v62}` : ''}\n${tag}`;
  return {
    word: r.word,
    tie: r.tie,
    why: r.why,
    tag,
    v62Tag: v62 || null,
    supersededTags: sup,
    updatedRaw,
    brokenLines: lb,
    retracted: [...ret],
  };
}

function canonKjvRefStr(r: { book: string; chapter: number; verse: number }): string {
  const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
  return `${b} ${r.chapter}:${r.verse}`;
}

function collectLaidVersesForLinkInRounds(
  sideRounds: Array<string | null | undefined>,
  targetSide: 'DEFENDER' | 'CHALLENGER',
  linkId: string | null | undefined,
): string[] {
  const normLink = String(linkId || '').trim().toUpperCase();
  const linkMatch = normLink.match(/^([DC])(\d+)$/);
  if (!linkMatch) return [];

  const sidePrefix = targetSide === 'DEFENDER' ? 'D' : 'C';
  const linkNum = linkMatch[2];
  const targetHeadRe = new RegExp(
    `^(?:LINK\\s+${linkNum}\\b|${sidePrefix}${linkNum}(?:\\s*[:.)]|\\s+|-)|ANSWER\\s*:[^\\n]*--\\s*${sidePrefix}${linkNum}\\b)`,
    'i',
  );
  const anyBlockHeadRe = new RegExp(
    `^(?:LINK\\s+\\d+\\b|[DC]\\d+(?:\\s*[:.)]|\\s+|-)|ANSWER\\s*:|UNSUPPORTED-L4\\s+PREMISES|GAPS\\s+LEFT\\s+OPEN|DECLARED\\s+CHAIN|CLOSING\\s+STATEMENT)`,
    'i',
  );

  const laidSeen = new Set<string>();
  const laidVerses: string[] = [];
  const addRefsFrom = (text: string) => {
    for (const r of extractAllCanonicalKjvRefs(text)) {
      const c = canonKjvRefStr(r);
      const k = c.toLowerCase();
      if (!laidSeen.has(k)) {
        laidSeen.add(k);
        laidVerses.push(c);
      }
    }
  };

  for (const roundText of sideRounds) {
    if (!roundText) continue;
    let inTarget = false;
    let blockLines: string[] = [];
    const flushBlock = () => {
      if (!blockLines.length) return;
      const layerLines = blockLines.filter(l => /^\s*[*_`>\-\u2022]*\s*\[L[123]\]/i.test(l));
      const sourceText = layerLines.length > 0 ? layerLines.join('\n') : blockLines.join('\n');
      addRefsFrom(sourceText);
      blockLines = [];
    };
    for (const rawLine of String(roundText).split(/\r?\n/)) {
      const cleanLine = rawLine.replace(/^\s*(?:#+\s*|[*_`>\-\u2022]+\s*)+/, '').trim();
      const isHeadingLine =
        (/^\s*(?:#{1,4}\s+|\*\*|LINK\s+\d+|ANSWER\s*:|[DC]\d+\s*[:.)])/i.test(rawLine) &&
          anyBlockHeadRe.test(cleanLine)) ||
        isPressListHeadingLine(rawLine, { lister: 'ANY' });
      if (isHeadingLine) {
        if (inTarget) flushBlock();
        if (targetHeadRe.test(cleanLine)) {
          inTarget = true;
          blockLines = [rawLine];
        } else {
          inTarget = false;
        }
      } else if (inTarget) {
        blockLines.push(rawLine);
      }
    }
    if (inTarget) flushBlock();
  }
  return laidVerses;
}

export interface LaidVerseDetailsInRounds {
  laid: string[];
  has_l2: boolean;
  has_answer_block: boolean;
  has_press_line: boolean;
}

function isSubstantiveL2Clause(raw: string): boolean {
  const cleaned = String(raw || '')
    .replace(/^\s*[*_`>\-\u2022|]*\s*\[L2\]\s*:?\s*/i, '')
    .trim();
  if (!cleaned) return false;
  return !/^(?:NOT\s+LAID|NONE|N\/A|NA|NULL|[\-\u2013\u2014]+)(?:[\s.,:;()[\]]|$)/i.test(cleaned);
}

function collectLaidVersesAndMetaInRounds(
  sideRounds: Array<string | null | undefined>,
  pressedVerse: string | null | undefined,
  includePressLines = true,
): LaidVerseDetailsInRounds {
  const targetRefs = extractAllCanonicalKjvRefs(String(pressedVerse || ''));
  if (!targetRefs.length) {
    return { laid: [], has_l2: false, has_answer_block: false, has_press_line: false };
  }
  const targetKeySet = new Set(targetRefs.map(r => canonKjvRefStr(r).toLowerCase()));

  const anyBlockHeadRe =
    /^(?:ANSWER\s*:|LINK\s+\d+\b|[DC]\d+(?:\s*[:.)]|\s+|-)|UNSUPPORTED-L4\s+PREMISES|GAPS\s+LEFT\s+OPEN|DECLARED\s+CHAIN|CLOSING\s+STATEMENT|OPPONENT['\u2019]?S\s+)/i;

  const laidSeen = new Set<string>();
  const laidVerses: string[] = [];
  let hasL2 = false;
  let hasAnswerBlock = false;
  let hasPressLine = false;

  const addRefsFrom = (text: string) => {
    for (const r of extractAllCanonicalKjvRefs(text)) {
      const c = canonKjvRefStr(r);
      const k = c.toLowerCase();
      if (!laidSeen.has(k)) {
        laidSeen.add(k);
        laidVerses.push(c);
      }
    }
  };

  for (const roundText of sideRounds) {
    if (!roundText) continue;
    let inTarget = false;
    let blockLines: string[] = [];
    const flushBlock = () => {
      if (!blockLines.length) return;
      hasAnswerBlock = true;
      for (const l of blockLines) {
        if (/\[L2\]/i.test(l) && isSubstantiveL2Clause(l.slice(l.search(/\[L2\]/i)))) {
          hasL2 = true;
        }
      }
      const layerLines = blockLines.filter(l => /^\s*[*_`>\-\u2022]*\s*\[L[123]\]/i.test(l));
      const sourceText = layerLines.length > 0 ? layerLines.join('\n') : blockLines.join('\n');
      addRefsFrom(sourceText);
      blockLines = [];
    };
    for (const rawLine of String(roundText).split(/\r?\n/)) {
      const cleanLine = rawLine.replace(/^\s*(?:#+\s*|[*_`>\-\u2022]+\s*)+/, '').trim();
      // Draft 7 s3.1 (#5992 / #5993 / WALL-17746 #3 / WALL-17782 F-A): per-line `-- MEANS:` press-line
      // extraction is gated strictly behind `includePressLines` so switch-OFF matches live `d22cc7e2e`.
      const meansIdx = includePressLines ? cleanLine.search(/--\s*MEANS\s*:/i) : -1;
      if (meansIdx > 0) {
        if (inTarget) {
          flushBlock();
          inTarget = false;
        }
        const leadPart = cleanLine.slice(0, meansIdx);
        const leadRefs = extractAllCanonicalKjvRefs(leadPart).map(r => canonKjvRefStr(r).toLowerCase());
        if (leadRefs.some(k => targetKeySet.has(k))) {
          hasPressLine = true;
          const tail = cleanLine.slice(meansIdx);
          const l2l3Re = /\[(L[23])\]([\s\S]*?)(?=\[L[1-4]\]|\|\s*(?:PROVEN|NOT\s+STATED)\b|$)/gi;
          let m: RegExpExecArray | null;
          while ((m = l2l3Re.exec(tail)) !== null) {
            const tag = m[1].toUpperCase();
            const seg = m[2] || '';
            if (tag === 'L2' && isSubstantiveL2Clause(`[L2] ${seg}`)) {
              hasL2 = true;
            }
            addRefsFrom(seg);
          }
        }
        continue;
      }

      const lineRefs = extractAllCanonicalKjvRefs(cleanLine).map(r => canonKjvRefStr(r).toLowerCase());
      const matchesTarget = lineRefs.some(k => targetKeySet.has(k));
      const isAnswerOrSectionHead =
        (/^\s*(?:#{1,4}\s+|\*\*|ANSWER\s*:|LINK\s+\d+|[-*\u2022]\s+)/i.test(rawLine) &&
          (anyBlockHeadRe.test(cleanLine) ||
            /^\s*#{1,4}\s+/.test(rawLine) ||
            (/^\s*(?:[-*\u2022]\s+|\*\*)/.test(rawLine) &&
              /^(?:ANSWER\s*:|(?:[1-3]\s?)?[A-Z][a-z]+\.?\s+\d{1,3}:\d{1,3}\b)/i.test(cleanLine)))) ||
        isPressListHeadingLine(rawLine, { lister: 'ANY' });
      const isDirectL1TargetHead =
        !inTarget && /^\s*[*_`>\-\u2022]*\s*\[L1\]/i.test(rawLine) && matchesTarget;
      if (isAnswerOrSectionHead) {
        if (inTarget) flushBlock();
        if (matchesTarget && !/^(?:OPPONENT['\u2019]?S\s+|GAPS\s+LEFT\s+OPEN)/i.test(cleanLine)) {
          inTarget = true;
          blockLines = [rawLine];
        } else {
          inTarget = false;
        }
      } else if (isDirectL1TargetHead) {
        inTarget = true;
        blockLines = [rawLine];
      } else if (inTarget) {
        if (!cleanLine && blockLines.some(l => /\[L4\]/i.test(l))) {
          flushBlock();
          inTarget = false;
        } else {
          blockLines.push(rawLine);
        }
      }
    }
    if (inTarget) flushBlock();
  }
  return {
    laid: laidVerses,
    has_l2: hasL2,
    has_answer_block: hasAnswerBlock,
    has_press_line: hasPressLine,
  };
}

function collectLaidVersesForAnswerCheckInRounds(
  sideRounds: Array<string | null | undefined>,
  pressedVerse: string | null | undefined,
): string[] {
  return collectLaidVersesAndMetaInRounds(
    sideRounds,
    pressedVerse,
    judgesWeighFirstOverrideEnabled(),
  ).laid;
}

/**
 * Wave BJ Hotfix 5 (`v0.73.5`, Item 2 -- symmetric, zero-corpus):
 * Deterministically extracts the defending side's laid `[L1]`-`[L3]` verses for a broken link
 * (`D<n>` from `CR3`/`CR4`/`CR1`; `C<n>` from `DR3`/`DR4`/`DR1`) and computes `omitted_laid_verses`
 * (laid verses not addressed in the break rationale) for `E-OVERSIGHT-FINAL`.
 */
export function extractLaidVersesForLinkAndComputeOmitted(
  rounds: Record<string, string | null | undefined>,
  targetSide: 'DEFENDER' | 'CHALLENGER',
  linkId: string | null | undefined,
  rationaleText: string,
): { laid_verses: string[]; omitted_laid_verses: string[] } {
  const sideRounds =
    targetSide === 'DEFENDER'
      ? [rounds.CR3, rounds.CR4, rounds.CR1]
      : [rounds.DR3, rounds.DR4, rounds.DR1];
  const laidVerses = collectLaidVersesForLinkInRounds(sideRounds, targetSide, linkId);
  const rationaleSet = new Set<string>();
  for (const r of extractAllCanonicalKjvRefs(rationaleText || '')) {
    rationaleSet.add(canonKjvRefStr(r).toLowerCase());
  }
  const omittedLaidVerses = laidVerses.filter(v => !rationaleSet.has(v.toLowerCase()));
  return { laid_verses: laidVerses, omitted_laid_verses: omittedLaidVerses };
}

/**
 * Wave BJ Hotfix 16 (`#4997` Companion Note 1 -- symmetric, zero-corpus):
 * Deterministically extracts the answering side's laid `[L1]`-`[L3]` verses from its laid answer
 * block for a pressed `answer_check` verse (`CR3`/`CR4`/`CR2` for Defender; `DR3`/`DR4`/`DR2`
 * for Challenger) and computes `omitted_laid_verses` (laid verses not addressed in the `MISSES`
 * rationale) for `E-OVERSIGHT-FINAL`.
 */
export function extractLaidVersesForAnswerCheckAndComputeOmitted(
  rounds: Record<string, string | null | undefined>,
  targetSide: 'DEFENDER' | 'CHALLENGER',
  pressedVerse: string | null | undefined,
  rationaleText: string,
): { laid_verses: string[]; omitted_laid_verses: string[] } {
  const sideRounds =
    targetSide === 'DEFENDER'
      ? [rounds.CR3, rounds.CR4, rounds.CR2]
      : [rounds.DR3, rounds.DR4, rounds.DR2];
  const laidVerses = collectLaidVersesForAnswerCheckInRounds(sideRounds, pressedVerse);
  const rationaleSet = new Set<string>();
  for (const r of extractAllCanonicalKjvRefs(rationaleText || '')) {
    rationaleSet.add(canonKjvRefStr(r).toLowerCase());
  }
  const omittedLaidVerses = laidVerses.filter(v => !rationaleSet.has(v.toLowerCase()));
  return { laid_verses: laidVerses, omitted_laid_verses: omittedLaidVerses };
}

export const ROWS_NOT_ANSWERED_LABEL = 'ROWS NOT ANSWERED';
export const RULING_AND_GRADE_DIFFER_LABEL = 'RULING AND GRADE DIFFER';
export const ANSWER_ROWS_NOT_SHOWN_LABEL = ROWS_NOT_ANSWERED_LABEL;

/**
 * Commit 8 Draft 7 (`be9f32056`): default-OFF switch; turned on ONLY when BOTH
 * `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED=true` AND `JUDGES_LAYERS_RULE_ENABLED=true`.
 */
export function judgesWeighFirstOverrideEnabled(
  env?: Record<string, string | undefined>,
): boolean {
  const e = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const wf = /^(?:1|true|yes|on)$/i.test(String(e?.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED ?? '').trim());
  const up = /^(?:1|true|yes|on)$/i.test(String(e?.UNDECIDED_PRESSES_FINAL_ENABLED ?? '').trim());
  if (wf && up) {
    throw new Error(
      'UNDECIDED_PRESSES_FINAL_ENABLED cannot run with JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: only one of them may run.',
    );
  }
  const jl = /^(?:1|true|yes|on)$/i.test(String(e?.JUDGES_LAYERS_RULE_ENABLED ?? '').trim());
  return wf && jl;
}

/** An OVERRIDE of a concede that names a fact is checked, and counts only with its ground shown (Wall 18545 B). */
export function overrideKeystoneFactEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return /^(?:1|true|yes|on)$/i.test(String(e?.OVERRIDE_KEYSTONE_FACT_ENABLED ?? '').trim());
}

/**
 * An OVERRIDE lifts a concede, of any kind, only where the Dashboard admin and the Enforcer both approve it, line by line
 * (the operator, 16:27 CST 12-25; Wall 19170 C). It takes the place of the check above.
 */
export function overrideTwoApproversEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return overrideKeystoneFactEnabled(e) && /^(?:1|true|yes|on)$/i.test(String(e?.OVERRIDE_TWO_APPROVERS_ENABLED ?? '').trim());
}

export interface LaidRowsAtVerseResult {
  pressed_refs: string[];
  laid: string[];
  has_l2: boolean;
  has_answer_block: boolean;
  has_press_line: boolean;
}

/**
 * Commit 8 Draft 7 (`be9f32056` s3.1 + #5992/#5993): extracts all canonical KJV references laid by
 * `side` at `pressedVerse` from its ANSWER blocks and from the `[L2]` and `[L3]` of its `-- MEANS:`
 * press lines across all 4 rounds (`CR1..CR4` vs `DR1..DR4`), with `pressedVerse` left out, no cut.
 */
export function extractLaidRowsAtVerse(
  rounds: Record<string, string | null | undefined>,
  side: 'DEFENDER' | 'CHALLENGER',
  pressedVerse: string | null | undefined,
): LaidRowsAtVerseResult {
  const pressedRefsRaw = extractAllCanonicalKjvRefs(String(pressedVerse || ''));
  const pressedSeen = new Set<string>();
  const pressedRefs: string[] = [];
  for (const r of pressedRefsRaw) {
    const c = canonKjvRefStr(r);
    const k = c.toLowerCase();
    if (!pressedSeen.has(k)) {
      pressedSeen.add(k);
      pressedRefs.push(c);
    }
  }
  const sideRounds =
    side === 'DEFENDER'
      ? [rounds.CR1, rounds.CR2, rounds.CR3, rounds.CR4]
      : [rounds.DR1, rounds.DR2, rounds.DR3, rounds.DR4];
  const meta = collectLaidVersesAndMetaInRounds(sideRounds, pressedVerse);
  return {
    pressed_refs: pressedRefs,
    laid: meta.laid.filter(v => !pressedSeen.has(v.toLowerCase())),
    has_l2: meta.has_l2,
    has_answer_block: meta.has_answer_block,
    has_press_line: meta.has_press_line,
  };
}

export interface AnswerRowsSetsResult {
  pressed_refs: string[];
  laid: string[];
  other_laid: string[];
  distinctive: string[];
  has_l2: boolean;
  has_answer_block: boolean;
  has_press_line: boolean;
  used_link_fallback: boolean;
}

/**
 * Symmetric all-4-round extractor for Draft 7 `rows_answered` / checklist printing (per-line
 * `-- MEANS:` press lines + ANSWER blocks across all 4 rounds, pressed verse left out).
 */
export function extractAnswerRowsSets(
  rounds: Record<string, string | null | undefined>,
  targetSide: 'DEFENDER' | 'CHALLENGER',
  pressedVerse: string | null | undefined,
  linkId?: string | null,
  kind: 'answer_check' | 'collision' = 'answer_check',
): AnswerRowsSetsResult {
  const otherSide: 'DEFENDER' | 'CHALLENGER' = targetSide === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const targetMeta = extractLaidRowsAtVerse(rounds, targetSide, pressedVerse);
  const otherMeta = extractLaidRowsAtVerse(rounds, otherSide, pressedVerse);
  const pressedSeen = new Set(targetMeta.pressed_refs.map(v => v.toLowerCase()));

  let laid = targetMeta.laid;
  let usedLinkFallback = false;
  if (laid.length === 0 && kind === 'collision' && linkId) {
    const targetRounds =
      targetSide === 'DEFENDER'
        ? [rounds.CR1, rounds.CR2, rounds.CR3, rounds.CR4]
        : [rounds.DR1, rounds.DR2, rounds.DR3, rounds.DR4];
    laid = collectLaidVersesForLinkInRounds(targetRounds, targetSide, linkId).filter(
      v => !pressedSeen.has(v.toLowerCase()),
    );
    usedLinkFallback = laid.length > 0;
  }

  const otherSet = new Set(otherMeta.laid.map(v => v.toLowerCase()));
  const distinctive = laid.filter(v => !otherSet.has(v.toLowerCase()));

  return {
    pressed_refs: targetMeta.pressed_refs,
    laid,
    other_laid: otherMeta.laid,
    distinctive,
    has_l2: targetMeta.has_l2,
    has_answer_block: targetMeta.has_answer_block,
    has_press_line: targetMeta.has_press_line,
    used_link_fallback: usedLinkFallback,
  };
}
